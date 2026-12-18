import type { Session } from '@supabase/supabase-js';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import ConsentScreen from '../src/components/ConsentScreen';
import { hasConsent } from '../src/lib/consent';
import { onConsentRequired } from '../src/lib/consentEvents';
import { isSupabaseConfigured, supabase } from '../src/lib/supabase';
import { colors } from '../src/theme';
import { t } from '../src/i18n';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!isSupabaseConfigured);
  // KVKK onayı, oturumdaki kullanıcıya göre tutulur
  const [consentState, setConsentState] = useState<{ user: string; ok: boolean } | null>(null);
  const userId = session?.user.id;
  const consent: 'unknown' | 'yes' | 'no' =
    userId && consentState?.user === userId ? (consentState.ok ? 'yes' : 'no') : 'unknown';
  const setConsent = (value: 'yes') => userId && setConsentState({ user: userId, ok: value === 'yes' });

  useEffect(() => {
    if (!userId) return;
    let active = true;
    hasConsent()
      .then((ok) => active && setConsentState({ user: userId, ok }))
      .catch((e) => {
        // Kontrol yapılamazsa rıza varmış sayılmaz: onay ekranı gösterilir (KVKK).
        // Kullanıcı zaten onay verdiyse ekrandaki "Devam" kaydı tekrarlamaz, yalnızca geçer.
        console.warn('consent check failed', e?.message);
        if (active) setConsentState({ user: userId, ok: false });
      });
    return () => {
      active = false;
    };
  }, [userId]);

  // Sunucu "açık rıza gerekli" derse (ör. rıza başka cihazdan geri çekildi) onay ekranını göster.
  useEffect(() => {
    if (!userId) return;
    return onConsentRequired(() => setConsentState({ user: userId, ok: false }));
  }, [userId]);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      SplashScreen.hideAsync().catch(() => {});
      return;
    }

    supabase.auth
      .getSession()
      .then(({ data }) => setSession(data.session))
      .finally(() => {
        setReady(true);
        SplashScreen.hideAsync().catch(() => {});
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      if (!newSession) setConsentState(null); // çıkışta onay durumu yeniden sorulsun
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  if (!isSupabaseConfigured) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Yapılandırma eksik</Text>
        <Text style={styles.text}>
          EXPO_PUBLIC_SUPABASE_URL ve EXPO_PUBLIC_SUPABASE_ANON_KEY tanımlanmadan uygulama çalışamaz. README
          dosyasındaki kurulum adımlarına bak.
        </Text>
      </View>
    );
  }

  if (!ready) return null; // açılış ekranı görünür kalır
  if (session && consent === 'unknown') return null;

  if (session && consent === 'no') {
    return (
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <ConsentScreen onAccepted={() => setConsent('yes')} />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          headerTintColor: colors.primary,
          headerTitleStyle: { color: colors.text },
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Protected guard={!!session}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="item/[id]" options={{ headerShown: true, title: t('nav.item') }} />
          <Stack.Screen name="tryon" options={{ headerShown: true, title: t('nav.tryon') }} />
          <Stack.Screen name="body" options={{ headerShown: true, title: t('nav.body') }} />
          <Stack.Screen name="credits" options={{ headerShown: true, title: t('nav.credits') }} />
        </Stack.Protected>
        <Stack.Protected guard={!session}>
          <Stack.Screen name="login" />
          <Stack.Screen name="forgot-password" options={{ headerShown: true, title: t('nav.forgot') }} />
        </Stack.Protected>
      </Stack>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', padding: 24, gap: 12, backgroundColor: colors.background },
  title: { fontSize: 20, fontWeight: '700', color: colors.text },
  text: { fontSize: 15, color: colors.muted, lineHeight: 22 },
});
