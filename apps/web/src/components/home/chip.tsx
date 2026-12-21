import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface ChipProps {
  href: string;
  children: ReactNode;
  isSelected?: boolean;
  className?: string;
}

/**
 * Compact pill chip matching DESIGN.md Section 8.11 (radius-full, 44px touch target).
 */
export function Chip({ href, children, isSelected = false, className }: ChipProps) {
  return (
    <Link
      href={href}
      aria-current={isSelected ? 'true' : undefined}
      className={cn(
        'inline-flex min-h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-full border px-3.5 text-caption font-medium transition-colors duration-150',
        isSelected
          ? 'border-primary bg-primary text-on-primary'
          : 'border-border bg-surface text-ink hover:border-primary hover:bg-primary-subtle hover:text-primary',
        className,
      )}
    >
      {children}
    </Link>
  );
}
