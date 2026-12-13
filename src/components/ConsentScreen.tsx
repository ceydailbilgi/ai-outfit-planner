import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Checkbox } from './ui';
import { PRIVACY_POLICY_URL } from '../config';
import { giveConsent } from '../lib/consent';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';
import { t } from '../i18n';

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
      Alert.alert(t('common.saveFailed'), e?.message || t('consent.netError'));
    } finally {
      setSaving(false);
    }
  };

  const decline = () =>
    Alert.alert(
      t('consent.declineTitle'),
      t('consent.declineText'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('profile.signOut'), style: 'destructive', onPress: () => supabase.auth.signOut() },
      ],
    );

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{t('consent.title')}</Text>
        <Text style={styles.text}>
          {t('consent.intro')}
        </Text>

        <Card style={styles.card}>
          <Text style={styles.point}>• {t('consent.p1')}</Text>
          <Text style={styles.point}>
            • {t('consent.p2')}
          </Text>
          <Text style={styles.point}>
            • {t('consent.p3')}
          </Text>
          <Text style={styles.point}>• {t('consent.p4')}</Text>
          <Button title={t('consent.readFull')} variant="ghost" onPress={openPolicy} style={styles.link} />
        </Card>

        <View style={styles.checks}>
          <Checkbox checked={read} onChange={setRead}>
            <Text style={styles.checkText}>
              {t('consent.read1')}{' '}
              <Text style={styles.inline} onPress={openPolicy}>
                {t('consent.read2')}
              </Text>{' '}
              {t('consent.read3')}
            </Text>
          </Checkbox>
          <Checkbox checked={transfer} onChange={setTransfer}>
            <Text style={styles.checkText}>
              {t('consent.transfer1')}{' '}
              <Text style={styles.bold}>{t('consent.transfer2')}</Text>{' '}
              {t('consent.transfer3')}
            </Text>
          </Checkbox>
        </View>

        <Text style={styles.small}>
          {t('consent.withdrawHint')}
        </Text>

        <Button title={t('common.continue')} onPress={accept} loading={saving} disabled={!read || !transfer} />
        <Button title={t('consent.decline')} variant="ghost" onPress={decline} disabled={saving} />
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
