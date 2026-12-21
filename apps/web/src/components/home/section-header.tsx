import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { cn } from '../../lib/cn';

export interface SectionHeaderProps {
  heading: string;
  headingId?: string;
  subtitle?: string;
  viewAllHref?: string;
  viewAllLabel?: string;
  className?: string;
}

/**
 * Tight section header with H2 title, optional muted subtitle, and optional "View all" link.
 */
export function SectionHeader({
  heading,
  headingId,
  subtitle,
  viewAllHref,
  viewAllLabel,
  className,
}: SectionHeaderProps) {
  return (
    <div className={cn('mb-3 flex flex-wrap items-end justify-between gap-2', className)}>
      <div>
        <h2 id={headingId} className="text-h2 font-bold text-ink">
          {heading}
        </h2>
        {subtitle !== undefined && <p className="text-caption text-muted">{subtitle}</p>}
      </div>

      {viewAllHref !== undefined && viewAllLabel !== undefined && (
        <Link
          href={viewAllHref}
          className="inline-flex min-h-11 shrink-0 items-center gap-0.5 rounded-md px-1 text-body-sm font-medium text-primary transition-colors duration-150 hover:text-primary-hover hover:underline hover:underline-offset-4"
        >
          <span>{viewAllLabel}</span>
          <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
