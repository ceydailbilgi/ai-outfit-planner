import { supabase } from './supabase';

/**
 * Base64 veya URI formatındaki görseli Supabase Storage'a yükler ve public URL döndürür.
 */
export async function uploadClosetImage(base64Data: string, userId: string): Promise<string> {
  try {
    const fileName = `${userId}/${Date.now()}.jpg`;
    
    // Uint8Array dönüşümü
    const byteCharacters = atob(base64Data);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);

    const { data, error } = await supabase.storage
      .from('closet-images')
      .upload(fileName, byteArray, {
        contentType: 'image/jpeg',
        upsert: true,
      });

    if (error) throw error;

    const { data: publicUrlData } = supabase.storage
      .from('closet-images')
      .getPublicUrl(fileName);

    return publicUrlData.publicUrl;
  } catch (error) {
    console.error('Görsel Yükleme Hatası:', error);
    throw error;
  }
}
