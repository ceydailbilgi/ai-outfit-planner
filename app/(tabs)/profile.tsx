import Constants from 'expo-constants';
import { router, useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card } from '../../src/components/ui';
import { PRIVACY_POLICY_URL } from '../../src/config';
import { bodySummary, fetchBodyProfile, type BodyProfile } from '../../src/lib/body';
import { withdrawConsent } from '../../src/lib/consent';
import { fetchTryOnStatus, SALES_ENABLED, type TryOnStatus } from '../../src/lib/purchases';
import { functionErrorMessage, supabase } from '../../src/lib/supabase';
import { colors } from '../../src/theme';

export default function ProfileScreen() {
  const [email, setEmail] = useState<string>('');
  const [count, setCount] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [body, setBody] = useState<BodyProfile | null>(null);
  const [tryon, setTryon] = useState<TryOnStatus | null>(null);

  useFocusEffect(
    useCallback(() => {
      supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? ''));
      supabase
        .from('closet_items')
        .select('id', { count: 'exact', head: true })
        .then(({ count: c }) => setCount(c ?? 0));
      fetchBodyProfile()
        .then(setBody)
        .catch(() => setBody(null));
      fetchTryOnStatus()
        .then(setTryon)
        .catch(() => setTryon(null));
    }, []),
  );

  const signOut = () =>
    Alert.alert('Çıkış yap', 'Hesabından çıkış yapılsın mı?', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Çıkış yap', onPress: () => supabase.auth.signOut() },
    ]);

  const deleteAccount = async () => {
    setDeleting(true);
    try {
      const { error } = await supabase.functions.invoke('delete-account', { body: {} });
      if (error) throw new Error(await functionErrorMessage(error, 'Hesap silinemedi.'));
      await supabase.auth.signOut({ scope: 'local' });
      Alert.alert('Hesabın silindi', 'Tüm kıyafetlerin ve fotoğrafların kalıcı olarak silindi.');
    } catch (e: any) {
      Alert.alert('Hata', e?.message || 'Hesap silinemedi.');
    } finally {
      setDeleting(false);
    }
  };

  const confirmWithdraw = () =>
    Alert.alert(
      'Açık rızanı geri çek',
      'Verilerinin yurt dışına aktarılmasına verdiğin açık rıza geri alınacak ve hesabından çıkış yapılacak. Uygulamayı tekrar kullanmak istediğinde yeniden onay vermen gerekir. Verilerinin silinmesini istiyorsan “Hesabımı sil” adımını kullan.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Geri çek',
          style: 'destructive',
          onPress: async () => {
            try {
              await withdrawConsent();
              await supabase.auth.signOut();
            } catch (e: any) {
              Alert.alert('Hata', e?.message || 'İşlem yapılamadı.');
            }
          },
        },
      ],
    );

  const confirmDelete = () =>
    Alert.alert(
      'Hesabı kalıcı olarak sil',
      'Hesabın, gardırobundaki tüm kıyafetler ve fotoğraflar kalıcı olarak silinecek. Bu işlem geri alınamaz.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Hesabımı sil', style: 'destructive', onPress: deleteAccount },
      ],
    );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Profil</Text>

        <Card style={styles.card}>
          <Text style={styles.label}>E-posta</Text>
          <Text style={styles.value}>{email}</Text>
          <Text style={[styles.label, { marginTop: 12 }]}>Gardırop</Text>
          <Text style={styles.value}>{count === null ? '…' : `${count} parça`}</Text>
        </Card>

        <Card style={styles.card}>
          <Text style={styles.label}>Mankenim (mankende deneme için)</Text>
          <Text style={styles.value}>{body ? bodySummary(body) : 'Henüz seçilmedi'}</Text>
          <Button
            title={body ? 'Değiştir' : 'Mankenimi seç'}
            variant="ghost"
            onPress={() => router.push('/body')}
            style={{ alignSelf: 'flex-start', paddingHorizontal: 0, minHeight: 36 }}
          />
        </Card>

        <Card style={styles.card}>
          <Text style={styles.label}>Mankende deneme hakların</Text>
          <Text style={styles.value}>
            {tryon
              ? `Bu ay ${tryon.freeLeft}/${tryon.monthlyFree} ücretsiz${tryon.credits > 0 ? ` · ${tryon.credits} paket hakkı` : ''}`
              : '…'}
          </Text>
          <Text style={styles.hint}>{"Ücretsiz hakların her ayın 1'inde yenilenir."}</Text>
          {SALES_ENABLED && (
            <Button
              title="Deneme paketi al"
              variant="ghost"
              onPress={() => router.push('/credits')}
              style={{ alignSelf: 'flex-start', paddingHorizontal: 0, minHeight: 36 }}
            />
          )}
        </Card>

        <Button
          title="Gizlilik ve aydınlatma metni"
          variant="secondary"
          onPress={() => WebBrowser.openBrowserAsync(PRIVACY_POLICY_URL)}
        />
        <Button title="Açık rızamı geri çek" variant="ghost" onPress={confirmWithdraw} disabled={deleting} />
        <Button title="Çıkış yap" variant="secondary" onPress={signOut} disabled={deleting} />

        <View style={styles.danger}>
          <Text style={styles.dangerTitle}>Tehlikeli bölge</Text>
          <Text style={styles.dangerText}>
            Hesabını silersen tüm kıyafetlerin, fotoğrafların ve hesap bilgilerin sunucularımızdan kalıcı olarak silinir.
          </Text>
          <Button title="Hesabımı sil" variant="danger" onPress={confirmDelete} loading={deleting} />
        </View>

        <Text style={styles.version}>Sürüm {Constants.expoConfig?.version ?? '-'}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, gap: 14, paddingBottom: 40 },
  title: { fontSize: 26, fontWeight: '800', color: colors.text },
  card: { gap: 2 },
  label: { fontSize: 13, color: colors.muted },
  value: { fontSize: 16, color: colors.text, fontWeight: '600' },
  hint: { fontSize: 13, color: colors.muted, marginTop: 4 },
  danger: {
    marginTop: 16,
    gap: 10,
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: '#F5C2C2',
  },
  dangerTitle: { fontWeight: '700', color: colors.danger },
  dangerText: { color: colors.text, fontSize: 14, lineHeight: 20 },
  version: { textAlign: 'center', color: colors.muted, fontSize: 12, marginTop: 8 },
});
