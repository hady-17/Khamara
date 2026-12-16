import { randomUUID } from 'node:crypto';
import { PRODUCT_IMAGES } from '@abaya/shared';
import sharp from 'sharp';
import { env } from '../config/env';
import { HttpError } from './http-error';
import { logger } from './logger';
import { createSupabase } from './supabase';

/** Public bucket: anyone with a photo's URL can view it. Only the API can add or remove files. */
export const PRODUCT_IMAGE_BUCKET = 'product-images';

const publicUrlPrefix = `${env.SUPABASE_URL.replace(/\/+$/, '')}/storage/v1/object/public/${PRODUCT_IMAGE_BUCKET}/`;
const bucket = () => createSupabase().storage.from(PRODUCT_IMAGE_BUCKET);

/**
 * Turns an uploaded file into a web-ready photo. Re-encoding proves it really
 * is an image and drops its metadata, including the GPS position phones add.
 */
export async function processImage(file: Buffer): Promise<Buffer> {
  try {
    const image = sharp(file, { limitInputPixels: 100_000_000 });
    const { format } = await image.metadata();
    if (!['jpeg', 'png', 'webp'].includes(format)) throw new Error(`Unsupported: ${format}`);
    return await image
      .autoOrient() // phones store rotation in the metadata that's about to go
      .resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
  } catch (err) {
    logger.debug({ err }, 'Rejected image upload');
    throw new HttpError(
      400,
      'INVALID_IMAGE',
      `The file must be a JPEG, PNG or WebP photo (up to ${PRODUCT_IMAGES.maxUploadBytes / 1024 / 1024} MB)`,
    );
  }
}

/** Stores a processed photo and returns its public URL. */
export async function storeImage(productId: string, webp: Buffer): Promise<string> {
  // A new name every time, so browsers and CDNs can cache files forever.
  const path = `${productId}/${randomUUID()}.webp`;
  const { error } = await bucket().upload(path, webp, {
    contentType: 'image/webp',
    cacheControl: '31536000',
  });
  if (error) throw error;
  return publicUrlPrefix + path;
}

/**
 * Deletes stored files. Photos hosted elsewhere are skipped. A failure is only
 * logged: the database change is already saved, and a leftover file is harmless.
 */
export async function deleteStoredImages(urls: string[]): Promise<void> {
  const paths = urls
    .filter((url) => url.startsWith(publicUrlPrefix))
    .map((url) => url.slice(publicUrlPrefix.length));
  if (!paths.length) return;
  try {
    const { error } = await bucket().remove(paths);
    if (error) throw error;
  } catch (err) {
    logger.warn({ err, paths }, 'Could not delete product images from storage');
  }
}
