import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  ScrollView,
  Alert,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { analyzeImageWithGemini } from '../lib/gemini';
import { uploadClosetImage } from '../lib/storage';
import { supabase } from '../lib/supabase';

interface GeminiAnalysisResult {
  category: string;
  color: string;
  style_vibe: string[];
  season: string[];
  warmth_rating: number;
}

export default function AddClosetItemScreen() {
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [analysis, setAnalysis] = useState<GeminiAnalysisResult | null>(null);

  // 1. Galeriden veya Kameradan Fotoğraf Seçme
  const pickImage = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissionResult.granted) {
      Alert.alert('İzin Gerekli', 'Galerinize erişim izni vermelisiniz.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
      base64: true,
    });

    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setImageUri(asset.uri);
      setImageBase64(asset.base64 || null);
      setAnalysis(null); // Yeni fotoğraf seçildiğinde eski analizi temizle
    }
  };

  // 2. Gemini Vision ile Fotoğrafı Analiz Etme
  const analyzeWithAI = async () => {
    if (!imageBase64) return;

    setLoading(true);
    const prompt = `
    Bu görseldeki kıyafeti analiz et ve YALNIZCA geçerli bir JSON objesi döndür. Başka hiçbir metin veya markdown etiketi (```json vb.) EKLEME.
    JSON Formatı:
    {
      "category": "Ust" | "Alt" | "Ayakkabi" | "DisGiyim" | "Aksesuar",
      "color": "renk adı",
      "style_vibe": ["Casual", "Formal", "Sporty", "Streetwear", "Minimalist"],
      "season": ["Yaz", "Sonbahar", "Kis", "Ilkbahar"],
      "warmth_rating": 1-5 arası sayı (1: çok ince, 5: çok kalın)
    }
    `;

    try {
      const rawResponse = await analyzeImageWithGemini(imageBase64, prompt);
      if (rawResponse) {
        // Markdown kod bloklarını temizle
        const cleanJsonText = rawResponse.replace(/```json/g, '').replace(/```/g, '').trim();
        const parsedResult: GeminiAnalysisResult = JSON.parse(cleanJsonText);
        setAnalysis(parsedResult);
      }
    } catch (error) {
      Alert.alert('AI Hatası', 'Kıyafet analiz edilirken bir hata oluştu.');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  // 3. Veritabanına (Supabase) Kaydetme
  const saveToCloset = async () => {
    if (!imageUri || !imageBase64 || !analysis) return;

    setLoading(true);
    try {
      // Geçici/Demo Kullanıcı ID'si (Auth tamamlanana kadar sabit test ID'si)
      const mockUserId = '00000000-0000-0000-0000-000000000000';

      // Storage'a yükle ve URL al
      const imageUrl = await uploadClosetImage(imageBase64, mockUserId);

      // Veritabanına ekle
      const { error } = await supabase.from('closet_items').insert({
        user_id: mockUserId,
        image_url: imageUrl,
        category: analysis.category,
        color: analysis.color,
        style_vibe: analysis.style_vibe,
        season: analysis.season,
        warmth_rating: analysis.warmth_rating,
      });

      if (error) throw error;

      Alert.alert('Başarılı! 🎉', 'Kıyafet gardırobuna başarıyla eklendi.');
      // Ekranı sıfırla
      setImageUri(null);
      setImageBase64(null);
      setAnalysis(null);
    } catch (error) {
      Alert.alert('Kayıt Hatası', 'Kıyafet kaydedilemedi.');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Gardıroba Kıyafet Ekle</Text>

      {/* Görsel Önizleme ve Seçim Butonu */}
      <TouchableOpacity style={styles.imagePicker} onPress={pickImage}>
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={styles.previewImage} />
        ) : (
          <Text style={styles.imagePickerText}>📸 Fotoğraf Seç / Çek</Text>
        )}
      </TouchableOpacity>

      {/* AI Analiz Et Butonu */}
      {imageUri && !analysis && (
        <TouchableOpacity
          style={styles.aiButton}
          onPress={analyzeWithAI}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>✨ Yapay Zeka ile Etiketle</Text>
          )}
        </TouchableOpacity>
      )}

      {/* Yapay Zeka Analiz Sonuçları */}
      {analysis && (
        <View style={styles.resultContainer}>
          <Text style={styles.resultTitle}>🤖 AI Analiz Sonuçları</Text>
          <Text style={styles.resultText}>📂 Kategori: {analysis.category}</Text>
          <Text style={styles.resultText}>🎨 Renk: {analysis.color}</Text>
          <Text style={styles.resultText}>✨ Tarz: {analysis.style_vibe.join(', ')}</Text>
          <Text style={styles.resultText}>☀️ Mevsim: {analysis.season.join(', ')}</Text>
          <Text style={styles.resultText}>🔥 Sicaklik Derecesi: {analysis.warmth_rating}/5</Text>

          {/* Kaydet Butonu */}
          <TouchableOpacity
            style={styles.saveButton}
            onPress={saveToCloset}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>💾 Gardıroba Kaydet</Text>
            )}
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, alignItems: 'center' },
  title: { fontSize: 22, fontWeight: 'bold', marginVertical: 15, color: '#1f2937' },
  imagePicker: {
    width: 250,
    height: 250,
    borderRadius: 16,
    backgroundColor: '#e5e7eb',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    borderWidth: 2,
    borderColor: '#d1d5db',
    borderStyle: 'dashed',
  },
  previewImage: { width: '100%', height: '100%', borderRadius: 16 },
  imagePickerText: { fontSize: 16, color: '#4b5563', fontWeight: '600' },
  aiButton: {
    backgroundColor: '#6366f1',
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 12,
    marginTop: 10,
  },
  saveButton: {
    backgroundColor: '#10b981',
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 12,
    marginTop: 15,
    width: '100%',
    alignItems: 'center',
  },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  resultContainer: {
    backgroundColor: '#f3f4f6',
    padding: 18,
    borderRadius: 16,
    width: '100%',
    marginTop: 15,
  },
  resultTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 10, color: '#374151' },
  resultText: { fontSize: 15, color: '#4b5563', marginVertical: 4 },
});
