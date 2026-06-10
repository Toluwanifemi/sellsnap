'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';
import styles from './Toast.module.css';

type ToastType = 'success' | 'error' | 'info';

type ToastData = {
  id: string;
  message: string;
  type: ToastType;
};

let addToastFn: ((message: string, type: ToastType) => void) | null = null;

export function toast(message: string, type: ToastType = 'success') {
  if (addToastFn) addToastFn(message, type);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastData[]>([]);

  useEffect(() => {
    addToastFn = (message: string, type: ToastType) => {
      const id = Math.random().toString(36).substring(2, 9);
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    };
    return () => {
      addToastFn = null;
    };
  }, []);

  return (
    <>
      {children}
      <div className={styles.container} aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={cn(styles.toast, styles[t.type])}>
            {t.message}
          </div>
        ))}
      </div>
    </>
  );
}
