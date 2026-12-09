import { supabase } from './supabase';

export type Weather = {
  temperature: number; // şu anki sıcaklık, °C
  feelsLike: number; // hissedilen sıcaklık, °C
  tempMax: number; // bugünün en yükseği, °C
  tempMin: number; // bugünün en düşüğü, °C
  precipitationProbability: number; // bugünkü yağış ihtimali, %
  windSpeed: number; // km/h
  weatherCode: number; // WMO kodu
  description: string; // Türkçe açıklama
};

// WMO hava durumu kodları -> Türkçe açıklama
function describeWeather(code: number): string {
  if (code === 0) return 'Açık';
  if (code === 1) return 'Çoğunlukla açık';
  if (code === 2) return 'Parçalı bulutlu';
  if (code === 3) return 'Kapalı';
  if (code === 45 || code === 48) return 'Sisli';
  if (code >= 51 && code <= 57) return 'Çisenti';
  if (code >= 61 && code <= 67) return 'Yağmurlu';
  if (code >= 71 && code <= 77) return 'Karlı';
  if (code >= 80 && code <= 82) return 'Sağanak yağış';
  if (code === 85 || code === 86) return 'Kar sağanağı';
  if (code >= 95) return 'Fırtınalı';
  return 'Bilinmiyor';
}

/** Hava durumu kendi sunucumuz üzerinden alınır (kullanıcının IP adresi Open-Meteo'ya gitmez). */
export async function fetchWeather(latitude: number, longitude: number): Promise<Weather> {
  const { data, error } = await supabase.functions.invoke<any>('weather', { body: { latitude, longitude } });
  if (error || !data?.current) {
    throw new Error('Hava durumu alınamadı.');
  }

  return {
    temperature: data.current.temperature_2m,
    feelsLike: data.current.apparent_temperature,
    tempMax: data.daily.temperature_2m_max[0],
    tempMin: data.daily.temperature_2m_min[0],
    precipitationProbability: data.daily.precipitation_probability_max[0] ?? 0,
    windSpeed: data.current.wind_speed_10m,
    weatherCode: data.current.weather_code,
    description: describeWeather(data.current.weather_code),
  };
}