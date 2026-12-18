import { supabase } from './supabase';
import { requireConsentAgain } from './consentEvents';
import { t } from '../i18n';

export type Weather = {
  temperature: number; // şu anki sıcaklık, °C
  feelsLike: number; // hissedilen sıcaklık, °C
  tempMax: number; // bugünün en yükseği, °C
  tempMin: number; // bugünün en düşüğü, °C
  precipitationProbability: number; // bugünkü yağış ihtimali, %
  windSpeed: number; // km/h
  weatherCode: number; // WMO kodu
  description: string; // kullanıcının dilinde açıklama
};

// WMO hava durumu kodları -> Türkçe açıklama
function describeWeather(code: number): string {
  if (code === 0) return t('wx.clear');
  if (code === 1) return t('wx.mostlyClear');
  if (code === 2) return t('wx.partlyCloudy');
  if (code === 3) return t('wx.overcast');
  if (code === 45 || code === 48) return t('wx.fog');
  if (code >= 51 && code <= 57) return t('wx.drizzle');
  if (code >= 61 && code <= 67) return t('wx.rain');
  if (code >= 71 && code <= 77) return t('wx.snow');
  if (code >= 80 && code <= 82) return t('wx.showers');
  if (code === 85 || code === 86) return t('wx.snowShowers');
  if (code >= 95) return t('wx.storm');
  return t('wx.unknown');
}

/** Önümüzdeki günlerin özeti (sabah bildirimi metni için). Tarih yerel 'YYYY-MM-DD'. */
export type DayForecast = { date: string; min: number; max: number; rain: number };

/** Son alınan hava durumundaki günlük tahmin (Open-Meteo varsayılanı 7 gün). */
let lastForecast: DayForecast[] = [];
export function getForecast(): DayForecast[] {
  return lastForecast;
}

// Sekmeye her dönüldüğünde sunucuya tekrar sorulmasın: aynı yer için 30 dakika saklanır.
const CACHE_MS = 30 * 60 * 1000;
let cache: { key: string; at: number; weather: Weather } | null = null;

/**
 * Hava durumu kendi sunucumuz üzerinden alınır (kullanıcının IP adresi Open-Meteo'ya gitmez).
 * force: true ise önbellek atlanır (aşağı çekip yenileme).
 */
export async function fetchWeather(latitude: number, longitude: number, force = false): Promise<Weather> {
  const key = `${latitude.toFixed(2)},${longitude.toFixed(2)}`;
  if (!force && cache && cache.key === key && Date.now() - cache.at < CACHE_MS) return cache.weather;

  const { data, error } = await supabase.functions.invoke<any>('weather', { body: { latitude, longitude } });
  if (error || !data?.current) {
    const context = (error as { context?: Response } | null)?.context;
    if (context && typeof context.json === 'function') {
      try {
        const body = await context.json();
        if (body?.code === 'CONSENT_REQUIRED') requireConsentAgain();
      } catch {
        // gövde JSON değil
      }
    }
    throw new Error(t('wx.failed'));
  }

  const weather: Weather = {
    temperature: data.current.temperature_2m,
    feelsLike: data.current.apparent_temperature,
    tempMax: data.daily.temperature_2m_max[0],
    tempMin: data.daily.temperature_2m_min[0],
    precipitationProbability: data.daily.precipitation_probability_max[0] ?? 0,
    windSpeed: data.current.wind_speed_10m,
    weatherCode: data.current.weather_code,
    description: describeWeather(data.current.weather_code),
  };
  const d = data.daily;
  if (Array.isArray(d?.time)) {
    lastForecast = d.time
      .map((date: string, i: number) => ({
        date,
        min: d.temperature_2m_min?.[i],
        max: d.temperature_2m_max?.[i],
        rain: d.precipitation_probability_max?.[i] ?? 0,
      }))
      .filter((f: DayForecast) => Number.isFinite(f.min) && Number.isFinite(f.max));
  }
  cache = { key, at: Date.now(), weather };
  return weather;
}
