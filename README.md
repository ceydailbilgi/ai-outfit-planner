# AI Outfit Planner

Gardırobunu dijitalleştir; yapay zekâ stilist (Google Gemini) havaya ve gideceğin yere göre kombin önersin.
React Native (Expo) ile yazılmış, Supabase altyapılı bir Android/iOS uygulaması.

## Özellikler

- E-posta + şifre ile hesap, kodla şifre sıfırlama
- Kameradan çekme ya da galeriden seçme; fotoğraf 1024 px'e küçültülüp yüklenir
- Kıyafet bilgileri elle: kategori, tür, renk, mevsim, sıcak tutma derecesi (1-5)
- Gardırop: kategori filtresi, düzenleme ve silme
- **Bugün** ekranı: hava durumu + ortam seçimi (günlük, okul, iş, davet, spor, buluşma) + **yapay zekâ stilist** kombin önerisi ve açıklaması; yapay zekâ yanıt vermezse kural tabanlı öneri devreye girer. “Başka kombin”, “Bunu giydim” ile çeşitlilik
- Profil: gizlilik politikası, çıkış, **uygulama içinden hesap silme** (Google Play şartı)
- Güvenlik: Gemini anahtarı sunucuda (Edge Function), Gemini'ye fotoğraf değil yalnızca yazılı bilgiler gider, fotoğraflar özel bucket'ta ve süreli bağlantılarla gösterilir, kullanıcı başına günlük yapay zekâ sınırı

## Mimari

```
Uygulama (Expo)  ──►  Supabase Auth / Postgres (RLS) / Storage (özel bucket)
      │
      └──►  Edge Function: suggest-outfit    ──►  Google Gemini API   (anahtar burada)
      └──►  Edge Function: delete-account    (hesap + tüm veriyi siler)
      └──►  Open-Meteo (hava durumu, anahtarsız)
```

## Kurulum

### 1. Depo

```bash
git clone https://github.com/ceydailbilgi/ai-outfit-planner.git
cd ai-outfit-planner
npm install
```

### 2. Supabase

1. [supabase.com](https://supabase.com)'da proje oluştur, **Authentication → Email** sağlayıcısını aç.
2. **SQL Editor**'da `supabase/schema.sql` dosyasını çalıştır.
   Eski sürümle kurulmuş bir projeyi güncelliyorsan bunun yerine `supabase/migrations/002_play_release.sql` çalıştır.
3. Edge Function'ları dağıt ve Gemini anahtarını **sunucuya** kaydet ([Supabase CLI](https://supabase.com/docs/guides/cli) gerekir):
   ```bash
   supabase login
   supabase link --project-ref <proje-ref>
   supabase secrets set GEMINI_API_KEY=<anahtar>      # https://aistudio.google.com/apikey
   npm run functions:deploy
   ```
4. Şifre sıfırlama için **Authentication → Emails → Reset Password** şablonuna `{{ .Token }}` ekle.

### 3. Ortam değişkenleri

```bash
cp .env.example .env
```

```
EXPO_PUBLIC_SUPABASE_URL=https://<proje>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon ya da publishable anahtar>
```

`EXPO_PUBLIC_` ile başlayan her şey uygulamanın içine gömülür. Bu yüzden Gemini anahtarı ve Supabase service_role/secret anahtarı **asla** burada olmamalı.

### 4. Çalıştır

```bash
npx expo start -c
```

Kamera ve konum gibi yerel modüller için en sağlıklı test yolu bir geliştirme derlemesidir:
`eas build -p android --profile development`.

## Komutlar

| Komut | Ne yapar |
|---|---|
| `npm start` | Geliştirme sunucusu |
| `npm run typecheck` | TypeScript kontrolü |
| `npm run lint` | ESLint |
| `npm test` | Kombin mantığı birim testleri |
| `npm run build:apk` | Telefonda denemek için APK (EAS) |
| `npm run build:android` | Google Play için `.aab` (EAS) |
| `npm run submit:android` | `.aab`'yi Play Console dahili test kanalına gönderir |
| `npm run functions:deploy` | Supabase Edge Function'larını dağıtır |

## Google Play

Yayın adımları, Veri güvenliği formu yanıtları ve mağaza metinleri için: **[docs/PLAY_STORE.md](docs/PLAY_STORE.md)**.
Gizlilik politikası ve hesap silme sayfaları `docs/` klasöründedir ve GitHub Pages ile yayınlanır.

## Proje yapısı

```
app/
  _layout.tsx            Oturum kontrolü, Stack navigasyonu
  login.tsx              Giriş / kayıt
  forgot-password.tsx    Kodla şifre sıfırlama
  item/[id].tsx          Kıyafet düzenle / sil
  (tabs)/
    index.tsx            Bugün: hava durumu + ortam + yapay zekâ stilist
    closet.tsx           Gardırop
    add.tsx              Kıyafet ekle (kamera / galeri)
    profile.tsx          Profil, gizlilik, hesap silme
src/
  components/            Ortak arayüz bileşenleri, kıyafet formu
  lib/
    supabase.ts          Supabase istemcisi
    ai.ts                suggest-outfit fonksiyonu çağrısı
    images.ts            Fotoğraf seçme, küçültme, yükleme, süreli URL
    closet.ts            Kıyafet CRUD
    outfit.ts            Kural tabanlı yedek kombin önerisi (saf mantık, testli)
    weather.ts, location.ts
supabase/
  schema.sql             Yeni proje şeması
  migrations/            Mevcut projeyi güncelleme betikleri
  functions/             Edge Function'lar (Deno)
docs/                    Gizlilik politikası, hesap silme, Play rehberi
store/                   Play mağaza ikonu ve öne çıkan görsel
```

## Yazar

Ceyda İlbilgi
