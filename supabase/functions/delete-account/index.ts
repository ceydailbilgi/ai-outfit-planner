// Oturum açmış kullanıcının hesabını ve tüm verisini kalıcı olarak siler.
// Google Play "uygulama içinden hesap silme" şartı için gereklidir.

import { langOf, msg } from '../_shared/i18n.ts';
import { adminClient, corsHeaders, json, requireUser } from '../_shared/supabase.ts';

const BUCKET = 'closet-images';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const lang = langOf(await req.json().then((b) => b?.lang).catch(() => undefined));

  const admin = adminClient();
  const user = await requireUser(req, admin);
  if (!user) return json({ error: msg(lang, 'sessionRequired') }, 401);

  // 1) Fotoğraflar: kullanıcının klasörü + kayıtlarda geçen (eski sürümden kalma) yollar
  const paths = new Set<string>();

  const { data: rows } = await admin.from('closet_items').select('image_path').eq('user_id', user.id);
  for (const row of rows ?? []) if (row.image_path) paths.add(row.image_path);

  const { data: tryons } = await admin.from('tryon_results').select('image_path').eq('user_id', user.id);
  for (const row of tryons ?? []) if (row.image_path) paths.add(row.image_path);

  // Kullanıcının klasörü ve mankende deneme görselleri (<id>/tryon) içindeki dosyalar
  for (const folder of [user.id, `${user.id}/tryon`]) {
    for (let offset = 0; ; offset += 1000) {
      const { data: files, error } = await admin.storage.from(BUCKET).list(folder, { limit: 1000, offset });
      if (error || !files?.length) break;
      // Klasör girdilerinin id'si yoktur; yalnızca dosyaları sil.
      for (const f of files) if (f.id) paths.add(`${folder}/${f.name}`);
      if (files.length < 1000) break;
    }
  }

  // Yalnızca kullanıcının kendi klasöründeki dosyalar silinir.
  const all = [...paths].filter((p) => p.startsWith(`${user.id}/`) && !p.includes('..'));
  for (let i = 0; i < all.length; i += 100) {
    const { error } = await admin.storage.from(BUCKET).remove(all.slice(i, i + 100));
    if (error) console.error('storage remove error', error);
  }

  // 2) Kullanıcıyı sil. closet_items, profiles, tryon_* ve ai_usage "on delete cascade" ile silinir.
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error('delete user error', error);
    return json({ error: msg(lang, 'deleteFailed') }, 500);
  }

  return json({ ok: true });
});
