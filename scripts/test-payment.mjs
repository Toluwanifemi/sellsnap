// Find first product in DB and test payment against it
import { PrismaClient } from '@prisma/client';
const db = new PrismaClient();

const product = await db.product.findFirst({ where: { archivedAt: null } });
if (!product) {
  console.log('No products in DB. Create a product first.');
  await db.$disconnect();
  process.exit(0);
}

console.log(`Found product: "${product.name}" (id: ${product.id})`);
console.log(`Price: ${product.price / 100} NGN\n`);
console.log('Testing POST /api/orders...\n');

await db.$disconnect();

const baseUrl = 'http://localhost:3000';
const res = await fetch(`${baseUrl}/api/orders`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Origin': baseUrl,
  },
  body: JSON.stringify({
    productId: product.id,
    buyerEmail: 'test@example.com',
  }),
});

const text = await res.text();
console.log('HTTP Status:', res.status);
try {
  const json = JSON.parse(text);
  console.log('Response:', JSON.stringify(json, null, 2));
} catch {
  console.log('Raw response:', text);
}
