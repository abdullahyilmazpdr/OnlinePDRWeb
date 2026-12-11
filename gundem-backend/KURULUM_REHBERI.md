# 📰 OnlinePDR Günlük Eğitim Gündemi — Brevo + Google Apps Script Kurulum Rehberi

Bu kurulum sayesinde `onlinepdr42@gmail.com` adresinize gelen günlük **"OnlinePDR Eğitim Gündemi"** yapay zeka bülteni (hafta içi `07:30`, hafta sonu `10:30` sonrası):
1. Otomatik olarak okunur ve dahili **`OnlinePDR.com İçin Öne Çıkanlar`** editör bölümü **otomatik ayıklanır** (dışarıya asla çıkmaz),
2. `google.com/url?q=...` yönlendirme linkleri temiz gerçek kaynak bağlantılarına dönüştürülür,
3. `onlinepdr.com` anasayfasındaki **WhatsApp/Instagram tarzı Durum Halkaları** ile `onlinepdr.com/gundem.html` arşivini otomatik günceller,
4. **Brevo (`bulten@onlinepdr.com`)** üzerinden KVKK + Çift Onaylı (Double Opt-In) abonelere spama düşmeden günlük bülten olarak gönderilir.

---

## 1. Adım: Brevo Hesabı, Gönderici Doğrulama (Cloudflare DNS) ve Liste Oluşturma

1. [brevo.com](https://www.brevo.com) adresinde ücretsiz hesap açın (ücretsiz plan: **günlük 300 e-posta**, sınırsız abone).
2. **Senders, Domains & Dedicated IPs → Domains → Add a domain** yolundan **`onlinepdr.com`** alan adınızı ekleyin.
   - Brevo size 2 veya 3 adet `TXT` / `CNAME` kaydı (DKIM, Brevo code, DMARC) verecektir.
   - **Cloudflare → DNS → Records** ekranında bu kayıtları ekleyin (**Proxy: DNS only / Gri bulut** olsun!).
   - *Not:* Cloudflare Email Routing aktif olduğundan SPF kaydınız zaten mevcuttur; Brevo SPF eklemenizi isterse mevcut `v=spf1 ... ~all` kaydının içine `include:spf.brevo.com` ifadesini ekleyin (ikinci bir ayrı SPF TXT kaydı açmayın!).
   - Brevo'da **Authenticate** diyerek doğrulamayı tamamlayın.
3. **Senders** sekmesinden yeni gönderici ekleyin:
   - **From Name:** `OnlinePDR Eğitim Gündemi`
   - **From Email:** `bulten@onlinepdr.com` *(Cloudflare Email Routing ile `onlinepdr42@gmail.com`'a yönlendiği için doğrulama maili doğrudan gelen kutunuza düşer!)*
4. **CRM → Contacts → Lists → Create a list** diyerek **`OnlinePDR Eğitim Gündemi`** adında bir liste oluşturun ve **List ID** numarasını not alın (ör. `2`).
5. Sağ üst profil menüsünden **SMTP & API → API Keys → Generate a new API key** diyerek API anahtarınızı kopyalayın (`xkeysib-...`).
6. **Önemli (Dinamik IP İzni):** Google Apps Script her çalışmada farklı bir Google Cloud IP'si kullandığı için [app.brevo.com/security/authorised_ips](https://app.brevo.com/security/authorised_ips) ekranında **"Deactivate blocking"** (*IP engellemeyi devre dışı bırak*) seçeneğini onaylayın.

---

## 2. Adım: Google E-Tablo & Apps Script Kurulumu (`onlinepdr42@gmail.com` Hesabında)

> **Önemli:** Bu adımları günlük yapay zeka bülteninin geldiği **`onlinepdr42@gmail.com`** Google hesabınızla yapın.

1. [sheets.google.com](https://sheets.google.com) üzerinden yeni boş bir Google E-Tablo oluşturun ve adını **`OnlinePDR Eğitim Gündemi Veritabanı`** yapın.
2. Üst menüden **Uzantılar → Apps Script**'i açın.
3. Varsayılan kodu silip bu klasördeki [`Code.gs`](./Code.gs) dosyasının tamamını yapıştırın ve **Kaydet (Ctrl+S)** yapın.
4. Sol menüden **Proje Ayarları (⚙️) → Komut Dosyası Özellikleri (Script Properties) → Özellik Ekle** kısmına şu 2 zorunlu değeri ekleyin:
   - `BREVO_API_KEY` → Brevo API anahtarınız (`xkeysib-...`)
   - `BREVO_LIST_ID` → Brevo Liste ID numaranız (ör. `2`)
   - *(Opsiyonel — test tamamlandıktan sonra)* `AUTO_SEND_BREVO` → `true`
5. Editörde üst açılır listeden **`ilkKurulumVeTetikleyiciKur`** fonksiyonunu seçip **Çalıştır** deyin (ilk seferde Google izin ekranı gelir: *Gelişmiş → Projeye git → İzin ver*).
   - Bu işlem 4 E-Tablo sekmesini (`Yayinlar`, `Haberler`, `Aboneler`, `Log`), `OnlinePDR-Islendi` Gmail etiketini ve günde yalnızca bülten saatinden hemen sonra çalışan **günlük tetikleyicileri** (hafta içi `08:00`, hafta sonu `11:00` — varsa eski 10 dk tetikleyiciyi otomatik silerek) tek seferde kurar ve eski `[TEST]` satırlarını temizler!

---

## 3. Adım: Canlıya Almadan Önce Güvenli Test

1. Üst listeden **`testSonMailiAyristirVeKaydet`** fonksiyonunu çalıştırın.
   - E-Tablonuzdaki `Yayinlar` ve `Haberler` sekmelerine son bültenin (10 haber, dahili editör notu olmadan) düştüğünü göreceksiniz.
2. Üst listeden **`testSadeceBanaBrevoGonder`** fonksiyonunu çalıştırın.
   - Yalnızca `onlinepdr42@gmail.com` adresinize Brevo üzerinden tasarım ve kaynak linklerini kontrol edebileceğiniz `[TEST]` maili gelecektir.
3. Mail kusursuz göründüğünde **Proje Ayarları → Komut Dosyası Özellikleri** içine:
   - `AUTO_SEND_BREVO` = `true` olarak ekleyin. Artık hafta içi `07:30` ve hafta sonu `10:30` sonrası bülten geldiğinde en geç 10 dakika içinde hem site güncellenir hem tüm onaylı Brevo abonelerine mail gider!

---

## 4. Adım: Web Uygulaması Olarak Yayınlayın ve Siteye Bağlayın

1. Apps Script sağ üstten **Dağıt (Deploy) → Yeni dağıtım (New deployment)** → Tür: **Web uygulaması (Web app)** seçin:
   - **Yürütme kimliği (Execute as):** `Ben (onlinepdr42@gmail.com)`
   - **Erişimi olanlar (Who has access):** `Herkes (Anyone)`
2. Oluşan `https://script.google.com/macros/s/...../exec` URL'sini kopyalayın.
3. `OnlinePDRWeb/assets/js/gundem-stories.js` dosyasının en üstündeki şu tek satıra yapıştırın:
   ```js
   var GUNDEM_API_URL = 'https://script.google.com/macros/s/...../exec';
   ```
4. `git push origin main` ile yayınlayın!

## 5. Adım: Sıfır Manuel Push — GitHub Pages Otomatik `data/gundem.json` Güncellemesi

Web sitesi zaten canlı Google Apps Script URL'nizden her gün otomatik beslenir (hiçbir gün manuel `git push` yapmanız gerekmez!). Buna ek olarak Apps Script'in her sabah **`data/gundem.json` dosyasını da otomatik GitHub'a commit/push etmesini** isterseniz (site `<50ms` statik hızda açılır ve günlük arşiv GitHub'da yedeklenir):

1. GitHub'da [Settings → Developer settings → Fine-grained personal access tokens → Generate new token](https://github.com/settings/personal-access-tokens/new) sayfasını açın.
2. **Repository access:** `Only select repositories` → **`OnlinePDRWeb`** seçin.
3. **Permissions → Repository permissions → Contents:** **`Read and write`** seçip **Generate token** diyerek token'ı kopyalayın.
4. Apps Script **Proje Ayarları (⚙️) → Komut Dosyası Özellikleri (Script Properties)** içine şu tek anahtarı ekleyin:
   - `GITHUB_TOKEN` → kopyaladığınız `github_pat_...` token'ı
5. Editörde **`testGithubPush`** fonksiyonunu 1 kez çalıştırın — `data/gundem.json` dosyasının otomatik commit edilip GitHub'a pushlandığını göreceksiniz. Bundan sonra her sabah gelen mail otomatik okunur, Brevo'dan abonelere gider ve GitHub'a kendiliğinden pushlanır!

