'use client';

import { useId, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import * as Dialog from '@radix-ui/react-dialog';
import { AlertCircle } from 'lucide-react';
import { cn } from '../../lib/cn';
import { validateDeleteConfirmation } from '../../lib/validators/account';
import { PasswordField } from '../auth/password-field';
import { Button } from '../ui/button';

export interface DeleteAccountDialogProps {
  isOpen: boolean;
  hasPassword: boolean;
  onClose: () => void;
}

/**
 * Accessible confirmation modal for soft-deleting an account.
 * Requires typing DELETE (and current password if set).
 */
export function DeleteAccountDialog({
  isOpen,
  hasPassword,
  onClose,
}: DeleteAccountDialogProps) {
  const router = useRouter();
  const tDanger = useTranslations('account.profile.dangerZone');
  const tSecurity = useTranslations('account.profile.security');
  const tErrors = useTranslations('account.profile.errors');
  const tCommon = useTranslations('account.common');

  const wordId = useId();
  const [confirmWord, setConfirmWord] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const resetAndClose = () => {
    setConfirmWord('');
    setCurrentPassword('');
    setFieldErrors({});
    setBannerError(null);
    setIsDeleting(false);
    onClose();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isDeleting) return;

    setBannerError(null);
    const validation = validateDeleteConfirmation(confirmWord, hasPassword, currentPassword);
    if (!validation.isValid) {
      const mapped: Record<string, string> = {};
      for (const [k, code] of Object.entries(validation.fieldErrors)) {
        mapped[k] = tErrors(code);
      }
      setFieldErrors(mapped);
      return;
    }

    setFieldErrors({});
    setIsDeleting(true);

    try {
      const response = await fetch('/api/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmWord, currentPassword }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        code?: string;
        message?: string;
      };

      if (response.status === 401 && data.code === 'UNAUTHENTICATED') {
        router.replace('/login?callbackUrl=%2Faccount%2Fprofile');
        return;
      }

      if (!response.ok || !data.ok) {
        if (response.status === 401 && data.code === 'INVALID_CREDENTIALS') {
          setFieldErrors({ currentPassword: tSecurity('currentPasswordIncorrect') });
          setCurrentPassword('');
          return;
        }
        setBannerError(data.message ?? tCommon('genericError'));
        return;
      }

      resetAndClose();
      router.push('/?accountDeleted=1');
      router.refresh();
    } catch {
      setBannerError(tCommon('networkError'));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Dialog.Root open={isOpen} onOpenChange={(open) => !open && resetAndClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-backdrop bg-ink/50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-overlay w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-md border border-border bg-surface p-5 shadow-elev-2 focus:outline-none">
          <Dialog.Title className="text-h2 font-bold text-ink">
            {tDanger('deleteDialogTitle')}
          </Dialog.Title>
          <Dialog.Description className="mt-2 text-body-sm font-medium text-error">
            {tDanger('deleteDialogWarning')}
          </Dialog.Description>

          <ul className="mt-2 list-disc space-y-1 pl-5 text-body-sm text-muted">
            <li>{tDanger('deleteBulletListings')}</li>
            <li>{tDanger('deleteBulletChats')}</li>
            <li>{tDanger('deleteBulletData')}</li>
          </ul>

          {bannerError && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-md border border-error bg-error-subtle px-3 py-2.5 text-body-sm text-error"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{bannerError}</span>
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor={wordId} className="block text-body-sm font-medium text-ink">
                {tDanger('deleteTypeWordLabel')}
              </label>
              <input
                id={wordId}
                type="text"
                value={confirmWord}
                onChange={(e) => {
                  setConfirmWord(e.target.value);
                  setFieldErrors((prev) => {
                    const next = { ...prev };
                    delete next.confirmWord;
                    return next;
                  });
                }}
                placeholder={tDanger('deleteTypeWordPlaceholder')}
                disabled={isDeleting}
                aria-invalid={fieldErrors.confirmWord !== undefined || undefined}
                className={cn(
                  'min-h-11 w-full rounded-md bg-surface px-3 text-body text-ink focus-visible:outline-none',
                  fieldErrors.confirmWord
                    ? 'border-2 border-error'
                    : 'border border-border-strong focus:border-ink',
                )}
              />
              {fieldErrors.confirmWord && (
                <p role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>{fieldErrors.confirmWord}</span>
                </p>
              )}
            </div>

            {hasPassword && (
              <PasswordField
                name="deleteCurrentPassword"
                label={tDanger('deletePasswordLabel')}
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  setFieldErrors((prev) => {
                    const next = { ...prev };
                    delete next.currentPassword;
                    return next;
                  });
                }}
                error={fieldErrors.currentPassword}
                autoComplete="current-password"
                disabled={isDeleting}
              />
            )}

            <div className="flex flex-col-reverse gap-2 pt-1 tablet:flex-row tablet:justify-end">
              <Button variant="secondary" disabled={isDeleting} onClick={resetAndClose}>
                {tCommon('cancel')}
              </Button>
              <Button type="submit" variant="destructive" loading={isDeleting}>
                {isDeleting ? tDanger('deleting') : tDanger('deleteConfirmAction')}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
