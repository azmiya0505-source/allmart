'use client';

import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ImageOff,
  MessageSquare,
  XCircle,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { cn } from '../../../lib/cn';
import { formatLocalizedRelativeTime } from '../../../lib/listings/format-price';
import { formatInrPaise } from '../../../lib/money';
import {
  getAllowedDealActions,
  resolveDealRole,
  type DealAction,
  type DealRecord,
  type DealStatus,
} from '../../../lib/orders';
import { Button } from '../../ui/button';

export interface OrderCardProps {
  deal: DealRecord;
  currentUserId: string;
  busyAction: DealAction | null;
  onAction: (deal: DealRecord, action: DealAction) => void;
  onOpenDetail: (deal: DealRecord) => void;
}

function getStatusBadgeStyle(status: DealStatus): {
  readonly className: string;
  readonly Icon: typeof Clock;
} {
  switch (status) {
    case 'pending':
      return { className: 'bg-warning-subtle text-warning', Icon: Clock };
    case 'countered':
      return { className: 'bg-info-subtle text-info', Icon: Clock };
    case 'accepted':
      return { className: 'bg-primary-subtle text-primary', Icon: CheckCircle2 };
    case 'completed':
      return { className: 'bg-success-subtle text-success', Icon: CheckCircle2 };
    case 'declined':
    case 'cancelled':
      return { className: 'bg-error-subtle text-error', Icon: XCircle };
    case 'withdrawn':
    case 'expired':
      return { className: 'bg-subtle text-muted', Icon: AlertCircle };
  }
}

/**
 * Displays a single peer-to-peer deal with listing summary, offer prices, status badge,
 * two-party completion status, and role-gated actions.
 */
export function OrderCard({
  deal,
  currentUserId,
  busyAction,
  onAction,
  onOpenDetail,
}: OrderCardProps) {
  const t = useTranslations('account.orders');
  const locale = useLocale();
  const [imageError, setImageError] = useState(false);

  const role = resolveDealRole(deal, currentUserId);
  const allowedActions = getAllowedDealActions(deal, role);
  const isBusy = busyAction !== null;

  const { className: badgeClassName, Icon: StatusIcon } = getStatusBadgeStyle(deal.status);
  const otherPersonLabel = role === 'buyer' ? t('card.sellerLabel') : t('card.buyerLabel');
  const otherPersonName = role === 'buyer' ? deal.sellerFirstName : deal.buyerFirstName;

  const isListingUnavailable = deal.listingStatus === 'sold' || deal.listingStatus === 'removed';
  const showUnavailableNotice = isListingUnavailable && deal.status !== 'accepted';

  const youConfirmed =
    role === 'buyer' ? deal.buyerConfirmedComplete : deal.sellerConfirmedComplete;
  const otherConfirmed =
    role === 'buyer' ? deal.sellerConfirmedComplete : deal.buyerConfirmedComplete;

  return (
    <article className="rounded-xl border border-border bg-surface p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row">
        <Link
          href={`/item/${deal.listingId}`}
          className="relative h-24 w-full shrink-0 overflow-hidden rounded-lg border border-border bg-subtle sm:w-32 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          {deal.listingImageUrl && !imageError ? (
            <Image
              src={deal.listingImageUrl}
              alt={deal.listingImageAlt}
              fill
              sizes="(min-width: 640px) 128px, 100vw"
              className="object-cover"
              onError={() => setImageError(true)}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-muted">
              <ImageOff className="h-6 w-6" aria-hidden="true" />
            </div>
          )}
        </Link>

        <div className="min-w-0 flex-1 space-y-2.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <Link
                href={`/item/${deal.listingId}`}
                className="line-clamp-2 text-base font-semibold text-ink hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                {deal.listingTitle}
              </Link>
              <p className="mt-1 text-sm text-muted">
                {otherPersonLabel}: <span className="font-medium text-ink">{otherPersonName}</span> ·{' '}
                {deal.city} · {formatLocalizedRelativeTime(deal.updatedAt, locale)}
              </p>
            </div>

            <span
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold',
                badgeClassName,
              )}
            >
              <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t(`statuses.${deal.status}`)}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-base">
            <div>
              <span className="text-muted">{t('card.askingPrice')}: </span>
              <span className="font-medium tabular-nums text-ink">
                {formatInrPaise(deal.askingPricePaise)}
              </span>
            </div>
            <div>
              <span className="text-muted">
                {role === 'buyer' ? t('card.offeredPrice') : t('card.receivedOffer')}:{' '}
              </span>
              <span className="font-semibold tabular-nums text-ink">
                {formatInrPaise(deal.offeredPricePaise)}
              </span>
            </div>
            {deal.counterPricePaise !== undefined && (
              <div>
                <span className="text-muted">{t('card.counterPrice')}: </span>
                <span className="font-semibold tabular-nums text-primary">
                  {formatInrPaise(deal.counterPricePaise)}
                </span>
              </div>
            )}
          </div>

          {showUnavailableNotice && (
            <p className="rounded-lg border border-border bg-subtle px-3 py-2 text-sm font-medium text-muted">
              {deal.listingStatus === 'sold'
                ? t('card.listingSoldNotice')
                : t('card.listingRemovedNotice')}
            </p>
          )}

          {deal.status === 'accepted' && (youConfirmed || otherConfirmed) && (
            <div className="flex flex-wrap items-center gap-2 text-base">
              {youConfirmed && (
                <span className="inline-flex items-center gap-1 rounded-md bg-info-subtle px-2.5 py-1 font-medium text-info">
                  {t('card.youConfirmed')} · {t('card.waitingForOther')}
                </span>
              )}
              {!youConfirmed && otherConfirmed && (
                <span className="inline-flex items-center gap-1 rounded-md bg-info-subtle px-2.5 py-1 font-medium text-info">
                  {t('card.otherConfirmed')}
                </span>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              type="button"
              variant="tertiary"
              size="sm"
              onClick={() => onOpenDetail(deal)}
              className="min-h-[44px]"
            >
              {t('card.viewDetails')}
            </Button>

            {deal.status === 'accepted' && (
              <Link
                href={`/messages?listingId=${encodeURIComponent(deal.listingId)}`}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                <span>{t('actions.chat')}</span>
              </Link>
            )}

            {allowedActions.map((action) => {
              const label =
                action === 'accept' && deal.status === 'countered'
                  ? t('actions.acceptCounter')
                  : t(`actions.${action}`);
              const variant =
                action === 'accept' || action === 'complete'
                  ? 'primary'
                  : action === 'decline' || action === 'withdraw' || action === 'cancel'
                    ? 'destructive'
                    : 'secondary';

              return (
                <Button
                  key={action}
                  type="button"
                  variant={variant}
                  size="sm"
                  disabled={isBusy}
                  loading={busyAction === action}
                  onClick={() => onAction(deal, action)}
                  className="min-h-[44px]"
                >
                  {label}
                </Button>
              );
            })}
          </div>
        </div>
      </div>
    </article>
  );
}
