// KVKK: yurt dışına aktarım (Gemini, Open-Meteo) yalnızca kullanıcının açık rızası varsa yapılır.
// Uygulamadaki onay ekranı rızayı user_consents tablosuna yazar; "Açık rızamı geri çek" siler.
// Sunucu bu kaydı kendisi kontrol eder: istemcinin söylediğine güvenmez.

import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

/** Kullanıcının herhangi bir sürüm için kayıtlı açık rızası var mı? Hata olursa false (kapalı kal). */
export async function hasConsent(admin: SupabaseClient, userId: string): Promise<boolean> {
  const { data, error } = await admin
    .from('user_consents')
    .select('version')
    .eq('user_id', userId)
    .limit(1);
  if (error) {
    console.error('consent check error', error);
    return false;
  }
  return (data ?? []).length > 0;
}
