// Mankende deneme: seçilen kıyafetleri kullanıcının vücut bilgilerine uygun bir mankene
// Gemini görsel modeliyle giydirir. Sonuç kullanıcının özel klasörüne kaydedilir ve
// aynı kombin tekrar istenirse yeniden üretilmez (ücret ödenmez).
//
// Gerekli secret:  GEMINI_TRYON_API_KEY  (faturalandırması açık ayrı proje; yoksa GEMINI_API_KEY)
// İsteğe bağlı:    GEMINI_TRYON_MODEL    (varsayılan: gemini-3.1-flash-lite-image)
// Aylık ücretsiz yeni görsel sayısı veritabanındaki app_settings tablosundan okunur
// (tryon_monthly_free). İsteğe bağlı TRYON_MONTHLY_FREE secret'ı bunu geçersiz kılar.
// Aylık ücretsiz hak bitince satın alınan paket hakları (tryon_credits) kullanılır.

import { adminClient, corsHeaders, json, requireUser } from '../_shared/supabase.ts';
import { langOf, msg } from '../_shared/i18n.ts';
import { hasConsent } from '../_shared/consent.ts';

const BUCKET = 'closet-images';
const PROMPT_VERSION = 'v2';
const MAX_ITEMS = 6;

const BODY_TYPES: Record<string, string> = {
  slim: 'slim',
  average: 'average',
  full: 'fuller, plus-size',
  broad: 'broad-shouldered, sturdy',
};

// Manken tipine göre yaklaşık boy (yalnızca görsel orantı için)
const HEIGHTS: Record<string, Record<string, string>> = {
  female: { short: 'petite (about 155 cm)', average: 'average height (about 165 cm)', tall: 'tall (about 175 cm)' },
  male: { short: 'short (about 165 cm)', average: 'average height (about 177 cm)', tall: 'tall (about 188 cm)' },
};

const CATEGORY_EN: Record<string, string> = {
  top: 'top',
  bottom: 'bottom',
  dress: 'dress/jumpsuit',
  outerwear: 'outer layer',
  shoes: 'shoes',
  accessory: 'accessory',
};

// Kullanıcının yazdığı metni isteme eklemeden önce temizler.
const clean = (v: unknown, max: number) =>
  String(v ?? '')
    // deno-lint-ignore no-control-regex
    .replace(/[\u0000-\u001f\u007f|`<>{}\[\]"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

type Item = { id: string; category: string; sub_category: string | null; color: string | null; image_path: string | null };
type Profile = { mannequin: string; body_type: string; height_class: string };

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}

function encodeBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function mimeOf(path: string): string {
  if (path.endsWith('.png')) return 'image/png';
  if (path.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  let body: { itemIds?: unknown; lang?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: msg('tr', 'badRequest') }, 400);
  }
  const lang = langOf(body.lang);

  const admin = adminClient();
  const user = await requireUser(req, admin);
  if (!user) return json({ error: msg(lang, 'sessionRequired') }, 401);
  // Fotoğraflar Gemini'ye (ABD) gider: açık rıza yoksa gönderme.
  if (!(await hasConsent(admin, user.id))) {
    return json({ error: msg(lang, 'consentRequired'), code: 'CONSENT_REQUIRED' }, 403);
  }
  // Ücretsiz haklar yalnızca e-postası doğrulanmış hesaplara (sahte hesaplarla çoğaltmayı zorlaştırır).
  if (!user.email_confirmed_at) {
    return json({ error: msg(lang, 'emailUnverified'), code: 'EMAIL_UNVERIFIED' }, 403);
  }
  const ids = [...new Set(Array.isArray(body.itemIds) ? body.itemIds.map(String) : [])].slice(0, MAX_ITEMS);
  if (ids.length === 0) return json({ error: msg(lang, 'tryonNoItems') }, 400);

  // Vücut bilgileri
  const { data: profile } = await admin
    .from('profiles')
    .select('mannequin, body_type, height_class')
    .eq('user_id', user.id)
    .maybeSingle<Profile>();
  if (!profile) {
    return json({ error: msg(lang, 'tryonNoProfile'), code: 'NO_PROFILE' }, 400);
  }

  // Kıyafetler (yalnızca kullanıcının kendi kıyafetleri)
  const { data: rows, error: itemsError } = await admin
    .from('closet_items')
    .select('id, category, sub_category, color, image_path')
    .eq('user_id', user.id)
    .in('id', ids);
  if (itemsError) {
    console.error('items error', itemsError);
    return json({ error: msg(lang, 'tryonItemsReadFailed') }, 500);
  }
  // Yalnızca kullanıcının kendi klasöründeki fotoğraflar kullanılır.
  const ownPrefix = `${user.id}/`;
  const items = ((rows ?? []) as Item[]).filter((i) => i.image_path?.startsWith(ownPrefix));
  if (items.length === 0) return json({ error: msg(lang, 'tryonNoPhotos') }, 400);

  const cacheKey = await sha256(
    [PROMPT_VERSION, profile.mannequin, profile.body_type, profile.height_class, ...items.map((i) => i.id).sort()].join('|'),
  );

  const signed = async (path: string) => {
    const { data } = await admin.storage.from(BUCKET).createSignedUrl(path, 60 * 60);
    return data?.signedUrl ?? null;
  };

  // Daha önce üretildiyse tekrar üretme
  const { data: cached } = await admin
    .from('tryon_results')
    .select('image_path')
    .eq('user_id', user.id)
    .eq('cache_key', cacheKey)
    .maybeSingle();
  if (cached?.image_path) {
    const url = await signed(cached.image_path);
    if (url) return json({ imageUrl: url, cached: true });
  }

  // Maliyet tavanı: tüm kullanıcılar için bugün (UTC) üretilen yeni görsel sayısı.
  // Çok hesap açılarak ücretsiz hakların çoğaltılmasına karşı son güvence.
  // Değiştirmek için secret: TRYON_GLOBAL_DAILY_LIMIT (varsayılan 300).
  const globalLimit = Number(Deno.env.get('TRYON_GLOBAL_DAILY_LIMIT') ?? '300');
  const todayUtc = new Date().toISOString().slice(0, 10) + 'T00:00:00Z';
  const { count: todayCount, error: countError } = await admin
    .from('tryon_results')
    .select('id', { count: 'exact', head: true })
    .gte('created_at', todayUtc);
  if (countError || typeof todayCount !== 'number') {
    console.error('global count error', countError);
    return json({ error: msg(lang, 'tryonUnavailable') }, 503);
  }
  if (todayCount >= globalLimit) {
    console.error(`global try-on limit reached: ${todayCount}/${globalLimit}`);
    return json({ error: msg(lang, 'tryonBusy') }, 429);
  }

  // Hak kontrolü (yalnızca yeni üretimler sayılır): önce aylık ücretsiz, sonra paket
  const override = Deno.env.get('TRYON_MONTHLY_FREE');
  const { data: setting } = override ? { data: null } : await admin.rpc('tryon_monthly_free');
  const monthlyFree = override ? Number(override) : typeof setting === 'number' ? setting : 3;
  const { data: consumed, error: usageError } = await admin
    .rpc('consume_tryon', { p_user: user.id, p_monthly_free: monthlyFree })
    .single<{ source: 'free' | 'pack' | 'none'; free_left: number; credits_left: number }>();
  if (usageError || !consumed) {
    console.error('usage error', usageError);
    return json({ error: msg(lang, 'tryonQuotaCheckFailed') }, 500);
  }
  if (consumed.source === 'none') {
    return json(
      {
        error: msg(lang, 'tryonLimit', { n: monthlyFree }),
        code: 'LIMIT',
      },
      429,
    );
  }
  // Başarısız bir üretim kullanıcının hakkından düşmesin.
  const refund = async () => {
    const { error } = await admin.rpc('refund_tryon', { p_user: user.id, p_source: consumed.source });
    if (error) console.error('refund error', error);
  };

  // Fotoğrafları depodan oku
  const parts: Record<string, unknown>[] = [];
  const descriptions: string[] = [];
  for (const item of items) {
    const { data: file, error } = await admin.storage.from(BUCKET).download(item.image_path!);
    if (error || !file) {
      console.error('download error', item.id, error);
      continue;
    }
    parts.push({ inline_data: { mime_type: mimeOf(item.image_path!), data: encodeBase64(new Uint8Array(await file.arrayBuffer())) } });
    descriptions.push(
      `- ${CATEGORY_EN[item.category] ?? item.category}: ${[clean(item.color, 40), clean(item.sub_category, 60)].filter(Boolean).join(' ') || 'see photo'}`,
    );
  }
  if (parts.length === 0) {
    await refund();
    return json({ error: msg(lang, 'tryonPhotosReadFailed') }, 500);
  }

  const gender = profile.mannequin === 'male' ? 'male' : 'female';
  const mannequin = `${gender}-proportioned`;
  const height = HEIGHTS[gender][profile.height_class] ?? HEIGHTS[gender].average;
  const prompt = `Create one photorealistic full-body fashion image.
Subject: a neutral light-grey ${mannequin} store mannequin (no face, no hair), ${height}, ${BODY_TYPES[profile.body_type] ?? 'average'} build, standing straight, front view, arms slightly away from the body.
Dress the mannequin in ALL of the clothing items shown in the attached photos, layered the way a person would wear them:
${descriptions.join('\n')}
Keep each garment's exact color, pattern, texture and shape. Do not add any clothing or accessories that are not in the photos.
Plain light background, soft studio lighting, the whole mannequin visible from head to feet, portrait orientation.`;

  const apiKey = (Deno.env.get('GEMINI_TRYON_API_KEY') ?? Deno.env.get('GEMINI_API_KEY') ?? '').trim();
  if (!apiKey) {
    await refund();
    return json({ error: msg(lang, 'tryonUnavailable') }, 500);
  }
  const model = Deno.env.get('GEMINI_TRYON_MODEL') ?? 'gemini-3.1-flash-lite-image';

  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }, ...parts] }],
      generationConfig: { responseModalities: ['TEXT', 'IMAGE'] },
    }),
  });

  if (!response.ok) {
    console.error(`Gemini try-on error ${response.status}: ${(await response.text()).slice(0, 500)}`);
    await refund();
    const message =
      response.status === 429 ? msg(lang, 'tryonBusy') : msg(lang, 'tryonUnavailable');
    return json({ error: message }, 502);
  }

  const result = await response.json();
  const imagePart = result?.candidates?.[0]?.content?.parts?.find(
    (p: { inlineData?: { data?: string } }) => p.inlineData?.data,
  );
  if (!imagePart) {
    console.error('no image in response', JSON.stringify(result).slice(0, 500));
    await refund();
    return json({ error: msg(lang, 'tryonNoImage') }, 502);
  }

  const bytes = Uint8Array.from(atob(imagePart.inlineData.data), (c) => c.charCodeAt(0));
  const mime = imagePart.inlineData.mimeType ?? 'image/png';
  const path = `${user.id}/tryon/${cacheKey}.${mime.includes('jpeg') ? 'jpg' : 'png'}`;
  const { error: uploadError } = await admin.storage.from(BUCKET).upload(path, bytes, { contentType: mime, upsert: true });
  if (uploadError) {
    console.error('upload error', uploadError);
    await refund();
    return json({ error: msg(lang, 'tryonSaveFailed') }, 500);
  }
  await admin.from('tryon_results').upsert({ user_id: user.id, cache_key: cacheKey, image_path: path }, { onConflict: 'user_id,cache_key' });

  const url = await signed(path);
  return json({ imageUrl: url, cached: false, freeLeft: consumed.free_left, credits: consumed.credits_left });
});
