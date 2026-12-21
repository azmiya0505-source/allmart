'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { AlertCircle, ArrowLeft, CheckCircle2, Info } from 'lucide-react';
import { cn } from '../../lib/cn';
import {
  INDIAN_MOBILE_LENGTH,
  normalizeIndianMobile,
  OTP_EXPIRY_MINUTES,
  OTP_LENGTH,
  OTP_RESEND_COOLDOWN_SECONDS,
  validateMobile,
  validateOtpCode,
  validatePassword,
} from '../../lib/validators/auth';
import { Button } from '../ui/button';
import { AuthCard } from './auth-card';
import { OtpInput } from './otp-input';
import { PasswordField } from './password-field';

type ForgotStep = 'mobile' | 'otp' | 'reset' | 'success';
type ForgotField = 'mobile' | 'otp' | 'newPassword' | 'confirmPassword';
type ForgotFieldErrors = Partial<Record<ForgotField, string>>;

function setFieldError(
  prev: ForgotFieldErrors,
  field: ForgotField,
  error: string | null,
): ForgotFieldErrors {
  const entries = Object.entries(prev).filter(([key]) => key !== field);
  if (error !== null) {
    entries.push([field, error]);
  }
  return Object.fromEntries(entries) as ForgotFieldErrors;
}

/**
 * Multi-step Forgot Password flow:
 * 1) Enter registered +91 mobile number & Send OTP
 * 2) Verify 6-digit OTP
 * 3) Set & confirm new password -> Reset password
 */
export function ForgotPasswordForm() {
  const tForgot = useTranslations('auth.forgotPassword');
  const tCommon = useTranslations('auth.common');

  const baseId = useId();
  const mobileId = `${baseId}-mobile`;
  const otpErrorId = `${baseId}-otp-error`;
  const bannerErrorId = `${baseId}-banner-error`;

  const mobileRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<ForgotStep>('mobile');
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<ForgotFieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [resendNotice, setResendNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (step !== 'otp' || resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [step, resendCooldown]);

  const normalizedMobile = normalizeIndianMobile(mobile);

  const validateMobileField = (value: string): string | null => {
    const err = validateMobile(value);
    if (err === null) return null;
    if (err === 'mobileRequired') return tForgot('errors.mobileRequired');
    if (err === 'mobileInvalid') return tForgot('errors.mobileInvalid');
    return tForgot('errors.serverError');
  };

  const validateNewPasswordField = (value: string): string | null => {
    const err = validatePassword(value, { mobile: normalizedMobile });
    if (err === null) return null;
    const map: Record<string, string> = {
      passwordRequired: tForgot('errors.passwordRequired'),
      passwordTooShort: tForgot('errors.passwordTooShort'),
      passwordTooLong: tForgot('errors.passwordTooLong'),
      passwordMatchesContact: tForgot('errors.passwordMatchesContact'),
    };
    return map[err] ?? tForgot('errors.serverError');
  };

  const validateConfirmPasswordField = (confirmVal: string, newVal: string): string | null => {
    if (confirmVal.length === 0) return tForgot('errors.confirmPasswordRequired');
    if (confirmVal !== newVal) return tForgot('errors.passwordsDoNotMatch');
    return null;
  };

  const handleSendOtp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerError(null);
    setResendNotice(null);

    const mobileErr = validateMobileField(mobile);
    if (mobileErr !== null) {
      setErrors({ mobile: mobileErr });
      mobileRef.current?.focus();
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/forgot-password/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: normalizedMobile }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        resendAfter?: number;
        error?: { code?: string; message?: string };
      };

      if (!response.ok) {
        if (response.status === 429) {
          setServerError(tForgot('errors.tooManyAttempts'));
        } else {
          setServerError(data.error?.message ?? tForgot('errors.serverError'));
        }
        return;
      }

      setOtp('');
      setResendCooldown(data.resendAfter ?? OTP_RESEND_COOLDOWN_SECONDS);
      setStep('otp');
    } catch {
      setServerError(tForgot('errors.serverError'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerError(null);

    const otpErr = validateOtpCode(otp);
    if (otpErr !== null) {
      setErrors({ otp: tForgot('errors.otpIncomplete') });
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/forgot-password/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: normalizedMobile, otp }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        resetToken?: string;
        error?: { code?: string; message?: string };
      };

      if (!response.ok || !data.resetToken) {
        if (response.status === 429) {
          setServerError(tForgot('errors.tooManyAttempts'));
        } else if (data.error?.code === 'OTP_EXPIRED') {
          setServerError(tForgot('errors.otpExpired'));
        } else if (data.error?.code === 'OTP_INVALID') {
          setErrors({ otp: data.error.message ?? tForgot('errors.otpIncomplete') });
        } else {
          setServerError(data.error?.message ?? tForgot('errors.serverError'));
        }
        return;
      }

      setResetToken(data.resetToken);
      setNewPassword('');
      setConfirmPassword('');
      setErrors({});
      setStep('reset');
    } catch {
      setServerError(tForgot('errors.serverError'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    setServerError(null);
    setResendNotice(null);
    setIsResending(true);

    try {
      const response = await fetch('/api/auth/forgot-password/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: normalizedMobile }),
      });

      const data = (await response.json()) as {
        resendAfter?: number;
        error?: { message?: string };
      };

      if (!response.ok) {
        setServerError(
          response.status === 429
            ? tForgot('errors.tooManyAttempts')
            : (data.error?.message ?? tForgot('errors.serverError')),
        );
        return;
      }

      setOtp('');
      setResendCooldown(data.resendAfter ?? OTP_RESEND_COOLDOWN_SECONDS);
      setResendNotice(tForgot('resendSentNotice', { mobile: normalizedMobile }));
    } catch {
      setServerError(tForgot('errors.serverError'));
    } finally {
      setIsResending(false);
    }
  };

  const handleResetPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerError(null);

    const newPwdErr = validateNewPasswordField(newPassword);
    const confirmPwdErr = validateConfirmPasswordField(confirmPassword, newPassword);

    if (newPwdErr !== null || confirmPwdErr !== null) {
      setErrors({
        ...(newPwdErr !== null ? { newPassword: newPwdErr } : {}),
        ...(confirmPwdErr !== null ? { confirmPassword: confirmPwdErr } : {}),
      });
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/forgot-password/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobile: normalizedMobile,
          resetToken,
          newPassword,
          confirmPassword,
        }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        error?: { message?: string };
      };

      if (!response.ok) {
        setServerError(data.error?.message ?? tForgot('errors.serverError'));
        return;
      }

      setStep('success');
    } catch {
      setServerError(tForgot('errors.serverError'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const cardTitle =
    step === 'mobile'
      ? tForgot('heading')
      : step === 'otp'
        ? tForgot('otpHeading')
        : step === 'reset'
          ? tForgot('resetHeading')
          : tForgot('successHeading');

  const cardSubtitle =
    step === 'mobile'
      ? tForgot('subtitle')
      : step === 'otp'
        ? tForgot('otpSubtitle', { mobile: normalizedMobile, minutes: OTP_EXPIRY_MINUTES })
        : step === 'reset'
          ? tForgot('resetSubtitle', { mobile: normalizedMobile })
          : undefined;

  return (
    <AuthCard
      title={cardTitle}
      {...(cardSubtitle !== undefined ? { subtitle: cardSubtitle } : {})}
      footer={
        step !== 'success' ? (
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center justify-center font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
          >
            {tForgot('backToLoginLink')}
          </Link>
        ) : undefined
      }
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

      {step === 'mobile' && (
        <form onSubmit={handleSendOtp} noValidate className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={mobileId} className="text-body-sm font-medium text-ink">
              {tForgot('mobileLabel')}
            </label>
            <div
              className={cn(
                'flex min-h-11 w-full items-stretch overflow-hidden rounded-md bg-surface',
                errors.mobile !== undefined
                  ? 'border-2 border-error'
                  : 'border border-border-strong focus-within:border-ink hover:border-ink',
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
                value={mobile}
                onChange={(event) => {
                  const next = normalizeIndianMobile(event.target.value);
                  setMobile(next);
                  if (errors.mobile !== undefined) {
                    setErrors((prev) => setFieldError(prev, 'mobile', validateMobileField(next)));
                  }
                }}
                onBlur={() =>
                  setErrors((prev) => setFieldError(prev, 'mobile', validateMobileField(mobile)))
                }
                placeholder={tForgot('mobilePlaceholder')}
                disabled={isSubmitting}
                aria-invalid={errors.mobile !== undefined || undefined}
                aria-describedby={errors.mobile !== undefined ? `${mobileId}-error` : undefined}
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

          <Button type="submit" variant="primary" size="md" fullWidth loading={isSubmitting}>
            {isSubmitting ? tForgot('sendingOtpButton') : tForgot('sendOtpButton')}
          </Button>
        </form>
      )}

      {step === 'otp' && (
        <>
          <div className="mb-4">
            <button
              type="button"
              onClick={() => {
                setStep('mobile');
                setOtp('');
                setErrors({});
                setServerError(null);
                setResendNotice(null);
              }}
              disabled={isSubmitting}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-1 text-body-sm font-medium text-primary transition-colors duration-150 hover:text-primary-hover hover:underline hover:underline-offset-4 disabled:cursor-not-allowed disabled:text-disabled"
            >
              <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
              <span>{tForgot('changeNumberButton')}</span>
            </button>
          </div>

          {resendNotice !== null && (
            <div
              role="status"
              aria-live="polite"
              className="mb-4 flex items-start gap-2 rounded-md border border-info bg-info-subtle px-3 py-2.5 text-body-sm text-info"
            >
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{resendNotice}</span>
            </div>
          )}

          <form onSubmit={handleVerifyOtp} noValidate className="flex flex-col gap-4">
            <div>
              <OtpInput
                value={otp}
                onChange={(nextOtp) => {
                  setOtp(nextOtp);
                  if (errors.otp !== undefined && nextOtp.length === OTP_LENGTH) {
                    setErrors((prev) => setFieldError(prev, 'otp', null));
                  }
                }}
                hasError={errors.otp !== undefined}
                errorId={otpErrorId}
                disabled={isSubmitting}
                autoFocus
              />

              {errors.otp !== undefined && (
                <p
                  id={otpErrorId}
                  role="alert"
                  className="mt-2 flex items-start gap-1.5 text-body-sm text-error"
                >
                  <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>{errors.otp}</span>
                </p>
              )}
            </div>

            <Button type="submit" variant="primary" size="md" fullWidth loading={isSubmitting}>
              {isSubmitting ? tForgot('verifyingButton') : tForgot('verifyButton')}
            </Button>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {resendCooldown > 0 ? (
                <p className="text-body-sm text-muted tabular" aria-live="polite">
                  {tForgot('resendCountdown', { seconds: resendCooldown })}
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
                  {isResending ? tForgot('resendingOtpButton') : tForgot('resendOtpButton')}
                </Button>
              )}
            </div>
          </form>
        </>
      )}

      {step === 'reset' && (
        <form onSubmit={handleResetPassword} noValidate className="flex flex-col gap-4">
          <PasswordField
            name="newPassword"
            label={tForgot('newPasswordLabel')}
            value={newPassword}
            onChange={(event) => {
              const next = event.target.value;
              setNewPassword(next);
              if (errors.newPassword !== undefined) {
                setErrors((prev) =>
                  setFieldError(prev, 'newPassword', validateNewPasswordField(next)),
                );
              }
              if (errors.confirmPassword !== undefined && confirmPassword.length > 0) {
                setErrors((prev) =>
                  setFieldError(
                    prev,
                    'confirmPassword',
                    validateConfirmPasswordField(confirmPassword, next),
                  ),
                );
              }
            }}
            onBlur={() =>
              setErrors((prev) =>
                setFieldError(prev, 'newPassword', validateNewPasswordField(newPassword)),
              )
            }
            placeholder={tForgot('newPasswordPlaceholder')}
            helperText={tForgot('passwordRulesHelper')}
            error={errors.newPassword}
            autoComplete="new-password"
            disabled={isSubmitting}
            showStrength
          />

          <PasswordField
            name="confirmPassword"
            label={tForgot('confirmPasswordLabel')}
            value={confirmPassword}
            onChange={(event) => {
              const next = event.target.value;
              setConfirmPassword(next);
              if (errors.confirmPassword !== undefined) {
                setErrors((prev) =>
                  setFieldError(
                    prev,
                    'confirmPassword',
                    validateConfirmPasswordField(next, newPassword),
                  ),
                );
              }
            }}
            onBlur={() =>
              setErrors((prev) =>
                setFieldError(
                  prev,
                  'confirmPassword',
                  validateConfirmPasswordField(confirmPassword, newPassword),
                ),
              )
            }
            placeholder={tForgot('confirmPasswordPlaceholder')}
            error={errors.confirmPassword}
            autoComplete="new-password"
            disabled={isSubmitting}
          />

          <Button type="submit" variant="primary" size="md" fullWidth loading={isSubmitting}>
            {isSubmitting ? tForgot('resettingButton') : tForgot('resetButton')}
          </Button>
        </form>
      )}

      {step === 'success' && (
        <div className="flex flex-col gap-4">
          <div
            role="status"
            aria-live="polite"
            className="flex items-start gap-2.5 rounded-md border border-success bg-success-subtle px-3 py-3 text-body-sm text-success"
          >
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{tForgot('successMessage')}</span>
          </div>

          <Link
            href="/login"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-primary px-4 text-body-sm font-medium text-on-primary transition-colors duration-150 hover:bg-primary-hover"
          >
            {tForgot('backToLoginLink')}
          </Link>
        </div>
      )}
    </AuthCard>
  );
}
