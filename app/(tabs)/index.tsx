import { decode } from 'base64-arraybuffer';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { analyzeImageWithGemini } from '../../src/lib/gemini';
import { supabase } from '../../src/lib/supabase';

export default function HomeScreen() {
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [analyzing, setAnalyzing] = useState<boolean>(false);

  // Form State
  const [category, setCategory] = useState<string>('');
  const [subCategory, setSubCategory] = useState<string>('');
  const [color, setColor] = useState<string>('');
  const [seasons, setSeasons] = useState<string>('');
  const [warmthRating, setWarmthRating] = useState<string>('3');

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
      base64: true,
    });

    if (result.canceled) {
      return;
    }

    const asset = result.assets[0];
    if (!asset) {
      return;
    }

    setImageUri(asset.uri);

    if (asset.base64) {
      setImageBase64(asset.base64);
      handleAnalyzeImage(asset.base64);
    }
  };

  const handleAnalyzeImage = async (base64Image: string) => {
    setAnalyzing(true);
    try {
      const aiResult = await analyzeImageWithGemini(base64Image);
      if (aiResult) {
        setCategory(aiResult.category || '');
        setSubCategory(aiResult.sub_category || '');
        setColor(aiResult.color || '');
        setSeasons(aiResult.seasons ? aiResult.seasons.join(', ') : '');
        setWarmthRating(aiResult.warmth_rating ? String(aiResult.warmth_rating) : '3');
      }
    } catch (error: any) {
      console.log('Gemini Detaylı Hata:', error);
      Alert.alert('AI Hatası', error?.message || 'Görsel analiz edilirken bir hata oluştu.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSave = async () => {
    if (!imageUri || !imageBase64 || !category) {
      Alert.alert('Eksik Bilgi', 'Lütfen bir fotoğraf seçin ve kategoriyi doldurun.');
      return;
    }

    setLoading(true);
    try {
      // 1. Supabase Storage'a Fotoğraf Yükleme (base64 -> ArrayBuffer)
      const fileName = `${Date.now()}.jpg`;

      const { error: storageError } = await supabase.storage
        .from('closet-images')
        .upload(fileName, decode(imageBase64), { contentType: 'image/jpeg' });

      if (storageError) throw storageError;

      const { data: publicUrlData } = supabase.storage
        .from('closet-images')
        .getPublicUrl(fileName);

      // 2. Veritabanına Kaydetme (user_id otomatik olarak auth.uid() ile dolar)
      const { error: dbError } = await supabase.from('closet_items').insert([
        {
          image_url: publicUrlData.publicUrl,
          category,
          sub_category: subCategory,
          color,
          seasons: seasons
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          warmth_rating: parseInt(warmthRating, 10) || 3,
        },
      ]);

      if (dbError) throw dbError;

      Alert.alert('Başarılı', 'Kıyafet gardırobunuza eklendi!');
      // Formu Sıfırla
      setImageUri(null);
      setImageBase64(null);
      setCategory('');
      setSubCategory('');
      setColor('');
      setSeasons('');
      setWarmthRating('3');
    } catch (error: any) {
      Alert.alert('Hata', error.message || 'Kayıt sırasında bir hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Gardıroba Kıyafet Ekle</Text>

      <TouchableOpacity style={styles.imagePicker} onPress={pickImage}>
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={styles.image} />
        ) : (
          <Text style={styles.imagePickerText}>📷 Fotoğraf Seç / Çek</Text>
        )}
      </TouchableOpacity>

      {analyzing && (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="small" color="#6200ee" />
          <Text style={styles.loadingText}>✨ Gemini AI kıyafeti analiz ediyor...</Text>
        </View>
      )}

      <View style={styles.form}>
        <Text style={styles.label}>Kategori</Text>
        <TextInput
          style={styles.input}
          placeholder="Örn: top, bottom, shoes, outerwear"
          value={category}
          onChangeText={setCategory}
        />

        <Text style={styles.label}>Alt Kategori</Text>
        <TextInput
          style={styles.input}
          placeholder="Örn: t-shirt, jeans, jacket"
          value={subCategory}
          onChangeText={setSubCategory}
        />

        <Text style={styles.label}>Renk</Text>
        <TextInput
          style={styles.input}
          placeholder="Örn: black, blue, white"
          value={color}
          onChangeText={setColor}
        />

        <Text style={styles.label}>Mevsimler (Virgülle ayırın)</Text>
        <TextInput
          style={styles.input}
          placeholder="Örn: summer, spring, autumn"
          value={seasons}
          onChangeText={setSeasons}
        />

        <Text style={styles.label}>Sıcaklık Tutma Derecesi (1-5)</Text>
        <TextInput
          style={styles.input}
          placeholder="1 (Çok İnce) - 5 (Çok Kalın)"
          keyboardType="numeric"
          value={warmthRating}
          onChangeText={setWarmthRating}
        />

        <TouchableOpacity
          style={[styles.saveButton, loading && styles.disabledButton]}
          onPress={handleSave}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.saveButtonText}>Gardıroba Kaydet</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.signOutButton}
          onPress={() => supabase.auth.signOut()}
        >
          <Text style={styles.signOutText}>Çıkış Yap</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  content: {
    padding: 20,
    paddingTop: 60,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1a1a1a',
    marginBottom: 20,
    textAlign: 'center',
  },
  imagePicker: {
    width: '100%',
    height: 220,
    backgroundColor: '#e9ecef',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    borderWidth: 2,
    borderColor: '#dee2e6',
    borderStyle: 'dashed',
    overflow: 'hidden',
  },
  imagePickerText: {
    fontSize: 16,
    color: '#6c757d',
    fontWeight: '600',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 15,
    backgroundColor: '#f3e8ff',
    padding: 10,
    borderRadius: 8,
  },
  loadingText: {
    marginLeft: 8,
    color: '#6200ee',
    fontWeight: '600',
  },
  form: {
    gap: 12,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#495057',
    marginBottom: -4,
  },
  input: {
    backgroundColor: '#fff',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#ced4da',
    fontSize: 15,
  },
  saveButton: {
    backgroundColor: '#6200ee',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  disabledButton: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  signOutButton: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#adb5bd',
  },
  signOutText: {
    color: '#495057',
    fontSize: 15,
    fontWeight: '600',
  },
});