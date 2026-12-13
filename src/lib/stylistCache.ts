import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Occasion } from './ai';
import { supabase } from './supabase';

/** Bugün yapay zekâdan alınan öneri: sekme her açıldığında yeniden istek atılmasın diye saklanır. */
export type SavedSuggestion = {
  itemIds: string[];
  explanation: string;
  missing: string;
};

type Stored = { date: string; byOccasion: Partial<Record<Occasion, SavedSuggestion>> };

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function storageKey(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  return userId ? `stylist-suggestion:${userId}` : null;
}

async function read(): Promise<Stored | null> {
  const key = await storageKey();
  if (!key) return null;
  try {
    const raw = await AsyncStorage.getItem(key);
    const stored = raw ? (JSON.parse(raw) as Stored) : null;
    return stored?.date === today() ? stored : null; // yalnızca bugünün önerileri geçerli
  } catch {
    return null;
  }
}

export async function loadSuggestion(occasion: Occasion): Promise<SavedSuggestion | null> {
  return (await read())?.byOccasion[occasion] ?? null;
}

export async function saveSuggestion(occasion: Occasion, suggestion: SavedSuggestion): Promise<void> {
  const key = await storageKey();
  if (!key) return;
  const stored = (await read()) ?? { date: today(), byOccasion: {} };
  stored.byOccasion[occasion] = suggestion;
  try {
    await AsyncStorage.setItem(key, JSON.stringify(stored));
  } catch {
    // saklanamazsa bir sonraki açılışta kural tabanlı öneri gösterilir
  }
}
