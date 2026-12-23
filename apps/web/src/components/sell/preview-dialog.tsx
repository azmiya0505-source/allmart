'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ListingDetail } from '../../lib/listings/types';
import {
  ListingDescription,
  ListingGallery,
  ListingHeader,
  ListingSpecs,
  SafetyTipsCard,
} from '../listing';
import { Button } from '../ui/button';

export interface PreviewDialogProps {
  isOpen: boolean;
  listing: ListingDetail | null;
  onClose: () => void;
}

/**
 * Reuses the `/item/[id]` components (`ListingGallery`, `ListingHeader`, `ListingSpecs`,
 * `ListingDescription`, `SafetyTipsCard`) inside an accessible dialog so sellers see
 * the exact buyer view before posting.
 */
export function PreviewDialog({ isOpen, listing, onClose }: PreviewDialogProps) {
  const tActions = useTranslations('sell.actions');

  if (!listing) {
    return null;
  }

  return (
    <Dialog.Root open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-backdrop bg-ink/60" />
        <Dialog.Content className="fixed inset-4 z-overlay mx-auto flex max-w-4xl flex-col overflow-hidden rounded-md border border-border bg-page shadow-elev-2 focus:outline-none tablet:inset-8">
          <div className="flex items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3 tablet:px-6">
            <div>
              <Dialog.Title className="text-h3 font-bold text-ink">
                {tActions('previewTitle')}
              </Dialog.Title>
              <Dialog.Description className="text-caption text-muted">
                {tActions('previewSubtitle')}
              </Dialog.Description>
            </div>

            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={tActions('closePreview')}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-muted hover:bg-subtle hover:text-ink"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto p-4 tablet:p-6">
            <ListingGallery images={listing.images} title={listing.title} />
            <ListingHeader listing={listing} />
            <ListingSpecs category={listing.category} attributes={listing.attributes} />
            <ListingDescription description={listing.description} />
            <SafetyTipsCard />
          </div>

          <div className="flex justify-end border-t border-border bg-surface px-4 py-3 tablet:px-6">
            <Button variant="secondary" onClick={onClose}>
              {tActions('closePreview')}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
