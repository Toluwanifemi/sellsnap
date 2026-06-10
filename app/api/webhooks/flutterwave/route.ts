import { timingSafeEqual } from 'crypto';
import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

import { setCachedVerification } from '@/lib/cache';
import { db } from '@/lib/db';
import { getEnv } from '@/lib/env';
import { flw } from '@/lib/flutterwave';
import { logger } from '@/lib/logger';
import { sendBuyerReceipt, sendPaymentNotification } from '@/lib/email';
import { formatPrice } from '@/lib/format';

type FlutterwaveWebhookPayload = {
  event: string;
  data: {
    id: number;
    tx_ref: string;
    amount: number;
    currency: string;
    status: string;
    customer: {
      email: string;
      name: string;
    };
  };
};

function verifySignature(signature: string | null): boolean {
  if (!signature) return false;
  try {
    const env = getEnv();
    const sigBuf = Buffer.from(signature);
    const hashBuf = Buffer.from(env.FLW_SECRET_HASH);
    if (sigBuf.length !== hashBuf.length) return false;
    return timingSafeEqual(sigBuf, hashBuf);
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get('verif-hash');

  if (!verifySignature(signature)) {
    logger.warn('webhook.flutterwave.unauthorized');
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let payload: FlutterwaveWebhookPayload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }

  const { id: transactionId, tx_ref, status: flwStatus } = payload.data;

  await db.paymentLog.create({
    data: {
      orderId: null,
      event: 'webhook_received',
      message: `Event: ${payload.event}, Status: ${flwStatus}`,
      metadata: JSON.stringify({ transactionId, tx_ref, flwStatus }),
    },
  }).catch(() => {});

  if (payload.event !== 'charge.completed' || flwStatus !== 'successful') {
    return NextResponse.json({ received: true });
  }

  try {
    const order = await db.order.findFirst({
      where: { transactionReference: tx_ref },
    });

    if (!order) {
      logger.warn('webhook.flutterwave.order_not_found', { tx_ref });
      await db.paymentLog.create({
        data: {
          orderId: null,
          event: 'webhook_order_not_found',
          message: `No order found for tx_ref: ${tx_ref}`,
          metadata: JSON.stringify({ tx_ref, transactionId }),
        },
      }).catch(() => {});
      return NextResponse.json({ received: true });
    }

    if (order.status === 'paid') {
      await db.paymentLog.create({
        data: {
          orderId: order.id,
          event: 'webhook_already_paid',
          message: 'Order already marked as paid',
          metadata: JSON.stringify({ tx_ref, transactionId }),
        },
      }).catch(() => {});
      return NextResponse.json({ received: true });
    }

    const verification = await flw.verifyTransaction(transactionId);

    if (
      verification.status !== 'success' ||
      verification.data.status !== 'successful' ||
      verification.data.currency !== 'NGN' ||
      Number(verification.data.amount) < order.amount / 100 ||
      verification.data.tx_ref !== order.transactionReference
    ) {
      logger.warn('webhook.flutterwave.verification_mismatch', {
        tx_ref,
        orderId: order.id,
      });
      await db.paymentLog.create({
        data: {
          orderId: order.id,
          event: 'webhook_verification_mismatch',
          message: 'Transaction verification checks failed',
          metadata: JSON.stringify({
            tx_ref,
            transactionId,
            verificationStatus: verification.status,
            paymentStatus: verification.data.status,
            currency: verification.data.currency,
            amount: verification.data.amount,
            expectedAmount: order.amount / 100,
          }),
        },
      }).catch(() => {});
      return NextResponse.json({ received: true });
    }

    await db.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: order.id },
        data: { status: 'paid' },
      });

      await tx.payment.create({
        data: {
          orderId: order.id,
          gatewayReference: String(transactionId),
          status: 'success',
          paidAt: new Date(),
        },
      });

      await tx.paymentLog.create({
        data: {
          orderId: order.id,
          event: 'webhook_payment_verified',
          message: 'Payment verified and marked as paid via webhook',
          metadata: JSON.stringify({
            tx_ref,
            transactionId,
            amount: order.amount,
          }),
        },
      });
    });

    await setCachedVerification(tx_ref, 'paid');
    revalidatePath('/dashboard');
    revalidatePath('/orders');

    logger.info('webhook.flutterwave.order_paid', { orderId: order.id, tx_ref });

    // Send email notification to seller
    const orderWithProduct = await db.order.findUnique({
      where: { id: order.id },
      include: {
        product: {
          include: { user: { select: { email: true, name: true } } },
        },
      },
    });

    if (orderWithProduct) {
      try {
        await sendPaymentNotification({
          sellerEmail: orderWithProduct.product.user.email,
          sellerName: orderWithProduct.product.user.name,
          productName: orderWithProduct.product.name,
          amount: formatPrice(orderWithProduct.amount),
          buyerEmail: orderWithProduct.buyerEmail ?? undefined,
        });
      } catch {
        logger.error('webhook.flutterwave.email_failed', { orderId: order.id });
      }

      if (orderWithProduct.buyerEmail) {
        try {
          await sendBuyerReceipt({
            buyerEmail: orderWithProduct.buyerEmail,
            productName: orderWithProduct.product.name,
            amount: formatPrice(orderWithProduct.amount),
            transactionReference: orderWithProduct.transactionReference,
          });
        } catch {
          logger.error('webhook.flutterwave.buyer_receipt_failed', { orderId: order.id });
        }
      }
    }
  } catch (error: unknown) {
    if (
      error instanceof Error &&
      'code' in error &&
      (error as { code: string }).code === 'P2002'
    ) {
      return NextResponse.json({ received: true });
    }

    await db.paymentLog.create({
      data: {
        orderId: null,
        event: 'webhook_processing_error',
        message: error instanceof Error ? error.message : String(error),
        metadata: JSON.stringify({ tx_ref }),
      },
    }).catch(() => {});

    logger.error('webhook.flutterwave.processing_error', {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }

  return NextResponse.json({ received: true });
}
