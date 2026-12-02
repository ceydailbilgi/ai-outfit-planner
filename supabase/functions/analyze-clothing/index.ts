// Kıyafet fotoğrafını Gemini ile analiz eder.
// Gemini API anahtarı yalnızca burada (Supabase secret olarak) durur; uygulamaya gömülmez.
//
// Gerekli secret:   GEMINI_API_KEY
// İsteğe bağlı:     GEMINI_MODEL       (varsayılan: gemini-3.5-flash)
//                   AI_DAILY_LIMIT     (kullanıcı başına günlük analiz, varsayılan: 30)

import { adminClient, corsHeaders, json, requireUser } from '../_shared/supabase.ts';

const CATEGORIES = ['top', 'bottom', 'dress', 'outerwear', 'shoes', 'accessory'];
const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const MAX_BASE64_LENGTH = 7_000_000; // ~5 MB görüntü

const PROMPT = `You are a fashion assistant. Analyze the single clothing item in the photo.
Answer ONLY with JSON in exactly this shape:
{
  "category": one of ${JSON.stringify(CATEGORIES)},
  "sub_category": "garment type in Turkish, lowercase, e.g. tişört, kot pantolon, mont, spor ayakkabı",
  "color": "main color in Turkish, lowercase, e.g. siyah, lacivert, bej",
  "seasons": subset of ${JSON.stringify(SEASONS)},
  "warmth_rating": integer 1 (very light, summer) to 5 (very warm, winter),
  "is_clothing": true if the photo shows a clothing item, shoes or accessory, otherwise false
}`;

type Analysis = {
  category: string;
  sub_category: string;
  color: string;
  seasons: string[];
  warmth_rating: number;
  is_clothing: boolean;
};

function normalize(raw: Record<string, unknown>): Analysis {
  const category = String(raw.category ?? '').toLowerCase().trim();
  const warmth = Number(raw.warmth_rating);
  return {
    category: CATEGORIES.includes(category) ? category : 'top',
    sub_category: String(raw.sub_category ?? '').toLowerCase().trim().slice(0, 60),
    color: String(raw.color ?? '').toLowerCase().trim().slice(0, 40),
    seasons: Array.isArray(raw.seasons)
      ? [...new Set(raw.seasons.map((s) => String(s).toLowerCase().trim()))].filter((s) => SEASONS.includes(s))
      : [],
    warmth_rating: Number.isFinite(warmth) ? Math.min(5, Math.max(1, Math.round(warmth))) : 3,
    is_clothing: raw.is_clothing !== false,
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const admin = adminClient();
  const user = await requireUser(req, admin);
  if (!user) return json({ error: 'Oturum gerekli.' }, 401);

  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) return json({ error: 'Sunucuda GEMINI_API_KEY tanımlı değil.' }, 500);

  let body: { image?: string; mimeType?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Geçersiz istek.' }, 400);
  }

  const image = body.image ?? '';
  const mimeType = ['image/jpeg', 'image/png', 'image/webp'].includes(body.mimeType ?? '')
    ? body.mimeType!
    : 'image/jpeg';
  if (!image || image.length > MAX_BASE64_LENGTH) {
    return json({ error: 'Görsel eksik ya da çok büyük.' }, 400);
  }

  const limit = Number(Deno.env.get('AI_DAILY_LIMIT') ?? '30');
  const { data: used, error: usageError } = await admin.rpc('increment_ai_usage', { p_user: user.id });
  if (usageError) {
    console.error('usage error', usageError);
  } else if (typeof used === 'number' && used > limit) {
    return json({ error: `Günlük yapay zekâ analiz sınırına (${limit}) ulaştın. Formu elle doldurabilirsin.` }, 429);
  }

  const model = Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.5-flash';
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ parts: [{ text: PROMPT }, { inline_data: { mime_type: mimeType, data: image } }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
      }),
    },
  );

  if (!response.ok) {
    console.error('Gemini error', response.status, await response.text());
    return json({ error: 'Yapay zekâ şu anda yanıt veremiyor. Formu elle doldurabilirsin.' }, 502);
  }

  try {
    const data = await response.json();
    const text: string = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
    const parsed = JSON.parse(text.replace(/```json|```/g, '').trim());
    return json(normalize(parsed));
  } catch (error) {
    console.error('parse error', error);
    return json({ error: 'Yapay zekâ yanıtı okunamadı. Formu elle doldurabilirsin.' }, 502);
  }
});
