import { supabase } from './supabase';
import { t } from '../i18n';

export const MANNEQUINS = [
  { value: 'female', label: t('body.female') },
  { value: 'male', label: t('body.male') },
] as const;

export const BODY_TYPES = [
  { value: 'slim', label: t('body.slim') },
  { value: 'average', label: t('body.average') },
  { value: 'full', label: t('body.full') },
  { value: 'broad', label: t('body.broad') },
] as const;

export const HEIGHT_CLASSES = [
  { value: 'short', label: t('height.short') },
  { value: 'average', label: t('height.average') },
  { value: 'tall', label: t('height.tall') },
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
  return t('body.summary', {
    m: labelOf(MANNEQUINS, p.mannequin),
    b: labelOf(BODY_TYPES, p.body_type),
    h: labelOf(HEIGHT_CLASSES, p.height_class),
  });
}

export async function fetchBodyProfile(): Promise<BodyProfile | null> {
  const { data, error } = await supabase.from('profiles').select('mannequin, body_type, height_class').maybeSingle();
  if (error) throw error;
  return data as BodyProfile | null;
}

export async function saveBodyProfile(profile: BodyProfile): Promise<void> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error(t('err.noSession'));
  const { error } = await supabase
    .from('profiles')
    .upsert({ user_id: data.user.id, ...profile, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
  if (error) throw error;
}
