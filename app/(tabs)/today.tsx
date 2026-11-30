import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
    ActivityIndicator,
    Image,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { getCoords } from '../../src/lib/location';
import { filterByWeather, groupByCategory, type ClosetItem } from '../../src/lib/outfit';
import { supabase } from '../../src/lib/supabase';
import { fetchWeather, type Weather } from '../../src/lib/weather';

export default function TodayScreen() {
  const [weather, setWeather] = useState<Weather | null>(null);
  const [items, setItems] = useState<ClosetItem[]>([]);
  const [usingDefault, setUsingDefault] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const coords = await getCoords();
      setUsingDefault(coords.isDefault);

      const [weatherResult, closetResult] = await Promise.all([
        fetchWeather(coords.latitude, coords.longitude),
        supabase
          .from('closet_items')
          .select('id, image_url, category, sub_category, color, seasons, warmth_rating')
          .order('created_at', { ascending: false }),
      ]);

      if (closetResult.error) throw closetResult.error;

      setWeather(weatherResult);
      setItems((closetResult.data as ClosetItem[]) ?? []);
    } catch (e: any) {
      setError(e?.message || 'Veriler alınırken bir hata oluştu.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Sekmeye her girildiğinde yeniden yükle (yeni kıyafet eklenmiş olabilir)
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const suggestion = weather ? filterByWeather(items, weather) : null;
  const groups = suggestion ? groupByCategory(suggestion.items) : {};

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Bugün</Text>

      {loading && (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#6200ee" />
          <Text style={styles.muted}>Yükleniyor...</Text>
        </View>
      )}

      {error && !loading && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {weather && !loading && (
        <>
          <View style={styles.card}>
            <Text style={styles.temp}>{Math.round(weather.temperature)}°C</Text>
            <Text style={styles.description}>{weather.description}</Text>
            <Text style={styles.detail}>Hissedilen: {Math.round(weather.feelsLike)}°C</Text>
            <Text style={styles.detail}>
              En düşük {Math.round(weather.tempMin)}° / en yüksek {Math.round(weather.tempMax)}°
            </Text>
            <Text style={styles.detail}>Yağış ihtimali: %{weather.precipitationProbability}</Text>
            <Text style={styles.detail}>Rüzgar: {Math.round(weather.windSpeed)} km/s</Text>
            {usingDefault && (
              <Text style={styles.note}>
                Konum izni verilmedi, varsayılan konum (Adana) kullanılıyor.
              </Text>
            )}
          </View>

          {weather.precipitationProbability >= 50 && (
            <View style={styles.rainBox}>
              <Text style={styles.rainText}>
                ☔ Yağış ihtimali yüksek, yanına şemsiye ya da yağmurluk al.
              </Text>
            </View>
          )}

          <Text style={styles.sectionTitle}>
            Bugüne uygun parçalar (sıcaklık derecesi {suggestion?.target ?? '-'} civarı)
          </Text>

          {items.length === 0 && (
            <Text style={styles.muted}>Gardırobunda henüz kıyafet yok.</Text>
          )}

          {items.length > 0 && suggestion && suggestion.items.length === 0 && (
            <Text style={styles.muted}>
              Bu hava için uygun derecede kıyafetin yok. Sıcaklık tutma derecelerini kontrol et.
            </Text>
          )}

          {Object.entries(groups).map(([category, list]) => (
            <View key={category} style={styles.group}>
              <Text style={styles.groupTitle}>{category}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {list.map((item) => (
                  <View key={item.id} style={styles.itemCard}>
                    <Image source={{ uri: item.image_url }} style={styles.itemImage} />
                    <Text style={styles.itemText} numberOfLines={1}>
                      {item.sub_category || item.category}
                    </Text>
                    <Text style={styles.itemMeta} numberOfLines={1}>
                      {item.color || '-'} · derece {item.warmth_rating}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            </View>
          ))}
        </>
      )}

      <TouchableOpacity style={styles.button} onPress={load} disabled={loading}>
        <Text style={styles.buttonText}>Yenile</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  content: { padding: 20, paddingTop: 60, gap: 16 },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1a1a1a',
    textAlign: 'center',
  },
  center: { alignItems: 'center', gap: 10, marginTop: 30 },
  muted: { color: '#6c757d' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#dee2e6',
  },
  temp: { fontSize: 56, fontWeight: 'bold', color: '#1a1a1a' },
  description: { fontSize: 20, color: '#6200ee', fontWeight: '600', marginBottom: 8 },
  detail: { fontSize: 15, color: '#495057' },
  note: { fontSize: 13, color: '#e67700', marginTop: 10, textAlign: 'center' },
  rainBox: {
    backgroundColor: '#e7f5ff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#a5d8ff',
  },
  rainText: { color: '#1864ab', fontSize: 14 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1a1a1a' },
  group: { gap: 8 },
  groupTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#495057',
    textTransform: 'capitalize',
  },
  itemCard: {
    width: 120,
    marginRight: 12,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 8,
    borderWidth: 1,
    borderColor: '#dee2e6',
  },
  itemImage: { width: '100%', height: 104, borderRadius: 8, backgroundColor: '#e9ecef' },
  itemText: { marginTop: 6, fontSize: 13, fontWeight: '600', color: '#1a1a1a' },
  itemMeta: { fontSize: 12, color: '#6c757d' },
  errorBox: {
    backgroundColor: '#fff5f5',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#ffc9c9',
  },
  errorText: { color: '#c92a2a' },
  button: {
    backgroundColor: '#6200ee',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
});