'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { LoginMethod } from '../../lib/auth/user-store';
import { getInitials } from '../../lib/auth/mask';
import { AvatarUploader } from './avatar-uploader';

export interface ProfileHeaderCardProps {
  fullName: string;
  avatarUrl: string | null;
  memberSince: string;
  loginMethods: readonly LoginMethod[];
  onAvatarChange: (nextAvatarUrl: string | null) => void;
}

/**
 * Profile header card showing big avatar/initials, full name, localized Member Since date,
 * login method badges, and the avatar crop/upload control.
 */
export function ProfileHeaderCard({
  fullName,
  avatarUrl,
  memberSince,
  loginMethods,
  onAvatarChange,
}: ProfileHeaderCardProps) {
  const locale = useLocale();
  const tCard = useTranslations('account.profile.headerCard');
  const [imgError, setImgError] = useState(false);

  const resolvedLocale = locale === 'hi' ? 'hi-IN' : locale === 'kn' ? 'kn-IN' : 'en-IN';
  const formattedDate = new Intl.DateTimeFormat(resolvedLocale, {
    month: 'long',
    year: 'numeric',
  }).format(new Date(memberSince));

  const initials = getInitials(fullName);
  const showImage = Boolean(avatarUrl) && !imgError;

  return (
    <section
      aria-labelledby="profile-header-name"
      className="rounded-md border border-border bg-surface p-4 tablet:p-6"
    >
      <div className="flex flex-col gap-4 tablet:flex-row tablet:items-start tablet:gap-5">
        {showImage ? (
          /* eslint-disable-next-line @next/next/no-img-element -- local/OAuth avatar preview */
          <img
            src={avatarUrl ?? ''}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="size-20 shrink-0 rounded-full border border-border object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="inline-flex size-20 shrink-0 items-center justify-center rounded-full border border-border bg-primary-subtle text-h1 font-bold text-primary"
          >
            {initials}
          </span>
        )}

        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <h2 id="profile-header-name" className="truncate text-h2 font-bold text-ink">
              {fullName}
            </h2>
            <p className="mt-0.5 text-body-sm text-muted">
              {tCard('memberSince', { date: formattedDate })}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {loginMethods.includes('password') && (
              <span className="inline-flex min-h-6 items-center rounded-sm bg-subtle px-2.5 py-0.5 text-caption font-medium text-ink">
                {tCard('loginMethodPassword')}
              </span>
            )}
            {loginMethods.includes('google') && (
              <span className="inline-flex min-h-6 items-center rounded-sm bg-info-subtle px-2.5 py-0.5 text-caption font-medium text-info">
                {tCard('loginMethodGoogle')}
              </span>
            )}
          </div>

          <AvatarUploader
            currentAvatarUrl={avatarUrl}
            onUpdated={(next) => {
              setImgError(false);
              onAvatarChange(next);
            }}
          />
        </div>
      </div>
    </section>
  );
}
