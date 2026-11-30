import * as Location from 'expo-location';

export type Coords = {
  latitude: number;
  longitude: number;
  isDefault: boolean; // true ise gerçek konum alınamadı, varsayılan kullanıldı
};

// Konum izni verilmezse ya da alınamazsa kullanılacak varsayılan konum (Adana)
const DEFAULT_COORDS = { latitude: 37.0, longitude: 35.32 };

export async function getCoords(): Promise<Coords> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      return { ...DEFAULT_COORDS, isDefault: true };
    }

    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });

    return {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      isDefault: false,
    };
  } catch {
    return { ...DEFAULT_COORDS, isDefault: true };
  }
}