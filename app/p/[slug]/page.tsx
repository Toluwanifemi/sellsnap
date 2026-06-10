import type { Metadata } from 'next';
import { cache } from 'react';

import { db } from '@/lib/db';
import { formatPrice } from '@/lib/format';
import { CheckoutButton } from '@/components/features/CheckoutButton';
import styles from './page.module.css';

const getProduct = cache(async (slug: string) => {
  return db.product.findUnique({
    where: { uniqueSlug: slug },
    include: { user: { select: { businessName: true } } },
  });
});

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);

  if (!product || product.archivedAt) {
    return { title: 'Product Not Available — SellSnap' };
  }

  return {
    title: `${product.name} — ${formatPrice(product.price)}`,
    description: product.description.substring(0, 160),
    openGraph: {
      title: `${product.name} — ${formatPrice(product.price)}`,
      description: product.description.substring(0, 160),
      images: [{ url: product.imageUrl, width: 1200, height: 630, alt: product.name }],
      type: 'website',
    },
  };
}

export default async function ProductPage({ params }: PageProps) {
  const { slug } = await params;

  const product = await getProduct(slug);

  if (!product || product.archivedAt) {
    return (
      <div className={styles.page}>
        <div className={styles.content} style={{ textAlign: 'center', paddingTop: '120px' }}>
          <h1 className={styles.name}>Product Not Available</h1>
          <p className={styles.description}>This product is no longer available.</p>
          <div className={styles.footer}>
            Powered by <a href="/" className={styles.footerLink}>SellSnap</a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.imageColumn}>
          <img src={product.imageUrl} alt={product.name} className={styles.productImage} />
        </div>

        <div className={styles.formColumn}>
          <p className={styles.seller}>{product.user.businessName}</p>
          <h1 className={styles.name}>{product.name}</h1>
          <p className={styles.price}>{formatPrice(product.price)}</p>

          <div className={styles.divider} />

          <p className={styles.description}>{product.description}</p>

          <CheckoutButton productId={product.id} price={product.price} />
        </div>
      </div>

      <div className={styles.footer}>
        Powered by <a href="/" className={styles.footerLink}>SellSnap</a>
      </div>
    </div>
  );
}
