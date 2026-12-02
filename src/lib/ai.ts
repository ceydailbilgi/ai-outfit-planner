import { functionErrorMessage, supabase } from './supabase';

export interface ClothingAnalysis {
  category: string;
  sub_category: string;
  color: string;
  seasons: string[];
  warmth_rating: number;
  is_clothing: boolean;
}

/**
 * Fotoğrafı sunucudaki `analyze-clothing` fonksiyonuna gönderir.
 * Gemini anahtarı uygulamada değil, Supabase secret'larında durur.
 */
export async function analyzeClothing(base64Image: string): Promise<ClothingAnalysis> {
  const { data, error } = await supabase.functions.invoke<ClothingAnalysis>('analyze-clothing', {
    body: { image: base64Image, mimeType: 'image/jpeg' },
  });
  if (error) {
    throw new Error(await functionErrorMessage(error, 'Görsel analiz edilemedi.'));
  }
  if (!data) throw new Error('Yapay zekâdan yanıt gelmedi.');
  return data;
}
