import { GoogleGenerativeAI } from '@google/generative-ai';

const apiKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
// The model name is configurable because Google retires older models over time.
const modelName = process.env.EXPO_PUBLIC_GEMINI_MODEL || 'gemini-2.5-flash';

const VALID_SEASONS = ['summer', 'winter', 'spring', 'autumn'];

export interface ClothingAnalysis {
  category: string; // top | bottom | shoes | outerwear | accessory
  sub_category: string;
  color: string;
  seasons: string[];
  warmth_rating: number; // 1 (very light) to 5 (very warm)
}

const PROMPT = `Analyze the clothing item in the image and answer ONLY with JSON in this exact format
(no other text, no markdown):
{
  "category": "top | bottom | shoes | outerwear | accessory",
  "sub_category": "type of garment, e.g. t-shirt, jeans, jacket",
  "color": "main color, in English",
  "seasons": ["summer", "winter", "spring", "autumn"],
  "warmth_rating": a number from 1 (very light) to 5 (very warm)
}`;

/** Parse the model's reply and make sure the result has the shape the app expects. */
function parseAnalysis(text: string): ClothingAnalysis {
  const cleaned = text.replace(/```json|```/g, '').trim();
  const raw = JSON.parse(cleaned);

  const warmth = Number(raw.warmth_rating);
  return {
    category: String(raw.category ?? '').toLowerCase().trim(),
    sub_category: String(raw.sub_category ?? '').toLowerCase().trim(),
    color: String(raw.color ?? '').toLowerCase().trim(),
    seasons: Array.isArray(raw.seasons)
      ? raw.seasons.map((s: unknown) => String(s).toLowerCase()).filter((s: string) => VALID_SEASONS.includes(s))
      : [],
    warmth_rating: Number.isFinite(warmth) ? Math.min(5, Math.max(1, Math.round(warmth))) : 3,
  };
}

export async function analyzeImageWithGemini(base64Image: string): Promise<ClothingAnalysis> {
  if (!apiKey) {
    throw new Error('Gemini API key is missing. Set EXPO_PUBLIC_GEMINI_API_KEY in your .env file.');
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: modelName,
    generationConfig: { responseMimeType: 'application/json' },
  });

  const imagePart = { inlineData: { data: base64Image, mimeType: 'image/jpeg' } };

  try {
    const result = await model.generateContent([PROMPT, imagePart]);
    return parseAnalysis(result.response.text());
  } catch (error) {
    console.error('Gemini API error:', error);
    throw error;
  }
}
