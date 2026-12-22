import { formatInrPaise } from '../money';
import type { ListingDetail } from './types';

export interface FormattedListingPrice {
  readonly displayText: string;
  readonly isFree: boolean;
  readonly isNegotiable: boolean;
}

export interface PriceUnitLabels {
  readonly freePrice: string;
  readonly perMonth: (price: string) => string;
  readonly perHour: (price: string) => string;
  readonly perDay: (price: string) => string;
}

/**
 * Formats a listing price in INR using `Intl.NumberFormat("en-IN")` via `formatInrPaise`,
 * applying category-aware units (month/hour/day), salary ranges for jobs, or "Free" for 0.
 */
export function formatListingPrice(
  listing: Pick<
    ListingDetail,
    'pricePaise' | 'priceType' | 'priceUnit' | 'category' | 'salaryRangeLabel'
  >,
  labels: PriceUnitLabels,
): FormattedListingPrice {
  const isNegotiable = listing.priceType === 'negotiable';

  if (listing.category === 'jobs' && listing.salaryRangeLabel) {
    return {
      displayText: listing.salaryRangeLabel,
      isFree: false,
      isNegotiable: false,
    };
  }

  if (listing.priceType === 'free' || listing.pricePaise <= 0) {
    return {
      displayText: labels.freePrice,
      isFree: true,
      isNegotiable: false,
    };
  }

  const basePrice = formatInrPaise(listing.pricePaise);

  switch (listing.priceUnit) {
    case 'month':
      return { displayText: labels.perMonth(basePrice), isFree: false, isNegotiable };
    case 'hour':
      return { displayText: labels.perHour(basePrice), isFree: false, isNegotiable };
    case 'day':
      return { displayText: labels.perDay(basePrice), isFree: false, isNegotiable };
    case 'total':
    default:
      return { displayText: basePrice, isFree: false, isNegotiable };
  }
}

/**
 * Formats an ISO timestamp into a localized relative string (e.g. "2 days ago")
 * using `Intl.RelativeTimeFormat` in the active locale.
 */
export function formatLocalizedRelativeTime(
  isoDate: string,
  locale: string,
  now: Date = new Date(),
): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }

  const resolvedLocale = locale === 'hi' ? 'hi-IN' : locale === 'kn' ? 'kn-IN' : 'en-IN';
  const rtf = new Intl.RelativeTimeFormat(resolvedLocale, { numeric: 'auto' });

  const diffSeconds = Math.round((parsed.getTime() - now.getTime()) / 1000);
  const absSeconds = Math.abs(diffSeconds);

  if (absSeconds < 60) {
    return rtf.format(diffSeconds, 'second');
  }
  const diffMinutes = Math.round(diffSeconds / 60);
  if (Math.abs(diffMinutes) < 60) {
    return rtf.format(diffMinutes, 'minute');
  }
  const diffHours = Math.round(diffMinutes / 60);
  if (Math.abs(diffHours) < 24) {
    return rtf.format(diffHours, 'hour');
  }
  const diffDays = Math.round(diffHours / 24);
  if (Math.abs(diffDays) < 30) {
    return rtf.format(diffDays, 'day');
  }
  const diffMonths = Math.round(diffDays / 30);
  if (Math.abs(diffMonths) < 12) {
    return rtf.format(diffMonths, 'month');
  }
  const diffYears = Math.round(diffMonths / 12);
  return rtf.format(diffYears, 'year');
}
