import { supabase } from './supabase';

export type TryOnResult = {
  imageUrl: string;
  cached: boolean;
  /** Bu ay kalan ücretsiz deneme (yalnızca yeni üretimde) */
  freeLeft?: number;
  /** Kalan paket hakkı (yalnızca yeni üretimde) */
  credits?: number;
};

export class TryOnError extends Error {
  constructor(
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

/** Seçilen kıyafetleri kullanıcının vücut bilgilerine uygun mankene giydirir (sunucuda). */
export async function requestTryOn(itemIds: string[]): Promise<TryOnResult> {
  const { data, error } = await supabase.functions.invoke<TryOnResult>('try-on', { body: { itemIds } });
  if (error) {
    const context = (error as { context?: Response }).context;
    let message = 'Mankende deneme yapılamadı.';
    let code: string | undefined;
    if (context && typeof context.json === 'function') {
      try {
        const body = await context.json();
        message = body?.error ?? body?.message ?? message;
        code = body?.code;
      } catch {
        // gövde JSON değil
      }
    }
    throw new TryOnError(message, code);
  }
  if (!data?.imageUrl) throw new TryOnError('Görsel alınamadı.');
  return data;
}
