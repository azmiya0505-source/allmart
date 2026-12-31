'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { AlertCircle, LayoutList, LogOut, Package, User } from 'lucide-react';
import { cn } from '../../lib/cn';

/**
 * Reusable Account sidebar (desktop left column) and horizontal tab strip (mobile/tablet).
 * Reused across `/account/profile`, `/account/listings`, and `/account/orders` via `app/account/layout.tsx`.
 */
export function AccountSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const tHeader = useTranslations('header');
  const tCommon = useTranslations('account.common');

  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const navItems = [
    { href: '/account/profile', label: tHeader('profile'), icon: User },
    { href: '/account/listings', label: tHeader('myListings'), icon: LayoutList },
    { href: '/account/orders', label: tHeader('myOrders'), icon: Package },
  ] as const;

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    setLogoutError(null);
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' });
      if (!response.ok) {
        setLogoutError(tHeader('logoutError'));
        return;
      }
      router.push('/');
      router.refresh();
    } catch {
      setLogoutError(tHeader('logoutError'));
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <aside className="w-full shrink-0 desktop:w-64">
      {/* Mobile & Tablet horizontal tab strip */}
      <nav
        aria-label={tCommon('sidebarLabel')}
        className="no-scrollbar -mx-1 flex items-center gap-2 overflow-x-auto pb-2 desktop:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md border px-3.5 text-body-sm font-medium transition-colors duration-150',
                isActive
                  ? 'border-primary bg-primary-subtle font-bold text-primary'
                  : 'border-border bg-surface text-ink hover:bg-subtle',
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Desktop vertical sidebar */}
      <nav
        aria-label={tCommon('sidebarLabel')}
        className="hidden rounded-md border border-border bg-surface p-2 desktop:block"
      >
        <ul className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'flex min-h-11 items-center gap-2.5 rounded-md px-3 text-body-sm transition-colors duration-150',
                    isActive
                      ? 'bg-primary-subtle font-bold text-primary'
                      : 'font-medium text-ink hover:bg-subtle',
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="my-2 h-px bg-border" />

        <button
          type="button"
          disabled={isLoggingOut}
          onClick={() => void handleLogout()}
          className="flex min-h-11 w-full items-center gap-2.5 rounded-md px-3 text-left text-body-sm font-medium text-error transition-colors duration-150 hover:bg-error-subtle disabled:cursor-not-allowed disabled:opacity-60"
        >
          <LogOut className="size-4 shrink-0" aria-hidden="true" />
          <span>{isLoggingOut ? tHeader('loggingOut') : tHeader('logout')}</span>
        </button>

        {logoutError && (
          <p
            role="alert"
            className="mt-2 flex items-start gap-1.5 rounded-md bg-error-subtle px-2.5 py-2 text-caption text-error"
          >
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>{logoutError}</span>
          </p>
        )}
      </nav>
    </aside>
  );
}
