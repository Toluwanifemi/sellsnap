import { randomBytes } from 'crypto';

import { db } from '@/lib/db';

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function randomSuffix(): string {
  return randomBytes(4).toString('hex');
}

export async function generateUniqueSlug(productName: string): Promise<string> {
  const base = slugify(productName);
  let slug = `${base}-${randomSuffix()}`;
  let attempts = 0;

  while (attempts < 10) {
    const existing = await db.product.findUnique({ where: { uniqueSlug: slug } });
    if (!existing) return slug;
    slug = `${base}-${randomSuffix()}`;
    attempts++;
  }

  slug = `${base}-${Date.now()}`;
  return slug;
}
