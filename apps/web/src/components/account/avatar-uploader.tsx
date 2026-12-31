'use client';

import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { AlertCircle, Camera, CheckCircle2, Trash2 } from 'lucide-react';
import {
  processAvatarImageFile,
  type ImageValidationErrorCode,
} from '../../lib/uploads/process-image';
import { Button } from '../ui/button';

export interface AvatarUploaderProps {
  currentAvatarUrl: string | null;
  onUpdated: (nextAvatarUrl: string | null) => void;
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('READ_FAILED'));
      }
    };
    reader.onerror = () => reject(new Error('READ_FAILED'));
    reader.readAsDataURL(file);
  });
}

/**
 * Profile avatar picker with square center-crop, canvas re-encoding (max 512px, EXIF/GPS stripped),
 * preview-before-save, Remove option, and object URL cleanup on unmount.
 * TODO: Swap mock data URL POST with Cloudinary signed upload (`uploads/<userId>/`).
 */
export function AvatarUploader({ currentAvatarUrl, onUpdated }: AvatarUploaderProps) {
  const router = useRouter();
  const tCard = useTranslations('account.profile.headerCard');
  const tCommon = useTranslations('account.common');

  const inputRef = useRef<HTMLInputElement>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const previewUrlRef = useRef(previewUrl);
  previewUrlRef.current = previewUrl;

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const clearPending = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPendingFile(null);
    setPreviewUrl(null);
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const mapPhotoError = (code: ImageValidationErrorCode): string => {
    if (code === 'invalidType' || code === 'fileEmpty' || code === 'fileTooLarge' || code === 'dimensionsTooSmall' || code === 'corruptImage' || code === 'duplicateFile') {
      return tCard(`photoErrors.${code}`);
    }
    return tCard('photoErrors.corruptImage');
  };

  const handleFileSelect = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setError(null);
    setStatusMessage(null);

    const processed = await processAvatarImageFile(file);
    if (!processed.ok) {
      setError(mapPhotoError(processed.error));
      if (inputRef.current) inputRef.current.value = '';
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPendingFile(processed.result.file);
    setPreviewUrl(processed.result.previewUrl);
  };

  const handleSavePhoto = async () => {
    if (!pendingFile || isSaving) return;
    setIsSaving(true);
    setError(null);
    setStatusMessage(null);

    try {
      const dataUrl = await fileToDataUrl(pendingFile);
      const response = await fetch('/api/account/avatar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatarUrl: dataUrl }),
      });

      if (response.status === 401) {
        router.replace('/login?callbackUrl=%2Faccount%2Fprofile');
        return;
      }

      const data = (await response.json()) as { ok?: boolean; message?: string };
      if (!response.ok || !data.ok) {
        setError(data.message ?? tCommon('genericError'));
        return;
      }

      clearPending();
      onUpdated(dataUrl);
      setStatusMessage(tCard('photoSaved'));
      router.refresh();
    } catch {
      setError(tCommon('networkError'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemovePhoto = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setError(null);
    setStatusMessage(null);

    try {
      const response = await fetch('/api/account/avatar', { method: 'DELETE' });
      if (response.status === 401) {
        router.replace('/login?callbackUrl=%2Faccount%2Fprofile');
        return;
      }

      const data = (await response.json()) as { ok?: boolean; message?: string };
      if (!response.ok || !data.ok) {
        setError(data.message ?? tCommon('genericError'));
        return;
      }

      clearPending();
      onUpdated(null);
      setStatusMessage(tCard('photoRemoved'));
      router.refresh();
    } catch {
      setError(tCommon('networkError'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-2.5">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => void handleFileSelect(e)}
        className="sr-only"
        aria-label={tCard('changePhoto')}
      />

      {previewUrl && (
        <div className="flex items-center gap-3 rounded-md border border-border bg-subtle p-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element -- local blob object URL preview */}
          <img
            src={previewUrl}
            alt=""
            className="size-14 shrink-0 rounded-full object-cover"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              size="sm"
              loading={isSaving}
              onClick={() => void handleSavePhoto()}
            >
              {isSaving ? tCard('savingPhoto') : tCard('savePhoto')}
            </Button>
            <Button variant="secondary" size="sm" disabled={isSaving} onClick={clearPending}>
              {tCommon('cancel')}
            </Button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          size="md"
          disabled={isSaving}
          onClick={() => inputRef.current?.click()}
        >
          <Camera className="size-4" aria-hidden="true" />
          <span>{tCard('changePhoto')}</span>
        </Button>

        {currentAvatarUrl && !previewUrl && (
          <Button
            variant="tertiary"
            size="md"
            disabled={isSaving}
            onClick={() => void handleRemovePhoto()}
            className="text-error hover:bg-error-subtle"
          >
            <Trash2 className="size-4" aria-hidden="true" />
            <span>{tCard('removePhoto')}</span>
          </Button>
        )}
      </div>

      <p className="text-caption text-muted">{tCard('photoHelper')}</p>

      {error && (
        <p role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}

      {statusMessage && (
        <p role="status" aria-live="polite" className="flex items-center gap-1.5 text-body-sm text-success">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          <span>{statusMessage}</span>
        </p>
      )}
    </div>
  );
}
