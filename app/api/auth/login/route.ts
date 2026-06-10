import { NextRequest, NextResponse } from 'next/server';

import { db } from '@/lib/db';
import { verifyPassword, createSession } from '@/lib/auth';
import { loginSchema } from '@/lib/validators/auth';
import { logger } from '@/lib/logger';
import { rateLimit } from '@/lib/rate-limit';
import type { ApiSuccess, ApiFailure } from '@/types';

const loginRateLimit = { windowMs: 60 * 1000, maxRequests: 5 };

export async function POST(req: NextRequest) {
  try {
    if (!rateLimit(`login_${req.headers.get('x-forwarded-for') ?? 'unknown'}`, loginRateLimit)) {
      return NextResponse.json<ApiFailure>(
        { ok: false, error: { code: 'rate_limited', message: 'Too many attempts. Try again later.' } },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json<ApiFailure>(
        { ok: false, error: { code: 'invalid_input', message: 'Check your input and try again.' } },
        { status: 400 }
      );
    }

    const { password } = parsed.data;
    const email = parsed.data.email.toLowerCase();

    const user = await db.user.findUnique({ where: { email } });
    if (!user) {
      return NextResponse.json<ApiFailure>(
        { ok: false, error: { code: 'invalid_credentials', message: 'Invalid email or password.' } },
        { status: 401 }
      );
    }

    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      return NextResponse.json<ApiFailure>(
        { ok: false, error: { code: 'invalid_credentials', message: 'Invalid email or password.' } },
        { status: 401 }
      );
    }

    await createSession(user.id);

    return NextResponse.json<ApiSuccess<{ userId: string }>>(
      { ok: true, data: { userId: user.id } }
    );
  } catch (error) {
    logger.error('api.auth.login.failed', { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json<ApiFailure>(
      { ok: false, error: { code: 'server_error', message: 'Something went wrong. Please try again.' } },
      { status: 500 }
    );
  }
}
