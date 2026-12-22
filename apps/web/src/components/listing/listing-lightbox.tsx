'use client';

import { useEffect } from 'react';
import Image from 'next/image';
import * as Dialog from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ListingImage } from '../../lib/listings/types';

export interface ListingLightboxProps {
  images: readonly ListingImage[];
  listingTitle: string;
  activeIndex: number;
  isOpen: boolean;
  onClose: () => void;
  onChangeIndex: (nextIndex: number) => void;
}

/**
 * Accessible full-screen photo lightbox powered by Radix Dialog (focus trap, Esc to close,
 * returns focus to the triggering button on close, arrow keys navigate photos).
 */
export function ListingLightbox({
  images,
  listingTitle,
  activeIndex,
  isOpen,
  onClose,
  onChangeIndex,
}: ListingLightboxProps) {
  const tGallery = useTranslations('listing.gallery');
  const total = images.length;
  const current = images[activeIndex];

  useEffect(() => {
    if (!isOpen || total <= 1) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        onChangeIndex((activeIndex - 1 + total) % total);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        onChangeIndex((activeIndex + 1) % total);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, total, activeIndex, onChangeIndex]);

  if (!current) {
    return null;
  }

  return (
    <Dialog.Root open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-backdrop bg-ink/85" />
        <Dialog.Content
          aria-label={tGallery('lightboxLabel')}
          className="fixed inset-0 z-overlay flex flex-col justify-between p-4 focus:outline-none tablet:p-6"
        >
          <Dialog.Title className="sr-only">
            {listingTitle} — {tGallery('photoCounter', { current: activeIndex + 1, total })}
          </Dialog.Title>

          {/* Top bar: counter + close */}
          <div className="flex items-center justify-between gap-4">
            <span
              aria-live="polite"
              className="rounded-md bg-surface/95 px-3 py-1.5 text-body-sm font-bold text-ink tabular"
            >
              {tGallery('photoCounter', { current: activeIndex + 1, total })}
            </span>

            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={tGallery('closeLightbox')}
                className="inline-flex size-11 items-center justify-center rounded-md border border-border bg-surface text-ink transition-colors duration-150 hover:bg-subtle"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          {/* Main photo area */}
          <div className="relative mx-auto flex w-full max-w-4xl flex-1 items-center justify-center py-4">
            {total > 1 && (
              <button
                type="button"
                aria-label={tGallery('prevPhoto')}
                onClick={() => onChangeIndex((activeIndex - 1 + total) % total)}
                className="absolute left-0 z-10 inline-flex size-11 items-center justify-center rounded-full border border-border bg-surface text-ink shadow-elev-1 transition-colors duration-150 hover:bg-subtle"
              >
                <ChevronLeft className="size-5" aria-hidden="true" />
              </button>
            )}

            <div className="relative aspect-[4/3] w-full max-h-[75dvh] overflow-hidden rounded-md bg-subtle">
              <Image
                src={current.url}
                alt={tGallery('photoAlt', {
                  title: listingTitle,
                  index: activeIndex + 1,
                  total,
                })}
                fill
                unoptimized
                sizes="(min-width: 1024px) 896px, 95vw"
                className="object-contain"
              />
            </div>

            {total > 1 && (
              <button
                type="button"
                aria-label={tGallery('nextPhoto')}
                onClick={() => onChangeIndex((activeIndex + 1) % total)}
                className="absolute right-0 z-10 inline-flex size-11 items-center justify-center rounded-full border border-border bg-surface text-ink shadow-elev-1 transition-colors duration-150 hover:bg-subtle"
              >
                <ChevronRight className="size-5" aria-hidden="true" />
              </button>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
