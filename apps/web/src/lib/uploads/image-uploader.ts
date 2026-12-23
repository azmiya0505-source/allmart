/**
 * Upload adapter for listing photos.
 *
 * SECURITY NOTE FOR FUTURE API (SECURITY-REVIEW-classifieds.md H-3, M-1):
 * - When connecting real uploads (`POST /api/v1/uploads/sign` -> Cloudinary signed direct upload),
 *   the server MUST re-validate MIME type, file size (<= 5 MB), and magic bytes, and strip EXIF/GPS
 *   server-side. Never trust the client's canvas re-encoding or file extension.
 * - Signed uploads must target a per-user folder (`uploads/<userId>/`) and the API must verify
 *   each submitted `publicId` belongs to the authenticated seller.
 */

export interface UploadedImageDescriptor {
  readonly id: string;
  readonly url: string;
  readonly width: number;
  readonly height: number;
}

export interface LocalUploadCandidate {
  readonly id: string;
  readonly file: File;
  readonly previewUrl: string;
  readonly width: number;
  readonly height: number;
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
 * Mock upload adapter: simulates per-image upload progress and produces local data URLs
 * so newly created mock listings render their uploaded photos on `/item/[id]`.
 * TODO: Replace with Cloudinary signed direct-upload flow (`POST /api/v1/uploads/sign`).
 */
export async function uploadListingImages(
  images: readonly LocalUploadCandidate[],
  onProgress?: (imageId: string, progress: number) => void,
): Promise<readonly UploadedImageDescriptor[]> {
  const uploaded: UploadedImageDescriptor[] = [];

  for (const item of images) {
    onProgress?.(item.id, 35);
    const dataUrl = await fileToDataUrl(item.file);
    await new Promise((resolve) => setTimeout(resolve, 120));
    onProgress?.(item.id, 100);

    uploaded.push({
      id: item.id,
      url: dataUrl,
      width: item.width,
      height: item.height,
    });
  }

  return uploaded;
}
