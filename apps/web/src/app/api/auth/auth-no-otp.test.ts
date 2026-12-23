import { beforeEach, describe, expect, it, vi } from 'vitest';
import argon2 from 'argon2';
import { requireVerifiedMobile } from '../../../lib/auth/guards';

const store = new Map<string, string>();
const mockRateLimitAllowed = vi.hoisted(() => ({ value: true, retryAfter: 60 }));
const mockUsers = vi.hoisted(() => ({
  byPhone: null as Record<string, unknown> | null,
  byEmail: null as Record<string, unknown> | null,
  inserted: [] as Record<string, unknown>[],
  throwDuplicate: false,
  throwDbConn: false,
}));

vi.mock('../../../lib/redis', () => ({
  getRedis: () => ({
    get: async (key: string) => store.get(key) ?? null,
    set: async (key: string, value: string) => {
      store.set(key, String(value));
      return 'OK';
    },
    del: async (...keys: string[]) => {
      for (const k of keys) store.delete(k);
      return keys.length;
    },
    ttl: async () => 900,
    eval: async () => (mockRateLimitAllowed.value ? [1, 0] : [0, mockRateLimitAllowed.retryAfter]),
  }),
}));

vi.mock('../../../lib/db', () => ({
  getDb: async () => {
    if (mockUsers.throwDbConn) {
      const err = new Error('connect ETIMEDOUT');
      err.name = 'MongoServerSelectionError';
      throw err;
    }
    return {};
  },
  isDatabaseConnectionError: (err: unknown) =>
    err instanceof Error && err.name === 'MongoServerSelectionError',
  ensureUserIndexes: async () => {},
  findUserByPhone: async () => mockUsers.byPhone,
  findUserByEmail: async () => mockUsers.byEmail,
  isDuplicateKeyError: (err: unknown) =>
    Boolean(err && typeof err === 'object' && 'code' in err && (err as { code: number }).code === 11000),
  toSafeUser: (user: Record<string, unknown>) => ({
    id: String(user._id ?? 'usr-new'),
    displayName: user.displayName,
    phone: user.phone,
    email: user.email,
    mobileVerified: user.mobileVerified ?? false,
    role: user.role,
    accountStatus: user.accountStatus,
  }),
  createUser: async (_db: unknown, input: Record<string, unknown>) => {
    if (mockUsers.throwDuplicate) {
      throw Object.assign(new Error('duplicate'), { code: 11000 });
    }
    const doc = {
      _id: 'usr-123',
      ...input,
      mobileVerified: false,
      role: 'user',
      accountStatus: 'active',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    mockUsers.inserted.push(doc);
    return doc;
  },
}));

import { POST as registerPost } from './register/route';
import { POST as loginPost } from './login/password/route';

function jsonRequest(url: string, body: unknown, ip = '127.0.0.1'): Request {
  return new Request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify(body),
  });
}

describe('OTP-free Auth API', () => {
  beforeEach(() => {
    store.clear();
    mockRateLimitAllowed.value = true;
    mockRateLimitAllowed.retryAfter = 60;
    mockUsers.byPhone = null;
    mockUsers.byEmail = null;
    mockUsers.inserted = [];
    mockUsers.throwDuplicate = false;
    mockUsers.throwDbConn = false;
  });

  it('creates a user with email and without email (blank string omitted) and sets session cookie', async () => {
    const withEmail = await registerPost(
      jsonRequest('http://localhost/api/auth/register', {
        fullName: 'Aarav Sharma',
        mobile: '9876543210',
        email: 'aarav@example.com',
        password: 'StrongPassword123',
        termsAccepted: true,
      }),
    );

    expect(withEmail.status).toBe(201);
    const dataWith = (await withEmail.json()) as { ok: boolean; user: { mobileVerified: boolean } };
    expect(dataWith.ok).toBe(true);
    expect(dataWith.user.mobileVerified).toBe(false);
    expect(withEmail.headers.get('set-cookie')).toContain('allmart_session=');

    const withoutEmail = await registerPost(
      jsonRequest('http://localhost/api/auth/register', {
        fullName: 'Azmi',
        mobile: '6364847827',
        email: '',
        password: 'StrongPassword123',
        termsAccepted: true,
      }),
    );

    expect(withoutEmail.status).toBe(201);
    expect(mockUsers.inserted).toHaveLength(2);
    expect(mockUsers.inserted[1]?.email).toBeUndefined();
  });

  it('rejects invalid mobile number and weak password with field errors', async () => {
    const badMobile = await registerPost(
      jsonRequest('http://localhost/api/auth/register', {
        fullName: 'Azmi',
        mobile: '12345',
        email: '',
        password: 'StrongPassword123',
        termsAccepted: true,
      }),
    );
    expect(badMobile.status).toBe(400);
    const badMobileJson = (await badMobile.json()) as { error: { fields: Record<string, string> } };
    expect(badMobileJson.error.fields.mobile).toBe('mobileInvalid');

    const weakPass = await registerPost(
      jsonRequest('http://localhost/api/auth/register', {
        fullName: 'Azmi',
        mobile: '6364847827',
        email: '',
        password: 'short',
        termsAccepted: true,
      }),
    );
    expect(weakPass.status).toBe(400);
    const weakPassJson = (await weakPass.json()) as { error: { fields: Record<string, string> } };
    expect(weakPassJson.error.fields.password).toBe('passwordTooShort');
  });

  it('returns 503 SERVICE_UNAVAILABLE when database connection fails', async () => {
    mockUsers.throwDbConn = true;
    const res = await registerPost(
      jsonRequest('http://localhost/api/auth/register', {
        fullName: 'Azmi',
        mobile: '6364847827',
        email: '',
        password: 'StrongPassword123',
        termsAccepted: true,
      }),
    );
    expect(res.status).toBe(503);
    const data = (await res.json()) as { error: { code: string; message: string } };
    expect(data.error.code).toBe('SERVICE_UNAVAILABLE');
  });

  it('rejects duplicate mobile or email with 409', async () => {
    mockUsers.byPhone = { _id: 'existing' };
    const dupPhoneRes = await registerPost(
      jsonRequest('http://localhost/api/auth/register', {
        fullName: 'Aarav Sharma',
        mobile: '9876543210',
        email: '',
        password: 'StrongPassword123',
        termsAccepted: true,
      }),
    );
    expect(dupPhoneRes.status).toBe(409);

    mockUsers.byPhone = null;
    mockUsers.byEmail = { _id: 'existing-email' };
    const dupEmailRes = await registerPost(
      jsonRequest('http://localhost/api/auth/register', {
        fullName: 'Aarav Sharma',
        mobile: '9876543210',
        email: 'taken@example.com',
        password: 'StrongPassword123',
        termsAccepted: true,
      }),
    );
    expect(dupEmailRes.status).toBe(409);
  });

  it('returns 429 with Retry-After when sign up is rate limited', async () => {
    mockRateLimitAllowed.value = false;
    mockRateLimitAllowed.retryAfter = 120;

    const res = await registerPost(
      jsonRequest('http://localhost/api/auth/register', {
        fullName: 'Aarav Sharma',
        mobile: '9876543210',
        email: '',
        password: 'StrongPassword123',
        termsAccepted: true,
      }),
    );

    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('120');
  });

  it('locks out login after 5 failed password attempts', async () => {
    const hash = await argon2.hash('CorrectPass123', { type: argon2.argon2id });
    mockUsers.byPhone = {
      _id: 'usr-1',
      displayName: 'Aarav',
      phone: '+919876543210',
      passwordHash: hash,
      mobileVerified: false,
      role: 'user',
      accountStatus: 'active',
    };

    for (let i = 0; i < 4; i += 1) {
      const res = await loginPost(
        jsonRequest('http://localhost/api/auth/login/password', {
          mobile: '9876543210',
          password: 'WrongPassword',
        }),
      );
      expect(res.status).toBe(401);
    }

    const fifthRes = await loginPost(
      jsonRequest('http://localhost/api/auth/login/password', {
        mobile: '9876543210',
        password: 'WrongPassword',
      }),
    );
    expect(fifthRes.status).toBe(429);
  });

  it('allows Google/unverified logged-in users to skip /complete-profile and access /sell', () => {
    const result = requireVerifiedMobile({
      isLoggedIn: true,
      isMobileVerified: false,
      callbackUrl: '/sell',
    });
    expect(result).toEqual({ allowed: true });
  });
});
