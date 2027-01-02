import { beforeEach, describe, expect, it } from 'vitest';
import {
  addFavourite,
  countFavourites,
  isFavourite,
  listFavourites,
  removeFavourite,
  resetFavouritesForTests,
} from './index';

describe('lib/favourites/favourite-store', () => {
  beforeEach(() => {
    resetFavouritesForTests();
  });

  it('adds, checks, lists, and removes a favourite for a user', async () => {
    const added = await addFavourite('user-1', 'lst-1001');
    expect(added.ok).toBe(true);
    if (added.ok) {
      expect(added.isFavourited).toBe(true);
      expect(added.count).toBe(1);
    }

    expect(await isFavourite('user-1', 'lst-1001')).toBe(true);
    expect(await isFavourite('user-2', 'lst-1001')).toBe(false);

    const list = await listFavourites('user-1');
    expect(list.count).toBe(1);
    expect(list.items[0]?.listing.id).toBe('lst-1001');

    const removed = await removeFavourite('user-1', 'lst-1001');
    expect(removed.ok).toBe(true);
    if (removed.ok) {
      expect(removed.isFavourited).toBe(false);
      expect(removed.count).toBe(0);
    }
    expect(await countFavourites('user-1')).toBe(0);
  });

  it('treats duplicate adds and repeated removes as harmless', async () => {
    const first = await addFavourite('user-1', 'lst-1002');
    const second = await addFavourite('user-1', 'lst-1002');
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    if (second.ok) {
      expect(second.count).toBe(1);
    }

    const rm1 = await removeFavourite('user-1', 'lst-1002');
    const rm2 = await removeFavourite('user-1', 'lst-1002');
    expect(rm1.ok).toBe(true);
    expect(rm2.ok).toBe(true);
    if (rm2.ok) {
      expect(rm2.count).toBe(0);
    }
  });

  it('rejects missing or invalid listing IDs', async () => {
    const missing = await addFavourite('user-1', 'lst-999999');
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.code).toBe('NOT_FOUND');
    }

    const invalid = await addFavourite('user-1', '../bad');
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.code).toBe('INVALID_ID');
    }
  });
});
