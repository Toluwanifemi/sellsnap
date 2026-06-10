import { PrismaClient } from '@prisma/client';
const db = new PrismaClient();

const stringify = (obj) => JSON.stringify(obj, (_, v) => typeof v === 'bigint' ? Number(v) : v, 2);

try {
  const cols = await db.$queryRawUnsafe("PRAGMA table_info('Order')");
  console.log('=== Order table columns ===');
  for (const col of cols) console.log(' -', col.name, '|', col.type, col.notnull ? 'NOT NULL' : 'nullable');

  const userCols = await db.$queryRawUnsafe("PRAGMA table_info('User')");
  console.log('\n=== User table columns ===');
  for (const col of userCols) console.log(' -', col.name, '|', col.type, col.notnull ? 'NOT NULL' : 'nullable');

} catch (e) {
  console.error('ERROR:', e.message);
} finally {
  await db.$disconnect();
}
