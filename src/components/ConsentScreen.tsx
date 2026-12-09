import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Checkbox } from './ui';
import { PRIVACY_POLICY_URL } from '../config';
import { giveConsent } from '../lib/consent';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';

export default function ConsentScreen({ onAccepted }: { onAccepted?: () => void }) {
  const [read, setRead] = useState(false);
  const [transfer, setTransfer] = useState(false);
  const [saving, setSaving] = useState(false);

  const openPolicy = () => WebBrowser.openBrowserAsync(PRIVACY_POLICY_URL);

  const accept = async () => {
    setSaving(true);
    try {
      await giveConsent();
      onAccepted?.();
    } catch (e: any) {
      Alert.alert('Kaydedilemedi', e?.message || 'İnternet bağlantını kontrol edip tekrar dene.');
    } finally {
      setSaving(false);
    }
  };

  const decline = () =>
    Alert.alert(
      'Onay vermeden devam edilemiyor',
      'Gardırobun ve fotoğrafların yurt dışındaki (Hindistan) sunucularda saklandığı için uygulama bu onay olmadan çalışamaz. Hesabından çıkış yapılacak. Hesabını tamamen silmek istersen giriş yapıp Profil → Hesabımı sil adımını kullanabilir ya da ilbilgiceyda@gmail.com adresine yazabilirsin.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Çıkış yap', style: 'destructive', onPress: () => supabase.auth.signOut() },
      ],
    );

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Verilerin hakkında</Text>
        <Text style={styles.text}>
          Uygulamayı kullanmaya başlamadan önce kişisel verilerinin nasıl işlendiğini bilmeni istiyoruz.
        </Text>

        <Card style={styles.card}>
          <Text style={styles.point}>• Gardırobun, fotoğrafların ve hesabın Supabase’in Hindistan’daki (Mumbai) sunucularında saklanır.</Text>
          <Text style={styles.point}>
            • Kombin önerisi için kıyafetlerinin yazılı bilgileri; “Mankende gör” dersen o kombindeki kıyafet
            fotoğrafları Google Gemini’ye (ABD) gönderilir.
          </Text>
          <Text style={styles.point}>
            • Hava durumu için yaklaşık konumun, kimliğin olmadan Open-Meteo’ya iletilir.
          </Text>
          <Text style={styles.point}>• Reklam, analitik ya da izleme yok; verilerin satılmaz.</Text>
          <Button title="Aydınlatma metninin tamamını oku" variant="ghost" onPress={openPolicy} style={styles.link} />
        </Card>

        <View style={styles.checks}>
          <Checkbox checked={read} onChange={setRead}>
            <Text style={styles.checkText}>
              Kişisel verilerimin işlenmesine ilişkin <Text style={styles.inline} onPress={openPolicy}>aydınlatma metnini</Text> okudum.
            </Text>
          </Checkbox>
          <Checkbox checked={transfer} onChange={setTransfer}>
            <Text style={styles.checkText}>
              Kişisel verilerimin, aydınlatma metninde belirtilen hizmet sağlayıcılar aracılığıyla yurt dışına
              (Hindistan, ABD ve Avrupa) aktarılmasına <Text style={styles.bold}>açık rıza</Text> veriyorum.
            </Text>
          </Checkbox>
        </View>

        <Text style={styles.small}>
          Açık rızanı istediğin zaman Profil sekmesinden geri çekebilirsin.
        </Text>

        <Button title="Devam et" onPress={accept} loading={saving} disabled={!read || !transfer} />
        <Button title="Onay vermiyorum" variant="ghost" onPress={decline} disabled={saving} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, gap: 14, paddingBottom: 40 },
  title: { fontSize: 26, fontWeight: '800', color: colors.text },
  text: { fontSize: 15, color: colors.text, lineHeight: 22 },
  card: { gap: 8 },
  point: { fontSize: 14, color: colors.text, lineHeight: 20 },
  link: { alignSelf: 'flex-start', paddingHorizontal: 0, minHeight: 36 },
  checks: { gap: 14 },
  checkText: { fontSize: 14, color: colors.text, lineHeight: 20 },
  inline: { color: colors.primary, fontWeight: '600', textDecorationLine: 'underline' },
  bold: { fontWeight: '700' },
  small: { fontSize: 12, color: colors.muted },
});
