import { functionErrorMessage, supabase } from './supabase';
import type { Weather } from './weather';

export const OCCASIONS = [
  { value: 'gunluk', label: 'Günlük' },
  { value: 'okul', label: 'Okul' },
  { value: 'is', label: 'İş' },
  { value: 'davet', label: 'Davet' },
  { value: 'spor', label: 'Spor' },
  { value: 'bulusma', label: 'Buluşma' },
] as const;

export type Occasion = (typeof OCCASIONS)[number]['value'];

export type StylistSuggestion = {
  itemIds: string[];
  explanation: string;
  missing: string;
};

/**
 * Sunucudaki `suggest-outfit` fonksiyonundan yapay zekâ kombin önerisi ister.
 * Gardırop sunucuda okunur; Gemini'ye fotoğraf değil, yalnızca yazılı bilgiler gider.
 */
export async function suggestOutfit(params: {
  weather: Weather;
  occasion: Occasion;
  season: string;
  exclude?: string[];
}): Promise<StylistSuggestion> {
  const { weather } = params;
  const { data, error } = await supabase.functions.invoke<StylistSuggestion>('suggest-outfit', {
    body: {
      occasion: params.occasion,
      season: params.season,
      exclude: params.exclude ?? [],
      weather: {
        temperature: weather.temperature,
        feelsLike: weather.feelsLike,
        tempMin: weather.tempMin,
        tempMax: weather.tempMax,
        precipitationProbability: weather.precipitationProbability,
        windSpeed: weather.windSpeed,
        description: weather.description,
      },
    },
  });
  if (error) throw new Error(await functionErrorMessage(error, 'Yapay zekâ önerisi alınamadı.'));
  if (!data?.itemIds?.length) throw new Error('Yapay zekâ bir kombin önermedi.');
  return data;
}
