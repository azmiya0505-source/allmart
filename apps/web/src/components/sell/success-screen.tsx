'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Share2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ListingDetail } from '../../lib/listings/types';
import { Button } from '../ui/button';

export interface SuccessScreenProps {
  listing: ListingDetail;
  onPostAnother: () => void;
}

/**
 * Confirmation view shown after a listing is created in mock storage.
 */
export function SuccessScreen({ listing, onPostAnother }: SuccessScreenProps) {
  const tSuccess = useTranslations('sell.success');
  const [shareMessage, setShareMessage] = useState('');

  const itemHref = `/item/${listing.id}`;

  const handleShare = async () => {
    const shareUrl =
      typeof window !== 'undefined' ? `${window.location.origin}${itemHref}` : itemHref;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: listing.title, url: shareUrl });
        return;
      } catch {
        // Fallback to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareMessage(tSuccess('linkCopied'));
    } catch {
      setShareMessage('');
    }
  };

  return (
    <section
      aria-labelledby="sell-success-heading"
      className="mx-auto my-6 max-w-xl rounded-md border border-border bg-surface p-6 text-center tablet:p-8"
    >
      <span className="inline-flex size-14 items-center justify-center rounded-full bg-success-subtle text-success">
        <CheckCircle2 className="size-8" aria-hidden="true" />
      </span>

      <h1 id="sell-success-heading" className="mt-4 text-h1 font-bold text-ink">
        {tSuccess('heading')}
      </h1>

      <p className="mt-2 text-body font-medium text-ink">{listing.title}</p>
      <p className="mt-1 text-body-sm text-muted">{tSuccess('moderationNote')}</p>

      <div className="mt-6 flex flex-col gap-3 tablet:flex-row tablet:justify-center">
        <Link
          href={itemHref}
          className="inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-5 text-body-sm font-medium text-on-primary transition-colors duration-150 hover:bg-primary-hover"
        >
          {tSuccess('viewItem')}
        </Link>

        <Button variant="secondary" onClick={onPostAnother}>
          {tSuccess('postAnother')}
        </Button>

        <Button variant="tertiary" onClick={handleShare}>
          <Share2 className="size-4" aria-hidden="true" />
          <span>{tSuccess('share')}</span>
        </Button>
      </div>

      {shareMessage && (
        <p role="status" aria-live="polite" className="mt-3 text-caption font-medium text-primary">
          {shareMessage}
        </p>
      )}
    </section>
  );
}
