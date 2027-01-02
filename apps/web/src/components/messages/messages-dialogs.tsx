'use client';

import { useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { MessageReportReason } from '../../lib/messages/types';
import { Button } from '../ui/button';

export interface BlockUserDialogProps {
  isOpen: boolean;
  otherFirstName: string;
  isCurrentlyBlocked: boolean;
  isSubmitting: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/**
 * Accessible confirmation modal for blocking or unblocking the other chat participant.
 */
export function BlockUserDialog({
  isOpen,
  otherFirstName,
  isCurrentlyBlocked,
  isSubmitting,
  onConfirm,
  onClose,
}: BlockUserDialogProps) {
  const t = useTranslations('messages.dialogs');

  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !isSubmitting) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-backdrop bg-ink/40" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-overlay w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-md border border-border bg-surface p-5 shadow-elev-2 focus:outline-none">
          <div className="flex items-start justify-between gap-3">
            <Dialog.Title className="text-h3 font-bold text-ink">
              {isCurrentlyBlocked
                ? t('unblockTitle', { name: otherFirstName })
                : t('blockTitle', { name: otherFirstName })}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={t('close')}
                disabled={isSubmitting}
                className="inline-flex size-11 -mr-2 -mt-2 items-center justify-center rounded-md text-muted hover:bg-subtle hover:text-ink"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>
          <Dialog.Description className="mt-2 text-body-sm text-muted">
            {isCurrentlyBlocked ? t('unblockBody') : t('blockBody')}
          </Dialog.Description>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" disabled={isSubmitting} onClick={onClose}>
              {t('cancel')}
            </Button>
            <Button
              type="button"
              variant={isCurrentlyBlocked ? 'primary' : 'destructive'}
              loading={isSubmitting}
              onClick={onConfirm}
            >
              {isCurrentlyBlocked ? t('unblockConfirm') : t('blockConfirm')}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export interface ReportChatDialogProps {
  isOpen: boolean;
  isSubmitting: boolean;
  onSubmit: (reason: MessageReportReason, note?: string) => void;
  onClose: () => void;
}

const REPORT_REASONS: readonly MessageReportReason[] = [
  'scam_fraud',
  'spam',
  'harassment',
  'inappropriate',
  'other',
];

/**
 * Accessible modal for reporting a suspicious or abusive conversation.
 */
export function ReportChatDialog({
  isOpen,
  isSubmitting,
  onSubmit,
  onClose,
}: ReportChatDialogProps) {
  const t = useTranslations('messages.dialogs');
  const [reason, setReason] = useState<MessageReportReason>('scam_fraud');
  const [note, setNote] = useState('');

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit(reason, note.trim() || undefined);
    setNote('');
  };

  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !isSubmitting) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-backdrop bg-ink/40" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-overlay w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-md border border-border bg-surface p-5 shadow-elev-2 focus:outline-none">
          <div className="flex items-start justify-between gap-3">
            <Dialog.Title className="text-h3 font-bold text-ink">{t('reportTitle')}</Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={t('close')}
                disabled={isSubmitting}
                className="inline-flex size-11 -mr-2 -mt-2 items-center justify-center rounded-md text-muted hover:bg-subtle hover:text-ink"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label htmlFor="chat-report-reason" className="block text-body-sm font-medium text-ink">
                {t('reportReasonLabel')}
              </label>
              <select
                id="chat-report-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value as MessageReportReason)}
                className="mt-1 min-h-11 w-full rounded-md border border-border-strong bg-surface px-3 text-body-sm text-ink"
              >
                {REPORT_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {t(`reasons.${r}`)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="chat-report-note" className="block text-body-sm font-medium text-ink">
                {t('reportNoteLabel')}
              </label>
              <textarea
                id="chat-report-note"
                rows={3}
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t('reportNotePlaceholder')}
                className="mt-1 w-full rounded-md border border-border-strong bg-surface p-3 text-body-sm text-ink"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="secondary" disabled={isSubmitting} onClick={onClose}>
                {t('cancel')}
              </Button>
              <Button type="submit" variant="destructive" loading={isSubmitting}>
                {t('reportSubmit')}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
