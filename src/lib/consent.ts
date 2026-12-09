import { supabase } from './supabase';

/**
 * Aydınlatma metni / açık rıza sürümü. Metinde önemli bir değişiklik yaparsan bunu
 * değiştir: kullanıcılar bir sonraki açılışta onay ekranını yeniden görür.
 */
export const CONSENT_VERSION = '2026-12-v1';

export async function hasConsent(): Promise<boolean> {
  const { data, error } = await supabase
    .from('user_consents')
    .select('version')
    .eq('version', CONSENT_VERSION)
    .maybeSingle();
  if (error) throw error;
  return !!data;
}

export async function giveConsent(): Promise<void> {
  const { error } = await supabase
    .from('user_consents')
    .upsert({ version: CONSENT_VERSION }, { onConflict: 'user_id,version', ignoreDuplicates: true });
  if (error) throw error;
}

/** Açık rızayı geri çeker (tüm sürümler). */
export async function withdrawConsent(): Promise<void> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) return;
  const { error } = await supabase.from('user_consents').delete().eq('user_id', data.user.id);
  if (error) throw error;
}
