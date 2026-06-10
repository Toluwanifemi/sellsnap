import Link from 'next/link';

import { Button } from '@/components/ui/Button';

export default function NotFound() {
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
      <span style={{ fontSize: '64px', marginBottom: '24px' }}>🔍</span>
      <h1
        style={{
          fontFamily: 'var(--typo-headline-medium-font-family)',
          fontSize: 'var(--typo-headline-medium-font-size)',
          fontWeight: 600,
          color: 'var(--color-on-surface)',
          marginBottom: '8px',
        }}
      >
        Page not found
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
        The page you're looking for doesn't exist or has been moved.
      </p>
      <Link href="/">
        <Button>Go Home</Button>
      </Link>
    </div>
  );
}
