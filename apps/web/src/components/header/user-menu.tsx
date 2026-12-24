'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { AlertCircle, ChevronDown, LayoutList, LogOut, Package, User } from 'lucide-react';
import type { HeaderUser } from '../../lib/auth/session';

export interface UserMenuProps {
  isLoggedIn: boolean;
  user: HeaderUser | null;
  onLogout: () => Promise<void>;
}

/**
 * Account control for desktop and tablet: shows "Login / Sign up" when logged out,
 * and an accessible Radix avatar dropdown menu when logged in.
 */
export function UserMenu({ isLoggedIn, user, onLogout }: UserMenuProps) {
  const pathname = usePathname();
  const tHeader = useTranslations('header');
  const [isOpen, setIsOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  // Close dropdown on route change
  useEffect(() => {
    setIsOpen(false);
    setLogoutError(null);
  }, [pathname]);

  if (!isLoggedIn || user === null) {
    return (
      <Link
        href="/login"
        className="inline-flex min-h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-md border border-border-strong bg-surface px-3 text-body-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle active:bg-subtle desktop:px-3.5"
      >
        {tHeader('loginSignUp')}
      </Link>
    );
  }

  const firstName = user.name.split(/\s+/)[0] || user.name;
  const showAvatarImage = Boolean(user.avatarUrl) && !avatarFailed;

  const handleLogoutClick = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    setLogoutError(null);
    try {
      await onLogout();
      setIsOpen(false);
    } catch {
      setLogoutError(tHeader('logoutError'));
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <DropdownMenu.Root open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label={tHeader('accountTriggerAria', { name: user.name })}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md border border-border bg-surface px-2 py-1 text-body-sm font-medium text-ink transition-colors duration-150 hover:border-border-strong hover:bg-subtle active:bg-subtle"
        >
          {showAvatarImage ? (
            /* eslint-disable-next-line @next/next/no-img-element -- external OAuth avatar */
            <img
              src={user.avatarUrl ?? ''}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="size-8 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span
              aria-hidden="true"
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-caption font-bold text-primary"
            >
              {user.initials}
            </span>
          )}
          <span className="hidden max-w-24 truncate desktop:inline">{firstName}</span>
          <ChevronDown className="size-4 text-muted" aria-hidden="true" />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          collisionPadding={16}
          className="z-dropdown w-60 max-w-[calc(100vw-2rem)] rounded-md border border-border bg-surface p-1.5 shadow-elev-1"
        >
          <div className="border-b border-border px-3 py-2">
            <p className="truncate text-body-sm font-bold text-ink">{user.name}</p>
            {user.contactDisplay && (
              <p className="mt-0.5 truncate text-caption text-muted tabular">
                {user.contactDisplay}
              </p>
            )}
          </div>

          <div className="py-1">
            <DropdownMenu.Item asChild>
              <Link
                href="/account/listings"
                className="flex min-h-11 items-center gap-2.5 rounded-md px-3 text-body-sm text-ink transition-colors duration-150 hover:bg-subtle focus:bg-subtle focus:outline-none"
              >
                <LayoutList className="size-4 text-muted" aria-hidden="true" />
                <span>{tHeader('myListings')}</span>
              </Link>
            </DropdownMenu.Item>

            <DropdownMenu.Item asChild>
              <Link
                href="/account/orders"
                className="flex min-h-11 items-center gap-2.5 rounded-md px-3 text-body-sm text-ink transition-colors duration-150 hover:bg-subtle focus:bg-subtle focus:outline-none"
              >
                <Package className="size-4 text-muted" aria-hidden="true" />
                <span>{tHeader('myOrders')}</span>
              </Link>
            </DropdownMenu.Item>

            <DropdownMenu.Item asChild>
              <Link
                href="/account/profile"
                className="flex min-h-11 items-center gap-2.5 rounded-md px-3 text-body-sm text-ink transition-colors duration-150 hover:bg-subtle focus:bg-subtle focus:outline-none"
              >
                <User className="size-4 text-muted" aria-hidden="true" />
                <span>{tHeader('profile')}</span>
              </Link>
            </DropdownMenu.Item>
          </div>

          <DropdownMenu.Separator className="my-1 h-px bg-border" />

          <DropdownMenu.Item
            disabled={isLoggingOut}
            onSelect={(event) => {
              event.preventDefault();
              void handleLogoutClick();
            }}
            className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-md px-3 text-left text-body-sm font-medium text-error transition-colors duration-150 hover:bg-error-subtle focus:bg-error-subtle focus:outline-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-60"
          >
            <LogOut className="size-4 shrink-0" aria-hidden="true" />
            <span>{isLoggingOut ? tHeader('loggingOut') : tHeader('logout')}</span>
          </DropdownMenu.Item>

          {logoutError && (
            <p
              role="alert"
              className="mt-1 flex items-start gap-1.5 rounded-md bg-error-subtle px-2.5 py-2 text-caption text-error"
            >
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span>{logoutError}</span>
            </p>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
