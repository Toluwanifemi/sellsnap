import { NextRequest, NextResponse } from 'next/server';

import { verifyPasswordResetToken, destroyPasswordResetToken, hashPassword } from '@/lib/auth';
import { db } from '@/lib/db';
import { resetPasswordSchema } from '@/lib/validators/auth';
import { logger } from '@/lib/logger';
import { rateLimit } from '@/lib/rate-limit';
import type { ApiSuccess, ApiFailure } from '@/types';

const resetRateLimit = { windowMs: 60 * 1000, maxRequests: 5 };

export async function POST(req: NextRequest) {
  try {
    if (!rateLimit(`reset_${req.headers.get('x-forwarded-for') ?? 'unknown'}`, resetRateLimit)) {
      return NextResponse.json<ApiFailure>(
        { ok: false, error: { code: 'rate_limited', message: 'Too many attempts. Try again later.' } },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = resetPasswordSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json<ApiFailure>(
        { ok: false, error: { code: 'invalid_input', message: 'Invalid password. Must be at least 8 characters with uppercase, lowercase, and a number.' } },
        { status: 400 }
      );
    }

    const { token, password } = parsed.data;

    const record = await verifyPasswordResetToken(token);
    if (!record) {
      return NextResponse.json<ApiFailure>(
        { ok: false, error: { code: 'invalid_token', message: 'This reset link is invalid or has expired.' } },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(password);

    await db.user.update({
      where: { email: record.email },
      data: { passwordHash },
    });

    await destroyPasswordResetToken(token);

    return NextResponse.json<ApiSuccess<null>>({ ok: true, data: null });
  } catch (error) {
    logger.error('api.auth.reset_password.failed', { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json<ApiFailure>(
      { ok: false, error: { code: 'server_error', message: 'Something went wrong. Please try again.' } },
      { status: 500 }
    );
  }
}
