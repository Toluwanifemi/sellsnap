import { notFound } from 'next/navigation';

import { getSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { PageHeader } from '@/components/shared/PageHeader';
import { ProductForm } from '@/components/product/ProductForm';

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  if (!session) return null;

  const product = await db.product.findUnique({ where: { id } });

  if (!product || product.userId !== session.userId || product.archivedAt) {
    notFound();
  }

  return (
    <>
      <PageHeader title="Edit Product" subtitle={product.name} />
      <ProductForm
        mode="edit"
        productId={product.id}
        defaultValues={{
          name: product.name,
          description: product.description,
          price: product.price,
          imageUrl: product.imageUrl,
        }}
      />
    </>
  );
}
