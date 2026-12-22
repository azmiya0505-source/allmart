'use client';

import { useId, useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '../../lib/cn';
import { Button } from '../ui/button';

export interface ReportDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

const REPORT_REASON_KEYS = [
  'scam',
  'prohibited',
  'counterfeit',
  'misleading',
  'duplicate',
  'wrongCategory',
  'other',
] as const;

/**
 * Accessible Report Listing modal dialog (UI only, mock submit).
 * TODO: Wire to POST /api/v1/reports once moderation API ships.
 */
export function ReportDialog({ isOpen, onClose }: ReportDialogProps) {
  const tReport = useTranslations('listing.reportDialog');
  const baseId = useId();
  const reasonId = `${baseId}-reason`;
  const noteId = `${baseId}-note`;
  const errorId = `${baseId}-error`;

  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const resetAndClose = () => {
    setReason('');
    setNote('');
    setError(null);
    setIsSubmitting(false);
    setIsSubmitted(false);
    onClose();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    if (reason.trim() === '') {
      setError(tReport('errorReasonRequired'));
      return;
    }

    setError(null);
    setIsSubmitting(true);
    await new Promise((resolve) => setTimeout(resolve, 400));
    setIsSubmitting(false);
    setIsSubmitted(true);
  };

  return (
    <Dialog.Root open={isOpen} onOpenChange={(open) => !open && resetAndClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-backdrop bg-ink/50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-overlay w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-md border border-border bg-surface p-5 shadow-elev-2 focus:outline-none">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="text-h2 font-bold text-ink">{tReport('title')}</Dialog.Title>
              <Dialog.Description className="mt-1 text-body-sm text-muted">
                {tReport('subtitle')}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={tReport('cancel')}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-muted hover:bg-subtle hover:text-ink"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          {isSubmitted ? (
            <div className="mt-5 space-y-4">
              <div
                role="status"
                aria-live="polite"
                className="flex items-start gap-2.5 rounded-md border border-success bg-success-subtle p-3.5 text-body-sm text-success"
              >
                <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-bold">{tReport('successTitle')}</p>
                  <p className="mt-0.5">{tReport('successDetail')}</p>
                </div>
              </div>
              <Button variant="primary" fullWidth onClick={resetAndClose}>
                {tReport('close')}
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <label htmlFor={reasonId} className="block text-body-sm font-medium text-ink">
                  {tReport('reasonLabel')}
                </label>
                <select
                  id={reasonId}
                  value={reason}
                  onChange={(event) => {
                    setReason(event.target.value);
                    if (event.target.value !== '') setError(null);
                  }}
                  disabled={isSubmitting}
                  aria-invalid={error !== null || undefined}
                  aria-describedby={error !== null ? errorId : undefined}
                  className={cn(
                    'min-h-11 w-full rounded-md bg-surface px-3 text-body text-ink focus-visible:outline-none',
                    error !== null
                      ? 'border-2 border-error'
                      : 'border border-border-strong focus:border-ink',
                  )}
                >
                  <option value="">{tReport('reasonPlaceholder')}</option>
                  {REPORT_REASON_KEYS.map((key) => (
                    <option key={key} value={key}>
                      {tReport(`reasons.${key}`)}
                    </option>
                  ))}
                </select>
                {error !== null && (
                  <p id={errorId} role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
                    <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor={noteId} className="block text-body-sm font-medium text-ink">
                  {tReport('noteLabel')}
                </label>
                <textarea
                  id={noteId}
                  rows={3}
                  maxLength={1000}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder={tReport('notePlaceholder')}
                  disabled={isSubmitting}
                  className="w-full rounded-md border border-border-strong bg-surface p-3 text-body text-ink placeholder:text-muted focus:border-ink focus-visible:outline-none"
                />
              </div>

              <div className="flex flex-col-reverse gap-2 pt-1 tablet:flex-row tablet:justify-end">
                <Button variant="secondary" onClick={resetAndClose} disabled={isSubmitting}>
                  {tReport('cancel')}
                </Button>
                <Button type="submit" variant="destructive" loading={isSubmitting}>
                  {isSubmitting ? tReport('submitting') : tReport('submit')}
                </Button>
              </div>
            </form>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
