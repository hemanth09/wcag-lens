import type { ReactNode } from 'react';

/**
 * A boxed message. Use `alert` only for problems the user must know about
 * straight away: it interrupts screen readers.
 */
export function Notice(props: { variant?: 'info' | 'error'; alert?: boolean; children: ReactNode }) {
  const { variant = 'info', alert = false, children } = props;
  return (
    <div className={variant === 'error' ? 'notice error' : 'notice'} role={alert ? 'alert' : undefined}>
      {children}
    </div>
  );
}
