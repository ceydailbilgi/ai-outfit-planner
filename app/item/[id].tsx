import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ItemForm } from '../../src/components/ItemForm';
import { Button, Notice } from '../../src/components/ui';
import { deleteItem, fetchItem, updateItem, type ClosetItem, type ClosetItemInput } from '../../src/lib/closet';
import { colors, radius } from '../../src/theme';
import { formatDate, t } from '../../src/i18n';

export default function ItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [item, setItem] = useState<ClosetItem | null>(null);
  const [form, setForm] = useState<ClosetItemInput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    fetchItem(id)
      .then((found) => {
        if (!active) return;
        if (!found) return setError(t('item.notFound'));
        setItem(found);
        setForm({
          category: found.category,
          sub_category: found.sub_category ?? '',
          color: found.color ?? '',
          seasons: found.seasons,
          warmth_rating: found.warmth_rating,
        });
      })
      .catch((e) => active && setError(e?.message || t('common.loadFailed')));
    return () => {
      active = false;
    };
  }, [id]);

  const save = async () => {
    if (!form) return;
    setSaving(true);
    try {
      await updateItem(id, { ...form, sub_category: form.sub_category.trim(), color: form.color.trim() });
      router.back();
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message || t('common.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = () => {
    if (!item) return;
    Alert.alert(t('item.delete'), t('item.deleteText'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          try {
            await deleteItem(item);
            router.back();
          } catch (e: any) {
            Alert.alert(t('common.error'), e?.message || t('common.deleteFailed'));
            setDeleting(false);
          }
        },
      },
    ]);
  };

  if (error) {
    return (
      <View style={styles.center}>
        <Notice tone="danger" text={error} />
      </View>
    );
  }

  if (!item || !form) {
    return <ActivityIndicator style={{ marginTop: 40 }} size="large" color={colors.primary} />;
  }

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Image
        source={item.imageUri ? { uri: item.imageUri, cacheKey: item.image_path ?? undefined } : null}
        style={styles.image}
        contentFit="cover"
      />
      {item.last_worn_at && (
        <Text style={styles.meta}>{t('item.lastWorn', { date: formatDate(item.last_worn_at) })}</Text>
      )}
      <ItemForm value={form} onChange={setForm} />
      <Button title={t('item.saveChanges')} onPress={save} loading={saving} disabled={deleting} />
      <Button title={t('item.delete')} variant="ghost" onPress={confirmDelete} loading={deleting} disabled={saving} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 16, paddingBottom: 40 },
  center: { padding: 20 },
  image: { width: '100%', aspectRatio: 1, borderRadius: radius.lg, backgroundColor: colors.primarySoft },
  meta: { color: colors.muted },
});
