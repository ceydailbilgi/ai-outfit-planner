# Google Play'e Yayınlama Rehberi

Bu rehber, uygulamayı sıfırdan Google Play'de yayınlamak için gereken adımları sırayla anlatır.
Kodla ilgili tüm hazırlıklar depoda yapıldı; aşağıdakiler senin hesaplarında yapman gereken işler.

## 0. Kontrol listesi (özet)

- [ ] Supabase: `supabase/migrations/002_play_release.sql` çalıştırıldı (yeni projede `schema.sql`)
- [ ] Supabase: `suggest-outfit` ve `delete-account` Edge Function'ları dağıtıldı, `GEMINI_API_KEY` secret'ı tanımlandı
- [ ] Supabase: şifre sıfırlama e-posta şablonuna `{{ .Token }}` eklendi, "Confirm email" açık
- [ ] Eski Gemini anahtarı **iptal edildi** (eski sürümler anahtarı uygulamaya gömüyordu)
- [ ] `docs/*.html` içindeki `Iilbilgiceyda@gmail.com` gerçek e-posta ile değiştirildi, GitHub Pages açıldı
- [ ] EAS: ortam değişkenleri tanımlandı, `npm run build:android` ile `.aab` üretildi
- [ ] Play Console: uygulama oluşturuldu, mağaza kaydı / Veri güvenliği / İçerik derecelendirmesi dolduruldu
- [ ] Kapalı test: en az 12 test kullanıcısı, kesintisiz 14 gün (yeni kişisel hesaplar için)
- [ ] Üretime (production) geçiş başvurusu

## 1. Supabase

1. **SQL Editor** → mevcut proje için `supabase/migrations/002_play_release.sql`, yeni proje için `supabase/schema.sql` dosyasını çalıştır.
   Bu adım fotoğraf bucket'ını **özel** yapar; uygulamanın yeni sürümü fotoğrafları süreli bağlantılarla gösterir.
2. **Edge Function'lar** (bilgisayarında [Supabase CLI](https://supabase.com/docs/guides/cli) kurulu olmalı):
   ```bash
   supabase login
   supabase link --project-ref <proje-ref>
   supabase secrets set GEMINI_API_KEY=<yeni-gemini-anahtarı>
   # isteğe bağlı:
   supabase secrets set AI_DAILY_LIMIT=30
   npm run functions:deploy
   ```
3. **Gemini anahtarını yenile:** Eski sürüm anahtarı `EXPO_PUBLIC_GEMINI_API_KEY` ile uygulamanın içine gömüyordu; APK'yı açan herkes görebilirdi. [Google AI Studio](https://aistudio.google.com/apikey)'da eski anahtarı sil, yenisini oluştur ve yalnızca yukarıdaki `supabase secrets set` komutuyla kaydet.
4. **Authentication → Emails → Reset Password** şablonuna kodu ekle, örneğin:
   ```html
   <p>Şifre sıfırlama kodun: <strong>{{ .Token }}</strong></p>
   ```
5. **Authentication → Sign In / Providers → Email:** "Confirm email" açık olsun.
6. Ücretsiz Supabase projeleri bir hafta işlem görmezse duraklatılır. Yayındaki bir uygulama için Pro plan ya da düzenli kullanım gerekir.

## 2. Gizlilik politikası sayfaları (GitHub Pages)

1. `docs/privacy-policy.html` ve `docs/delete-account.html` içindeki `Iilbilgiceyda@gmail.com` yazan yerleri kendi e-posta adresinle değiştir.
2. GitHub → depo → **Settings → Pages** → Source: `Deploy from a branch`, Branch: `main`, klasör: `/docs`.
3. Birkaç dakika sonra sayfalar şu adreslerde açılır:
   - `https://ceydailbilgi.github.io/ai-outfit-planner/privacy-policy.html`
   - `https://ceydailbilgi.github.io/ai-outfit-planner/delete-account.html`

   Uygulamadaki "Gizlilik politikası" düğmesi bu adresi açar (`src/config.ts`).

## 3. Derleme (EAS Build)

```bash
npm install -g eas-cli
eas login
eas init                      # projeyi Expo hesabına bağlar, app.json'a projectId yazar

# Ortam değişkenleri (production ortamı için; preview için de tekrarla)
eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_URL --value https://<proje>.supabase.co --visibility plaintext
eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value <anon-ya-da-publishable-key> --visibility plaintext

npm run build:apk             # telefonda denemek için APK (preview)
npm run build:android         # Play'e yüklenecek .aab (production)
```

- Paket adı: `com.ceydailbilgi.aioutfitplanner` — **Play'e ilk yüklemeden sonra değiştirilemez.** Farklı bir ad istiyorsan şimdi `app.json` içinde değiştir.
- İmzalama anahtarını EAS otomatik oluşturur ve saklar; Play App Signing ile birlikte kullanılır.
- `versionCode` her production derlemesinde otomatik artar (`eas.json` → `autoIncrement`). Görünen sürümü (`version`) `app.json`'dan artır.

## 4. Play Console

1. [Play Console](https://play.google.com/console) geliştirici hesabı (tek seferlik 25 USD, kimlik doğrulaması).
2. **Uygulama oluştur:** Ad `AI Outfit Planner`, varsayılan dil Türkçe, Uygulama, Ücretsiz.
3. **Uygulama içeriği** bölümü:
   - **Gizlilik politikası:** yukarıdaki `privacy-policy.html` adresi
   - **Uygulama erişimi:** “Tüm işlevler özel erişim gerektirir” → inceleme ekibi için bir **test hesabı** (e-posta + şifre) gir. Bu hesaba birkaç kıyafet ekle.
   - **Reklamlar:** Hayır
   - **İçerik derecelendirmesi:** anketi doldur (kullanıcılar arası iletişim yok, şiddet vb. yok → genellikle “Herkes / 3+”)
   - **Hedef kitle:** 13 yaş ve üzeri (uygulama çocuklara yönelik değil)
   - **Veri güvenliği:** aşağıdaki tabloya göre doldur
   - **Hesap silme:** uygulama içinden silme var; web bağlantısı olarak `delete-account.html` adresini gir
4. **Mağaza kaydı:** aşağıdaki metinler + `store/play-icon-512.png` + `store/feature-graphic-1024x500.png` + en az 2 telefon ekran görüntüsü (APK'yı telefonda açıp al).
5. **Test → Kapalı test:** `.aab`'yi yükle (ya da `npm run submit:android` önce dahili test kanalına gönderir), test kullanıcılarının e-postalarını ekle.

### Kapalı test şartı

13 Kasım 2023'ten sonra açılmış **kişisel** geliştirici hesaplarında, üretime geçiş başvurusundan önce en az **12 test kullanıcısının kesintisiz 14 gün** kapalı teste kayıtlı kalması gerekir. Kuruluş (şirket) hesapları bu şarttan muaftır. Kullanıcıların bırakma ihtimaline karşı 15-20 kişiyle başla ve bu sürede gelen geri bildirimlerle güncelleme yayınla.

## 5. Veri güvenliği formu için yanıtlar

| Veri türü | Toplanıyor mu? | Paylaşılıyor mu? | Amaç | Zorunlu mu? |
|---|---|---|---|---|
| Kişisel bilgiler → E-posta adresi | Evet | Hayır | Hesap yönetimi | Zorunlu |
| Fotoğraflar ve videolar → Fotoğraflar | Evet | Hayır* | Uygulama işlevi | Zorunlu (temel özellik) |
| Konum → Yaklaşık konum | Evet (saklanmaz, anlık) | Hayır* | Uygulama işlevi | İsteğe bağlı |
| Uygulama etkinliği → Diğer kullanıcı içerikleri (kıyafet bilgileri) | Evet | Hayır | Uygulama işlevi | Zorunlu |

Gemini'ye kombin önerisi için kıyafetlerin yazılı bilgileri gider. Kullanıcı “Mankende gör” özelliğini kullanırsa o kombinin kıyafet fotoğrafları ve seçtiği hazır manken (manken tipi, yapı, boy aralığı) de gönderilir. Boy ve kilo rakamı toplanmaz.

\* Supabase, Google Gemini ve Open-Meteo, veriyi bizim adımıza işleyen hizmet sağlayıcılar olduğu için Google'ın tanımına göre “paylaşım” sayılmaz.

- Veriler aktarım sırasında şifreleniyor mu? **Evet** (HTTPS)
- Kullanıcılar verilerinin silinmesini isteyebilir mi? **Evet** (uygulama içinden + web sayfası)

## 6. Mağaza metinleri

**Kısa açıklama (en fazla 80 karakter):**
> Gardırobunu dijitalleştir, yapay zekâ stilistten havaya uygun kombin al.

**Tam açıklama:**
> AI Outfit Planner ile gardırobun cebinde!
>
> 👕 Dijital gardırop: Kıyafetlerinin fotoğrafını çek ya da galeriden seç; kategorisini, rengini, mevsimini ve ne kadar sıcak tuttuğunu birkaç dokunuşla işaretle.
>
> ✨ Yapay zekâ stilist: Bulunduğun yerin hava durumuna ve gideceğin yere (günlük, okul, iş, davet, spor, buluşma) göre gardırobundan renkleri uyumlu bir kombin seçer ve neden bu kombini önerdiğini anlatır. Beğenmezsen tek dokunuşla başka bir kombin gör.
>
> 👗 Mankende dene: Sana en yakın mankeni seç; önerilen kombini onun üzerinde gör.
>
> 🔁 Her gün farklı: “Bunu giydim” dediğin parçaları hatırlar ve sonraki günlerde başka parçaları öne çıkarır.
>
> ☔ Yağmur uyarısı: Yağış ihtimali yüksekse şemsiyeni hatırlatır.
>
> 🔒 Gizlilik: Fotoğrafların yalnızca sana açık, özel bir depoda tutulur. Reklam ve izleme yok. Hesabını ve tüm verilerini istediğin an uygulamadan silebilirsin.

**Kategori:** Yaşam Tarzı · **Etiketler:** moda, gardırop, kombin, hava durumu

## English store listing (en-US)

Play Console → **Grow users → Store presence → Main store listing → Manage translations → Add your own translations → English (United States) – en-US**.

**App name:**
> AI Outfit Planner

**Short description (max 80 characters):**
> Digitize your closet and get weather-ready outfits from an AI stylist.

**Full description:**
> Your closet, in your pocket — with AI Outfit Planner!
>
> 👕 Digital closet: Snap a photo of your clothes or pick one from your gallery, then tag the category, color, season and warmth in a few taps.
>
> ✨ AI stylist: Picks a color-coordinated outfit from your own closet for today’s weather and where you’re going (casual, school, work, party, sport, date) — and tells you why. Not feeling it? Get another outfit with one tap.
>
> 👗 Try it on a mannequin: Choose the mannequin closest to you and see the suggested outfit on it.
>
> 🔁 Something new every day: Remembers what you wore and brings other pieces forward in the following days.
>
> ☔ Rain alert: Reminds you to grab an umbrella when rain is likely.
>
> 🌡️ Your units: Celsius or Fahrenheit, based on your phone’s settings.
>
> 🔒 Privacy: Your photos are kept in private storage only you can access. No ads, no tracking. Delete your account and all your data anytime from the app.

**Privacy policy URL (English):** https://ceydailbilgi.github.io/ai-outfit-planner/privacy-policy-en.html
