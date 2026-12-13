// Dış katman tespiti (src/lib/outfit.ts içindeki isLayer ile aynı kural).
// Edge Function ayrı dağıtıldığı için burada kendi kopyası tutulur.

const LAYER_WORDS = [
  'hırka', 'hirka', 'kardigan', 'cardigan', 'ceket', 'blazer', 'yelek', 'mont', 'kaban', 'palto',
  'trenç', 'trenc', 'parka', 'yağmurluk', 'yagmurluk', 'pardösü', 'pardesu', 'polar', 'kürk',
  // English
  'jacket', 'coat', 'gilet', 'trench', 'fleece', 'windbreaker', 'anorak', 'poncho', 'bomber', 'puffer',
  'shacket', 'overshirt', 'fur',
];

export function isLayer(item: { category: string; sub_category?: string | null }): boolean {
  if (item.category === 'outerwear') return true;
  if (item.category !== 'top') return false;
  const raw = item.sub_category ?? '';
  // Türkçe (I→ı) ve İngilizce (I→i) küçük harf kurallarının ikisiyle de bak.
  const name = `${raw.toLocaleLowerCase('tr')} ${raw.toLowerCase()}`;
  return LAYER_WORDS.some((word) => name.includes(word));
}
