import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Notice } from '../../src/components/ui';
import { categoryLabel, fetchCloset, markWorn, type ClosetItem } from '../../src/lib/closet';
import { getCoords } from '../../src/lib/location';
import { buildOutfit, type Outfit, type Slot } from '../../src/lib/outfit';
import { fetchWeather, type Weather } from '../../src/lib/weather';
import { colors, radius } from '../../src/theme';

const SLOT_LABELS: Record<Slot, string> = {
  top: 'üst',
  bottom: 'alt',
  dress: 'elbise',
  outerwear: 'dış giyim',
  shoes: 'ayakkabı',
  accessory: 'aksesuar',
};

export default function TodayScreen() {
  const [weather, setWeather] = useState<Weather | null>(null);
  const [latitude, setLatitude] = useState<number | undefined>();
  const [items, setItems] = useState<ClosetItem[]>([]);
  const [outfit, setOutfit] = useState<Outfit<ClosetItem> | null>(null);
  const [usingDefault, setUsingDefault] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [marking, setMarking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const coords = await getCoords();
      setUsingDefault(coords.isDefault);
      setLatitude(coords.latitude);
      const [w, closet] = await Promise.all([fetchWeather(coords.latitude, coords.longitude), fetchCloset()]);
      setWeather(w);
      setItems(closet);
      setOutfit(buildOutfit(closet, w, { latitude: coords.latitude }));
    } catch (e: any) {
      setError(e?.message || 'Veriler alınırken bir hata oluştu.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const shuffle = () => {
    if (weather) setOutfit(buildOutfit(items, weather, { latitude }));
  };

  const wearToday = async () => {
    if (!outfit || outfit.pieces.length === 0) return;
    setMarking(true);
    try {
      await markWorn(outfit.pieces.map((p) => p.item.id));
      Alert.alert('Harika!', 'Kombin bugün giyildi olarak kaydedildi. Önümüzdeki günlerde farklı parçalar öneririm.');
      load();
    } catch (e: any) {
      Alert.alert('Hata', e?.message || 'Kaydedilemedi.');
    } finally {
      setMarking(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
          />
        }
      >
        <Text style={styles.title}>Bugün ne giysem?</Text>

        {loading && <ActivityIndicator style={{ marginTop: 40 }} size="large" color={colors.primary} />}
        {error && !loading && <Notice tone="danger" text={error} />}

        {weather && !loading && (
          <>
            <Card style={styles.weather}>
              <View style={{ flex: 1 }}>
                <Text style={styles.temp}>{Math.round(weather.temperature)}°</Text>
                <Text style={styles.description}>{weather.description}</Text>
              </View>
              <View style={styles.weatherDetails}>
                <Text style={styles.detail}>Hissedilen {Math.round(weather.feelsLike)}°</Text>
                <Text style={styles.detail}>
                  {Math.round(weather.tempMin)}° / {Math.round(weather.tempMax)}°
                </Text>
                <Text style={styles.detail}>Yağış %{weather.precipitationProbability}</Text>
                <Text style={styles.detail}>Rüzgâr {Math.round(weather.windSpeed)} km/sa</Text>
              </View>
            </Card>

            {usingDefault && (
              <Text style={styles.note}>Konum izni verilmediği için varsayılan konumun (Adana) havası gösteriliyor.</Text>
            )}
            {weather.precipitationProbability >= 50 && (
              <Notice text="☔ Yağış ihtimali yüksek, şemsiye ya da yağmurluk almayı unutma." />
            )}

            <Text style={styles.section}>Önerilen kombin</Text>

            {items.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Ionicons name="sparkles-outline" size={36} color={colors.primary} />
                <Text style={styles.emptyText}>Kombin önerebilmem için önce gardırobuna birkaç parça ekle.</Text>
                <Button title="Kıyafet ekle" onPress={() => router.navigate('/add')} />
              </Card>
            ) : (
              outfit && (
                <>
                  <View style={styles.pieces}>
                    {outfit.pieces.map(({ slot, item }) => (
                      <View key={item.id} style={styles.piece}>
                        <Image
                          source={item.imageUri ? { uri: item.imageUri, cacheKey: item.image_path ?? undefined } : null}
                          style={styles.pieceImage}
                          contentFit="cover"
                        />
                        <Text style={styles.pieceName} numberOfLines={1}>
                          {item.sub_category || categoryLabel(item.category)}
                        </Text>
                        <Text style={styles.pieceMeta} numberOfLines={1}>
                          {SLOT_LABELS[slot]} · {item.color || '-'}
                        </Text>
                      </View>
                    ))}
                  </View>

                  {outfit.missing.length > 0 && (
                    <Text style={styles.note}>
                      Daha iyi bir kombin için gardırobuna şunları ekleyebilirsin:{' '}
                      {outfit.missing.map((m) => SLOT_LABELS[m]).join(', ')}.
                    </Text>
                  )}

                  <View style={styles.row}>
                    <Button title="🔀  Başka kombin" variant="secondary" onPress={shuffle} style={styles.flex} />
                    <Button
                      title="✓  Bunu giydim"
                      onPress={wearToday}
                      loading={marking}
                      disabled={outfit.pieces.length === 0}
                      style={styles.flex}
                    />
                  </View>
                </>
              )
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, gap: 16, paddingBottom: 40 },
  title: { fontSize: 26, fontWeight: '800', color: colors.text },
  weather: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primary, borderColor: colors.primary },
  temp: { fontSize: 56, fontWeight: '800', color: '#fff' },
  description: { fontSize: 18, color: '#fff', fontWeight: '600' },
  weatherDetails: { gap: 4, alignItems: 'flex-end' },
  detail: { fontSize: 14, color: '#E9E4FF' },
  note: { fontSize: 13, color: colors.warning },
  section: { fontSize: 18, fontWeight: '700', color: colors.text, marginTop: 4 },
  pieces: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  piece: {
    width: '47%',
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pieceImage: { width: '100%', aspectRatio: 1, borderRadius: radius.sm, backgroundColor: colors.primarySoft },
  pieceName: { marginTop: 8, fontWeight: '700', color: colors.text, textTransform: 'capitalize' },
  pieceMeta: { fontSize: 12, color: colors.muted },
  row: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
  emptyCard: { alignItems: 'center', gap: 12 },
  emptyText: { textAlign: 'center', color: colors.muted, fontSize: 15 },
});
