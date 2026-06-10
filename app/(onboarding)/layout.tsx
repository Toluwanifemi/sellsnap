import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import styles from './layout.module.css';

export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();

  if (!session) {
    redirect('/auth');
  }

  if (session.user.onboardingComplete) {
    redirect('/dashboard');
  }

  return (
    <div className={styles.layout}>
      <Link href="/" className={styles.logo}>SellSnap</Link>
      <div className={styles.container}>
        {children}
      </div>
    </div>
  );
}
