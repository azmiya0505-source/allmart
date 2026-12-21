'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { AlertCircle, ArrowLeft, Info } from 'lucide-react';
import { cn } from '../../lib/cn';
import {
  INDIAN_MOBILE_LENGTH,
  normalizeIndianMobile,
  OTP_LENGTH,
  validateMobile,
  validateOtpCode,
} from '../../lib/validators/auth';
import { Button } from '../ui/button';
import { AuthCard } from './auth-card';
import { GoogleAuthButton } from './google-auth-button';
import { LoginTabs } from './login-tabs';
import { OtpInput } from './otp-input';
import { PasswordField } from './password-field';

type LoginMethod = 'password' | 'otp';
type OtpStep = 'start' | 'verify';

type LoginFieldError = Partial<Record<'mobile' | 'password' | 'otp', string>>;

const INITIAL_VALUES = { mobile: '', password: '', otp: '' };

function setFieldError(
  prev: LoginFieldError,
  field: 'mobile' | 'password' | 'otp',
  error: string | null,
): LoginFieldError {
  const entries = Object.entries(prev).filter(([key]) => key !== field);
  if (error !== null) {
    entries.push([field, error]);
  }
  return Object.fromEntries(entries) as LoginFieldError;
}

export function LoginForm() {
  const tLogin = useTranslations('auth.login');
  const tCommon = useTranslations('auth.common');

  const baseId = useId();
  const mobileId = `${baseId}-mobile`;
  const otpErrorId = `${baseId}-otp-error`;
  const bannerErrorId = `${baseId}-banner-error`;

  const mobileRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const [method, setMethod] = useState<LoginMethod>('password');
  const [otpStep, setOtpStep] = useState<OtpStep>('start');
  const [values, setValues] = useState<{ mobile: string; password: string; otp: string }>(
    INITIAL_VALUES,
  );
  const [errors, setErrors] = useState<LoginFieldError>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resendCooldown, setResendCooldown] = useState<number>(0);
  const [isResending, setIsResending] = useState(false);

  const validateMobileField = (mobile: string): string | null => {
    const error = validateMobile(mobile);
    if (error === null) return null;
    const errorMap: Record<string, string> = {
      mobileRequired: tLogin('errors.mobileRequired'),
      mobileInvalid: tLogin('errors.mobileInvalid'),
    };
    return errorMap[error] ?? tLogin('errors.serverError');
  };

  const validateOtpField = (otp: string): string | null => {
    const error = validateOtpCode(otp);
    if (error === null) return null;
    const errorMap: Record<string, string> = {
      otpIncomplete: tLogin('errors.otpIncomplete'),
    };
    return errorMap[error] ?? tLogin('errors.serverError');
  };

  useEffect(() => {
    if (otpStep !== 'verify' || resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpStep, resendCooldown]);

  const updateField = <K extends keyof typeof values>(
    field: K,
    nextValue: typeof values[K],
  ) => {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (errors[field as keyof LoginFieldError] !== undefined) {
      const fieldError =
        field === 'mobile'
          ? validateMobileField(nextValue as string)
          : field === 'password'
          ? null
          : validateOtpField(nextValue as string);
      setErrors((prev) => setFieldError(prev, field as 'mobile' | 'password' | 'otp', fieldError));
    }
  };

  const handleFieldBlur = (field: 'mobile' | 'password' | 'otp') => {
    const fieldError =
      field === 'mobile'
        ? validateMobileField(values.mobile)
        : field === 'password'
        ? null
        : validateOtpField(values.otp);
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
      if (mobileRef.current) mobileRef.current.focus();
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
      const redirectUrl = data.redirectUrl ?? '/';
      window.location.assign(redirectUrl);
    } catch {
      showServerError(tLogin('errors.serverError'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOtpStart = async () => {
    if (isSubmitting) return;

    const mobileError = validateMobileField(values.mobile);
    setErrors(mobileError ? { mobile: mobileError } : {});
    setServerError(null);

    if (mobileError) {
      mobileRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/auth/login/otp/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: normalizeIndianMobile(values.mobile) }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 429) {
          showServerError(data.error?.message ?? tLogin('errors.tooManyAttempts'));
          return;
        }
        showServerError(tLogin('errors.serverError'));
        return;
      }

      setOtpStep('verify');
      setResendCooldown(data.resendAfter ?? 30);
      mobileRef.current?.blur();
    } catch {
      showServerError(tLogin('errors.serverError'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOtpVerify = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const otpError = validateOtpField(values.otp);
    setErrors(otpError ? { otp: otpError } : {});
    setServerError(null);

    if (otpError) {
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/auth/login/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobile: normalizeIndianMobile(values.mobile),
          otp: values.otp,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 429) {
          showServerError(data.error?.message ?? tLogin('errors.tooManyAttempts'));
          return;
        }
        if (response.status === 400 && data.error?.code === 'OTP_EXPIRED') {
          showServerError(tLogin('errors.otpExpired'));
          return;
        }
        showServerError(tLogin('errors.passwordIncorrect'));
        setValues((prev) => ({ ...prev, otp: '' }));
        return;
      }

      setValues(INITIAL_VALUES);
      setServerError(null);
      const redirectUrl = data.redirectUrl ?? '/';
      window.location.assign(redirectUrl);
    } catch {
      showServerError(tLogin('errors.serverError'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (isResending || resendCooldown > 0) return;

    setIsResending(true);
    setServerError(null);
    try {
      const response = await fetch('/api/auth/login/otp/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: normalizeIndianMobile(values.mobile) }),
      });

      if (!response.ok) {
        if (response.status === 429) {
          const data = await response.json();
          showServerError(data.error?.message ?? tLogin('errors.tooManyAttempts'));
          return;
        }
        showServerError(tLogin('errors.serverError'));
        return;
      }

      setResendCooldown(30);
    } catch {
      showServerError(tLogin('errors.serverError'));
    } finally {
      setIsResending(false);
    }
  };

  const handleChangeNumber = () => {
    setOtpStep('start');
    setValues((prev) => ({ ...prev, otp: '' }));
    setErrors({});
    setServerError(null);
  };
  const normalizedMobile = normalizeIndianMobile(values.mobile);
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

      <div className="mb-4 relative">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-border"></span>
        </div>
        <span className="relative flex items-center justify-center px-2 bg-surface text-muted text-caption">
          {tLogin('orDivider')}
        </span>
      </div>

      <LoginTabs activeMethod={method} onMethodChange={setMethod} />

      {method === 'password' && (
        <section
          id="login-tabpanel-password"
          role="tabpanel"
          aria-labelledby="login-tab-password"
          className="mt-5"
        >
          {serverError !== null && (
            <div
              id={bannerErrorId}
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
                  errors.mobile !== undefined ? 'border-2 border-error' : 'border border-border-strong focus-within:border-ink hover:border-ink',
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
                <p id={`${mobileId}-error`} role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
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

            <div className="flex justify-end">
              <Link
                href="/forgot-password"
                className="inline-flex min-h-9 items-center text-body-sm font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
              >
                {tLogin('forgotPassword')}
              </Link>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              fullWidth
              loading={isSubmitting}
            >
              {tLogin('loginButton')}
            </Button>
          </form>
        </section>
      )}
      {method === 'otp' && (
        <section
          id="login-tabpanel-otp"
          role="tabpanel"
          aria-labelledby="login-tab-otp"
          className="mt-5"
        >
          {serverError !== null && (
            <div
              id={bannerErrorId}
              role="alert"
              aria-live="assertive"
              className="mb-4 flex items-start gap-2.5 rounded-md border border-error bg-error-subtle px-3 py-3 text-body-sm text-error"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          )}

          {otpStep === 'start' ? (
            <form onSubmit={(e) => { e.preventDefault(); handleOtpStart(); }} noValidate className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor={mobileId} className="text-body-sm font-medium text-ink">
                  {tLogin('mobileLabel')}
                </label>
                <div
                  className={cn(
                    'flex min-h-11 w-full items-stretch overflow-hidden rounded-md bg-surface',
                    errors.mobile !== undefined ? 'border-2 border-error' : 'border border-border-strong focus-within:border-ink hover:border-ink',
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
                  <p id={`${mobileId}-error`} role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
                    <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>{errors.mobile}</span>
                  </p>
                )}
              </div>

              <Button
                type="submit"
                variant="primary"
                size="md"
                fullWidth
                loading={isSubmitting}
              >
                Send OTP
              </Button>
            </form>
          ) : (
            <>
              <div className="mb-4">
                <button
                  type="button"
                  onClick={handleChangeNumber}
                  disabled={isSubmitting}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-1 text-body-sm font-medium text-primary transition-colors duration-150 hover:text-primary-hover hover:underline hover:underline-offset-4 disabled:cursor-not-allowed disabled:text-disabled"
                >
                  <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
                  <span>{tLogin('changeNumberButton')}</span>
                </button>
              </div>

              <div className="mb-4 flex items-start gap-2 rounded-md border border-info bg-info-subtle px-3 py-2.5 text-body-sm text-info" role="status" aria-live="polite">
                <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>
                  {tLogin('otpSubtitle', { mobile: `+91${normalizedMobile}`, minutes: 5 })}
                </span>
              </div>

              <form onSubmit={handleOtpVerify} noValidate className="flex flex-col gap-4">
                <div>
                  <OtpInput
                    value={values.otp}
                    onChange={(nextOtp) => {
                      updateField('otp', nextOtp);
                      if (errors.otp !== null && nextOtp.length === OTP_LENGTH) {
                        setErrors((prev) => setFieldError(prev, 'otp', null));
                      }
                    }}
                    hasError={errors.otp !== null}
                    errorId={otpErrorId}
                    disabled={isSubmitting}
                    autoFocus
                  />

                  {errors.otp !== null && (
                    <p id={otpErrorId} role="alert" className="mt-2 flex items-start gap-1.5 text-body-sm text-error">
                      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                      <span>{errors.otp}</span>
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  fullWidth
                  loading={isSubmitting}
                >
                  {isSubmitting ? tLogin('verifyingOtpButton') : tLogin('verifyOtpButton')}
                </Button>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  {resendCooldown > 0 ? (
                    <p className="text-body-sm text-muted tabular" aria-live="polite">
                      {tLogin('resendCountdown', { seconds: resendCooldown })}
                    </p>
                  ) : (
                    <Button
                      type="button"
                      variant="tertiary"
                      size="md"
                      loading={isResending}
                      disabled={isSubmitting}
                      onClick={handleResendOtp}
                      className="px-2"
                    >
                      {isResending ? tLogin('resendingOtpButton') : tLogin('resendOtpButton')}
                    </Button>
                  )}
                </div>
              </form>
            </>
          )}
        </section>
      )}
    </AuthCard>
  );
}