export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const MAX_IMAGE_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MIN_IMAGE_DIMENSION_PX = 400;
export const MAX_IMAGE_LONG_SIDE_PX = 1600;
export const REENCODE_QUALITY = 0.85;

export type ImageValidationErrorCode =
  | 'invalidType'
  | 'fileEmpty'
  | 'fileTooLarge'
  | 'duplicateFile'
  | 'dimensionsTooSmall'
  | 'corruptImage';

export interface ProcessedImageResult {
  readonly id: string;
  readonly file: File;
  readonly previewUrl: string;
  readonly width: number;
  readonly height: number;
  readonly fingerprint: string;
}

export interface CanvasReencodeOptions {
  readonly maxLongSide?: number;
  readonly quality?: number;
  readonly createCanvas?: (width: number, height: number) => HTMLCanvasElement;
}

export function getFileFingerprint(file: Pick<File, 'name' | 'size' | 'lastModified'>): string {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

/**
 * Validates file type, non-empty size, 5 MB limit, and duplicate fingerprint before decoding.
 */
export function validateImageFileMetadata(
  file: Pick<File, 'name' | 'type' | 'size' | 'lastModified'>,
  existingFingerprints: ReadonlySet<string>,
): ImageValidationErrorCode | null {
  if (
    !ALLOWED_IMAGE_MIME_TYPES.includes(
      file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number],
    )
  ) {
    return 'invalidType';
  }
  if (file.size <= 0) {
    return 'fileEmpty';
  }
  if (file.size > MAX_IMAGE_FILE_BYTES) {
    return 'fileTooLarge';
  }
  if (existingFingerprints.has(getFileFingerprint(file))) {
    return 'duplicateFile';
  }
  return null;
}

/**
 * Computes target dimensions preserving aspect ratio with max `maxLongSide` px.
 */
export function computeResizedDimensions(
  width: number,
  height: number,
  maxLongSide = MAX_IMAGE_LONG_SIDE_PX,
): { readonly width: number; readonly height: number } {
  if (width <= 0 || height <= 0) {
    return { width: 0, height: 0 };
  }
  const longSide = Math.max(width, height);
  if (longSide <= maxLongSide) {
    return { width, height };
  }
  const scale = maxLongSide / longSide;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Re-encodes a decoded image onto an HTMLCanvasElement to strip EXIF/GPS metadata
 * and resize the long side to at most 1600 px.
 */
export async function reencodeImageOnCanvas(
  source: CanvasImageSource & {
    readonly width: number;
    readonly height: number;
    readonly naturalWidth?: number;
    readonly naturalHeight?: number;
  },
  originalFileName: string,
  preferredMime: 'image/webp' | 'image/jpeg' = 'image/webp',
  options: CanvasReencodeOptions = {},
): Promise<{ readonly file: File; readonly width: number; readonly height: number }> {
  const sourceWidth = source.naturalWidth && source.naturalWidth > 0 ? source.naturalWidth : source.width;
  const sourceHeight =
    source.naturalHeight && source.naturalHeight > 0 ? source.naturalHeight : source.height;
  const { width, height } = computeResizedDimensions(
    sourceWidth,
    sourceHeight,
    options.maxLongSide ?? MAX_IMAGE_LONG_SIDE_PX,
  );

  const canvas = options.createCanvas
    ? options.createCanvas(width, height)
    : document.createElement('canvas');

  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('CANVAS_CONTEXT_UNAVAILABLE');
  }

  ctx.drawImage(source, 0, 0, width, height);

  const quality = options.quality ?? REENCODE_QUALITY;
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) {
          resolve(result);
          return;
        }
        // Fallback to JPEG if WebP encoding is unsupported in the browser
        if (preferredMime === 'image/webp') {
          canvas.toBlob(
            (jpegResult) => {
              if (jpegResult) {
                resolve(jpegResult);
              } else {
                reject(new Error('CANVAS_ENCODE_FAILED'));
              }
            },
            'image/jpeg',
            quality,
          );
          return;
        }
        reject(new Error('CANVAS_ENCODE_FAILED'));
      },
      preferredMime,
      quality,
    );
  });

  const ext = blob.type === 'image/jpeg' ? 'jpg' : 'webp';
  const baseName = originalFileName.replace(/\.[^.]+$/, '') || 'listing-photo';
  const sanitizedFile = new File([blob], `${baseName}.${ext}`, {
    type: blob.type || preferredMime,
    lastModified: Date.now(),
  });

  return { file: sanitizedFile, width, height };
}

function loadImageDimensions(objectUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('IMAGE_DECODE_FAILED'));
    img.src = objectUrl;
  });
}

/**
 * Full client-side image pipeline: validates metadata, checks min 400x400 dimensions,
 * re-encodes via canvas (stripping EXIF/GPS), and returns a revocable object URL preview.
 */
export async function processListingImageFile(
  file: File,
  existingFingerprints: ReadonlySet<string>,
): Promise<
  | { readonly ok: true; readonly result: ProcessedImageResult }
  | { readonly ok: false; readonly error: ImageValidationErrorCode }
> {
  const metaError = validateImageFileMetadata(file, existingFingerprints);
  if (metaError !== null) {
    return { ok: false, error: metaError };
  }

  const fingerprint = getFileFingerprint(file);
  const rawUrl = URL.createObjectURL(file);

  try {
    const img = await loadImageDimensions(rawUrl);
    if (
      img.naturalWidth < MIN_IMAGE_DIMENSION_PX ||
      img.naturalHeight < MIN_IMAGE_DIMENSION_PX
    ) {
      return { ok: false, error: 'dimensionsTooSmall' };
    }

    const { file: reencodedFile, width, height } = await reencodeImageOnCanvas(img, file.name);

    const previewUrl = URL.createObjectURL(reencodedFile);
    return {
      ok: true,
      result: {
        id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file: reencodedFile,
        previewUrl,
        width,
        height,
        fingerprint,
      },
    };
  } catch {
    return { ok: false, error: 'corruptImage' };
  } finally {
    URL.revokeObjectURL(rawUrl);
  }
}

export const AVATAR_MAX_SIZE_PX = 512;

/**
 * Center-crops an image to a square and re-encodes on canvas to at most 512x512 px,
 * stripping EXIF/GPS metadata.
 */
export async function processAvatarImageFile(
  file: File,
): Promise<
  | { readonly ok: true; readonly result: ProcessedImageResult }
  | { readonly ok: false; readonly error: ImageValidationErrorCode }
> {
  const metaError = validateImageFileMetadata(file, new Set());
  if (metaError !== null) {
    return { ok: false, error: metaError };
  }

  const fingerprint = getFileFingerprint(file);
  const rawUrl = URL.createObjectURL(file);

  try {
    const img = await loadImageDimensions(rawUrl);
    if (
      img.naturalWidth < MIN_IMAGE_DIMENSION_PX ||
      img.naturalHeight < MIN_IMAGE_DIMENSION_PX
    ) {
      return { ok: false, error: 'dimensionsTooSmall' };
    }

    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = Math.floor((img.naturalWidth - side) / 2);
    const sy = Math.floor((img.naturalHeight - side) / 2);
    const targetSize = Math.min(side, AVATAR_MAX_SIZE_PX);

    const canvas = document.createElement('canvas');
    canvas.width = targetSize;
    canvas.height = targetSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { ok: false, error: 'corruptImage' };
    }

    ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((res) => resolve(res), 'image/webp', REENCODE_QUALITY);
    });
    if (!blob) {
      return { ok: false, error: 'corruptImage' };
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'avatar';
    const reencodedFile = new File([blob], `${baseName}.webp`, {
      type: blob.type || 'image/webp',
      lastModified: Date.now(),
    });

    return {
      ok: true,
      result: {
        id: `avatar-${Date.now()}`,
        file: reencodedFile,
        previewUrl: URL.createObjectURL(reencodedFile),
        width: targetSize,
        height: targetSize,
        fingerprint,
      },
    };
  } catch {
    return { ok: false, error: 'corruptImage' };
  } finally {
    URL.revokeObjectURL(rawUrl);
  }
}
