import Link from 'next/link';

import { Button } from '@/components/ui/Button';
import styles from './page.module.css';

export default function LandingPage() {
  return (
    <div className={styles.page}>
      <header className={styles.topBar}>
        <span className={styles.logo}>SellSnap</span>

      </header>

      <section className={styles.hero}>
        <h1 className={styles.headline}>
          Sell anything with{' '}
          <span className={styles.headlineAccent}>just a link</span>
        </h1>

        <p className={styles.subtitle}>
          Sell anywhere, share anywhere.
        </p>

        <div className={styles.ctaGroup}>
          <Link href="/auth?action=get-started">
            <Button size="lg">Get Started</Button>
          </Link>
        </div>
      </section>

      <footer className={styles.footer}>
        © {new Date().getFullYear()} SellSnap. All rights reserved.
      </footer>
    </div>
  );
}
