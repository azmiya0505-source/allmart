import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetSessionContext = vi.fn();
const mockVerifySameOrigin = vi.fn();
const mockEnforceAccountRateLimit = vi.fn();

vi.mock('../../../lib/auth/session', () => ({
  getSessionContext: () => mockGetSessionContext(),
}));

vi.mock('../../../lib/auth/request-security', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../lib/auth/request-security')>();
  return {
    ...actual,
    verifySameOrigin: (req: Request) => mockVerifySameOrigin(req),
    enforceAccountRateLimit: (...args: unknown[]) => mockEnforceAccountRateLimit(...args),
  };
});

import { resetFavouritesForTests } from '../../../lib/favourites';
import { DELETE as deleteFavourite, POST as postFavourite } from './[listingId]/route';
import { GET as getFavourites } from './route';

describe('API /api/favourites', () => {
  beforeEach(() => {
    resetFavouritesForTests();
    vi.clearAllMocks();
    mockVerifySameOrigin.mockReturnValue(true);
    mockEnforceAccountRateLimit.mockResolvedValue(null);
  });

  it('returns 401 for logged-out users on GET, POST, and DELETE', async () => {
    mockGetSessionContext.mockResolvedValue(null);

    const getRes = await getFavourites();
    expect(getRes.status).toBe(401);

    const postRes = await postFavourite(
      new Request('http://localhost:3000/api/favourites/lst-1001', { method: 'POST' }),
      { params: Promise.resolve({ listingId: 'lst-1001' }) },
    );
    expect(postRes.status).toBe(401);

    const delRes = await deleteFavourite(
      new Request('http://localhost:3000/api/favourites/lst-1001', { method: 'DELETE' }),
      { params: Promise.resolve({ listingId: 'lst-1001' }) },
    );
    expect(delRes.status).toBe(401);
  });

  it('adds, handles duplicate adds, lists, and removes favourites for session user', async () => {
    mockGetSessionContext.mockResolvedValue({ userId: 'usr-fav-1', displayName: 'Azmi' });

    const add1 = await postFavourite(
      new Request('http://localhost:3000/api/favourites/lst-1001', { method: 'POST' }),
      { params: Promise.resolve({ listingId: 'lst-1001' }) },
    );
    expect(add1.status).toBe(200);
    const json1 = (await add1.json()) as { ok: boolean; count: number; isFavourited: boolean };
    expect(json1).toMatchObject({ ok: true, count: 1, isFavourited: true });

    const add2 = await postFavourite(
      new Request('http://localhost:3000/api/favourites/lst-1001', { method: 'POST' }),
      { params: Promise.resolve({ listingId: 'lst-1001' }) },
    );
    expect(add2.status).toBe(200);
    const json2 = (await add2.json()) as { ok: boolean; count: number };
    expect(json2.count).toBe(1);

    const listRes = await getFavourites();
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as { ok: boolean; ids: string[]; count: number };
    expect(listJson.ids).toEqual(['lst-1001']);
    expect(listJson.count).toBe(1);

    const delRes = await deleteFavourite(
      new Request('http://localhost:3000/api/favourites/lst-1001', { method: 'DELETE' }),
      { params: Promise.resolve({ listingId: 'lst-1001' }) },
    );
    expect(delRes.status).toBe(200);
    const delJson = (await delRes.json()) as { ok: boolean; count: number; isFavourited: boolean };
    expect(delJson).toMatchObject({ ok: true, count: 0, isFavourited: false });
  });

  it('returns 404 when adding a listing that does not exist', async () => {
    mockGetSessionContext.mockResolvedValue({ userId: 'usr-fav-1', displayName: 'Azmi' });

    const res = await postFavourite(
      new Request('http://localhost:3000/api/favourites/lst-999999', { method: 'POST' }),
      { params: Promise.resolve({ listingId: 'lst-999999' }) },
    );
    expect(res.status).toBe(404);
  });

  it('returns 403 when Origin check fails and 429 when rate limited', async () => {
    mockGetSessionContext.mockResolvedValue({ userId: 'usr-fav-1', displayName: 'Azmi' });
    mockVerifySameOrigin.mockReturnValue(false);

    const csrfRes = await postFavourite(
      new Request('http://localhost:3000/api/favourites/lst-1001', { method: 'POST' }),
      { params: Promise.resolve({ listingId: 'lst-1001' }) },
    );
    expect(csrfRes.status).toBe(403);

    mockVerifySameOrigin.mockReturnValue(true);
    mockEnforceAccountRateLimit.mockResolvedValue(
      new Response(JSON.stringify({ ok: false, code: 'RATE_LIMITED', message: 'Too many requests.' }), {
        status: 429,
        headers: { 'Retry-After': '60' },
      }),
    );

    const rlRes = await deleteFavourite(
      new Request('http://localhost:3000/api/favourites/lst-1001', { method: 'DELETE' }),
      { params: Promise.resolve({ listingId: 'lst-1001' }) },
    );
    expect(rlRes.status).toBe(429);
  });
});
