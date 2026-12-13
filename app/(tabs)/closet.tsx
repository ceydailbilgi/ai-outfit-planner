import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Chip, Notice } from '../../src/components/ui';
import { CATEGORIES, categoryLabel, fetchCloset, type ClosetItem } from '../../src/lib/closet';
import { colors, radius } from '../../src/theme';
import { t, tn } from '../../src/i18n';

export default function ClosetScreen() {
  const [items, setItems] = useState<ClosetItem[]>([]);
  const [filter, setFilter] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setItems(await fetchCloset());
    } catch (e: any) {
      setError(e?.message || t('closet.failed'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Sekmeye her dönüldüğünde güncelle (yeni ekleme / düzenleme olmuş olabilir).
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const visible = useMemo(() => (filter ? items.filter((i) => i.category === filter) : items), [items, filter]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('closet.title')}</Text>
        <Text style={styles.count}>{tn('closet.count', 'closet.count_one', items.length)}</Text>
      </View>

      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          <Chip label={t('closet.all')} selected={filter === null} onPress={() => setFilter(null)} />
          {CATEGORIES.map((c) => (
            <Chip key={c.value} label={c.label} selected={filter === c.value} onPress={() => setFilter(c.value)} />
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <ActivityIndicator style={styles.loader} size="large" color={colors.primary} />
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(item) => item.id}
          numColumns={2}
          contentContainerStyle={styles.list}
          columnWrapperStyle={styles.column}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load();
              }}
            />
          }
          ListHeaderComponent={error ? <Notice tone="danger" text={error} /> : null}
          renderItem={({ item }) => (
            <Pressable
              style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
              onPress={() => router.push({ pathname: '/item/[id]', params: { id: item.id } })}
              accessibilityLabel={`${item.sub_category || categoryLabel(item.category)}, ${item.color ?? ''}`}
            >
              <Image
                source={item.imageUri ? { uri: item.imageUri, cacheKey: item.image_path ?? undefined } : null}
                style={styles.image}
                contentFit="cover"
                transition={150}
              />
              <Text style={styles.name} numberOfLines={1}>
                {item.sub_category || categoryLabel(item.category)}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                {[categoryLabel(item.category), item.color].filter(Boolean).join(' · ')}
              </Text>
            </Pressable>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="shirt-outline" size={48} color={colors.muted} />
              <Text style={styles.emptyText}>
                {filter ? t('closet.emptyCat') : t('closet.empty')}
              </Text>
              {!filter && <Button title={t('closet.add')} onPress={() => router.navigate('/add')} />}
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', padding: 20, paddingBottom: 8 },
  title: { fontSize: 26, fontWeight: '800', color: colors.text },
  count: { color: colors.muted },
  filters: { gap: 8, paddingHorizontal: 20, paddingBottom: 12 },
  loader: { marginTop: 40 },
  list: { padding: 12, paddingTop: 0, gap: 12, flexGrow: 1 },
  column: { gap: 12, paddingHorizontal: 8 },
  card: {
    flex: 1,
    maxWidth: '50%',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  image: { width: '100%', aspectRatio: 1, borderRadius: radius.sm, backgroundColor: colors.primarySoft },
  name: { fontWeight: '700', marginTop: 8, color: colors.text, textTransform: 'capitalize' },
  meta: { color: colors.muted, fontSize: 12, marginTop: 2 },
  empty: { alignItems: 'center', gap: 14, marginTop: 60, paddingHorizontal: 32 },
  emptyText: { textAlign: 'center', color: colors.muted, fontSize: 15 },
});
