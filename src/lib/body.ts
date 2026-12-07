import { supabase } from './supabase';

export const MANNEQUINS = [
  { value: 'female', label: 'Kadın mankeni' },
  { value: 'male', label: 'Erkek mankeni' },
] as const;

export const BODY_TYPES = [
  { value: 'slim', label: 'İnce' },
  { value: 'average', label: 'Orta' },
  { value: 'full', label: 'Dolgun' },
  { value: 'broad', label: 'Geniş omuzlu' },
] as const;

export const HEIGHT_CLASSES = [
  { value: 'short', label: 'Kısa' },
  { value: 'average', label: 'Orta' },
  { value: 'tall', label: 'Uzun' },
] as const;

/** Mankende deneme için kullanıcının seçtiği hazır manken (boy/kilo rakamı tutulmaz). */
export type BodyProfile = {
  mannequin: string;
  body_type: string;
  height_class: string;
};

const labelOf = (list: readonly { value: string; label: string }[], value: string) =>
  list.find((x) => x.value === value)?.label ?? value;

export function bodySummary(p: BodyProfile): string {
  return `${labelOf(MANNEQUINS, p.mannequin)} · ${labelOf(BODY_TYPES, p.body_type)} yapı · ${labelOf(HEIGHT_CLASSES, p.height_class)} boy`;
}

export async function fetchBodyProfile(): Promise<BodyProfile | null> {
  const { data, error } = await supabase.from('profiles').select('mannequin, body_type, height_class').maybeSingle();
  if (error) throw error;
  return data as BodyProfile | null;
}

export async function saveBodyProfile(profile: BodyProfile): Promise<void> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error('Oturum bulunamadı.');
  const { error } = await supabase
    .from('profiles')
    .upsert({ user_id: data.user.id, ...profile, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
  if (error) throw error;
}
