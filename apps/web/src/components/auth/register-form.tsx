'use client';

import { useId, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { AlertCircle, Check } from 'lucide-react';
import { cn } from '../../lib/cn';
import { getSafeRelativePath } from '../../lib/safe-redirect';
import {
  DISPLAY_NAME_MAX,
  INDIAN_MOBILE_LENGTH,
  normalizeIndianMobile,
  validateEmail,
  validateFullName,
  validateMobile,
  validatePassword,
  validateRegisterForm,
  validateTermsAccepted,
  type RegisterErrorCode,
  type RegisterFieldErrors,
  type RegisterFieldName,
  type RegisterFormValues,
} from '../../lib/validators/auth';
import { useOptionalAuthPreview } from '../header/auth-preview-context';
import { Button } from '../ui/button';
import { AuthCard } from './auth-card';
import { PasswordField } from './password-field';

const INITIAL_VALUES: RegisterFormValues = {
  fullName: '',
  mobile: '',
  email: '',
  password: '',
  termsAccepted: false,
};

function setFieldError(
  prev: RegisterFieldErrors,
  field: RegisterFieldName,
  errorCode: RegisterErrorCode | null,
): RegisterFieldErrors {
  const entries = Object.entries(prev).filter(([key]) => key !== field);
  if (errorCode !== null) {
    entries.push([field, errorCode]);
  }
  return Object.fromEntries(entries) as RegisterFieldErrors;
}

/**
 * Single-step Sign Up flow (no OTP): validates fields, calls `POST /api/auth/register`,
 * creates the session, and redirects to `callbackUrl` (same-site relative path) or `/`.
 */
export function RegisterForm() {
  const searchParams = useSearchParams();
  const tRegister = useTranslations('auth.register');
  const tCommon = useTranslations('auth.common');
  const authPreview = useOptionalAuthPreview();

  const baseId = useId();
  const fullNameId = `${baseId}-full-name`;
  const mobileId = `${baseId}-mobile`;
  const mobileHelperId = `${baseId}-mobile-helper`;
  const emailId = `${baseId}-email`;
  const termsId = `${baseId}-terms`;
  const termsTextId = `${baseId}-terms-text`;
  const bannerErrorId = `${baseId}-banner-error`;

  const fullNameRef = useRef<HTMLInputElement>(null);
  const mobileRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const termsRef = useRef<HTMLInputElement>(null);

  const [values, setValues] = useState<RegisterFormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<RegisterFieldErrors>({});
  const [touched, setTouched] = useState<Partial<Record<RegisterFieldName, boolean>>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDuplicateMobileError, setIsDuplicateMobileError] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const getErrorText = (code: RegisterErrorCode | undefined): string | undefined => {
    if (code === undefined || code === 'otpIncomplete') {
      return undefined;
    }
    return tRegister(`errors.${code}`);
  };

  const validateSingleField = (
    field: RegisterFieldName,
    nextValues: RegisterFormValues,
  ): RegisterErrorCode | null => {
    switch (field) {
      case 'fullName':
        return validateFullName(nextValues.fullName);
      case 'mobile':
        return validateMobile(nextValues.mobile);
      case 'email':
        return validateEmail(nextValues.email);
      case 'password':
        return validatePassword(nextValues.password, {
          email: nextValues.email,
          mobile: nextValues.mobile,
        });
      case 'termsAccepted':
        return validateTermsAccepted(nextValues.termsAccepted);
    }
  };

  const updateFieldValue = <K extends RegisterFieldName>(
    field: K,
    nextFieldValue: RegisterFormValues[K],
  ) => {
    const nextValues: RegisterFormValues = { ...values, [field]: nextFieldValue };
    setValues(nextValues);

    if (field === 'mobile' && isDuplicateMobileError) {
      setIsDuplicateMobileError(false);
    }

    if (errors[field] !== undefined || touched[field] === true) {
      const nextError = validateSingleField(field, nextValues);
      setErrors((prev) => setFieldError(prev, field, nextError));
    }

    if (
      (field === 'email' || field === 'mobile') &&
      (errors.password !== undefined || touched.password === true)
    ) {
      const passwordError = validateSingleField('password', nextValues);
      setErrors((prev) => setFieldError(prev, 'password', passwordError));
    }
  };

  const handleFieldBlur = (field: RegisterFieldName) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const fieldError = validateSingleField(field, values);
    setErrors((prev) => setFieldError(prev, field, fieldError));
  };

  const focusFirstInvalidField = (nextErrors: RegisterFieldErrors) => {
    const orderedFields: Array<{ name: RegisterFieldName; focus: () => void }> = [
      { name: 'fullName', focus: () => fullNameRef.current?.focus() },
      { name: 'mobile', focus: () => mobileRef.current?.focus() },
      { name: 'email', focus: () => emailRef.current?.focus() },
      { name: 'password', focus: () => passwordRef.current?.focus() },
      { name: 'termsAccepted', focus: () => termsRef.current?.focus() },
    ];

    for (const item of orderedFields) {
      if (nextErrors[item.name] !== undefined) {
        item.focus();
        return;
      }
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    setIsDuplicateMobileError(false);
    setServerError(null);
    const nextErrors = validateRegisterForm(values);
    setTouched({
      fullName: true,
      mobile: true,
      email: true,
      password: true,
      termsAccepted: true,
    });
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalidField(nextErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });

      const data = await response.json();

      if (!response.ok) {
        const apiFields = data.error?.fields as Record<string, string> | undefined;
        if (response.status === 409 && data.error?.code === 'ALREADY_EXISTS') {
          if (apiFields?.email) {
            setServerError(data.error?.message || tRegister('serverError'));
            emailRef.current?.focus();
            return;
          }
          setIsDuplicateMobileError(true);
          mobileRef.current?.focus();
          return;
        }
        if (response.status === 400 && apiFields) {
          const mapped: RegisterFieldErrors = {};
          for (const [key, code] of Object.entries(apiFields)) {
            if (
              key === 'fullName' ||
              key === 'mobile' ||
              key === 'email' ||
              key === 'password' ||
              key === 'termsAccepted'
            ) {
              mapped[key] = code as RegisterErrorCode;
            }
          }
          if (Object.keys(mapped).length > 0) {
            setErrors(mapped);
            focusFirstInvalidField(mapped);
            return;
          }
        }
        setServerError(data.error?.message || tRegister('serverError'));
        return;
      }

      authPreview?.loginMock();
      const target = getSafeRelativePath(
        searchParams.get('callbackUrl') ?? searchParams.get('next'),
        '/',
      );
      window.location.assign(target);
    } catch {
      setServerError(tRegister('serverError'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const fullNameError = getErrorText(errors.fullName);
  const mobileError = getErrorText(errors.mobile);
  const emailError = getErrorText(errors.email);
  const passwordError = getErrorText(errors.password);
  const termsError = getErrorText(errors.termsAccepted);

  const mobileDescribedBy =
    [mobileHelperId, mobileError !== undefined ? `${mobileId}-error` : undefined]
      .filter(Boolean)
      .join(' ') || undefined;

  return (
    <AuthCard
      title={tRegister('heading')}
      subtitle={tRegister('subtitle')}
      footer={
        <span>
          {tRegister('alreadyHaveAccount')}{' '}
          <Link
            href="/login"
            className="font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
          >
            {tRegister('loginLink')}
          </Link>
        </span>
      }
    >
      {isDuplicateMobileError && (
        <div
          role="alert"
          aria-live="assertive"
          className="mb-4 flex items-start gap-2.5 rounded-md border border-error bg-error-subtle px-3 py-3 text-body-sm text-error"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="font-medium">{tRegister('mobileAlreadyRegistered')}</p>
            <Link
              href="/login"
              className="mt-1 inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
            >
              {tRegister('loginInsteadLink')}
            </Link>
          </div>
        </div>
      )}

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

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        {/* Full name */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor={fullNameId} className="text-body-sm font-medium text-ink">
            {tRegister('fullNameLabel')}
          </label>
          <input
            ref={fullNameRef}
            id={fullNameId}
            name="fullName"
            type="text"
            autoComplete="name"
            maxLength={DISPLAY_NAME_MAX}
            value={values.fullName}
            onChange={(event) => updateFieldValue('fullName', event.target.value)}
            onBlur={() => handleFieldBlur('fullName')}
            placeholder={tRegister('fullNamePlaceholder')}
            disabled={isSubmitting}
            aria-invalid={fullNameError !== undefined || undefined}
            aria-describedby={fullNameError !== undefined ? `${fullNameId}-error` : undefined}
            className={cn(
              'min-h-11 w-full rounded-md bg-surface px-3 text-body text-ink placeholder:text-muted disabled:cursor-not-allowed disabled:bg-subtle disabled:text-disabled',
              fullNameError !== undefined
                ? 'border-2 border-error'
                : 'border border-border-strong hover:border-ink focus:border-ink',
            )}
          />
          {fullNameError !== undefined && (
            <p id={`${fullNameId}-error`} role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{fullNameError}</span>
            </p>
          )}
        </div>

        {/* Mobile number (+91 fixed prefix) */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor={mobileId} className="text-body-sm font-medium text-ink">
            {tRegister('mobileLabel')}
          </label>
          <div
            className={cn(
              'flex min-h-11 w-full items-stretch overflow-hidden rounded-md bg-surface',
              mobileError !== undefined ? 'border-2 border-error' : 'border border-border-strong focus-within:border-ink hover:border-ink',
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
                updateFieldValue('mobile', normalizeIndianMobile(event.target.value))
              }
              onBlur={() => handleFieldBlur('mobile')}
              placeholder={tRegister('mobilePlaceholder')}
              disabled={isSubmitting}
              aria-invalid={mobileError !== undefined || undefined}
              aria-describedby={mobileDescribedBy}
              className="min-h-11 w-full min-w-0 bg-transparent px-3 text-body text-ink tabular placeholder:text-muted focus-visible:outline-none disabled:cursor-not-allowed disabled:text-disabled"
            />
          </div>
          <p id={mobileHelperId} className="text-caption text-muted">
            {tRegister('mobileHelper')}
          </p>
          {mobileError !== undefined && (
            <p id={`${mobileId}-error`} role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{mobileError}</span>
            </p>
          )}
        </div>

        {/* Email (optional) */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor={emailId} className="text-body-sm font-medium text-ink">
            {tRegister('emailLabel')}{' '}
            <span className="font-regular text-muted">{tCommon('optionalLabel')}</span>
          </label>
          <input
            ref={emailRef}
            id={emailId}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={values.email}
            onChange={(event) => updateFieldValue('email', event.target.value)}
            onBlur={() => handleFieldBlur('email')}
            placeholder={tRegister('emailPlaceholder')}
            disabled={isSubmitting}
            aria-invalid={emailError !== undefined || undefined}
            aria-describedby={emailError !== undefined ? `${emailId}-error` : undefined}
            className={cn(
              'min-h-11 w-full rounded-md bg-surface px-3 text-body text-ink placeholder:text-muted disabled:cursor-not-allowed disabled:bg-subtle disabled:text-disabled',
              emailError !== undefined
                ? 'border-2 border-error'
                : 'border border-border-strong hover:border-ink focus:border-ink',
            )}
          />
          {emailError !== undefined && (
            <p id={`${emailId}-error`} role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{emailError}</span>
            </p>
          )}
        </div>

        {/* Password with show/hide + strength bar + rules shown beforehand */}
        <PasswordField
          ref={passwordRef}
          name="password"
          label={tRegister('passwordLabel')}
          value={values.password}
          onChange={(event) => updateFieldValue('password', event.target.value)}
          onBlur={() => handleFieldBlur('password')}
          placeholder={tRegister('passwordPlaceholder')}
          helperText={tRegister('passwordRulesHelper')}
          error={passwordError}
          autoComplete="new-password"
          disabled={isSubmitting}
          showStrength
        />

        {/* Terms & Privacy acceptance (44px hit area) */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-start gap-1.5">
            <label
              htmlFor={termsId}
              className="relative inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md"
            >
              <input
                ref={termsRef}
                id={termsId}
                name="termsAccepted"
                type="checkbox"
                checked={values.termsAccepted}
                onChange={(event) => updateFieldValue('termsAccepted', event.target.checked)}
                onBlur={() => handleFieldBlur('termsAccepted')}
                disabled={isSubmitting}
                aria-invalid={termsError !== undefined || undefined}
                aria-describedby={
                  [termsTextId, termsError !== undefined ? `${termsId}-error` : undefined]
                    .filter(Boolean)
                    .join(' ') || undefined
                }
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className={cn(
                  'inline-flex size-6 items-center justify-center rounded-sm border bg-surface transition-colors duration-150 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink',
                  values.termsAccepted
                    ? 'border-primary bg-primary text-on-primary'
                    : termsError !== undefined
                      ? 'border-2 border-error'
                      : 'border-border-strong',
                )}
              >
                {values.termsAccepted && <Check className="size-4" />}
              </span>
            </label>

            <span id={termsTextId} className="pt-2.5 text-body-sm text-ink">
              {tRegister('termsPrefix')}{' '}
              <Link
                href="/terms"
                className="font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
              >
                {tRegister('termsLinkText')}
              </Link>{' '}
              {tRegister('termsMiddle')}{' '}
              <Link
                href="/privacy"
                className="font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
              >
                {tRegister('privacyLinkText')}
              </Link>
              {tRegister('termsSuffix')}
            </span>
          </div>

          {termsError !== undefined && (
            <p id={`${termsId}-error`} role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{termsError}</span>
            </p>
          )}
        </div>

        <Button
          type="submit"
          variant="primary"
          size="md"
          fullWidth
          loading={isSubmitting}
          className="mt-1"
        >
          {isSubmitting ? tRegister('submittingButton') : tRegister('submitButton')}
        </Button>
      </form>
    </AuthCard>
  );
}
