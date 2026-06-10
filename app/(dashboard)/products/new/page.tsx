import { PageHeader } from '@/components/shared/PageHeader';
import { ProductForm } from '@/components/product/ProductForm';
import styles from './page.module.css';

export default function NewProductPage() {
  return (
    <>
      <PageHeader title="New Product" subtitle="Create a new product and generate a payment link" contentClassName={styles.tightContent} />
      <ProductForm mode="create" />
    </>
  );
}
