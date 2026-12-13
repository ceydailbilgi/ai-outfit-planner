# Supabase e-posta şablonları (Türkçe + İngilizce)

Supabase her şablon için tek bir metin kullanır; bu yüzden şablonlar iki dilli.
**Supabase → Authentication → Emails → Templates** sayfasında ilgili şablonu aç,
**Subject** ve **Body** (Source / HTML) alanlarına aşağıdakileri yapıştır, **Save** de.

## Confirm signup

**Subject:**
```
AI Outfit Planner – E-postanı doğrula / Confirm your email
```

**Body:**
```html
<h2>AI Outfit Planner</h2>
<p>Merhaba! Hesabını etkinleştirmek için aşağıdaki bağlantıya dokun:</p>
<p>Hi! Tap the link below to activate your account:</p>
<p><a href="{{ .ConfirmationURL }}">E-postamı doğrula / Confirm my email</a></p>
<p style="color:#6e6a85;font-size:13px">Bu hesabı sen oluşturmadıysan bu e-postayı yok sayabilirsin.<br>
If you didn’t create this account, you can ignore this email.</p>
```

## Reset password

**Subject:**
```
AI Outfit Planner – Şifre sıfırlama kodu / Password reset code
```

**Body:**
```html
<h2>AI Outfit Planner</h2>
<p>Şifre sıfırlama kodun / Your password reset code:</p>
<p style="font-size:28px;font-weight:bold;letter-spacing:4px">{{ .Token }}</p>
<p>Bu kodu uygulamadaki “Şifremi unuttum” ekranına gir.<br>
Enter this code on the “Forgot password” screen in the app.</p>
<p style="color:#6e6a85;font-size:13px">Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin; şifren değişmez.<br>
If you didn’t request this, you can ignore this email; your password won’t change.</p>
```
