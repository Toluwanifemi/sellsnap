import { NextRequest, NextResponse } from 'next/server';

import { db } from '@/lib/db';
import { createPasswordResetToken } from '@/lib/auth';
import { forgotPasswordSchema } from '@/lib/validators/auth';
import { sendPasswordResetEmail } from '@/lib/email';
import { logger } from '@/lib/logger';
import { rateLimit } from '@/lib/rate-limit';
import type { ApiSuccess, ApiFailure } from '@/types';

const forgotRateLimit = { windowMs: 60 * 1000, maxRequests: 3 };

export async function POST(req: NextRequest) {
  try {
    if (!rateLimit(`forgot_${req.headers.get('x-forwarded-for') ?? 'unknown'}`, forgotRateLimit)) {
      return NextResponse.json<ApiFailure>(
        { ok: false, error: { code: 'rate_limited', message: 'Too many attempts. Try again later.' } },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = forgotPasswordSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json<ApiFailure>(
        { ok: false, error: { code: 'invalid_input', message: 'Please enter a valid email address.' } },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();

    const user = await db.user.findUnique({ where: { email } });
    if (!user) {
      return NextResponse.json<ApiSuccess<null>>({ ok: true, data: null });
    }

    const token = await createPasswordResetToken(email);

    await sendPasswordResetEmail({ email, token });

    return NextResponse.json<ApiSuccess<null>>({ ok: true, data: null });
  } catch (error) {
    logger.error('api.auth.forgot_password.failed', { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json<ApiFailure>(
      { ok: false, error: { code: 'server_error', message: 'Something went wrong. Please try again.' } },
      { status: 500 }
    );
  }
}
