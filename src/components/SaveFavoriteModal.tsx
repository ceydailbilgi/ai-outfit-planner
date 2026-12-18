import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../theme';
import { t } from '../i18n';
import { Button, Input } from './ui';

type Props = {
  visible: boolean;
  saving: boolean;
  onCancel: () => void;
  onSave: (name: string) => void;
};

/** Kombini kaydederken isteğe bağlı ad sorar (Android'de Alert ile metin alınamıyor). */
export function SaveFavoriteModal({ visible, saving, onCancel, onSave }: Props) {
  const [name, setName] = useState('');

  const close = () => {
    setName('');
    onCancel();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel={t('common.cancel')} />
        <View style={styles.sheet}>
          <Text style={styles.title}>{t('fav.nameTitle')}</Text>
          <Input
            placeholder={t('fav.namePh')}
            value={name}
            onChangeText={setName}
            maxLength={40}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={() => onSave(name)}
          />
          <View style={styles.row}>
            <Button title={t('common.cancel')} variant="secondary" onPress={close} style={styles.flex} disabled={saving} />
            <Button
              title={t('common.save')}
              onPress={() => {
                onSave(name);
                setName('');
              }}
              loading={saving}
              style={styles.flex}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: 'rgba(42,26,31,0.45)' },
  sheet: { gap: 14, padding: 20, borderRadius: radius.lg, backgroundColor: colors.surface },
  title: { fontSize: 18, fontWeight: '800', color: colors.text },
  row: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
});
