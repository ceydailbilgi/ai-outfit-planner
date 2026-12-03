// Google Gemini çağrısı. Model bulunamazsa sıradaki modeli dener.
//
// Gerekli secret:  GEMINI_API_KEY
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

/** Kullanıcıya gösterilecek Türkçe mesaj (sondaki kod sorun gidermeye yardım eder). */
export function geminiUserMessage(error: unknown): string {
  if (error instanceof GeminiError) {
    if (error.status === 400 || error.status === 401 || error.status === 403) {
      return `Yapay zekâ anahtarı geçersiz ya da yetkisiz (Gemini ${error.status}).`;
    }
    if (error.status === 429) {
      return 'Yapay zekâ kullanım kotası doldu, biraz sonra tekrar dene (Gemini 429).';
    }
    if (error.status === 404) return 'Yapay zekâ modeli bulunamadı (Gemini 404).';
    return `Yapay zekâ şu anda yanıt veremiyor (Gemini ${error.status}).`;
  }
  return 'Yapay zekâ yanıtı okunamadı.';
}

/** Metin istemi gönderir, JSON yanıtı ayrıştırıp döndürür. */
export async function generateJson(prompt: string): Promise<unknown> {
  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) throw new GeminiError(500, 'GEMINI_API_KEY tanımlı değil');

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
