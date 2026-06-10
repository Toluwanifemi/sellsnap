import { NextRequest, NextResponse } from 'next/server';
import { randomBytes } from 'crypto';
import { z } from 'zod';

import { db } from '@/lib/db';
import { flw } from '@/lib/flutterwave';
import { logger } from '@/lib/logger';
import { rateLimit } from '@/lib/rate-limit';
import type { ApiSuccess, ApiFailure } from '@/types';

const orderSchema = z.object({
  productId: z.string().min(1),
  buyerName: z.string().min(1).max(200).optional(),
  buyerEmail: z.string().email().optional(),
});

const orderRateLimit = { windowMs: 60 * 1000, maxRequests: 10 };

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown';

    const origin = req.headers.get('origin') ?? req.headers.get('referer');
    const allowedOrigin = process.env.NEXTAUTH_URL ?? 'http://localhost:3000';
    if (origin && !origin.startsWith(allowedOrigin)) {
      return NextResponse.json<ApiFailure>(
        { ok: false, error: { code: 'forbidden', message: 'Cross-origin requests are not allowed.' } },
        { status: 403 }
      );
    }

    if (!(await rateLimit(ip, orderRateLimit))) {
      return NextResponse.json<ApiFailure>(
        { ok: false, error: { code: 'rate_limited', message: 'Too many attempts. Try again later.' } },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = orderSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json<ApiFailure>(
        { ok: false, error: { code: 'invalid_input', message: 'Invalid request.' } },
        { status: 400 }
      );
    }

    const { productId, buyerName, buyerEmail } = parsed.data;

    const product = await db.product.findUnique({
      where: { id: productId },
      include: { user: { select: { businessName: true } } },
    });

    if (!product || product.archivedAt) {
      return NextResponse.json<ApiFailure>(
        { ok: false, error: { code: 'not_found', message: 'This product is no longer available.' } },
        { status: 404 }
      );
    }

    const txRef = `sellsnap_${product.id}_${randomBytes(8).toString('hex')}`;

    const order = await db.order.create({
      data: {
        productId: product.id,
        buyerName: buyerName ?? null,
        buyerEmail: buyerEmail ?? null,
        amount: product.price,
        transactionReference: txRef,
      },
    });

    await db.paymentLog.create({
      data: {
        orderId: order.id,
        event: 'order_created',
        message: 'Payment initialized for product',
        metadata: JSON.stringify({
          productId: product.id,
          amount: product.price,
        }),
      },
    });

    const appUrl = process.env.NEXTAUTH_URL ?? 'http://localhost:3000';

    const paymentResponse = await flw.createPayment({
      tx_ref: txRef,
      amount: product.price / 100,
      currency: 'NGN',
      redirect_url: `${appUrl}/p/${product.uniqueSlug}/success?tx_ref=${txRef}`,
      customer: {
        email: buyerEmail ?? 'buyer@sellsnap.app',
        name: 'Buyer',
      },
      customizations: {
        title: product.user.businessName,
        description: product.name,
        logo: `${appUrl}/logo.png`,
      },
      meta: {
        order_id: order.id,
        product_id: product.id,
        seller_id: product.userId,
      },
    });

    return NextResponse.json<ApiSuccess<{ checkoutUrl: string; orderId: string }>>(
      { ok: true, data: { checkoutUrl: paymentResponse.data.link, orderId: order.id } },
      { status: 201 }
    );
  } catch (error) {
    logger.error('api.orders.create.failed', { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json<ApiFailure>(
      { ok: false, error: { code: 'server_error', message: 'Something went wrong. Please try again.' } },
      { status: 500 }
    );
  }
}
