'use client';

import type { KeyboardEvent } from 'react';
import { useTranslations } from 'next-intl';
import { cn } from '../../lib/cn';

type LoginMethod = 'password' | 'otp';

interface LoginTabsProps {
  activeMethod: LoginMethod;
  onMethodChange: (method: LoginMethod) => void;
  className?: string;
}

/**
 * ARIA tabs pattern for switching between login methods.
 * Supports arrow-key navigation between tabs.
 */
export function LoginTabs({
  activeMethod,
  onMethodChange,
  className,
}: LoginTabsProps) {
  const tLogin = useTranslations('auth.login');

  const methods: Array<{ key: LoginMethod; label: string }> = [
    { key: 'password', label: tLogin('mobileLabel') },
    { key: 'otp', label: 'Login with OTP' },
  ];

  const handleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const next = event.key === 'ArrowRight' ? index + 1 : index - 1;
      const clamped = (next + methods.length) % methods.length;
      const selectedMethod = methods.find((_, i) => i === clamped);
      if (selectedMethod) {
        onMethodChange(selectedMethod.key);
      }
    }
  };

  return (
    <div
      role="tablist"
      aria-label={tLogin('heading')}
      className={cn('flex w-full gap-1', className)}
    >
      {methods.map((method, index) => {
        const isActive = activeMethod === method.key;
        return (
          <button
            key={method.key}
            role="tab"
            aria-selected={isActive}
            aria-controls={`login-tabpanel-${method.key}`}
            id={`login-tab-${method.key}`}
            tabIndex={isActive ? 0 : -1}
            onClick={() => {
              onMethodChange(method.key);
            }}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              'flex-1 min-h-11 shrink-0 items-center justify-center rounded-md text-body-sm font-medium transition-colors duration-150',
              isActive
                ? 'bg-primary text-on-primary'
                : 'border border-border bg-surface text-ink hover:bg-subtle',
            )}
          >
            {method.label}
          </button>
        );
      })}
    </div>
  );
}