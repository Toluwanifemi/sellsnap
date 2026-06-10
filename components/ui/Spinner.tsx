import { cn } from '@/lib/cn';
import styles from './Spinner.module.css';

type SpinnerProps = {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
};

export function Spinner({ size = 'md', className }: SpinnerProps) {
  return <span className={cn(styles.spinner, styles[size], className)} aria-label="Loading" />;
}
