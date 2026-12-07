import { Platform } from 'react-native';
import Purchases, { type PurchasesStoreProduct } from 'react-native-purchases';
import { supabase } from './supabase';

/** Play Console'daki uygulama içi ürünün kimliği (sunucudaki PACKS ile aynı olmalı). */
export const PACK_PRODUCT_ID = 'tryon_pack_10';
export const PACK_CREDITS = 10;
/** Sunucudaki TRYON_MONTHLY_FREE ile aynı tutulur (yalnızca gösterim için). */
export const MONTHLY_FREE = 3;

/**
 * Paket satışı açık mı? Şimdilik KAPALI: uygulama yalnızca aylık ücretsiz haklarla çalışır.
 * Açmak için: bunu true yap, app.json'daki blockedPermissions listesinden
 * "com.android.vending.BILLING" satırını sil, yeni derleme al.
 */
export const SALES_ENABLED = false;

const apiKey = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY || '';

/** Satın alma bu cihazda/derlemede kullanılabilir mi? */
export const isPurchasesAvailable = SALES_ENABLED && Platform.OS === 'android' && apiKey.startsWith('goog_');

export type TryOnStatus = { monthlyFree: number; freeLeft: number; credits: number };

export async function fetchTryOnStatus(): Promise<TryOnStatus> {
  const { data, error } = await supabase.rpc('my_tryon_status', { p_monthly_free: MONTHLY_FREE });
  if (error) throw error;
  return data as TryOnStatus;
}

/** RevenueCat'i oturumdaki Supabase kullanıcısıyla başlatır (satın alımlar bu hesaba yazılır). */
async function ensureConfigured(): Promise<void> {
  const { data } = await supabase.auth.getUser();
  const userId = data.user?.id;
  if (!userId) throw new Error('Oturum bulunamadı, tekrar giriş yap.');

  if (!(await Purchases.isConfigured())) {
    Purchases.configure({ apiKey, appUserID: userId });
    return;
  }
  if ((await Purchases.getAppUserID()) !== userId) {
    await Purchases.logIn(userId);
  }
}

/** Mağazadaki deneme paketini (yerel fiyatıyla) getirir. */
export async function loadPack(): Promise<PurchasesStoreProduct | null> {
  if (!isPurchasesAvailable) return null;
  await ensureConfigured();
  const products = await Purchases.getProducts([PACK_PRODUCT_ID], Purchases.PRODUCT_CATEGORY.NON_SUBSCRIPTION);
  return products.find((p) => p.identifier === PACK_PRODUCT_ID || p.identifier.startsWith(`${PACK_PRODUCT_ID}:`)) ?? null;
}

/**
 * Paketi satın alır. Kullanıcı vazgeçerse false döner.
 * Haklar sunucuya RevenueCat webhook'u ile eklenir; bu yüzden ardından waitForCredits çağrılır.
 */
export async function buyPack(product: PurchasesStoreProduct): Promise<boolean> {
  await ensureConfigured();
  try {
    await Purchases.purchaseStoreProduct(product);
    return true;
  } catch (e: any) {
    if (e?.userCancelled) return false;
    throw new Error(e?.message || 'Satın alma tamamlanamadı.');
  }
}

/** Webhook hakları ekleyene kadar (en fazla ~30 sn) bekler. */
export async function waitForCredits(previous: number): Promise<TryOnStatus | null> {
  for (let i = 0; i < 15; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    try {
      const status = await fetchTryOnStatus();
      if (status.credits > previous) return status;
    } catch {
      // bir sonraki denemede tekrar bak
    }
  }
  return null;
}
