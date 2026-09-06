import { GoogleGenerativeAI } from '@google/generative-ai';

const apiKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY;

if (!apiKey) {
  console.warn('Gemini API anahtarı bulunamadı! .env dosyasını kontrol edin.');
}

const genAI = new GoogleGenerativeAI(apiKey || '');

export async function analyzeImageWithGemini(base64Image: string) {
  try {
    // Model adını 'gemini-1.5-flash' olarak doğruluyoruz
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

    const prompt = `Analiz et ve YALNIZCA şu JSON formatında yanıt ver (başka hiçbir metin veya markdown ekleme):
    {
      "category": "top | bottom | shoes | outerwear | accessory",
      "sub_category": "kıyafet türü (örn: t-shirt, jeans, jacket)",
      "color": "ana renk (ingilizce)",
      "seasons": ["summer", "winter", "spring", "autumn"],
      "warmth_rating": 1-5 arası sayı (1 en ince, 5 en kalın)
    }`;

    const imagePart = {
      inlineData: {
        data: base64Image,
        mimeType: 'image/jpeg',
      },
    };

    const result = await model.generateContent([prompt, imagePart]);
    const responseText = result.response.text();
    
    // JSON metnini temizle ve ayrıştır
    const cleanJson = responseText.replace(/```json|```/g, '').trim();
    return JSON.parse(cleanJson);
  } catch (error) {
    console.error('Gemini API Hatası:', error);
    throw error;
  }
}