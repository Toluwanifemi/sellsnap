import { cn } from '@/lib/cn';
import styles from './PageHeader.module.css';

type PageHeaderProps = {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
  contentClassName?: string;
};

export function PageHeader({ title, subtitle, action, className, contentClassName }: PageHeaderProps) {
  return (
    <div className={cn(styles.header, className)}>
      <div className={cn(styles.content, contentClassName)}>
        <h1 className={styles.title}>{title}</h1>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
