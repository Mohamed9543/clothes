import { readFile } from 'fs/promises';
import { basename, join } from 'path';
import { UPLOADS_DIR } from '../uploads/uploads.controller';

export interface LoadedImage {
  data: string; // base64
  mimeType: string;
}

const MAX_BYTES = 8 * 1024 * 1024;
const TIMEOUT_MS = 15_000;
const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

export class ImageSourceError extends Error {}

/**
 * Loads an image the try-on is allowed to send to the model: a file from our
 * own `/uploads/` folder, or an https URL on an allow-listed host. Anything
 * else is refused, so a product photo URL can't make the server fetch
 * arbitrary (e.g. internal) addresses.
 */
export async function loadImage(source: string, allowedHosts: string[]): Promise<LoadedImage> {
  if (source.startsWith('/uploads/')) {
    const name = basename(source.split('?')[0]);
    const mimeType = MIME_BY_EXT[name.slice(name.lastIndexOf('.')).toLowerCase()];
    if (!mimeType) throw new ImageSourceError(`Unsupported image type: ${name}`);
    const buffer = await readFile(join(UPLOADS_DIR, name));
    if (buffer.length > MAX_BYTES) throw new ImageSourceError('Image too large');
    return { data: buffer.toString('base64'), mimeType };
  }

  let url: URL;
  try {
    url = new URL(source);
  } catch {
    throw new ImageSourceError('Invalid image URL');
  }
  if (url.protocol !== 'https:' || !allowedHosts.includes(url.hostname)) {
    throw new ImageSourceError(`Image host not allowed: ${url.hostname}`);
  }

  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), redirect: 'error' });
  if (!response.ok) throw new ImageSourceError(`Image download failed (${response.status})`);
  const mimeType = (response.headers.get('content-type') ?? '').split(';')[0].trim();
  if (!mimeType.startsWith('image/')) throw new ImageSourceError('Not an image');
  const declared = Number(response.headers.get('content-length') ?? 0);
  if (declared > MAX_BYTES) throw new ImageSourceError('Image too large');
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length > MAX_BYTES) throw new ImageSourceError('Image too large');
  return { data: buffer.toString('base64'), mimeType };
}
