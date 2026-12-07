import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Notice } from '../src/components/ui';
import { SALES_ENABLED } from '../src/lib/purchases';
import { requestTryOn, TryOnError, type TryOnResult } from '../src/lib/tryon';
import { colors, radius } from '../src/theme';

const TIPS = [
  'Manken hazırlanıyor…',
  'Kıyafetler giydiriliyor…',
  'Renkler ve desenler kontrol ediliyor…',
  'Son dokunuşlar yapılıyor…',
];

function remainingText(result: TryOnResult): string {
  if (typeof result.freeLeft !== 'number') return '';
  const credits = result.credits ?? 0;
  if (result.freeLeft > 0) return ` · Bu ay ${result.freeLeft} ücretsiz hakkın kaldı`;
  if (credits > 0) return ` · ${credits} paket hakkın kaldı`;
  return ' · Bu ayki ücretsiz hakların bitti, ayın 1\'inde yenilenir';
}

export default function TryOnScreen() {
  const { ids } = useLocalSearchParams<{ ids: string }>();
  const [result, setResult] = useState<TryOnResult | null>(null);
  const [error, setError] = useState<TryOnError | null>(null);
  const [loading, setLoading] = useState(true);
  const [tip, setTip] = useState(0);
  const started = useRef(false);

  const run = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setResult(await requestTryOn((ids ?? '').split(',').filter(Boolean)));
    } catch (e) {
      setError(e instanceof TryOnError ? e : new TryOnError('Mankende deneme yapılamadı.'));
    } finally {
      setLoading(false);
    }
  }, [ids]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    run();
  }, [run]);

  // Bekleme sırasında değişen kısa mesajlar
  useEffect(() => {
    if (!loading) return;
    const timer = setInterval(() => setTip((t) => (t + 1) % TIPS.length), 4000);
    return () => clearInterval(timer);
  }, [loading]);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {loading && (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingTitle}>{TIPS[tip]}</Text>
          <Text style={styles.loadingText}>Bu işlem 10-60 saniye sürebilir.</Text>
        </View>
      )}

      {!loading && error && (
        <>
          <Notice tone="danger" text={error.message} />
          {error.code === 'NO_PROFILE' ? (
            <Button title="Mankenimi seç" onPress={() => router.replace('/body')} />
          ) : error.code === 'LIMIT' ? (
            SALES_ENABLED ? <Button title="Deneme paketi al" onPress={() => router.push('/credits')} /> : null
          ) : (
            <Button title="Tekrar dene" variant="secondary" onPress={run} />
          )}
        </>
      )}

      {!loading && result && (
        <>
          <Image source={{ uri: result.imageUrl }} style={styles.image} contentFit="contain" transition={250} />
          <View style={styles.meta}>
            <Ionicons name="sparkles" size={14} color={colors.primary} />
            <Text style={styles.metaText}>
              {result.cached
                ? 'Bu kombini daha önce denemiştin, kayıtlı görsel gösteriliyor.'
                : `Yapay zekâ ile oluşturuldu${remainingText(result)}.`}
            </Text>
          </View>
          <Text style={styles.disclaimer}>
            Görsel temsilidir; gerçek beden ve kalıp farklılık gösterebilir.
          </Text>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 14, paddingBottom: 40, flexGrow: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 80 },
  loadingTitle: { fontSize: 17, fontWeight: '700', color: colors.text, textAlign: 'center' },
  loadingText: { color: colors.muted, textAlign: 'center' },
  image: { width: '100%', aspectRatio: 3 / 4, borderRadius: radius.lg, backgroundColor: colors.primarySoft },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { flex: 1, color: colors.muted, fontSize: 13 },
  disclaimer: { color: colors.muted, fontSize: 12 },
});
