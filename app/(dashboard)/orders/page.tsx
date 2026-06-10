import { getSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { formatPrice, formatDate } from '@/lib/format';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import styles from './page.module.css';

export default async function OrdersPage() {
  const session = await getSession();
  if (!session) return null;

  const orders = await db.order.findMany({
    where: { product: { userId: session.userId } },
    include: { product: { select: { name: true } } },
    orderBy: { createdAt: 'desc' },
  });

  const statusMap: Record<string, 'success' | 'warning' | 'error'> = {
    paid: 'success',
    pending: 'warning',
    failed: 'error',
  };

  const statusLabel: Record<string, string> = {
    paid: 'Paid',
    pending: 'Pending',
    failed: 'Failed',
  };

  return (
    <>
      <PageHeader
        title="Orders"
        subtitle="View and manage your customer orders."
      />

      {orders.length === 0 ? (
        <EmptyState
          icon="🧾"
          title="No orders yet"
          description="When customers pay for your products, their orders will appear here."
        />
      ) : (
        <div className={styles.wrapper}>
          {/* ── Desktop table ── */}
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th className={styles.th}>Order ID</th>
                  <th className={styles.th}>Product</th>
                  <th className={styles.th}>Customer</th>
                  <th className={styles.th}>Amount</th>
                  <th className={styles.th}>Status</th>
                  <th className={styles.th}>Date</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id} className={styles.row}>
                    <td className={styles.td}>
                      <span className={styles.orderId}>
                        #{order.id.slice(-8).toUpperCase()}
                      </span>
                    </td>
                    <td className={styles.td}>
                      <span className={styles.productName}>
                        {order.product.name}
                      </span>
                    </td>
                    <td className={styles.td}>
                      <span className={styles.customer}>
                        {order.buyerEmail ?? (
                          <span className={styles.noEmail}>—</span>
                        )}
                      </span>
                    </td>
                    <td className={styles.td}>
                      <span className={styles.amount}>
                        {formatPrice(order.amount)}
                      </span>
                    </td>
                    <td className={styles.td}>
                      <Badge variant={statusMap[order.status] ?? 'neutral'}>
                        {statusLabel[order.status] ?? order.status}
                      </Badge>
                    </td>
                    <td className={styles.td}>
                      <span className={styles.date}>
                        {formatDate(order.createdAt)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* ── Mobile cards ── */}
          <div className={styles.mobileList}>
            {orders.map((order) => (
              <div key={order.id} className={styles.mobileCard}>
                <div className={styles.mobileTop}>
                  <div className={styles.mobileInfo}>
                    <span className={styles.mobileProduct}>
                      {order.product.name}
                    </span>
                    <span className={styles.mobileId}>
                      #{order.id.slice(-8).toUpperCase()}
                    </span>
                  </div>
                  <Badge variant={statusMap[order.status] ?? 'neutral'}>
                    {statusLabel[order.status] ?? order.status}
                  </Badge>
                </div>
                <div className={styles.mobileBottom}>
                  <span className={styles.mobileCustomer}>
                    {order.buyerEmail ?? 'No email provided'}
                  </span>
                  <div className={styles.mobileAmountDate}>
                    <span className={styles.mobileAmount}>
                      {formatPrice(order.amount)}
                    </span>
                    <span className={styles.mobileDate}>
                      {formatDate(order.createdAt)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <p className={styles.count}>
            {orders.length} order{orders.length !== 1 ? 's' : ''} total
          </p>
        </div>
      )}
    </>
  );
}
