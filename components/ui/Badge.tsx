import { cn } from '@/lib/cn';
import styles from './Badge.module.css';

type BadgeVariant = 'success' | 'warning' | 'error' | 'neutral';

type BadgeProps = {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
};

export function Badge({ variant = 'neutral', children, className }: BadgeProps) {
  return (
    <span className={cn(styles.badge, styles[variant], className)}>
      {children}
    </span>
  );
}
