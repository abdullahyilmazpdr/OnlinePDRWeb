/* ============================================================
   BİLSEM Zeka Akademisi — 24 Domains, Grades 1-3 Calibration & 3 Themes
   onlinepdr.com Production Ready
   ============================================================ */
(function (global) {
  'use strict';

  const App = (global.BilsemApp = global.BilsemApp || {});

  App.SITE_BRAND = 'onlinepdr.com';

  // Google Apps Script Web App URL (opsiyonel ücretsiz bulut veritabanı)
  App.DEFAULT_CLOUD_URL = 'https://script.google.com/macros/s/AKfycbwWAuOv7AyU27m6EHne5Glwsf6W61dxaRTkj2k94RGg1WRboFkyjRGmPC3WZEcBuWZr/exec';

  // 3 Selectable Visual Themes
  App.THEMES = {
    space: {
      id: 'space',
      name: 'Uzay Akademisi',
      shortName: 'Uzay',
      icon: '🚀',
      brandTitle: 'BİLSEM Uzay Akademisi',
      mapTitle: '🌌 26 BİLSEM Gezegeni — Seviye Seviye Çalış',
      metaThemeColor: '#0b1026',
      desc: 'Yıldızlar, gezegenler ve uzay keşfi teması',
      previewColors: ['#0b1026', '#4f46e5', '#f59e0b'],
    },
    eco: {
      id: 'eco',
      name: 'Ekoloji Kaşifi',
      shortName: 'Ekoloji',
      icon: '🌿',
      brandTitle: 'BİLSEM Ekoloji Kaşifi',
      mapTitle: '🌳 26 BİLSEM Doğa İstasyonu — Seviye Seviye Çalış',
      metaThemeColor: '#082f23',
      desc: 'Orman, doğa ve ekolojik keşif teması',
      previewColors: ['#082f23', '#10b981', '#eab308'],
    },
    light: {
      id: 'light',
      name: 'Bulut Bahçesi',
      shortName: 'Bulut Bahçesi',
      icon: '☀️',
      brandTitle: 'BİLSEM Bulut Bahçesi',
      mapTitle: '☁️ 26 BİLSEM Zeka Durağı — Seviye Seviye Çalış',
      metaThemeColor: '#eff6ff',
      desc: 'Açık renkli, aydınlık ve göz yormayan ferah tema',
      previewColors: ['#eff6ff', '#2563eb', '#f97316'],
    },
  };

  App.THEME_ORDER = ['space', 'eco', 'light'];

  // 3-Kademeli Zorluk / Kolaylık Ayarı (Her sınıf & seviye üzerine uygulanır)
  App.DIFFICULTY_MODES = {
    easy: {
      id: 'easy',
      label: 'Kolay',
      icon: '🌱',
      delta: -1,
      memoryBonusMs: 400,
      desc: 'Daha rahat alıştırma (-1 zorluk adımı, ekstra bellek süresi)',
    },
    normal: {
      id: 'normal',
      label: 'Normal',
      icon: '⚖️',
      delta: 0,
      memoryBonusMs: 0,
      desc: 'Gerçek MEB BİLSEM sınıf düzeyine göre dengeli zorluk',
    },
    hard: {
      id: 'hard',
      label: 'Şampiyon',
      icon: '🔥',
      delta: 1,
      memoryBonusMs: -250,
      desc: 'İleri düzey meydan okuma (+1 zorluk adımı; 3. sınıfta üst düzey sorular)',
    },
  };

  App.DIFFICULTY_ORDER = ['easy', 'normal', 'hard'];

  // =========================================================================
  // 1., 2. VE 3. SINIF MÜFREDAT VE ZORLUK KALİBRASYONU
  // Her sınıf kendi içinde Seviye 1 → 10 gösterir; ancak soru motoru
  // o sınıfın gerçek BİLSEM yaş ve zorluk bandına (minDiff → maxDiff) uyarlar!
  // =========================================================================
  App.GRADES = {
    1: {
      grade: 1,
      label: '1. Sınıf',
      ageLabel: '6-7 Yaş',
      badge: '1. Sınıf Temel',
      startLevel: 1,
      minDiff: 1,       // Seviye 1 -> Generator Difficulty 1 (Somut, sesli, temel algı)
      maxDiff: 6,       // Seviye 10 -> Generator Difficulty 6 (1. sınıf şampiyon düzeyi)
      examBaseDiff: 1,
      examMaxDiff: 4,
      dailyCount: 10,
      memoryBonusMs: 750,
      voiceDefault: true,
      desc: 'Okuma yükü olmadan sesli destekli temel görsel algı, 2×2 matris, tek katlama, basit örüntü ve terazi (6-7 yaş).',
    },
    2: {
      grade: 2,
      label: '2. Sınıf',
      ageLabel: '7-8 Yaş',
      badge: '2. Sınıf Kaşif',
      startLevel: 1,
      minDiff: 3,       // Seviye 1 -> Generator Difficulty 3 (2. sınıf düzeyi başlangıç)
      maxDiff: 8,       // Seviye 10 -> Generator Difficulty 8 (2. sınıf şampiyon düzeyi)
      examBaseDiff: 3,
      examMaxDiff: 8,
      dailyCount: 12,
      memoryBonusMs: 0,
      voiceDefault: true,
      desc: 'Çok kurallı örüntüler, 2×2/3×3 matris, geçerli/geçersiz küp açılımı, çapraz katlama, 4×4 mini sudoku, sayısal terazi ve resfebe (7-8 yaş).',
    },
    3: {
      grade: 3,
      label: '3. Sınıf',
      ageLabel: '8-9 Yaş',
      badge: '3. Sınıf Şampiyon',
      startLevel: 1,
      minDiff: 5,       // Seviye 1 -> Generator Difficulty 5 (İleri başlangıç)
      maxDiff: 10,      // Seviye 10 -> Generator Difficulty 10 (Gerçek 3. sınıf + üst düzey şampiyon!)
      examBaseDiff: 6,
      examMaxDiff: 10,
      dailyCount: 15,
      memoryBonusMs: -550,
      voiceDefault: false,
      desc: 'Çift nesneli ve XOR 3×3 matrisler, dönen zar, kiralite döndürme, çapraz katlama, 3 terazili denklem, kriptogram, sudoku ve ileri resfebe (8-9 yaş).',
    },
  };

  App.GALAXIES = [
    {
      id: 'spatial',
      name: 'Şekil ve Uzay',
      subtitle: 'Uzamsal Zeka ve 3 Boyutlu Düşünme',
      icon: '🪐',
      color: '#6366F1',
    },
    {
      id: 'logic',
      name: 'Mantık ve Örüntü',
      subtitle: 'Akıl Yürütme, Denge, Şifre ve Kodlama',
      icon: '🧠',
      color: '#0EA5E9',
    },
    {
      id: 'visual',
      name: 'Görsel Zeka',
      subtitle: 'Algı, Parça-Bütün, Sınıflama ve İlişki',
      icon: '🔭',
      color: '#EC4899',
    },
    {
      id: 'attention',
      name: 'Dikkat, Sayısal ve Bellek',
      subtitle: 'Odaklanma, Saatler, Sayısal Mantık ve Hafıza',
      icon: '⚡',
      color: '#F59E0B',
    },
  ];

  // ALL 24 AUTHENTIC BİLSEM COGNITIVE DOMAINS (6 per Galaxy!)
  App.DOMAINS = [
    // --- Galaxy 1: Şekil ve Uzay (6) ---
    {
      id: 'sekil_cevirme',
      name: 'Şekil Çevirme',
      planetName: 'Dönüş İstasyonu',
      galaxy: 'spatial',
      icon: '🔄',
      color: '#6366F1',
      shortDesc: 'Şekilleri zihninde döndür ve doğru halini bul!',
      parentTip: 'Uzamsal döndürme becerisi. Evde gerçek nesneleri çevirip çizdirmek destek olur.',
    },
    {
      id: 'yansima',
      name: 'Yansıma',
      planetName: 'Ayna Bulutsusu',
      galaxy: 'spatial',
      icon: '🪞',
      color: '#8B5CF6',
      shortDesc: 'Aynadaki ters görüntüyü keşfet!',
      parentTip: 'Simetri ve ayna algısı. Küçük bir cep aynası ile çizimlere bakmak çok öğreticidir.',
    },
    {
      id: 'katlama',
      name: 'Katlama',
      planetName: 'Origami Yıldızı',
      galaxy: 'spatial',
      icon: '📄',
      color: '#A855F7',
      shortDesc: 'Katlanıp delinen kağıt açılınca nasıl görünür?',
      parentTip: 'Kağıt katlama ve zihinsel açılım. Gerçek kağıt katlayıp delgeçle denemek harika pekiştirir.',
    },
    {
      id: 'kupler',
      name: 'Küpler',
      planetName: 'Küp İstasyonu',
      galaxy: 'spatial',
      icon: '🧊',
      color: '#4F46E5',
      shortDesc: '3 boyutlu kulede görünmeyen küpleri de say!',
      parentTip: '3B uzamsal algı ve gizli destek küplerini fark etme. Lego veya ahşap küplerle oynanabilir.',
    },
    {
      id: 'perspektif',
      name: 'Perspektif',
      planetName: 'Teleskop Üssü',
      galaxy: 'spatial',
      icon: '👁️',
      color: '#7C3AED',
      shortDesc: 'Yapıya üstten, önden veya yandan bak!',
      parentTip: 'Farklı bakış açılarından 2B izdüşüm çıkarımı. BİLSEM sınavlarının en ayırt edici alanlarındandır.',
    },
    {
      id: 'kup_acilimi',
      name: 'Küp Açılımı',
      planetName: 'Kutu Laboratuvarı',
      galaxy: 'spatial',
      icon: '🎲',
      color: '#4338CA',
      isNew: true,
      shortDesc: 'Açık küp katlanınca hangi yüz tam karşıda kalır?',
      parentTip: 'Gerçek BİLSEM sınavlarında çok sık çıkan 2B-3B küp açılımı ve karşılıklı yüz bulma becerisi.',
    },

    // --- Galaxy 2: Mantık ve Örüntü (6) ---
    {
      id: 'matris',
      name: 'Matris',
      planetName: 'Matris Merkezi',
      galaxy: 'logic',
      icon: '🧩',
      color: '#0EA5E9',
      shortDesc: 'Satır ve sütundaki gizli kuralı çöz!',
      parentTip: 'Raven matris mantığı. Satır ve sütun kurallarını ayrı ayrı incelemesini teşvik edin.',
    },
    {
      id: 'oruntu',
      name: 'Örüntü',
      planetName: 'Örüntü Yörüngesi',
      galaxy: 'logic',
      icon: '🔗',
      color: '#06B6D4',
      shortDesc: 'Tekrarlayan düzeni yakala, sıradakini bul!',
      parentTip: 'Kural keşfi ve tekrar eden dizileri sürdürme becerisi.',
    },
    {
      id: 'mantiksal_iliski',
      name: 'Mantıksal İlişki',
      planetName: 'Bilim Köprüsü',
      galaxy: 'logic',
      icon: '🔁',
      color: '#0284C7',
      shortDesc: 'İlk ikideki değişimi bul, üçüncüye uygula!',
      parentTip: 'Görsel analoji (A → B ise C → ?). Neden-sonuç ve dönüşüm kuralı kurma.',
    },
    {
      id: 'sifreleme',
      name: 'Şifreleme',
      planetName: 'Kozmik Şifre',
      galaxy: 'logic',
      icon: '🔐',
      color: '#0891B2',
      shortDesc: 'Sembollerin gizli kodunu çöz!',
      parentTip: 'Sembol-kod eşleştirme ve tümdengelim. BİLSEM sınavlarının vazgeçilmez sorularındandır.',
    },
    {
      id: 'algoritma',
      name: 'Algoritma',
      planetName: 'Roket Rotası',
      galaxy: 'logic',
      icon: '🤖',
      color: '#14B8A6',
      shortDesc: 'Ok komutlarıyla roketi hedefe ulaştır!',
      parentTip: 'Adım adım sıralı düşünme ve kodlama mantığı. Her komutu parmakla takip etmesi faydalıdır.',
    },
    {
      id: 'terazi_denge',
      name: 'Terazi ve Denge',
      planetName: 'Denge Ölçer',
      galaxy: 'logic',
      icon: '⚖️',
      color: '#0369A1',
      isNew: true,
      shortDesc: 'Dengedeki terazilere bak, eksik kefeyi bul!',
      parentTip: 'BİLSEM mantıksal çıkarım ve görsel denklem kurma becerisi (yerine koyma ve ağırlık karşılaştırma).',
    },

    // --- Galaxy 3: Görsel Zeka (6) ---
    {
      id: 'parca_butun',
      name: 'Parça Bütün',
      planetName: 'Yapboz Uydusu',
      galaxy: 'visual',
      icon: '🧱',
      color: '#EC4899',
      shortDesc: 'Eksik parçayı bul veya parçaları birleştir!',
      parentTip: 'Bütünün eksik parçasını kenar, renk ve çizgi devamlılığıyla tamamlama.',
    },
    {
      id: 'negatif_sekiller',
      name: 'Negatif Şekiller',
      planetName: 'Gölge Ayı',
      galaxy: 'visual',
      icon: '🌓',
      color: '#DB2777',
      shortDesc: 'Siyah ile beyaz yer değiştirirse ne olur?',
      parentTip: 'Şekil-zemin ters çevirme ve boşluk (kalıp) algısı.',
    },
    {
      id: 'gorsel_zeka',
      name: 'Görsel Zeka',
      planetName: 'Lazer Laboratuvarı',
      galaxy: 'visual',
      icon: '✨',
      color: '#F43F5E',
      shortDesc: 'Şekilleri üst üste bindir, çıkar veya gizliyi bul!',
      parentTip: 'Görsel sentez, katman birleştirme ve karmaşık görselde gizli şekil tarama.',
    },
    {
      id: 'iliskilendirme',
      name: 'İlişkilendirme',
      planetName: 'Bağlantı Köprüsü',
      galaxy: 'visual',
      icon: '🌟',
      color: '#E11D48',
      shortDesc: 'Birbiriyle ilişkili veya aynı gruptaki nesneyi bul!',
      parentTip: 'Kavramsal gruplama ve işlevsel ilişki kurma (özellikle 1. ve 2. sınıflar için kritiktir).',
    },
    {
      id: 'gorsel_siralama',
      name: 'Görsel Sıralama',
      planetName: 'Sıralama Dizisi',
      galaxy: 'visual',
      icon: '📈',
      color: '#BE185D',
      shortDesc: 'Büyüme, dönme veya ilerleme sırasını tamamla!',
      parentTip: 'Değişimi adım adım izleyip eksik halkayı tahmin etme.',
    },
    {
      id: 'siniflama',
      name: 'Sınıflama (Kural Bozucu)',
      planetName: 'Kural Dedektifi',
      galaxy: 'visual',
      icon: '🔍',
      color: '#9D174D',
      isNew: true,
      shortDesc: 'Üçü aynı kurala uyuyor, kuralı bozanı veya Venn bölgesini yakala!',
      parentTip: 'MEB BİLSEM’in temel alt testlerinden soyut sınıflama, Venn bölge algısı ve ikili ilişki kural dışı tespiti.',
    },
    {
      id: 'resfebe',
      name: 'Resfebe ve Kavram',
      planetName: 'Sözcük Galaksisi',
      galaxy: 'visual',
      icon: '🔡',
      color: '#C026D3',
      isNew: true,
      shortDesc: 'Görsel, sayı ve harfleri birleştirip gizli kelimeyi veya kavram bağını bul!',
      parentTip: 'BİLSEM örnek sınavlarında ve 2016 MEB kitapçıklarında öne çıkan görsel-sözel resfebe, kavram analojisi ve anlam ilişkisi becerisi.',
    },

    // --- Galaxy 4: Dikkat, Sayısal ve Bellek (6) ---
    {
      id: 'dikkat',
      name: 'Dikkat',
      planetName: 'Radar Kulesi',
      galaxy: 'attention',
      icon: '🎯',
      color: '#F59E0B',
      shortDesc: 'Küçük farkı yakala veya hedefleri tam say!',
      parentTip: 'Seçici dikkat ve görsel tarama hızı. Acele etmeden sistematik tarama alışkanlığı kazandırır.',
    },
    {
      id: 'eslestirme',
      name: 'Eşleştirme',
      planetName: 'İkiz Yıldızlar',
      galaxy: 'attention',
      icon: '👯',
      color: '#D97706',
      shortDesc: 'Birebir aynı ikizi veya doğru gölgeyi bul!',
      parentTip: 'Çoklu özellikleri (renk, şekil, yön, detay) aynı anda karşılaştırma.',
    },
    {
      id: 'dizilim',
      name: 'Dizilim',
      planetName: 'Kargo Güvertesi',
      galaxy: 'attention',
      icon: '📦',
      color: '#EA580C',
      shortDesc: 'Sağ, sol, üst, alt kurallarına göre sırala!',
      parentTip: 'Yönergeleri takip ederek konumsal dizilim (sağ-sol-orta-değişim) oluşturma.',
    },
    {
      id: 'kisa_sureli_bellek',
      name: 'Kısa Süreli Bellek',
      planetName: 'Hafıza Kapsülü',
      galaxy: 'attention',
      icon: '💫',
      color: '#CA8A04',
      shortDesc: 'Dikkatle bak, aklında tut ve hatırla!',
      parentTip: 'Görsel çalışma belleği. Çocuk nesneleri içinden sessizce isimlendirirse hatırlaması kolaylaşır.',
    },
    {
      id: 'sayisal_mantik',
      name: 'Sayısal Mantık',
      planetName: 'Sayı Yıldızı',
      galaxy: 'attention',
      icon: '🔢',
      color: '#B45309',
      isNew: true,
      shortDesc: 'Noktalar, kenarlar ve sayı kurallarını çöz!',
      parentTip: 'BİLSEM sayısal akıl yürütme (1. sınıfta domino/nokta toplama, 2-3. sınıfta kenar-sayı ve kural dizileri).',
    },
    {
      id: 'gorsel_takip',
      name: 'Görsel Takip (Yol Bulma)',
      planetName: 'Kablo İstasyonu',
      galaxy: 'attention',
      icon: '🌀',
      color: '#C2410C',
      isNew: true,
      shortDesc: 'Karışık çizgiyi gözlerinle takip et, ucu nereye varıyor?',
      parentTip: 'Gerçek BİLSEM sınavlarında sıkça ölçülen görsel izleme, algı hızı ve odak sürekliliği becerisi.',
    },
    {
      id: 'saatler',
      name: 'Saatler',
      planetName: 'Zaman İstasyonu',
      galaxy: 'attention',
      icon: '🕒',
      color: '#0D9488',
      isNew: true,
      shortDesc: 'Saat örüntülerini, zaman farkını ve ayna saatini çöz!',
      parentTip: 'Gerçek BİLSEM tablet sınavlarında çıkan analog saat okuma, ilerleyen saat dizileri, saat matrisi ve aynadaki saat simetrisi becerisi.',
    },
  ];

  App.DOMAIN_MAP = {};
  App.DOMAINS.forEach((d) => {
    App.DOMAIN_MAP[d.id] = d;
  });

  App.RANKS = [
    { minStars: 0, name: 'Yıldız Adayı', icon: '🌱' },
    { minStars: 15, name: 'Genç Kaşif', icon: '🔭' },
    { minStars: 40, name: 'Usta Pilot', icon: '🚀' },
    { minStars: 80, name: 'Bilim Kaptanı', icon: '🪐' },
    { minStars: 140, name: 'Akademi Bilgini', icon: '🌌' },
    { minStars: 220, name: 'BİLSEM Şampiyonu', icon: '👑' },
  ];

  App.BADGES = [
    { id: 'first_step', name: 'İlk Adım', icon: '✨', desc: 'İlk sorunu çözdün ve yolculuğa başladın!' },
    { id: 'first_mission', name: 'İlk Görev Tamam', icon: '🚀', desc: 'İlk görevini başarıyla tamamladın!' },
    { id: 'streak_3', name: '3 Günlük Seri', icon: '🔥', desc: 'Üst üste 3 gün antrenman yaptın!' },
    { id: 'streak_7', name: 'Haftalık Şampiyon', icon: '🏆', desc: '7 gün kesintisiz antrenman yaptın!' },
    { id: 'perfect_round', name: 'Tam İsabet', icon: '🎯', desc: 'Bir görevde hiç hata yapmadan bitirdin!' },
    { id: 'all_galaxies', name: 'Dört Alan Gezgini', icon: '🌌', desc: '4 ana kategoriden de soru çözdün!' },
    { id: 'memory_master', name: 'Süper Hafıza', icon: '💫', desc: 'Kısa Süreli Bellek alanında 10 doğru yaptın!' },
    { id: 'cube_architect', name: 'Küp Mimarı', icon: '🧊', desc: 'Küpler, Perspektif veya Küp Açılımında 10 doğru!' },
    { id: 'cipher_hero', name: 'Şifre ve Denge Ustası', icon: '🔐', desc: 'Şifreleme, Algoritma veya Terazide 10 doğru!' },
    { id: 'time_master', name: 'Zaman Ustası', icon: '🕒', desc: 'Saatler kategorisinde 10 doğru yaptın!' },
    { id: 'resfebe_master', name: 'Resfebe Ustası', icon: '🔡', desc: 'Resfebe ve Kavram alanında 10 doğru yaptın!' },
    { id: 'exam_hero', name: 'Sınav Kahramanı', icon: '🎓', desc: 'İlk BİLSEM Deneme Sınavını tamamladın!' },
    { id: 'hundred_club', name: '100 Doğru Kulübü', icon: '⭐', desc: 'Toplam 100 doğru cevaba ulaştın!' },
  ];

  App.AVATARS = ['👨‍🚀', '👩‍🚀', '🦊', '🦁', '🐼', '🤖', '🦋', '🦖', '🦉', '🐱'];

  App.MAX_LEVEL = 10;
  App.QUESTIONS_PER_LEVEL = 5;
})(window);
