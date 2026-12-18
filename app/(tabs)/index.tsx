import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SaveFavoriteModal } from '../../src/components/SaveFavoriteModal';
import { ShareOutfitModal } from '../../src/components/ShareOutfitModal';
import { Button, Card, Chip, Notice } from '../../src/components/ui';
import { OCCASIONS, suggestOutfit, type Occasion } from '../../src/lib/ai';
import { categoryLabel, fetchCloset, markWorn, type ClosetItem } from '../../src/lib/closet';
import { fetchFavorites, sameItems, saveFavorite, type FavoriteOutfit } from '../../src/lib/favorites';
import { getCoords } from '../../src/lib/location';
import { loadSuggestion, saveSuggestion, type SavedSuggestion } from '../../src/lib/stylistCache';
import {
  buildOutfit,
  currentSeason,
  targetWarmth,
  type Outfit,
  type Slot,
  type WeatherInput,
} from '../../src/lib/outfit';
import { dismissPrompt, enableMorning, getMorning, isPromptDismissed, rescheduleMorning } from '../../src/lib/morning';
import { starterDone, starterSteps } from '../../src/lib/starter';
import { fetchWeather, getForecast, type Weather } from '../../src/lib/weather';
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

const STEP_LABEL = { top: 'starter.top', bottom: 'starter.bottom', shoes: 'starter.shoes' } as const;
const STEP_ADD = { top: 'starter.add_top', bottom: 'starter.add_bottom', shoes: 'starter.add_shoes' } as const;

const SLOT_ORDER: Slot[] = ['outerwear', 'top', 'dress', 'bottom', 'shoes', 'accessory'];

type Source = 'ai' | 'rules';

// Hava durumu alınamazsa kural tabanlı öneri için mevsime göre yaklaşık hissedilen sıcaklık.
// Ekranda sayı olarak gösterilmez; yalnızca parça seçiminde kullanılır.
const SEASON_FEELS_LIKE: Record<string, number> = { winter: 5, spring: 15, summer: 27, autumn: 14 };
function seasonalWeather(latitude: number | undefined): WeatherInput {
  return { feelsLike: SEASON_FEELS_LIKE[currentSeason(new Date(), latitude)] ?? 15, precipitationProbability: 0 };
}

export default function TodayScreen() {
  const [weather, setWeather] = useState<Weather | null>(null);
  /** Önerinin dayandığı hava: gerçek hava ya da (alınamazsa) mevsime göre tahmin. */
  const [basis, setBasis] = useState<WeatherInput | null>(null);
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
  const [favorites, setFavorites] = useState<FavoriteOutfit[]>([]);
  const [saveOpen, setSaveOpen] = useState(false);
  const [savingFavorite, setSavingFavorite] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  /** Sabah bildirimi önerisi kartı: bildirim kapalı ve kart daha önce kapatılmamışsa. */
  const [showMorningPrompt, setShowMorningPrompt] = useState(false);
  const [enablingMorning, setEnablingMorning] = useState(false);
  const requestId = useRef(0);
  const occasionRef = useRef<Occasion>('gunluk');

  /** Kaydedilmiş ya da yeni gelen yapay zekâ önerisini ekrana koyar. Parçalardan biri silinmişse false döner. */
  const showSuggestion = useCallback((closet: ClosetItem[], w: WeatherInput, suggestion: SavedSuggestion) => {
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

  const showRuleBased = (closet: ClosetItem[], w: WeatherInput, lat: number | undefined) => {
    setOutfit(buildOutfit(closet, w, { latitude: lat }));
    setSource('rules');
    setExplanation('');
    setMissingNote('');
  };

  /** force: true ise konum ve hava durumu önbelleği atlanır (aşağı çekip yenileme). */
  const load = useCallback(async (force = false) => {
    setError(null);
    try {
      const coords = await getCoords(force);
      setUsingDefault(coords.isDefault);
      setDefaultCity(coords.city ?? '');
      setLatitude(coords.latitude);
      // Hava durumu alınamazsa ekranın tamamı hata vermesin: gardırop ve öneri yine gösterilir.
      const [w, closet, favs] = await Promise.all([
        fetchWeather(coords.latitude, coords.longitude, force).catch(() => null),
        fetchCloset(),
        fetchFavorites().catch(() => [] as FavoriteOutfit[]), // kayıtlı mı göstermek için; hata önemsiz
      ]);
      setFavorites(favs);
      const b = w ?? seasonalWeather(coords.latitude);
      setWeather(w);
      setBasis(b);
      setItems(closet);
      // Sabah bildirimleri her açılışta güncel tahminle yeniden planlanır (kapalıysa bir şey yapmaz).
      const morning = await getMorning();
      if (morning.enabled) rescheduleMorning(getForecast()).catch(() => {});
      setShowMorningPrompt(!morning.enabled && !(await isPromptDismissed()));
      // Bugün bu ortam için alınmış bir yapay zekâ önerisi varsa onu göster; yoksa hava durumuna
      // göre hazırlanan ücretsiz öneriyi göster. Yapay zekâya yalnızca düğmeyle sorulur.
      const saved = await loadSuggestion(occasionRef.current);
      if (!saved || !showSuggestion(closet, b, saved)) showRuleBased(closet, b, coords.latitude);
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
    if (!basis) return;
    // Bu ortam için bugün alınmış öneri varsa onu göster; yoksa yeni öneriyi kullanıcı ister.
    requestId.current++;
    setAiLoading(false);
    setAiError(null);
    loadSuggestion(value).then((saved) => {
      if (occasionRef.current !== value) return;
      if (!saved || !showSuggestion(items, basis, saved)) showRuleBased(items, basis, latitude);
    });
  };

  const askFirst = () => {
    if (weather) askStylist(items, weather, occasion, latitude);
  };

  const another = () => {
    if (!basis) return;
    if (aiError || !weather) {
      showRuleBased(items, basis, latitude); // yapay zekâ ya da hava yoksa kurala dayalı karıştır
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

  const turnOnMorning = async () => {
    setEnablingMorning(true);
    try {
      const ok = await enableMorning(8, 0, getForecast());
      setShowMorningPrompt(false);
      Alert.alert(ok ? t('morning.onTitle') : t('morning.deniedTitle'), ok ? t('morning.onText', { time: '08:00' }) : t('morning.deniedText'));
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message || t('common.failed'));
    } finally {
      setEnablingMorning(false);
    }
  };

  const laterMorning = () => {
    setShowMorningPrompt(false);
    dismissPrompt();
  };

  const categories = items.map((i) => i.category);
  const steps = starterSteps(categories);
  const starterComplete = starterDone(categories);
  const doneCount = steps.filter((s) => s.done).length;
  const nextStep = steps.find((s) => !s.done);

  const currentIds = outfit?.pieces.map((p) => p.item.id) ?? [];
  const isSaved = currentIds.length > 0 && favorites.some((f) => sameItems(f.item_ids, currentIds));

  const saveCurrent = async (name: string) => {
    if (currentIds.length === 0) return;
    setSavingFavorite(true);
    try {
      const saved = await saveFavorite(currentIds, name, occasion);
      setFavorites((list) => [saved, ...list]);
      setSaveOpen(false);
      Alert.alert(t('fav.saved').trim(), t('fav.savedText'));
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message || t('fav.saveFailed'));
    } finally {
      setSavingFavorite(false);
    }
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
              load(true);
            }}
          />
        }
      >
        <Text style={styles.title}>{t('today.title')}</Text>

        {loading && <ActivityIndicator style={{ marginTop: 40 }} size="large" color={colors.primary} />}
        {error && !loading && <Notice tone="danger" text={error} />}

        {basis && !loading && (
          <>
            {weather ? (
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
            ) : (
              <Notice text={t('today.noWeather')} />
            )}

            {weather && usingDefault && (
              <Text style={styles.note}>{t('today.defaultLoc', { city: defaultCity })}</Text>
            )}
            {weather && weather.precipitationProbability >= 50 && (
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
              <View style={styles.headActions}>
                {source === 'ai' && !aiLoading && (
                  <View style={styles.badge}>
                    <Ionicons name="sparkles" size={12} color={colors.primary} />
                    <Text style={styles.badgeText}>{t('today.aiStylist')}</Text>
                  </View>
                )}
                {!!outfit && outfit.pieces.length > 0 && !aiLoading && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('share.button')}
                    onPress={() => setShareOpen(true)}
                    hitSlop={8}
                    style={styles.shareBtn}
                  >
                    <Ionicons name="share-social-outline" size={18} color={colors.primary} />
                    <Text style={styles.badgeText}>{t('share.button')}</Text>
                  </Pressable>
                )}
              </View>
            </View>

            {!starterComplete && (
              <Card style={styles.starter}>
                <View style={styles.starterHead}>
                  <Ionicons name="sparkles-outline" size={22} color={colors.primary} />
                  <Text style={styles.starterTitle}>{t('starter.title')}</Text>
                  <Text style={styles.starterCount}>{doneCount}/3</Text>
                </View>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${(doneCount / 3) * 100}%` }]} />
                </View>
                {steps.map((s) => (
                  <View key={s.key} style={styles.stepRow}>
                    <Ionicons
                      name={s.done ? 'checkmark-circle' : 'ellipse-outline'}
                      size={20}
                      color={s.done ? colors.primary : colors.muted}
                    />
                    <Text style={[styles.stepText, s.done && styles.stepDone]}>{t(STEP_LABEL[s.key])}</Text>
                  </View>
                ))}
                <Text style={styles.muted}>{t('starter.hint')}</Text>
                {nextStep && (
                  <Button
                    title={t(STEP_ADD[nextStep.key])}
                    onPress={() => router.navigate({ pathname: '/add', params: { category: nextStep.addCategory } })}
                  />
                )}
              </Card>
            )}

            {items.length === 0 ? null : (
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
                  {source === 'rules' && !aiLoading && !aiError && weather && (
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

                  <View style={styles.row}>
                    <Button
                      title={t('today.tryOn')}
                      variant="secondary"
                      disabled={aiLoading || outfit.pieces.length === 0}
                      onPress={() =>
                        router.push({ pathname: '/tryon', params: { ids: outfit.pieces.map((p) => p.item.id).join(',') } })
                      }
                      style={styles.flex}
                    />
                    <Button
                      title={isSaved ? t('fav.saved') : t('fav.save')}
                      variant="secondary"
                      disabled={isSaved || aiLoading || outfit.pieces.length === 0}
                      onPress={() => setSaveOpen(true)}
                      style={styles.flex}
                    />
                  </View>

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
                  {showMorningPrompt && starterComplete && (
                    <Card style={styles.morningCard}>
                      <Text style={styles.morningTitle}>☀️ {t('morning.promptTitle')}</Text>
                      <Text style={styles.muted}>{t('morning.promptText')}</Text>
                      <View style={styles.row}>
                        <Button title={t('morning.later')} variant="ghost" onPress={laterMorning} style={styles.flex} />
                        <Button title={t('morning.turnOn')} onPress={turnOnMorning} loading={enablingMorning} style={styles.flex} />
                      </View>
                    </Card>
                  )}
                </>
              )
            )}
          </>
        )}
      </ScrollView>
      <ShareOutfitModal
        visible={shareOpen}
        items={outfit?.pieces.map((p) => p.item) ?? []}
        weather={weather}
        note={source === 'ai' ? explanation : undefined}
        onClose={() => setShareOpen(false)}
      />
      <SaveFavoriteModal
        visible={saveOpen}
        saving={savingFavorite}
        onCancel={() => setSaveOpen(false)}
        onSave={saveCurrent}
      />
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
  headActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.primarySoft,
  },
  starter: { gap: 10 },
  starterHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  starterTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.text },
  starterCount: { fontSize: 14, fontWeight: '700', color: colors.primary },
  progressTrack: { height: 8, borderRadius: radius.pill, backgroundColor: colors.primarySoft, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.primary },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepText: { fontSize: 15, color: colors.text },
  stepDone: { color: colors.muted, textDecorationLine: 'line-through' },
  morningCard: { gap: 8, backgroundColor: colors.infoSoft, borderColor: colors.infoSoft },
  morningTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  askCard: { gap: 10 },
});
