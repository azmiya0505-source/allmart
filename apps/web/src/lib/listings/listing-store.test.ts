import { describe, expect, it } from 'vitest';
import { formatAttributeValue, getCategoryAttributes } from '../categories/attributes';
import { formatListingPrice } from './format-price';
import { getListingById, getSimilarListings, isValidListingId, MOCK_LISTINGS } from './index';
import { HEADER_CATEGORIES } from '../mock-header-data';

describe('listing-store & category attributes', () => {
  it('validates listing IDs safely', () => {
    expect(isValidListingId('lst-1002')).toBe(true);
    expect(isValidListingId('507f1f77bcf86cd799439011')).toBe(true);
    expect(isValidListingId('../etc/passwd')).toBe(false);
    expect(isValidListingId('$ne')).toBe(false);
    expect(isValidListingId('')).toBe(false);
  });

  it('fetches existing listing lst-1002 and returns null for unknown or invalid IDs', async () => {
    const activa = await getListingById('lst-1002');
    expect(activa).not.toBeNull();
    expect(activa?.title).toContain('Honda Activa 6G');
    expect(await getListingById('lst-9999')).toBeNull();
    expect(await getListingById('<script>')).toBeNull();
  });

  it('returns up to 4 active similar listings excluding the current listing', async () => {
    const similar = await getSimilarListings('mobiles', 'lst-1001', 4);
    expect(similar.length).toBe(4);
    expect(similar.every((item) => item.id !== 'lst-1001' && item.status === 'active')).toBe(true);
  });

  it('has attribute definitions and at least 2 mock listings for every header category', () => {
    const categories = HEADER_CATEGORIES.filter((c) => c.slug !== 'all');
    for (const cat of categories) {
      if (cat.slug === 'all') continue;
      const attrs = getCategoryAttributes(cat.slug);
      expect(attrs.length).toBeGreaterThan(0);

      const count = MOCK_LISTINGS.filter((item) => item.category === cat.slug).length;
      expect(count).toBeGreaterThanOrEqual(2);
    }
  });

  it('formats category-aware prices and hides empty attributes', () => {
    const unitLabels = {
      freePrice: 'Free',
      perMonth: (p: string) => `${p} / month`,
      perHour: (p: string) => `${p} / hour`,
      perDay: (p: string) => `${p} / day`,
    };

    expect(
      formatListingPrice(
        { pricePaise: 0, priceType: 'free', priceUnit: 'total', category: 'books-sports-hobbies' },
        unitLabels,
      ).displayText,
    ).toBe('Free');

    expect(
      formatListingPrice(
        { pricePaise: 2600000, priceType: 'fixed', priceUnit: 'month', category: 'properties' },
        unitLabels,
      ).displayText,
    ).toBe('₹26,000 / month');

    const bikeAttrs = getCategoryAttributes('bikes-scooters');
    const kmDef = bikeAttrs.find((a) => a.key === 'kmDriven')!;
    expect(formatAttributeValue(kmDef, 9200, 'en')).toBe('9,200 km');
    expect(formatAttributeValue(kmDef, undefined, 'en')).toBeNull();
    expect(formatAttributeValue(kmDef, '', 'en')).toBeNull();
  });
});
