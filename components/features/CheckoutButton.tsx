'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { formatPrice } from '@/lib/format';
import styles from './CheckoutButton.module.css';

type CheckoutButtonProps = {
  productId: string;
  price: number;
};

export function CheckoutButton({ productId, price }: CheckoutButtonProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');

  function handleEmailChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value;
    setEmail(value);
    if (value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
      setEmailError('Enter a valid email address');
    } else {
      setEmailError('');
    }
  }

  async function handleCheckout() {
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setEmailError('Enter a valid email address');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId,
          buyerName: name.trim() || undefined,
          buyerEmail: email.trim() || undefined,
        }),
      });

      const data = await res.json();

      if (!data.ok) {
        setError(data.error.message);
        return;
      }

      window.location.href = data.data.checkoutUrl;
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className={styles.checkout}>
      <Input
        label="Your name"
        type="text"
        placeholder="John Doe"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />

      <Input
        label="Email (optional)"
        type="email"
        placeholder="your@email.com"
        value={email}
        onChange={handleEmailChange}
        error={emailError}
        helperText={emailError ? undefined : 'For your receipt'}
      />

      {error && <div className={styles.error}>{error}</div>}

      <Button size="lg" fullWidth isLoading={isLoading} onClick={handleCheckout}>
        Pay {formatPrice(price)} Now
      </Button>
    </div>
  );
}
