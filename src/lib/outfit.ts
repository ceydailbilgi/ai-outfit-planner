import type { Weather } from './weather';

export type ClosetItem = {
  id: string;
  image_url: string;
  category: string;
  sub_category: string | null;
  color: string | null;
  seasons: string[];
  warmth_rating: number;
};

// Hissedilen sıcaklığa göre hedef sıcaklık tutma derecesi (1-5).
// Bu eşikler benim kabaca seçtiğim değerler, kendi tercihine göre değiştir.
export function targetWarmth(feelsLike: number): number {
  if (feelsLike >= 28) return 1;
  if (feelsLike >= 22) return 2;
  if (feelsLike >= 15) return 3;
  if (feelsLike >= 8) return 4;
  return 5;
}

// Hedef dereceye 1 puan yakın olan parçaları seçer.
export function filterByWeather(items: ClosetItem[], weather: Weather) {
  const target = targetWarmth(weather.feelsLike);
  return {
    target,
    items: items.filter((item) => Math.abs(item.warmth_rating - target) <= 1),
  };
}

export function groupByCategory(items: ClosetItem[]): Record<string, ClosetItem[]> {
  const groups: Record<string, ClosetItem[]> = {};
  for (const item of items) {
    const key = item.category.trim().toLowerCase() || 'diğer';
    if (!groups[key]) groups[key] = [];
    groups[key].push(item);
  }
  return groups;
}