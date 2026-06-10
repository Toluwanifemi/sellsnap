import { NextRequest, NextResponse } from 'next/server';

import { db } from '@/lib/db';
import { hashPassword, createSession } from '@/lib/auth';
import { signupSchema } from '@/lib/validators/auth';
import { logger } from '@/lib/logger';
import { rateLimit } from '@/lib/rate-limit';
import type { ApiSuccess, ApiFailure } from '@/types';

const signupRateLimit = { windowMs: 60 * 1000, maxRequests: 5 };

export async function POST(req: NextRequest) {
  try {
    if (!rateLimit(`signup_${req.headers.get('x-forwarded-for') ?? 'unknown'}`, signupRateLimit)) {
      return NextResponse.json<ApiFailure>(
        { ok: false, error: { code: 'rate_limited', message: 'Too many attempts. Try again later.' } },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = signupSchema.safeParse(body);

    if (!parsed.success) {
      const firstError = parsed.error.issues[0]?.message ?? 'Check your input and try again.';
      return NextResponse.json<ApiFailure>(
        { ok: false, error: { code: 'invalid_input', message: firstError } },
        { status: 400 }
      );
    }

    const { name, businessName, password } = parsed.data;
    const email = parsed.data.email.toLowerCase();

    const existingUser = await db.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json<ApiFailure>(
        { ok: false, error: { code: 'email_taken', message: 'An account with this email already exists.' } },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const user = await db.user.create({
      data: { name, email, businessName, passwordHash },
    });

    await createSession(user.id);

    return NextResponse.json<ApiSuccess<{ userId: string }>>(
      { ok: true, data: { userId: user.id } },
      { status: 201 }
    );
  } catch (error) {
    logger.error('api.auth.signup.failed', { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json<ApiFailure>(
      { ok: false, error: { code: 'server_error', message: 'Something went wrong. Please try again.' } },
      { status: 500 }
    );
  }
}
