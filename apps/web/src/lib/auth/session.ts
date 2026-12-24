import { cookies } from 'next/headers';
import type { NextResponse } from 'next/server';
import { logServerError } from '../logger';
import { getRedis } from '../redis';
import { maskIndianPhone } from './guards';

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

interface StoredSession {
  readonly userId: string;
  readonly displayName: string;
  readonly email?: string;
  readonly phone?: string;
  readonly avatarUrl?: string | null;
  readonly role: string;
  readonly accountStatus: string;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return 'U';
  }
  if (parts.length === 1) {
    return (parts[0] ?? 'U').slice(0, 2).toUpperCase();
  }
  const first = parts[0]?.[0] ?? '';
  const last = parts[parts.length - 1]?.[0] ?? '';
  return `${first}${last}`.toUpperCase() || 'U';
}

export function maskEmail(rawEmail: string): string | null {
  const trimmed = rawEmail.trim();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0 || atIndex === trimmed.length - 1) {
    return null;
  }
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}•••@${domain}`;
}

export function formatContactDisplay(phone?: string, email?: string): string | null {
  if (phone && phone.trim() !== '') {
    return maskIndianPhone(phone);
  }
  if (email && email.trim() !== '') {
    return maskEmail(email);
  }
  return null;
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
  const payload: StoredSession = {
    userId: user.id,
    displayName: user.displayName,
    ...(user.phone ? { phone: user.phone } : {}),
    ...(user.email ? { email: user.email } : {}),
    ...(user.avatarUrl ? { avatarUrl: user.avatarUrl } : {}),
    role: user.role,
    accountStatus: user.accountStatus,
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
 * Reads the current authenticated user from the `allmart_session` cookie and Redis session store.
 * Returns only safe, masked fields for client rendering — never password hashes, tokens, or raw contacts.
 */
export async function getCurrentUser(): Promise<HeaderUser | null> {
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
      parsed.accountStatus === 'deactivated'
    ) {
      return null;
    }

    return toHeaderUser({
      id: parsed.userId,
      displayName: parsed.displayName,
      ...(typeof parsed.phone === 'string' ? { phone: parsed.phone } : {}),
      ...(typeof parsed.email === 'string' ? { email: parsed.email } : {}),
      avatarUrl: typeof parsed.avatarUrl === 'string' ? parsed.avatarUrl : null,
    });
  } catch (error) {
    logServerError('getCurrentUser', error);
    return null;
  }
}
