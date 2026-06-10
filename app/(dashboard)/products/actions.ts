'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { generateUniqueSlug } from '@/lib/slug';
import { logger } from '@/lib/logger';

const productSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(200),
  description: z.string().min(10, 'Description must be at least 10 characters').max(2000),
  price: z.coerce.number().min(100, 'Minimum price is ₦1 (100 kobo)').int(),
  imageUrl: z.string().refine(
    (val) => val.startsWith('/') || URL.canParse(val),
    'A valid image URL is required'
  ),
});

type ActionResult =
  | { ok: true; data?: unknown }
  | { ok: false; error: { code: string; message: string } };

export async function createProduct(formData: FormData): Promise<ActionResult> {
  try {
    const session = await getSession();
    if (!session) {
      return { ok: false, error: { code: 'unauthorized', message: 'Please sign in.' } };
    }

    const raw = {
      name: formData.get('name'),
      description: formData.get('description'),
      price: Number(formData.get('price')) * 100,
      imageUrl: formData.get('imageUrl'),
    };

    const parsed = productSchema.safeParse(raw);
    if (!parsed.success) {
      const firstError = parsed.error.issues[0]?.message ?? 'Please check your entries.';
      return { ok: false, error: { code: 'invalid_input', message: firstError } };
    }

    const uniqueSlug = await generateUniqueSlug(parsed.data.name);

    const product = await db.product.create({
      data: {
        userId: session.userId,
        name: parsed.data.name,
        description: parsed.data.description,
        price: parsed.data.price,
        imageUrl: parsed.data.imageUrl,
        uniqueSlug,
      },
    });

    revalidatePath('/products');
    revalidatePath('/dashboard');
    return { ok: true, data: { id: product.id, slug: product.uniqueSlug } };
  } catch (error) {
    logger.error('action.create_product.failed', { error: error instanceof Error ? error.message : String(error) });
    return { ok: false, error: { code: 'server_error', message: 'Something went wrong.' } };
  }
}

export async function updateProduct(productId: string, formData: FormData): Promise<ActionResult> {
  try {
    const session = await getSession();
    if (!session) {
      return { ok: false, error: { code: 'unauthorized', message: 'Please sign in.' } };
    }

    const product = await db.product.findUnique({ where: { id: productId } });
    if (!product || product.userId !== session.userId) {
      return { ok: false, error: { code: 'forbidden', message: 'You do not have permission.' } };
    }

    const raw = {
      name: formData.get('name'),
      description: formData.get('description'),
      price: Number(formData.get('price')) * 100,
      imageUrl: formData.get('imageUrl'),
    };

    const parsed = productSchema.safeParse(raw);
    if (!parsed.success) {
      const firstError = parsed.error.issues[0]?.message ?? 'Please check your entries.';
      return { ok: false, error: { code: 'invalid_input', message: firstError } };
    }

    await db.product.update({
      where: { id: productId },
      data: {
        name: parsed.data.name,
        description: parsed.data.description,
        price: parsed.data.price,
        imageUrl: parsed.data.imageUrl,
      },
    });

    revalidatePath('/products');
    revalidatePath('/dashboard');
    return { ok: true };
  } catch (error) {
    logger.error('action.update_product.failed', { error: error instanceof Error ? error.message : String(error) });
    return { ok: false, error: { code: 'server_error', message: 'Something went wrong.' } };
  }
}

export async function deleteProduct(productId: string): Promise<ActionResult> {
  try {
    const session = await getSession();
    if (!session) {
      return { ok: false, error: { code: 'unauthorized', message: 'Please sign in.' } };
    }

    const product = await db.product.findUnique({ where: { id: productId } });
    if (!product || product.userId !== session.userId) {
      return { ok: false, error: { code: 'forbidden', message: 'You do not have permission.' } };
    }

    await db.product.update({
      where: { id: productId },
      data: { archivedAt: new Date() },
    });

    revalidatePath('/products');
    revalidatePath('/dashboard');
    return { ok: true };
  } catch (error) {
    logger.error('action.delete_product.failed', { error: error instanceof Error ? error.message : String(error) });
    return { ok: false, error: { code: 'server_error', message: 'Something went wrong.' } };
  }
}
