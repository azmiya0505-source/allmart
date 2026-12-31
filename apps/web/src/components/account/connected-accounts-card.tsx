'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import * as Dialog from '@radix-ui/react-dialog';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import type { SafeAccountProfile } from '../../lib/auth/user-store';
import { Button } from '../ui/button';

export interface ConnectedAccountsCardProps {
  profile: SafeAccountProfile;
  onUpdated: (next: SafeAccountProfile) => void;
}

/**
 * Connected accounts card showing Google status and safe Disconnect flow
 * (blocked when no password is set so the user cannot lock themselves out).
 */
export function ConnectedAccountsCard({ profile, onUpdated }: ConnectedAccountsCardProps) {
  const router = useRouter();
  const tConn = useTranslations('account.profile.connectedAccounts');
  const tCommon = useTranslations('account.common');

  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleDisconnect = async () => {
    if (isDisconnecting || !profile.hasPassword) return;
    setIsDisconnecting(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const response = await fetch('/api/account', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'disconnect_google' }),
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
        setIsConfirmOpen(false);
        return;
      }

      onUpdated(data.profile);
      setIsConfirmOpen(false);
      setSuccessMsg(tConn('disconnectedSuccess'));
      router.refresh();
    } catch {
      setError(tCommon('networkError'));
      setIsConfirmOpen(false);
    } finally {
      setIsDisconnecting(false);
    }
  };

  return (
    <section
      aria-labelledby="connected-accounts-heading"
      className="rounded-md border border-border bg-surface p-4 tablet:p-6"
    >
      <h2 id="connected-accounts-heading" className="text-h2 font-bold text-ink">
        {tConn('heading')}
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

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-md border border-border p-3.5">
        <div className="flex items-center gap-3">
          {profile.googleConnected && profile.avatarUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element -- OAuth avatar */
            <img
              src={profile.avatarUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="size-9 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span
              aria-hidden="true"
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-subtle text-body-sm font-bold text-ink"
            >
              G
            </span>
          )}
          <div>
            <p className="text-body-sm font-bold text-ink">{tConn('googleTitle')}</p>
            <p className="text-caption text-muted">
              {profile.googleConnected && profile.googleEmailMasked
                ? tConn('connectedAs', { email: profile.googleEmailMasked })
                : tConn('notConnected')}
            </p>
          </div>
        </div>

        {profile.googleConnected && (
          <div className="flex flex-col items-end gap-1">
            <Button
              variant="secondary"
              size="md"
              disabled={!profile.hasPassword}
              onClick={() => setIsConfirmOpen(true)}
            >
              {tConn('disconnectButton')}
            </Button>
            {!profile.hasPassword && (
              <p className="text-caption text-muted">{tConn('disconnectDisabledHint')}</p>
            )}
          </div>
        )}
      </div>

      <Dialog.Root open={isConfirmOpen} onOpenChange={setIsConfirmOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-backdrop bg-ink/50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-overlay w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-md border border-border bg-surface p-5 shadow-elev-2 focus:outline-none">
            <Dialog.Title className="text-h3 font-bold text-ink">
              {tConn('confirmTitle')}
            </Dialog.Title>
            <Dialog.Description className="mt-2 text-body-sm text-muted">
              {tConn('confirmDetail')}
            </Dialog.Description>
            <div className="mt-5 flex flex-col-reverse gap-2 tablet:flex-row tablet:justify-end">
              <Button
                variant="secondary"
                disabled={isDisconnecting}
                onClick={() => setIsConfirmOpen(false)}
              >
                {tCommon('cancel')}
              </Button>
              <Button
                variant="destructive"
                loading={isDisconnecting}
                onClick={() => void handleDisconnect()}
              >
                {isDisconnecting ? tConn('disconnecting') : tConn('confirmAction')}
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}
