'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import * as Dialog from '@radix-ui/react-dialog';
import { AlertCircle, CheckCircle2, ExternalLink, Pencil, RefreshCw, Trash2 } from 'lucide-react';
import type { ListingStatus } from '../../../lib/listings/types';
import { Button } from '../../ui/button';

export interface ListingActionsProps {
  listingId: string;
  listingTitle: string;
  status: ListingStatus;
  onMarkSold: (id: string) => Promise<void>;
  onRenew: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

/**
 * Per-status listing actions with accessible Radix confirm dialogs for Mark as sold and Delete.
 * Edit / Continue editing remain disabled until the listing edit route is built.
 */
export function ListingActions({
  listingId,
  listingTitle,
  status,
  onMarkSold,
  onRenew,
  onDelete,
}: ListingActionsProps) {
  const tActions = useTranslations('account.listings.actions');
  const tSold = useTranslations('account.listings.confirmSold');
  const tDelete = useTranslations('account.listings.confirmDelete');
  const tCommon = useTranslations('account.common');

  const [isSoldOpen, setIsSoldOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<'sold' | 'renew' | 'delete' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const showView = status === 'active' || status === 'pending_review' || status === 'sold' || status === 'paused';
  const showEdit = status === 'active' || status === 'pending_review' || status === 'expired' || status === 'paused';
  const showContinueEdit = status === 'draft';
  const showMarkSold = status === 'active' || status === 'paused';
  const showRenew = status === 'expired';
  const showDelete = status !== 'archived';

  const runAction = async (
    kind: 'sold' | 'renew' | 'delete',
    fn: (id: string) => Promise<void>,
    closeDialog?: () => void,
  ) => {
    if (busyAction !== null) return;
    setBusyAction(kind);
    setActionError(null);
    try {
      await fn(listingId);
      closeDialog?.();
    } catch (err) {
      setActionError(err instanceof Error && err.message ? err.message : tCommon('genericError'));
      closeDialog?.();
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {showView && (
          <Link
            href={`/item/${encodeURIComponent(listingId)}`}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3 text-body-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle"
          >
            <ExternalLink className="size-4" aria-hidden="true" />
            <span>{tActions('view')}</span>
          </Link>
        )}

        {(showEdit || showContinueEdit) && (
          <Button
            variant="secondary"
            size="md"
            disabled
            title={tActions('editUnavailableTitle')}
            aria-label={`${showContinueEdit ? tActions('continueEditing') : tActions('edit')} (${tActions('editUnavailableTitle')})`}
          >
            <Pencil className="size-4" aria-hidden="true" />
            <span>{showContinueEdit ? tActions('continueEditing') : tActions('edit')}</span>
          </Button>
        )}

        {showMarkSold && (
          <Button
            variant="secondary"
            size="md"
            loading={busyAction === 'sold'}
            disabled={busyAction !== null}
            onClick={() => setIsSoldOpen(true)}
          >
            <CheckCircle2 className="size-4" aria-hidden="true" />
            <span>{busyAction === 'sold' ? tActions('markingSold') : tActions('markAsSold')}</span>
          </Button>
        )}

        {showRenew && (
          <Button
            variant="primary"
            size="md"
            loading={busyAction === 'renew'}
            disabled={busyAction !== null}
            onClick={() => void runAction('renew', onRenew)}
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            <span>{busyAction === 'renew' ? tActions('renewing') : tActions('renew')}</span>
          </Button>
        )}

        {showDelete && (
          <Button
            variant="tertiary"
            size="md"
            loading={busyAction === 'delete'}
            disabled={busyAction !== null}
            onClick={() => setIsDeleteOpen(true)}
            className="text-error hover:bg-error-subtle"
          >
            <Trash2 className="size-4" aria-hidden="true" />
            <span>{busyAction === 'delete' ? tActions('deleting') : tActions('delete')}</span>
          </Button>
        )}
      </div>

      {actionError && (
        <p role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </p>
      )}

      {/* Confirm Mark as Sold */}
      <Dialog.Root open={isSoldOpen} onOpenChange={setIsSoldOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-backdrop bg-ink/50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-overlay w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-md border border-border bg-surface p-5 shadow-elev-2 focus:outline-none">
            <Dialog.Title className="text-h3 font-bold text-ink">{tSold('title')}</Dialog.Title>
            <Dialog.Description className="mt-2 text-body-sm text-muted">
              {tSold('description', { title: listingTitle })}
            </Dialog.Description>
            <div className="mt-5 flex flex-col-reverse gap-2 tablet:flex-row tablet:justify-end">
              <Button
                variant="secondary"
                disabled={busyAction === 'sold'}
                onClick={() => setIsSoldOpen(false)}
              >
                {tSold('cancel')}
              </Button>
              <Button
                variant="primary"
                loading={busyAction === 'sold'}
                onClick={() => void runAction('sold', onMarkSold, () => setIsSoldOpen(false))}
              >
                {tSold('confirm')}
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Confirm Soft Delete */}
      <Dialog.Root open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-backdrop bg-ink/50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-overlay w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-md border border-border bg-surface p-5 shadow-elev-2 focus:outline-none">
            <Dialog.Title className="text-h3 font-bold text-ink">{tDelete('title')}</Dialog.Title>
            <Dialog.Description className="mt-2 text-body-sm text-muted">
              {tDelete('description', { title: listingTitle })}
            </Dialog.Description>
            <div className="mt-5 flex flex-col-reverse gap-2 tablet:flex-row tablet:justify-end">
              <Button
                variant="secondary"
                disabled={busyAction === 'delete'}
                onClick={() => setIsDeleteOpen(false)}
              >
                {tDelete('cancel')}
              </Button>
              <Button
                variant="destructive"
                loading={busyAction === 'delete'}
                onClick={() => void runAction('delete', onDelete, () => setIsDeleteOpen(false))}
              >
                {tDelete('confirm')}
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
