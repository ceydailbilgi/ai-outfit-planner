
import { GoogleGenerativeAI } from '@google/generative-ai';

const apiKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY;

if (!apiKey) {
  console.warn('Gemini API anahtarı bulunamadı! .env dosyasını kontrol edin.');
}

// Model adları sık değişiyor. Kullanmadan önce güncel adı buradan doğrula:
// https://ai.google.dev/gemini-api/docs/deprecations
const MODEL_NAME = 'gemini-3.5-flash';

const genAI = new GoogleGenerativeAI(apiKey || '');

const CATEGORIES = ['top', 'bottom', 'shoes', 'outerwear', 'accessory'];
const SEASONS = ['summer', 'winter', 'spring', 'autumn'];

export interface ClothingAnalysis {
  category: string;
  sub_category: string;
  color: string;
  seasons: string[];
  warmth_rating: number;
}

const PROMPT = `Bu fotoğraftaki kıyafeti analiz et ve YALNIZCA şu JSON formatında yanıt ver:
{
  "category": "top | bottom | shoes | outerwear | accessory",
  "sub_category": "kıyafet türü (örn: t-shirt, jeans, jacket)",
  "color": "ana renk (ingilizce)",
  "seasons": ["summer", "winter", "spring", "autumn"] içinden uygun olanlar,
  "warmth_rating": 1 ile 5 arası tam sayı (1 en ince, 5 en kalın)
}`;

// Modelin döndürdüğü veriyi doğrular; geçersiz alanları güvenli varsayılanlara çevirir.
function normalize(raw: any): ClothingAnalysis {
  const category = CATEGORIES.includes(raw?.category) ? raw.category : '';

  const seasons = Array.isArray(raw?.seasons)
    ? raw.seasons.filter((s: unknown) => typeof s === 'string' && SEASONS.includes(s))
    : [];

  const rating = Math.round(Number(raw?.warmth_rating));
  const warmth_rating = rating >= 1 && rating <= 5 ? rating : 3;

  return {
    category,
    sub_category: typeof raw?.sub_category === 'string' ? raw.sub_category : '',
    color: typeof raw?.color === 'string' ? raw.color : '',
    seasons,
    warmth_rating,
  };
}

export async function analyzeImageWithGemini(
  base64Image: string,
  mimeType: string = 'image/jpeg'
): Promise<ClothingAnalysis> {
  try {
    const model = genAI.getGenerativeModel({
      model: MODEL_NAME,
      generationConfig: { responseMimeType: 'application/json' },
    });

    const imagePart = {
      inlineData: { data: base64Image, mimeType },
    };

    const result = await model.generateContent([PROMPT, imagePart]);
    const text = result.response.text();

    // JSON modunda gerek olmamalı ama savunmacı olarak çit işaretlerini temizle.
    const cleanJson = text.replace(/```json|```/g, '').trim();
    return normalize(JSON.parse(cleanJson));
  } catch (error) {
    console.error('Gemini API Hatası:', error);
    throw error;
  }
}
