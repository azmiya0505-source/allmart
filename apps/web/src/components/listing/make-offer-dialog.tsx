'use client';

import { useId, useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '../../lib/cn';
import { Button } from '../ui/button';

export interface MakeOfferDialogProps {
  isOpen: boolean;
  askingPriceText: string;
  onClose: () => void;
}

const MAX_OFFER_RUPEES = 100_000_000;

/**
 * Accessible Make Offer modal dialog (UI only, mock submit).
 * TODO: Wire to POST /api/v1/listings/:id/conversations when chat & offers API ships.
 */
export function MakeOfferDialog({ isOpen, askingPriceText, onClose }: MakeOfferDialogProps) {
  const tOffer = useTranslations('listing.offerDialog');
  const baseId = useId();
  const amountId = `${baseId}-amount`;
  const messageId = `${baseId}-message`;
  const errorId = `${baseId}-error`;

  const [amountInput, setAmountInput] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const resetAndClose = () => {
    setAmountInput('');
    setMessageInput('');
    setError(null);
    setIsSubmitting(false);
    setIsSubmitted(false);
    onClose();
  };

  const validateAmount = (raw: string): string | null => {
    const trimmed = raw.trim();
    if (trimmed === '') {
      return tOffer('errorRequired');
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return tOffer('errorPositive');
    }
    if (parsed > MAX_OFFER_RUPEES) {
      return tOffer('errorTooHigh');
    }
    return null;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const validationError = validateAmount(amountInput);
    if (validationError !== null) {
      setError(validationError);
      return;
    }

    setError(null);
    setIsSubmitting(true);

    // Mock async submission delay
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
              <Dialog.Title className="text-h2 font-bold text-ink">{tOffer('title')}</Dialog.Title>
              <Dialog.Description className="mt-1 text-body-sm text-muted">
                {tOffer('askingPriceLabel', { price: askingPriceText })}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={tOffer('cancel')}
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
                  <p className="font-bold">{tOffer('successTitle')}</p>
                  <p className="mt-0.5">{tOffer('successDetail')}</p>
                </div>
              </div>
              <Button variant="primary" fullWidth onClick={resetAndClose}>
                {tOffer('close')}
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <label htmlFor={amountId} className="block text-body-sm font-medium text-ink">
                  {tOffer('amountLabel')}
                </label>
                <input
                  id={amountId}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_OFFER_RUPEES}
                  step={1}
                  value={amountInput}
                  onChange={(event) => {
                    setAmountInput(event.target.value);
                    if (error !== null) {
                      setError(validateAmount(event.target.value));
                    }
                  }}
                  onBlur={() => setError(validateAmount(amountInput))}
                  placeholder={tOffer('amountPlaceholder')}
                  disabled={isSubmitting}
                  aria-invalid={error !== null || undefined}
                  aria-describedby={error !== null ? errorId : undefined}
                  className={cn(
                    'min-h-11 w-full rounded-md bg-surface px-3 text-body text-ink tabular placeholder:text-muted focus-visible:outline-none',
                    error !== null
                      ? 'border-2 border-error'
                      : 'border border-border-strong focus:border-ink',
                  )}
                />
                {error !== null && (
                  <p id={errorId} role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
                    <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor={messageId} className="block text-body-sm font-medium text-ink">
                  {tOffer('messageLabel')}
                </label>
                <textarea
                  id={messageId}
                  rows={3}
                  maxLength={300}
                  value={messageInput}
                  onChange={(event) => setMessageInput(event.target.value)}
                  placeholder={tOffer('messagePlaceholder')}
                  disabled={isSubmitting}
                  className="w-full rounded-md border border-border-strong bg-surface p-3 text-body text-ink placeholder:text-muted focus:border-ink focus-visible:outline-none"
                />
              </div>

              <div className="flex flex-col-reverse gap-2 pt-1 tablet:flex-row tablet:justify-end">
                <Button variant="secondary" onClick={resetAndClose} disabled={isSubmitting}>
                  {tOffer('cancel')}
                </Button>
                <Button type="submit" variant="primary" loading={isSubmitting}>
                  {isSubmitting ? tOffer('submitting') : tOffer('submit')}
                </Button>
              </div>
            </form>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
