import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { IMAGE_BUCKET } from '@/lib/config';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error(
    'Missing Supabase settings. Copy .env.example to .env and fill in your project URL and key.',
  );
}

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    // Phone storage on phones; the browser's own storage on web.
    ...(Platform.OS !== 'web' ? { storage: AsyncStorage } : {}),
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Refresh the login token only while the app is in the foreground.
AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});

export function imageUrl(storagePath: string) {
  return supabase.storage.from(IMAGE_BUCKET).getPublicUrl(storagePath).data.publicUrl;
}

/**
 * A channel name that is never reused. Supabase hands back the SAME channel when
 * two parts of the app ask for the same name, and a channel that is already
 * subscribed refuses new listeners, so each subscription needs its own name.
 */
export function uniqueChannel(prefix: string) {
  return `${prefix}:${Math.random().toString(36).slice(2)}`;
}
