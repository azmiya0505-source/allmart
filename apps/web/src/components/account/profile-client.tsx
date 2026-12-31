'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { SafeAccountProfile } from '../../lib/auth/user-store';
import { ChangePasswordForm } from './change-password-form';
import { ConnectedAccountsCard } from './connected-accounts-card';
import { DangerZoneCard } from './danger-zone-card';
import { PersonalDetailsForm } from './personal-details-form';
import { PreferencesCard } from './preferences-card';
import { ProfileHeaderCard } from './profile-header-card';

export interface ProfileClientProps {
  initialProfile: SafeAccountProfile;
}

/**
 * Coordinates the 6 independent Profile page cards around the server-loaded `SafeAccountProfile`.
 */
export function ProfileClient({ initialProfile }: ProfileClientProps) {
  const tProfile = useTranslations('account.profile');
  const [profile, setProfile] = useState<SafeAccountProfile>(initialProfile);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-h1 font-bold text-ink">{tProfile('heading')}</h1>
        <p className="mt-1 text-body-sm text-muted">{tProfile('subtitle')}</p>
      </header>

      <ProfileHeaderCard
        fullName={profile.fullName}
        avatarUrl={profile.avatarUrl}
        memberSince={profile.memberSince}
        loginMethods={profile.loginMethods}
        onAvatarChange={(nextAvatarUrl) =>
          setProfile((prev) => ({ ...prev, avatarUrl: nextAvatarUrl }))
        }
      />

      <PersonalDetailsForm profile={profile} onUpdated={setProfile} />

      <ChangePasswordForm profile={profile} onUpdated={setProfile} />

      <ConnectedAccountsCard profile={profile} onUpdated={setProfile} />

      <PreferencesCard profile={profile} onUpdated={setProfile} />

      <DangerZoneCard hasPassword={profile.hasPassword} />
    </div>
  );
}
