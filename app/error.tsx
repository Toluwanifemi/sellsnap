'use client';

import { Button } from '@/components/ui/Button';

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        textAlign: 'center',
        backgroundColor: 'var(--color-background)',
      }}
    >
      <span style={{ fontSize: '64px', marginBottom: '24px' }}>⚠️</span>
      <h1
        style={{
          fontFamily: 'var(--typo-headline-medium-font-family)',
          fontSize: 'var(--typo-headline-medium-font-size)',
          fontWeight: 600,
          color: 'var(--color-on-surface)',
          marginBottom: '8px',
        }}
      >
        Something went wrong
      </h1>
      <p
        style={{
          fontFamily: 'var(--typo-body-large-font-family)',
          fontSize: 'var(--typo-body-large-font-size)',
          color: 'var(--color-on-surface-variant)',
          marginBottom: '32px',
          maxWidth: '400px',
        }}
      >
        An unexpected error occurred. Please try again later.
      </p>
      <Button onClick={reset}>Try Again</Button>
    </div>
  );
}
