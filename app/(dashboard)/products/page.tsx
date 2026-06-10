import Link from 'next/link';

import { getSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProductCard } from '@/components/product/ProductCard';
import styles from './page.module.css';

export default async function ProductsPage() {
  const session = await getSession();
  if (!session) return null;

  const products = await db.product.findMany({
    where: { userId: session.userId, archivedAt: null },
    orderBy: { createdAt: 'desc' },
  });

  return (
    <>
      <PageHeader
        title="Products"
        subtitle={`${products.length} product${products.length !== 1 ? 's' : ''}`}
        action={
          <Link href="/products/new">
            <Button>+ New Product</Button>
          </Link>
        }
      />

      {products.length === 0 ? (
        <EmptyState
          icon="📦"
          title="No products yet"
          description="Create your first product and start sharing payment links."
          action={
            <Link href="/products/new">
              <Button>Create Product</Button>
            </Link>
          }
        />
      ) : (
        <div className={styles.grid}>
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </>
  );
}
