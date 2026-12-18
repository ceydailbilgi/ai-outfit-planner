import { supabase } from './supabase';
import { t } from '../i18n';

/** Kullanıcının kaydettiği kombin. Parçalar kimlikleriyle tutulur; fotoğraflar gardıroptan gelir. */
export type FavoriteOutfit = {
  id: string;
  name: string | null;
  item_ids: string[];
  occasion: string | null;
  created_at: string;
};

export const MAX_FAVORITES = 50;
const COLUMNS = 'id, name, item_ids, occasion, created_at';

/** Aynı parçalardan oluşan kombin mi? (sıra önemsiz) */
export function sameItems(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return b.every((id) => set.has(id));
}

export async function fetchFavorites(): Promise<FavoriteOutfit[]> {
  const { data, error } = await supabase
    .from('favorite_outfits')
    .select(COLUMNS)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as FavoriteOutfit[];
}

export async function saveFavorite(itemIds: string[], name: string, occasion?: string): Promise<FavoriteOutfit> {
  const trimmed = name.trim().slice(0, 40);
  const { data, error } = await supabase
    .from('favorite_outfits')
    .insert({ item_ids: itemIds.slice(0, 6), name: trimmed || null, occasion: occasion ?? null })
    .select(COLUMNS)
    .single();
  if (error) {
    if (error.message?.includes('favorite_limit')) throw new Error(t('fav.limit', { n: MAX_FAVORITES }));
    throw new Error(t('fav.saveFailed'));
  }
  return data as FavoriteOutfit;
}

export async function deleteFavorite(id: string): Promise<void> {
  const { error } = await supabase.from('favorite_outfits').delete().eq('id', id);
  if (error) throw error;
}
