'use client';

import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { LayoutDashboard, LogOut, Package, ReceiptText } from 'lucide-react';

import { cn } from '@/lib/cn';
import styles from './Sidebar.module.css';

type SidebarProps = {
  userName: string;
  businessName: string;
};

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={20} /> },
  { href: '/products', label: 'Products', icon: <Package size={20} /> },
  { href: '/orders', label: 'Orders', icon: <ReceiptText size={20} /> },
];

export function Sidebar({ userName, businessName }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/auth');
    router.refresh();
  }

  return (
    <>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <span className={styles.brandName}>SellSnap</span>
        </div>

        <nav className={styles.nav}>
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                styles.navLink,
                pathname.startsWith(item.href) && styles.navLinkActive
              )}
            >
              <span className={styles.navIcon}>{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </nav>

        <div className={styles.userSection} ref={menuRef}>
          <button
            className={styles.userRow}
            onClick={() => setShowMenu((prev) => !prev)}
          >
            <div className={styles.avatar}>
              {userName.charAt(0).toUpperCase()}
            </div>
            <div className={styles.userInfo}>
              <p className={styles.userName}>{userName}</p>
              <p className={styles.businessName}>{businessName}</p>
            </div>
          </button>

          {showMenu && (
            <div className={styles.menu}>
              <button className={styles.menuItem} onClick={handleLogout}>
                <LogOut size={16} />
                Sign out
              </button>
            </div>
          )}
        </div>
      </aside>

      <nav className={styles.mobileNav}>
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              styles.mobileNavLink,
              pathname.startsWith(item.href) && styles.mobileNavLinkActive
            )}
          >
            <span>{item.icon}</span>
            {item.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
