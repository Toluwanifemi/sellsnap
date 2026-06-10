import { cn } from '@/lib/cn';
import styles from './EmptyState.module.css';

type EmptyStateProps = {
  icon?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
};

export function EmptyState({ icon = '📦', title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn(styles.container, className)}>
      <span className={styles.icon}>{icon}</span>
      <h3 className={styles.title}>{title}</h3>
      {description && <p className={styles.description}>{description}</p>}
      {action && <div className={styles.action}>{action}</div>}
    </div>
  );
}
