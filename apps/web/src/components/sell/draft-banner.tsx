'use client';

import { FileClock } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { formatLocalizedRelativeTime } from '../../lib/listings/format-price';
import { Button } from '../ui/button';

export interface DraftBannerProps {
  savedAt: string;
  onRestore: () => void;
  onDiscard: () => void;
}

/**
 * Prompts the user to restore or discard a previously auto-saved text draft.
 */
export function DraftBanner({ savedAt, onRestore, onDiscard }: DraftBannerProps) {
  const locale = useLocale();
  const tSell = useTranslations('sell');
  const relativeTime = formatLocalizedRelativeTime(savedAt, locale) || savedAt;

  return (
    <div
      role="region"
      aria-label={tSell('draftRestoreTitle')}
      className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-info bg-info-subtle p-4"
    >
      <div className="flex items-start gap-2.5">
        <FileClock className="mt-0.5 size-5 shrink-0 text-info" aria-hidden="true" />
        <div>
          <p className="text-body-sm font-bold text-ink">{tSell('draftRestoreTitle')}</p>
          <p className="text-caption text-muted">
            {tSell('draftRestoreDetail', { time: relativeTime })}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button variant="tertiary" size="sm" onClick={onDiscard}>
          {tSell('draftDiscardButton')}
        </Button>
        <Button variant="primary" size="sm" onClick={onRestore}>
          {tSell('draftRestoreButton')}
        </Button>
      </div>
    </div>
  );
}
