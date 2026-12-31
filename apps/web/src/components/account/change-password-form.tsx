'use client';

import { useId, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import type { SafeAccountProfile } from '../../lib/auth/user-store';
import {
  validateChangePasswordForm,
  type AccountErrorCode,
} from '../../lib/validators/account';
import { PasswordField } from '../auth/password-field';
import { Button } from '../ui/button';

export interface ChangePasswordFormProps {
  profile: SafeAccountProfile;
  onUpdated: (next: SafeAccountProfile) => void;
}

/**
 * Security card: supports both "Change password" (for password accounts) and
 * "Set a password" (for Google-only accounts), reusing `PasswordField` with strength meter.
 */
export function ChangePasswordForm({ profile, onUpdated }: ChangePasswordFormProps) {
  const router = useRouter();
  const tSecurity = useTranslations('account.profile.security');
  const tErrors = useTranslations('account.profile.errors');
  const tCommon = useTranslations('account.common');

  const baseId = useId();
  const currentId = `${baseId}-current`;
  const newId = `${baseId}-new`;
  const confirmId = `${baseId}-confirm`;

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [touched, setTouched] = useState<ReadonlySet<string>>(() => new Set());
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [serverCurrentError, setServerCurrentError] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validation = validateChangePasswordForm({
    hasPassword: profile.hasPassword,
    currentPassword,
    newPassword,
    confirmPassword,
    ...(profile.email ? { email: profile.email } : {}),
    ...(profile.mobile ? { mobile: profile.mobile } : {}),
  });

  const getFieldError = (field: string): string | undefined => {
    if (field === 'currentPassword' && serverCurrentError) {
      return serverCurrentError;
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

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    setHasSubmitted(true);
    setBannerError(null);
    setServerCurrentError(null);
    setSuccessMsg(null);

    if (!validation.isValid) {
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/account/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        code?: string;
        message?: string;
        profile?: SafeAccountProfile;
      };

      if (response.status === 401 && data.code === 'UNAUTHENTICATED') {
        router.replace('/login?callbackUrl=%2Faccount%2Fprofile');
        return;
      }

      if (!response.ok || !data.ok || !data.profile) {
        if (response.status === 401 && data.code === 'INVALID_CREDENTIALS') {
          setServerCurrentError(tSecurity('currentPasswordIncorrect'));
          setCurrentPassword('');
          return;
        }
        if (response.status === 429) {
          setBannerError(tCommon('rateLimitError'));
          return;
        }
        setBannerError(data.message ?? tCommon('genericError'));
        return;
      }

      const wasSettingPassword = !profile.hasPassword;
      onUpdated(data.profile);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setHasSubmitted(false);
      setTouched(new Set());
      setSuccessMsg(
        wasSettingPassword ? tSecurity('passwordSet') : tSecurity('passwordUpdated'),
      );
      router.refresh();
    } catch {
      setBannerError(tCommon('networkError'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      aria-labelledby="security-card-heading"
      className="rounded-md border border-border bg-surface p-4 tablet:p-6"
    >
      <h2 id="security-card-heading" className="text-h2 font-bold text-ink">
        {tSecurity('heading')}
      </h2>
      <p className="mt-1 text-body-sm font-medium text-muted">
        {profile.hasPassword
          ? tSecurity('changePasswordHeading')
          : tSecurity('setPasswordSubtitle')}
      </p>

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
        {profile.hasPassword && (
          <PasswordField
            id={currentId}
            name="currentPassword"
            label={tSecurity('currentPasswordLabel')}
            value={currentPassword}
            onChange={(e) => {
              setCurrentPassword(e.target.value);
              setServerCurrentError(null);
              setSuccessMsg(null);
            }}
            onBlur={() => markTouched('currentPassword')}
            placeholder={tSecurity('currentPasswordPlaceholder')}
            error={getFieldError('currentPassword')}
            autoComplete="current-password"
            disabled={isSubmitting}
          />
        )}

        <PasswordField
          id={newId}
          name="newPassword"
          label={tSecurity('newPasswordLabel')}
          value={newPassword}
          onChange={(e) => {
            setNewPassword(e.target.value);
            setSuccessMsg(null);
          }}
          onBlur={() => markTouched('newPassword')}
          placeholder={tSecurity('newPasswordPlaceholder')}
          helperText={tSecurity('passwordRulesHelper')}
          error={getFieldError('newPassword')}
          autoComplete="new-password"
          disabled={isSubmitting}
          showStrength
        />

        <PasswordField
          id={confirmId}
          name="confirmPassword"
          label={tSecurity('confirmPasswordLabel')}
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            setSuccessMsg(null);
          }}
          onBlur={() => markTouched('confirmPassword')}
          placeholder={tSecurity('confirmPasswordPlaceholder')}
          error={getFieldError('confirmPassword')}
          autoComplete="new-password"
          disabled={isSubmitting}
        />

        {profile.hasPassword && (
          <p className="text-caption text-muted">{tSecurity('forgotNote')}</p>
        )}

        <div className="pt-1">
          <Button type="submit" variant="primary" loading={isSubmitting}>
            {isSubmitting
              ? tSecurity('updatingPassword')
              : profile.hasPassword
                ? tSecurity('changePasswordButton')
                : tSecurity('setPasswordButton')}
          </Button>
        </div>
      </form>
    </section>
  );
}
