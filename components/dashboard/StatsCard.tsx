import { ArrowUp, ArrowDown, Minus } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/cn';
import styles from './StatsCard.module.css';

type StatsCardProps = {
  label: string;
  value: string;
  trend?: {
    direction: 'up' | 'down' | 'neutral';
    percentage: number;
  } | null;
};

export function StatsCard({ label, value, trend }: StatsCardProps) {
  return (
    <Card>
      <div className={styles.statsCard}>
        <div className={styles.statsContent}>
          <span className={styles.statsLabel}>{label}</span>
          <span className={styles.statsValue}>{value}</span>
        </div>
        {trend && (
          <span className={cn(styles.trend, trend.direction === 'up' && styles.trendUp, trend.direction === 'down' && styles.trendDown)}>
            {trend.direction === 'up' && <ArrowUp size={14} />}
            {trend.direction === 'down' && <ArrowDown size={14} />}
            {trend.direction === 'neutral' && <Minus size={14} />}
            {trend.percentage > 0 ? '+' : ''}{trend.percentage}%
          </span>
        )}
      </div>
    </Card>
  );
}
