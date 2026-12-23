'use client';

import { useId, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '../../lib/cn';
import { getSafeRelativePath } from '../../lib/safe-redirect';
import {
  INDIAN_MOBILE_LENGTH,
  normalizeIndianMobile,
  validateMobile,
} from '../../lib/validators/auth';
import { Button } from '../ui/button';
import { AuthCard } from './auth-card';

/**
 * Optional mobile number step for Google sign-in users (no OTP verification).
 * Users can skip at any time without being blocked.
 */
export function CompleteProfileForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tProfile = useTranslations('auth.completeProfile');
  const tCommon = useTranslations('auth.common');
  const tRegister = useTranslations('auth.register');

  const mobileId = useId();
  const [mobile, setMobile] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const destination = getSafeRelativePath(
    searchParams.get('callbackUrl') ?? searchParams.get('next'),
    '/',
  );

  const handleSkip = () => {
    router.replace(destination);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmed = normalizeIndianMobile(mobile);
    if (trimmed !== '') {
      const mobileError = validateMobile(trimmed);
      if (mobileError === 'mobileRequired' || mobileError === 'mobileInvalid') {
        setError(tRegister(`errors.${mobileError}`));
        return;
      }
    }

    setError(null);
    setIsSubmitting(true);
    router.replace(destination);
  };

  return (
    <AuthCard title={tProfile('heading')} subtitle={tProfile('subtitle')}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={mobileId} className="text-body-sm font-medium text-ink">
            {tProfile('mobileLabel')}{' '}
            <span className="font-regular text-muted">{tCommon('optionalLabel')}</span>
          </label>
          <div
            className={cn(
              'flex min-h-11 w-full items-stretch overflow-hidden rounded-md bg-surface',
              error !== null
                ? 'border-2 border-error'
                : 'border border-border-strong hover:border-ink focus-within:border-ink',
            )}
          >
            <span
              aria-label={tCommon('countryCodeAria')}
              className="inline-flex shrink-0 items-center border-r border-border bg-subtle px-3 text-body font-medium text-ink tabular"
            >
              {tCommon('countryCodeIndia')}
            </span>
            <input
              id={mobileId}
              name="mobile"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              maxLength={INDIAN_MOBILE_LENGTH}
              value={mobile}
              onChange={(event) => {
                setMobile(normalizeIndianMobile(event.target.value));
                if (error !== null) setError(null);
              }}
              placeholder={tRegister('mobilePlaceholder')}
              aria-invalid={error !== null || undefined}
              aria-describedby={error !== null ? `${mobileId}-error` : undefined}
              className="min-h-11 w-full min-w-0 bg-transparent px-3 text-body text-ink tabular placeholder:text-muted focus-visible:outline-none"
            />
          </div>
          {error !== null && (
            <p id={`${mobileId}-error`} role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </p>
          )}
        </div>

        <Button type="submit" variant="primary" size="md" fullWidth loading={isSubmitting}>
          {tProfile('saveButton')}
        </Button>

        <Button type="button" variant="tertiary" size="md" fullWidth onClick={handleSkip}>
          {tProfile('skipButton')}
        </Button>
      </form>
    </AuthCard>
  );
}
