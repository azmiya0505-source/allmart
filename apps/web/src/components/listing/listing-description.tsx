'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

export interface ListingDescriptionProps {
  description: string;
}

const COLLAPSE_CHAR_THRESHOLD = 320;

/**
 * Renders user-authored listing description strictly as plain text with preserved line breaks.
 * Never uses dangerouslySetInnerHTML.
 */
export function ListingDescription({ description }: ListingDescriptionProps) {
  const tDesc = useTranslations('listing.description');
  const [isExpanded, setIsExpanded] = useState(false);

  const isLong = description.length > COLLAPSE_CHAR_THRESHOLD;
  const displayedText =
    isLong && !isExpanded ? `${description.slice(0, COLLAPSE_CHAR_THRESHOLD).trimEnd()}…` : description;

  return (
    <section
      aria-labelledby="listing-description-heading"
      className="rounded-md border border-border bg-surface p-4 tablet:p-5"
    >
      <h2 id="listing-description-heading" className="text-h2 font-bold text-ink">
        {tDesc('heading')}
      </h2>
      <p className="mt-3 max-w-[70ch] whitespace-pre-line break-words text-body text-ink">
        {displayedText}
      </p>
      {isLong && (
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          aria-expanded={isExpanded}
          className="mt-2 inline-flex min-h-11 items-center text-body-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          {isExpanded ? tDesc('showLess') : tDesc('readMore')}
        </button>
      )}
    </section>
  );
}
