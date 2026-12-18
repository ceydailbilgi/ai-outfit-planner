import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Chip, Notice } from '../../src/components/ui';
import { OCCASIONS } from '../../src/lib/ai';
import { CATEGORIES, categoryLabel, fetchCloset, markWorn, type ClosetItem } from '../../src/lib/closet';
import { deleteFavorite, fetchFavorites, type FavoriteOutfit } from '../../src/lib/favorites';
import { colors, radius } from '../../src/theme';
import { formatDate, t, tn } from '../../src/i18n';

type Mode = 'items' | 'outfits';

export default function ClosetScreen() {
  const [mode, setMode] = useState<Mode>('items');
  const [items, setItems] = useState<ClosetItem[]>([]);
  const [favorites, setFavorites] = useState<FavoriteOutfit[]>([]);
  const [filter, setFilter] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [closet, favs] = await Promise.all([fetchCloset(), fetchFavorites().catch(() => null)]);
      setItems(closet);
      if (favs) setFavorites(favs);
    } catch (e: any) {
      setError(e?.message || t('closet.failed'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Sekmeye her dönüldüğünde güncelle (yeni ekleme / düzenleme / kaydedilen kombin olmuş olabilir).
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const visible = useMemo(() => (filter ? items.filter((i) => i.category === filter) : items), [items, filter]);
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  const refreshControl = (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        load();
      }}
    />
  );

  const occasionLabel = (value: string | null) => OCCASIONS.find((o) => o.value === value)?.label ?? null;

  const wear = async (ids: string[]) => {
    if (ids.length === 0) return;
    setBusyId(ids.join(','));
    try {
      await markWorn(ids);
      Alert.alert(t('today.great'), t('today.wornSaved'));
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message || t('common.saveFailed'));
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = (fav: FavoriteOutfit) =>
    Alert.alert(t('fav.deleteTitle'), t('fav.deleteText'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteFavorite(fav.id);
            setFavorites((list) => list.filter((f) => f.id !== fav.id));
          } catch (e: any) {
            Alert.alert(t('common.error'), e?.message || t('common.deleteFailed'));
          }
        },
      },
    ]);

  const renderFavorite = ({ item: fav }: { item: FavoriteOutfit }) => {
    const pieces = fav.item_ids.map((id) => byId.get(id)).filter((i): i is ClosetItem => !!i);
    const missingCount = fav.item_ids.length - pieces.length;
    const ids = pieces.map((p) => p.id);
    const subtitle = [occasionLabel(fav.occasion), formatDate(fav.created_at)]
      .filter(Boolean)
      .join(' · ');
    return (
      <View style={styles.favCard}>
        <View style={styles.favHeader}>
          <View style={styles.flex}>
            <Text style={styles.favTitle} numberOfLines={1}>
              {fav.name || t('fav.untitled')}
            </Text>
            <Text style={styles.meta}>{subtitle}</Text>
          </View>
          <Pressable
            onPress={() => confirmDelete(fav)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={t('common.delete')}
          >
            <Ionicons name="trash-outline" size={22} color={colors.muted} />
          </Pressable>
        </View>

        {pieces.length > 0 ? (
          <View style={styles.thumbs}>
            {pieces.map((p) => (
              <Pressable
                key={p.id}
                style={styles.thumbWrap}
                onPress={() => router.push({ pathname: '/item/[id]', params: { id: p.id } })}
                accessibilityLabel={p.sub_category || categoryLabel(p.category)}
              >
                <Image
                  source={p.imageUri ? { uri: p.imageUri, cacheKey: p.image_path ?? undefined } : null}
                  style={styles.thumb}
                  contentFit="cover"
                />
              </Pressable>
            ))}
          </View>
        ) : (
          <Text style={styles.warn}>{t('fav.allMissing')}</Text>
        )}
        {missingCount > 0 && pieces.length > 0 && (
          <Text style={styles.warn}>{t('fav.missing', { n: missingCount })}</Text>
        )}

        {pieces.length > 0 && (
          <View style={styles.row}>
            <Button
              title={t('fav.wore')}
              variant="secondary"
              onPress={() => wear(ids)}
              loading={busyId === ids.join(',')}
              style={styles.flex}
            />
            <Button
              title={t('fav.tryOn')}
              variant="secondary"
              onPress={() => router.push({ pathname: '/tryon', params: { ids: ids.join(',') } })}
              style={styles.flex}
            />
          </View>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('closet.title')}</Text>
        <Text style={styles.count}>
          {mode === 'items' ? tn('closet.count', 'closet.count_one', items.length) : `${favorites.length}`}
        </Text>
      </View>

      <View style={styles.modes}>
        <Chip label={t('fav.tabItems')} selected={mode === 'items'} onPress={() => setMode('items')} />
        <Chip label={t('fav.tabOutfits')} selected={mode === 'outfits'} onPress={() => setMode('outfits')} />
      </View>

      {mode === 'items' && (
        <View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
            <Chip label={t('closet.all')} selected={filter === null} onPress={() => setFilter(null)} />
            {CATEGORIES.map((c) => (
              <Chip key={c.value} label={c.label} selected={filter === c.value} onPress={() => setFilter(c.value)} />
            ))}
          </ScrollView>
        </View>
      )}

      {loading ? (
        <ActivityIndicator style={styles.loader} size="large" color={colors.primary} />
      ) : mode === 'items' ? (
        <FlatList
          key="items"
          data={visible}
          keyExtractor={(item) => item.id}
          numColumns={2}
          contentContainerStyle={styles.list}
          columnWrapperStyle={styles.column}
          refreshControl={refreshControl}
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
              <Text style={styles.emptyText}>{filter ? t('closet.emptyCat') : t('closet.empty')}</Text>
              {!filter && <Button title={t('closet.add')} onPress={() => router.navigate('/add')} />}
            </View>
          }
        />
      ) : (
        <FlatList
          key="outfits"
          data={favorites}
          keyExtractor={(fav) => fav.id}
          contentContainerStyle={styles.favList}
          refreshControl={refreshControl}
          ListHeaderComponent={error ? <Notice tone="danger" text={error} /> : null}
          renderItem={renderFavorite}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="heart-outline" size={48} color={colors.muted} />
              <Text style={styles.emptyText}>{t('fav.empty')}</Text>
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
  modes: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingBottom: 12 },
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
  favList: { padding: 20, paddingTop: 0, gap: 14, flexGrow: 1 },
  favCard: {
    gap: 10,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  favHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  favTitle: { fontSize: 17, fontWeight: '800', color: colors.text },
  thumbs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  thumbWrap: { width: '22%', flexGrow: 0 },
  thumb: { width: '100%', aspectRatio: 1, borderRadius: radius.sm, backgroundColor: colors.primarySoft },
  warn: { fontSize: 13, color: colors.warning },
  row: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
});
