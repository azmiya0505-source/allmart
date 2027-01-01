'use client';

import { useEffect, useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ShieldCheck, X } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { formatLocalizedRelativeTime } from '../../../lib/listings/format-price';
import { formatInrPaise } from '../../../lib/money';
import { MAX_COUNTER_RUPEES, type DealAction, type DealRecord } from '../../../lib/orders';
import { Button } from '../../ui/button';

export type ConfirmableOrderAction = Exclude<DealAction, 'counter' | 'complete'>;

export interface OrderConfirmDialogProps {
  deal: DealRecord | null;
  action: ConfirmableOrderAction | null;
  isSubmitting: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/**
 * Accessible confirmation modal for Accept, Decline, Withdraw, and Cancel deal actions.
 */
export function OrderConfirmDialog({
  deal,
  action,
  isSubmitting,
  onConfirm,
  onClose,
}: OrderConfirmDialogProps) {
  const t = useTranslations('account.orders.dialogs');
  const isOpen = Boolean(deal && action);

  let title = '';
  let body = '';
  let isDestructive = false;

  if (deal && action) {
    const activeAmountPaise =
      deal.status === 'countered' && deal.counterPricePaise !== undefined
        ? deal.counterPricePaise
        : deal.offeredPricePaise;
    const formattedAmount = formatInrPaise(activeAmountPaise);

    if (action === 'accept') {
      const isCounter = deal.status === 'countered';
      title = isCounter ? t('acceptCounterTitle') : t('acceptTitle');
      body = isCounter
        ? t('acceptCounterBody', { title: deal.listingTitle, amount: formattedAmount })
        : t('acceptBody', { title: deal.listingTitle, amount: formattedAmount });
    } else if (action === 'decline') {
      title = t('declineTitle');
      body = t('declineBody', { title: deal.listingTitle });
      isDestructive = true;
    } else if (action === 'withdraw') {
      title = t('withdrawTitle');
      body = t('withdrawBody', { title: deal.listingTitle });
      isDestructive = true;
    } else if (action === 'cancel') {
      title = t('cancelTitle');
      body = t('cancelBody', { title: deal.listingTitle });
      isDestructive = true;
    }
  }

  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !isSubmitting) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-scrim" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-surface p-6 shadow-xl focus:outline-none">
          <div className="flex items-start justify-between gap-3">
            <Dialog.Title className="text-lg font-semibold text-ink">{title}</Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={t('close')}
                disabled={isSubmitting}
                className="inline-flex min-h-[44px] min-w-[44px] -mr-2 -mt-2 items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>
          <Dialog.Description className="mt-2 text-sm text-muted">{body}</Dialog.Description>
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              disabled={isSubmitting}
              onClick={onClose}
              className="min-h-[44px]"
            >
              {t('cancel')}
            </Button>
            <Button
              type="button"
              variant={isDestructive ? 'destructive' : 'primary'}
              loading={isSubmitting}
              onClick={onConfirm}
              className="min-h-[44px]"
            >
              {t('confirm')}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export interface CounterOfferDialogProps {
  deal: DealRecord | null;
  isSubmitting: boolean;
  onSubmit: (amountRupees: number) => void;
  onClose: () => void;
}

/**
 * Accessible modal allowing a seller to propose a counter offer amount in rupees.
 */
export function CounterOfferDialog({
  deal,
  isSubmitting,
  onSubmit,
  onClose,
}: CounterOfferDialogProps) {
  const t = useTranslations('account.orders.dialogs');
  const [amountInput, setAmountInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (deal) {
      setAmountInput(String(Math.round(deal.offeredPricePaise / 100)));
      setErrorMsg(null);
    }
  }, [deal]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = Number(amountInput.trim());
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > MAX_COUNTER_RUPEES) {
      setErrorMsg(t('counterInvalid'));
      return;
    }
    setErrorMsg(null);
    onSubmit(Math.round(parsed));
  };

  return (
    <Dialog.Root
      open={Boolean(deal)}
      onOpenChange={(open) => {
        if (!open && !isSubmitting) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-scrim" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-surface p-6 shadow-xl focus:outline-none">
          <div className="flex items-start justify-between gap-3">
            <Dialog.Title className="text-lg font-semibold text-ink">
              {t('counterTitle')}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={t('close')}
                disabled={isSubmitting}
                className="inline-flex min-h-[44px] min-w-[44px] -mr-2 -mt-2 items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>
          {deal && (
            <Dialog.Description className="mt-1 text-sm text-muted">
              {t('counterSubtitle', {
                asking: formatInrPaise(deal.askingPricePaise),
                offered: formatInrPaise(deal.offeredPricePaise),
              })}
            </Dialog.Description>
          )}
          <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
            <div>
              <label htmlFor="counter-offer-amount" className="block text-sm font-medium text-ink">
                {t('counterLabel')}
              </label>
              <div className="relative mt-1.5">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-muted"
                >
                  ₹
                </span>
                <input
                  id="counter-offer-amount"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_COUNTER_RUPEES}
                  step={1}
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder={t('counterPlaceholder')}
                  aria-invalid={errorMsg ? 'true' : 'false'}
                  className="min-h-[44px] w-full rounded-lg border border-border-strong bg-surface pl-8 pr-3 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-focus"
                />
              </div>
              {errorMsg && (
                <p role="alert" className="mt-1.5 text-xs font-medium text-error">
                  {errorMsg}
                </p>
              )}
            </div>
            <div className="flex flex-wrap justify-end gap-3">
              <Button
                type="button"
                variant="secondary"
                disabled={isSubmitting}
                onClick={onClose}
                className="min-h-[44px]"
              >
                {t('cancel')}
              </Button>
              <Button type="submit" loading={isSubmitting} className="min-h-[44px]">
                {t('counterSubmit')}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export interface OrderDetailDialogProps {
  deal: DealRecord | null;
  onClose: () => void;
}

/**
 * Accessible modal displaying the deal status timeline, plain-text buyer note, and safety tip.
 */
export function OrderDetailDialog({ deal, onClose }: OrderDetailDialogProps) {
  const t = useTranslations('account.orders');
  const locale = useLocale();

  return (
    <Dialog.Root
      open={Boolean(deal)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-scrim" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[85vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border bg-surface p-6 shadow-xl focus:outline-none">
          <div className="flex items-start justify-between gap-3">
            <Dialog.Title className="text-lg font-semibold text-ink">
              {t('dialogs.detailTitle')}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={t('dialogs.close')}
                className="inline-flex min-h-[44px] min-w-[44px] -mr-2 -mt-2 items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          {deal && (
            <div className="mt-3 space-y-5">
              <p className="text-sm font-medium text-ink">{deal.listingTitle}</p>

              {deal.note && (
                <div className="rounded-lg border border-border bg-subtle p-3">
                  <p className="text-xs font-medium text-muted">{t('dialogs.noteLabel')}</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{deal.note}</p>
                </div>
              )}

              <ol className="space-y-3 border-l-2 border-border pl-4">
                {deal.timeline.map((entry) => (
                  <li key={entry.id} className="relative text-sm">
                    <span
                      aria-hidden="true"
                      className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-primary"
                    />
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-medium text-ink">
                        {t(`statuses.${entry.status}`)} · {entry.actorFirstName}
                      </span>
                      <span className="text-xs text-muted">
                        {formatLocalizedRelativeTime(entry.createdAt, locale)}
                      </span>
                    </div>
                    {entry.amountPaise !== undefined && (
                      <p className="mt-0.5 text-xs font-medium text-muted">
                        {formatInrPaise(entry.amountPaise)}
                      </p>
                    )}
                  </li>
                ))}
              </ol>

              <div className="flex items-start gap-2.5 rounded-lg border border-border bg-info-subtle p-3 text-sm text-info">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div>
                  <p>{t('dialogs.safetyTip')}</p>
                  <Link
                    href="/safety"
                    className="mt-1 inline-block font-medium underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                  >
                    {t('dialogs.safetyLink')}
                  </Link>
                </div>
              </div>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
