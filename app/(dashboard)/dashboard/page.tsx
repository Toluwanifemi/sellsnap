import Link from 'next/link';

import { getSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { formatPrice, formatDateRelative } from '@/lib/format';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatsCard } from '@/components/dashboard/StatsCard';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import styles from './page.module.css';

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) return null;

  const now = new Date();
  const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  const [
    productCount, orderCount, revenueResult,
    productThis, productLast,
    orderThis, orderLast,
    revenueThis, revenueLast,
    recentOrders,
  ] = await Promise.all([
    db.product.count({ where: { userId: session.userId, archivedAt: null } }),
    db.order.count({ where: { product: { userId: session.userId } } }),
    db.order.aggregate({
      where: { product: { userId: session.userId }, status: 'paid' },
      _sum: { amount: true },
    }),
    db.product.count({ where: { userId: session.userId, archivedAt: null, createdAt: { gte: startOfThisMonth } } }),
    db.product.count({ where: { userId: session.userId, archivedAt: null, createdAt: { gte: startOfLastMonth, lt: startOfThisMonth } } }),
    db.order.count({ where: { product: { userId: session.userId }, createdAt: { gte: startOfThisMonth } } }),
    db.order.count({ where: { product: { userId: session.userId }, createdAt: { gte: startOfLastMonth, lt: startOfThisMonth } } }),
    db.order.aggregate({
      where: { product: { userId: session.userId }, status: 'paid', createdAt: { gte: startOfThisMonth } },
      _sum: { amount: true },
    }),
    db.order.aggregate({
      where: { product: { userId: session.userId }, status: 'paid', createdAt: { gte: startOfLastMonth, lt: startOfThisMonth } },
      _sum: { amount: true },
    }),
    db.order.findMany({
      where: { product: { userId: session.userId } },
      include: { product: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 5,
    }),
  ]);

  const revenue = revenueResult._sum.amount ?? 0;

  function calcTrend(thisVal: number, lastVal: number) {
    if (lastVal === 0 && thisVal === 0) return null;
    if (lastVal === 0) return { direction: 'up' as const, percentage: 100 };
    const pct = Math.round(((thisVal - lastVal) / lastVal) * 100);
    if (pct === 0) return { direction: 'neutral' as const, percentage: 0 };
    if (pct > 0) return { direction: 'up' as const, percentage: pct };
    return { direction: 'down' as const, percentage: Math.abs(pct) };
  }

  const statusMap: Record<string, 'success' | 'warning' | 'error'> = { paid: 'success', pending: 'warning', failed: 'error' };

  return (
    <>
      <PageHeader
        title={`Welcome, ${session.user.name.split(' ')[0]}`}
        subtitle="Here's how your business is doing"
        action={
          <Link href="/products/new">
            <Button size="md">+ New Product</Button>
          </Link>
        }
      />

      <div className={styles.grid}>
        <StatsCard label="Products" value={String(productCount)} trend={calcTrend(productThis, productLast)} />
        <StatsCard label="Orders" value={String(orderCount)} trend={calcTrend(orderThis, orderLast)} />
        <StatsCard label="Revenue" value={formatPrice(revenue)} trend={calcTrend(revenueThis._sum.amount ?? 0, revenueLast._sum.amount ?? 0)} />
      </div>

      <div className={styles.recentSection}>
        <h2 className={styles.recentTitle}>Recent Orders</h2>
        <Card>
          {recentOrders.length === 0 ? (
            <p style={{ padding: '24px', textAlign: 'center', color: 'var(--color-on-surface-variant)' }}>
              No orders yet. Share your product links to get started!
            </p>
          ) : (
            recentOrders.map((order) => (
              <div key={order.id} className={styles.orderRow}>
                <div>
                  <p className={styles.orderProduct}>{order.product.name}</p>
                  <span style={{ fontSize: 'var(--typo-body-small-font-size)', color: 'var(--color-on-surface-variant)' }}>
                    {formatDateRelative(order.createdAt)}
                  </span>
                </div>
                <div className={styles.orderMeta}>
                  <Badge variant={statusMap[order.status]}>{order.status}</Badge>
                  <span className={styles.orderAmount}>{formatPrice(order.amount)}</span>
                </div>
              </div>
            ))
          )}
        </Card>
      </div>
    </>
  );
}
