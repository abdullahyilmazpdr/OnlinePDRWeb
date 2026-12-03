/* ==========================================================================
   Öğrenme Stilleri Keşif Stüdyosu — Veri, Ölçek ve Anlatım Senaryoları
   Kaynak: Öğrenme Stilleri Testi (Google Form & Kod.gs)
   Hazırlayan: Abdullah YILMAZ — Psikolojik Danışman
   ========================================================================== */

window.AppData = (function () {
  "use strict";

  const CLASSES = [
    "9-A", "9-B", "9-C", "9-D", "9-E", "9-F", "9-G", "9-H",
    "10-A", "10-B", "10-C", "10-D", "10-E", "10-F", "10-G", "10-H",
    "11-A", "11-B", "11-C", "11-D", "11-E", "11-F", "11-G", "11-H",
    "12-A", "12-B", "12-C", "12-D", "12-E", "12-F", "12-G", "12-H"
  ];

  // Google Form'dan birebir alınan 60 madde (1-20: A Görsel, 21-40: B İşitsel, 41-60: C Dokunsal)
  const QUESTIONS = [
    // A Kategorisi — Görsel Öğrenme Stili (1-20)
    { id: 1, group: "A", text: "Biri bana ders verir gibi bir şeyler anlatırsa başka dünyalara dalarım" },
    { id: 2, group: "A", text: "Temiz ve düzenli bir sıraya sahip olmak isterim" },
    { id: 3, group: "A", text: "Sözel yönergeleri kullanamam, haritaya gereksinim duyarım" },
    { id: 4, group: "A", text: "Duyduğum ama görmediğim yönergelere dikkat etmekte zorlanırım" },
    { id: 5, group: "A", text: "Resimli bulmaca çözmeyi severim" },
    { id: 6, group: "A", text: "Sessiz okumayı severim" },
    { id: 7, group: "A", text: "Sözcükleri hatasız yazarım" },
    { id: 8, group: "A", text: "Gördüklerimi iyi hatırlarım" },
    { id: 9, group: "A", text: "Olaylar ve/ya konular şematize edilirse daha iyi anlarım" },
    { id: 10, group: "A", text: "Konuşmacının ağzını izlerim" },
    { id: 11, group: "A", text: "Resimli roman okumayı severim" },
    { id: 12, group: "A", text: "Şarkı sözlerini hatırlamakta zorlanırım" },
    { id: 13, group: "A", text: "Okunmakta olan bir metnin kopyasını takip etmezsem anlamakta zorlanırım" },
    { id: 14, group: "A", text: "Sözel tariflerin tekrarlanmasını isterim" },
    { id: 15, group: "A", text: "Kendi kendime düşünüp, çalışarak öğrenmeyi severim" },
    { id: 16, group: "A", text: "Derslerde not tutmayı tercih ederim" },
    { id: 17, group: "A", text: "Boş zamanlarımda okumayı severim" },
    { id: 18, group: "A", text: "Başkalarının ne yaptığını gözlerim" },
    { id: 19, group: "A", text: "Radyo ve televizyonu yüksek sesle dinlerim" },
    { id: 20, group: "A", text: "Telefonda konuşmayı sevmem, yüz yüze konuşmayı tercih ederim" },

    // B Kategorisi — İşitsel (Duyusal) Öğrenme Stili (21-40)
    { id: 21, group: "B", text: "Kendi kendime konuşurum" },
    { id: 22, group: "B", text: "Bütün yanlışlarımı öğretmenin anlatarak düzeltmesini isterim" },
    { id: 23, group: "B", text: "Okurken parmağımla takip ederim" },
    { id: 24, group: "B", text: "Sınıfta arkadaşlarımla tartışarak ve sohbet ederek öğrenmeyi severim" },
    { id: 25, group: "B", text: "Okurken kağıda çok yaklaşırım" },
    { id: 26, group: "B", text: "Gözlerimi ellerime dayarım" },
    { id: 27, group: "B", text: "Daha iyi öğrenmek için müzik ve ritmi severim" },
    { id: 28, group: "B", text: "Sınıfta çok fazla konuşurum" },
    { id: 29, group: "B", text: "Boş zamanlarımda arkadaşlarımla konuşmayı ve şaka yapmayı severim" },
    { id: 30, group: "B", text: "Genellikle grafikler, sembol ve simgeler benim öğrenmemi kolaylaştırmaz" },
    { id: 31, group: "B", text: "Yüksek sesle okumayı severim" },
    { id: 32, group: "B", text: "Yazılı karikatürleri tercih ederim" },
    { id: 33, group: "B", text: "Hikaye, şiir ve/ya kitap kasetleri dinlemeyi severim" },
    { id: 34, group: "B", text: "Anlatmayı yazmaya tercih ederim" },
    { id: 35, group: "B", text: "Görsel ve sözcük hatırlama hafızam iyi değildir." },
    { id: 36, group: "B", text: "Kendi kendime çalışmaktansa öğretmeni dinleyerek öğrenmeyi tercih ederim" },
    { id: 37, group: "B", text: "Bir konu bana okunursa kendi okuduğumdan daha iyi anlarım" },
    { id: 38, group: "B", text: "Kopyalanacak bir şey olmadan kolay çizemem" },
    { id: 39, group: "B", text: "Haritalardan çok sözel tarifleri ve yönergeleri tercih ederim" },
    { id: 40, group: "B", text: "Sessizliğe dayanamam.. ya ben ya da diğerlerinin konuşmasını isterim" },

    // C Kategorisi — Dokunsal (Kinestetik) Öğrenme Stili (41-60)
    { id: 41, group: "C", text: "Boş bir kağıda sütunlar çizmem istendiğinde kağıdı katlarım" },
    { id: 42, group: "C", text: "Ellerimi kullanabileceğim bir şeyler yapmaktan hoşlanırım" },
    { id: 43, group: "C", text: "Sandalyede otururken sallanırım ya da bacağımı sallarım" },
    { id: 44, group: "C", text: "Defterimin içini genellikle resimlerle, şekillerle süslerim, karalama yaparım" },
    { id: 45, group: "C", text: "Kalemimi elimde döndürürüm, masada tempo tutarım" },
    { id: 46, group: "C", text: "Öğretmenlerim asla çalışmadığımı düşünürler" },
    { id: 47, group: "C", text: "Öğretmenlerim sınıfta çok fazla hareket ettiğimi düşünürler" },
    { id: 48, group: "C", text: "Genellikle hiperaktif olduğum söylenir" },
    { id: 49, group: "C", text: "Çalışırken sık sık ara verir, başka şeyler yaparım" },
    { id: 50, group: "C", text: "Arkadaşlarıma el şakası yapmaya bayılırım" },
    { id: 51, group: "C", text: "Kapının üst çerçevesine asılarak odaya atlamak isterim" },
    { id: 52, group: "C", text: "Aktif olarak katıldığım etkinlikleri severim" },
    { id: 53, group: "C", text: "Bir şeyi görmek ya da duymak yetmez, dokunmak isterim" },
    { id: 54, group: "C", text: "Her şeye dokunmak isterim" },
    { id: 55, group: "C", text: "Objeleri biriktirmeyi severim" },
    { id: 56, group: "C", text: "Sınıfta tahta silmeyi, pencere yada kapı açıp kapatmayı hep ben yapmak isterim" },
    { id: 57, group: "C", text: "Kürdanları, kibritleri küçük küçük parçalara ayırırım" },
    { id: 58, group: "C", text: "Aletleri açar, içini söker, sonra yine bir araya getirmeye çalışırım" },
    { id: 59, group: "C", text: "Genellikle ellerimi kullanarak ve hızlı konuşurum" },
    { id: 60, group: "C", text: "Başkalarının sözünü sık sık keserim" }
  ];

  const STYLES = {
    A: {
      code: "A",
      categoryName: "A Kategorisi",
      name: "Görsel Öğrenme Stili",
      shortName: "Görsel",
      tagline: "Zihninde haritalar, renkler ve görüntülerle öğrenen kaşif!",
      color: "#38bdf8",
      accent: "#6366f1",
      bgTheme: "visual",
      icon: "eye",
      traits: [
        "Görerek ve okuyarak daha iyi öğrenirsin.",
        "Haritalar, grafikler, tablolar, resimler ve diyagramlar kullanmayı seversin.",
        "Renk kodlamaları, altı çizili veya vurgulu notlar sende çok daha etkili olur.",
        "Sessiz ve düzenli bir ortamda çalışmayı tercih edersin.",
        "Bilgiyi hafızanda fotoğraf veya resim gibi canlandırarak hatırlarsın."
      ],
      tips: [
        "Ders notlarını renkli kalemlerle ve fosforlu vurgularla düzenle.",
        "Konuları kavramak için zihin haritaları, tablolar ve akış şemaları çiz.",
        "Videolar, infografikler, sunumlar ve görsel özetlerle konuları pekiştir.",
        "Çalışırken anahtar kelimeleri küçük kutucuklara alıp görselleştir.",
        "Çalışma masanı sade ve düzenli tutarak görsel dikkat dağınıklığını azalt."
      ],
      notebookLMPrompt: "Bu ders notlarını görsel bir öğrenen için kavram haritası, karşılaştırma tablosu ve renk kodlu özet kartlarına dönüştür."
    },
    B: {
      code: "B",
      categoryName: "B Kategorisi",
      name: "İşitsel (Duyusal) Öğrenme Stili",
      shortName: "İşitsel",
      tagline: "Seslerin, ritmin ve sohbetin gücüyle bilgiyi kalıcı kılan iletişimci!",
      color: "#a855f7",
      accent: "#ec4899",
      bgTheme: "auditory",
      icon: "headphones",
      traits: [
        "Duyduklarını çok daha kolay ve net hatırlarsın.",
        "Sesli anlatımlardan, sınıf içi tartışmalardan ve konuşmalardan verim alırsın.",
        "Kendi kendine ya da başkalarına yüksek sesle anlatmak öğrenmeni güçlendirir.",
        "Müzik, ritim veya kafiyeli tekrarlar bilgiyi kalıcı hale getirir.",
        "Dinlediğin bir konuyu sözlü olarak özetlerken kavraman hızlanır."
      ],
      tips: [
        "Dersleri dinleyerek öğren; eğitim podcast'leri, sesli kitaplar ve anlatımlı videolardan faydalan.",
        "Önemli konuları kendi sesinle kaydedip yürürken veya dinlenirken tekrar dinle.",
        "Arkadaşlarınla soru-cevap, grup çalışması ve tartışma etkinlikleri yap.",
        "Öğrendiğin bilgiyi sanki bir sınıfa ders anlatıyormuş gibi yüksek sesle tekrar et.",
        "Formülleri veya zor kavramları ritmik tekerlemelere ya da kısa melodilere dönüştür."
      ],
      notebookLMPrompt: "Bu ders notlarından 5 dakikalık akıcı bir Sesli Özet (Audio Overview) ve sesli tekrar edebileceğim soru-cevap senaryosu hazırla."
    },
    C: {
      code: "C",
      categoryName: "C Kategorisi",
      name: "Dokunsal (Kinestetik) Öğrenme Stili",
      shortName: "Dokunsal",
      tagline: "Dokunarak, deneyerek ve harekete geçerek ustalaşan uygulayıcı!",
      color: "#f59e0b",
      accent: "#10b981",
      bgTheme: "kinesthetic",
      icon: "hands",
      traits: [
        "Ellerini kullanarak ve fiziksel nesnelerle çalışarak en iyi şekilde öğrenirsin.",
        "Yazı yazarak, maketler yaparak veya uygulayarak öğrenmeyi seversin.",
        "Kalem ve kâğıtla aktif çalışmak öğrenme hızını belirgin biçimde artırır.",
        "Rol yapma, deneyler ve saha çalışmaları gibi uygulamalı etkinliklerden keyif alırsın.",
        "Uzun süre hareketsiz kalmak yerine kısa molalarla dinamik çalışmak sana iyi gelir."
      ],
      tips: [
        "Çalışırken mutlaka kendi el yazınla kısa notlar ve özet kartları çıkar.",
        "Bilgi kartları (flashcard), modeller, maketler veya etkileşimli simülasyonlar kullan.",
        "Dersleri çizim yaparak, tahtaya yazarak veya küçük deneylerle pekiştir.",
        "Çalışırken kontrollü hareket et: odada yürüyerek tekrar yap, ellerinle jestler kullan.",
        "25 dakika odaklan + 5 dakika hareket molası (Pomodoro) tekniğiyle enerjini yönet."
      ],
      notebookLMPrompt: "Bu konuyu dokunsal bir öğrenen için adım adım uygulanabilir pratik alıştırmalara, gerçek hayat senaryolarına ve bilgi kartlarına dönüştür."
    }
  };

  // Kod.gs'deki "UNUTMA" araştırma verileri (Edgar Dale Yaşantı Konisi)
  const RETENTION_DATA = [
    { label: "Okuduklarının", percent: 10, color: "#64748b", note: "Sadece pasif okuma" },
    { label: "İşittiklerinin", percent: 26, color: "#8b5cf6", note: "Sadece dinleme" },
    { label: "Gördüklerinin", percent: 30, color: "#38bdf8", note: "Görsellerle destekleme" },
    { label: "Görüp işittiklerinin", percent: 50, color: "#14b8a6", note: "Video & sunum izleme" },
    { label: "Söylediklerinin", percent: 70, color: "#f59e0b", note: "Tartışma & anlatma" },
    { label: "Yaptıkları şey konusunda söylediklerinin", percent: 90, color: "#22c55e", note: "Uygulama + anlatma" }
  ];

  // Giriş Sunumu Sahne Senaryoları
  // - İlk karşılamada Ad Soyad ile hitap edilir; sonraki cümlelerde sadece Ad kullanılır.
  // - İsim girilmediyse tamamen anonim devam eder.
  function buildIntroScenes(firstNameInput, lastNameInput, studentClass, persona) {
    const firstName = (firstNameInput || "").trim();
    const lastName = (lastNameInput || "").trim();
    const fullName = [firstName, lastName].filter(Boolean).join(" ").trim();
    const hasName = fullName.length > 0;
    const callName = firstName || fullName;
    const teacherName = persona === "female" ? "Ayşegül" : "Abdullah";

    const greeting = hasName ? `Merhaba ${fullName}!` : "Merhaba sevgili öğrenci!";
    const classMention = hasName && studentClass ? ` ${studentClass} sınıfındaki yolculuğunda` : "";
    const addressPrefix = callName ? `${callName}, ` : "";
    const readyLead = callName ? `Artık hazırız ${callName}!` : "Artık hazırız!";

    return [
      {
        id: "welcome",
        badge: "Bölüm 1 / 5 • Hoş Geldiniz",
        title: hasName ? `Hoş Geldin ${fullName}!` : "Öğrenme Stilleri Keşif Stüdyosu",
        subtitle: "Senin beynin bilgiyi en kolay nasıl işliyor?",
        theme: "welcome",
        gesture: "wave",
        expression: "smile",
        narration:
          `${greeting} Öğrenme Stilleri Keşif Stüdyosuna hoş geldin. Ben Rehber Öğretmenin ${teacherName}. Bugün${classMention} birlikte çok önemli bir keşfe çıkacağız: Senin beynin yeni bilgileri en hızlı, en keyifli ve en kalıcı şekilde nasıl öğreniyor? Hazırsan birkaç dakika içinde öğrenme stillerini tanıyalım!`,
        highlights: [
          { icon: "✨", title: "Kişisel Keşif", text: "Doğru ya da yanlış cevap yok; sadece seni tanımak var." },
          { icon: "🎯", title: "Etkili Çalışma", text: "Daha az yorularak daha kalıcı öğrenmenin anahtarı." },
          { icon: "🚀", title: "Kişisel Rapor", text: "Test sonunda sana özel sesli değerlendirme ve çalışma karnesi." }
        ]
      },
      {
        id: "three-styles",
        badge: "Bölüm 2 / 5 • 3 Temel Stil",
        title: "Üç Temel Öğrenme Kanalı",
        subtitle: "Görsel, İşitsel ve Dokunsal öğrenme nasıl çalışır?",
        theme: "pillars",
        gesture: "explain",
        expression: "engaged",
        // Her cümle sırasıyla ilgili kartı (null -> A -> B -> C) sahnede öne çıkarır
        pillarHighlightMap: [null, "A", "B", "C"],
        narration:
          `${addressPrefix}her öğrencinin bilgiyi alma ve işleme biçimi parmak izi kadar özeldir; eğitim biliminde üç temel öğrenme stili öne çıkar. Görsel öğrenenler şemalar, renkler, grafikler ve zihin haritalarıyla bilgiyi zihinlerinde canlandırarak öğrenirler. İşitsel öğrenenler dinleyerek, tartışarak, ritim tutarak ve sesli tekrar ederek konuları çok daha derin kavrarlar. Dokunsal yani kinestetik öğrenenler ise yazarak, deneyerek, dokunarak ve hareket ederek bilgiyi kalıcı hale getirirler.`,
        pillars: [
          {
            code: "A",
            title: "Görsel Stil",
            color: "#38bdf8",
            desc: "Renkli notlar, şemalar, tablolar ve zihninde canlandırma gücü."
          },
          {
            code: "B",
            title: "İşitsel Stil",
            color: "#a855f7",
            desc: "Sesli anlatım, ritim, tartışma ve dinleyerek derin kavrama."
          },
          {
            code: "C",
            title: "Dokunsal Stil",
            color: "#f59e0b",
            desc: "Yazma, uygulama, deney yapma ve aktif katılım enerjisi."
          }
        ]
      },
      {
        id: "benefits",
        badge: "Bölüm 3 / 5 • Neden Önemli?",
        title: "Baskın Stilini Bilmek Sana Ne Kazandırır?",
        subtitle: "Çok çalışmak değil, kendine uygun çalışmak fark yaratır.",
        theme: "benefits",
        gesture: "point",
        expression: "enthusiastic",
        narration:
          `Peki ${addressPrefix}baskın öğrenme stilini bilmenin sana katkısı ne olacak? Öncelikle, saatlerce aynı sayfaya bakıp yorulmak yerine kendi güçlü kanalına uygun taktikler kullanırsın. Böylece konuları daha kısa sürede anlar, sınavlarda hatırlama gücünü yükseltir, ders çalışırken sıkılmadan odaklanır ve özgüvenini artırırsın!`,
        benefits: [
          { stat: "2x", label: "Daha Hızlı Kavrama", detail: "Beynine uygun yöntemle zaman kazanırsın." },
          { stat: "↑", label: "Güçlü Hafıza", detail: "Sınav anında bilgileri çok daha rahat çağırırsın." },
          { stat: "★", label: "Yüksek Motivasyon", detail: "Başardığını gördükçe ders çalışma isteğin artar." },
          { stat: "⚡", label: "Kişisel Strateji", detail: "Başkalarının değil, kendi çalışma sistemini kurarsın." }
        ]
      },
      {
        id: "pyramid",
        badge: "Bölüm 4 / 5 • Bilimsel Gerçek",
        title: "Unutma! Öğrenme Piramidi",
        subtitle: "Duyularını ne kadar çok katarsan, bilgi o kadar kalıcı olur.",
        theme: "pyramid",
        gesture: "explain",
        expression: "engaged",
        // Her cümlede ilgili piramit satırlarını sırayla öne çıkarır
        pyramidHighlightMap: [null, [0, 1, 2], [3], [4], [5], null],
        narration:
          `Araştırmalar öğrenme kalıcılığı konusunda çok çarpıcı bir gerçeği ortaya koyuyor. Sadece okuduklarımızın yüzde onunu, işittiklerimizin yüzde yirmi altısını ve gördüklerimizin yüzde otuzunu hatırlıyoruz. Hem görüp hem işittiğimizde bu oran yüzde elliye yükseliyor. Öğrendiklerimizi kendi cümlelerimizle söylediğimizde hatırlama oranımız yüzde yetmişe ulaşıyor. Uygulayıp yaptığımız şeyleri anlattığımızda ise bu oran tam yüzde doksana çıkıyor! ${addressPrefix}baskın stilini diğer duyularla birleştirdiğinde öğrenmen durdurulamaz olur.`,
        retention: RETENTION_DATA
      },
      {
        id: "cta",
        badge: "Bölüm 5 / 5 • Sıra Sende!",
        title: callName ? `Şimdi Sıra Sende ${callName}!` : "Şimdi Kendi Öğrenme Stilini Keşfet!",
        subtitle: "Testi tamamladığında sonuçlarını sana özel sunumla anlatmak üzere geri döneceğim.",
        theme: "cta",
        gesture: "celebrate",
        expression: "smile",
        isFinalCta: true,
        narration:
          `${readyLead} Altmış maddelik bu testte doğru ya da yanlış cevap yok; sadece kendini en iyi anlattığını düşündüğün ifadeleri işaretle. Testi tamamladığında ölçeğini anında değerlendirip sonuçlarını sana özel bir sunumla anlatmak üzere geri döneceğim. Şimdi sağ alttaki Teste Başla butonuna tıkla!`,
        highlights: [
          { icon: "📝", title: "6 Adım × 10 Madde", text: "Yormayan kart tasarımıyla yaklaşık 3-4 dakikada tamamlanır." },
          { icon: "📊", title: "Anında Analiz", text: "Görsel, İşitsel ve Dokunsal puanların otomatik hesaplanır." },
          { icon: "🎓", title: "Kişisel Karne", text: "Testi bitirdiğinde sonuçlarını tekrar ben anlatacağım." }
        ]
      }
    ];
  }

  const INTRO_SCENES = buildIntroScenes("", "", "");

  // Kod.gs mantığıyla birebir puanlama fonksiyonu (her işaretli madde = 10 puan)
  function evaluateAnswers(selectedIdsSet) {
    const counts = { A: 0, B: 0, C: 0 };
    QUESTIONS.forEach(q => {
      if (selectedIdsSet.has(q.id)) {
        counts[q.group] += 1;
      }
    });

    const scores = {
      A: counts.A * 10,
      B: counts.B * 10,
      C: counts.C * 10
    };

    const total = scores.A + scores.B + scores.C;
    const maxScore = Math.max(scores.A, scores.B, scores.C);

    // Eşitlik durumunu da akıllıca tespit et (Kod.gs tek baskın seçer ama öğrenciye eşitliği de belirtelim)
    const topGroups = ["A", "B", "C"].filter(g => scores[g] === maxScore);
    const dominantCode = topGroups[0]; // Kod.gs sırası: A > B > C

    const sorted = ["A", "B", "C"]
      .map(code => ({
        code,
        style: STYLES[code],
        count: counts[code],
        score: scores[code],
        percentOfMax: Math.round((scores[code] / 200) * 100),
        sharePercent: total > 0 ? Math.round((scores[code] / total) * 100) : 0
      }))
      .sort((x, y) => y.score - x.score);

    return {
      counts,
      scores,
      total,
      maxScore,
      dominantCode,
      dominantStyle: STYLES[dominantCode],
      topGroups,
      isTie: topGroups.length > 1 && maxScore > 0,
      isEmpty: total === 0,
      ranked: sorted
    };
  }

  // Sonuç Animasyonu için Kişiselleştirilmiş Sahne Senaryoları (Konuşmada sadece Ad, karnede Ad Soyad)
  function buildResultScenes(firstNameInput, lastNameInput, studentClass, evaluation) {
    const firstName = (firstNameInput || "").trim();
    const lastName = (lastNameInput || "").trim();
    const fullName = [firstName, lastName].filter(Boolean).join(" ").trim();
    const callName = firstName || fullName;
    const hasName = callName.length > 0;
    const displayName = fullName || "Sevgili Öğrenci";
    const dom = evaluation.dominantStyle;

    let tieNote = "";
    if (evaluation.isEmpty) {
      tieNote = "Hiçbir madde işaretlemediğin için örnek profil üzerinden temel önerileri paylaştım; istersen testi yeniden doldurabilirsin.";
    } else if (evaluation.isTie) {
      const tiedNames = evaluation.topGroups.map(c => STYLES[c].shortName).join(" ve ");
      tieNote = `Harika bir detay var: ${tiedNames} puanların birbirine eşit çıktı! Yani birden fazla algı kanalını dengeli kullanabilen çok yönlü bir öğrenensin.`;
    }

    const theme = dom.bgTheme;

    return [
      {
        id: "result-reveal",
        badge: "Değerlendirme 1 / 4 • Sonuç Açıklaması",
        title: hasName ? `Tebrikler ${callName}!` : "Tebrikler!",
        subtitle: `Baskın Öğrenme Stilin: ${dom.name}`,
        theme,
        gesture: "celebrate",
        expression: "enthusiastic",
        narration: evaluation.isEmpty
          ? `Merhaba ${hasName ? callName : "sevgili öğrenci"}, testi tamamladın ancak hiçbir madde seçili görünmüyor. En doğru analiz için sana uyan maddeleri işaretleyerek tekrar deneyebilirsin.`
          : `Harika iş çıkardın${hasName ? " " + callName : ""}! Söz verdiğim gibi sonuçlarını anlatmak için geri döndüm. Ölçeğini inceledim: Görsel alandan ${evaluation.scores.A}, İşitsel alandan ${evaluation.scores.B} ve Dokunsal alandan ${evaluation.scores.C} puan aldın. Bu sonuçlara göre baskın öğrenme stilin: ${dom.name}! ${tieNote}`,
        scores: evaluation.ranked,
        dominant: dom,
        isTie: evaluation.isTie,
        topGroups: evaluation.topGroups
      },
      {
        id: "result-traits",
        badge: "Değerlendirme 2 / 4 • Senin Güçlü Yönlerin",
        title: `${dom.shortName} Öğrenen Özelliklerin`,
        subtitle: dom.tagline,
        theme,
        gesture: "explain",
        expression: "smile",
        narration: `${hasName ? callName + ", " : ""}${dom.name} grubundaki öğrencilerin çok güçlü özellikleri vardır. ${dom.traits.slice(0, 4).join(" ")} Bu özellikleri tanıdığında ders çalışma sürecin çok daha verimli hale gelir.`,
        listTitle: "Öne Çıkan Özelliklerin",
        listItems: dom.traits,
        accentColor: dom.color
      },
      {
        id: "result-tips",
        badge: "Değerlendirme 3 / 4 • Çalışma Stratejilerin",
        title: "Sana Özel Altın Çalışma Taktikleri",
        subtitle: "Bugünden itibaren uygulayabileceğin pratik yöntemler",
        theme,
        gesture: "point",
        expression: "engaged",
        narration: `Peki${hasName ? " " + callName : ""}, ders çalışırken bunları nasıl avantaja çevirebilirsin? İşte sana özel önerilerim: ${dom.tips.slice(0, 4).join(" ")} Bu yöntemleri denediğinde bilgiyi ne kadar rahat hatırladığına sen de şaşıracaksın!`,
        listTitle: "Uygulayabileceğin Öneriler",
        listItems: dom.tips,
        accentColor: dom.accent
      },
      {
        id: "result-closing",
        badge: "Değerlendirme 4 / 4 • Unutma & Kapanış",
        title: "Çoklu Duyularla Başarıya Ulaş!",
        subtitle: `${displayName}${studentClass ? " • " + studentClass : ""} — Kişisel Öğrenme Karnen Hazır`,
        theme: "pyramid",
        gesture: "wave",
        expression: "smile",
        isFinalCta: true,
        narration: `Son olarak şunu hiç unutma${hasName ? " " + callName : ""}: Tek bir öğrenme stiline bağlı kalmak zorunda değilsin. Baskın stilini merkeze alıp diğer duyularını da kattığında, özellikle yaptığın şeyleri kendi cümlelerinle anlattığında öğrenme kalıcılığın yüzde doksana kadar yükselir! Şimdi sağ alttaki Detaylı Sonuç Karnemi Gör butonuna tıklayarak grafiklerini inceleyebilir ve PDF karneni kaydedebilirsin. Eğitim öğretim hayatında üstün başarılar dilerim!`,
        retention: RETENTION_DATA,
        closingNote:
          "Bireylerin tek bir öğrenme stiline sahip olması şart değildir. Birçok insan birden fazla algı kanalını kullanarak öğrenir; ancak baskın algı kanalı, öğrenme sürecini en etkili ve kalıcı hale getiren yöntemleri belirlemene rehberlik eder."
      }
    ];
  }

  return {
    CLASSES,
    QUESTIONS,
    STYLES,
    RETENTION_DATA,
    INTRO_SCENES,
    buildIntroScenes,
    evaluateAnswers,
    buildResultScenes
  };
})();
