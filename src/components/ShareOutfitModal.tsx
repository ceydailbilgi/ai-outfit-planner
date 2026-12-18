import Ionicons from '@expo/vector-icons/Ionicons';
import * as Sharing from 'expo-sharing';
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { colors, radius } from '../theme';
import { localeTag, t, temp } from '../i18n';
import type { ClosetItem } from '../lib/closet';
import { categoryLabel } from '../lib/closet';
import { Button } from './ui';

type Props = {
  visible: boolean;
  items: ClosetItem[];
  /** Ekrandaki hava (yoksa kartta hava satırı olmaz). */
  weather: { temperature: number; description: string } | null;
  /** Yapay zekâ stilistin açıklaması (varsa kısaltılarak yazılır). */
  note?: string;
  onClose: () => void;
};

const BRAND = '#F4506A';

/**
 * Kombini Instagram hikâyesine uygun 9:16 bir görsele çevirip paylaşım menüsünü açar.
 * Görsel yalnızca kullanıcı "Paylaş"a bastığında, cihazda oluşturulur.
 */
export function ShareOutfitModal(props: Props) {
  // İçerik yalnızca açıkken bağlanır; her açılışta durum (yüklenen görseller, süre) sıfırdan başlar.
  return (
    <Modal visible={props.visible} transparent animationType="fade" onRequestClose={props.onClose}>
      {props.visible && <ShareBody {...props} />}
    </Modal>
  );
}

function ShareBody({ items, weather, note, onClose }: Props) {
  const { width, height } = useWindowDimensions();
  // Önizleme ekrana sığsın; paylaşılan görsel her zaman 1080×1920.
  const cardW = Math.min(width * 0.78, (height * 0.7 * 9) / 16);
  const cardH = (cardW * 16) / 9;
  const ref = useRef<View>(null);
  const [loaded, setLoaded] = useState(0);
  const [busy, setBusy] = useState(false);
  const withImage = items.filter((i) => !!i.imageUri);
  const ready = loaded >= withImage.length;

  // Görseller yüklenemezse paylaşım sonsuza kadar kilitli kalmasın.
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setTimedOut(true), 4000);
    return () => clearTimeout(id);
  }, []);

  const share = async () => {
    setBusy(true);
    try {
      const uri = await captureRef(ref, { format: 'png', quality: 1, width: 1080, height: 1920, result: 'tmpfile' });
      if (!(await Sharing.isAvailableAsync())) throw new Error(t('share.unavailable'));
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: t('share.title') });
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message || t('share.failed'));
    } finally {
      setBusy(false);
    }
  };

  const cols = items.length <= 2 ? 1 : 2;
  const gap = cardW * 0.03;
  const gridW = cardW * 0.84;
  const tile = (gridW - gap * (cols - 1)) / cols;
  const maxRows = Math.ceil(items.length / cols);
  // Parçalar çoksa karo boyunu küçült ki not ve alt bilgi sığsın.
  const tileH = Math.min(tile, (cardH * 0.56 - gap * (maxRows - 1)) / maxRows);
  const date = new Date().toLocaleDateString(localeTag, { day: 'numeric', month: 'long' });
  const shortNote = note && note.length > 140 ? note.slice(0, 137).trimEnd() + '…' : note;

  return (
    <View style={styles.backdrop}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('common.cancel')} />

      <View ref={ref} collapsable={false} style={[styles.card, { width: cardW, height: cardH, padding: cardW * 0.07 }]}>
        <Text style={[styles.kicker, { fontSize: cardW * 0.04 }]}>{date}</Text>
        <Text style={[styles.heading, { fontSize: cardW * 0.085 }]}>{t('share.heading')}</Text>
        {weather && (
          <Text style={[styles.weather, { fontSize: cardW * 0.045 }]}>
            {temp(weather.temperature)} · {weather.description}
          </Text>
        )}

        <View style={[styles.grid, { gap, marginTop: cardW * 0.05 }]}>
          {items.map((item) => (
            <View key={item.id} style={[styles.tile, { width: tile, height: tileH }]}>
              {item.imageUri ? (
                <Image
                  source={{ uri: item.imageUri, cacheKey: item.image_path ?? undefined }}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                  onLoad={() => setLoaded((n) => n + 1)}
                  onError={() => setLoaded((n) => n + 1)}
                />
              ) : (
                <Text style={styles.tileText}>{item.sub_category || categoryLabel(item.category)}</Text>
              )}
            </View>
          ))}
        </View>

        {!!shortNote && (
          <Text style={[styles.note, { fontSize: cardW * 0.038, marginTop: cardW * 0.04 }]} numberOfLines={3}>
            “{shortNote}”
          </Text>
        )}

        <View style={styles.footer}>
          <Ionicons name="sparkles" size={cardW * 0.045} color="#fff" />
          <Text style={[styles.footerText, { fontSize: cardW * 0.038 }]}>{t('share.footer')}</Text>
        </View>
      </View>

      <View style={[styles.actions, { width: cardW }]}>
        <Button title={t('common.cancel')} variant="secondary" onPress={onClose} style={styles.flex} disabled={busy} />
        <Button
          title={t('share.button')}
          onPress={share}
          loading={busy}
          disabled={!ready && !timedOut}
          style={styles.flex}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', gap: 16 },
  card: { backgroundColor: BRAND, borderRadius: radius.lg, overflow: 'hidden' },
  kicker: { color: '#FFE4E6', fontWeight: '600', textTransform: 'uppercase', letterSpacing: 1 },
  heading: { color: '#fff', fontWeight: '800', marginTop: 2 },
  weather: { color: '#fff', fontWeight: '600', marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignSelf: 'center' },
  tile: {
    backgroundColor: '#fff',
    borderRadius: radius.md,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileText: { color: colors.text, fontWeight: '700', textTransform: 'capitalize', padding: 8, textAlign: 'center' },
  note: { color: '#fff', fontStyle: 'italic' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: '4%', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  footerText: { color: '#fff', fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
});
