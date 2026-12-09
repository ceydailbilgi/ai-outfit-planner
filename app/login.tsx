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

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginScreen() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    const trimmed = email.trim().toLowerCase();
    if (!EMAIL_RE.test(trimmed)) return Alert.alert('E-posta', 'Geçerli bir e-posta adresi gir.');
    if (mode === 'signup' && password.length < 8) return Alert.alert('Şifre', 'Şifre en az 8 karakter olmalı.');
    if (!password) return Alert.alert('Şifre', 'Şifreni gir.');

    setLoading(true);
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email: trimmed, password });
        if (error) {
          Alert.alert(
            'Giriş yapılamadı',
            error.message === 'Invalid login credentials' ? 'E-posta ya da şifre hatalı.' : error.message,
          );
        }
      } else {
        const { data, error } = await supabase.auth.signUp({ email: trimmed, password });
        if (error) Alert.alert('Kayıt yapılamadı', error.message);
        else if (!data.session) {
          Alert.alert('Neredeyse tamam', 'E-postana gelen doğrulama bağlantısına tıkla, ardından giriş yap.');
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
          <Text style={styles.subtitle}>Gardırobunu dijitalleştir, havaya göre kombin önerisi al.</Text>

          <View style={styles.tabs}>
            <Chip label="Giriş yap" selected={mode === 'signin'} onPress={() => setMode('signin')} />
            <Chip label="Hesap oluştur" selected={mode === 'signup'} onPress={() => setMode('signup')} />
          </View>

          <Input
            placeholder="E-posta"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            value={email}
            onChangeText={setEmail}
          />
          <Input
            placeholder={mode === 'signup' ? 'Şifre (en az 8 karakter)' : 'Şifre'}
            secureTextEntry
            autoCapitalize="none"
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            textContentType={mode === 'signup' ? 'newPassword' : 'password'}
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={submit}
          />

          <Button title={mode === 'signin' ? 'Giriş yap' : 'Hesap oluştur'} onPress={submit} loading={loading} />

          {mode === 'signin' ? (
            <Link href="/forgot-password" style={styles.link}>
              Şifremi unuttum
            </Link>
          ) : (
            <Text style={styles.legal}>
              Kişisel verilerinin nasıl işlendiğini{' '}
              <Text style={styles.linkInline} onPress={() => WebBrowser.openBrowserAsync(PRIVACY_POLICY_URL)}>
                aydınlatma metninde
              </Text>{' '}
              okuyabilirsin. Hesabını oluşturduktan sonra senden ayrıca onay istenecek.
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
