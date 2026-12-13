import { StyleSheet, Text, View } from 'react-native';
import { CATEGORIES, SEASONS, WARMTH_LABELS, type ClosetItemInput } from '../lib/closet';
import { colors } from '../theme';
import { Chip, Field, Input } from './ui';
import { t } from '../i18n';

export const EMPTY_FORM: ClosetItemInput = {
  category: '',
  sub_category: '',
  color: '',
  seasons: [],
  warmth_rating: 3,
};

type Props = {
  value: ClosetItemInput;
  onChange: (value: ClosetItemInput) => void;
};

/** Kıyafet ekleme ve düzenleme ekranlarının ortak formu. */
export function ItemForm({ value, onChange }: Props) {
  const set = <K extends keyof ClosetItemInput>(key: K, v: ClosetItemInput[K]) => onChange({ ...value, [key]: v });

  const toggleSeason = (season: string) =>
    set(
      'seasons',
      value.seasons.includes(season) ? value.seasons.filter((s) => s !== season) : [...value.seasons, season],
    );

  return (
    <View style={styles.form}>
      <Field label={t('form.category')}>
        <View style={styles.chips}>
          {CATEGORIES.map((c) => (
            <Chip key={c.value} label={c.label} selected={value.category === c.value} onPress={() => set('category', c.value)} />
          ))}
        </View>
        <Text style={styles.hint}>{t('form.layerHint')}</Text>
      </Field>

      <Field label={t('form.type')}>
        <Input
          placeholder={t('form.typePh')}
          value={value.sub_category}
          onChangeText={(t) => set('sub_category', t)}
          maxLength={60}
        />
      </Field>

      <Field label={t('form.color')}>
        <Input placeholder={t('form.colorPh')} value={value.color} onChangeText={(t) => set('color', t)} maxLength={40} />
      </Field>

      <Field label={t('form.seasons')}>
        <View style={styles.chips}>
          {SEASONS.map((s) => (
            <Chip key={s.value} label={s.label} selected={value.seasons.includes(s.value)} onPress={() => toggleSeason(s.value)} />
          ))}
        </View>
      </Field>

      <Field label={t('form.warmth', { n: value.warmth_rating, label: WARMTH_LABELS[value.warmth_rating] })}>
        <View style={styles.chips}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Chip key={n} label={String(n)} selected={value.warmth_rating === n} onPress={() => set('warmth_rating', n)} />
          ))}
        </View>
      </Field>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hint: { fontSize: 12, color: colors.muted },
});
