import type { Metadata } from 'next';

import { Suspense } from 'react';

import { AuthForm } from '@/components/features/AuthForm';

export const metadata: Metadata = {
  title: 'Sign In or Sign Up — SellSnap',
  description: 'Sign in or create your SellSnap account.',
};

export default function AuthPage() {
  return (
    <Suspense fallback={null}>
      <AuthForm />
    </Suspense>
  );
}