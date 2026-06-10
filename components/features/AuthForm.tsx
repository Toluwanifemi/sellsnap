'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import styles from './AuthForm.module.css';

type AuthFormProps = {
  mode?: 'login' | 'signup';
};

export function AuthForm({ mode: initialMode }: AuthFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nameInputRef = useRef<HTMLInputElement>(null);
  
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode ?? 'signup');
  const [step, setStep] = useState(1);

  useEffect(() => {
    if (mode === 'signup' && step === 1 && searchParams.get('action') === 'get-started') {
      // Delay slightly to ensure render has happened
      setTimeout(() => {
        nameInputRef.current?.focus();
      }, 0);
    }
  }, [mode, step, searchParams]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [nameFilled, setNameFilled] = useState(false);
  const [nameValue, setNameValue] = useState('');
  const [nameFocused, setNameFocused] = useState(false);
  const [emailFilled, setEmailFilled] = useState(false);
  const [emailValue, setEmailValue] = useState('');
  const [businessFilled, setBusinessFilled] = useState(false);
  const [passwordFilled, setPasswordFilled] = useState(false);
  const [passwordValue, setPasswordValue] = useState('');
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [passwordReqs, setPasswordReqs] = useState({
    min8: false,
    upper: false,
    lower: false,
    number: false,
  });
  const switchingRef = useRef(false);
  const [showPassword, setShowPassword] = useState(false);

  function clearError() {
    setError('');
  }

  function switchMode(newMode: 'login' | 'signup') {
    switchingRef.current = false;
    setMode(newMode);
    setStep(1);
    setError('');
    setFieldErrors({});
    setBusinessFilled(false);
    setPasswordFilled(false);
    setPasswordReqs({ min8: false, upper: false, lower: false, number: false });
    setPasswordValue('');
    setPasswordFocused(false);
    setNameValue('');
    setNameFocused(false);
    setEmailValue('');
  }

  function handleNameBlur(e: React.FocusEvent<HTMLInputElement>) {
    if (switchingRef.current) {
      switchingRef.current = false;
      return;
    }
    const value = e.target.value.trim();
    if (!value) {
      setFieldErrors((prev) => ({ ...prev, name: 'Field cannot be empty' }));
      setNameFilled(false);
    } else if (value.length < 2) {
      setFieldErrors((prev) => ({ ...prev, name: 'Full name must be at least 2 characters' }));
      setNameFilled(false);
    } else {
      setNameFilled(true);
    }
  }

  function handleEmailChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value.trim();
    setEmailValue(value);
    const isValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    if (!value || isValid) {
      setEmailFilled(!!value && isValid);
      setFieldErrors((prev) => {
        if (!prev.email) return prev;
        const next = { ...prev };
        delete next.email;
        return next;
      });
    } else {
      setEmailFilled(false);
      setFieldErrors((prev) => ({ ...prev, email: 'Enter a valid email address' }));
    }
  }

  function handleNameChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value.trim();
    setNameValue(value);
    setNameFilled(value.length >= 2);
    if (nameFocused) {
      if (!value) {
        setFieldErrors((prev) => ({ ...prev, name: 'Field cannot be empty' }));
      } else if (value.length < 2) {
        setFieldErrors((prev) => ({ ...prev, name: 'Full name must be at least 2 characters' }));
      } else {
        setFieldErrors((prev) => {
          if (!prev.name) return prev;
          const next = { ...prev };
          delete next.name;
          return next;
        });
      }
    }
  }

  function handleNameFocus() {
    setNameFocused(true);
    clearError();
  }

  function handleContinue(e: React.MouseEvent) {
    e.preventDefault();
    const errors: Record<string, string> = {};
    const form = (e.currentTarget as HTMLButtonElement).form!;
    const name = (form.elements.namedItem('name') as HTMLInputElement)?.value.trim();
    const email = (form.elements.namedItem('email') as HTMLInputElement)?.value.trim();
    if (!name) errors.name = 'Field cannot be empty';
    if (!email) {
      errors.email = 'Field cannot be empty';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = 'Enter a valid email address';
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length === 0) setStep(2);
  }

  function handleBusinessBlur(e: React.FocusEvent<HTMLInputElement>) {
    if (switchingRef.current) {
      switchingRef.current = false;
      return;
    }
    const value = e.target.value.trim();
    if (!value) {
      setFieldErrors((prev) => ({ ...prev, businessName: 'Field cannot be empty' }));
      setBusinessFilled(false);
    } else {
      setBusinessFilled(true);
    }
  }

  function handleBusinessChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value.trim();
    setBusinessFilled(value.length > 0);
    if (fieldErrors.businessName && value) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.businessName;
        return next;
      });
    }
  }

  const reqs = [
    { key: 'upper' as const, label: 'must contain an uppercase letter', test: (v: string) => /[A-Z]/.test(v) },
    { key: 'lower' as const, label: 'must contain a lowercase letter', test: (v: string) => /[a-z]/.test(v) },
    { key: 'number' as const, label: 'must contain a number', test: (v: string) => /[0-9]/.test(v) },
    { key: 'min8' as const, label: 'at least 8 characters', test: (v: string) => v.length >= 8 },
  ];

  function handlePasswordFocus() {
    setPasswordFocused(true);
  }

  function handlePasswordBlur() {
    setPasswordFocused(false);
  }

  function handlePasswordChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value;
    setPasswordValue(value);
    const updated = {
      min8: value.length >= 8,
      upper: /[A-Z]/.test(value),
      lower: /[a-z]/.test(value),
      number: /[0-9]/.test(value),
    };
    setPasswordReqs(updated);
    setPasswordFilled(updated.min8 && updated.upper && updated.lower && updated.number);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setFieldErrors({});

    const formData = new FormData(e.currentTarget);

    if (!isSignup) {
      const loginEmail = (formData.get('email') as string) ?? '';
      const loginPassword = (formData.get('password') as string) ?? '';
      const loginErrors: Record<string, string> = {};
      if (!loginEmail) loginErrors.email = 'Field cannot be empty';
      if (!loginPassword) loginErrors.password = 'Field cannot be empty';
      if (Object.keys(loginErrors).length > 0) {
        setFieldErrors(loginErrors);
        setIsLoading(false);
        return;
      }
    }

    setIsLoading(true);

    const body = {
      name: nameValue,
      email: emailValue,
      businessName: (formData.get('businessName') as string) ?? '',
      password: (formData.get('password') as string) ?? '',
    };

    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await res.json();

      if (!data.ok) {
        setError(data.error.message);
        return;
      }

      const firstName = nameValue.split(' ')[0];
      router.push(`/onboarding?name=${encodeURIComponent(firstName)}`);
      router.refresh();
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }

  const isSignup = mode === 'signup';
  const nextReq = reqs.find((r) => !passwordReqs[r.key]);

  return (
    <Card className={styles.card}>
      <form onSubmit={handleSubmit} className={styles.form} noValidate>
        {error && <div className={styles.errorBanner}>{error}</div>}

        <h2 className={styles.heading}>{isSignup ? 'Create your account' : 'Welcome back'}</h2>

        {isSignup && (
          <div className={styles.steps}>
            <button type="button" className={`${styles.stepDot} ${step === 1 ? styles.stepDotActive : ''}`} disabled />
            <button type="button" className={`${styles.stepDot} ${step === 2 ? styles.stepDotActive : ''}`} disabled />
          </div>
        )}

        {isSignup && step === 1 && (
          <>
            <Input
              ref={nameInputRef}
              label="Enter Full Name"
              name="name"
              type="text"
              placeholder="Adaeze Nwosu"
              required
              autoComplete="name"
              autoFocus
              value={nameValue}
              error={fieldErrors.name}
              onBlur={handleNameBlur}
              onChange={handleNameChange}
              onFocus={handleNameFocus}
              className={nameFilled ? styles.nameFilled : undefined}
            />
            <Input
              label="Enter Email"
              name="email"
              type="email"
              placeholder="you@example.com"
              required
              autoComplete="email"
              value={emailValue}
              error={fieldErrors.email}
              onChange={handleEmailChange}
              onFocus={clearError}
              inputClassName={emailFilled ? styles.emailFilled : undefined}
            />
            <Button type="button" fullWidth size="lg" onClick={handleContinue} disabled={!nameFilled || !emailFilled}>
              Continue <ArrowRight size={20} />
            </Button>
          </>
        )}

        {isSignup && step === 2 && (
          <>
            <Input
              label="Business name"
              name="businessName"
              type="text"
              placeholder="Ade's Thrift Store"
              required
              error={fieldErrors.businessName}
              onBlur={handleBusinessBlur}
              onChange={handleBusinessChange}
              onFocus={clearError}
              className={businessFilled ? styles.businessFilled : undefined}
            />
            <Input
              label="Password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Create a strong password"
              required
              minLength={8}
              autoComplete="new-password"
              value={passwordValue}
              onFocus={() => { handlePasswordFocus(); clearError(); }}
              onBlur={handlePasswordBlur}
              onChange={handlePasswordChange}
              rightElement={
                passwordValue.length > 0 ? (
                  <button type="button" className={styles.togglePassword} onClick={() => setShowPassword(!showPassword)} tabIndex={-1} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                    {showPassword ? <Eye size={20} /> : <EyeOff size={20} />}
                  </button>
                ) : undefined
              }
            />
            {(passwordFocused || passwordValue) && nextReq && <p className={styles.reqItem}>{nextReq.label}</p>}
            <Button type="submit" fullWidth isLoading={isLoading} size="lg" disabled={!businessFilled || !passwordFilled}>
              Create account
            </Button>
            <button type="button" onClick={() => { setStep(1); setFieldErrors({}); setBusinessFilled(false); setPasswordFilled(false); setPasswordReqs({ min8: false, upper: false, lower: false, number: false }); setPasswordValue(''); setPasswordFocused(false); }} className={styles.backLink}>
              Back
            </button>
          </>
        )}

        {!isSignup && (
          <>
            <Input
              label="Email"
              name="email"
              type="email"
              placeholder="you@example.com"
              required
              autoComplete="email"
              error={fieldErrors.email}
              onChange={handleEmailChange}
              onFocus={clearError}
            />
            <Input
              label="Password"
              labelExtra={<Link href="/auth/forgot-password" className={styles.forgotLink}>Forgot password?</Link>}
              name="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter your password"
              required
              autoComplete="current-password"
              value={passwordValue}
              onChange={(e) => setPasswordValue(e.target.value)}
              error={fieldErrors.password}
              onFocus={clearError}
              rightElement={
                passwordValue.length > 0 ? (
                  <button type="button" className={styles.togglePassword} onClick={() => setShowPassword(!showPassword)} tabIndex={-1} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                    {showPassword ? <Eye size={20} /> : <EyeOff size={20} />}
                  </button>
                ) : undefined
              }
            />
            <Button type="submit" fullWidth isLoading={isLoading} size="lg">
              Log in
            </Button>
          </>
        )}

        <p className={styles.switchText}>
          {isSignup ? 'Already have an account? ' : "Don't have an account? "}
          <button
            type="button"
            onMouseDown={() => { switchingRef.current = true; }}
            onClick={() => switchMode(isSignup ? 'login' : 'signup')}
            className={styles.switchLink}
          >
            {isSignup ? 'Sign in' : 'Sign up'}
          </button>
        </p>
      </form>
    </Card>
  );
}