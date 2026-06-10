'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { toast } from '@/components/ui/Toast';
import { formatPrice, formatDate } from '@/lib/format';
import { deleteProduct } from '@/app/(dashboard)/products/actions';
import styles from './ProductCard.module.css';

type ProductCardProps = {
  product: {
    id: string;
    name: string;
    price: number;
    imageUrl: string;
    uniqueSlug: string;
    createdAt: Date;
  };
};

export function ProductCard({ product }: ProductCardProps) {
  const router = useRouter();
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  async function handleCopyLink() {
    const url = `${window.location.origin}/p/${product.uniqueSlug}`;
    await navigator.clipboard.writeText(url);
    toast('Link copied to clipboard!', 'success');
  }

  async function handleDelete() {
    setIsDeleting(true);
    const result = await deleteProduct(product.id);
    if (result.ok) {
      toast('Product deleted', 'success');
      setShowDeleteModal(false);
      router.refresh();
    } else {
      toast(result.error.message, 'error');
    }
    setIsDeleting(false);
  }

  return (
    <>
      <Card hoverable className={styles.card}>
        <img src={product.imageUrl} alt={product.name} className={styles.image} />
        <h3 className={styles.name}>{product.name}</h3>
        <p className={styles.price}>{formatPrice(product.price)}</p>
        <p className={styles.date}>{formatDate(product.createdAt)}</p>
        <div className={styles.actions}>
          <Button variant="primary" size="sm" onClick={handleCopyLink}>
            Copy Link
          </Button>
          <Link href={`/products/${product.id}/edit`}>
            <Button variant="secondary" size="sm">Edit</Button>
          </Link>
          <Button variant="ghost" size="sm" onClick={() => setShowDeleteModal(true)}>
            Delete
          </Button>
        </div>
      </Card>

      <Modal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title="Delete product?"
      >
        <p style={{ color: 'var(--color-on-surface-variant)', marginBottom: '16px' }}>
          This will remove &ldquo;{product.name}&rdquo; and its payment link will show as unavailable.
        </p>
        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
          <Button variant="secondary" onClick={() => setShowDeleteModal(false)}>Cancel</Button>
          <Button variant="danger" onClick={handleDelete} isLoading={isDeleting}>Delete</Button>
        </div>
      </Modal>
    </>
  );
}
