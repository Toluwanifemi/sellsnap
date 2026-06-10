import { NextRequest, NextResponse } from 'next/server';

import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { generateUniqueSlug } from '@/lib/slug';
import { logger } from '@/lib/logger';
import type { ApiSuccess, ApiFailure } from '@/types';

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json<ApiFailure>(
        { ok: false, error: { code: 'unauthorized', message: 'Please sign in.' } },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json<ApiFailure>(
        { ok: false, error: { code: 'invalid_input', message: 'No data provided.' } },
        { status: 400 }
      );
    }

    const { businessCategory, phone, productName, productDescription, productPrice, productImageUrl, skip } = body;

    if (skip) {
      await db.user.update({
        where: { id: session.userId },
        data: { onboardingComplete: true },
      });

      return NextResponse.json<ApiSuccess<null>>(
        { ok: true, data: null },
        { status: 200 }
      );
    }

    if (!businessCategory || typeof businessCategory !== 'string') {
      return NextResponse.json<ApiFailure>(
        { ok: false, error: { code: 'invalid_input', message: 'Business category is required.' } },
        { status: 400 }
      );
    }

    if (!phone || typeof phone !== 'string') {
      return NextResponse.json<ApiFailure>(
        { ok: false, error: { code: 'invalid_input', message: 'Phone number is required.' } },
        { status: 400 }
      );
    }

    await db.user.update({
      where: { id: session.userId },
      data: {
        businessCategory,
        phone,
        onboardingComplete: true,
      },
    });

    if (productName && typeof productName === 'string' && productName.trim().length >= 2) {
      const price = typeof productPrice === 'number' && productPrice > 0
        ? Math.round(productPrice * 100)
        : 0;

      const uniqueSlug = await generateUniqueSlug(productName);

      await db.product.create({
        data: {
          userId: session.userId,
          name: productName.trim(),
          description: typeof productDescription === 'string' && productDescription.trim()
            ? productDescription.trim()
            : `Listed during onboarding`,
          price,
          imageUrl: (typeof productImageUrl === 'string' && productImageUrl.trim())
            ? productImageUrl.trim()
            : 'https://placehold.co/600x400/e0e0e0/666?text=Coming+Soon',
          uniqueSlug,
        },
      });
    }

    return NextResponse.json<ApiSuccess<null>>(
      { ok: true, data: null },
      { status: 200 }
    );
  } catch (error) {
    logger.error('api.onboarding.failed', { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json<ApiFailure>(
      { ok: false, error: { code: 'server_error', message: 'Something went wrong. Please try again.' } },
      { status: 500 }
    );
  }
}
