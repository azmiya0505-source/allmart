'use client';

import Link from 'next/link';
import { MessageSquare } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ListingStatus } from '../../lib/listings/types';
import { Button } from '../ui/button';

export interface MobileActionBarProps {
  listingId: string;
  formattedPrice: string;
  status: ListingStatus;
  isLoggedIn: boolean;
  isOwner: boolean;
  loginCallbackUrl: string;
  onOpenOffer: () => void;
}

/**
 * Sticky mobile bottom action bar (<1024px) with safe-area padding.
 * Positioned as `sticky bottom-0 z-action-bar` inside the listing container so it never
 * covers the Footer links when scrolled to the bottom and stays beneath the lightbox overlay.
 */
export function MobileActionBar({
  listingId,
  formattedPrice,
  status,
  isLoggedIn,
  isOwner,
  loginCallbackUrl,
  onOpenOffer,
}: MobileActionBarProps) {
  const tMobile = useTranslations('listing.mobileBar');
  const tActions = useTranslations('listing.actions');

  const isUnavailable = status !== 'active';
  const chatHref = isLoggedIn
    ? `/messages?listingId=${encodeURIComponent(listingId)}`
    : loginCallbackUrl;

  return (
    <div className="sticky bottom-0 z-action-bar -mx-4 mt-6 border-t border-border bg-surface px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 shadow-elev-1 tablet:-mx-6 tablet:px-6 desktop:hidden">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-body font-bold text-ink tabular">{formattedPrice}</p>
        </div>

        {isOwner ? (
          <Link
            href={`/sell?edit=${encodeURIComponent(listingId)}`}
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-md bg-primary px-4 text-body-sm font-medium text-on-primary hover:bg-primary-hover"
          >
            {tActions('editListing')}
          </Link>
        ) : (
          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="secondary"
              size="md"
              disabled={isUnavailable}
              onClick={onOpenOffer}
            >
              {tMobile('makeOfferShort')}
            </Button>

            {isUnavailable ? (
              <Button variant="primary" size="md" disabled>
                <MessageSquare className="size-4" aria-hidden="true" />
                <span>{tMobile('chatShort')}</span>
              </Button>
            ) : (
              <Link
                href={chatHref}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md bg-primary px-4 text-body-sm font-medium text-on-primary transition-colors duration-150 hover:bg-primary-hover"
              >
                <MessageSquare className="size-4" aria-hidden="true" />
                <span>{tMobile('chatShort')}</span>
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
