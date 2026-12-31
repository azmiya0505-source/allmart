import argon2 from 'argon2';
import type { AppLocale } from '../../i18n/config';
import type { SessionContext } from './session';

export type LoginMethod = 'password' | 'google';

export interface AccountPreferences {
  readonly locale: AppLocale;
  readonly showPhoneToBuyers: boolean;
  readonly notifyMessages: boolean;
  readonly notifyOffers: boolean;
  readonly notifyTips: boolean;
}

export interface AccountUserRecord {
  readonly id: string;
  readonly fullName: string;
  readonly mobile: string;
  readonly email: string | null;
  readonly city: string;
  readonly pinCode: string;
  readonly avatarUrl: string | null;
  readonly memberSince: string;
  readonly loginMethods: readonly LoginMethod[];
  readonly hasPassword: boolean;
  readonly googleConnected: boolean;
  readonly googleEmail: string | null;
  readonly passwordHash: string | null;
  readonly status: 'active' | 'deleted';
  readonly deletedAt: string | null;
  readonly preferences: AccountPreferences;
}

export interface SafeAccountProfile {
  readonly id: string;
  readonly fullName: string;
  readonly mobile: string;
  readonly email: string | null;
  readonly city: string;
  readonly pinCode: string;
  readonly avatarUrl: string | null;
  readonly memberSince: string;
  readonly loginMethods: readonly LoginMethod[];
  readonly hasPassword: boolean;
  readonly googleConnected: boolean;
  readonly googleEmailMasked: string | null;
  readonly preferences: AccountPreferences;
}

export type UserStoreMutationResult<T = SafeAccountProfile> =
  | { readonly ok: true; readonly profile: T }
  | {
      readonly ok: false;
      readonly code:
        | 'NOT_FOUND'
        | 'ALREADY_EXISTS'
        | 'INVALID_CREDENTIALS'
        | 'PASSWORD_REQUIRED_FOR_DISCONNECT';
      readonly field?: 'mobile' | 'email' | 'currentPassword';
      readonly message: string;
    };

const globalStore = globalThis as typeof globalThis & {
  __allmartAccountUsers?: Map<string, AccountUserRecord>;
};

function getStore(): Map<string, AccountUserRecord> {
  if (!globalStore.__allmartAccountUsers) {
    globalStore.__allmartAccountUsers = new Map<string, AccountUserRecord>();
  }
  return globalStore.__allmartAccountUsers;
}

function normalizeTenDigitMobile(raw?: string): string {
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

function maskGoogleEmail(email: string | null): string | null {
  if (!email) return null;
  const atIndex = email.indexOf('@');
  if (atIndex <= 0) return null;
  const local = email.slice(0, atIndex);
  const domain = email.slice(atIndex + 1);
  return `${local.slice(0, Math.min(2, local.length))}•••@${domain}`;
}

export function toSafeAccountProfile(record: AccountUserRecord): SafeAccountProfile {
  return {
    id: record.id,
    fullName: record.fullName,
    mobile: record.mobile,
    email: record.email,
    city: record.city,
    pinCode: record.pinCode,
    avatarUrl: record.avatarUrl,
    memberSince: record.memberSince,
    loginMethods: record.loginMethods,
    hasPassword: record.hasPassword,
    googleConnected: record.googleConnected,
    googleEmailMasked: maskGoogleEmail(record.googleEmail),
    preferences: record.preferences,
  };
}

/**
 * Ensures the active session user has a record in `user-store.ts`.
 * TODO: Replace in-memory store with MongoDB `users` collection queries & updates.
 */
export async function getOrHydrateAccountUser(
  session: SessionContext,
): Promise<AccountUserRecord> {
  const store = getStore();
  const existing = store.get(session.userId);
  if (existing) {
    return existing;
  }

  const initialRecord: AccountUserRecord = {
    id: session.userId,
    fullName: session.displayName,
    mobile: normalizeTenDigitMobile(session.phone),
    email: session.email ?? null,
    city: '',
    pinCode: '',
    avatarUrl: session.avatarUrl,
    memberSince: new Date().toISOString(),
    loginMethods: ['password'],
    hasPassword: true,
    googleConnected: false,
    googleEmail: null,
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
  };

  store.set(session.userId, initialRecord);
  return initialRecord;
}

export function seedMockAccountUserForTests(record: AccountUserRecord): void {
  getStore().set(record.id, record);
}

export function clearMockAccountUsersForTests(): void {
  getStore().clear();
}

export async function getAccountProfile(
  session: SessionContext,
): Promise<SafeAccountProfile | null> {
  const record = await getOrHydrateAccountUser(session);
  if (record.status === 'deleted') {
    return null;
  }
  return toSafeAccountProfile(record);
}

/**
 * Updates whitelisted profile fields and checks mobile/email uniqueness across users.
 * TODO: Persist to MongoDB `users` collection with unique index handling.
 */
export async function updateAccountProfile(
  session: SessionContext,
  update: {
    readonly fullName: string;
    readonly mobile: string;
    readonly email: string | null;
    readonly city: string;
    readonly pinCode: string;
  },
): Promise<UserStoreMutationResult> {
  const store = getStore();
  const current = await getOrHydrateAccountUser(session);
  if (current.status === 'deleted') {
    return { ok: false, code: 'NOT_FOUND', message: 'Account not found.' };
  }

  for (const [otherId, other] of store.entries()) {
    if (otherId === current.id || other.status === 'deleted') continue;
    if (update.mobile !== '' && other.mobile === update.mobile) {
      return {
        ok: false,
        code: 'ALREADY_EXISTS',
        field: 'mobile',
        message: 'This mobile number is already registered.',
      };
    }
    if (update.email !== null && other.email?.toLowerCase() === update.email.toLowerCase()) {
      return {
        ok: false,
        code: 'ALREADY_EXISTS',
        field: 'email',
        message: 'This email address is already registered.',
      };
    }
  }

  const nextEmail = current.googleConnected ? current.email : update.email;
  const updated: AccountUserRecord = {
    ...current,
    fullName: update.fullName,
    mobile: update.mobile,
    email: nextEmail,
    city: update.city,
    pinCode: update.pinCode,
  };

  store.set(current.id, updated);
  return { ok: true, profile: toSafeAccountProfile(updated) };
}

/**
 * Updates avatar URL (mock local/data URL).
 * TODO: Persist Cloudinary `photoPublicId` in MongoDB `users` collection.
 */
export async function updateAccountAvatar(
  session: SessionContext,
  avatarUrl: string | null,
): Promise<UserStoreMutationResult> {
  const store = getStore();
  const current = await getOrHydrateAccountUser(session);
  if (current.status === 'deleted') {
    return { ok: false, code: 'NOT_FOUND', message: 'Account not found.' };
  }

  const updated: AccountUserRecord = {
    ...current,
    avatarUrl,
  };
  store.set(current.id, updated);
  return { ok: true, profile: toSafeAccountProfile(updated) };
}

/**
 * Verifies current password (when `hasPassword` is true) and hashes the new password with argon2id.
 * TODO: Persist `passwordHash` in MongoDB `users` collection.
 */
export async function updateAccountPassword(
  session: SessionContext,
  input: { readonly currentPassword: string; readonly newPassword: string },
): Promise<UserStoreMutationResult> {
  const store = getStore();
  const current = await getOrHydrateAccountUser(session);
  if (current.status === 'deleted') {
    return { ok: false, code: 'NOT_FOUND', message: 'Account not found.' };
  }

  if (current.hasPassword && current.passwordHash) {
    const matches = await argon2.verify(current.passwordHash, input.currentPassword);
    if (!matches) {
      return {
        ok: false,
        code: 'INVALID_CREDENTIALS',
        field: 'currentPassword',
        message: 'Current password is incorrect.',
      };
    }
  }

  const nextHash = await argon2.hash(input.newPassword, { type: argon2.argon2id });
  const nextMethods: LoginMethod[] = current.loginMethods.includes('password')
    ? [...current.loginMethods]
    : ['password', ...current.loginMethods];

  const updated: AccountUserRecord = {
    ...current,
    passwordHash: nextHash,
    hasPassword: true,
    loginMethods: nextMethods,
  };
  store.set(current.id, updated);
  return { ok: true, profile: toSafeAccountProfile(updated) };
}

/**
 * Disconnects Google only if the user already has a password set.
 */
export async function disconnectGoogleAccount(
  session: SessionContext,
): Promise<UserStoreMutationResult> {
  const store = getStore();
  const current = await getOrHydrateAccountUser(session);
  if (current.status === 'deleted') {
    return { ok: false, code: 'NOT_FOUND', message: 'Account not found.' };
  }
  if (!current.hasPassword) {
    return {
      ok: false,
      code: 'PASSWORD_REQUIRED_FOR_DISCONNECT',
      message: 'Set a password first, so you don’t lose access.',
    };
  }

  const updated: AccountUserRecord = {
    ...current,
    googleConnected: false,
    googleEmail: null,
    loginMethods: current.loginMethods.filter((m) => m !== 'google'),
  };
  store.set(current.id, updated);
  return { ok: true, profile: toSafeAccountProfile(updated) };
}

/**
 * Saves language and notification/privacy preferences.
 * TODO: Persist `notificationPrefs` and `browseLocation` in MongoDB `users` collection.
 */
export async function updateAccountPreferences(
  session: SessionContext,
  preferences: AccountPreferences,
): Promise<UserStoreMutationResult> {
  const store = getStore();
  const current = await getOrHydrateAccountUser(session);
  if (current.status === 'deleted') {
    return { ok: false, code: 'NOT_FOUND', message: 'Account not found.' };
  }

  const updated: AccountUserRecord = {
    ...current,
    preferences,
  };
  store.set(current.id, updated);
  return { ok: true, profile: toSafeAccountProfile(updated) };
}

/**
 * Soft-deletes the user account (`status: "deleted"`, `deletedAt`, clears personal data).
 * TODO: Implement real cascade in MongoDB (deactivate listings, remove favourites, anonymize conversations, clear notifications).
 */
export async function softDeleteAccount(
  session: SessionContext,
  currentPassword: string,
): Promise<UserStoreMutationResult<{ deleted: true }>> {
  const store = getStore();
  const current = await getOrHydrateAccountUser(session);
  if (current.status === 'deleted') {
    return { ok: false, code: 'NOT_FOUND', message: 'Account not found.' };
  }

  if (current.hasPassword && current.passwordHash) {
    const matches = await argon2.verify(current.passwordHash, currentPassword);
    if (!matches) {
      return {
        ok: false,
        code: 'INVALID_CREDENTIALS',
        field: 'currentPassword',
        message: 'Current password is incorrect.',
      };
    }
  }

  const deletedRecord: AccountUserRecord = {
    ...current,
    fullName: 'Deleted User',
    mobile: '',
    email: null,
    city: '',
    pinCode: '',
    avatarUrl: null,
    passwordHash: null,
    hasPassword: false,
    googleConnected: false,
    googleEmail: null,
    status: 'deleted',
    deletedAt: new Date().toISOString(),
  };

  store.set(current.id, deletedRecord);
  return { ok: true, profile: { deleted: true } };
}
