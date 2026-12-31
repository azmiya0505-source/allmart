import { beforeEach, describe, expect, it, vi } from 'vitest';
import argon2 from 'argon2';
import {
  clearMockAccountUsersForTests,
  seedMockAccountUserForTests,
} from '../../../lib/auth/user-store';

const redisStore = new Map<string, string>();
const cookieToken = vi.hoisted(() => ({ value: 'tok-current' }));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === 'allmart_session' && cookieToken.value
        ? { value: cookieToken.value }
        : undefined,
  }),
}));

vi.mock('../../../lib/redis', () => ({
  getRedis: () => ({
    get: async (key: string) => redisStore.get(key) ?? null,
    set: async (key: string, value: string) => {
      redisStore.set(key, String(value));
      return 'OK';
    },
    del: async (...keys: string[]) => {
      for (const k of keys) redisStore.delete(k);
      return keys.length;
    },
    ttl: async () => 900,
    eval: async (_script: string, _numkeys: number, ...args: string[]) => {
      const key = args[0] ?? '';
      const limit = Number(args[1] ?? '20');
      const current = Number(redisStore.get(key) ?? '0');
      if (current >= limit) {
        return [0, 900];
      }
      redisStore.set(key, String(current + 1));
      return [1, 0];
    },
  }),
}));

import { PATCH as profilePatch } from './profile/route';
import { POST as passwordPost } from './password/route';
import { DELETE as accountDelete, PATCH as accountPatch } from './route';
import { getSessionContext } from '../../../lib/auth/session';

function jsonRequest(url: string, method: string, body: unknown): Request {
  return new Request(url, {
    method,
    headers: { 'Content-Type': 'application/json', host: 'localhost:3000', origin: 'http://localhost:3000' },
    body: JSON.stringify(body),
  });
}

describe('account API routes', () => {
  beforeEach(async () => {
    redisStore.clear();
    clearMockAccountUsersForTests();
    cookieToken.value = 'tok-current';

    const passHash = await argon2.hash('OldPassword123', { type: argon2.argon2id });

    seedMockAccountUserForTests({
      id: 'usr-1',
      fullName: 'Azmi Aayat',
      mobile: '6364847827',
      email: 'azmi@example.com',
      city: 'Bengaluru',
      pinCode: '560001',
      avatarUrl: null,
      memberSince: '2025-01-01T00:00:00.000Z',
      loginMethods: ['password'],
      hasPassword: true,
      googleConnected: false,
      googleEmail: null,
      passwordHash: passHash,
      status: 'active',
      deletedAt: null,
      preferences: {
        locale: 'en',
        showPhoneToBuyers: false,
        notifyMessages: true,
        notifyOffers: true,
        notifyTips: false,
      },
    });

    seedMockAccountUserForTests({
      id: 'usr-2',
      fullName: 'Other User',
      mobile: '9876543210',
      email: 'other@example.com',
      city: 'Mumbai',
      pinCode: '400001',
      avatarUrl: null,
      memberSince: '2025-01-01T00:00:00.000Z',
      loginMethods: ['password'],
      hasPassword: true,
      googleConnected: false,
      googleEmail: null,
      passwordHash: passHash,
      status: 'active',
      deletedAt: null,
      preferences: {
        locale: 'en',
        showPhoneToBuyers: false,
        notifyMessages: true,
        notifyOffers: true,
        notifyTips: false,
      },
    });

    const sessionPayload = JSON.stringify({
      userId: 'usr-1',
      displayName: 'Azmi Aayat',
      phone: '+916364847827',
      email: 'azmi@example.com',
      role: 'user',
      accountStatus: 'active',
      tokenVersion: 1,
    });
    redisStore.set('session:tok-current', sessionPayload);
    redisStore.set('session:tok-other-device', sessionPayload);
  });

  it('rejects duplicate mobile and duplicate email with 409 ALREADY_EXISTS', async () => {
    const dupMobile = await profilePatch(
      jsonRequest('http://localhost:3000/api/account/profile', 'PATCH', {
        fullName: 'Azmi Aayat',
        mobile: '9876543210',
        email: 'azmi@example.com',
        city: 'Bengaluru',
        pinCode: '560001',
      }),
    );
    expect(dupMobile.status).toBe(409);

    const dupEmail = await profilePatch(
      jsonRequest('http://localhost:3000/api/account/profile', 'PATCH', {
        fullName: 'Azmi Aayat',
        mobile: '6364847827',
        email: 'other@example.com',
        city: 'Bengaluru',
        pinCode: '560001',
      }),
    );
    expect(dupEmail.status).toBe(409);
  });

  it('locks out after 5 wrong current-password attempts and invalidates other sessions on success', async () => {
    for (let i = 0; i < 5; i += 1) {
      const wrong = await passwordPost(
        jsonRequest('http://localhost:3000/api/account/password', 'POST', {
          currentPassword: 'WrongPassword',
          newPassword: 'NewStrongPassword1',
          confirmPassword: 'NewStrongPassword1',
        }),
      );
      expect(wrong.status).toBe(401);
    }

    const locked = await passwordPost(
      jsonRequest('http://localhost:3000/api/account/password', 'POST', {
        currentPassword: 'WrongPassword',
        newPassword: 'NewStrongPassword1',
        confirmPassword: 'NewStrongPassword1',
      }),
    );
    expect(locked.status).toBe(429);

    // Valid password change keeps current session and invalidates other device session
    const success = await passwordPost(
      jsonRequest('http://localhost:3000/api/account/password', 'POST', {
        currentPassword: 'OldPassword123',
        newPassword: 'NewStrongPassword1',
        confirmPassword: 'NewStrongPassword1',
      }),
    );
    expect(success.status).toBe(200);

    cookieToken.value = 'tok-current';
    expect(await getSessionContext()).not.toBeNull();

    cookieToken.value = 'tok-other-device';
    expect(await getSessionContext()).toBeNull();
  });

  it('blocks disconnecting Google without a password, and allows Google-only user to set a password', async () => {
    seedMockAccountUserForTests({
      id: 'usr-google',
      fullName: 'Google User',
      mobile: '',
      email: 'guser@gmail.com',
      city: '',
      pinCode: '',
      avatarUrl: null,
      memberSince: '2025-02-01T00:00:00.000Z',
      loginMethods: ['google'],
      hasPassword: false,
      googleConnected: true,
      googleEmail: 'guser@gmail.com',
      passwordHash: null,
      status: 'active',
      deletedAt: null,
      preferences: {
        locale: 'en',
        showPhoneToBuyers: false,
        notifyMessages: true,
        notifyOffers: true,
        notifyTips: false,
      },
    });

    cookieToken.value = 'tok-google';
    redisStore.set(
      'session:tok-google',
      JSON.stringify({
        userId: 'usr-google',
        displayName: 'Google User',
        email: 'guser@gmail.com',
        role: 'user',
        accountStatus: 'active',
        tokenVersion: 1,
      }),
    );

    const disconnectBlocked = await accountPatch(
      jsonRequest('http://localhost:3000/api/account', 'PATCH', { action: 'disconnect_google' }),
    );
    expect(disconnectBlocked.status).toBe(400);

    const setPwd = await passwordPost(
      jsonRequest('http://localhost:3000/api/account/password', 'POST', {
        currentPassword: '',
        newPassword: 'MyNewPassword123',
        confirmPassword: 'MyNewPassword123',
      }),
    );
    expect(setPwd.status).toBe(200);

    const disconnectOk = await accountPatch(
      jsonRequest('http://localhost:3000/api/account', 'PATCH', { action: 'disconnect_google' }),
    );
    expect(disconnectOk.status).toBe(200);
  });

  it('soft-deletes account only when DELETE and current password match', async () => {
    const res = await accountDelete(
      jsonRequest('http://localhost:3000/api/account', 'DELETE', {
        confirmWord: 'DELETE',
        currentPassword: 'OldPassword123',
      }),
    );
    expect(res.status).toBe(200);
    expect(await getSessionContext()).toBeNull();
  });
});
