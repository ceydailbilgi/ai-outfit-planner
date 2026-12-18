import * as Location from 'expo-location';
import { regionCode } from '../i18n';

export type Coords = {
  latitude: number;
  longitude: number;
  isDefault: boolean; // true ise gerçek konum alınamadı, varsayılan kullanıldı
  city?: string; // varsayılan konumun adı
};

type Place = { latitude: number; longitude: number; city: string };

// Konum izni verilmezse telefonun ülkesine göre kullanılacak varsayılan şehir.
const DEFAULTS: Record<string, Place> = {
  TR: { latitude: 37.0, longitude: 35.32, city: 'Adana' },
  US: { latitude: 40.71, longitude: -74.01, city: 'New York' },
  GB: { latitude: 51.51, longitude: -0.13, city: 'London' },
  DE: { latitude: 52.52, longitude: 13.41, city: 'Berlin' },
  FR: { latitude: 48.86, longitude: 2.35, city: 'Paris' },
  NL: { latitude: 52.37, longitude: 4.9, city: 'Amsterdam' },
  BE: { latitude: 50.85, longitude: 4.35, city: 'Brussels' },
  AT: { latitude: 48.21, longitude: 16.37, city: 'Vienna' },
  CH: { latitude: 47.38, longitude: 8.54, city: 'Zurich' },
  IT: { latitude: 41.9, longitude: 12.5, city: 'Rome' },
  ES: { latitude: 40.42, longitude: -3.7, city: 'Madrid' },
  PT: { latitude: 38.72, longitude: -9.14, city: 'Lisbon' },
  IE: { latitude: 53.35, longitude: -6.26, city: 'Dublin' },
  SE: { latitude: 59.33, longitude: 18.07, city: 'Stockholm' },
  NO: { latitude: 59.91, longitude: 10.75, city: 'Oslo' },
  DK: { latitude: 55.68, longitude: 12.57, city: 'Copenhagen' },
  FI: { latitude: 60.17, longitude: 24.94, city: 'Helsinki' },
  PL: { latitude: 52.23, longitude: 21.01, city: 'Warsaw' },
  GR: { latitude: 37.98, longitude: 23.73, city: 'Athens' },
  AZ: { latitude: 40.41, longitude: 49.87, city: 'Baku' },
  CY: { latitude: 35.17, longitude: 33.36, city: 'Nicosia' },
  CA: { latitude: 43.65, longitude: -79.38, city: 'Toronto' },
  MX: { latitude: 19.43, longitude: -99.13, city: 'Mexico City' },
  BR: { latitude: -23.55, longitude: -46.63, city: 'São Paulo' },
  AR: { latitude: -34.6, longitude: -58.38, city: 'Buenos Aires' },
  AU: { latitude: -33.87, longitude: 151.21, city: 'Sydney' },
  NZ: { latitude: -36.85, longitude: 174.76, city: 'Auckland' },
  IN: { latitude: 19.08, longitude: 72.88, city: 'Mumbai' },
  PK: { latitude: 24.86, longitude: 67.0, city: 'Karachi' },
  AE: { latitude: 25.2, longitude: 55.27, city: 'Dubai' },
  SA: { latitude: 24.71, longitude: 46.68, city: 'Riyadh' },
  EG: { latitude: 30.04, longitude: 31.24, city: 'Cairo' },
  NG: { latitude: 6.52, longitude: 3.38, city: 'Lagos' },
  ZA: { latitude: -26.2, longitude: 28.05, city: 'Johannesburg' },
  JP: { latitude: 35.68, longitude: 139.69, city: 'Tokyo' },
  KR: { latitude: 37.57, longitude: 126.98, city: 'Seoul' },
  CN: { latitude: 31.23, longitude: 121.47, city: 'Shanghai' },
  SG: { latitude: 1.35, longitude: 103.82, city: 'Singapore' },
  ID: { latitude: -6.21, longitude: 106.85, city: 'Jakarta' },
  PH: { latitude: 14.6, longitude: 120.98, city: 'Manila' },
  RU: { latitude: 55.76, longitude: 37.62, city: 'Moscow' },
  UA: { latitude: 50.45, longitude: 30.52, city: 'Kyiv' },
};

const FALLBACK: Place = DEFAULTS.GB;

function defaultPlace(): Place {
  return (regionCode && DEFAULTS[regionCode.toUpperCase()]) || FALLBACK;
}

// Sekmeye her dönüldüğünde GPS'e tekrar sorulmasın: gerçek konum 30 dakika saklanır.
const CACHE_MS = 30 * 60 * 1000;
let cached: { at: number; coords: Coords } | null = null;

/** force: true ise önbellek atlanır (aşağı çekip yenileme). */
export async function getCoords(force = false): Promise<Coords> {
  if (!force && cached && Date.now() - cached.at < CACHE_MS) return cached.coords;

  const fallback = (): Coords => {
    const place = defaultPlace();
    return { latitude: place.latitude, longitude: place.longitude, isDefault: true, city: place.city };
  };
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return fallback();

    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });

    const coords: Coords = {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      isDefault: false,
    };
    cached = { at: Date.now(), coords }; // varsayılan konum saklanmaz: izin sonradan verilebilir
    return coords;
  } catch {
    return fallback();
  }
}
