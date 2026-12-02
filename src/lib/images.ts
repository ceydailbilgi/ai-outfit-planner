import { decode } from 'base64-arraybuffer';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from './supabase';

export const BUCKET = 'closet-images';
const MAX_SIDE = 1024;

export type PickedImage = { uri: string; base64: string };

/** Kameradan çeker ya da galeriden seçer; 1024 px'e küçültüp JPEG olarak döndürür. */
export async function pickImage(source: 'camera' | 'library'): Promise<PickedImage | null> {
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  };

  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new Error('Kamera izni verilmedi. Ayarlardan izin verebilir ya da galeriden seçebilirsin.');
    }
    result = await ImagePicker.launchCameraAsync(options);
  } else {
    // Android 13+ sistem fotoğraf seçicisini kullanır, ek izin gerekmez.
    result = await ImagePicker.launchImageLibraryAsync(options);
  }

  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;

  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > MAX_SIDE) {
    context.resize(asset.width >= asset.height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  }
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.75, base64: true });

  if (!saved.base64) throw new Error('Fotoğraf işlenemedi.');
  return { uri: saved.uri, base64: saved.base64 };
}

/** Fotoğrafı kullanıcının klasörüne yükler, depodaki yolunu döndürür. */
export async function uploadImage(userId: string, base64: string): Promise<string> {
  const random = Math.random().toString(36).slice(2, 8);
  const path = `${userId}/${Date.now()}-${random}.jpg`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, decode(base64), { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  return path;
}

export async function removeImages(paths: string[]): Promise<void> {
  const valid = paths.filter(Boolean);
  if (valid.length === 0) return;
  const { error } = await supabase.storage.from(BUCKET).remove(valid);
  if (error) console.warn('Fotoğraf silinemedi:', error.message);
}

/** Özel bucket'taki fotoğraflar için 1 saatlik görüntüleme bağlantıları üretir. */
export async function signedUrls(paths: string[]): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter(Boolean))];
  if (unique.length === 0) return {};
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(unique, 60 * 60);
  if (error) throw error;
  const map: Record<string, string> = {};
  for (const entry of data ?? []) {
    if (entry.path && entry.signedUrl) map[entry.path] = entry.signedUrl;
  }
  return map;
}
