'use client';

import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '../../lib/cn';

export interface SellPhotoItem {
  readonly id: string;
  readonly file: File;
  readonly previewUrl: string;
  readonly width: number;
  readonly height: number;
  readonly fingerprint: string;
  readonly uploadProgress?: number;
}

export interface PhotoThumbProps {
  photo: SellPhotoItem;
  index: number;
  total: number;
  onMoveLeft: (index: number) => void;
  onMoveRight: (index: number) => void;
  onRemove: (id: string) => void;
  onDragStart: (index: number) => void;
  onDragOver: (index: number) => void;
  onDragEnd: () => void;
}

/**
 * Reorderable photo thumbnail with Cover badge, drag-and-drop, keyboard move buttons,
 * remove button, and mock upload progress bar.
 */
export function PhotoThumb({
  photo,
  index,
  total,
  onMoveLeft,
  onMoveRight,
  onRemove,
  onDragStart,
  onDragOver,
  onDragEnd,
}: PhotoThumbProps) {
  const tPhotos = useTranslations('sell.photosSection');
  const isCover = index === 0;
  const progress = photo.uploadProgress;

  return (
    <div
      draggable
      onDragStart={() => onDragStart(index)}
      onDragOver={(e) => {
        e.preventDefault();
        onDragOver(index);
      }}
      onDragEnd={onDragEnd}
      className={cn(
        'relative flex flex-col overflow-hidden rounded-md border bg-surface',
        isCover ? 'border-2 border-primary' : 'border-border',
      )}
    >
      <div className="relative aspect-[4/3] w-full bg-subtle">
        {/* eslint-disable-next-line @next/next/no-img-element -- local blob object URL preview */}
        <img
          src={photo.previewUrl}
          alt={`Photo ${index + 1}`}
          className="size-full object-cover"
        />

        {isCover && (
          <span className="absolute left-1.5 top-1.5 rounded-sm bg-primary px-2 py-0.5 text-caption font-bold text-on-primary">
            {tPhotos('coverBadge')}
          </span>
        )}

        <button
          type="button"
          onClick={() => onRemove(photo.id)}
          aria-label={tPhotos('removePhoto', { index: index + 1 })}
          className="absolute right-1 top-1 inline-flex size-11 items-center justify-center rounded-full"
        >
          <span className="inline-flex size-7 items-center justify-center rounded-full border border-border bg-surface text-ink shadow-elev-1 hover:bg-error-subtle hover:text-error">
            <X className="size-4" aria-hidden="true" />
          </span>
        </button>

        {typeof progress === 'number' && progress < 100 && (
          <div className="absolute inset-x-0 bottom-0 bg-ink/75 px-2 py-1 text-caption font-medium text-on-primary">
            {tPhotos('uploadingProgress', { percent: progress })}
          </div>
        )}
      </div>

      {/* Keyboard-accessible reorder controls (44px hit targets) */}
      {total > 1 && (
        <div className="flex items-center justify-between border-t border-border bg-subtle px-1">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => onMoveLeft(index)}
            aria-label={tPhotos('moveLeft', { index: index + 1 })}
            className="inline-flex size-11 items-center justify-center rounded-md text-ink hover:bg-surface disabled:cursor-not-allowed disabled:text-disabled"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
          </button>
          <span className="text-caption font-medium text-muted tabular">
            {index + 1} / {total}
          </span>
          <button
            type="button"
            disabled={index === total - 1}
            onClick={() => onMoveRight(index)}
            aria-label={tPhotos('moveRight', { index: index + 1 })}
            className="inline-flex size-11 items-center justify-center rounded-md text-ink hover:bg-surface disabled:cursor-not-allowed disabled:text-disabled"
          >
            <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
