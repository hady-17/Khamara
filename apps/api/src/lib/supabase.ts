import { createClient } from '@supabase/supabase-js';
import { env } from '../config/env';

/**
 * A Supabase client with full access, for server use only.
 *
 * Make a new one per operation. Signing in stores that user's session on the
 * client, so a shared one would leak sessions between requests.
 */
export const createSupabase = () =>
  createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
