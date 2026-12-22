import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ListingCategoryId } from '../../lib/categories/attributes';

export interface ListingBreadcrumbsProps {
  category: ListingCategoryId;
  title: string;
}

/**
 * Semantic breadcrumb trail: Home > Category > Item title.
 */
export function ListingBreadcrumbs({ category, title }: ListingBreadcrumbsProps) {
  const tBreadcrumbs = useTranslations('listing.breadcrumbs');
  const tCategories = useTranslations('categories');
  const categoryLabel = tCategories(category);

  return (
    <nav aria-label={tBreadcrumbs('ariaLabel')} className="mb-4 min-w-0">
      <ol className="flex flex-wrap items-center gap-1.5 text-body-sm text-muted">
        <li className="shrink-0">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-sm px-1 text-primary hover:underline focus-visible:outline-2"
          >
            {tBreadcrumbs('home')}
          </Link>
        </li>
        <li aria-hidden="true" className="shrink-0 text-muted">
          <ChevronRight className="size-4" />
        </li>
        <li className="shrink-0">
          <Link
            href={`/categories/${category}`}
            className="inline-flex min-h-11 items-center rounded-sm px-1 text-primary hover:underline focus-visible:outline-2"
          >
            {categoryLabel}
          </Link>
        </li>
        <li aria-hidden="true" className="shrink-0 text-muted">
          <ChevronRight className="size-4" />
        </li>
        <li aria-current="page" className="min-w-0 flex-1 truncate font-medium text-ink">
          {title}
        </li>
      </ol>
    </nav>
  );
}
