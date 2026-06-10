import { redirect } from 'next/navigation';

import { getSession } from '@/lib/auth';
import { Sidebar } from '@/components/dashboard/Sidebar';
import { ToastProvider } from '@/components/ui/Toast';
import styles from './layout.module.css';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();

  if (!session) {
    redirect('/auth');
  }

  if (!session.user.onboardingComplete) {
    redirect('/onboarding');
  }

  return (
    <ToastProvider>
      <div className={styles.layout}>
        <Sidebar userName={session.user.name} businessName={session.user.businessName} />
        <main className={styles.main}>{children}</main>
      </div>
    </ToastProvider>
  );
}
