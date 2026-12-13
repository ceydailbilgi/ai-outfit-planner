import { getLocales } from 'expo-localization';
import { en } from './en';
import { tr, type StringKey } from './tr';

export type Lang = 'tr' | 'en';

const locale = getLocales()[0];

/** Telefonun dili Türkçe ise Türkçe, diğer tüm dillerde İngilizce. */
export const lang: Lang = locale?.languageCode === 'tr' ? 'tr' : 'en';
/** Tarih ve sayı biçimi için (ör. tr-TR, en-US). */
export const localeTag: string = locale?.languageTag ?? (lang === 'tr' ? 'tr-TR' : 'en-US');
/** Ülke kodu (ör. TR, US, DE); bilinmiyorsa null. */
export const regionCode: string | null = locale?.regionCode ?? null;
/** Kullanıcının ülkesinde Fahrenheit mı kullanılıyor? */
export const usesFahrenheit: boolean = locale?.temperatureUnit === 'fahrenheit';

const dict: Record<StringKey, string> = lang === 'tr' ? tr : en;

/** Çeviri: t('key', { n: 3 }) → metindeki {n} yerine 3 yazılır. */
export function t(key: StringKey, params?: Record<string, string | number>): string {
  let text = dict[key] ?? tr[key] ?? key;
  if (params) {
    for (const [name, value] of Object.entries(params)) text = text.split(`{${name}}`).join(String(value));
  }
  return text;
}

/** Sayıya göre tekil/çoğul: İngilizcede 1 için "_one" anahtarı kullanılır. */
export function tn(key: StringKey, oneKey: StringKey, n: number): string {
  return t(lang === 'en' && n === 1 ? oneKey : key, { n });
}

/** Sıcaklığı kullanıcının birimine çevirip "21°" biçiminde döndürür (veriler °C tutulur). */
export function temp(celsius: number): string {
  const value = usesFahrenheit ? celsius * 1.8 + 32 : celsius;
  return `${Math.round(value)}°`;
}

/** Rüzgâr hızı: km/sa ya da mph. */
export function wind(kmh: number): string {
  return usesFahrenheit ? `${Math.round(kmh * 0.621)} mph` : `${Math.round(kmh)} ${t('units.kmh')}`;
}

export function formatDate(date: string | Date): string {
  return new Date(date).toLocaleDateString(localeTag);
}
