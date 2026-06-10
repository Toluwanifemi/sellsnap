import { NextRequest, NextResponse } from 'next/server';

import { revalidatePath } from 'next/cache';
import { getCachedVerification, setCachedVerification } from '@/lib/cache';
import { db } from '@/lib/db';
import { flw } from '@/lib/flutterwave';
import { sendBuyerReceipt } from '@/lib/email';
import { formatPrice } from '@/lib/format';
import { logger } from '@/lib/logger';
import type { ApiFailure, ApiSuccess } from '@/types';

// How long to wait for the Flutterwave webhook before falling back to direct API verification.
// Set low (8s) so the fallback triggers within the first few polls on the success page.
// The optimistic lock (updateMany WHERE status='pending') prevents any race with the webhook.
const WEBHOOK_GRACE_PERIOD_MS = 8_000;

export async function GET(req: NextRequest) {
  const txRef = req.nextUrl.searchParams.get('tx_ref');
  const transactionIdParam = req.nextUrl.searchParams.get('transaction_id');

  if (!txRef) {
    return NextResponse.json<ApiFailure>(
      { ok: false, error: { code: 'missing_param', message: 'tx_ref is required.' } },
      { status: 400 }
    );
  }

  try {
    const order = await db.order.findFirst({
      where: { transactionReference: txRef },
      include: {
        product: { select: { name: true, uniqueSlug: true } },
      },
    });

    if (!order) {
      return NextResponse.json<ApiFailure>(
        { ok: false, error: { code: 'not_found', message: 'Order not found.' } },
        { status: 404 }
      );
    }

    let currentStatus = order.status;

    if (
      currentStatus === 'pending' &&
      Date.now() - order.createdAt.getTime() >= WEBHOOK_GRACE_PERIOD_MS
    ) {
      await db.paymentLog.create({
        data: {
          orderId: order.id,
          event: 'fallback_verification_started',
          message: 'Webhook grace period elapsed, starting fallback verification',
          metadata: JSON.stringify({ txRef, elapsed: Date.now() - order.createdAt.getTime() }),
        },
      }).catch(() => {});

      try {
        const cachedStatus = await getCachedVerification(txRef);
        if (cachedStatus === 'paid') {
          currentStatus = 'paid';
          return NextResponse.json<ApiSuccess<{
            status: string;
            amount: string;
            orderId: string;
            productName: string;
            productSlug: string;
          }>>({
            ok: true,
            data: {
              status: currentStatus,
              amount: formatPrice(order.amount),
              orderId: order.id,
              productName: order.product.name,
              productSlug: order.product.uniqueSlug,
            },
          });
        }

        const verification = transactionIdParam
          ? await flw.verifyTransaction(Number(transactionIdParam))
          : await flw.verifyTransactionByTxRef(txRef);

        if (
          verification.status === 'success' &&
          verification.data.status === 'successful' &&
          verification.data.currency === 'NGN' &&
          Number(verification.data.amount) >= order.amount / 100
        ) {
          await db.$transaction(async (tx) => {
            const result = await tx.order.updateMany({
              where: { id: order.id, status: 'pending' },
              data: { status: 'paid' },
            });

            if (result.count === 0) {
              const updated = await tx.order.findUnique({ where: { id: order.id } });
              currentStatus = updated?.status ?? currentStatus;
              return;
            }

            await tx.payment.create({
              data: {
                orderId: order.id,
                gatewayReference: String(verification.data.id),
                status: 'success',
                paidAt: new Date(),
              },
            });

            await tx.paymentLog.create({
              data: {
                orderId: order.id,
                event: 'fallback_verified',
                message: 'Payment verified and marked as paid via fallback',
                metadata: JSON.stringify({ txRef, transactionId: verification.data.id }),
              },
            });

            currentStatus = 'paid';
          });
          await setCachedVerification(txRef, 'paid');
          revalidatePath('/dashboard');
          revalidatePath('/orders');

          if (order.buyerEmail) {
            sendBuyerReceipt({
              buyerEmail: order.buyerEmail,
              productName: order.product.name,
              amount: formatPrice(order.amount),
              transactionReference: txRef,
            }).catch(() => {});
          }

          logger.info('api.orders.status.fallback_verified', {
            orderId: order.id,
            txRef,
          });
        } else {
          await db.paymentLog.create({
            data: {
              orderId: order.id,
              event: 'fallback_verification_mismatch',
              message: 'Fallback verification checks failed',
              metadata: JSON.stringify({
                txRef,
                verificationStatus: verification.status,
                paymentStatus: verification.data.status,
                currency: verification.data.currency,
                amount: verification.data.amount,
                expectedAmount: order.amount / 100,
              }),
            },
          }).catch(() => {});
        }
      } catch (error) {
        if (
          error instanceof Error &&
          'code' in error &&
          (error as { code: string }).code === 'P2002'
        ) {
          const updated = await db.order.findFirst({
            where: { transactionReference: txRef },
          });
          if (updated) currentStatus = updated.status;
        } else {
          await db.paymentLog.create({
            data: {
              orderId: order.id,
              event: 'fallback_verification_failed',
              message: error instanceof Error ? error.message : String(error),
              metadata: JSON.stringify({ txRef }),
            },
          }).catch(() => {});

          logger.warn('api.orders.status.verification_failed', {
            txRef,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }
    }

    return NextResponse.json<ApiSuccess<{
      status: string;
      amount: string;
      orderId: string;
      productName: string;
      productSlug: string;
    }>>({
      ok: true,
      data: {
        status: currentStatus,
        amount: formatPrice(order.amount),
        orderId: order.id,
        productName: order.product.name,
        productSlug: order.product.uniqueSlug,
      },
    });
  } catch {
    return NextResponse.json<ApiFailure>(
      { ok: false, error: { code: 'server_error', message: 'Something went wrong.' } },
      { status: 500 }
    );
  }
}
