import { describe, expect, it, vi } from 'vitest';
import {
  computeResizedDimensions,
  getFileFingerprint,
  reencodeImageOnCanvas,
  validateImageFileMetadata,
} from './process-image';

describe('listing image validation & canvas re-encoding', () => {
  it('rejects invalid MIME types, empty files, oversized files, and duplicates', () => {
    const existing = new Set<string>();

    expect(
      validateImageFileMetadata(
        { name: 'doc.pdf', type: 'application/pdf', size: 1024, lastModified: 1 },
        existing,
      ),
    ).toBe('invalidType');

    expect(
      validateImageFileMetadata(
        { name: 'empty.jpg', type: 'image/jpeg', size: 0, lastModified: 1 },
        existing,
      ),
    ).toBe('fileEmpty');

    expect(
      validateImageFileMetadata(
        { name: 'huge.png', type: 'image/png', size: 6 * 1024 * 1024, lastModified: 1 },
        existing,
      ),
    ).toBe('fileTooLarge');

    const validFile = { name: 'phone.webp', type: 'image/webp', size: 250_000, lastModified: 42 };
    expect(validateImageFileMetadata(validFile, existing)).toBeNull();

    existing.add(getFileFingerprint(validFile));
    expect(validateImageFileMetadata(validFile, existing)).toBe('duplicateFile');
  });

  it('computes resized dimensions capped at 1600px on the long side', () => {
    expect(computeResizedDimensions(3200, 2400, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(computeResizedDimensions(1200, 900, 1600)).toEqual({ width: 1200, height: 900 });
  });

  it('re-encodes an image via canvas to strip metadata and resize', async () => {
    const drawImage = vi.fn();
    const fakeCanvas = {
      width: 0,
      height: 0,
      getContext: () => ({ drawImage }),
      toBlob: (cb: (blob: Blob | null) => void, mime: string) => {
        cb(new Blob(['reencoded-bytes'], { type: mime }));
      },
    } as unknown as HTMLCanvasElement;

    const fakeSource = { width: 3200, height: 2400 } as unknown as CanvasImageSource & {
      width: number;
      height: number;
    };

    const result = await reencodeImageOnCanvas(fakeSource, 'IMG_2026.JPG', 'image/webp', {
      createCanvas: () => fakeCanvas,
    });

    expect(result.width).toBe(1600);
    expect(result.height).toBe(1200);
    expect(drawImage).toHaveBeenCalledWith(fakeSource, 0, 0, 1600, 1200);
    expect(result.file.name).toBe('IMG_2026.webp');
    expect(result.file.type).toBe('image/webp');
  });
});
