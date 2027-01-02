'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { ListingSummary } from '../../lib/listings/types';
import { useOptionalAuthPreview } from '../header/auth-preview-context';
import { ListingCard } from './listing-card';

export interface SimilarListingsProps {
  listings: readonly ListingSummary[];
  currentPath: string;
}

/**
 * Renders up to 4 similar active items in the same category below the listing detail columns.
 */
export function SimilarListings({ listings, currentPath }: SimilarListingsProps) {
  const tSimilar = useTranslations('listing.similar');
  const authPreview = useOptionalAuthPreview();
  const isLoggedIn = authPreview?.isLoggedIn ?? false;
  const [favouriteError, setFavouriteError] = useState<string | null>(null);

  if (listings.length === 0) {
    return null;
  }

  const handleToggleFavourite = (id: string) => {
    if (!authPreview) return;
    setFavouriteError(null);
    void authPreview.toggleFavourite(id, currentPath).then((result) => {
      if (!result.ok && result.errorMessage) {
        setFavouriteError(result.errorMessage);
      }
    });
  };

  return (
    <section aria-labelledby="similar-listings-heading" className="mt-8 border-t border-border pt-6">
      <h2 id="similar-listings-heading" className="text-h2 font-bold text-ink">
        {tSimilar('heading')}
      </h2>

      {favouriteError && (
        <p
          role="alert"
          className="mt-3 rounded-md border border-error bg-error-subtle px-3 py-2 text-body-sm font-medium text-error"
        >
          {favouriteError}
        </p>
      )}

      <div className="mt-4 grid grid-cols-2 gap-3 tablet:grid-cols-2 tablet:gap-4 desktop:grid-cols-4">
        {listings.map((item) => (
          <ListingCard
            key={item.id}
            listing={{
              ...item,
              isFavourited: isLoggedIn ? (authPreview?.favouriteIds.has(item.id) ?? false) : false,
            }}
            isLoggedIn={isLoggedIn}
            currentPath={currentPath}
            onToggleFavourite={handleToggleFavourite}
          />
        ))}
      </div>
    </section>
  );
}
