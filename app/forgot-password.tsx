import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { Button, Field, Input } from '../src/components/ui';
import { supabase } from '../src/lib/supabase';
import { colors } from '../src/theme';
import { t } from '../src/i18n';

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
    if (!trimmed.includes('@')) return Alert.alert(t('auth.email'), t('auth.invalidEmail'));
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(trimmed);
    setLoading(false);
    if (error) return Alert.alert(t('common.error'), error.message);
    setEmail(trimmed);
    setStep('code');
  };

  const resetPassword = async () => {
    if (code.trim().length < 6) return Alert.alert(t('fp.code'), t('fp.enterCode'));
    if (password.length < 8) return Alert.alert(t('auth.password'), t('auth.min8'));
    setLoading(true);
    try {
      const { error: verifyError } = await supabase.auth.verifyOtp({ email, token: code.trim(), type: 'recovery' });
      if (verifyError) throw new Error(t('fp.badCode'));
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      // Doğrulama oturum açtığı için uygulama otomatik olarak ana ekrana geçer.
      Alert.alert(t('fp.updated'), t('fp.signedIn'));
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message || t('fp.failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {step === 'email' ? (
        <>
          <Text style={styles.text}>{t('fp.intro')}</Text>
          <Field label={t('auth.email')}>
            <Input
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              value={email}
              onChangeText={setEmail}
            />
          </Field>
          <Button title={t('fp.send')} onPress={sendCode} loading={loading} />
        </>
      ) : (
        <>
          <Text style={styles.text}>{t('fp.enterBoth', { email })}</Text>
          <Field label={t('fp.codeLabel')}>
            <Input keyboardType="number-pad" autoComplete="one-time-code" maxLength={10} value={code} onChangeText={setCode} />
          </Field>
          <Field label={t('fp.newPassword')}>
            <Input secureTextEntry autoComplete="new-password" value={password} onChangeText={setPassword} />
          </Field>
          <Button title={t('fp.update')} onPress={resetPassword} loading={loading} />
          <Button title={t('fp.resend')} variant="ghost" onPress={sendCode} disabled={loading} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 16 },
  text: { color: colors.muted, fontSize: 15, lineHeight: 22 },
});
