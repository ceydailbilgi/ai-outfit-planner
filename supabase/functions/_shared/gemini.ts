// Google Gemini çağrısı. Model bulunamazsa sıradaki modeli dener.
//
// Anahtar: önce faturalandırması açık projenin anahtarı (GEMINI_TRYON_API_KEY) kullanılır.
// Ücretli Gemini API'de gönderilen veriler Google'ın ürünlerini geliştirmek için kullanılmaz;
// ücretsiz katmanda kullanılabilir. Bu yüzden ücretsiz anahtar (GEMINI_API_KEY) yalnızca
// ücretli anahtar tanımlı değilse kullanılır.
// İsteğe bağlı:    GEMINI_MODEL (önce bu denenir)

const FALLBACK_MODELS = ['gemini-flash-latest', 'gemini-2.5-flash', 'gemini-flash-lite-latest'];

export class GeminiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/**
 * Kullanıcıya gösterilecek sade Türkçe mesaj. Teknik ayrıntı (durum kodu, Google'ın
 * açıklaması) yalnızca sunucu kayıtlarına (Logs) yazılır.
 */
export function geminiUserMessage(error: unknown): string {
  if (error instanceof GeminiError) {
    console.error(`Gemini unavailable: status ${error.status}`);
    if (error.status === 429) return 'Yapay zekâ stilist şu an çok yoğun, biraz sonra tekrar dene.';
    return 'Yapay zekâ stilist şu an kullanılamıyor.';
  }
  return 'Yapay zekâ stilist şu an kullanılamıyor.';
}

/** Metin istemi gönderir, JSON yanıtı ayrıştırıp döndürür. */
export async function generateJson(prompt: string): Promise<unknown> {
  const apiKey = Deno.env.get('GEMINI_TRYON_API_KEY') || Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) throw new GeminiError(500, 'Gemini API anahtarı tanımlı değil');

  const preferred = Deno.env.get('GEMINI_MODEL');
  const models = [...new Set([preferred, ...FALLBACK_MODELS].filter(Boolean) as string[])];

  let lastError: GeminiError | null = null;
  for (const model of models) {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey.trim() },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.8 },
        }),
      },
    );

    if (!response.ok) {
      const body = await response.text();
      console.error(`Gemini error ${response.status} (${model}): ${body.slice(0, 500)}`);
      lastError = new GeminiError(response.status, body);
      if (response.status === 404) continue; // bu model yok, sıradakini dene
      throw lastError;
    }

    const data = await response.json();
    const text: string =
      data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
    try {
      return JSON.parse(text.replace(/```json|```/g, '').trim());
    } catch {
      console.error(`Gemini JSON parse error (${model}): ${text.slice(0, 300)}`);
      throw new Error('parse');
    }
  }
  throw lastError ?? new GeminiError(404, 'Model bulunamadı');
}
