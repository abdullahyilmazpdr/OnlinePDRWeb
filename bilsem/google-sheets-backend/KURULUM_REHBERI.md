# ☁️ Ücretsiz Google E-Tablolar Bulut Veritabanı Kurulum Rehberi (`onlinepdr.com`)

Bu 3 dakikalık ücretsiz kurulum sayesinde **onlinepdr.com** üzerinden giren tüm öğrenciler (1., 2. ve 3. sınıf) kendi **Kullanıcı Adı + 4 Haneli Şifre (PIN)** ile hesap oluşturabilir; telefon, tablet ve bilgisayar arasında ilerlemeleri **hiç kaybolmadan** senkronize olur ve siz tüm öğrencilerin günlük performansını doğrudan kendi Google E-Tablonuzda görebilirsiniz!

## 1. Adım: Yeni Google E-Tablo Oluşturun
1. [sheets.google.com](https://sheets.google.com) adresine gidin ve yeni boş bir tablo açın.
2. Tabloya **"onlinepdr BİLSEM Veritabanı"** adını verin.

## 2. Adım: Apps Script Kodunu Yapıştırın
1. Üst menüden **Uzantılar → Apps Script** seçeneğine tıklayın.
2. Açılan editördeki varsayılan `myFunction` kodunu tamamen silin.
3. Bu klasördeki `Code.gs` dosyasının tüm içeriğini kopyalayıp yapıştırın ve **Kaydet (Ctrl+S)** yapın.

## 3. Adım: Web Uygulaması Olarak Yayınlayın
1. Sağ üstteki **Dağıt (Deploy) → Yeni dağıtım (New deployment)** butonuna tıklayın.
2. Tür seçin (çark ikonu) → **Web uygulaması (Web app)** seçin.
3. Ayarları şu şekilde yapın:
   - **Açıklama:** `onlinepdr BİLSEM API v1`
   - **Yürütme kimliği (Execute as):** `Ben (Me)`
   - **Erişimi olanlar (Who has access):** `Herkes (Anyone)`
4. **Dağıt (Deploy)** butonuna basın (ilk seferde Google izin onayı ister → Gelişmiş → Projeye git → İzin ver).
5. Size verilen `https://script.google.com/macros/s/...../exec` adresini kopyalayın!

## 4. Adım: Web Sitenize Bağlayın
1. Projedeki `js/config.js` dosyasını açın.
2. Şu satıra kopyaladığınız adresi yapıştırın:
   ```js
   App.DEFAULT_CLOUD_URL = 'https://script.google.com/macros/s/...../exec';
   ```
3. Tüm proje klasörünü **onlinepdr.com** sunucunuza (örneğin `onlinepdr.com/bilsem/` altına) yükleyin!

> **Not:** Bulut URL'si eklenmese bile oyun cihaz içinde **LocalStorage + IndexedDB çift katmanlı kalıcı hafıza** ile sorunsuz çalışır ve yenilemelerde veri kaybetmez. Bulut URL'si eklendiğinde ise ekstra olarak cihazlar arası tam senkronizasyon ve öğretmen/veli E-Tablo takibi devreye girer!
