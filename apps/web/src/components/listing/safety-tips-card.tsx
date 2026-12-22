import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';

/**
 * Plain-language safety reminder card on listing detail pages (FR-071 / FR-112).
 */
export function SafetyTipsCard() {
  const tSafety = useTranslations('listing.safety');

  return (
    <section
      aria-labelledby="listing-safety-heading"
      className="rounded-md border border-border bg-subtle p-4 tablet:p-5"
    >
      <div className="flex items-start gap-3">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-warning-subtle text-warning">
          <ShieldAlert className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="listing-safety-heading" className="text-h3 font-bold text-ink">
            {tSafety('heading')}
          </h2>
          <p className="mt-1 text-body-sm text-muted">{tSafety('body')}</p>
          <Link
            href="/safety"
            className="mt-2 inline-flex min-h-11 items-center text-body-sm font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
          >
            {tSafety('tipsLink')}
          </Link>
        </div>
      </div>
    </section>
  );
}
