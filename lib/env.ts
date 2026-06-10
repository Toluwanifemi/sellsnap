import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  // Relaxed to 16 chars minimum to allow shorter dev secrets
  NEXTAUTH_SECRET: z.string().min(16),
  NEXTAUTH_URL: z.string().url(),
  FLW_SECRET_KEY: z.string().min(1),
  FLW_PUBLIC_KEY: z.string().min(1),
  FLW_SECRET_HASH: z.string().min(1),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  // Email — SMTP (Nodemailer). RESEND_API_KEY is no longer used.
  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().min(1),
  SMTP_PASS: z.string().min(1),
  EMAIL_FROM: z.string().min(1),
});

type Env = z.infer<typeof envSchema>;

let _env: Env | null = null;

/**
 * Lazily validates and returns environment variables.
 * Only runs validation on first access, preventing crashes during
 * build steps like `prisma generate` that don't need all vars.
 */
export function getEnv(): Env {
  if (_env) return _env;

  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    const formatted = parsed.error.format();
    console.error('❌ Invalid environment variables:', formatted);
    throw new Error('Invalid environment variables. Check server logs.');
  }

  _env = parsed.data;
  return _env;
}
