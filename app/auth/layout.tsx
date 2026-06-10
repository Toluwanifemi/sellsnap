import Link from 'next/link';
import styles from './layout.module.css';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.layout}>
      <Link href="/" className={styles.logo}>SellSnap</Link>
      <div className={styles.container}>
        {children}
      </div>
    </div>
  );
}