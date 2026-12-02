import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EMPTY_FORM, ItemForm } from '../../src/components/ItemForm';
import { Button, Notice } from '../../src/components/ui';
import { analyzeClothing } from '../../src/lib/ai';
import { insertItem, type ClosetItemInput } from '../../src/lib/closet';
import { pickImage, type PickedImage, uploadImage } from '../../src/lib/images';
import { supabase } from '../../src/lib/supabase';
import { colors, radius } from '../../src/theme';

export default function AddScreen() {
  const [image, setImage] = useState<PickedImage | null>(null);
  const [form, setForm] = useState<ClosetItemInput>(EMPTY_FORM);
  const [analyzing, setAnalyzing] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const choose = async (source: 'camera' | 'library') => {
    try {
      const picked = await pickImage(source);
      if (!picked) return;
      setImage(picked);
      analyze(picked.base64);
    } catch (error: any) {
      Alert.alert('Fotoğraf', error?.message || 'Fotoğraf alınamadı.');
    }
  };

  const analyze = async (base64: string) => {
    setAnalyzing(true);
    setAiNote(null);
    try {
      const result = await analyzeClothing(base64);
      setForm({
        category: result.category,
        sub_category: result.sub_category,
        color: result.color,
        seasons: result.seasons,
        warmth_rating: result.warmth_rating,
      });
      setAiNote(
        result.is_clothing
          ? 'Yapay zekâ formu doldurdu. Kaydetmeden önce kontrol et.'
          : 'Fotoğrafta bir kıyafet göremedim. Bilgileri kendin doldurabilirsin.',
      );
    } catch (error: any) {
      setAiNote(error?.message || 'Yapay zekâ analizi yapılamadı. Formu kendin doldurabilirsin.');
    } finally {
      setAnalyzing(false);
    }
  };

  const reset = () => {
    setImage(null);
    setForm(EMPTY_FORM);
    setAiNote(null);
  };

  const save = async () => {
    if (!image) return Alert.alert('Eksik bilgi', 'Önce bir fotoğraf çek ya da seç.');
    if (!form.category) return Alert.alert('Eksik bilgi', 'Bir kategori seç.');

    setSaving(true);
    try {
      const { data } = await supabase.auth.getUser();
      if (!data.user) throw new Error('Oturum bulunamadı, tekrar giriş yap.');
      const path = await uploadImage(data.user.id, image.base64);
      await insertItem(path, { ...form, sub_category: form.sub_category.trim(), color: form.color.trim() });
      reset();
      Alert.alert('Kaydedildi', 'Kıyafet gardırobuna eklendi.');
    } catch (error: any) {
      Alert.alert('Hata', error?.message || 'Kayıt sırasında bir hata oluştu.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Kıyafet ekle</Text>

        <View style={styles.imageBox}>
          {image ? (
            <Image source={{ uri: image.uri }} style={styles.image} contentFit="cover" />
          ) : (
            <View style={styles.placeholder}>
              <Ionicons name="shirt-outline" size={48} color={colors.muted} />
              <Text style={styles.placeholderText}>Kıyafetin fotoğrafını çek ya da galeriden seç</Text>
            </View>
          )}
        </View>

        <View style={styles.row}>
          <Button title="📷  Fotoğraf çek" variant="secondary" onPress={() => choose('camera')} style={styles.flex} />
          <Button title="🖼  Galeriden seç" variant="secondary" onPress={() => choose('library')} style={styles.flex} />
        </View>

        {analyzing && (
          <View style={styles.analyzing}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.analyzingText}>Yapay zekâ kıyafeti inceliyor…</Text>
          </View>
        )}
        {!analyzing && aiNote && <Notice text={aiNote} />}

        {image && (
          <>
            <ItemForm value={form} onChange={setForm} />
            <Button title="Gardıroba kaydet" onPress={save} loading={saving} disabled={analyzing} />
            <Button title="Vazgeç" variant="ghost" onPress={reset} disabled={saving} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, gap: 16, paddingBottom: 40 },
  title: { fontSize: 26, fontWeight: '800', color: colors.text },
  imageBox: {
    aspectRatio: 1,
    width: '100%',
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.border,
  },
  image: { width: '100%', height: '100%' },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  placeholderText: { color: colors.muted, textAlign: 'center', fontSize: 15 },
  row: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
  analyzing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
  },
  analyzingText: { color: colors.primary, fontWeight: '600' },
});
