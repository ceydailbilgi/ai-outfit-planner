// Kullanıcıya gösterilen sunucu mesajları (Türkçe / İngilizce).
// Uygulama isteğe "lang": "tr" | "en" ekler; yoksa Türkçe kullanılır (eski sürümler).

export type Lang = 'tr' | 'en';

export function langOf(value: unknown): Lang {
  return value === 'en' ? 'en' : 'tr';
}

const MESSAGES = {
  sessionRequired: { tr: 'Oturum gerekli.', en: 'Please sign in.' },
  consentRequired: {
    tr: 'Bu özellik için açık rızan gerekiyor. Uygulamayı kapatıp yeniden aç ve onay ekranını tamamla.',
    en: 'This feature needs your explicit consent. Close and reopen the app and complete the consent screen.',
  },
  emailUnverified: {
    tr: 'Mankende deneme için önce e-posta adresini doğrula.',
    en: 'Please verify your email address before using try-on.',
  },
  badRequest: { tr: 'Geçersiz istek.', en: 'Invalid request.' },
  closetReadFailed: { tr: 'Gardırop okunamadı.', en: 'Could not read your closet.' },
  closetTooSmall: {
    tr: 'Kombin için gardırobuna en az birkaç parça ekle.',
    en: 'Add a few more items to your closet to get an outfit.',
  },
  stylistDailyLimit: {
    tr: 'Bugünkü yapay zekâ öneri sınırına ({n}) ulaştın.',
    en: 'You have reached today’s AI suggestion limit ({n}).',
  },
  stylistNoOutfit: { tr: 'Yapay zekâ uygun bir kombin bulamadı.', en: 'The AI could not find a suitable outfit.' },
  stylistBusy: {
    tr: 'Yapay zekâ stilist şu an çok yoğun, biraz sonra tekrar dene.',
    en: 'The AI stylist is busy right now, please try again shortly.',
  },
  stylistUnavailable: { tr: 'Yapay zekâ stilist şu an kullanılamıyor.', en: 'The AI stylist is unavailable right now.' },
  tryonNoItems: { tr: 'Denenecek kıyafet seçilmedi.', en: 'No items selected to try on.' },
  tryonNoProfile: { tr: 'Önce Profil sekmesinden mankenini seç.', en: 'First choose your mannequin in the Profile tab.' },
  tryonItemsReadFailed: { tr: 'Kıyafetler okunamadı.', en: 'Could not read the items.' },
  tryonNoPhotos: { tr: 'Kıyafet fotoğrafları bulunamadı.', en: 'No photos found for these items.' },
  tryonQuotaCheckFailed: { tr: 'Deneme hakkı kontrol edilemedi.', en: 'Could not check your try-on allowance.' },
  tryonLimit: {
    tr: "Bu ayki {n} ücretsiz deneme hakkın bitti. Hakların her ayın 1'inde yenilenir. Daha önce denediğin kombinleri açmaya devam edebilirsin.",
    en: 'You have used this month’s {n} free try-ons. They renew on the 1st of every month. You can still open outfits you tried before.',
  },
  tryonPhotosReadFailed: { tr: 'Kıyafet fotoğrafları okunamadı.', en: 'Could not read the item photos.' },
  tryonUnavailable: { tr: 'Mankende deneme şu an kullanılamıyor.', en: 'Try-on is unavailable right now.' },
  tryonBusy: { tr: 'Manken şu an çok yoğun, birazdan tekrar dene.', en: 'Try-on is busy right now, please try again shortly.' },
  tryonNoImage: {
    tr: 'Görsel üretilemedi, farklı bir kombinle tekrar dene.',
    en: 'Could not create the image, please try a different outfit.',
  },
  tryonSaveFailed: { tr: 'Görsel kaydedilemedi.', en: 'Could not save the image.' },
  deleteFailed: { tr: 'Hesap silinemedi, lütfen tekrar dene.', en: 'Could not delete the account, please try again.' },
} as const;

export type MessageKey = keyof typeof MESSAGES;

export function msg(lang: Lang, key: MessageKey, params?: Record<string, string | number>): string {
  let text: string = MESSAGES[key][lang];
  for (const [name, value] of Object.entries(params ?? {})) text = text.split(`{${name}}`).join(String(value));
  return text;
}
