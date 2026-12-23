'use client';

import { useId, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { AlertCircle } from 'lucide-react';
import { cn } from '../../lib/cn';
import { getSafeRelativePath } from '../../lib/safe-redirect';
import {
  INDIAN_MOBILE_LENGTH,
  normalizeIndianMobile,
  validateMobile,
} from '../../lib/validators/auth';
import { useOptionalAuthPreview } from '../header/auth-preview-context';
import { Button } from '../ui/button';
import { AuthCard } from './auth-card';
import { GoogleAuthButton } from './google-auth-button';
import { PasswordField } from './password-field';

type LoginFieldError = Partial<Record<'mobile' | 'password', string>>;

const INITIAL_VALUES = { mobile: '', password: '' };

function setFieldError(
  prev: LoginFieldError,
  field: 'mobile' | 'password',
  error: string | null,
): LoginFieldError {
  const entries = Object.entries(prev).filter(([key]) => key !== field);
  if (error !== null) {
    entries.push([field, error]);
  }
  return Object.fromEntries(entries) as LoginFieldError;
}

/**
 * Login screen with Google sign-in and Mobile number + Password form (no OTP tab).
 */
export function LoginForm() {
  const searchParams = useSearchParams();
  const tLogin = useTranslations('auth.login');
  const tCommon = useTranslations('auth.common');
  const authPreview = useOptionalAuthPreview();

  const baseId = useId();
  const mobileId = `${baseId}-mobile`;
  const bannerErrorId = `${baseId}-banner-error`;

  const mobileRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const [values, setValues] = useState<{ mobile: string; password: string }>(INITIAL_VALUES);
  const [errors, setErrors] = useState<LoginFieldError>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validateMobileField = (mobile: string): string | null => {
    const error = validateMobile(mobile);
    if (error === null) return null;
    const errorMap: Record<string, string> = {
      mobileRequired: tLogin('errors.mobileRequired'),
      mobileInvalid: tLogin('errors.mobileInvalid'),
    };
    return errorMap[error] ?? tLogin('errors.serverError');
  };

  const updateField = <K extends keyof typeof values>(
    field: K,
    nextValue: (typeof values)[K],
  ) => {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (errors[field] !== undefined) {
      const fieldError = field === 'mobile' ? validateMobileField(nextValue) : null;
      setErrors((prev) => setFieldError(prev, field, fieldError));
    }
  };

  const handleFieldBlur = (field: 'mobile' | 'password') => {
    const fieldError =
      field === 'mobile'
        ? validateMobileField(values.mobile)
        : values.password.length === 0
          ? tLogin('errors.passwordRequired')
          : null;
    setErrors((prev) => setFieldError(prev, field, fieldError));
  };

  const showServerError = (message: string) => {
    setServerError(message);
    const banner = document.getElementById(bannerErrorId);
    banner?.focus();
  };

  const handlePasswordSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const nextErrors: LoginFieldError = {};
    const mobileError = validateMobileField(values.mobile);
    if (mobileError) nextErrors.mobile = mobileError;
    if (values.password.length === 0) nextErrors.password = tLogin('errors.passwordRequired');
    setErrors(nextErrors);
    setServerError(null);

    if (Object.keys(nextErrors).length > 0) {
      if (nextErrors.mobile) {
        mobileRef.current?.focus();
      } else {
        passwordRef.current?.focus();
      }
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/auth/login/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobile: normalizeIndianMobile(values.mobile),
          password: values.password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 429) {
          showServerError(data.error?.message ?? tLogin('errors.tooManyAttempts'));
          return;
        }
        showServerError(tLogin('errors.passwordIncorrect'));
        setValues((prev) => ({ ...prev, password: '' }));
        passwordRef.current?.focus();
        return;
      }

      setValues(INITIAL_VALUES);
      setServerError(null);
      authPreview?.loginMock();
      const target = getSafeRelativePath(
        searchParams.get('callbackUrl') ?? searchParams.get('next') ?? data.redirectUrl,
        '/',
      );
      window.location.assign(target);
    } catch {
      showServerError(tLogin('errors.serverError'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const mobileDescribedBy =
    [mobileId, errors.mobile !== undefined ? `${mobileId}-error` : undefined]
      .filter(Boolean)
      .join(' ') || undefined;

  return (
    <AuthCard
      title={tLogin('heading')}
      subtitle={tLogin('subtitle')}
      footer={
        <span>
          {tLogin('newAccount')}{' '}
          <Link
            href="/register"
            className="font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
          >
            {tLogin('goToRegisterLink')}
          </Link>
        </span>
      }
    >
      <GoogleAuthButton
        onClick={() => {
          showServerError(tLogin('errors.serverError'));
        }}
        disabled
        className="mb-4"
      />

      <div className="relative mb-4">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-border" />
        </div>
        <span className="relative flex items-center justify-center bg-surface px-2 text-caption text-muted">
          {tLogin('orDivider')}
        </span>
      </div>

      {serverError !== null && (
        <div
          id={bannerErrorId}
          tabIndex={-1}
          role="alert"
          aria-live="assertive"
          className="mb-4 flex items-start gap-2.5 rounded-md border border-error bg-error-subtle px-3 py-3 text-body-sm text-error"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      )}

      <form onSubmit={handlePasswordSubmit} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={mobileId} className="text-body-sm font-medium text-ink">
            {tLogin('mobileLabel')}
          </label>
          <div
            className={cn(
              'flex min-h-11 w-full items-stretch overflow-hidden rounded-md bg-surface',
              errors.mobile !== undefined
                ? 'border-2 border-error'
                : 'border border-border-strong hover:border-ink focus-within:border-ink',
              isSubmitting && 'bg-subtle',
            )}
          >
            <span
              aria-label={tCommon('countryCodeAria')}
              className="inline-flex shrink-0 items-center border-r border-border bg-subtle px-3 text-body font-medium text-ink tabular"
            >
              {tCommon('countryCodeIndia')}
            </span>
            <input
              ref={mobileRef}
              id={mobileId}
              name="mobile"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              maxLength={INDIAN_MOBILE_LENGTH}
              value={values.mobile}
              onChange={(event) =>
                updateField('mobile', normalizeIndianMobile(event.target.value))
              }
              onBlur={() => handleFieldBlur('mobile')}
              placeholder={tLogin('mobilePlaceholder')}
              disabled={isSubmitting}
              aria-invalid={errors.mobile !== undefined || undefined}
              aria-describedby={mobileDescribedBy}
              className="min-h-11 w-full min-w-0 bg-transparent px-3 text-body text-ink tabular placeholder:text-muted focus-visible:outline-none disabled:cursor-not-allowed disabled:text-disabled"
            />
          </div>
          {errors.mobile !== undefined && (
            <p
              id={`${mobileId}-error`}
              role="alert"
              className="flex items-start gap-1.5 text-body-sm text-error"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{errors.mobile}</span>
            </p>
          )}
        </div>

        <PasswordField
          ref={passwordRef}
          name="password"
          label={tLogin('passwordLabel')}
          value={values.password}
          onChange={(event) => updateField('password', event.target.value)}
          onBlur={() => handleFieldBlur('password')}
          placeholder={tLogin('passwordPlaceholder')}
          error={errors.password}
          autoComplete="current-password"
          disabled={isSubmitting}
        />

        <Button type="submit" variant="primary" size="md" fullWidth loading={isSubmitting}>
          {tLogin('loginButton')}
        </Button>
      </form>
    </AuthCard>
  );
}
