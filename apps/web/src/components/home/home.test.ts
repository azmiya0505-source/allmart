import { createElement, type ComponentType, type ImgHTMLAttributes, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import type { ListingSummary } from '../../lib/listings';
import { buildLoginRedirectUrl } from '../../lib/safe-redirect';
import { en } from '../../messages/en';
import { ListingCard } from './listing-card';
import { ListingGrid } from './listing-grid';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
  }),
}));

vi.mock('next/image', () => ({
  default: (
    props: ImgHTMLAttributes<HTMLImageElement> & {
      fill?: boolean;
      unoptimized?: boolean;
      priority?: boolean;
    },
  ) => {
    const imgProps: ImgHTMLAttributes<HTMLImageElement> = {
      src: props.src,
      alt: props.alt,
      loading: props.loading,
      className: props.className,
    };
    return createElement('img', imgProps);
  },
}));

const FIXED_NOW = new Date('2026-12-21T16:00:00.000Z');

const SAMPLE_LISTING: ListingSummary = {
  id: 'lst-test-1',
  title: 'iPhone 14 (128 GB, Midnight)',
  pricePaise: 4250000,
  category: 'mobiles',
  condition: 'like_new',
  status: 'active',
  state: 'Karnataka',
  city: 'Bengaluru',
  locality: 'Indiranagar',
  pinCode: '560038',
  imageUrl: '/images/listings/iphone-14.svg',
  imageAlt: 'Apple iPhone 14 128 GB in Midnight finish',
  createdAt: '2026-12-21T14:00:00.000Z',
  isFeatured: true,
  isFavourited: false,
};

const IntlProvider = NextIntlClientProvider as ComponentType<{
  locale: 'en';
  timeZone: string;
  messages: typeof en;
}>;

function renderWithIntl(node: ReactNode): string {
  return renderToStaticMarkup(
    createElement(IntlProvider, { locale: 'en', timeZone: 'Asia/Kolkata', messages: en }, node),
  );
}

describe('ListingCard', () => {
  it('renders INR price, title, locality, relative time, Featured badge, and lazy image without cart actions', () => {
    const html = renderWithIntl(
      createElement(ListingCard, {
        listing: SAMPLE_LISTING,
        isLoggedIn: false,
        now: FIXED_NOW,
      }),
    );

    expect(html).toContain('₹42,500');
    expect(html).toContain('iPhone 14 (128 GB, Midnight)');
    expect(html).toContain('Indiranagar');
    expect(html).toContain('2h ago');
    expect(html).toContain('Featured');
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('href="/item/lst-test-1"');
    expect(html).toContain('aria-label="Save iPhone 14 (128 GB, Midnight) to favourites"');
    expect(html).not.toContain('Add to cart');
    expect(html).not.toContain('Buy now');
  });

  it('shows pressed state and remove aria-label when favourited by a signed-in user', () => {
    const html = renderWithIntl(
      createElement(ListingCard, {
        listing: { ...SAMPLE_LISTING, isFavourited: true, isFeatured: false },
        isLoggedIn: true,
        now: FIXED_NOW,
      }),
    );

    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('aria-label="Remove iPhone 14 (128 GB, Midnight) from favourites"');
    expect(html).not.toContain('Featured');
  });

  it('builds a safe login redirect URL for logged-out favourite actions', () => {
    expect(buildLoginRedirectUrl('/')).toBe('/login?next=%2F');
    expect(buildLoginRedirectUrl('https://attacker.example')).toBe('/login?next=%2F');
  });
});

describe('ListingGrid states', () => {
  it('renders skeleton cards with status role while loading', () => {
    const html = renderWithIntl(
      createElement(ListingGrid, {
        listings: [],
        isLoading: true,
        error: null,
        isLoggedIn: false,
        cityLabel: 'Bengaluru',
        skeletonCount: 4,
      }),
    );

    expect(html).toContain('role="status"');
    expect(html).toContain('aria-label="Loading recommendations"');
    expect(html).toContain('animate-pulse');
  });

  it('renders empty state heading and city-specific message when no listings exist', () => {
    const html = renderWithIntl(
      createElement(ListingGrid, {
        listings: [],
        isLoading: false,
        error: null,
        isLoggedIn: false,
        cityLabel: 'Pune',
      }),
    );

    expect(html).toContain('No listings here yet');
    expect(html).toContain('Pune');
    expect(html).toContain('Browse all listings');
  });

  it('renders error heading with Retry button and hides raw error text', () => {
    const html = renderWithIntl(
      createElement(ListingGrid, {
        listings: [],
        isLoading: false,
        error: { code: 'INTERNAL_ERROR', message: 'RAW_DB_STACK_TRACE_SECRET' },
        isLoggedIn: false,
        cityLabel: 'Bengaluru',
        onRetry: vi.fn(),
      }),
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain('Could not load listings');
    expect(html).toContain('Retry');
    expect(html).not.toContain('RAW_DB_STACK_TRACE_SECRET');
  });
});
