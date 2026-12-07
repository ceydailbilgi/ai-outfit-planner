// RevenueCat webhook'u: Google Play'de tamamlanan deneme paketi satın alımlarını
// kullanıcının hesabına hak olarak ekler; iade edilen paketin haklarını geri alır.
//
// Gerekli secret: REVENUECAT_WEBHOOK_AUTH
//   RevenueCat → Integrations → Webhooks → "Authorization header value" alanına
//   yazılan değerin aynısı. Bu değeri bilmeyen kimse hak ekleyemez.
//
// Uygulama RevenueCat'e Supabase kullanıcı kimliğiyle (app_user_id) giriş yapar.

import { adminClient, json } from '../_shared/supabase.ts';

// Play Console'daki ürün kimliği → verilecek deneme hakkı
const PACKS: Record<string, number> = {
  tryon_pack_10: 10,
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type RcEvent = {
  id?: string;
  type?: string;
  app_user_id?: string;
  original_app_user_id?: string;
  aliases?: string[];
  product_id?: string;
  transaction_id?: string;
  original_transaction_id?: string;
  environment?: string;
};

function safeEqual(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

/** "tryon_pack_10" ya da "tryon_pack_10:secenek" biçimindeki ürün kimliğinden hak sayısı. */
function creditsFor(productId: string | undefined): number {
  if (!productId) return 0;
  return PACKS[productId] ?? PACKS[productId.split(':')[0]] ?? 0;
}

function userIdOf(event: RcEvent): string | null {
  const candidates = [event.app_user_id, event.original_app_user_id, ...(event.aliases ?? [])];
  return candidates.find((id) => typeof id === 'string' && UUID.test(id)) ?? null;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const expected = (Deno.env.get('REVENUECAT_WEBHOOK_AUTH') ?? '').trim();
  const given = (req.headers.get('Authorization') ?? '').trim();
  if (!expected || !(safeEqual(given, expected) || safeEqual(given, `Bearer ${expected}`))) {
    return json({ error: 'Unauthorized' }, 401);
  }

  let event: RcEvent;
  try {
    event = (await req.json())?.event ?? {};
  } catch {
    return json({ error: 'Bad request' }, 400);
  }

  const credits = creditsFor(event.product_id);
  if (!credits) return json({ ok: true, ignored: `product ${event.product_id ?? '-'}` });

  const admin = adminClient();
  const transaction = event.transaction_id ?? event.original_transaction_id ?? event.id;

  if (event.type === 'NON_RENEWING_PURCHASE') {
    const userId = userIdOf(event);
    if (!userId || !transaction) {
      console.error('purchase without user/transaction', event.id, event.app_user_id);
      return json({ ok: true, ignored: 'no user' });
    }
    const { data: granted, error } = await admin.rpc('grant_tryon_credits', {
      p_user: userId,
      p_transaction: transaction,
      p_product: event.product_id,
      p_credits: credits,
      p_environment: event.environment ?? null,
    });
    if (error) {
      console.error('grant error', error);
      return json({ error: 'grant failed' }, 500); // RevenueCat tekrar dener
    }
    console.log(`credits ${granted ? 'granted' : 'already granted'}: ${credits} → ${userId} (${event.environment})`);
    return json({ ok: true, granted });
  }

  // İade: RevenueCat tek seferlik ürün iadelerini CANCELLATION olarak bildirir
  if (event.type === 'CANCELLATION' && transaction) {
    const { data: revoked, error } = await admin.rpc('revoke_tryon_credits', { p_transaction: transaction });
    if (error) {
      console.error('revoke error', error);
      return json({ error: 'revoke failed' }, 500);
    }
    return json({ ok: true, revoked });
  }

  return json({ ok: true, ignored: event.type ?? 'unknown' });
});
