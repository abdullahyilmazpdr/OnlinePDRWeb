/* ============================================================
   BİLSEM Zeka Akademisi (OnlinePDR) — KVKK & Gizlilik Politikası
   6698 Sayılı KVKK + Google Consent Mode v2 (%100 Reklamsız Çocuk Alanı)
   ============================================================ */
(function (global) {
  'use strict';

  const App = (global.BilsemApp = global.BilsemApp || {});

  App.LEGAL_VERSION = '2026.3';

  App.Legal = {
    applyGoogleConsent(consentObj) {
      if (typeof global.gtag !== 'function') return;
      const allowAnalytics = Boolean(consentObj && consentObj.accepted && consentObj.analyticsConsent !== false);
      try {
        global.gtag('consent', 'update', {
          ad_storage: 'denied',
          ad_user_data: 'denied',
          ad_personalization: 'denied',
          analytics_storage: allowAnalytics ? 'granted' : 'denied',
        });
      } catch (e) {}
    },

    trackEvent(eventName, params = {}) {
      if (typeof global.gtag !== 'function') return;
      try {
        global.gtag('event', eventName, params);
      } catch (e) {}
    },

    getConsentModalHtml() {
      return `
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px">
          <span style="font-size:30px">🛡️</span>
          <div>
            <h3 style="margin:0;font-size:18.5px;font-weight:900">Veli Bilgilendirme ve KVKK Gizlilik Onayı</h3>
            <div style="font-size:12px;color:var(--text-muted);font-weight:700">OnlinePDR (${App.SITE_BRAND}) · %100 Reklamsız &amp; KVKK Uyumlu</div>
          </div>
        </div>

        <div style="background:var(--bg-pill);border:1.5px solid var(--border-card);border-radius:14px;padding:12px 14px;font-size:13px;line-height:1.5;margin-bottom:12px">
          <p style="margin:0 0 7px"><strong>Verileri neden ve nasıl saklıyoruz?</strong></p>
          <ul style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:5px">
            <li><strong>Kesintisiz Eğitim İlerlemesi:</strong> Öğrencinin ${App.DOMAINS.length} BİLSEM alanındaki seviyesi, yıldızları, rozetleri ve günlük çalışma takvimi sayfa yenilendiğinde kaybolmaması için <strong>kendi cihazınızda</strong> (LocalStorage / IndexedDB) saklanır.</li>
            <li><strong>%100 Reklamsız ve Hassas Verisiz:</strong> Çocukların dikkat güvenliği için bu sayfada <strong>hiçbir reklam gösterilmez</strong> ve reklam çerezi kullanılmaz. T.C. Kimlik No, doğum tarihi, okul, telefon, e-posta veya konum <strong>kesinlikle alınmaz</strong>.</li>
            <li><strong>Anonim İstatistik (İsteğe Bağlı):</strong> Yalnızca onayınız halinde eğitimi geliştirmek amacıyla IP anonimleştirmeli ve reklam profillemesi kapalı anonim ziyaret istatistiği (Google Analytics 4) kullanılır.</li>
            <li><strong>Tam Kontrol Velide:</strong> Dilediğiniz an Veli Paneli veya sayfa altından tüm cihaz verilerini silebilir, onayınızı geri çekebilirsiniz.</li>
          </ul>
        </div>

        <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:13px;font-size:13px">
          <label style="display:flex;align-items:flex-start;gap:9px;cursor:pointer;font-weight:700;line-height:1.4">
            <input type="checkbox" id="kvkk-chk-required" style="margin-top:2px;width:18px;height:18px;flex-shrink:0" />
            <span><strong>[Zorunlu]</strong> KVKK Aydınlatma Metni ve Gizlilik Politikası'nı okudum; eğitim ilerlemesinin bu cihazda saklanmasını veli/yetkili olarak onaylıyorum.</span>
          </label>
          <label style="display:flex;align-items:flex-start;gap:9px;cursor:pointer;color:var(--text-muted);font-weight:600;line-height:1.4">
            <input type="checkbox" id="kvkk-chk-analytics" checked style="margin-top:2px;width:18px;height:18px;flex-shrink:0" />
            <span><strong>[İsteğe Bağlı]</strong> OnlinePDR ücretsiz BİLSEM içeriğini geliştirmek için reklamsız, anonim kullanım istatistiklerine (Google Analytics) izin veriyorum.</span>
          </label>
          <label style="display:flex;align-items:flex-start;gap:9px;cursor:pointer;color:var(--text-muted);font-weight:600;line-height:1.4">
            <input type="checkbox" id="kvkk-chk-cloud" style="margin-top:2px;width:18px;height:18px;flex-shrink:0" />
            <span><strong>[İsteğe Bağlı]</strong> İleride çoklu cihaz eşitleme için bulut hesabı oluşturmam halinde eğitim istatistiklerinin bulutta saklanmasına açık rıza veriyorum.</span>
          </label>
        </div>

        <div style="display:flex;flex-direction:column;gap:8px">
          <button class="btn btn-emerald" id="btn-kvkk-accept" disabled>✅ Onayla ve Uygulamaya Başla</button>
          <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between">
            <button class="btn btn-ghost btn-sm" id="btn-kvkk-read-full" style="flex:1">📄 Tam KVKK &amp; Gizlilik Metni</button>
            <button class="btn btn-ghost btn-sm" id="btn-kvkk-guest" style="flex:1">👁️ Kayıt Tutulmadan İncele</button>
          </div>
        </div>
      `;
    },

    getFullPolicyModalHtml(activeSection = 'kvkk', consentInfo = {}) {
      const statusText = consentInfo.guestMode
        ? '👁️ Kayıt Tutulmayan Misafir Modu (Cihaza ve analitiğe hiçbir veri yazılmıyor)'
        : consentInfo.accepted
        ? `✅ Onaylandı (Sürüm ${consentInfo.version || App.LEGAL_VERSION}${consentInfo.acceptedAt ? ' · ' + new Date(consentInfo.acceptedAt).toLocaleDateString('tr-TR') : ''}) · Reklam: Kapalı · Anonim Analitik: ${consentInfo.analyticsConsent !== false ? 'Açık' : 'Kapalı'} · Bulut: ${consentInfo.cloudConsent ? 'Açık' : 'Kapalı'}`
        : '⏳ Henüz onay verilmedi';

      let content = '';
      if (activeSection === 'kvkk') {
        content = `
          <h4>1. Veri Sorumlusu</h4>
          <p>Bu eğitim uygulaması <strong>OnlinePDR</strong> (<a href="https://onlinepdr.com/" target="_blank" rel="noopener" style="color:var(--accent-primary)">onlinepdr.com</a> · Selçuklu, Konya · İletişim: <code>abdullahyilmazpdr@gmail.com</code>) tarafından 1., 2. ve 3. sınıf öğrencilerinin BİLSEM Grup Tarama Sınavı'na hazırlanmasına destek olmak amacıyla <strong>ücretsiz ve reklamsız</strong> olarak sunulmaktadır.</p>

          <h4>2. Hangi Veriler Saklanır? (Veri Minimizasyonu)</h4>
          <ul>
            <li><strong>Saklanan Eğitim Verileri:</strong> Tercih edilen rumuz/takma ad, avatar, sınıf düzeyi (1/2/3), tema seçimi, ${App.DOMAINS.length} BİLSEM alanındaki soru/doğru/süre istatistikleri, açık seviyeler, yıldızlar, rozetler ve günlük çalışma tarihleri.</li>
            <li><strong>Kesinlikle Toplanmayan Veriler:</strong> T.C. Kimlik Numarası, doğum tarihi, ev adresi, telefon numarası, e-posta, okul/şube adı, fotoğraf, ses kaydı, GPS konumu veya <strong>reklam/profilleme verisi toplanmaz</strong>.</li>
          </ul>

          <h4>3. Verileri Neden Saklamak Zorundayız?</h4>
          <ul>
            <li><strong>İlerlemenin Kaybolmaması:</strong> Sayfa yenilendiğinde veya uygulama kapatıldığında öğrencinin seviye, yıldız ve rozetlerinin sıfırlanmaması için cihaz içi depolama (LocalStorage / IndexedDB) teknik olarak zorunludur.</li>
            <li><strong>Akıllı Günlük Antrenman:</strong> Sistem, öğrencinin zorlandığı alanları belirleyip günlük antrenmanda öncelik verebilmek için alan bazlı başarı oranlarını kullanır.</li>
            <li><strong>Veli Takibi:</strong> Velinin son 14 günlük çalışma grafiğini ve ${App.DOMAINS.length} alandaki gelişimi takip edebilmesi için tarih bazlı özetler tutulur.</li>
          </ul>

          <h4>4. Verilerin Saklama Yeri ve Aktarımı</h4>
          <p>Eğitim ilerlemesi varsayılan olarak <strong>yalnızca kullanıcının kendi cihazında</strong> saklanır. Bu sayfada reklam gösterilmez ve reklam çerezi kullanılmaz. Yalnızca velinin isteğe bağlı onayıyla anonim trafik ölçümü (Google Analytics 4 — reklam sinyalleri kapalı) ve açık rızayla <em>Bulut Hesabı</em> oluşturulursa cihazlar arası eşitleme çalışır.</p>

          <h4>5. KVKK Madde 11 Kapsamındaki Haklarınız</h4>
          <p>Dilediğiniz zaman verilerinize erişebilir, JSON olarak dışa aktarabilir, cihazdan tek tıkla silebilir veya <code>abdullahyilmazpdr@gmail.com</code> üzerinden bulut kaydınızın silinmesini talep edebilirsiniz. OnlinePDR genel gizlilik politikası: <a href="https://onlinepdr.com/privacy.html" target="_blank" rel="noopener" style="color:var(--accent-primary)">onlinepdr.com/privacy.html</a></p>
        `;
      } else if (activeSection === 'privacy') {
        content = `
          <h4>🔒 Gizlilik, Çerez ve Depolama Politikası (%100 Reklamsız)</h4>
          <p><strong>OnlinePDR BİLSEM Zeka Akademisi</strong> çocukların güvenli eğitimi için tamamen <strong>reklamsız</strong> tasarlanmıştır ve 6698 sayılı KVKK ile Google Consent Mode v2 standartlarına uyumludur.</p>
          <h4>Kullanılan Depolama ve Ölçüm Teknolojileri</h4>
          <ul>
            <li><strong>Reklam Politikası:</strong> Bu çocuk eğitim sayfasında Google AdSense veya üçüncü taraf reklam ağı <strong>bulunmaz</strong>; <code>ad_storage</code>, <code>ad_user_data</code> ve <code>ad_personalization</code> sinyalleri kalıcı olarak kapalıdır (<code>denied</code>).</li>
            <li><strong>Zorunlu Yerel Depolama (LocalStorage &amp; IndexedDB):</strong> Eğitim ilerlemesi, sınıf/tema seçimi ve KVKK onay bilgisini cihazda kalıcı olarak saklar.</li>
            <li><strong>PWA Service Worker Önbelleği:</strong> Uygulamanın telefon ana ekranından hızlı ve çevrimdışı açılması için yalnızca statik oyun dosyalarını önbelleğe alır; kişisel veri depolamaz.</li>
            <li><strong>Google Analytics 4 (G-XVH8NX75JE) &amp; Google Tag Manager (GTM-PFZ4T344):</strong> Yalnızca isteğe bağlı onay verildiğinde IP anonimleştirme aktif ve tüm reklam/Google sinyalleri kapalı olarak anonim kullanım istatistikleri toplar.</li>
            <li><strong>Türkçe Sesli Okuma (Web Speech API):</strong> Tamamen cihazınızda çevrimdışı çalışır; mikrofon erişimi istemez ve ses kaydı almaz.</li>
          </ul>
          <h4>Çocukların Güvenliği (18 Yaş Altı)</h4>
          <p>Veli Paneli çarpma işlemi içeren kontrol kapısıyla korunmuştur. Öğrenci profilinde gerçek ad-soyad yerine yalnızca ön ad veya rumuz kullanılması önerilir.</p>
        `;
      } else {
        content = `
          <h4>📋 Kullanım Koşulları ve Eğitim Sorumluluk Bildirimi</h4>
          <ul>
            <li>Bu uygulama <strong>OnlinePDR</strong> (<a href="https://onlinepdr.com/" target="_blank" rel="noopener" style="color:var(--accent-primary)">onlinepdr.com</a>) tarafından sunulan bağımsız, ücretsiz ve reklamsız bir BİLSEM Grup Tarama Sınavı hazırlık aracıdır; T.C. Millî Eğitim Bakanlığı (MEB) resmi sınav uygulaması değildir.</li>
            <li>Sorular; 1., 2. ve 3. sınıf düzeyinde BİLSEM grup tarama sınavlarında yoklanan ${App.DOMAINS.length} bilişsel alanı geliştirmek üzere özgün algoritmalarla anlık olarak üretilir.</li>
            <li>Günlük 10–15 dakikalık ekran süresi ile veli rehberliğinde kullanılması önerilir. İletişim: <code>abdullahyilmazpdr@gmail.com</code></li>
          </ul>
        `;
      }

      return `
        <h3 style="margin:0 0 10px">🛡️ KVKK, Gizlilik ve Kullanım Politikası</h3>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">
          <button class="seg-btn ${activeSection === 'kvkk' ? 'active' : ''}" data-ptab="kvkk">KVKK Aydınlatma</button>
          <button class="seg-btn ${activeSection === 'privacy' ? 'active' : ''}" data-ptab="privacy">Gizlilik &amp; Çerezler</button>
          <button class="seg-btn ${activeSection === 'terms' ? 'active' : ''}" data-ptab="terms">Kullanım Koşulları</button>
        </div>
        <div class="policy-scroll-box">${content}</div>
        <div style="margin-top:12px;padding:10px 12px;border-radius:11px;background:var(--bg-pill);font-size:12px;color:var(--text-muted);font-weight:700">
          Onay Durumu: ${statusText}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;margin-top:14px">
          <button class="btn btn-danger btn-sm" id="btn-policy-revoke">🗑️ Onayı Geri Çek ve Verileri Sil</button>
          <button class="btn btn-primary btn-sm" id="btn-policy-close">Kapat</button>
        </div>
      `;
    },
  };
})(window);
