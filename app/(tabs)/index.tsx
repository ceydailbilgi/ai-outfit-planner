import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Chip, Notice } from '../../src/components/ui';
import { OCCASIONS, suggestOutfit, type Occasion } from '../../src/lib/ai';
import { categoryLabel, fetchCloset, markWorn, type ClosetItem } from '../../src/lib/closet';
import { getCoords } from '../../src/lib/location';
import { loadSuggestion, saveSuggestion, type SavedSuggestion } from '../../src/lib/stylistCache';
import { buildOutfit, currentSeason, targetWarmth, type Outfit, type Slot } from '../../src/lib/outfit';
import { fetchWeather, type Weather } from '../../src/lib/weather';
import { colors, radius } from '../../src/theme';
import { t, temp, wind } from '../../src/i18n';

const SLOT_LABELS: Record<Slot, string> = {
  top: t('slot.top'),
  bottom: t('slot.bottom'),
  dress: t('slot.dress'),
  outerwear: t('slot.outerwear'),
  shoes: t('slot.shoes'),
  accessory: t('slot.accessory'),
};

const SLOT_ORDER: Slot[] = ['outerwear', 'top', 'dress', 'bottom', 'shoes', 'accessory'];

type Source = 'ai' | 'rules';

export default function TodayScreen() {
  const [weather, setWeather] = useState<Weather | null>(null);
  const [latitude, setLatitude] = useState<number | undefined>();
  const [items, setItems] = useState<ClosetItem[]>([]);
  const [occasion, setOccasion] = useState<Occasion>('gunluk');
  const [outfit, setOutfit] = useState<Outfit<ClosetItem> | null>(null);
  const [source, setSource] = useState<Source>('rules');
  const [explanation, setExplanation] = useState('');
  const [missingNote, setMissingNote] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [usingDefault, setUsingDefault] = useState(false);
  const [defaultCity, setDefaultCity] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [marking, setMarking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);
  const occasionRef = useRef<Occasion>('gunluk');

  /** Kaydedilmiş ya da yeni gelen yapay zekâ önerisini ekrana koyar. Parçalardan biri silinmişse false döner. */
  const showSuggestion = useCallback((closet: ClosetItem[], w: Weather, suggestion: SavedSuggestion) => {
    const byId = new Map(closet.map((i) => [i.id, i]));
    const found = suggestion.itemIds.map((itemId) => byId.get(itemId)).filter((i): i is ClosetItem => !!i);
    if (found.length === 0 || found.length !== suggestion.itemIds.length) return false;
    const pieces = found
      .map((item) => ({ slot: item.category as Slot, item }))
      .sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot));
    setOutfit({ target: targetWarmth(w.feelsLike), pieces, missing: [] });
    setExplanation(suggestion.explanation);
    setMissingNote(suggestion.missing);
    setSource('ai');
    return true;
  }, []);

  /**
   * Yapay zekâ stilistten öneri ister (günlük hakkından düşer). Yalnızca kullanıcı bir düğmeye
   * bastığında çağrılır; başarısız olursa ekrandaki öneri kalır.
   */
  const askStylist = useCallback(
    async (closet: ClosetItem[], w: Weather, occ: Occasion, lat: number | undefined, exclude: string[] = []) => {
      if (closet.length < 2) return;
      const id = ++requestId.current;
      setAiLoading(true);
      setAiError(null);
      try {
        const result = await suggestOutfit({
          weather: w,
          occasion: occ,
          season: currentSeason(new Date(), lat),
          exclude,
        });
        if (id !== requestId.current) return; // daha yeni bir istek var
        const suggestion = { itemIds: result.itemIds, explanation: result.explanation, missing: result.missing };
        if (!showSuggestion(closet, w, suggestion)) throw new Error(t('ai.empty'));
        saveSuggestion(occ, suggestion);
      } catch (e: any) {
        if (id !== requestId.current) return;
        setAiError(e?.message || t('ai.failed'));
      } finally {
        if (id === requestId.current) setAiLoading(false);
      }
    },
    [showSuggestion],
  );

  const showRuleBased = (closet: ClosetItem[], w: Weather, lat: number | undefined) => {
    setOutfit(buildOutfit(closet, w, { latitude: lat }));
    setSource('rules');
    setExplanation('');
    setMissingNote('');
  };

  const load = useCallback(async () => {
    setError(null);
    try {
      const coords = await getCoords();
      setUsingDefault(coords.isDefault);
      setDefaultCity(coords.city ?? '');
      setLatitude(coords.latitude);
      const [w, closet] = await Promise.all([fetchWeather(coords.latitude, coords.longitude), fetchCloset()]);
      setWeather(w);
      setItems(closet);
      // Bugün bu ortam için alınmış bir yapay zekâ önerisi varsa onu göster; yoksa hava durumuna
      // göre hazırlanan ücretsiz öneriyi göster. Yapay zekâya yalnızca düğmeyle sorulur.
      const saved = await loadSuggestion(occasionRef.current);
      if (!saved || !showSuggestion(closet, w, saved)) showRuleBased(closet, w, coords.latitude);
    } catch (e: any) {
      setError(e?.message || t('today.loadFailed'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showSuggestion]);

  // Sekmeye her dönüldüğünde yenile (yeni kıyafet eklenmiş olabilir).
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const changeOccasion = (value: Occasion) => {
    if (value === occasion) return;
    setOccasion(value);
    occasionRef.current = value;
    if (!weather) return;
    // Bu ortam için bugün alınmış öneri varsa onu göster; yoksa yeni öneriyi kullanıcı ister.
    requestId.current++;
    setAiLoading(false);
    setAiError(null);
    loadSuggestion(value).then((saved) => {
      if (occasionRef.current !== value) return;
      if (!saved || !showSuggestion(items, weather, saved)) showRuleBased(items, weather, latitude);
    });
  };

  const askFirst = () => {
    if (weather) askStylist(items, weather, occasion, latitude);
  };

  const another = () => {
    if (!weather) return;
    if (aiError) {
      showRuleBased(items, weather, latitude); // yapay zekâ çalışmıyorsa kurala dayalı karıştır
      return;
    }
    askStylist(
      items,
      weather,
      occasion,
      latitude,
      outfit?.pieces.map((p) => p.item.id),
    );
  };

  const wearToday = async () => {
    if (!outfit || outfit.pieces.length === 0) return;
    setMarking(true);
    try {
      await markWorn(outfit.pieces.map((p) => p.item.id));
      Alert.alert(t('today.great'), t('today.wornSaved'));
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message || t('common.saveFailed'));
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
        <Text style={styles.title}>{t('today.title')}</Text>

        {loading && <ActivityIndicator style={{ marginTop: 40 }} size="large" color={colors.primary} />}
        {error && !loading && <Notice tone="danger" text={error} />}

        {weather && !loading && (
          <>
            <Card style={styles.weather}>
              <View style={{ flex: 1 }}>
                <Text style={styles.temp}>{temp(weather.temperature)}</Text>
                <Text style={styles.description}>{weather.description}</Text>
              </View>
              <View style={styles.weatherDetails}>
                <Text style={styles.detail}>{t('today.feelsLike', { t: temp(weather.feelsLike) })}</Text>
                <Text style={styles.detail}>
                  {temp(weather.tempMin)} / {temp(weather.tempMax)}
                </Text>
                <Text style={styles.detail}>{t('today.rainChance', { n: weather.precipitationProbability })}</Text>
                <Text style={styles.detail}>{t('today.wind', { w: wind(weather.windSpeed) })}</Text>
              </View>
            </Card>

            {usingDefault && (
              <Text style={styles.note}>{t('today.defaultLoc', { city: defaultCity })}</Text>
            )}
            {weather.precipitationProbability >= 50 && (
              <Notice text={t('today.umbrella')} />
            )}

            <Text style={styles.section}>{t('today.where')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {OCCASIONS.map((o) => (
                <Chip key={o.value} label={o.label} selected={occasion === o.value} onPress={() => changeOccasion(o.value)} />
              ))}
            </ScrollView>

            <View style={styles.sectionRow}>
              <Text style={styles.section}>{t('today.suggested')}</Text>
              {source === 'ai' && !aiLoading && (
                <View style={styles.badge}>
                  <Ionicons name="sparkles" size={12} color={colors.primary} />
                  <Text style={styles.badgeText}>{t('today.aiStylist')}</Text>
                </View>
              )}
            </View>

            {items.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Ionicons name="sparkles-outline" size={36} color={colors.primary} />
                <Text style={styles.emptyText}>{t('today.emptyCloset')}</Text>
                <Button title={t('closet.add')} onPress={() => router.navigate('/add')} />
              </Card>
            ) : (
              outfit && (
                <>
                  {aiLoading && (
                    <View style={styles.thinking}>
                      <ActivityIndicator color={colors.primary} />
                      <Text style={styles.thinkingText}>{t('today.thinking')}</Text>
                    </View>
                  )}

                  {source === 'ai' && !!explanation && !aiLoading && (
                    <Card style={styles.stylistCard}>
                      <Ionicons name="chatbubble-ellipses-outline" size={20} color={colors.primary} />
                      <Text style={styles.stylistText}>{explanation}</Text>
                    </Card>
                  )}

                  <View style={[styles.pieces, aiLoading && { opacity: 0.5 }]}>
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
                          {SLOT_LABELS[slot] ?? slot} · {item.color || '-'}
                        </Text>
                      </View>
                    ))}
                  </View>

                  {source === 'ai' && !!missingNote && <Text style={styles.note}>💡 {missingNote}</Text>}
                  {source === 'rules' && outfit.missing.length > 0 && (
                    <Text style={styles.note}>
                      {t('today.missingRules', { list: outfit.missing.map((m) => SLOT_LABELS[m]).join(', ') })}
                    </Text>
                  )}
                  {source === 'rules' && !aiLoading && !aiError && (
                    <Card style={styles.askCard}>
                      <Text style={styles.muted}>
                        {t('today.askHint')}
                      </Text>
                      <Button title={t('today.ask')} onPress={askFirst} />
                    </Card>
                  )}

                  {aiError && !aiLoading && (
                    <Text style={styles.muted}>
                      {t('today.aiError', { error: aiError })}
                    </Text>
                  )}

                  <Button
                    title={t('today.tryOn')}
                    variant="secondary"
                    disabled={aiLoading || outfit.pieces.length === 0}
                    onPress={() =>
                      router.push({ pathname: '/tryon', params: { ids: outfit.pieces.map((p) => p.item.id).join(',') } })
                    }
                  />

                  <View style={styles.row}>
                    <Button
                      title={t('today.another')}
                      variant="secondary"
                      onPress={another}
                      disabled={aiLoading}
                      style={styles.flex}
                    />
                    <Button
                      title={t('today.wore')}
                      onPress={wearToday}
                      loading={marking}
                      disabled={outfit.pieces.length === 0 || aiLoading}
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
  content: { padding: 20, gap: 14, paddingBottom: 40 },
  title: { fontSize: 26, fontWeight: '800', color: colors.text },
  weather: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primary, borderColor: colors.primary },
  temp: { fontSize: 56, fontWeight: '800', color: '#fff' },
  description: { fontSize: 18, color: '#fff', fontWeight: '600' },
  weatherDetails: { gap: 4, alignItems: 'flex-end' },
  detail: { fontSize: 14, color: '#FFE4E6' },
  note: { fontSize: 13, color: colors.warning },
  muted: { fontSize: 13, color: colors.muted },
  section: { fontSize: 18, fontWeight: '700', color: colors.text },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  chips: { gap: 8 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  badgeText: { fontSize: 12, color: colors.primary, fontWeight: '600' },
  thinking: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
  },
  thinkingText: { color: colors.primary, fontWeight: '600' },
  stylistCard: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', backgroundColor: colors.primarySoft, borderColor: colors.primarySoft },
  stylistText: { flex: 1, color: colors.text, fontSize: 15, lineHeight: 21 },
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
  askCard: { gap: 10 },
  emptyText: { textAlign: 'center', color: colors.muted, fontSize: 15 },
});
