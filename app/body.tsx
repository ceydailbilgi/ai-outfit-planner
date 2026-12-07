import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Chip, Field } from '../src/components/ui';
import { BODY_TYPES, fetchBodyProfile, HEIGHT_CLASSES, MANNEQUINS, saveBodyProfile } from '../src/lib/body';
import { colors } from '../src/theme';

/** Mankende deneme için hazır manken seçimi. */
export default function BodyScreen() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [mannequin, setMannequin] = useState('female');
  const [bodyType, setBodyType] = useState('average');
  const [height, setHeight] = useState('average');

  useEffect(() => {
    fetchBodyProfile()
      .then((p) => {
        if (!p) return;
        setMannequin(p.mannequin);
        setBodyType(p.body_type);
        setHeight(p.height_class);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      await saveBodyProfile({ mannequin, body_type: bodyType, height_class: height });
      router.back();
    } catch (e: any) {
      Alert.alert('Hata', e?.message || 'Kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <ActivityIndicator style={{ marginTop: 40 }} size="large" color={colors.primary} />;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.text}>
        Kombinlerini görmek istediğin mankeni seç. Kendine en yakın seçenekleri işaretleyebilirsin; istediğin zaman
        değiştirebilirsin.
      </Text>

      <Field label="Manken">
        <View style={styles.chips}>
          {MANNEQUINS.map((m) => (
            <Chip key={m.value} label={m.label} selected={mannequin === m.value} onPress={() => setMannequin(m.value)} />
          ))}
        </View>
      </Field>

      <Field label="Yapı">
        <View style={styles.chips}>
          {BODY_TYPES.map((b) => (
            <Chip key={b.value} label={b.label} selected={bodyType === b.value} onPress={() => setBodyType(b.value)} />
          ))}
        </View>
      </Field>

      <Field label="Boy">
        <View style={styles.chips}>
          {HEIGHT_CLASSES.map((h) => (
            <Chip key={h.value} label={h.label} selected={height === h.value} onPress={() => setHeight(h.value)} />
          ))}
        </View>
      </Field>

      <Button title="Kaydet" onPress={save} loading={saving} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 18, paddingBottom: 40 },
  text: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
