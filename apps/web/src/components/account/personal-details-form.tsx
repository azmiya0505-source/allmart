'use client';

import { useEffect, useId, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { cn } from '../../lib/cn';
import type { SafeAccountProfile } from '../../lib/auth/user-store';
import { INDIAN_MOBILE_LENGTH, normalizeIndianMobile } from '../../lib/validators/auth';
import {
  PROFILE_NAME_MAX,
  validateProfileForm,
  type AccountErrorCode,
} from '../../lib/validators/account';
import { useOptionalAuthPreview } from '../header/auth-preview-context';
import { Button } from '../ui/button';

export interface PersonalDetailsFormProps {
  profile: SafeAccountProfile;
  onUpdated: (next: SafeAccountProfile) => void;
}

/**
 * Personal details form card: full name, unverified +91 mobile, optional/Google-managed email,
 * city and PIN code (prefilled from header location if empty).
 */
export function PersonalDetailsForm({ profile, onUpdated }: PersonalDetailsFormProps) {
  const router = useRouter();
  const tDetails = useTranslations('account.profile.personalDetails');
  const tErrors = useTranslations('account.profile.errors');
  const tCommon = useTranslations('account.common');
  const tAuthCommon = useTranslations('auth.common');
  const authPreview = useOptionalAuthPreview();

  const headerLoc = authPreview?.location;
  const fallbackCity =
    profile.city || (headerLoc && headerLoc.id !== 'all-india' ? headerLoc.city : '');
  const fallbackPin = profile.pinCode || headerLoc?.pinCode || '';

  const baseId = useId();
  const nameId = `${baseId}-name`;
  const mobileId = `${baseId}-mobile`;
  const emailId = `${baseId}-email`;
  const cityId = `${baseId}-city`;
  const pinId = `${baseId}-pin`;

  const [fullName, setFullName] = useState(profile.fullName);
  const [mobile, setMobile] = useState(profile.mobile);
  const [email, setEmail] = useState(profile.email ?? '');
  const [city, setCity] = useState(fallbackCity);
  const [pinCode, setPinCode] = useState(fallbackPin);

  const [touched, setTouched] = useState<ReadonlySet<string>>(() => new Set());
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [serverFieldErrors, setServerFieldErrors] = useState<Record<string, string>>({});
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const isGoogleManagedEmail = profile.googleConnected;

  const isDirty =
    fullName.trim() !== profile.fullName ||
    mobile !== profile.mobile ||
    (!isGoogleManagedEmail && email.trim().toLowerCase() !== (profile.email ?? '').toLowerCase()) ||
    city.trim() !== profile.city ||
    pinCode.trim() !== profile.pinCode;

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = tCommon('unsavedLeaveWarning');
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty, tCommon]);

  const validation = validateProfileForm({
    fullName,
    mobile,
    email: isGoogleManagedEmail ? (profile.email ?? '') : email,
    city,
    pinCode,
  });

  const getFieldError = (field: string): string | undefined => {
    if (serverFieldErrors[field]) {
      return serverFieldErrors[field];
    }
    const code = validation.fieldErrors[field] as AccountErrorCode | undefined;
    if (code && (hasSubmitted || touched.has(field))) {
      return tErrors(code);
    }
    return undefined;
  };

  const markTouched = (field: string) => {
    setTouched((prev) => new Set(prev).add(field));
  };

  const handleCancel = () => {
    setFullName(profile.fullName);
    setMobile(profile.mobile);
    setEmail(profile.email ?? '');
    setCity(profile.city);
    setPinCode(profile.pinCode);
    setTouched(new Set());
    setHasSubmitted(false);
    setBannerError(null);
    setServerFieldErrors({});
    setSuccessMsg(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving || !isDirty) return;

    setHasSubmitted(true);
    setBannerError(null);
    setServerFieldErrors({});
    setSuccessMsg(null);

    if (!validation.isValid) {
      return;
    }

    setIsSaving(true);
    try {
      const response = await fetch('/api/account/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: validation.sanitized.fullName,
          mobile: validation.sanitized.mobile,
          email: isGoogleManagedEmail ? (profile.email ?? '') : (validation.sanitized.email ?? ''),
          city: validation.sanitized.city,
          pinCode: validation.sanitized.pinCode,
        }),
      });

      if (response.status === 401) {
        router.replace('/login?callbackUrl=%2Faccount%2Fprofile');
        return;
      }

      const data = (await response.json()) as {
        ok?: boolean;
        code?: string;
        message?: string;
        fields?: Record<string, string>;
        profile?: SafeAccountProfile;
      };

      if (!response.ok || !data.ok || !data.profile) {
        if (response.status === 409) {
          if (data.fields?.mobile) {
            setServerFieldErrors({ mobile: tDetails('duplicateMobile') });
          } else if (data.fields?.email) {
            setServerFieldErrors({ email: tDetails('duplicateEmail') });
          } else {
            setBannerError(data.message ?? tCommon('genericError'));
          }
          return;
        }
        if (response.status === 429) {
          setBannerError(tCommon('rateLimitError'));
          return;
        }
        setBannerError(data.message ?? tCommon('genericError'));
        return;
      }

      onUpdated(data.profile);
      setFullName(data.profile.fullName);
      setMobile(data.profile.mobile);
      setEmail(data.profile.email ?? '');
      setCity(data.profile.city);
      setPinCode(data.profile.pinCode);
      setHasSubmitted(false);
      setTouched(new Set());
      setSuccessMsg(tDetails('saveSuccess'));
      router.refresh();
    } catch {
      setBannerError(tCommon('networkError'));
    } finally {
      setIsSaving(false);
    }
  };

  const fullNameError = getFieldError('fullName');
  const mobileError = getFieldError('mobile');
  const emailError = getFieldError('email');
  const cityError = getFieldError('city');
  const pinError = getFieldError('pinCode');

  return (
    <section
      aria-labelledby="personal-details-heading"
      className="rounded-md border border-border bg-surface p-4 tablet:p-6"
    >
      <h2 id="personal-details-heading" className="text-h2 font-bold text-ink">
        {tDetails('heading')}
      </h2>

      {bannerError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-md border border-error bg-error-subtle px-3 py-2.5 text-body-sm text-error"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{bannerError}</span>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          aria-live="polite"
          className="mt-4 flex items-center gap-2 rounded-md border border-success bg-success-subtle px-3 py-2.5 text-body-sm text-success"
        >
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-4 space-y-4">
        <div className="space-y-1.5">
          <label htmlFor={nameId} className="block text-body-sm font-medium text-ink">
            {tDetails('fullNameLabel')}
          </label>
          <input
            id={nameId}
            type="text"
            autoComplete="name"
            maxLength={PROFILE_NAME_MAX}
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              setSuccessMsg(null);
            }}
            onBlur={() => markTouched('fullName')}
            placeholder={tDetails('fullNamePlaceholder')}
            disabled={isSaving}
            aria-invalid={fullNameError !== undefined || undefined}
            aria-describedby={fullNameError ? `${nameId}-error` : undefined}
            className={cn(
              'min-h-11 w-full rounded-md bg-surface px-3 text-body text-ink placeholder:text-muted focus-visible:outline-none',
              fullNameError ? 'border-2 border-error' : 'border border-border-strong focus:border-ink',
            )}
          />
          {fullNameError && (
            <p id={`${nameId}-error`} role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{fullNameError}</span>
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor={mobileId} className="text-body-sm font-medium text-ink">
              {tDetails('mobileLabel')}
            </label>
            <span className="rounded-sm bg-subtle px-2 py-0.5 text-caption font-medium text-muted">
              {tDetails('mobileNotVerified')}
            </span>
          </div>
          <div
            className={cn(
              'flex min-h-11 w-full items-stretch overflow-hidden rounded-md bg-surface',
              mobileError
                ? 'border-2 border-error'
                : 'border border-border-strong focus-within:border-ink',
            )}
          >
            <span
              aria-label={tAuthCommon('countryCodeAria')}
              className="inline-flex shrink-0 items-center border-r border-border bg-subtle px-3 text-body font-medium text-ink tabular"
            >
              {tAuthCommon('countryCodeIndia')}
            </span>
            <input
              id={mobileId}
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              maxLength={INDIAN_MOBILE_LENGTH}
              value={mobile}
              onChange={(e) => {
                setMobile(normalizeIndianMobile(e.target.value));
                setServerFieldErrors((prev) => {
                  const next = { ...prev };
                  delete next.mobile;
                  return next;
                });
                setSuccessMsg(null);
              }}
              onBlur={() => markTouched('mobile')}
              placeholder={tDetails('mobilePlaceholder')}
              disabled={isSaving}
              aria-invalid={mobileError !== undefined || undefined}
              aria-describedby={mobileError ? `${mobileId}-error` : undefined}
              className="min-h-11 w-full min-w-0 bg-transparent px-3 text-body text-ink tabular placeholder:text-muted focus-visible:outline-none"
            />
          </div>
          {mobileError && (
            <p id={`${mobileId}-error`} role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{mobileError}</span>
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor={emailId} className="block text-body-sm font-medium text-ink">
            {tDetails('emailLabel')}{' '}
            {!isGoogleManagedEmail && (
              <span className="font-regular text-muted">{tDetails('emailOptional')}</span>
            )}
          </label>
          <input
            id={emailId}
            type="email"
            inputMode="email"
            autoComplete="email"
            readOnly={isGoogleManagedEmail}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setServerFieldErrors((prev) => {
                const next = { ...prev };
                delete next.email;
                return next;
              });
              setSuccessMsg(null);
            }}
            onBlur={() => markTouched('email')}
            placeholder={tDetails('emailPlaceholder')}
            disabled={isSaving}
            aria-invalid={emailError !== undefined || undefined}
            aria-describedby={emailError ? `${emailId}-error` : undefined}
            className={cn(
              'min-h-11 w-full rounded-md px-3 text-body text-ink placeholder:text-muted focus-visible:outline-none',
              isGoogleManagedEmail ? 'bg-subtle text-muted' : 'bg-surface',
              emailError ? 'border-2 border-error' : 'border border-border-strong focus:border-ink',
            )}
          />
          {isGoogleManagedEmail && (
            <p className="text-caption text-muted">{tDetails('emailGoogleManaged')}</p>
          )}
          {emailError && (
            <p id={`${emailId}-error`} role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{emailError}</span>
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor={cityId} className="block text-body-sm font-medium text-ink">
              {tDetails('cityLabel')}{' '}
              <span className="font-regular text-muted">{tDetails('cityOptional')}</span>
            </label>
            <input
              id={cityId}
              type="text"
              autoComplete="address-level2"
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                setSuccessMsg(null);
              }}
              onBlur={() => markTouched('city')}
              placeholder={tDetails('cityPlaceholder')}
              disabled={isSaving}
              aria-invalid={cityError !== undefined || undefined}
              aria-describedby={cityError ? `${cityId}-error` : undefined}
              className={cn(
                'min-h-11 w-full rounded-md bg-surface px-3 text-body text-ink placeholder:text-muted focus-visible:outline-none',
                cityError ? 'border-2 border-error' : 'border border-border-strong focus:border-ink',
              )}
            />
            {cityError && (
              <p id={`${cityId}-error`} role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{cityError}</span>
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor={pinId} className="block text-body-sm font-medium text-ink">
              {tDetails('pinCodeLabel')}{' '}
              <span className="font-regular text-muted">{tDetails('pinCodeOptional')}</span>
            </label>
            <input
              id={pinId}
              type="text"
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={6}
              value={pinCode}
              onChange={(e) => {
                setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                setSuccessMsg(null);
              }}
              onBlur={() => markTouched('pinCode')}
              placeholder={tDetails('pinCodePlaceholder')}
              disabled={isSaving}
              aria-invalid={pinError !== undefined || undefined}
              aria-describedby={pinError ? `${pinId}-error` : undefined}
              className={cn(
                'min-h-11 w-full rounded-md bg-surface px-3 text-body text-ink tabular placeholder:text-muted focus-visible:outline-none',
                pinError ? 'border-2 border-error' : 'border border-border-strong focus:border-ink',
              )}
            />
            {pinError && (
              <p id={`${pinId}-error`} role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{pinError}</span>
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Button type="submit" variant="primary" disabled={!isDirty} loading={isSaving}>
            {isSaving ? tCommon('saving') : tCommon('saveChanges')}
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={!isDirty || isSaving}
            onClick={handleCancel}
          >
            {tCommon('cancel')}
          </Button>
        </div>
      </form>
    </section>
  );
}
