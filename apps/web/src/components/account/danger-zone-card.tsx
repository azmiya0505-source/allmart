'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import * as Dialog from '@radix-ui/react-dialog';
import { AlertCircle } from 'lucide-react';
import { Button } from '../ui/button';
import { DeleteAccountDialog } from './delete-account-dialog';

export interface DangerZoneCardProps {
  hasPassword: boolean;
}

/**
 * Danger zone card: "Log out of all devices" and "Delete my account" with accessible confirmation dialogs.
 */
export function DangerZoneCard({ hasPassword }: DangerZoneCardProps) {
  const router = useRouter();
  const tDanger = useTranslations('account.profile.dangerZone');
  const tCommon = useTranslations('account.common');

  const [isRevokeOpen, setIsRevokeOpen] = useState(false);
  const [isRevoking, setIsRevoking] = useState(false);
  const [revokeError, setRevokeError] = useState<string | null>(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const handleRevokeAll = async () => {
    if (isRevoking) return;
    setIsRevoking(true);
    setRevokeError(null);

    try {
      const response = await fetch('/api/account/sessions/revoke-all', {
        method: 'POST',
      });

      if (response.status === 401) {
        router.replace('/login');
        router.refresh();
        return;
      }

      if (!response.ok) {
        const data = (await response.json()) as { message?: string };
        setRevokeError(data.message ?? tCommon('genericError'));
        setIsRevokeOpen(false);
        return;
      }

      setIsRevokeOpen(false);
      router.push('/login');
      router.refresh();
    } catch {
      setRevokeError(tCommon('networkError'));
      setIsRevokeOpen(false);
    } finally {
      setIsRevoking(false);
    }
  };

  return (
    <section
      aria-labelledby="danger-zone-heading"
      className="rounded-md border border-error bg-surface p-4 tablet:p-6"
    >
      <h2 id="danger-zone-heading" className="text-h2 font-bold text-error">
        {tDanger('heading')}
      </h2>

      {revokeError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-md border border-error bg-error-subtle px-3 py-2.5 text-body-sm text-error"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{revokeError}</span>
        </div>
      )}

      <div className="mt-4 divide-y divide-border">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4">
          <div className="min-w-0 flex-1">
            <p className="text-body-sm font-bold text-ink">{tDanger('revokeTitle')}</p>
            <p className="mt-0.5 text-caption text-muted">{tDanger('revokeDescription')}</p>
          </div>
          <Button variant="secondary" onClick={() => setIsRevokeOpen(true)}>
            {tDanger('revokeButton')}
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-4">
          <div className="min-w-0 flex-1">
            <p className="text-body-sm font-bold text-ink">{tDanger('deleteTitle')}</p>
            <p className="mt-0.5 text-caption text-muted">{tDanger('deleteDescription')}</p>
          </div>
          <Button variant="destructive" onClick={() => setIsDeleteOpen(true)}>
            {tDanger('deleteButton')}
          </Button>
        </div>
      </div>

      {/* Confirm revoke all sessions */}
      <Dialog.Root open={isRevokeOpen} onOpenChange={setIsRevokeOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-backdrop bg-ink/50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-overlay w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-md border border-border bg-surface p-5 shadow-elev-2 focus:outline-none">
            <Dialog.Title className="text-h3 font-bold text-ink">
              {tDanger('revokeConfirmTitle')}
            </Dialog.Title>
            <Dialog.Description className="mt-2 text-body-sm text-muted">
              {tDanger('revokeConfirmDetail')}
            </Dialog.Description>
            <div className="mt-5 flex flex-col-reverse gap-2 tablet:flex-row tablet:justify-end">
              <Button
                variant="secondary"
                disabled={isRevoking}
                onClick={() => setIsRevokeOpen(false)}
              >
                {tCommon('cancel')}
              </Button>
              <Button
                variant="destructive"
                loading={isRevoking}
                onClick={() => void handleRevokeAll()}
              >
                {isRevoking ? tDanger('revoking') : tDanger('revokeConfirmAction')}
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <DeleteAccountDialog
        isOpen={isDeleteOpen}
        hasPassword={hasPassword}
        onClose={() => setIsDeleteOpen(false)}
      />
    </section>
  );
}
