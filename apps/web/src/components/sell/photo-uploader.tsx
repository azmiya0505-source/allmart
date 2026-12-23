'use client';

import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { AlertCircle, ImagePlus, ShieldCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '../../lib/cn';
import {
  isCategoryPhotosOptional,
  type ListingCategoryId,
} from '../../lib/categories/attributes';
import {
  processListingImageFile,
  type ImageValidationErrorCode,
} from '../../lib/uploads/process-image';
import { LISTING_MAX_IMAGES } from '../../lib/validators/listing';
import { Button } from '../ui/button';
import { PhotoThumb, type SellPhotoItem } from './photo-thumb';

export interface PhotoUploaderProps {
  category: ListingCategoryId | '';
  photos: readonly SellPhotoItem[];
  error?: string | undefined;
  onChangePhotos: (next: readonly SellPhotoItem[]) => void;
}

/**
 * Keyboard-accessible photo uploader (max 8 images, JPG/PNG/WebP, 5 MB, min 400x400,
 * canvas re-encode to strip EXIF/GPS, reorderable thumbnails, and object URL cleanup).
 */
export function PhotoUploader({
  category,
  photos,
  error,
  onChangePhotos,
}: PhotoUploaderProps) {
  const tPhotos = useTranslations('sell.photosSection');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const photosRef = useRef(photos);
  photosRef.current = photos;

  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [fileErrors, setFileErrors] = useState<readonly string[]>([]);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  // Revoke any remaining object URLs on unmount
  useEffect(() => {
    return () => {
      for (const item of photosRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const isOptional = category !== '' && isCategoryPhotosOptional(category);

  const mapImageError = (fileName: string, code: ImageValidationErrorCode): string => {
    return tPhotos(`errors.${code}`, { name: fileName });
  };

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const nextErrors: string[] = [];
    const current = [...photos];
    const fingerprints = new Set(current.map((p) => p.fingerprint));

    for (const file of Array.from(fileList)) {
      if (current.length >= LISTING_MAX_IMAGES) {
        nextErrors.push(tPhotos('errors.maxCount', { max: LISTING_MAX_IMAGES }));
        break;
      }

      const processed = await processListingImageFile(file, fingerprints);
      if (!processed.ok) {
        nextErrors.push(mapImageError(file.name, processed.error));
        continue;
      }

      fingerprints.add(processed.result.fingerprint);
      current.push(processed.result);
    }

    setFileErrors(nextErrors);
    onChangePhotos(current);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    void handleFiles(event.target.files);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDraggingOver(false);
    void handleFiles(event.dataTransfer.files);
  };

  const handleRemove = (id: string) => {
    const target = photos.find((p) => p.id === id);
    if (target) {
      URL.revokeObjectURL(target.previewUrl);
    }
    onChangePhotos(photos.filter((p) => p.id !== id));
  };

  const reorder = (from: number, to: number) => {
    if (from === to || to < 0 || to >= photos.length) return;
    const next = [...photos];
    const [moved] = next.splice(from, 1);
    if (moved) {
      next.splice(to, 0, moved);
      onChangePhotos(next);
    }
  };

  return (
    <section
      id="section-photos"
      aria-labelledby="sell-photos-heading"
      className="rounded-md border border-border bg-surface p-4 tablet:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="sell-photos-heading" tabIndex={-1} className="text-h2 font-bold text-ink">
            {tPhotos('heading')}
          </h2>
          <p className="mt-1 text-body-sm text-muted">
            {isOptional ? tPhotos('optionalNote') : tPhotos('requiredNote')}
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-sm bg-success-subtle px-2.5 py-1 text-caption font-medium text-success">
          <ShieldCheck className="size-3.5 shrink-0" aria-hidden="true" />
          <span>{tPhotos('privacyNote')}</span>
        </span>
      </div>

      {/* Dropzone */}
      {photos.length < LISTING_MAX_IMAGES && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingOver(true);
          }}
          onDragLeave={() => setIsDraggingOver(false)}
          onDrop={handleDrop}
          className={cn(
            'mt-4 flex flex-col items-center justify-center rounded-md border-2 border-dashed p-6 text-center transition-colors duration-150',
            isDraggingOver
              ? 'border-primary bg-primary-subtle'
              : error
                ? 'border-error bg-error-subtle/40'
                : 'border-border-strong bg-subtle',
          )}
        >
          <ImagePlus className="size-8 text-primary" aria-hidden="true" />
          <p className="mt-2 text-body-sm font-medium text-ink">{tPhotos('dropzoneTitle')}</p>
          <p className="mt-1 text-caption text-muted">{tPhotos('dropzoneHint')}</p>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={handleInputChange}
            className="sr-only"
            aria-label={tPhotos('addButton')}
          />

          <Button
            variant="secondary"
            size="md"
            className="mt-4"
            onClick={() => fileInputRef.current?.click()}
          >
            {tPhotos('addButton')}
          </Button>
        </div>
      )}

      {/* Polite status for screen readers */}
      <p role="status" aria-live="polite" className="mt-2 text-caption text-muted tabular">
        {tPhotos('uploadedStatus', { count: photos.length, max: LISTING_MAX_IMAGES })}
      </p>

      {/* Per-file validation errors */}
      {fileErrors.length > 0 && (
        <ul role="alert" className="mt-3 space-y-1 rounded-md border border-error bg-error-subtle p-3 text-body-sm text-error">
          {fileErrors.map((msg, idx) => (
            <li key={idx} className="flex items-start gap-1.5">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{msg}</span>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p role="alert" className="mt-2 flex items-start gap-1.5 text-body-sm text-error">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}

      {/* Thumbnail grid */}
      {photos.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-3 tablet:grid-cols-4">
          {photos.map((photo, index) => (
            <PhotoThumb
              key={photo.id}
              photo={photo}
              index={index}
              total={photos.length}
              onMoveLeft={(i) => reorder(i, i - 1)}
              onMoveRight={(i) => reorder(i, i + 1)}
              onRemove={handleRemove}
              onDragStart={(i) => setDraggedIndex(i)}
              onDragOver={(targetIdx) => {
                if (draggedIndex !== null && draggedIndex !== targetIdx) {
                  reorder(draggedIndex, targetIdx);
                  setDraggedIndex(targetIdx);
                }
              }}
              onDragEnd={() => setDraggedIndex(null)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
