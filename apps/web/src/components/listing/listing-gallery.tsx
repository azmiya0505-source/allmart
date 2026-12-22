'use client';

import { useRef, useState, type KeyboardEvent, type TouchEvent } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { ChevronLeft, ChevronRight, Expand, ImageOff } from 'lucide-react';
import { cn } from '../../lib/cn';
import type { ListingImage } from '../../lib/listings/types';
import { ListingLightbox } from './listing-lightbox';

export interface ListingGalleryProps {
  images: readonly ListingImage[];
  title: string;
}

/**
 * Responsive 4:3 listing photo gallery with keyboard navigation, touch swipe on mobile,
 * thumbnail strip, "N / M" counter, and accessible lightbox modal.
 */
export function ListingGallery({ images, title }: ListingGalleryProps) {
  const tGallery = useTranslations('listing.gallery');
  const [activeIndex, setActiveIndex] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [failedUrls, setFailedUrls] = useState<ReadonlySet<string>>(() => new Set());
  const touchStartX = useRef<number | null>(null);

  const total = images.length;
  const safeIndex = total > 0 ? Math.min(activeIndex, total - 1) : 0;
  const current = images[safeIndex];

  const goPrev = () => {
    if (total <= 1) return;
    setActiveIndex((prev) => (prev - 1 + total) % total);
  };

  const goNext = () => {
    if (total <= 1) return;
    setActiveIndex((prev) => (prev + 1) % total);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goPrev();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      goNext();
    }
  };

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null) return;
    const endX = event.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 40) {
      if (delta > 0) {
        goPrev();
      } else {
        goNext();
      }
    }
  };

  if (total === 0 || !current) {
    return (
      <div className="flex aspect-[4/3] w-full flex-col items-center justify-center rounded-md border border-border bg-subtle p-6 text-center">
        <ImageOff className="size-10 text-muted" aria-hidden="true" />
        <p className="mt-3 text-body font-bold text-ink">{tGallery('noPhotosHeading')}</p>
        <p className="mt-1 max-w-sm text-body-sm text-muted">{tGallery('noPhotosDetail')}</p>
      </div>
    );
  }

  const currentFailed = failedUrls.has(current.url);

  return (
    <div className="space-y-3" onKeyDown={handleKeyDown}>
      {/* Main image stage */}
      <div
        className="relative aspect-[4/3] w-full overflow-hidden rounded-md border border-border bg-subtle"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <button
          type="button"
          onClick={() => setIsLightboxOpen(true)}
          aria-label={tGallery('openLightbox', { index: safeIndex + 1, total })}
          className="relative block size-full focus-visible:outline-offset-[-2px]"
        >
          {currentFailed ? (
            <div className="flex size-full items-center justify-center bg-subtle text-muted">
              <ImageOff className="size-10" aria-hidden="true" />
            </div>
          ) : (
            <Image
              src={current.url}
              alt={tGallery('photoAlt', { title, index: safeIndex + 1, total })}
              fill
              unoptimized
              priority
              sizes="(min-width: 1024px) 62vw, 100vw"
              onError={() => setFailedUrls((prev) => new Set(prev).add(current.url))}
              className="object-cover"
            />
          )}
        </button>

        {/* Prev / Next arrows */}
        {total > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label={tGallery('prevPhoto')}
              className="absolute left-2 top-1/2 z-10 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-surface/95 text-ink shadow-elev-1 transition-colors duration-150 hover:bg-surface"
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label={tGallery('nextPhoto')}
              className="absolute right-2 top-1/2 z-10 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-surface/95 text-ink shadow-elev-1 transition-colors duration-150 hover:bg-surface"
            >
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
          </>
        )}

        {/* Counter pill + Expand hint */}
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
          <span
            aria-live="polite"
            className="rounded-sm bg-ink/80 px-2.5 py-1 text-caption font-bold text-on-primary tabular"
          >
            {tGallery('photoCounter', { current: safeIndex + 1, total })}
          </span>
          <span className="inline-flex size-8 items-center justify-center rounded-sm bg-ink/80 text-on-primary">
            <Expand className="size-4" aria-hidden="true" />
          </span>
        </div>
      </div>

      {/* Thumbnail strip */}
      {total > 1 && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {images.map((img, index) => {
            const isSelected = index === safeIndex;
            const thumbFailed = failedUrls.has(img.url);
            return (
              <button
                key={img.id}
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-label={tGallery('thumbnailAria', { index: index + 1 })}
                aria-current={isSelected ? 'true' : undefined}
                className={cn(
                  'relative aspect-[4/3] w-20 shrink-0 overflow-hidden rounded-md border bg-subtle transition-colors duration-150',
                  isSelected
                    ? 'border-2 border-primary'
                    : 'border-border hover:border-border-strong',
                )}
              >
                {thumbFailed ? (
                  <div className="flex size-full items-center justify-center text-muted">
                    <ImageOff className="size-4" aria-hidden="true" />
                  </div>
                ) : (
                  <Image
                    src={img.url}
                    alt=""
                    width={img.width}
                    height={img.height}
                    unoptimized
                    loading="lazy"
                    className="size-full object-cover"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}

      <ListingLightbox
        images={images}
        listingTitle={title}
        activeIndex={safeIndex}
        isOpen={isLightboxOpen}
        onClose={() => setIsLightboxOpen(false)}
        onChangeIndex={setActiveIndex}
      />
    </div>
  );
}
