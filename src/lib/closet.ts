import { removeImages, signedUrls } from './images';
import { supabase } from './supabase';

export const CATEGORIES = [
  { value: 'top', label: 'Üst' },
  { value: 'bottom', label: 'Alt' },
  { value: 'dress', label: 'Elbise / Tulum' },
  { value: 'outerwear', label: 'Dış giyim' },
  { value: 'shoes', label: 'Ayakkabı' },
  { value: 'accessory', label: 'Aksesuar' },
] as const;

export const SEASONS = [
  { value: 'spring', label: 'İlkbahar' },
  { value: 'summer', label: 'Yaz' },
  { value: 'autumn', label: 'Sonbahar' },
  { value: 'winter', label: 'Kış' },
] as const;

export const WARMTH_LABELS: Record<number, string> = {
  1: 'Çok ince',
  2: 'İnce',
  3: 'Orta',
  4: 'Kalın',
  5: 'Çok kalın',
};

export function categoryLabel(value: string): string {
  return CATEGORIES.find((c) => c.value === value)?.label ?? value;
}

export function seasonLabel(value: string): string {
  return SEASONS.find((s) => s.value === value)?.label ?? value;
}

export type ClosetItem = {
  id: string;
  created_at: string;
  image_path: string | null;
  category: string;
  sub_category: string | null;
  color: string | null;
  seasons: string[];
  warmth_rating: number;
  last_worn_at: string | null;
  /** Görüntülemek için süreli URL (veritabanında yok, istemcide eklenir). */
  imageUri: string | null;
};

export type ClosetItemInput = {
  category: string;
  sub_category: string;
  color: string;
  seasons: string[];
  warmth_rating: number;
};

const COLUMNS = 'id, created_at, image_path, image_url, category, sub_category, color, seasons, warmth_rating, last_worn_at';

type Row = Omit<ClosetItem, 'imageUri'> & { image_url: string | null };

/** Eski kayıtlarda yalnızca public URL var; yolunu ondan çıkarır. */
function pathOf(row: Row): string | null {
  if (row.image_path) return row.image_path;
  const marker = '/closet-images/';
  const index = row.image_url?.indexOf(marker) ?? -1;
  return index >= 0 ? row.image_url!.slice(index + marker.length) : null;
}

async function withImages(rows: Row[]): Promise<ClosetItem[]> {
  const paths = rows.map(pathOf).filter((p): p is string => !!p);
  let urls: Record<string, string> = {};
  try {
    urls = await signedUrls(paths);
  } catch (error) {
    console.warn('Görsel bağlantıları alınamadı:', error);
  }
  return rows.map((row) => {
    const path = pathOf(row);
    return {
      id: row.id,
      created_at: row.created_at,
      image_path: path,
      category: row.category,
      sub_category: row.sub_category,
      color: row.color,
      seasons: row.seasons ?? [],
      warmth_rating: row.warmth_rating,
      last_worn_at: row.last_worn_at,
      imageUri: path ? (urls[path] ?? null) : null,
    };
  });
}

export async function fetchCloset(): Promise<ClosetItem[]> {
  const { data, error } = await supabase
    .from('closet_items')
    .select(COLUMNS)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return withImages((data ?? []) as Row[]);
}

export async function fetchItem(id: string): Promise<ClosetItem | null> {
  const { data, error } = await supabase.from('closet_items').select(COLUMNS).eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const [item] = await withImages([data as Row]);
  return item ?? null;
}

export async function insertItem(imagePath: string, input: ClosetItemInput): Promise<void> {
  const { error } = await supabase.from('closet_items').insert({ image_path: imagePath, ...input });
  if (error) throw error;
}

export async function updateItem(id: string, input: ClosetItemInput): Promise<void> {
  const { error } = await supabase.from('closet_items').update(input).eq('id', id);
  if (error) throw error;
}

export async function deleteItem(item: Pick<ClosetItem, 'id' | 'image_path'>): Promise<void> {
  const { error } = await supabase.from('closet_items').delete().eq('id', item.id);
  if (error) throw error;
  if (item.image_path) await removeImages([item.image_path]);
}

/** Seçilen parçaları bugün giyildi olarak işaretler (öneri çeşitliliği için). */
export async function markWorn(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const today = new Date().toISOString().slice(0, 10);
  const { error } = await supabase.from('closet_items').update({ last_worn_at: today }).in('id', ids);
  if (error) throw error;
}
