// Hava durumu vekili: uygulama Open-Meteo'ya doğrudan bağlanmaz. Böylece kullanıcının
// IP adresi Open-Meteo'ya gitmez; konum da yaklaşık 1 km'ye yuvarlanarak gönderilir.

import { adminClient, corsHeaders, json, requireUser } from '../_shared/supabase.ts';
import { hasConsent } from '../_shared/consent.ts';

const round = (n: number) => Math.round(n * 100) / 100;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const admin = adminClient();
  const user = await requireUser(req, admin);
  if (!user) return json({ error: 'Oturum gerekli.' }, 401);
  // Koordinatlar Open-Meteo'ya (Avrupa) gider: açık rıza yoksa gönderme.
  if (!(await hasConsent(admin, user.id))) {
    return json({ error: 'Açık rıza gerekli.', code: 'CONSENT_REQUIRED' }, 403);
  }

  let body: { latitude?: unknown; longitude?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Geçersiz istek.' }, 400);
  }
  const lat = Number(body.latitude);
  const lon = Number(body.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return json({ error: 'Geçersiz konum.' }, 400);
  }

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${round(lat)}&longitude=${round(lon)}` +
    `&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
    `&timezone=auto`;

  const response = await fetch(url);
  if (!response.ok) {
    console.error('open-meteo error', response.status);
    return json({ error: 'Hava durumu alınamadı.' }, 502);
  }
  return json(await response.json());
});
