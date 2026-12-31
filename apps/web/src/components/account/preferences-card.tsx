'use client';

import { useId, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { LOCALE_OPTIONS, resolveLocale, type AppLocale } from '../../i18n/config';
import type { SafeAccountProfile } from '../../lib/auth/user-store';
import { cn } from '../../lib/cn';
import { Button } from '../ui/button';

export interface PreferencesCardProps {
  profile: SafeAccountProfile;
  onUpdated: (next: SafeAccountProfile) => void;
}

/**
 * Privacy & preferences card: language selector (saved on account & cookie),
 * phone visibility toggle (default off), and notification checkboxes (mock save).
 */
export function PreferencesCard({ profile, onUpdated }: PreferencesCardProps) {
  const router = useRouter();
  const activeLocale = resolveLocale(useLocale()) ?? profile.preferences.locale;
  const tPref = useTranslations('account.profile.preferences');
  const tCommon = useTranslations('account.common');

  const langId = useId();
  const [locale, setLocale] = useState<AppLocale>(activeLocale);
  const [showPhoneToBuyers, setShowPhoneToBuyers] = useState(
    profile.preferences.showPhoneToBuyers,
  );
  const [notifyMessages, setNotifyMessages] = useState(profile.preferences.notifyMessages);
  const [notifyOffers, setNotifyOffers] = useState(profile.preferences.notifyOffers);
  const [notifyTips, setNotifyTips] = useState(profile.preferences.notifyTips);

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving) return;

    setIsSaving(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const response = await fetch('/api/account/preferences', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locale,
          showPhoneToBuyers,
          notifyMessages,
          notifyOffers,
          notifyTips,
        }),
      });

      if (response.status === 401) {
        router.replace('/login?callbackUrl=%2Faccount%2Fprofile');
        return;
      }

      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
        profile?: SafeAccountProfile;
      };

      if (!response.ok || !data.ok || !data.profile) {
        setError(data.message ?? tCommon('genericError'));
        return;
      }

      onUpdated(data.profile);
      setSuccessMsg(tPref('saveSuccess'));
      router.refresh();
    } catch {
      setError(tCommon('networkError'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section
      aria-labelledby="preferences-card-heading"
      className="rounded-md border border-border bg-surface p-4 tablet:p-6"
    >
      <h2 id="preferences-card-heading" className="text-h2 font-bold text-ink">
        {tPref('heading')}
      </h2>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-md border border-error bg-error-subtle px-3 py-2.5 text-body-sm text-error"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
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

      <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-5">
        <div className="max-w-xs space-y-1.5">
          <label htmlFor={langId} className="block text-body-sm font-medium text-ink">
            {tPref('languageLabel')}
          </label>
          <select
            id={langId}
            value={locale}
            onChange={(e) => {
              const next = resolveLocale(e.target.value);
              if (next) {
                setLocale(next);
                setSuccessMsg(null);
              }
            }}
            disabled={isSaving}
            className="min-h-11 w-full rounded-md border border-border-strong bg-surface px-3 text-body text-ink focus:border-ink focus-visible:outline-none"
          >
            {LOCALE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code} lang={opt.code}>
                {opt.nativeLabel}
              </option>
            ))}
          </select>
        </div>

        {/* Accessible switch toggle */}
        <div className="flex items-start justify-between gap-4 border-t border-border pt-4">
          <div>
            <p className="text-body-sm font-medium text-ink">{tPref('showPhoneLabel')}</p>
            <p className="mt-0.5 text-caption text-muted">{tPref('showPhoneHint')}</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={showPhoneToBuyers}
            aria-label={tPref('showPhoneLabel')}
            disabled={isSaving}
            onClick={() => {
              setShowPhoneToBuyers((prev) => !prev);
              setSuccessMsg(null);
            }}
            className={cn(
              'relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-150',
              showPhoneToBuyers
                ? 'border-primary bg-primary'
                : 'border-border-strong bg-subtle',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'inline-block size-5 rounded-full bg-surface shadow-elev-1 transition-transform duration-150',
                showPhoneToBuyers ? 'translate-x-6' : 'translate-x-1',
              )}
            />
          </button>
        </div>

        {/* Notification checkboxes */}
        <fieldset className="space-y-2 border-t border-border pt-4">
          <legend className="text-body-sm font-bold text-ink">
            {tPref('notificationsHeading')}
          </legend>

          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-body-sm text-ink">
            <input
              type="checkbox"
              checked={notifyMessages}
              disabled={isSaving}
              onChange={(e) => {
                setNotifyMessages(e.target.checked);
                setSuccessMsg(null);
              }}
              className="size-5 accent-primary"
            />
            <span>{tPref('notifyMessagesLabel')}</span>
          </label>

          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-body-sm text-ink">
            <input
              type="checkbox"
              checked={notifyOffers}
              disabled={isSaving}
              onChange={(e) => {
                setNotifyOffers(e.target.checked);
                setSuccessMsg(null);
              }}
              className="size-5 accent-primary"
            />
            <span>{tPref('notifyOffersLabel')}</span>
          </label>

          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-body-sm text-ink">
            <input
              type="checkbox"
              checked={notifyTips}
              disabled={isSaving}
              onChange={(e) => {
                setNotifyTips(e.target.checked);
                setSuccessMsg(null);
              }}
              className="size-5 accent-primary"
            />
            <span>{tPref('notifyTipsLabel')}</span>
          </label>
        </fieldset>

        <Button type="submit" variant="primary" loading={isSaving}>
          {isSaving ? tPref('saving') : tPref('saveButton')}
        </Button>
      </form>
    </section>
  );
}
