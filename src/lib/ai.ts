import { functionErrorMessage, supabase } from './supabase';
import type { Weather } from './weather';
import { lang, t } from '../i18n';

export const OCCASIONS = [
  { value: 'gunluk', label: t('occ.gunluk') },
  { value: 'okul', label: t('occ.okul') },
  { value: 'is', label: t('occ.is') },
  { value: 'davet', label: t('occ.davet') },
  { value: 'spor', label: t('occ.spor') },
  { value: 'bulusma', label: t('occ.bulusma') },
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
      lang,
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
  if (error) throw new Error(await functionErrorMessage(error, t('ai.failed')));
  if (!data?.itemIds?.length) throw new Error(t('ai.empty'));
  return data;
}
