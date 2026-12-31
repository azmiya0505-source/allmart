import { cookies } from 'next/headers';
import type { NextResponse } from 'next/server';
import { logServerError } from '../logger';
import { getRedis } from '../redis';
import { formatContactDisplay, getInitials, maskEmail } from './mask';

export { formatContactDisplay, getInitials, maskEmail };

export const SESSION_COOKIE_NAME = 'allmart_session';
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

export interface HeaderUser {
  readonly id: string;
  readonly name: string;
  readonly initials: string;
  readonly avatarUrl: string | null;
  /** Masked phone ("+91 63•••••827") or masked email ("az•••@gmail.com"), never raw. */
  readonly contactDisplay: string | null;
}

export interface SessionContext {
  readonly token: string;
  readonly userId: string;
  readonly displayName: string;
  readonly email?: string;
  readonly phone?: string;
  readonly avatarUrl: string | null;
  readonly role: string;
  readonly accountStatus: string;
  readonly tokenVersion: number;
}

interface StoredSession {
  readonly userId: string;
  readonly displayName: string;
  readonly email?: string;
  readonly phone?: string;
  readonly avatarUrl?: string | null;
  readonly role: string;
  readonly accountStatus: string;
  readonly tokenVersion?: number;
}

export function toHeaderUser(input: {
  id: string;
  displayName: string;
  phone?: string;
  email?: string;
  avatarUrl?: string | null;
}): HeaderUser {
  const safeName = input.displayName.trim() || 'AllMart User';
  return {
    id: input.id,
    name: safeName,
    initials: getInitials(safeName),
    avatarUrl: input.avatarUrl ?? null,
    contactDisplay: formatContactDisplay(input.phone, input.email),
  };
}

function sessionKey(token: string): string {
  return `session:${token}`;
}

function userVersionKey(userId: string): string {
  return `user-token-version:${userId}`;
}

export async function getUserTokenVersion(userId: string): Promise<number> {
  const redis = getRedis();
  const raw = await redis.get<unknown>(userVersionKey(userId));
  const parsed = raw !== null && raw !== undefined ? Number(raw) : 1;
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
}

/**
 * Increments the user's tokenVersion so all other sessions become invalid immediately.
 * Updates `keepSessionToken` (if provided) to the new version so the current device stays logged in.
 */
export async function bumpUserTokenVersion(
  userId: string,
  keepSessionToken?: string,
): Promise<number> {
  const redis = getRedis();
  const current = await getUserTokenVersion(userId);
  const nextVersion = current + 1;
  await redis.set(userVersionKey(userId), String(nextVersion), { ex: SESSION_TTL_SECONDS });

  if (keepSessionToken) {
    const raw = await redis.get<unknown>(sessionKey(keepSessionToken));
    if (raw) {
      const parsed = (typeof raw === 'string' ? JSON.parse(raw) : raw) as StoredSession;
      await redis.set(
        sessionKey(keepSessionToken),
        JSON.stringify({ ...parsed, tokenVersion: nextVersion }),
        { ex: SESSION_TTL_SECONDS },
      );
    }
  }

  return nextVersion;
}

export async function updateActiveSessionFields(
  token: string,
  patch: Partial<Pick<StoredSession, 'displayName' | 'email' | 'phone' | 'avatarUrl' | 'accountStatus'>>,
): Promise<void> {
  if (!token) return;
  const redis = getRedis();
  const raw = await redis.get<unknown>(sessionKey(token));
  if (!raw) return;
  const parsed = (typeof raw === 'string' ? JSON.parse(raw) : raw) as StoredSession;
  const updated: StoredSession = {
    ...parsed,
    ...patch,
  };
  await redis.set(sessionKey(token), JSON.stringify(updated), { ex: SESSION_TTL_SECONDS });
}

export async function createSession(user: {
  id: string;
  displayName: string;
  phone?: string;
  email?: string;
  avatarUrl?: string | null;
  role: string;
  accountStatus: string;
}): Promise<string> {
  const token = crypto.randomUUID();
  const tokenVersion = await getUserTokenVersion(user.id);
  const payload: StoredSession = {
    userId: user.id,
    displayName: user.displayName,
    ...(user.phone ? { phone: user.phone } : {}),
    ...(user.email ? { email: user.email } : {}),
    ...(user.avatarUrl ? { avatarUrl: user.avatarUrl } : {}),
    role: user.role,
    accountStatus: user.accountStatus,
    tokenVersion,
  };

  const redis = getRedis();
  await redis.set(sessionKey(token), JSON.stringify(payload), { ex: SESSION_TTL_SECONDS });
  return token;
}

export async function revokeSession(token: string): Promise<void> {
  if (!token) return;
  const redis = getRedis();
  await redis.del(sessionKey(token));
}

export function setSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

/**
 * Returns the full server-side session context (including token and userId) for API route handlers.
 */
export async function getSessionContext(): Promise<SessionContext | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) {
      return null;
    }

    const redis = getRedis();
    const raw = await redis.get<unknown>(sessionKey(token));
    if (!raw) {
      return null;
    }

    const parsed = (typeof raw === 'string' ? JSON.parse(raw) : raw) as Partial<StoredSession>;
    if (!parsed || typeof parsed.userId !== 'string' || typeof parsed.displayName !== 'string') {
      return null;
    }

    if (
      parsed.accountStatus === 'suspended' ||
      parsed.accountStatus === 'banned' ||
      parsed.accountStatus === 'deactivated' ||
      parsed.accountStatus === 'deleted'
    ) {
      return null;
    }

    const currentVersion = await getUserTokenVersion(parsed.userId);
    const sessionVersion = parsed.tokenVersion ?? 1;
    if (sessionVersion < currentVersion) {
      return null;
    }

    return {
      token,
      userId: parsed.userId,
      displayName: parsed.displayName,
      ...(typeof parsed.email === 'string' ? { email: parsed.email } : {}),
      ...(typeof parsed.phone === 'string' ? { phone: parsed.phone } : {}),
      avatarUrl: typeof parsed.avatarUrl === 'string' ? parsed.avatarUrl : null,
      role: typeof parsed.role === 'string' ? parsed.role : 'user',
      accountStatus: typeof parsed.accountStatus === 'string' ? parsed.accountStatus : 'active',
      tokenVersion: sessionVersion,
    };
  } catch (error) {
    logServerError('getSessionContext', error);
    return null;
  }
}

/**
 * Reads the current authenticated user from the `allmart_session` cookie and Redis session store.
 * Returns only safe, masked fields for client rendering — never password hashes, tokens, or raw contacts.
 */
export async function getCurrentUser(): Promise<HeaderUser | null> {
  const session = await getSessionContext();
  if (!session) {
    return null;
  }

  return toHeaderUser({
    id: session.userId,
    displayName: session.displayName,
    ...(session.phone ? { phone: session.phone } : {}),
    ...(session.email ? { email: session.email } : {}),
    avatarUrl: session.avatarUrl,
  });
}
