import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { Button, Field, Input } from '../src/components/ui';
import { supabase } from '../src/lib/supabase';
import { colors } from '../src/theme';

/**
 * Kodla şifre sıfırlama: Supabase "Reset Password" e-posta şablonu {{ .Token }}
 * içermelidir (README → Şifre sıfırlama). Bağlantı/derin link gerekmez.
 */
export default function ForgotPasswordScreen() {
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const sendCode = async () => {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed.includes('@')) return Alert.alert('E-posta', 'Geçerli bir e-posta adresi gir.');
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(trimmed);
    setLoading(false);
    if (error) return Alert.alert('Hata', error.message);
    setEmail(trimmed);
    setStep('code');
  };

  const resetPassword = async () => {
    if (code.trim().length < 6) return Alert.alert('Kod', 'E-postana gelen kodu gir.');
    if (password.length < 8) return Alert.alert('Şifre', 'Yeni şifre en az 8 karakter olmalı.');
    setLoading(true);
    try {
      const { error: verifyError } = await supabase.auth.verifyOtp({ email, token: code.trim(), type: 'recovery' });
      if (verifyError) throw new Error('Kod hatalı ya da süresi dolmuş.');
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      // Doğrulama oturum açtığı için uygulama otomatik olarak ana ekrana geçer.
      Alert.alert('Şifren güncellendi', 'Yeni şifrenle giriş yaptın.');
    } catch (e: any) {
      Alert.alert('Hata', e?.message || 'Şifre güncellenemedi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {step === 'email' ? (
        <>
          <Text style={styles.text}>Hesabına kayıtlı e-posta adresini gir, sana bir doğrulama kodu gönderelim.</Text>
          <Field label="E-posta">
            <Input
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              value={email}
              onChangeText={setEmail}
            />
          </Field>
          <Button title="Kod gönder" onPress={sendCode} loading={loading} />
        </>
      ) : (
        <>
          <Text style={styles.text}>{email} adresine gönderdiğimiz kodu ve yeni şifreni gir.</Text>
          <Field label="Doğrulama kodu">
            <Input keyboardType="number-pad" autoComplete="one-time-code" maxLength={10} value={code} onChangeText={setCode} />
          </Field>
          <Field label="Yeni şifre">
            <Input secureTextEntry autoComplete="new-password" value={password} onChangeText={setPassword} />
          </Field>
          <Button title="Şifreyi güncelle" onPress={resetPassword} loading={loading} />
          <Button title="Kodu tekrar gönder" variant="ghost" onPress={sendCode} disabled={loading} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 16 },
  text: { color: colors.muted, fontSize: 15, lineHeight: 22 },
});
