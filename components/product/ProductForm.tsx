'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Upload } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { createProduct, updateProduct } from '@/app/(dashboard)/products/actions';
import styles from './ProductForm.module.css';

type ProductFormProps = {
  mode: 'create' | 'edit';
  productId?: string;
  defaultValues?: {
    name: string;
    description: string;
    price: number;
    imageUrl: string;
  };
};

export function ProductForm({ mode, productId, defaultValues }: ProductFormProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');
  const [imagePreview, setImagePreview] = useState(defaultValues?.imageUrl ?? '');
  const [imageUrl, setImageUrl] = useState(defaultValues?.imageUrl ?? '');

  async function handleImageUpload(file: File) {
    if (!file.type.startsWith('image/')) {
      setError('Only image files are allowed.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('File size must be under 5MB.');
      return;
    }

    setError('');
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await res.json();

      if (!data.ok) {
        setError(data.error?.message ?? 'Upload failed.');
        return;
      }

      const url = data.data.url;
      setImageUrl(url);
      setImagePreview(url);
    } catch {
      setError('Upload failed. Please try again.');
    } finally {
      setIsUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    const formData = new FormData(e.currentTarget);

    let result;
    if (mode === 'edit' && productId) {
      result = await updateProduct(productId, formData);
    } else {
      result = await createProduct(formData);
    }

    if (result.ok) {
      router.push('/products');
      router.refresh();
    } else {
      setError(result.error.message);
    }

    setIsLoading(false);
  }

  return (
    <div className={styles.card}>
      <form onSubmit={handleSubmit} className={styles.form}>
        {error && <div className={styles.errorBanner}>{error}</div>}

        <Input
          label="Product name"
          name="name"
          placeholder="e.g. Black Hoodie"
          required
          defaultValue={defaultValues?.name}
        />

        <Textarea
          label="Description"
          name="description"
          placeholder="Describe your product..."
          required
          minLength={10}
          defaultValue={defaultValues?.description}
        />

        <Input
          label="Price (₦)"
          name="price"
          type="number"
          placeholder="15000"
          required
          min={1}
          step={1}
          defaultValue={defaultValues ? defaultValues.price / 100 : undefined}
          helperText="Enter the price in Naira. It will be stored in kobo automatically."
        />

        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Product Image</label>
          <label className={styles.uploadArea}>
            <input
              type="file"
              accept="image/*"
              className={styles.fileInput}
              disabled={isUploading}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const preview = URL.createObjectURL(file);
                setImagePreview(preview);
                await handleImageUpload(file);
                e.target.value = '';
              }}
            />
            {imagePreview && !isUploading ? (
              <img src={imagePreview} alt="Preview" className={styles.uploadPreview} />
            ) : (
              <div className={styles.uploadPlaceholder}>
                {isUploading ? (
                  <span className={styles.uploadText}>Uploading...</span>
                ) : (
                  <>
                    <Upload size={32} className={styles.uploadIcon} />
                    <span className={styles.uploadText}>Click or drag file to upload. Max size is 5MB</span>
                  </>
                )}
              </div>
            )}
          </label>
        </div>

        <input type="hidden" name="imageUrl" value={imageUrl} />

        <div className={styles.actions}>
          <Button variant="secondary" type="button" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isLoading} size="lg">
            {mode === 'create' ? 'Create Product' : 'Save Changes'}
          </Button>
        </div>
      </form>
    </div>
  );
}
