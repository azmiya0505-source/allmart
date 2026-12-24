'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { HeaderUser } from '../../lib/auth/session';
import {
  DEFAULT_LOCATION,
  DEV_PREVIEW_FAVOURITES_COUNT,
  DEV_PREVIEW_NOTIFICATIONS,
  DEV_PREVIEW_UNREAD_MESSAGES_COUNT,
  DEV_PREVIEW_USER,
  type IndiaLocationOption,
  type MockNotification,
} from '../../lib/mock-header-data';

// TODO: remove the preview context when the app is fully wired
const AUTH_PREVIEW_MODE_KEY = 'allmart_preview_mode';
const AUTH_PREVIEW_LOGGED_IN_KEY = 'allmart_preview_logged_in';
const AUTH_PREVIEW_CHANGE_EVENT = 'allmart-auth-preview-change';

const IS_DEV_ENV = process.env.NODE_ENV !== 'production';

function readStoredFlag(key: string, fallback: boolean): boolean {
  if (!IS_DEV_ENV) {
    return false;
  }
  try {
    const stored = window.sessionStorage.getItem(key);
    if (stored === 'true') return true;
    if (stored === 'false') return false;
  } catch {
    // Ignore storage failures (e.g. private browsing / restricted storage).
  }
  return fallback;
}

function writeStoredPreviewState(mode: boolean, loggedIn?: boolean): void {
  if (!IS_DEV_ENV) return;
  try {
    window.sessionStorage.setItem(AUTH_PREVIEW_MODE_KEY, String(mode));
    if (loggedIn !== undefined) {
      window.sessionStorage.setItem(AUTH_PREVIEW_LOGGED_IN_KEY, String(loggedIn));
    }
    window.dispatchEvent(new Event(AUTH_PREVIEW_CHANGE_EVENT));
  } catch {
    // Ignore storage failures.
  }
}

function subscribeAuthPreview(onStoreChange: () => void): () => void {
  window.addEventListener(AUTH_PREVIEW_CHANGE_EVENT, onStoreChange);
  window.addEventListener('storage', onStoreChange);
  return () => {
    window.removeEventListener(AUTH_PREVIEW_CHANGE_EVENT, onStoreChange);
    window.removeEventListener('storage', onStoreChange);
  };
}

export interface AuthPreviewState {
  isPreviewMode: boolean;
  isLoggedIn: boolean;
  user: HeaderUser | null;
  location: IndiaLocationOption;
  notifications: readonly MockNotification[];
  unreadNotificationsCount: number;
  unreadMessagesCount: number;
  favouritesCount: number;
  setLoggedIn: (next: boolean) => void;
  disablePreviewMode: () => void;
  loginMock: () => void;
  logoutMock: () => void;
  setLocation: (next: IndiaLocationOption) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  resetMockCounters: () => void;
}

const AuthPreviewContext = createContext<AuthPreviewState | null>(null);

export interface AuthPreviewProviderProps {
  children: ReactNode;
  /** Safe user summary from the real server-side session (`getCurrentUser()`). */
  initialUser?: HeaderUser | null;
}

/**
 * Provides the real server-resolved user to Header/page components by default,
 * with a dev-only preview override when explicitly enabled at `/dev/header-preview`.
 * TODO: remove the preview context when the app is fully wired.
 */
export function AuthPreviewProvider({
  children,
  initialUser = null,
}: AuthPreviewProviderProps) {
  const isPreviewMode = useSyncExternalStore(
    subscribeAuthPreview,
    () => readStoredFlag(AUTH_PREVIEW_MODE_KEY, false),
    () => false,
  );

  const previewLoggedIn = useSyncExternalStore(
    subscribeAuthPreview,
    () => readStoredFlag(AUTH_PREVIEW_LOGGED_IN_KEY, false),
    () => false,
  );

  const [location, setLocation] = useState<IndiaLocationOption>(DEFAULT_LOCATION);
  const [previewNotifications, setPreviewNotifications] = useState<readonly MockNotification[]>(
    DEV_PREVIEW_NOTIFICATIONS,
  );
  const [previewMessagesCount, setPreviewMessagesCount] = useState<number>(
    DEV_PREVIEW_UNREAD_MESSAGES_COUNT,
  );
  const [previewFavouritesCount, setPreviewFavouritesCount] = useState<number>(
    DEV_PREVIEW_FAVOURITES_COUNT,
  );

  const isPreviewActive = IS_DEV_ENV && isPreviewMode;

  const setLoggedIn = useCallback((next: boolean) => {
    writeStoredPreviewState(true, next);
  }, []);

  const disablePreviewMode = useCallback(() => {
    writeStoredPreviewState(false, false);
  }, []);

  const loginMock = useCallback(() => {
    writeStoredPreviewState(true, true);
  }, []);

  const logoutMock = useCallback(() => {
    writeStoredPreviewState(isPreviewActive, false);
  }, [isPreviewActive]);

  const markNotificationRead = useCallback((id: string) => {
    if (!isPreviewActive) return;
    setPreviewNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isRead: true } : item)),
    );
  }, [isPreviewActive]);

  const markAllNotificationsRead = useCallback(() => {
    if (!isPreviewActive) return;
    setPreviewNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
  }, [isPreviewActive]);

  const resetMockCounters = useCallback(() => {
    setPreviewNotifications(DEV_PREVIEW_NOTIFICATIONS);
    setPreviewMessagesCount(DEV_PREVIEW_UNREAD_MESSAGES_COUNT);
    setPreviewFavouritesCount(DEV_PREVIEW_FAVOURITES_COUNT);
  }, []);

  const isLoggedIn = isPreviewActive ? previewLoggedIn : initialUser !== null;
  const user: HeaderUser | null = isPreviewActive
    ? previewLoggedIn
      ? DEV_PREVIEW_USER
      : null
    : initialUser;

  const notifications: readonly MockNotification[] = useMemo(
    () => (isPreviewActive && isLoggedIn ? previewNotifications : []),
    [isPreviewActive, isLoggedIn, previewNotifications],
  );

  const unreadNotificationsCount = useMemo(
    () => (isPreviewActive && isLoggedIn ? notifications.filter((item) => !item.isRead).length : 0),
    [isPreviewActive, isLoggedIn, notifications],
  );

  const value = useMemo<AuthPreviewState>(
    () => ({
      isPreviewMode: isPreviewActive,
      isLoggedIn,
      user,
      location,
      notifications,
      unreadNotificationsCount,
      unreadMessagesCount: isPreviewActive && isLoggedIn ? previewMessagesCount : 0,
      favouritesCount: isPreviewActive && isLoggedIn ? previewFavouritesCount : 0,
      setLoggedIn,
      disablePreviewMode,
      loginMock,
      logoutMock,
      setLocation,
      markNotificationRead,
      markAllNotificationsRead,
      resetMockCounters,
    }),
    [
      isPreviewActive,
      isLoggedIn,
      user,
      location,
      notifications,
      unreadNotificationsCount,
      previewMessagesCount,
      previewFavouritesCount,
      setLoggedIn,
      disablePreviewMode,
      loginMock,
      logoutMock,
      markNotificationRead,
      markAllNotificationsRead,
      resetMockCounters,
    ],
  );

  return <AuthPreviewContext.Provider value={value}>{children}</AuthPreviewContext.Provider>;
}

export function useAuthPreview(): AuthPreviewState {
  const ctx = useContext(AuthPreviewContext);
  if (ctx === null) {
    throw new Error('useAuthPreview must be used within AuthPreviewProvider');
  }
  return ctx;
}

export function useOptionalAuthPreview(): AuthPreviewState | null {
  return useContext(AuthPreviewContext);
}
