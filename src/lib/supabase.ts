import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import { requireConsentAgain } from './consentEvents';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
// Yeni "publishable" anahtar varsa onu, yoksa eski anon anahtarı kullan.
const supabaseKey =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

export const supabase = createClient(supabaseUrl || 'https://invalid.supabase.co', supabaseKey || 'missing', {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Uygulama ön plandayken oturum yenilemeyi çalıştır, arka plandayken durdur.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

/** Edge Function hatalarından kullanıcıya gösterilecek mesajı çıkarır. */
export async function functionErrorMessage(error: unknown, fallback: string): Promise<string> {
  const context = (error as { context?: Response })?.context;
  if (context && typeof context.json === 'function') {
    try {
      const body = await context.json();
      if (body?.code === 'CONSENT_REQUIRED') requireConsentAgain();
      if (body?.error) return String(body.error);
      if (body?.message) return String(body.message);
    } catch {
      // gövde JSON değil
    }
  }
  return (error as Error)?.message || fallback;
}
