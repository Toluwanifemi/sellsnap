import { cn } from '@/lib/cn';
import styles from './Card.module.css';

type CardProps = {
  children: React.ReactNode;
  hoverable?: boolean;
  className?: string;
};

export function Card({ children, hoverable = false, className }: CardProps) {
  return (
    <div className={cn(styles.card, hoverable && styles.hoverable, className)}>
      {children}
    </div>
  );
}
