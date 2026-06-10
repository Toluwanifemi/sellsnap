import { Spinner } from '@/components/ui/Spinner';

export default function Loading() {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'var(--color-background)',
      }}
    >
      <Spinner size="lg" />
    </div>
  );
}
