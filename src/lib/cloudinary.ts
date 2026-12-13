/**
 * Cloudinary upload helper — IndoProperty
 *
 * Uses Cloudinary's UNSIGNED upload API so the API secret never touches
 * the browser or Android app. All uploads go through an upload preset
 * configured as "unsigned" in the Cloudinary console.
 *
 * Console → Settings → Upload → Upload presets → Add upload preset
 *   Signing mode: Unsigned
 *   Preset name:  indoproperty_unsigned
 *   Folder:       indoproperty (optional)
 *
 * Security:
 *   - Only VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET
 *     are embedded in the app — both are public values.
 *   - API key (498176942192216) and API secret are NEVER in the frontend.
 *   - Upload restrictions (file size, format, etc.) are enforced on the
 *     upload preset in the Cloudinary console.
 */

const env = (import.meta.env || {}) as Record<string, string | undefined>;

/** A single Cloudinary account (cloud name + unsigned upload preset). */
interface CloudinaryAccount {
  cloudName: string;
  uploadPreset: string;
}

/**
 * All configured Cloudinary accounts. Add a second account by setting
 * VITE_CLOUDINARY_CLOUD_NAME_2 + VITE_CLOUDINARY_UPLOAD_PRESET_2 in .env.
 * Uploads are round-robined across accounts and automatically fail over to
 * the next account if one errors — so two free tiers can be used together.
 */
const CONFIGURED_ACCOUNTS: CloudinaryAccount[] = [
  {
    cloudName: env.VITE_CLOUDINARY_CLOUD_NAME || 'hqyvumff',
    uploadPreset: env.VITE_CLOUDINARY_UPLOAD_PRESET || 'indoproperty_unsigned',
  },
  {
    cloudName: env.VITE_CLOUDINARY_CLOUD_NAME_2 || '',
    uploadPreset:
      env.VITE_CLOUDINARY_UPLOAD_PRESET_2 ||
      env.VITE_CLOUDINARY_UPLOAD_PRESET ||
      'indoproperty_unsigned',
  },
].filter(a => a.cloudName && a.cloudName !== 'your_cloud_name');

// Keep the primary cloud name for reference/logging.
const CLOUD_NAME = CONFIGURED_ACCOUNTS[0]?.cloudName || 'hqyvumff';

export type CloudinaryFolder = 'avatars' | 'properties' | 'reels' | 'thumbs' | 'ads';

/** Round-robin cursor so consecutive uploads alternate between accounts. */
let rrCounter = 0;

/** Post a single file to one Cloudinary account. */
function postToAccount(
  account: CloudinaryAccount,
  folder: CloudinaryFolder,
  file: File,
  onProgress?: (pct: number) => void
): Promise<string> {
  const url = `https://api.cloudinary.com/v1_1/${account.cloudName}/auto/upload`;

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', account.uploadPreset);
  formData.append('folder', `indoproperty/${folder}`);
  // Tag for easy management in Cloudinary console
  formData.append('tags', `indoproperty,${folder}`);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    if (onProgress) {
      xhr.upload.addEventListener('progress', (e) => {
        if (e.lengthComputable) {
          onProgress(Math.round((e.loaded / e.total) * 100));
        }
      });
    }

    xhr.addEventListener('load', () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const res = JSON.parse(xhr.responseText);
          if (res.secure_url) {
            resolve(res.secure_url as string);
          } else {
            reject(new Error('Cloudinary upload succeeded but no URL returned.'));
          }
        } catch {
          reject(new Error('Failed to parse Cloudinary response.'));
        }
      } else {
        let msg = `Cloudinary upload failed (HTTP ${xhr.status})`;
        try {
          const errBody = JSON.parse(xhr.responseText);
          if (errBody?.error?.message) msg = errBody.error.message;
        } catch { /* ignore */ }
        reject(new Error(msg));
      }
    });

    xhr.addEventListener('error', () => {
      reject(new Error('Network error during Cloudinary upload. Check your internet connection.'));
    });

    xhr.addEventListener('abort', () => {
      reject(new Error('Cloudinary upload was cancelled.'));
    });

    xhr.open('POST', url);
    xhr.send(formData);
  });
}

/**
 * Upload a file to Cloudinary and return the secure HTTPS URL.
 * Round-robins across all configured accounts and fails over on error,
 * so two Cloudinary accounts are used simultaneously.
 */
export async function uploadToCloudinary(
  folder: CloudinaryFolder,
  file: File,
  onProgress?: (pct: number) => void
): Promise<string> {
  if (CONFIGURED_ACCOUNTS.length === 0) {
    throw new Error('Cloudinary is not configured. Set VITE_CLOUDINARY_CLOUD_NAME in .env.');
  }

  // Start at the round-robin position, then try every remaining account.
  const start = rrCounter++ % CONFIGURED_ACCOUNTS.length;
  const ordered = [
    ...CONFIGURED_ACCOUNTS.slice(start),
    ...CONFIGURED_ACCOUNTS.slice(0, start),
  ];

  let lastErr: unknown = null;
  for (const account of ordered) {
    try {
      return await postToAccount(account, folder, file, onProgress);
    } catch (err) {
      lastErr = err;
      console.warn(`[Cloudinary] Upload failed on "${account.cloudName}", trying next account…`, err);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('All Cloudinary accounts failed.');
}

/** Check if Cloudinary is configured (at least one cloud name is set) */
export const isCloudinaryConfigured: boolean = CONFIGURED_ACCOUNTS.length > 0;

/** Number of Cloudinary accounts currently in use (1 or 2). */
export const cloudinaryAccountCount = CONFIGURED_ACCOUNTS.length;

// Keep CLOUD_NAME referenced so the primary cloud stays discoverable.
void CLOUD_NAME;

/**
 * Get a Cloudinary optimised image URL with transformations.
 * Pass a full Cloudinary URL and get back an optimised version.
 */
export function cloudinaryOptimise(
  url: string,
  opts: { width?: number; height?: number; quality?: number } = {}
): string {
  if (!url?.includes('cloudinary.com')) return url;

  const { width, height, quality = 80 } = opts;
  const transforms: string[] = [`q_${quality}`, 'f_auto'];
  if (width) transforms.push(`w_${width}`);
  if (height) transforms.push(`h_${height}`, 'c_fill');

  // Insert transformation string before /upload/
  return url.replace('/upload/', `/upload/${transforms.join(',')}/`);
}

/**
 * Derive a still poster image from a Cloudinary-hosted video URL by asking
 * Cloudinary to grab the first frame (so_0) as a JPG. Returns '' for any
 * non-Cloudinary URL, so callers can safely use it as a fallback:
 *   poster = reel.thumbnail_url || cloudinaryVideoPoster(reel.video_url)
 */
export function cloudinaryVideoPoster(url: string, opts: { width?: number } = {}): string {
  if (!url?.includes('cloudinary.com') || !url.includes('/video/upload/')) return '';
  const { width = 720 } = opts;
  return url
    .replace('/video/upload/', `/video/upload/so_0,w_${width},c_fill/`)
    .replace(/\.(mp4|mov|webm|m4v|avi)(\?.*)?$/i, '.jpg');
}
