import { forwardRef } from 'react';
import { cn } from '@/lib/cn';
import styles from './Input.module.css';

type InputProps = React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  labelExtra?: React.ReactNode;
  error?: string;
  helperText?: string;
  className?: string;
  inputClassName?: string;
  rightElement?: React.ReactNode;
};

export const Input = forwardRef<HTMLInputElement, InputProps>(({
  label,
  labelExtra,
  error,
  helperText,
  className,
  inputClassName,
  id,
  rightElement,
  ...props
}, ref) => {
  const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-');
  const errorId = error ? `${inputId}-error` : undefined;

  return (
    <div className={cn(styles.wrapper, error && styles.error, className)}>
      {label && (
        <div className={styles.labelRow}>
          <label htmlFor={inputId} className={styles.label}>
            {label}
          </label>
          {labelExtra}
        </div>
      )}
      <div className={styles.inputSlot}>
        <input
          ref={ref}
          id={inputId}
          className={cn(styles.input, rightElement ? styles.hasRight : undefined, inputClassName)}
          aria-describedby={errorId}
          aria-invalid={!!error}
          {...props}
        />
        {rightElement && <div className={styles.rightElement}>{rightElement}</div>}
      </div>
      {error && (
        <span id={errorId} className={styles.errorText} role="alert">
          {error}
        </span>
      )}
      {helperText && !error && (
        <span className={styles.helperText}>{helperText}</span>
      )}
    </div>
  );
});

Input.displayName = 'Input';

type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label?: string;
  error?: string;
  helperText?: string;
  className?: string;
};

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(({
  label,
  error,
  helperText,
  className,
  id,
  ...props
}, ref) => {
  const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-');
  const errorId = error ? `${inputId}-error` : undefined;

  return (
    <div className={cn(styles.wrapper, error && styles.error, className)}>
      {label && (
        <div className={styles.labelRow}>
          <label htmlFor={inputId} className={styles.label}>
            {label}
          </label>
        </div>
      )}
      <textarea
        ref={ref}
        id={inputId}
        className={cn(styles.input, styles.textarea)}
        aria-describedby={errorId}
        aria-invalid={!!error}
        {...props}
      />
      {error && (
        <span id={errorId} className={styles.errorText} role="alert">
          {error}
        </span>
      )}
      {helperText && !error && (
        <span className={styles.helperText}>{helperText}</span>
      )}
    </div>
  );
});

Textarea.displayName = 'Textarea';
