import { cookies } from 'next/headers';
import { randomBytes } from 'crypto';
import bcrypt from 'bcryptjs';

import { db } from '@/lib/db';

const SESSION_COOKIE_NAME = 'sellsnap_session';
const SESSION_EXPIRY_DAYS = 30;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export async function createSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString('hex');
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + SESSION_EXPIRY_DAYS);

  await db.session.create({
    data: {
      userId,
      token,
      expiresAt,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    expires: expiresAt,
    path: '/',
  });

  return token;
}

export async function getSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!token) return null;

  const session = await db.session.findUnique({
    where: { token },
      include: { user: { select: { id: true, name: true, email: true, businessName: true, onboardingComplete: true } } },
  });

  if (!session) return null;

  if (new Date() > session.expiresAt) {
    await db.session.delete({ where: { id: session.id } });
    return null;
  }

  return {
    userId: session.userId,
    user: session.user,
  };
}

export async function createPasswordResetToken(email: string): Promise<string> {
  const token = randomBytes(32).toString('hex');
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + 1);

  await db.passwordResetToken.create({
    data: { email, token, expiresAt },
  });

  return token;
}

export async function verifyPasswordResetToken(token: string) {
  const record = await db.passwordResetToken.findUnique({ where: { token } });

  if (!record) return null;
  if (new Date() > record.expiresAt) {
    await db.passwordResetToken.delete({ where: { id: record.id } });
    return null;
  }

  return record;
}

export async function destroyPasswordResetToken(token: string): Promise<void> {
  await db.passwordResetToken.deleteMany({ where: { token } });
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (token) {
    await db.session.deleteMany({ where: { token } });
  }

  cookieStore.delete(SESSION_COOKIE_NAME);
}
