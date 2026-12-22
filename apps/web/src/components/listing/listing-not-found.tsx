import Link from 'next/link';
import { SearchX } from 'lucide-react';
import { useTranslations } from 'next-intl';

/**
 * Friendly 404 component for invalid or non-existent `/item/[id]` routes.
 */
export function ListingNotFound() {
  const tNotFound = useTranslations('listing.notFound');

  return (
    <section
      aria-labelledby="listing-not-found-heading"
      className="mx-auto my-8 flex max-w-lg flex-col items-center rounded-md border border-border bg-surface p-6 text-center tablet:p-8"
    >
      <span className="inline-flex size-12 items-center justify-center rounded-full bg-subtle text-muted">
        <SearchX className="size-6" aria-hidden="true" />
      </span>

      <h1 id="listing-not-found-heading" className="mt-4 text-h1 font-bold text-ink">
        {tNotFound('heading')}
      </h1>

      <p className="mt-2 text-body-sm text-muted">{tNotFound('description')}</p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/search"
          className="inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-5 text-body-sm font-medium text-on-primary transition-colors duration-150 hover:bg-primary-hover"
        >
          {tNotFound('browseCategories')}
        </Link>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center justify-center rounded-md border border-border-strong bg-surface px-5 text-body-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle"
        >
          {tNotFound('backHome')}
        </Link>
      </div>
    </section>
  );
}
