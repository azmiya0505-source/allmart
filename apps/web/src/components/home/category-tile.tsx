import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/cn';

export interface CategoryTileProps {
  href: string;
  label: string;
  icon: LucideIcon;
  className?: string;
}

/**
 * Compact category tile matching the horizontal "Explore Categories" row:
 * square rounded icon container above a centered short label.
 */
export function CategoryTile({ href, label, icon: Icon, className }: CategoryTileProps) {
  return (
    <Link
      href={href}
      className={cn(
        'group flex min-w-20 shrink-0 flex-col items-center gap-1.5 rounded-md p-1.5 text-center transition-colors duration-150 hover:bg-primary-subtle focus-visible:outline-offset-2 desktop:min-w-0 desktop:flex-1',
        className,
      )}
    >
      <span className="inline-flex size-12 items-center justify-center rounded-md border border-border bg-subtle text-primary transition-colors duration-150 group-hover:border-primary group-hover:bg-surface">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <span className="line-clamp-2 text-caption font-medium text-ink">{label}</span>
    </Link>
  );
}
