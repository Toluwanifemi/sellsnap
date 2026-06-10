'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { CheckCircle, Printer, XCircle, Loader2 } from 'lucide-react';

import { Spinner } from '@/components/ui/Spinner';
import styles from './page.module.css';

type Status = 'loading' | 'paid' | 'pending' | 'failed' | 'error';

function SuccessContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const slug = params.slug as string;
  const txRef = searchParams.get('tx_ref');
  const transactionId = searchParams.get('transaction_id');
  const [status, setStatus] = useState<Status>('loading');
  const [productName, setProductName] = useState('');
  const [amount, setAmount] = useState('');
  const [orderId, setOrderId] = useState('');
  const resolvedRef = useRef(false);

  const checkStatus = useCallback(async () => {
    if (resolvedRef.current) return;
    if (!txRef) {
      setStatus('error');
      resolvedRef.current = true;
      return;
    }

    try {
      const params = new URLSearchParams({ tx_ref: txRef });
      if (transactionId) params.set('transaction_id', transactionId);
      const res = await fetch(`/api/orders/status?${params}`);
      const data = await res.json();

      if (!data.ok) {
        setStatus('error');
        resolvedRef.current = true;
        return;
      }

      const orderStatus = data.data.status;
      setProductName(data.data.productName);
      setAmount(data.data.amount);
      setOrderId(data.data.orderId);

      if (orderStatus === 'paid' || orderStatus === 'failed') {
        setStatus(orderStatus === 'paid' ? 'paid' : 'failed');
        resolvedRef.current = true;
      } else {
        setStatus('pending');
      }
    } catch {
      setStatus('error');
      resolvedRef.current = true;
    }
  }, [txRef, transactionId]);

  useEffect(() => {
    resolvedRef.current = false;
    const initialTimer = setTimeout(() => checkStatus(), 0);
    const interval = setInterval(() => checkStatus(), 2000);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [checkStatus]);

  if (status === 'loading') {
    return (
      <div className={styles.page}>
        <Spinner size="lg" />
        <p className={styles.message}>Checking payment status...</p>
      </div>
    );
  }

  if (status === 'paid') {
    const paidAt = new Date().toLocaleString('en-NG', {
      dateStyle: 'long',
      timeStyle: 'short',
    });

    return (
      <div className={styles.page}>
        <div className={styles.receipt} id="receipt">
          <div className={styles.receiptHeader}>
            <CheckCircle size={40} className={styles.iconSuccess} />
            <h1 className={styles.title}>Payment Successful!</h1>
          </div>

          <div className={styles.receiptBody}>
            <div className={styles.receiptRow}>
              <span className={styles.receiptLabel}>Order ID</span>
              <span className={styles.receiptValue}>{orderId}</span>
            </div>
            <div className={styles.receiptRow}>
              <span className={styles.receiptLabel}>Product</span>
              <span className={styles.receiptValue}>{productName}</span>
            </div>
            <div className={styles.receiptRow}>
              <span className={styles.receiptLabel}>Amount Paid</span>
              <span className={styles.receiptAmount}>{amount}</span>
            </div>
            <div className={styles.receiptRow}>
              <span className={styles.receiptLabel}>Date</span>
              <span className={styles.receiptValue}>{paidAt}</span>
            </div>
          </div>

          <button
            type="button"
            className={styles.printButton}
            onClick={() => window.print()}
          >
            <Printer size={16} />
            Print Receipt
          </button>
        </div>

        <p className={styles.message}>
          Your payment has been received. The seller will be notified and will reach out to you shortly.
        </p>
        <p className={styles.footer}>
          Powered by <Link href="/" className={styles.footerLink}>SellSnap</Link>
        </p>
      </div>
    );
  }

  if (status === 'pending') {
    return (
      <div className={styles.page}>
        <Loader2 size={64} className={styles.iconPending} />
        <h1 className={styles.title}>Verifying Payment</h1>
        <p className={styles.message}>
          We&apos;re confirming your payment. This should just take a moment.
        </p>
        <p className={styles.footer}>
          Powered by <Link href="/" className={styles.footerLink}>SellSnap</Link>
        </p>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <XCircle size={64} className={styles.iconFailed} />
      <h1 className={styles.title}>Payment Unsuccessful</h1>
      <p className={styles.message}>
        Something went wrong with your payment. Please try again.
      </p>
      <Link href={`/p/${slug}`} className={styles.retryLink}>
        Try Again
      </Link>
      <p className={styles.footer}>
        Powered by <Link href="/" className={styles.footerLink}>SellSnap</Link>
      </p>
    </div>
  );
}

export default function SuccessPage() {
  return (
    <Suspense fallback={<div className={styles.page}><Spinner size="lg" /></div>}>
      <SuccessContent />
    </Suspense>
  );
}
