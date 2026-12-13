import Ionicons from '@expo/vector-icons/Ionicons';
import { Link } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Chip, Input } from '../src/components/ui';
import { PRIVACY_POLICY_URL } from '../src/config';
import { supabase } from '../src/lib/supabase';
import { colors } from '../src/theme';
import { t } from '../src/i18n';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginScreen() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    const trimmed = email.trim().toLowerCase();
    if (!EMAIL_RE.test(trimmed)) return Alert.alert(t('auth.email'), t('auth.invalidEmail'));
    if (mode === 'signup' && password.length < 8) return Alert.alert(t('auth.password'), t('auth.min8'));
    if (!password) return Alert.alert(t('auth.password'), t('auth.enterPassword'));

    setLoading(true);
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email: trimmed, password });
        if (error) {
          Alert.alert(
            t('auth.signinFailed'),
            error.message === 'Invalid login credentials' ? t('auth.badCredentials') : error.message,
          );
        }
      } else {
        const { data, error } = await supabase.auth.signUp({ email: trimmed, password });
        if (error) Alert.alert(t('auth.signupFailed'), error.message);
        else if (!data.session) {
          Alert.alert(t('auth.almost'), t('auth.checkEmail'));
          setMode('signin');
        }
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.logo}>
            <Ionicons name="shirt" size={44} color="#fff" />
          </View>
          <Text style={styles.title}>AI Outfit Planner</Text>
          <Text style={styles.subtitle}>{t('auth.tagline')}</Text>

          <View style={styles.tabs}>
            <Chip label={t('auth.signin')} selected={mode === 'signin'} onPress={() => setMode('signin')} />
            <Chip label={t('auth.signup')} selected={mode === 'signup'} onPress={() => setMode('signup')} />
          </View>

          <Input
            placeholder={t('auth.email')}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            value={email}
            onChangeText={setEmail}
          />
          <Input
            placeholder={mode === 'signup' ? t('auth.passwordMin') : t('auth.password')}
            secureTextEntry
            autoCapitalize="none"
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            textContentType={mode === 'signup' ? 'newPassword' : 'password'}
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={submit}
          />

          <Button title={mode === 'signin' ? t('auth.signin') : t('auth.signup')} onPress={submit} loading={loading} />

          {mode === 'signin' ? (
            <Link href="/forgot-password" style={styles.link}>
              {t('auth.forgot')}
            </Link>
          ) : (
            <Text style={styles.legal}>
              {t('auth.legal1')}{' '}
              <Text style={styles.linkInline} onPress={() => WebBrowser.openBrowserAsync(PRIVACY_POLICY_URL)}>
                {t('auth.legal2')}
              </Text>{' '}
              {t('auth.legal3')}
            </Text>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 14 },
  logo: {
    alignSelf: 'center',
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 28, fontWeight: '800', color: colors.text, textAlign: 'center' },
  subtitle: { fontSize: 15, color: colors.muted, textAlign: 'center', marginBottom: 8 },
  tabs: { flexDirection: 'row', gap: 8, justifyContent: 'center' },
  link: { color: colors.primary, textAlign: 'center', fontWeight: '600', padding: 8 },
  legal: { color: colors.muted, textAlign: 'center', fontSize: 13, lineHeight: 19 },
  linkInline: { color: colors.primary, fontWeight: '600' },
});
