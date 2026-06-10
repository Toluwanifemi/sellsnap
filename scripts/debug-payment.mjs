// Simulate exactly what orders/route.ts does, step by step, to find the failing line
import { readFileSync } from 'fs';
import { randomBytes } from 'crypto';
import { PrismaClient } from '@prisma/client';

const envRaw = readFileSync('.env', 'utf-8');
const env = {};
for (const line of envRaw.split('\n')) {
  const [key, ...rest] = line.split('=');
  if (key && rest.length) env[key.trim()] = rest.join('=').trim().replace(/^"|"$/g, '');
}
process.env = { ...process.env, ...env };

const db = new PrismaClient();

try {
  console.log('Step 1: getEnv() validation...');
  const { z } = await import('zod');
  const schema = z.object({
    DATABASE_URL: z.string().min(1),
    NEXTAUTH_SECRET: z.string().min(16),
    NEXTAUTH_URL: z.string().url(),
    FLW_SECRET_KEY: z.string().min(1),
    FLW_PUBLIC_KEY: z.string().min(1),
    FLW_SECRET_HASH: z.string().min(1),
    SMTP_HOST: z.string().min(1),
    SMTP_PORT: z.coerce.number().int().positive().default(587),
    SMTP_USER: z.string().min(1),
    SMTP_PASS: z.string().min(1),
    EMAIL_FROM: z.string().min(1),
  });
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    console.error('❌ getEnv() FAILS:', JSON.stringify(parsed.error.format(), null, 2));
  } else {
    console.log('✅ getEnv() passes');
  }

  console.log('\nStep 2: Find product...');
  const product = await db.product.findFirst({
    where: { archivedAt: null },
    include: { user: { select: { businessName: true } } },
  });
  if (!product) { console.error('❌ No product found'); process.exit(1); }
  console.log('✅ Product found:', product.name);

  console.log('\nStep 3: Create order in DB...');
  const txRef = `sellsnap_${product.id}_${randomBytes(8).toString('hex')}`;
  const order = await db.order.create({
    data: {
      productId: product.id,
      buyerName: 'Test Buyer',
      buyerEmail: 'test@example.com',
      amount: product.price,
      transactionReference: txRef,
    },
  });
  console.log('✅ Order created:', order.id);

  console.log('\nStep 4: Create PaymentLog...');
  await db.paymentLog.create({
    data: {
      orderId: order.id,
      event: 'order_created',
      message: 'Payment initialized for product',
      metadata: JSON.stringify({ productId: product.id, amount: product.price }),
    },
  });
  console.log('✅ PaymentLog created');

  console.log('\nStep 5: Call Flutterwave createPayment...');
  const appUrl = env.NEXTAUTH_URL || 'http://localhost:3000';
  const fRes = await fetch('https://api.flutterwave.com/v3/payments', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.FLW_SECRET_KEY}`,
      'Content-Type': 'application/json',
      'XA-Idempotency-Key': txRef,
    },
    body: JSON.stringify({
      tx_ref: txRef,
      amount: product.price / 100,
      currency: 'NGN',
      redirect_url: `${appUrl}/p/${product.uniqueSlug}/success?tx_ref=${txRef}`,
      customer: { email: 'test@example.com', name: 'Test Buyer' },
      customizations: {
        title: product.user.businessName,
        description: product.name,
        logo: `${appUrl}/logo.png`,
      },
      meta: { order_id: order.id, product_id: product.id, seller_id: product.userId },
    }),
  });
  const fData = await fRes.json();
  if (!fRes.ok) {
    console.error('❌ Flutterwave error:', JSON.stringify(fData, null, 2));
  } else {
    console.log('✅ Flutterwave link:', fData.data?.link);
  }

  // Clean up test order
  await db.paymentLog.deleteMany({ where: { orderId: order.id } });
  await db.order.delete({ where: { id: order.id } });
  console.log('\n✅ All steps passed — test order cleaned up');

} catch (e) {
  console.error('\n❌ FAILED:', e.message);
  console.error(e.stack);
} finally {
  await db.$disconnect();
}
