'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { formatListingPrice } from '../../lib/listings/format-price';
import type { ListingDetail, ListingSummary } from '../../lib/listings/types';
import { getSafeRelativePath } from '../../lib/safe-redirect';
import { useOptionalAuthPreview } from '../header/auth-preview-context';
import { ListingActions } from './listing-actions';
import { ListingBreadcrumbs } from './listing-breadcrumbs';
import { ListingDescription } from './listing-description';
import { ListingGallery } from './listing-gallery';
import { ListingHeader } from './listing-header';
import { ListingSpecs } from './listing-specs';
import { MakeOfferDialog } from './make-offer-dialog';
import { MobileActionBar } from './mobile-action-bar';
import { ReportDialog } from './report-dialog';
import { SafetyTipsCard } from './safety-tips-card';
import { SellerCard } from './seller-card';
import { SimilarListings } from './similar-listings';

export interface ListingDetailClientProps {
  listing: ListingDetail;
  similarListings: readonly ListingSummary[];
}

/**
 * Coordinates interactive listing state (auth preview, optimistic favourite,
 * Make Offer / Report dialogs, and mobile sticky action bar) around the
 * server-loaded listing data.
 */
export function ListingDetailClient({ listing, similarListings }: ListingDetailClientProps) {
  const router = useRouter();
  const tHeader = useTranslations('listing.header');
  const authPreview = useOptionalAuthPreview();

  const isLoggedIn = authPreview?.isLoggedIn ?? false;
  const currentUserId = authPreview?.user?.id ?? null;
  const isOwner = isLoggedIn && currentUserId === listing.seller.id;

  const isFavourited = isLoggedIn ? (authPreview?.favouriteIds.has(listing.id) ?? false) : false;
  const [favouriteError, setFavouriteError] = useState<string | null>(null);
  const [isOfferOpen, setIsOfferOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);

  const currentPath = getSafeRelativePath(`/item/${listing.id}`, '/');
  const loginCallbackUrl = `/login?callbackUrl=${encodeURIComponent(currentPath)}`;

  const formattedPrice = formatListingPrice(listing, {
    freePrice: tHeader('freePrice'),
    perMonth: (price) => tHeader('perMonth', { price }),
    perHour: (price) => tHeader('perHour', { price }),
    perDay: (price) => tHeader('perDay', { price }),
  });

  const requireAuth = (onAuthenticated: () => void) => {
    if (!isLoggedIn) {
      router.push(loginCallbackUrl);
      return;
    }
    onAuthenticated();
  };

  const handleToggleFavourite = () => {
    requireAuth(() => {
      setFavouriteError(null);
      if (!authPreview) return;
      void authPreview.toggleFavourite(listing.id, currentPath).then((result) => {
        if (!result.ok && result.errorMessage) {
          setFavouriteError(result.errorMessage);
        }
      });
    });
  };

  const handleOpenOffer = () => {
    requireAuth(() => {
      setIsOfferOpen(true);
    });
  };

  const handleOpenReport = () => {
    requireAuth(() => {
      setIsReportOpen(true);
    });
  };

  return (
    <div className="min-w-0">
      <ListingBreadcrumbs category={listing.category} title={listing.title} />

      {/* Desktop >= 1024px two columns (~65% left / ~35% right); mobile single column */}
      <div className="grid grid-cols-1 gap-6 desktop:grid-cols-12 desktop:items-start">
        <div className="min-w-0 space-y-5 desktop:col-span-8">
          <ListingGallery images={listing.images} title={listing.title} />
          <ListingHeader listing={listing} />
          <ListingSpecs category={listing.category} attributes={listing.attributes} />
          <ListingDescription description={listing.description} />
          <SafetyTipsCard />
        </div>

        <aside className="min-w-0 space-y-4 desktop:sticky desktop:top-32 desktop:col-span-4">
          {favouriteError && (
            <p
              role="alert"
              className="rounded-md border border-error bg-error-subtle px-3 py-2 text-body-sm font-medium text-error"
            >
              {favouriteError}
            </p>
          )}
          <ListingActions
            listingId={listing.id}
            listingTitle={listing.title}
            formattedPrice={formattedPrice.displayText}
            isNegotiable={formattedPrice.isNegotiable}
            status={listing.status}
            isLoggedIn={isLoggedIn}
            isOwner={isOwner}
            isFavourited={isLoggedIn ? isFavourited : false}
            loginCallbackUrl={loginCallbackUrl}
            onToggleFavourite={handleToggleFavourite}
            onOpenOffer={handleOpenOffer}
            onOpenReport={handleOpenReport}
          />
          <SellerCard seller={listing.seller} />
        </aside>
      </div>

      <SimilarListings listings={similarListings} currentPath={currentPath} />

      <MobileActionBar
        listingId={listing.id}
        formattedPrice={formattedPrice.displayText}
        status={listing.status}
        isLoggedIn={isLoggedIn}
        isOwner={isOwner}
        loginCallbackUrl={loginCallbackUrl}
        onOpenOffer={handleOpenOffer}
      />

      <MakeOfferDialog
        isOpen={isOfferOpen}
        askingPriceText={formattedPrice.displayText}
        onClose={() => setIsOfferOpen(false)}
      />

      <ReportDialog isOpen={isReportOpen} onClose={() => setIsReportOpen(false)} />
    </div>
  );
}
