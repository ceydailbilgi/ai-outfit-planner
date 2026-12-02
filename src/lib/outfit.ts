// Hava durumuna göre kombin önerisi. Saf mantık: ağ çağrısı yok, test edilebilir.

export type OutfitItem = {
  id: string;
  category: string;
  seasons: string[];
  warmth_rating: number;
  last_worn_at: string | null;
};

export type WeatherInput = {
  feelsLike: number;
  precipitationProbability: number;
};

export type Slot = 'top' | 'bottom' | 'dress' | 'outerwear' | 'shoes' | 'accessory';

export type Outfit<T extends OutfitItem> = {
  target: number;
  pieces: { slot: Slot; item: T }[];
  /** Kombini tamamlamak için gardırobunda eksik olan parça türleri. */
  missing: Slot[];
};

/** Hissedilen sıcaklığa göre hedef sıcaklık tutma derecesi (1-5). */
export function targetWarmth(feelsLike: number): number {
  if (feelsLike >= 28) return 1;
  if (feelsLike >= 22) return 2;
  if (feelsLike >= 15) return 3;
  if (feelsLike >= 8) return 4;
  return 5;
}

/** Tarihe göre mevsim (güney yarımkürede ters çevrilir). */
export function currentSeason(date: Date, latitude = 39): string {
  const month = date.getMonth(); // 0 = Ocak
  const north = month <= 1 || month === 11 ? 'winter' : month <= 4 ? 'spring' : month <= 7 ? 'summer' : 'autumn';
  if (latitude >= 0) return north;
  return { winter: 'summer', summer: 'winter', spring: 'autumn', autumn: 'spring' }[north]!;
}

/** Hedef dereceye en fazla 1 puan uzak parçalar. */
export function filterByWarmth<T extends OutfitItem>(items: T[], target: number): T[] {
  return items.filter((item) => Math.abs(item.warmth_rating - target) <= 1);
}

function daysSince(date: string | null, today: Date): number {
  if (!date) return 365;
  const diff = today.getTime() - new Date(date + 'T00:00:00').getTime();
  return Math.max(0, Math.floor(diff / 86_400_000));
}

/** Düşük puan = daha uygun. */
function score(item: OutfitItem, target: number, season: string, today: Date, random: () => number): number {
  const warmthPenalty = Math.abs(item.warmth_rating - target) * 3;
  const seasonPenalty = item.seasons.length === 0 || item.seasons.includes(season) ? 0 : 1.5;
  const recentPenalty = Math.max(0, 7 - daysSince(item.last_worn_at, today)) * 0.4; // son 7 gün
  return warmthPenalty + seasonPenalty + recentPenalty + random() * 2;
}

function pick<T extends OutfitItem>(
  items: T[],
  slot: Slot,
  target: number,
  season: string,
  today: Date,
  random: () => number,
  maxDistance: number,
): T | null {
  const candidates = items.filter(
    (item) => item.category === slot && Math.abs(item.warmth_rating - target) <= maxDistance,
  );
  if (candidates.length === 0) return null;
  return candidates
    .map((item) => ({ item, s: score(item, target, season, today, random) }))
    .sort((a, b) => a.s - b.s)[0]!.item;
}

export function buildOutfit<T extends OutfitItem>(
  items: T[],
  weather: WeatherInput,
  options: { random?: () => number; today?: Date; latitude?: number } = {},
): Outfit<T> {
  const random = options.random ?? Math.random;
  const today = options.today ?? new Date();
  const season = currentSeason(today, options.latitude);
  const target = targetWarmth(weather.feelsLike);
  const pieces: Outfit<T>['pieces'] = [];
  const missing: Slot[] = [];

  // Önce uygun dereceden ara, bulunamazsa en yakın dereceyle yetin.
  const choose = (slot: Slot) =>
    pick(items, slot, target, season, today, random, 1) ?? pick(items, slot, target, season, today, random, 4);

  const top = choose('top');
  const bottom = choose('bottom');
  const dress = pick(items, 'dress', target, season, today, random, 1);

  const useDress = dress && (!top || !bottom || random() < 0.35);
  if (useDress) {
    pieces.push({ slot: 'dress', item: dress });
  } else {
    if (top) pieces.push({ slot: 'top', item: top });
    else missing.push('top');
    if (bottom) pieces.push({ slot: 'bottom', item: bottom });
    else missing.push('bottom');
  }

  const needsOuterwear = target >= 4 || (target === 3 && random() < 0.5) || weather.precipitationProbability >= 50;
  if (needsOuterwear) {
    const outerwear = choose('outerwear');
    if (outerwear) pieces.push({ slot: 'outerwear', item: outerwear });
    else if (target >= 4) missing.push('outerwear');
  }

  const shoes = choose('shoes');
  if (shoes) pieces.push({ slot: 'shoes', item: shoes });
  else missing.push('shoes');

  if (random() < 0.5) {
    const accessory = choose('accessory');
    if (accessory) pieces.push({ slot: 'accessory', item: accessory });
  }

  return { target, pieces, missing };
}
