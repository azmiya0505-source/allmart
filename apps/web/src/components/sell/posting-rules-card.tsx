import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';

/**
 * Posting rules reminder listing prohibited categories with a link to /safety.
 */
export function PostingRulesCard() {
  const tRules = useTranslations('sell.postingRules');

  return (
    <aside
      aria-labelledby="sell-posting-rules-heading"
      className="rounded-md border border-border bg-subtle p-4"
    >
      <div className="flex items-start gap-2.5">
        <ShieldAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h3 id="sell-posting-rules-heading" className="text-h3 font-bold text-ink">
            {tRules('heading')}
          </h3>
          <p className="mt-1 text-body-sm text-muted">{tRules('intro')}</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-body-sm text-ink">
            <li>{tRules('items.weapons')}</li>
            <li>{tRules('items.drugs')}</li>
            <li>{tRules('items.counterfeit')}</li>
            <li>{tRules('items.adult')}</li>
            <li>{tRules('items.animals')}</li>
          </ul>
          <Link
            href="/safety"
            className="mt-3 inline-flex min-h-11 items-center text-body-sm font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
          >
            {tRules('safetyLink')}
          </Link>
        </div>
      </div>
    </aside>
  );
}
