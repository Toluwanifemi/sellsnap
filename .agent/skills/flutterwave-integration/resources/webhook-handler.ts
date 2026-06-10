import { db } from '@/lib/db';
import { createHmac } from 'crypto';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { flw } from '@/lib/flutterwave';

interface FlutterwaveWebhookPayload {
  webhook: {
    id: string;
    tx_ref: string;
    event: 'charge.completed' | 'charge.failed' | string;
    data: {
      id: number;
      tx_ref: string;
      amount: number;
      currency: string;
      status: 'successful' | 'failed' | string;
      customer: {
        email: string;
        name: string;
      };
    };
  };
}

function verifySignature(payload: string, signature: string | null): boolean {
  if (!signature || !process.env.FLW_SECRET_HASH) return false;
  const hash = createHmac('sha256', process.env.FLW_SECRET_HASH)
    .update(payload)
    .digest('hex');
  return `Bearer ${hash}` === signature;
}

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get('verif-hash');

  if (!verifySignature(rawBody, signature)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let payload: FlutterwaveWebhookPayload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }

  const { id: transactionId, tx_ref, event } = payload.webhook;
  const { amount, currency, status: flwStatus, customer } = payload.webhook.data;

  if (event !== 'charge.completed' || flwStatus !== 'successful') {
    return NextResponse.json({ received: true });
  }

  try {
    const order = await db.order.findFirst({
      where: { transactionReference: tx_ref },
    });

    if (!order) {
      console.warn(`[flutterwave-webhook] Order not found for tx_ref: ${tx_ref}`);
      return NextResponse.json({ received: true });
    }

    if (order.status === 'paid') {
      return NextResponse.json({ received: true });
    }

    const verification = await flw.verifyTransaction(transactionId);

    if (
      verification.status !== 'success' ||
      verification.data.status !== 'successful' ||
      verification.data.currency !== 'NGN' ||
      Number(verification.data.amount) !== order.amount / 100 ||
      verification.data.tx_ref !== order.transactionReference
    ) {
      console.warn('[flutterwave-webhook] Verification mismatch:', {
        tx_ref,
        orderId: order.id,
        verificationStatus: verification.data.status,
      });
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
    });
  } catch (error: unknown) {
    if (
      error instanceof Error &&
      'code' in error &&
      (error as { code: string }).code === 'P2002'
    ) {
      return NextResponse.json({ received: true });
    }

    console.error('[flutterwave-webhook] Error processing webhook:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }

  return NextResponse.json({ received: true });
}