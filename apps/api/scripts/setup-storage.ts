/**
 * Creates the Supabase Storage bucket for product photos, or updates its
 * settings. Safe to re-run: npm run storage:setup
 */
import { PRODUCT_IMAGE_BUCKET } from '../src/lib/product-images';
import { createSupabase } from '../src/lib/supabase';

// The API only ever stores processed WebP files, so nothing else is allowed in.
const settings = { public: true, allowedMimeTypes: ['image/webp'], fileSizeLimit: '10MB' };

const { storage } = createSupabase();
const { data: buckets, error: listError } = await storage.listBuckets();
if (listError) throw listError;

const exists = buckets.some((b) => b.id === PRODUCT_IMAGE_BUCKET);
const { error } = exists
  ? await storage.updateBucket(PRODUCT_IMAGE_BUCKET, settings)
  : await storage.createBucket(PRODUCT_IMAGE_BUCKET, settings);
if (error) throw error;
console.log(`Bucket "${PRODUCT_IMAGE_BUCKET}" ${exists ? 'updated' : 'created'}.`);
