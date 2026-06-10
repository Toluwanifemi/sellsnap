'use client';

import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Upload, Zap, Check } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import styles from './page.module.css';

const categories = [
  'Fashion',
  'Food & Drinks',
  'Electronics',
  'Beauty & Personal Care',
  'Home & Furniture',
  'Health & Wellness',
  'Books & Stationery',
  'Sports & Outdoors',
  'Services',
  'Other',
];

function OnboardingWizard({ userName }: { userName: string }) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const [businessCategory, setBusinessCategory] = useState('');
  const [phone, setPhone] = useState('');
  const [productName, setProductName] = useState('');
  const [productDescription, setProductDescription] = useState('');
  const [productPrice, setProductPrice] = useState('');
  const [productImageUrl, setProductImageUrl] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [categoryFilled, setCategoryFilled] = useState(false);
  const [phoneFilled, setPhoneFilled] = useState(false);
  const [nameFilled, setNameFilled] = useState(false);

  const [step, setStep] = useState(1);

  function canContinueStep2() {
    return categoryFilled && phoneFilled;
  }

  function clearError() {
    setError('');
  }

  function handleCategoryChange(value: string) {
    setBusinessCategory(value);
    setCategoryFilled(value.length > 0);
    if (fieldErrors.businessCategory && value) {
      setFieldErrors((prev) => { const next = { ...prev }; delete next.businessCategory; return next; });
    }
  }

  function handleCategoryBlur() {
    if (!businessCategory) {
      setFieldErrors((prev) => ({ ...prev, businessCategory: 'Field cannot be empty' }));
      setCategoryFilled(false);
    }
  }

  function handlePhoneChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value;
    setPhone(value);
    setPhoneFilled(value.length > 0);
    if (fieldErrors.phone && value) {
      setFieldErrors((prev) => { const next = { ...prev }; delete next.phone; return next; });
    }
  }

  function handlePhoneBlur() {
    if (!phone) {
      setFieldErrors((prev) => ({ ...prev, phone: 'Field cannot be empty' }));
      setPhoneFilled(false);
    }
  }

  function handleNameChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value;
    setProductName(value);
    if (fieldErrors.productName && value) {
      setFieldErrors((prev) => { const next = { ...prev }; delete next.productName; return next; });
    }
  }

  function handleNameBlur() {
    if (!productName.trim()) {
      setFieldErrors((prev) => ({ ...prev, productName: 'This field must not be empty' }));
      setNameFilled(false);
    }
  }

  function handlePriceChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value;
    setProductPrice(value);
    if (fieldErrors.productPrice && value) {
      setFieldErrors((prev) => { const next = { ...prev }; delete next.productPrice; return next; });
    }
  }

  function handlePriceBlur() {
    if (!productPrice) {
      setFieldErrors((prev) => ({ ...prev, productPrice: 'This field must not be empty' }));
    }
  }

  async function handleFinish() {
    const errors: Record<string, string> = {};

    if (!productName.trim()) {
      errors.productName = 'This field must not be empty';
    }
    if (!productPrice) {
      errors.productPrice = 'This field must not be empty';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const res = await fetch('/api/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessCategory,
          phone,
          productName: productName.trim() || undefined,
          productDescription: productDescription.trim() || undefined,
          productPrice: productPrice ? Number(productPrice) : undefined,
          productImageUrl: productImageUrl.trim() || undefined,
        }),
      });

      const data = await res.json();

      if (!data.ok) {
        setError(data.error?.message ?? 'Something went wrong.');
        return;
      }

      router.push('/dashboard');
      router.refresh();
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleSkip() {
    setIsLoading(true);
    setError('');

    try {
      const res = await fetch('/api/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skip: true }),
      });

      const data = await res.json();

      if (!data.ok) {
        setError(data.error?.message ?? 'Something went wrong.');
        return;
      }

      router.push('/dashboard');
      router.refresh();
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Card className={styles.card}>
      <div className={styles.stepperContainer}>
        <div className={`${styles.stepCircle} ${step > 1 ? styles.stepCompleted : step === 1 ? styles.stepActive : styles.stepInactive}`}>
          {step > 1 ? <Check size={20} strokeWidth={3} /> : '1'}
        </div>
        <div className={`${styles.stepLine} ${step > 1 ? styles.stepLineActive : ''}`} />
        <div className={`${styles.stepCircle} ${step > 2 ? styles.stepCompleted : step === 2 ? styles.stepActive : styles.stepInactive}`}>
          {step > 2 ? <Check size={20} strokeWidth={3} /> : '2'}
        </div>
        <div className={`${styles.stepLine} ${step > 2 ? styles.stepLineActive : ''}`} />
        <div className={`${styles.stepCircle} ${step > 3 ? styles.stepCompleted : step === 3 ? styles.stepActive : styles.stepInactive}`}>
          {step > 3 ? <Check size={20} strokeWidth={3} /> : '3'}
        </div>
      </div>

      {error && <div className={styles.errorBanner}>{error}</div>}

      {step === 1 && (
        <div className={styles.stepContent}>
          <div className={styles.welcome}>
            <h2 className={styles.heroHeadline}>Welcome, {userName}! 👋</h2>
            <p className={styles.heroSubtitle}>Turn any product into a payment link. Sell instantly on Whatsapp and get paid immediately.</p>
          </div>

          <div className={styles.ctaWrap}>
            <Button
              type="button"
              size="lg"
              onClick={() => setStep(2)}
            >
              Create Your First Product
            </Button>
          </div>

          <button type="button" onClick={handleSkip} disabled={isLoading} className={styles.skipLink}>
            Skip Onboarding
          </button>
        </div>
      )}

      {step === 2 && (
        <div className={styles.stepContent}>
          <h2 className={styles.heading}>You&apos;re almost there!</h2>
          <p className={styles.subtitle}>Finish setting up your business profile</p>

          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel}>Business Category</label>
            <select
              value={businessCategory}
              onChange={(e) => handleCategoryChange(e.target.value)}
              onBlur={handleCategoryBlur}
              onFocus={clearError}
              className={`${styles.select} ${fieldErrors.businessCategory ? styles.selectError : ''}`}
              required
            >
              <option value="">Select a category</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
            {fieldErrors.businessCategory && <span className={styles.fieldError}>{fieldErrors.businessCategory}</span>}
          </div>

          <Input
            label="Phone Number"
            name="phone"
            type="tel"
            placeholder="080 1234 5678"
            value={phone}
            error={fieldErrors.phone}
            onChange={handlePhoneChange}
            onBlur={handlePhoneBlur}
            onFocus={clearError}
          />

          <Button
            type="button"
            fullWidth
            size="lg"
            onClick={() => setStep(3)}
            disabled={!canContinueStep2()}
          >
            Continue
          </Button>

          <div className={styles.step2Nav}>
            <button type="button" onClick={() => setStep(1)} className={styles.navLink}>
              Go back
            </button>
            <button type="button" onClick={handleSkip} disabled={isLoading} className={styles.navLink}>
              Skip
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className={styles.stepContent}>
          <h2 className={styles.heading} style={{ textAlign: 'left' }}>Create your first product</h2>
          <p className={`${styles.subtitle} ${styles.hideOnMobile}`} style={{ textAlign: 'left', lineHeight: 1 }}>Add a product so you can start selling right away</p>

          <Input
            label="Product Name"
            name="productName"
            type="text"
            placeholder="e.g. Ankara Gown"
            value={productName}
            error={fieldErrors.productName}
            onChange={handleNameChange}
            onBlur={handleNameBlur}
            onFocus={clearError}
          />

          <Input
            label="Description"
            name="productDescription"
            type="text"
            placeholder="e.g. Premium quality, size M, available in 3 colours"
            value={productDescription}
            onChange={(e) => setProductDescription(e.target.value)}
          />

          <Input
            label="Price (₦)"
            name="productPrice"
            type="number"
            placeholder="5000"
            min={0}
            value={productPrice}
            error={fieldErrors.productPrice}
            onChange={handlePriceChange}
            onBlur={handlePriceBlur}
            onFocus={clearError}
          />

          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel}>Product Image</label>
            <label className={styles.uploadArea}>
              <input
                type="file"
                accept="image/*"
                className={styles.fileInput}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;

                  const preview = URL.createObjectURL(file);
                  setImagePreview(preview);

                  setIsUploading(true);
                  try {
                    const formData = new FormData();
                    formData.append('file', file);

                    const res = await fetch('/api/upload', {
                      method: 'POST',
                      body: formData,
                    });

                    const data = await res.json();
                    if (data.ok) {
                      setProductImageUrl(data.data.url);
                    }
                  } catch {
                    setImagePreview(null);
                  } finally {
                    setIsUploading(false);
                  }
                }}
              />
              {imagePreview ? (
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

          <Button
            type="button"
            fullWidth
            size="lg"
            onClick={handleFinish}
            isLoading={isLoading}
          >
            Create Product &amp; Go to Dashboard
          </Button>

          <button type="button" onClick={handleSkip} disabled={isLoading} className={styles.skipLink}>
            Skip for now, I&rsquo;ll do this later
          </button>
        </div>
      )}
    </Card>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={null}>
      <OnboardingPageInner />
    </Suspense>
  );
}

function OnboardingPageInner() {
  const searchParams = useSearchParams();
  const name = searchParams.get('name') ?? 'there';
  return <OnboardingWizard userName={name} />;
}
