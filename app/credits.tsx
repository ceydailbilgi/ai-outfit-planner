import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { PurchasesStoreProduct } from 'react-native-purchases';
import { Button, Card, Notice } from '../src/components/ui';
import {
  buyPack,
  fetchTryOnStatus,
  isPurchasesAvailable,
  loadPack,
  PACK_CREDITS,
  waitForCredits,
  type TryOnStatus,
} from '../src/lib/purchases';
import { colors, radius } from '../src/theme';

export default function CreditsScreen() {
  const [status, setStatus] = useState<TryOnStatus | null>(null);
  const [pack, setPack] = useState<PurchasesStoreProduct | null>(null);
  const [packError, setPackError] = useState<string | null>(null);
  const [buying, setBuying] = useState(false);

  const refresh = useCallback(() => {
    fetchTryOnStatus()
      .then(setStatus)
      .catch(() => setStatus(null));
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
      if (!isPurchasesAvailable) return;
      loadPack()
        .then((p) => {
          setPack(p);
          setPackError(p ? null : 'Paket şu an mağazada bulunamadı. Biraz sonra tekrar dene.');
        })
        .catch(() => setPackError('Mağazaya bağlanılamadı. İnternet bağlantını kontrol et.'));
    }, [refresh]),
  );

  const buy = async () => {
    if (!pack) return;
    setBuying(true);
    try {
      const before = status?.credits ?? 0;
      const done = await buyPack(pack);
      if (!done) return;
      const updated = await waitForCredits(before);
      if (updated) {
        setStatus(updated);
        Alert.alert('Teşekkürler!', `${PACK_CREDITS} deneme hakkı hesabına eklendi.`);
      } else {
        Alert.alert(
          'Ödeme alındı',
          'Hakların birkaç dakika içinde hesabına eklenecek. Eklenmezse aioutfitplanner.app@gmail.com adresine yaz.',
        );
        refresh();
      }
    } catch (e: any) {
      Alert.alert('Satın alma yapılamadı', e?.message || 'Lütfen tekrar dene.');
    } finally {
      setBuying(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Card style={styles.statusCard}>
        <Text style={styles.label}>Bu ay kalan ücretsiz deneme</Text>
        <Text style={styles.big}>{status ? `${status.freeLeft} / ${status.monthlyFree}` : '…'}</Text>
        <Text style={[styles.label, { marginTop: 10 }]}>Paket hakların</Text>
        <Text style={styles.big}>{status ? status.credits : '…'}</Text>
        <Text style={styles.hint}>
          Önce aylık ücretsiz hakların kullanılır. Ücretsiz haklar her ayın başında yenilenir.
        </Text>
      </Card>

      <View style={styles.pack}>
        <View style={styles.packHeader}>
          <Ionicons name="shirt" size={22} color={colors.primary} />
          <Text style={styles.packTitle}>{PACK_CREDITS} deneme</Text>
          <Text style={styles.price}>{pack?.priceString ?? ''}</Text>
        </View>
        <Text style={styles.packText}>
          {PACK_CREDITS} yeni kombini mankende dene. Paket hakları süresizdir, ay bitince silinmez. Daha önce
          denediğin kombinleri tekrar açmak hak harcamaz.
        </Text>
        {isPurchasesAvailable ? (
          <>
            {packError && <Notice tone="danger" text={packError} />}
            <Button title={pack ? `Satın al · ${pack.priceString}` : 'Yükleniyor…'} onPress={buy} loading={buying} disabled={!pack} />
          </>
        ) : (
          <Notice text="Satın alma bu sürümde kullanılamıyor. Uygulamayı Google Play'den güncelle." />
        )}
      </View>

      <Text style={styles.legal}>
        Ödeme Google Play hesabın üzerinden alınır. Haklar giriş yaptığın hesaba eklenir; hesabını silersen
        kullanılmamış hakların da silinir.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 16, paddingBottom: 40 },
  statusCard: { gap: 2 },
  label: { fontSize: 13, color: colors.muted },
  big: { fontSize: 24, fontWeight: '800', color: colors.text },
  hint: { marginTop: 8, fontSize: 13, color: colors.muted, lineHeight: 18 },
  pack: {
    gap: 12,
    padding: 16,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  packHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  packTitle: { flex: 1, fontSize: 18, fontWeight: '800', color: colors.text },
  price: { fontSize: 18, fontWeight: '800', color: colors.primary },
  packText: { color: colors.text, fontSize: 14, lineHeight: 20 },
  legal: { color: colors.muted, fontSize: 12, lineHeight: 17 },
});
