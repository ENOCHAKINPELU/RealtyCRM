'use client';

import { type SelectHTMLAttributes } from 'react';

interface AutoSubmitSelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  children: React.ReactNode;
}

/** A <select> that auto-submits its parent <form> on change. Use inside Server Component pages. */
export function AutoSubmitSelect({ children, className, ...props }: AutoSubmitSelectProps) {
  return (
    <select
      {...props}
      className={className}
      onChange={e => (e.target.form as HTMLFormElement | null)?.submit()}
    >
      {children}
    </select>
  );
}
