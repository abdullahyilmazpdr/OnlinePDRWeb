# 📢 OnlinePDR Kamu Atama & İŞKUR Otomasyonu — Uçtan Uca Kurulum Rehberi

Bu sistem sayesinde **bilgisayarınız kapalıyken bile her sabah tam otomatik olarak**:
1. **Google Gemini Günlük Görevi (`08:15`)** İŞKUR, SBB Kamu İlan, Kariyer Kapısı, ÖSYM, Resmî Gazete ve kamu alım sitelerini tarar; her ilana **hitap ettiği kişi sayısına göre 1–10 arası Önem Derecesi** verir ve `onlinepdr42@gmail.com` adresinize raporlar.
2. **Google Apps Script (`08:45`)** gelen e-postayı otomatik yakalar, önem sırasına dizer ve GitHub deponuzdaki `data/kamu-atama.json` dosyasını günceller → **`https://onlinepdr.com/kamu-atama/`** anında yenilenir.
3. **GitHub Actions Bulut Sunucusu** `data/kamu-atama.json` güncellendiği anda otomatik devreye girer:
   - Önem puanı **7/10 ve üzeri (`KRİTİK` / `YÜKSEK`)** olan en önemli alımlar için doğal Türkçe haber spikeri seslendirmeli (`tr-TR-AhmetNeural`) **1080×1920 (9:16 Reels / Shorts) `.mp4` videoları** üretir ve `onlinepdr.com/kamu-atama/` vitrinine ekler.
   - Üretilen **MP4 videoları** ve **günlük toplu kamu alım raporunu** doğrudan Facebook **"Kamu Atama"** sayfanızda paylaşır!

---

## 1. Adım: Gemini Günlük Görevini Oluşturun (2 Dakika)

1. `onlinepdr42@gmail.com` hesabınızla [gemini.google.com](https://gemini.google.com) adresini açın ve **Zamanlanmış Görevler / Scheduled Actions** bölümüne girin.
2. **Yeni Görev** oluşturun:
   - **Sıklık:** `Her gün (Daily)` — Saat: **`08:15`**
   - **Prompt:** [`GEMINI_GUNLUK_GOREV_PROMPTU.md`](./GEMINI_GUNLUK_GOREV_PROMPTU.md) dosyasındaki kod bloğunun tamamını kopyalayıp yapıştırın ve kaydedin.
   - *(E-posta bildirimlerinin açık olduğundan emin olun ki rapor Gmail kutunuza düşsün.)*

---

## 2. Adım: Google E-Tablo & Apps Script Kurulumu (3 Dakika)

1. `onlinepdr42@gmail.com` hesabınızla [sheets.google.com](https://sheets.google.com) üzerinden yeni boş bir E-Tablo açın ve adını **`OnlinePDR Kamu Atama Veritabanı`** yapın.
2. Üst menüden **Uzantılar → Apps Script**'i açın.
3. Varsayılan kodu silip [`Code.gs`](./Code.gs) dosyasının tamamını yapıştırın ve **Kaydet (Ctrl+S)** deyin.
4. Sol menüden **Proje Ayarları (⚙️) → Komut Dosyası Özellikleri (Script Properties) → Özellik Ekle** kısmına:
   - `GITHUB_TOKEN` → Mevcut *Eğitim Gündemi* kurulumunuzda kullandığınız `OnlinePDRWeb` yazma yetkili `github_pat_...` token'ınızı yapıştırın.
5. Üst fonksiyon listesinden **`ilkKurulumVeTetikleyiciKur`** seçip **Çalıştır** deyin ve Google izinlerini onaylayın (günlük `08:45` ve yedek `11:30` tetikleyicileri otomatik kurulur).
6. *(İsteğe Bağlı Canlı API)* **Dağıt → Yeni dağıtım → Web uygulaması** (`Yürütme kimliği: Ben`, `Erişimi olanlar: Herkes`) olarak dağıtıp aldığınız `https://script.google.com/macros/s/.../exec` linkini `OnlinePDRWeb/assets/js/kamu-atama.js` dosyasının 10. satırındaki `KAMU_ATAMA_API_URL` içine yapıştırabilirsiniz. *(Yapıştırmasanız bile GitHub `data/kamu-atama.json` üzerinden otomatik çalışır!)*

---

## 3. Adım: Facebook "Kamu Atama" Sayfası Otomatik Paylaşım Bağlantısı (5 Dakika)

GitHub Actions'ın ürettiği haberleri ve MP4 videoları **Kamu Atama** Facebook sayfanıza otomatik yükleyebilmesi için Meta'dan ücretsiz **Süresiz Sayfa Erişim Anahtarı (Never-Expiring Page Access Token)** alıp GitHub Secrets'a ekleyin:

### A) Süresiz Facebook Sayfa Token'ı ve Sayfa ID'si Alma
1. [developers.facebook.com/apps](https://developers.facebook.com/apps/) adresine girin → **Create App (Uygulama Oluştur)** → Kullanım amacı: **Other (Diğer)** → Tür: **Business (İşletme)** seçip örneğin `OnlinePDR Kamu Atama Bot` adıyla oluşturun.
2. Üst menüden **Tools (Araçlar) → Graph API Explorer** ([developers.facebook.com/tools/explorer](https://developers.facebook.com/tools/explorer/)) sayfasını açın:
   - Sağ tarafta **Meta App** kısmından oluşturduğunuz uygulamayı seçin.
   - **User or Page** kısmında `User Token` seçili iken **Permissions (İzinler)** kutusundan şu 3 izni ekleyin:
     - `pages_show_list`
     - `pages_read_engagement`
     - `pages_manage_posts`
   - **Generate Access Token** butonuna tıklayıp açılan pencerede **"Kamu Atama"** Facebook sayfanızı seçerek onaylayın.
3. Süresiz hale getirmek için:
   - Oluşan token'ın yanındaki **`(i)`** ikonuna tıklayıp **Open in Access Token Tool** deyin, alttaki mavi **Extend Access Token** butonuna basarak 60 günlük uzun ömürlü kullanıcı token'ını kopyalayın.
   - Tekrar **Graph API Explorer**'a dönüp bu uzun ömürlü token'ı Access Token kutusuna yapıştırın, adres çubuğuna `me/accounts?fields=id,name,access_token` yazıp **Submit** deyin.
   - Gelen JSON çıktısında `"name": "Kamu Atama"` olan bloğun içindeki:
     - `"id"` değeri → sizin **`FB_PAGE_ID`** numaranızdır.
     - `"access_token"` değeri → **Süresiz (Never-Expiring) `FB_PAGE_ACCESS_TOKEN`** anahtarınızdır!

### B) GitHub Secrets'a Ekleme
1. GitHub'da **`abdullahyilmazpdr/OnlinePDRWeb`** deponuzu açın.
2. **Settings → Secrets and variables → Actions → New repository secret** yolunu izleyin ve şu 2 gizli anahtarı ekleyin:
   - Name: `FB_PAGE_ID` → Value: *(Kamu Atama sayfanızın ID numarası)*
   - Name: `FB_PAGE_ACCESS_TOKEN` → Value: *(Aldığınız süresiz sayfa `access_token` değeri)*
3. Ayrıca GitHub deponuzda **Settings → Actions → General → Workflow permissions** altından **"Read and write permissions"** seçeneğinin işaretli olduğundan emin olun (üretilen `.mp4` videoları siteye geri kaydedebilmesi için).

### C) Sitedeki Facebook & Instagram Takip Butonu Linklerini Güncelleme
- `OnlinePDRWeb/assets/js/kamu-atama.js` dosyasındaki `KAMU_ATAMA_FB_URL` ve `KAMU_ATAMA_IG_URL` satırlarından Facebook ve Instagram adreslerinizi yönetebilirsiniz.

### D) Instagram Hesabını Eş Zamanlı Otomatik Paylaşıma Bağlama (3 Dakika)
Sistem **ekstra hiçbir harici servis gerektirmeden**, Facebook "Kamu Atama" sayfanızla eş zamanlı olarak:
- Önemli alımların **9:16 MP4 videolarını doğrudan Instagram Reels** olarak (hem Reels sekmesine hem profil ızgarasına),
- Günlük toplu bülteni ise otomatik tasarlanan **1080×1350 (4:5) İnfografik Özet Kartı (`.jpg`)** olarak Instagram akışında paylaşır!

Bunu aktif etmek için yalnızca şu 3 adımı yapmanız yeterlidir:
1. **Profesyonel Hesaba Geçin:** Yeni açtığınız Instagram hesabında (`@kamu_atama` vb.) **Ayarlar → Hesap türü ve araçları → Profesyonel hesaba geç** diyerek ücretsiz **İçerik Üretici (Creator)** veya **İşletme (Business)** hesabına dönüştürün.
2. **Facebook "Kamu Atama" Sayfanıza Bağlayın:** Facebook'ta **Kamu Atama** sayfanızı açıp **Ayarlar → Bağlı Hesaplar (Linked Accounts) → Instagram → Hesabı Bağla** adımıyla Instagram hesabınızı sayfaya bağlayın.
3. **Token'a 2 Instagram İzni Ekleyin:**
   - [developers.facebook.com/apps](https://developers.facebook.com/apps/) panelinde uygulamanıza sol menüden **Instagram Graph API** ürününü ekleyin (henüz ekli değilse **Add Product → Instagram**).
   - **Graph API Explorer** ekranında mevcut 3 iznin (`pages_show_list`, `pages_read_engagement`, `pages_manage_posts`) yanına şu izinleri de ekleyin:
     - `instagram_basic`
     - `instagram_content_publish`
     - *(Sayfanız bir Meta Business portföyündeyse)* `business_management`
   - **Generate Access Token** ekranında hem **Kamu Atama Facebook sayfanızı** hem **yeni Instagram hesabınızı** seçip onaylayın; yukarıdaki **3-A** adımındaki gibi uzun ömürlü hale getirip `me/accounts?fields=id,name,access_token,instagram_business_account` çıktısındaki yeni süresiz sayfa `access_token` değerini GitHub **Secrets → `FB_PAGE_ACCESS_TOKEN`** içine güncelleyin!
   - *(Ek bir `IG_USER_ID` girmenize bile gerek yoktur; bot Facebook sayfanıza bağlı Instagram hesabını otomatik algılar!)*

---

## 4. Tek Tıkla Canlı Test

Değişiklikleri `git push origin main` ile gönderdikten sonra:
- GitHub deponuzda **Actions** sekmesine girip **"Kamu Atama Otomatik MP4 Video ve Facebook Paylasimi"** iş akışını seçerek sağdaki **Run workflow** butonuna tıklayabilirsiniz.
- Sadece MP4 üretimini test etmek isterseniz `Sadece MP4 uret (Facebook paylasimini atla)` kutucuğunu işaretleyip çalıştırın; 30–40 saniye içinde `onlinepdr.com/kamu-atama/` sayfasında Türkçe sesli 9:16 videoların yayına girdiğini göreceksiniz!
