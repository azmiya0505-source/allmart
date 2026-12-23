'use client';

import Link from 'next/link';
import { AlertCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '../../lib/cn';
import type { ContactPreference } from '../../lib/validators/listing';

export interface LocationSectionProps {
  city: string;
  pinCode: string;
  locality: string;
  contactPreference: ContactPreference;
  maskedPhone: string;
  policyAccepted: boolean;
  fieldErrors: Readonly<Record<string, string>>;
  onChangeCity: (value: string) => void;
  onChangePinCode: (value: string) => void;
  onChangeLocality: (value: string) => void;
  onChangeContactPreference: (value: ContactPreference) => void;
  onChangePolicyAccepted: (accepted: boolean) => void;
  onBlurField: (field: string) => void;
}

/**
 * Section 4: City, 6-digit PIN, optional locality, contact preference (masked phone),
 * and required Posting Rules confirmation checkbox.
 */
export function LocationSection({
  city,
  pinCode,
  locality,
  contactPreference,
  maskedPhone,
  policyAccepted,
  fieldErrors,
  onChangeCity,
  onChangePinCode,
  onChangeLocality,
  onChangeContactPreference,
  onChangePolicyAccepted,
  onBlurField,
}: LocationSectionProps) {
  const tLoc = useTranslations('sell.locationSection');

  return (
    <section
      id="section-location"
      aria-labelledby="sell-location-heading"
      className="space-y-5 rounded-md border border-border bg-surface p-4 tablet:p-6"
    >
      <h2 id="sell-location-heading" tabIndex={-1} className="text-h2 font-bold text-ink">
        {tLoc('heading')}
      </h2>

      <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="sell-city" className="block text-body-sm font-medium text-ink">
            {tLoc('cityLabel')}
          </label>
          <input
            id="sell-city"
            type="text"
            autoComplete="address-level2"
            value={city}
            onChange={(e) => onChangeCity(e.target.value)}
            onBlur={() => onBlurField('city')}
            placeholder={tLoc('cityPlaceholder')}
            aria-invalid={fieldErrors.city !== undefined || undefined}
            aria-describedby={fieldErrors.city ? 'sell-city-error' : undefined}
            className={cn(
              'min-h-11 w-full rounded-md bg-surface px-3 text-body text-ink placeholder:text-muted focus-visible:outline-none',
              fieldErrors.city
                ? 'border-2 border-error'
                : 'border border-border-strong focus:border-ink',
            )}
          />
          {fieldErrors.city && (
            <p id="sell-city-error" role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{fieldErrors.city}</span>
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="sell-pincode" className="block text-body-sm font-medium text-ink">
            {tLoc('pinCodeLabel')}
          </label>
          <input
            id="sell-pincode"
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={6}
            value={pinCode}
            onChange={(e) => onChangePinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            onBlur={() => onBlurField('pinCode')}
            placeholder={tLoc('pinCodePlaceholder')}
            aria-invalid={fieldErrors.pinCode !== undefined || undefined}
            aria-describedby={fieldErrors.pinCode ? 'sell-pincode-error' : undefined}
            className={cn(
              'min-h-11 w-full rounded-md bg-surface px-3 text-body text-ink tabular placeholder:text-muted focus-visible:outline-none',
              fieldErrors.pinCode
                ? 'border-2 border-error'
                : 'border border-border-strong focus:border-ink',
            )}
          />
          {fieldErrors.pinCode && (
            <p id="sell-pincode-error" role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{fieldErrors.pinCode}</span>
            </p>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="sell-locality" className="block text-body-sm font-medium text-ink">
          {tLoc('localityLabel')}
        </label>
        <input
          id="sell-locality"
          type="text"
          value={locality}
          onChange={(e) => onChangeLocality(e.target.value)}
          placeholder={tLoc('localityPlaceholder')}
          className="min-h-11 w-full rounded-md border border-border-strong bg-surface px-3 text-body text-ink placeholder:text-muted focus:border-ink focus-visible:outline-none"
        />
      </div>

      {/* Contact preference */}
      <fieldset className="space-y-2.5 border-t border-border pt-4">
        <legend className="text-h3 font-bold text-ink">{tLoc('contactHeading')}</legend>

        <label
          className={cn(
            'flex min-h-11 cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors duration-150',
            contactPreference === 'chat_only'
              ? 'border-2 border-primary bg-primary-subtle'
              : 'border-border bg-surface hover:bg-subtle',
          )}
        >
          <input
            type="radio"
            name="contactPreference"
            value="chat_only"
            checked={contactPreference === 'chat_only'}
            onChange={() => onChangeContactPreference('chat_only')}
            className="mt-1 size-4 accent-primary"
          />
          <div>
            <span className="block text-body-sm font-medium text-ink">
              {tLoc('contactChatOnly')}
            </span>
            <span className="block text-caption text-muted">{tLoc('contactChatOnlyHint')}</span>
          </div>
        </label>

        <label
          className={cn(
            'flex min-h-11 cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors duration-150',
            contactPreference === 'chat_and_phone'
              ? 'border-2 border-primary bg-primary-subtle'
              : 'border-border bg-surface hover:bg-subtle',
          )}
        >
          <input
            type="radio"
            name="contactPreference"
            value="chat_and_phone"
            checked={contactPreference === 'chat_and_phone'}
            onChange={() => onChangeContactPreference('chat_and_phone')}
            className="mt-1 size-4 accent-primary"
          />
          <div>
            <span className="block text-body-sm font-medium text-ink">
              {tLoc('contactChatAndPhone')}
            </span>
            <span className="block text-caption text-muted">
              {tLoc('contactPhoneMasked', { masked: maskedPhone })}
            </span>
          </div>
        </label>
      </fieldset>

      {/* Posting rules confirmation */}
      <div className="space-y-1.5 border-t border-border pt-4">
        <label className="flex min-h-11 cursor-pointer items-start gap-3 text-body-sm text-ink">
          <input
            id="sell-policy"
            type="checkbox"
            checked={policyAccepted}
            onChange={(e) => onChangePolicyAccepted(e.target.checked)}
            aria-invalid={fieldErrors.policyAccepted !== undefined || undefined}
            aria-describedby={fieldErrors.policyAccepted ? 'sell-policy-error' : undefined}
            className="mt-0.5 size-5 shrink-0 accent-primary"
          />
          <span>
            {tLoc('policyPrefix')}{' '}
            <Link
              href="/terms"
              className="font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
            >
              {tLoc('postingRulesLink')}
            </Link>{' '}
            {tLoc('policyMiddle')}{' '}
            <Link
              href="/safety"
              className="font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
            >
              {tLoc('safetyLink')}
            </Link>
            .
          </span>
        </label>
        {fieldErrors.policyAccepted && (
          <p id="sell-policy-error" role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{fieldErrors.policyAccepted}</span>
          </p>
        )}
      </div>
    </section>
  );
}
