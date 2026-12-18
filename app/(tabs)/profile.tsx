import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { router, useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Chip } from '../../src/components/ui';
import { PRIVACY_POLICY_URL } from '../../src/config';
import { bodySummary, fetchBodyProfile, type BodyProfile } from '../../src/lib/body';
import { withdrawConsent } from '../../src/lib/consent';
import {
  DEFAULT_MORNING,
  disableMorning,
  enableMorning,
  getMorning,
  MORNING_TIMES,
  timeLabel,
  type MorningSettings,
} from '../../src/lib/morning';
import { getForecast } from '../../src/lib/weather';
import { fetchTryOnStatus, SALES_ENABLED, type TryOnStatus } from '../../src/lib/purchases';
import { functionErrorMessage, supabase } from '../../src/lib/supabase';
import { colors } from '../../src/theme';
import { lang, t, tn } from '../../src/i18n';

export default function ProfileScreen() {
  const [email, setEmail] = useState<string>('');
  const [count, setCount] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [body, setBody] = useState<BodyProfile | null>(null);
  const [tryon, setTryon] = useState<TryOnStatus | null>(null);
  const [morning, setMorning] = useState<MorningSettings>(DEFAULT_MORNING);
  const [morningBusy, setMorningBusy] = useState(false);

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
      getMorning().then(setMorning);
      fetchTryOnStatus()
        .then(setTryon)
        .catch(() => setTryon(null));
    }, []),
  );

  const setMorningTime = async (hour: number, minute: number, enabled = true) => {
    setMorningBusy(true);
    try {
      if (!enabled) {
        await disableMorning();
      } else if (!(await enableMorning(hour, minute, getForecast()))) {
        Alert.alert(t('morning.deniedTitle'), t('morning.deniedText'));
      }
      setMorning(await getMorning());
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message || t('common.failed'));
    } finally {
      setMorningBusy(false);
    }
  };

  const signOut = () =>
    Alert.alert(t('profile.signOut'), t('profile.signOutQ'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('profile.signOut'), onPress: () => supabase.auth.signOut() },
    ]);

  const deleteAccount = async () => {
    setDeleting(true);
    try {
      const { error } = await supabase.functions.invoke('delete-account', { body: { lang } });
      if (error) throw new Error(await functionErrorMessage(error, t('profile.deleteFailed')));
      await supabase.auth.signOut({ scope: 'local' });
      Alert.alert(t('profile.deleted'), t('profile.deletedText'));
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message || t('profile.deleteFailed'));
    } finally {
      setDeleting(false);
    }
  };

  const confirmWithdraw = () =>
    Alert.alert(
      t('profile.withdrawTitle'),
      t('profile.withdrawText'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('profile.withdraw'),
          style: 'destructive',
          onPress: async () => {
            try {
              await withdrawConsent();
              await supabase.auth.signOut();
            } catch (e: any) {
              Alert.alert(t('common.error'), e?.message || t('common.failed'));
            }
          },
        },
      ],
    );

  const confirmDelete = () =>
    Alert.alert(
      t('profile.deleteTitle'),
      t('profile.deleteText'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('profile.deleteMine'), style: 'destructive', onPress: deleteAccount },
      ],
    );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{t('tabs.profile')}</Text>

        <Card style={styles.card}>
          <Text style={styles.label}>{t('auth.email')}</Text>
          <Text style={styles.value}>{email}</Text>
          <Text style={[styles.label, { marginTop: 12 }]}>{t('tabs.closet')}</Text>
          <Text style={styles.value}>{count === null ? '…' : tn('closet.count', 'closet.count_one', count)}</Text>
        </Card>

        <Card style={styles.card}>
          <Text style={styles.label}>{t('profile.mannequin')}</Text>
          <Text style={styles.value}>{body ? bodySummary(body) : t('profile.notChosen')}</Text>
          <Button
            title={body ? t('common.change') : t('tryon.pickMannequin')}
            variant="ghost"
            onPress={() => router.push('/body')}
            style={{ alignSelf: 'flex-start', paddingHorizontal: 0, minHeight: 36 }}
          />
        </Card>

        <Card style={styles.card}>
          <Text style={styles.label}>{t('profile.tryons')}</Text>
          <Text style={styles.value}>
            {tryon
              ? t('profile.tryonStatus', { left: tryon.freeLeft, total: tryon.monthlyFree }) +
                (tryon.credits > 0 ? ' · ' + t('profile.packCredits', { n: tryon.credits }) : '')
              : '…'}
          </Text>
          <Text style={styles.hint}>{t('profile.renews')}</Text>
          {SALES_ENABLED && (
            <Button
              title={t('credits.buy')}
              variant="ghost"
              onPress={() => router.push('/credits')}
              style={{ alignSelf: 'flex-start', paddingHorizontal: 0, minHeight: 36 }}
            />
          )}
        </Card>

        <Card style={styles.card}>
          <Text style={styles.label}>{t('morning.setting')}</Text>
          <Text style={styles.value}>
            {morning.enabled ? t('morning.everyDay', { time: timeLabel(morning.hour, morning.minute) }) : t('morning.off')}
          </Text>
          <View style={styles.times}>
            {MORNING_TIMES.map(({ hour, minute }) => (
              <Chip
                key={timeLabel(hour, minute)}
                label={timeLabel(hour, minute)}
                selected={morning.enabled && morning.hour === hour && morning.minute === minute}
                onPress={() => !morningBusy && setMorningTime(hour, minute)}
              />
            ))}
          </View>
          {morning.enabled && (
            <Button
              title={t('morning.turnOff')}
              variant="ghost"
              onPress={() => setMorningTime(morning.hour, morning.minute, false)}
              disabled={morningBusy}
              style={{ alignSelf: 'flex-start', paddingHorizontal: 0, minHeight: 36 }}
            />
          )}
        </Card>

        <Button
          title={t('profile.privacy')}
          variant="secondary"
          onPress={() => WebBrowser.openBrowserAsync(PRIVACY_POLICY_URL)}
        />
        <Button title={t('profile.withdrawMine')} variant="ghost" onPress={confirmWithdraw} disabled={deleting} />
        <Button title={t('profile.signOut')} variant="secondary" onPress={signOut} disabled={deleting} />

        <View style={styles.danger}>
          <Text style={styles.dangerTitle}>{t('profile.danger')}</Text>
          <Text style={styles.dangerText}>
            {t('profile.dangerText')}
          </Text>
          <Button title={t('profile.deleteMine')} variant="danger" onPress={confirmDelete} loading={deleting} />
        </View>

        <Text style={styles.version}>
          {t('profile.version')} {Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '-'} ({Application.nativeBuildVersion ?? '-'})
        </Text>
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
  times: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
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
