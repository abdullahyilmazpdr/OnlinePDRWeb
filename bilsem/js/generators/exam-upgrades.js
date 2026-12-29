/* ============================================================
   BİLSEM Zeka Akademisi — Çıkmış MEB & Deneme Sınavı Güncelleme Paketi
   (2015–2016 Çıkmış MEB BİLSEM 2./3./4. Sınıf & 1.–3. Sınıf BDS Analizi)

   İçerik:
   - 26. Alan: Resfebe ve Kavram İlişkisi (resfebe) — Seviye 1–10
   - 10 Mevcut Alana 15 Yeni Gerçek BİLSEM Soru Ailesi (Additive Wrappers):
       1) Küp Açılımı: Geçerli/Geçersiz Açılım + Dönen 3B Zar Alt Yüzü
       2) Şekil Çevirme: Döndürüldüğünde Elde Edilemeyen Şekil (Kiralite)
       3) Katlama: Çapraz (Köşegen) Üçgen Katlama ve Delme
       4) Perspektif: Renkli Halka / Disk Kulesi Kuş Bakışı (Gizli Halka Dahil)
       5) Parça Bütün: Polyomino Kare/Dikdörtgen Tamamlama + Desen Mozaik
       6) Görsel Zeka: Çizgi Kafesinde Gizli Şekil (Hangisi Var / Yok?)
       7) Matris: Çift Nesneli 3x3 Hareket+Çakışma + Mantıksal OR/AND/XOR
       8) Terazi ve Denge: Sayısal Ağırlıklı Çoklu Terazi Denklemi
       9) Sayısal Mantık: 4x4 Mini Sudoku + İkili Atlamalı Dizi + Kriptogram
      10) Sınıflama: Venn Bölge Kuralı + İkili Görsel Dönüşüm Farklısı
   ============================================================ */
(function (global) {
  'use strict';

  const App = (global.BilsemApp = global.BilsemApp || {});
  App.Generators = App.Generators || {};
  const S = App.SVG;
  const R = S.Rand;

  // =========================================================================
  // ORTAK YARDIMCI ÇİZİM ARACLARI
  // =========================================================================

  function numCardOpt(val, accent = '#1E293B') {
    const str = String(val);
    const fs = str.length >= 3 ? 28 : 38;
    return S.svgWrap(
      `<rect x="10" y="10" width="80" height="80" rx="18" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2.5"/>
       <text x="50" y="${str.length >= 3 ? 60 : 64}" text-anchor="middle" font-size="${fs}" font-weight="900" fill="${accent}">${str}</text>`,
      100,
      100
    );
  }

  function wordCardOpt(text, subText = '') {
    const len = text.length;
    const fs = len <= 5 ? 20 : len <= 8 ? 16.5 : len <= 11 ? 13.5 : 11.5;
    if (subText) {
      return S.svgWrap(
        `<rect x="6" y="12" width="88" height="76" rx="14" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2.4"/>
         <text x="50" y="45" text-anchor="middle" font-size="${Math.min(fs, 14.5)}" font-weight="900" fill="#0F172A">${text}</text>
         <line x1="20" y1="53" x2="80" y2="53" stroke="#E2E8F0" stroke-width="1.5"/>
         <text x="50" y="72" text-anchor="middle" font-size="${Math.min(subText.length <= 7 ? 14 : 11.5, 14.5)}" font-weight="800" fill="#4F46E5">${subText}</text>`,
        100,
        100
      );
    }
    return S.svgWrap(
      `<rect x="6" y="16" width="88" height="68" rx="15" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2.4"/>
       <text x="50" y="56" text-anchor="middle" font-size="${fs}" font-weight="900" fill="#0F172A">${text}</text>`,
      100,
      100
    );
  }

  // Özel resfebe ikonları (kısa heceli net Türkçe nesneler)
  function renderResfebeIcon(kind, cx = 50, cy = 50, scale = 1) {
    // Mevcut svg-lib ikonlarını doğrudan kullanabildiklerimiz:
    if (kind === 'ari') return S.renderIcon('bee', cx, cy, scale);
    if (kind === 'ay') return S.renderIcon('moon', cx, cy, scale);
    if (kind === 'top') return S.renderIcon('ball', cx, cy, scale);
    if (kind === 'gül') return S.renderIcon('flower', cx, cy, scale);

    let inner = '';
    const st = '#1E293B';
    switch (kind) {
      case 'ev':
        inner = `
          <polygon points="50,14 16,46 84,46" fill="#EF4444" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
          <rect x="24" y="46" width="52" height="38" rx="3" fill="#FEF3C7" stroke="${st}" stroke-width="3"/>
          <rect x="42" y="60" width="16" height="24" rx="2" fill="#92400E" stroke="${st}" stroke-width="2.4"/>
          <rect x="29" y="54" width="10" height="10" fill="#38BDF8" stroke="${st}" stroke-width="2"/>
          <rect x="61" y="54" width="10" height="10" fill="#38BDF8" stroke="${st}" stroke-width="2"/>
        `;
        break;
      case 'el':
        inner = `
          <path d="M32 54 V26 a4 4 0 0 1 8 0 V44 V18 a4 4 0 0 1 8 0 V44 V20 a4 4 0 0 1 8 0 V44 V28 a4 4 0 0 1 8 0 V58 C64 74 58 84 46 84 C34 84 26 74 22 60 L18 46 a4 4 0 0 1 7 -3 L32 54 Z"
            fill="#FDBA74" stroke="${st}" stroke-width="2.8" stroke-linejoin="round"/>
        `;
        break;
      case 'fil':
        inner = `
          <ellipse cx="46" cy="54" rx="24" ry="18" fill="#94A3B8" stroke="${st}" stroke-width="2.8"/>
          <circle cx="68" cy="46" r="14" fill="#94A3B8" stroke="${st}" stroke-width="2.8"/>
          <ellipse cx="59" cy="44" rx="9" ry="12" fill="#CBD5E1" stroke="${st}" stroke-width="2.4"/>
          <path d="M80 48 Q88 58 82 70 Q79 73 75 68" fill="none" stroke="#94A3B8" stroke-width="7" stroke-linecap="round"/>
          <path d="M80 48 Q88 58 82 70 Q79 73 75 68" fill="none" stroke="${st}" stroke-width="2.4" stroke-linecap="round"/>
          <rect x="28" y="66" width="9" height="16" rx="3" fill="#94A3B8" stroke="${st}" stroke-width="2.5"/>
          <rect x="52" y="66" width="9" height="16" rx="3" fill="#94A3B8" stroke="${st}" stroke-width="2.5"/>
          <circle cx="72" cy="42" r="2.5" fill="${st}"/>
        `;
        break;
      case 'göz':
        inner = `
          <path d="M12 50 Q50 18 88 50 Q50 82 12 50 Z" fill="#FFFFFF" stroke="${st}" stroke-width="3.2" stroke-linejoin="round"/>
          <circle cx="50" cy="50" r="16" fill="#0EA5E9" stroke="${st}" stroke-width="2.8"/>
          <circle cx="50" cy="50" r="7.5" fill="#0F172A"/>
          <circle cx="45" cy="45" r="3" fill="#FFFFFF"/>
        `;
        break;
      case 'at':
        inner = `
          <ellipse cx="44" cy="56" rx="22" ry="13" fill="#B45309" stroke="${st}" stroke-width="2.8"/>
          <path d="M60 48 L72 26 L84 32 L78 44 L66 56 Z" fill="#B45309" stroke="${st}" stroke-width="2.8" stroke-linejoin="round"/>
          <path d="M65 26 L68 18 L73 25" fill="#78350F" stroke="${st}" stroke-width="2.2"/>
          <rect x="28" y="64" width="7" height="20" rx="2.5" fill="#92400E" stroke="${st}" stroke-width="2.3"/>
          <rect x="54" y="64" width="7" height="20" rx="2.5" fill="#92400E" stroke="${st}" stroke-width="2.3"/>
          <path d="M22 52 Q12 58 14 70" fill="none" stroke="#451A03" stroke-width="4.5" stroke-linecap="round"/>
          <circle cx="75" cy="33" r="2.2" fill="#FFFFFF"/>
        `;
        break;
      case 'ok':
        inner = `
          <line x1="18" y1="78" x2="76" y2="22" stroke="#92400E" stroke-width="5" stroke-linecap="round"/>
          <polygon points="84,14 64,20 78,34" fill="#EF4444" stroke="${st}" stroke-width="2.5" stroke-linejoin="round"/>
          <polygon points="18,78 12,64 26,70" fill="#F59E0B" stroke="${st}" stroke-width="2"/>
          <polygon points="18,78 32,84 26,70" fill="#F59E0B" stroke="${st}" stroke-width="2"/>
        `;
        break;
      case 'bal':
        inner = `
          <rect x="26" y="34" width="48" height="46" rx="14" fill="#F59E0B" stroke="${st}" stroke-width="3"/>
          <rect x="30" y="20" width="40" height="14" rx="5" fill="#EF4444" stroke="${st}" stroke-width="2.8"/>
          <path d="M28 46 Q40 54 50 46 Q60 54 72 46" fill="none" stroke="#FDE047" stroke-width="4" stroke-linecap="round"/>
          <polygon points="50,56 58,61 58,70 50,75 42,70 42,61" fill="#FEF3C7" stroke="#92400E" stroke-width="2"/>
        `;
        break;
      case 'taş':
        inner = `
          <polygon points="18,72 26,38 52,26 78,42 84,72" fill="#94A3B8" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
          <polygon points="26,38 52,26 56,54 18,72" fill="#CBD5E1" stroke="${st}" stroke-width="2.2" stroke-linejoin="round"/>
        `;
        break;
      case 'yol':
        inner = `
          <polygon points="36,16 64,16 84,84 16,84" fill="#475569" stroke="${st}" stroke-width="2.8" stroke-linejoin="round"/>
          <line x1="50" y1="22" x2="50" y2="34" stroke="#FDE047" stroke-width="4" stroke-linecap="round"/>
          <line x1="50" y1="44" x2="50" y2="58" stroke="#FDE047" stroke-width="4.5" stroke-linecap="round"/>
          <line x1="50" y1="68" x2="50" y2="80" stroke="#FDE047" stroke-width="5" stroke-linecap="round"/>
        `;
        break;
      default:
        return S.renderIcon('star_obj', cx, cy, scale);
    }
    return `<g transform="translate(${cx - 50 * scale} ${cy - 50 * scale}) scale(${scale})">${inner}</g>`;
  }

  // =========================================================================
  // 1. KÜP AÇILIMI — AİLE A: GEÇERLİ / GEÇERSİZ KÜP AÇILIMI (MEB 2015 2.&3.Sınıf)
  // =========================================================================
  const VALID_CUBE_NETS = [
    // 1-4-1 ailesi (6 farklı)
    [[0, 0], [1, 0], [1, 1], [1, 2], [1, 3], [2, 0]],
    [[0, 0], [1, 0], [1, 1], [1, 2], [1, 3], [2, 1]],
    [[0, 0], [1, 0], [1, 1], [1, 2], [1, 3], [2, 2]],
    [[0, 0], [1, 0], [1, 1], [1, 2], [1, 3], [2, 3]],
    [[0, 1], [1, 0], [1, 1], [1, 2], [1, 3], [2, 1]],
    [[0, 1], [1, 0], [1, 1], [1, 2], [1, 3], [2, 2]],
    // 2-3-1 ailesi (3 farklı)
    [[0, 0], [0, 1], [1, 1], [1, 2], [1, 3], [2, 1]],
    [[0, 0], [0, 1], [1, 1], [1, 2], [1, 3], [2, 2]],
    [[0, 0], [0, 1], [1, 1], [1, 2], [1, 3], [2, 3]],
    // 2-2-2 merdiven & 3-3 ailesi
    [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2], [2, 3]],
    [[0, 0], [0, 1], [0, 2], [1, 2], [1, 3], [1, 4]],
  ];

  // Matematiksel olarak küp oluşturamayan 6-kareli bağlantılı şekiller (çakışan yüzler!)
  const INVALID_CUBE_NETS = [
    // Aynı tarafa 2 kanatlı (kapak üst üste biner!)
    [[0, 0], [0, 2], [1, 0], [1, 1], [1, 2], [1, 3]],
    [[0, 0], [0, 1], [1, 0], [1, 1], [1, 2], [1, 3]],
    [[0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [1, 3]],
    [[0, 0], [0, 3], [1, 0], [1, 1], [1, 2], [1, 3]],
    // 2x3 blok & 2x2 köşe çakışması
    [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]],
    [[0, 0], [0, 1], [1, 0], [1, 1], [1, 2], [2, 2]],
    // 5'li düz şerit + 1 kanat
    [[0, 1], [1, 0], [1, 1], [1, 2], [1, 3], [1, 4]],
    // U-halka (çakışan kapaklar)
    [[0, 0], [1, 0], [1, 1], [1, 2], [0, 2], [2, 1]],
  ];

  function transformCells(cells, rotCount, flipX) {
    let pts = cells.map(([r, c]) => [r, c]);
    if (flipX) pts = pts.map(([r, c]) => [r, -c]);
    for (let i = 0; i < rotCount; i++) {
      pts = pts.map(([r, c]) => [c, -r]);
    }
    const minR = Math.min(...pts.map((p) => p[0]));
    const minC = Math.min(...pts.map((p) => p[1]));
    return pts.map(([r, c]) => [r - minR, c - minC]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  }

  function cellsSig(cells) {
    return cells.map(([r, c]) => `${r},${c}`).join('|');
  }

  function renderNetThumb(cells, fillCol = '#EFF6FF', strokeCol = '#1E293B') {
    const maxR = Math.max(...cells.map((p) => p[0])) + 1;
    const maxC = Math.max(...cells.map((p) => p[1])) + 1;
    const cellSz = Math.min(20, Math.floor(80 / Math.max(maxR, maxC)));
    const w = maxC * cellSz;
    const h = maxR * cellSz;
    const ox = (100 - w) / 2;
    const oy = (100 - h) / 2;
    let g = '';
    cells.forEach(([r, c]) => {
      g += `<rect x="${(ox + c * cellSz).toFixed(1)}" y="${(oy + r * cellSz).toFixed(1)}" width="${cellSz}" height="${cellSz}" fill="${fillCol}" stroke="${strokeCol}" stroke-width="2.1"/>`;
    });
    return S.svgWrap(g, 100, 100);
  }

  function genExamCubeNetValidity(level) {
    const askValid = level <= 3; // 1. sınıf: hangisi KÜP OLUR? 2-3. sınıf: hangisi AÇILIMI DEĞİLDİR?
    const fillHex = R.pick(['#DBEAFE', '#FEF3C7', '#FCE7F3', '#D1FAE5', '#E0E7FF']);

    const pickNet = (pool, allowHard) => {
      const subset = allowHard ? pool : pool.slice(0, Math.min(6, pool.length));
      const base = R.pick(subset);
      return transformCells(base, R.int(0, 3), Math.random() < 0.5);
    };

    const usedSigs = new Set();
    const getUniqueFrom = (pool, count, allowHard) => {
      const out = [];
      for (let t = 0; t < 80 && out.length < count; t++) {
        const net = pickNet(pool, allowHard);
        const sig = cellsSig(net);
        if (!usedSigs.has(sig)) {
          usedSigs.add(sig);
          out.push({ sig, svg: renderNetThumb(net, fillHex) });
        }
      }
      return out;
    };

    const allowHard = level >= 6;
    const correctItem = askValid ? getUniqueFrom(VALID_CUBE_NETS, 1, allowHard)[0] : getUniqueFrom(INVALID_CUBE_NETS, 1, true)[0];
    const distractors = askValid ? getUniqueFrom(INVALID_CUBE_NETS, 3, true) : getUniqueFrom(VALID_CUBE_NETS, 3, allowHard);

    // 3B referans küp çizimi
    const stim =
      S.renderIsoCubes([[0, 0, 0]], { tileW: 36, tileH: 18, cubeH: 34, topColor: fillHex, leftColor: '#94A3B8', rightColor: '#64748B' }) +
      `<text x="150" y="128" text-anchor="middle" font-size="13" font-weight="800" fill="#475569">${askValid ? '6 yüzlü tam küp oluşturacak açılım hangisi?' : 'Katlandığında küp OLMAYAN açılım hangisi?'}</text>`;

    const stimulusSvg = S.svgWrap(
      `<g transform="translate(88 -6) scale(0.9)">${S.renderIsoCubes([[0, 0, 0]], { tileW: 34, tileH: 17, cubeH: 32, topColor: '#60A5FA', leftColor: '#3B82F6', rightColor: '#1D4ED8' })}</g>
       <text x="150" y="114" text-anchor="middle" font-size="13.5" font-weight="800" fill="#334155">${askValid ? 'Kapanınca TAM KÜP olan açılımı bul!' : 'Küpün açılımı OLMAYAN şekli bul!'}</text>`,
      300,
      128
    );

    const built = S.buildOptions(correctItem, distractors);
    const prompt = askValid
      ? 'Aşağıdaki açılımlardan hangisi katlandığında TAM BİR KÜP oluşturur?'
      : 'Aşağıdakilerden hangisi bir küpün açılımı DEĞİLDİR?';
    return {
      domain: 'kup_acilimi',
      level,
      prompt,
      speech: prompt,
      stimulusSvg,
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Düz sıradaki 4 karenin iki yanında birer kapak olmalıdır. İki kapak aynı taraftaysa veya 2×2 kare bloğu varsa yüzler üst üste biner!',
      explanation: askValid
        ? 'Doğru seçenekteki 6 kare katlandığında hiçbir yüz çakışmadan tam bir küp oluşturur.'
        : 'Diğer 3 şekil gerçek küp açılımıdır; doğru seçenekteki kareler katlandığında aynı yüz üst üste bindiği için küp oluşturamaz.',
    };
  }

  // =========================================================================
  // 1B. KÜP AÇILIMI — AİLE B: DÖNEN 3B KÜPÜN ALT YÜZÜ (MEB 2015 3. Sınıf #11)
  // =========================================================================
  function drawLabeledIsoDie(ox, oy, topTxt, leftTxt, rightTxt, showBottomQ = false) {
    // 3 visible faces of a crisp isometric cube centered at (ox+42, oy+44)
    const cx = ox + 42, cy = oy + 42;
    const dx = 30, dy = 16, h = 32;
    const pTop = `${cx},${cy - dy * 2} ${cx + dx},${cy - dy} ${cx},${cy} ${cx - dx},${cy - dy}`;
    const pLeft = `${cx - dx},${cy - dy} ${cx},${cy} ${cx},${cy + h} ${cx - dx},${cy + h - dy}`;
    const pRight = `${cx + dx},${cy - dy} ${cx + dx},${cy + h - dy} ${cx},${cy + h} ${cx},${cy}`;
    let g = `
      <polygon points="${pTop}" fill="${showBottomQ ? '#FEF3C7' : '#EFF6FF'}" stroke="#1E293B" stroke-width="2.2" stroke-linejoin="round"/>
      <polygon points="${pLeft}" fill="#FFFFFF" stroke="#1E293B" stroke-width="2.2" stroke-linejoin="round"/>
      <polygon points="${pRight}" fill="#E2E8F0" stroke="#1E293B" stroke-width="2.2" stroke-linejoin="round"/>
      <text x="${cx}" y="${cy - dy + 5}" text-anchor="middle" font-size="16" font-weight="900" fill="#1D4ED8">${topTxt}</text>
    `;
    if (leftTxt) {
      g += `<text x="${cx - dx / 2}" y="${cy + h / 2 - 1}" text-anchor="middle" font-size="15" font-weight="900" fill="#0F172A">${leftTxt}</text>`;
    }
    if (rightTxt) {
      g += `<text x="${cx + dx / 2}" y="${cy + h / 2 - 1}" text-anchor="middle" font-size="15" font-weight="900" fill="#334155">${rightTxt}</text>`;
    }
    if (showBottomQ) {
      g += `<path d="M ${cx} ${cy + h + 20} L ${cx} ${cy + h + 5}" stroke="#EF4444" stroke-width="3" stroke-linecap="round"/>
            <polygon points="${cx},${cy + h + 2} ${cx - 5},${cy + h + 10} ${cx + 5},${cy + h + 10}" fill="#EF4444"/>
            <text x="${cx + 16}" y="${cy + h + 20}" font-size="15" font-weight="900" fill="#EF4444">?</text>`;
    }
    return g;
  }

  function genExamRotatedDie(level) {
    // 6 yüz: 1..6 sayıları; üst yüz T sabit, 4 yan yüz sırayla dönüyor, kalan 6. sayı kesinlikle ALT yüz!
    const faces = R.shuffle([1, 2, 3, 4, 5, 6]);
    const topVal = faces[0];
    const sideCycle = [faces[1], faces[2], faces[3], faces[4]];
    const bottomVal = faces[5];

    let stim = '';
    stim += drawLabeledIsoDie(6, 12, topVal, sideCycle[0], sideCycle[1], false);
    stim += drawLabeledIsoDie(94, 12, topVal, sideCycle[1], sideCycle[2], false);
    stim += drawLabeledIsoDie(182, 12, topVal, sideCycle[2], sideCycle[3], false);
    stim += drawLabeledIsoDie(270, 12, topVal, '', '', true);

    const stimulusSvg = S.svgWrap(stim, 360, 114);
    const distractors = R.shuffle(sideCycle).slice(0, 3);
    const built = S.buildOptions(
      { sig: String(bottomVal), svg: numCardOpt(bottomVal, '#1D4ED8') },
      distractors.map((n) => ({ sig: String(n), svg: numCardOpt(n, '#1D4ED8') }))
    );

    const prompt = "Yüzeylerinde 1'den 6'ya kadar sayılar bulunan aynı küpün farklı görünümleri verilmiştir. Son küpün ALT YÜZÜNDEKİ sayı kaçtır?";
    return {
      domain: 'kup_acilimi',
      level,
      prompt,
      speech: "Yüzeylerinde 1'den 6'ya kadar sayılar olan küpün son şekildeki alt yüzünde hangi sayı vardır?",
      stimulusSvg,
      options: built.options,
      correctIndex: built.correctIndex,
      hint: `Üst yüzdeki ${topVal} sayısına komşu olan 4 yan yüzü ilk üç küpten bul! Hiç yan yüzde görünmeyen sayı mutlaka alt yüzdedir.`,
      explanation: `Üstte ${topVal} varken yan yüzlerde sırayla ${sideCycle.join(', ')} görünüyor. 1–6 arasından geriye sadece ${bottomVal} kaldığı için alt yüz ${bottomVal}'tir.`,
    };
  }

  // =========================================================================
  // 2. ŞEKİL ÇEVİRME — DÖNDÜRÜLDÜĞÜNDE ELDE EDİLEMEYEN (MEB 2015 3. Sınıf #2)
  // =========================================================================
  function genExamImpossibleRotation(level) {
    // Kesinlikle kiral (ayna simetrisi olmayan) bileşik geometrik yapı
    const colA = R.pick(S.MAIN_COLORS);
    const colB = R.pick(S.MAIN_COLORS.filter((c) => c !== colA));
    const fillA = S.getColor(colA).fill;
    const fillB = S.getColor(colB).fill;
    const motif = R.int(0, 2);

    function drawChiralBody() {
      if (motif === 0) {
        // Çift çubuklu kafes + sola bakan asimetrik beşgen + köşe işaret noktası (MEB 2015 #2 ilhamı)
        return `
          <line x1="18" y1="22" x2="82" y2="22" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round"/>
          <line x1="18" y1="78" x2="82" y2="78" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round"/>
          <line x1="26" y1="14" x2="26" y2="86" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round"/>
          <line x1="74" y1="14" x2="74" y2="86" stroke="#1E293B" stroke-width="3" stroke-linecap="round"/>
          <polygon points="34,36 62,32 68,52 54,68 34,62" fill="${fillA}" stroke="#1E293B" stroke-width="2.5" stroke-linejoin="round"/>
          <circle cx="62" cy="30" r="6" fill="${fillB}" stroke="#1E293B" stroke-width="2"/>
        `;
      }
      if (motif === 1) {
        // Asimetrik F/bayraklı kule + zıt köşe üçgen
        return `
          <rect x="28" y="18" width="12" height="64" rx="3" fill="${fillA}" stroke="#1E293B" stroke-width="2.5"/>
          <rect x="40" y="18" width="34" height="14" rx="3" fill="${fillA}" stroke="#1E293B" stroke-width="2.5"/>
          <rect x="40" y="42" width="22" height="12" rx="3" fill="${fillB}" stroke="#1E293B" stroke-width="2.5"/>
          <polygon points="62,64 78,80 56,80" fill="${fillB}" stroke="#1E293B" stroke-width="2.5" stroke-linejoin="round"/>
        `;
      }
      // Asimetrik kanca + çentikli kare
      return `
        <path d="M26 22 H74 V42 H44 V60 H66 V78 H26 Z" fill="${fillA}" stroke="#1E293B" stroke-width="2.8" stroke-linejoin="round"/>
        <circle cx="64" cy="32" r="5.5" fill="#FFFFFF" stroke="#1E293B" stroke-width="2"/>
        <polygon points="56,64 76,64 76,82" fill="${fillB}" stroke="#1E293B" stroke-width="2.2" stroke-linejoin="round"/>
      `;
    }

    const baseInner = drawChiralBody();
    const baseRot = R.pick([0, 90, 180, 270]);
    const renderRot = (deg, mirrored) => {
      const tr = mirrored
        ? `translate(50 50) rotate(${deg}) scale(-1 1) translate(-50 -50)`
        : `translate(50 50) rotate(${deg}) translate(-50 -50)`;
      return S.svgWrap(`<g transform="${tr}">${baseInner}</g>`, 100, 100);
    };

    const stimulusSvg = S.svgWrap(
      `<rect x="10" y="10" width="120" height="120" rx="16" fill="#FFFFFF" stroke="#6366F1" stroke-width="3"/>
       <g transform="translate(20 20)">${renderRot(baseRot, false)}</g>`,
      140,
      140
    );

    const otherRots = [0, 90, 180, 270].filter((d) => d !== baseRot);
    const imposterRot = R.pick([0, 90, 180, 270]);

    const built = S.buildOptions(
      { sig: `mirror_${imposterRot}`, svg: renderRot(imposterRot, true) },
      otherRots.map((d) => ({ sig: `rot_${d}`, svg: renderRot(d, false) }))
    );

    const prompt = 'Yukarıdaki şekil DÖNDÜRÜLDÜĞÜNDE aşağıdakilerden hangisi ELDE EDİLEMEZ?';
    return {
      domain: 'sekil_cevirme',
      level,
      prompt,
      speech: 'Yukarıdaki şekil döndürüldüğünde aşağıdakilerden hangisi elde edilemez?',
      stimulusSvg,
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Şekli saat yönünde çeyrek tur döndürdüğünde küçük işaretlerin sağda mı solda mı kaldığına bak! Aynada ters çevrilmiş olan seçenek döndürülerek elde edilemez.',
      explanation: 'Diğer 3 seçenek ana şeklin 90°, 180° veya 270° döndürülmüş halidir; doğru seçenekte şekil aynadaki gibi ters çevrildiği için döndürmeyle oluşamaz.',
    };
  }

  // =========================================================================
  // 3. KATLAMA — ÇAPRAZ (KÖŞEGEN) ÜÇGEN KATLAMA (1. Sınıf BDS #39 / İleri)
  // =========================================================================
  function genExamDiagonalFold(level) {
    // 4x4 ızgarada köşegen katlama (r = c ana köşegenine göre simetri: (r,c) <-> (c,r)!)
    const antiDiag = Math.random() < 0.5; // false: sol-üst->sağ-alt, true: sağ-üst->sol-alt
    const paperCol = R.pick(['#DBEAFE', '#FEF3C7', '#FCE7F3', '#D1FAE5']);
    const holeCol = '#1E293B';

    // Aktif üçgen bölgesi (katlandıktan sonra kalan alt/sağ üçgen; köşegen üstünde olmayan kareler)
    const activeCells = antiDiag
      ? [[1, 3], [2, 2], [2, 3], [3, 1], [3, 2], [3, 3]]
      : [[1, 0], [2, 0], [2, 1], [3, 0], [3, 1], [3, 2]];
    const numPunches = level >= 7 ? 2 : 1;
    const punches = R.sample(activeCells, numPunches);

    const reflectDiag = ([r, c]) => (antiDiag ? [3 - c, 3 - r] : [c, r]);
    const reflectH = ([r, c]) => [r, 3 - c];
    const reflectV = ([r, c]) => [3 - r, c];

    const dedup = (arr) => {
      const m = new Map();
      arr.forEach(([r, c]) => m.set(`${r},${c}`, [r, c]));
      return Array.from(m.values());
    };
    const sigPts = (arr) => arr.map(([r, c]) => `${r},${c}`).sort().join('|');

    const ansPts = dedup([...punches, ...punches.map(reflectDiag)]);
    const wrongSets = [
      dedup([...punches, ...punches.map(reflectH)]),
      dedup([...punches, ...punches.map(reflectV)]),
      dedup([...punches]),
      dedup([...punches, ...punches.map(([r, c]) => [3 - r, 3 - c])]),
      dedup([...punches.map(([r, c]) => [(r + 1) % 4, c]), ...punches.map(reflectDiag)]),
    ];

    const renderPaper = (pts, size = 96) => {
      const pad = 8, inner = size - pad * 2, step = inner / 4;
      let g = `<rect x="${pad}" y="${pad}" width="${inner}" height="${inner}" rx="6" fill="${paperCol}" stroke="#334155" stroke-width="2.4"/>`;
      if (antiDiag) {
        g += `<line x1="${size - pad}" y1="${pad}" x2="${pad}" y2="${size - pad}" stroke="#94A3B8" stroke-width="1.6" stroke-dasharray="4 3"/>`;
      } else {
        g += `<line x1="${pad}" y1="${pad}" x2="${size - pad}" y2="${size - pad}" stroke="#94A3B8" stroke-width="1.6" stroke-dasharray="4 3"/>`;
      }
      pts.forEach(([r, c]) => {
        g += `<circle cx="${(pad + (c + 0.5) * step).toFixed(1)}" cy="${(pad + (r + 0.5) * step).toFixed(1)}" r="${(step * 0.3).toFixed(1)}" fill="${holeCol}"/>`;
      });
      return S.svgWrap(g, size, size);
    };

    // Adım 1: Köşegen katlama oku, Adım 2: Katlı üçgende delikler, Adım 3: ?
    const bx = 76, step = bx / 4;
    let stim = '';
    // Step 1
    stim += `<rect x="12" y="16" width="${bx}" height="${bx}" rx="5" fill="${paperCol}" stroke="#334155" stroke-width="2.4"/>`;
    if (antiDiag) {
      stim += `<line x1="${12 + bx}" y1="16" x2="12" y2="${16 + bx}" stroke="#EF4444" stroke-width="2.4" stroke-dasharray="5 3"/>`;
      stim += `<path d="M 26 30 Q 48 30 68 68" fill="none" stroke="#EF4444" stroke-width="3.2" stroke-linecap="round"/>`;
      stim += `<polygon points="73,74 62,69 71,61" fill="#EF4444"/>`;
    } else {
      stim += `<line x1="12" y1="16" x2="${12 + bx}" y2="${16 + bx}" stroke="#EF4444" stroke-width="2.4" stroke-dasharray="5 3"/>`;
      stim += `<path d="M 74 30 Q 52 30 32 68" fill="none" stroke="#EF4444" stroke-width="3.2" stroke-linecap="round"/>`;
      stim += `<polygon points="27,74 38,69 29,61" fill="#EF4444"/>`;
    }
    stim += `<text x="103" y="60" text-anchor="middle" font-size="22" font-weight="900" fill="#64748B">→</text>`;

    // Step 2: Folded triangle with punches
    const s2x = 120, s2y = 16;
    stim += `<rect x="${s2x}" y="${s2y}" width="${bx}" height="${bx}" rx="5" fill="none" stroke="#CBD5E1" stroke-width="1.6" stroke-dasharray="4 3"/>`;
    const triPts = antiDiag
      ? `${s2x + bx},${s2y} ${s2x + bx},${s2y + bx} ${s2x},${s2y + bx}`
      : `${s2x},${s2y} ${s2x},${s2y + bx} ${s2x + bx},${s2y + bx}`;
    stim += `<polygon points="${triPts}" fill="${paperCol}" stroke="#334155" stroke-width="2.5" stroke-linejoin="round"/>`;
    punches.forEach(([r, c]) => {
      stim += `<circle cx="${(s2x + (c + 0.5) * step).toFixed(1)}" cy="${(s2y + (r + 0.5) * step).toFixed(1)}" r="${(step * 0.28).toFixed(1)}" fill="${holeCol}"/>`;
    });

    stim += `<text x="211" y="60" text-anchor="middle" font-size="22" font-weight="900" fill="#64748B">→</text>`;
    stim += `<rect x="226" y="16" width="${bx}" height="${bx}" rx="8" fill="#EEF2FF" stroke="#6366F1" stroke-width="2.8" stroke-dasharray="6 4"/>`;
    stim += `<text x="${226 + bx / 2}" y="64" text-anchor="middle" font-size="30" font-weight="900" fill="#4F46E5">?</text>`;

    const built = S.buildOptions(
      { sig: sigPts(ansPts), svg: renderPaper(ansPts) },
      wrongSets.map((pts) => ({ sig: sigPts(pts), svg: renderPaper(pts) }))
    );

    const prompt = 'Kare kağıt köşegenden üçgen olacak şekilde katlanıp deliniyor. Kağıt açıldığında nasıl görünür?';
    return {
      domain: 'katlama',
      level,
      prompt,
      speech: prompt,
      stimulusSvg: S.svgWrap(stim, 314, 108),
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Kırmızı kesikli köşegen çizgisini bir ayna gibi düşün! Her delik köşegenin tam karşı tarafında eşit uzaklıkta bir ikiz delik oluşturur.',
      explanation: 'Kağıt köşegen boyunca açıldığında her delik köşegen çizgisine göre çapraz simetrisinde bir eş delik daha oluşturur.',
    };
  }

  // =========================================================================
  // 4. PERSPEKTİF — RENKLİ HALKA / DİSK KULESİ KUŞ BAKIŞI (1. Sınıf BDS #55–59)
  // =========================================================================
  function genExamConcentricTopView(level) {
    const count = level <= 3 ? 3 : level <= 6 ? 4 : 5;
    const cols = R.sample(S.MAIN_COLORS, count);
    // Genişlik dizilimi (alttan üste): L1–4 piramit (hepsi görünür), L5+ 1 gizli dar disk!
    let radii = []; // index 0 = en alt, index count-1 = en üst
    const baseRadii = count === 3 ? [42, 28, 15] : count === 4 ? [44, 33, 22, 12] : [45, 36, 27, 18, 10];
    if (level <= 4) {
      radii = [...baseRadii];
    } else {
      // 1 orta/alt diski üsttekinden daha dar yap -> üstten bakınca GİZLENİR!
      radii = [...baseRadii];
      const hideIdx = R.int(0, count - 2);
      radii[hideIdx] = Math.max(8, radii[hideIdx + 1] - 5);
    }

    // Üstten görünümde hangi diskler görünür? (üstteki max yarıçaptan KESİNLİKLE büyük olanlar!)
    const visible = []; // en dıştan (en alttan) en içe (en üste)
    let maxAbove = 0;
    const visibleFromTop = [];
    for (let i = count - 1; i >= 0; i--) {
      if (radii[i] > maxAbove) {
        visibleFromTop.push({ col: cols[i], r: radii[i], idx: i });
        maxAbove = radii[i];
      }
    }
    // Çizim sırası: en büyük (dış) -> en küçük (iç)
    const drawOrder = [...visibleFromTop].reverse();

    const renderTopDiscs = (list) => {
      // Eşit aralıklı net halkalar çiz (renk sırasını netleştirmek için gerçek yarıçapları orantıla)
      let g = `<rect x="4" y="4" width="92" height="92" rx="14" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>`;
      list.forEach((item) => {
        g += `<circle cx="50" cy="50" r="${item.r}" fill="${S.getColor(item.col).fill}" stroke="#1E293B" stroke-width="2.2"/>`;
      });
      return S.svgWrap(g, 100, 100);
    };

    const sigList = (list) => list.map((x) => `${x.col}_${x.r}`).join('|');

    // Yandan görünüm uyaranı (üst üste dizili renkli diskler + üstten bakan göz oku)
    const discH = count >= 5 ? 18 : 22;
    const baseY = 128;
    let stim = `<rect x="30" y="${baseY}" width="180" height="8" rx="4" fill="#94A3B8" stroke="#334155" stroke-width="1.8"/>`;
    for (let i = 0; i < count; i++) {
      const w = radii[i] * 3.1;
      const y = baseY - (i + 1) * discH;
      stim += `<rect x="${(120 - w / 2).toFixed(1)}" y="${y}" width="${w.toFixed(1)}" height="${discH - 2}" rx="9" fill="${S.getColor(cols[i]).fill}" stroke="#1E293B" stroke-width="2.2"/>`;
    }
    const topY = baseY - count * discH;
    stim += `<line x1="120" y1="6" x2="120" y2="${Math.max(20, topY - 8)}" stroke="#4F46E5" stroke-width="3.2" stroke-linecap="round"/>`;
    stim += `<polygon points="120,${Math.max(26, topY - 3)} 114,${Math.max(18, topY - 12)} 126,${Math.max(18, topY - 12)}" fill="#4F46E5"/>`;

    const distractors = [];
    // Yanıltıcı 1: Renk sırası ters
    if (drawOrder.length >= 2) {
      const revCols = [...drawOrder].map((x) => x.col).reverse();
      distractors.push(drawOrder.map((x, idx) => ({ col: revCols[idx], r: x.r })));
    }
    // Yanıltıcı 2: İki komşu renk yer değişmiş
    if (drawOrder.length >= 2) {
      const sw = drawOrder.map((x) => ({ ...x }));
      const tmp = sw[0].col;
      sw[0].col = sw[1].col;
      sw[1].col = tmp;
      distractors.push(sw);
    }
    // Yanıltıcı 3: Son iki halka yer değişmiş VEYA gizli halka yanlışlıkla gösterilmiş
    if (drawOrder.length < count) {
      // Tüm diskleri (gizlenen dahil!) göstermek en güçlü BİLSEM çeldiricisi!
      const allSorted = cols.map((col, i) => ({ col, r: baseRadii[i] }));
      distractors.push(allSorted);
    }
    if (drawOrder.length >= 3) {
      const sw2 = drawOrder.map((x) => ({ ...x }));
      const n = sw2.length;
      const tmp = sw2[n - 1].col;
      sw2[n - 1].col = sw2[n - 2].col;
      sw2[n - 2].col = tmp;
      distractors.push(sw2);
    }
    // Yedek çeldirici: farklı renk değişimi
    const extraCol = R.pick(S.MAIN_COLORS.filter((c) => !cols.includes(c)));
    distractors.push(drawOrder.map((x, i) => (i === 0 ? { col: extraCol, r: x.r } : x)));

    const built = S.buildOptions(
      { sig: sigList(drawOrder), svg: renderTopDiscs(drawOrder) },
      distractors.map((d) => ({ sig: sigList(d), svg: renderTopDiscs(d) }))
    );

    const hasHidden = drawOrder.length < count;
    const prompt = 'Üst üste konulmuş bu renkli halkalara TAM ÜSTTEN (kuş bakışı) bakıldığında hangisi görünür?';
    return {
      domain: 'perspektif',
      level,
      prompt,
      speech: prompt,
      stimulusSvg: S.svgWrap(stim, 240, 142),
      options: built.options,
      correctIndex: built.correctIndex,
      hint: hasHidden
        ? 'En üstteki renk en ortada görünür. Dikkat: Kendisinden daha geniş bir halkanın altında kalan dar halka üstten bakınca GİZLENİR!'
        : 'En üstteki küçük halka tam ortada, en alttaki geniş halka ise en dışta görünür!',
      explanation: hasHidden
        ? `Üstten bakıldığında yalnızca kendisinden üstte daha geniş halka bulunmayan ${drawOrder.length} halka görünür; dar olan alttaki halka gizlenir.`
        : 'En geniş halka en dış çember, en üstteki en küçük halka ise tam merkez daire olarak görünür.',
    };
  }

  // =========================================================================
  // 5A. PARÇA BÜTÜN — POLYOMİNO KARE TAMAMLAMA (MEB 2015 2. Sınıf #8 & 3. Sınıf #1)
  // =========================================================================
  // %100 doğrulanmış, birbirinden tamamen farklı bağlantılı 3x3 iki parçalı bölünmeler (döndürme eşdeğeri yok!)
  const VERIFIED_3X3_PAIRS = [
    // 1) 6'lı merdiven + 3'lü L
    [[[0, 0], [1, 0], [1, 1], [2, 0], [2, 1], [2, 2]], [[0, 1], [0, 2], [1, 2]]],
    // 2) 5'li büyük L + 2x2 kare
    [[[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]], [[0, 1], [0, 2], [1, 1], [1, 2]]],
    // 3) 4'lü T + 5'li U
    [[[0, 0], [0, 1], [0, 2], [1, 1]], [[1, 0], [2, 0], [2, 1], [2, 2], [1, 2]]],
    // 4) 5'li P-şekli + 4'lü ters L
    [[[0, 0], [0, 1], [1, 0], [1, 1], [2, 0]], [[0, 2], [1, 2], [2, 2], [2, 1]]],
    // 5) 2x3 dikdörtgen (6) + 1x3 çubuk (3)
    [[[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]], [[2, 0], [2, 1], [2, 2]]],
    // 6) 6'lı kanca + 3'lü L
    [[[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [2, 1]], [[1, 0], [1, 1], [2, 0]]],
  ];

  // 3x3 kare oluşturamayan bağlantılı çiftler (aynı toplam 9 kare ama fiziksel olarak 3x3'e SIĞMAZ veya kilitlenmez!)
  const IMPOSSIBLE_3X3_PAIRS = [
    // 1x4 çubuk (uzunluğu 4 > 3! Asla 3x3 kareye sığmaz!) + 5'li parça
    [[[0, 0], [0, 1], [0, 2], [0, 3]], [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2]]],
    // İki adet 5+4 ama 1x4 uzunluklu L
    [[[0, 0], [1, 0], [2, 0], [3, 0], [3, 1]], [[0, 0], [0, 1], [1, 0], [1, 1]]],
    // İki adet T-tetromino + 1 kare değil, iki adet 5'li (alan=10 != 9, ama görsel olarak çok yakın!)
    [[[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]], [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2]]],
    // 2x2 blok + 2x2 blok + çıkıntı (iki 2x2 blok 3x3'e sığmaz!)
    [[[0, 0], [0, 1], [1, 0], [1, 1], [1, 2]], [[0, 0], [0, 1], [1, 0], [1, 1]]],
  ];

  function drawPolyPairThumb(p1Raw, p2Raw, fill1, fill2) {
    const p1 = transformCells(p1Raw, R.int(0, 3), false);
    const p2 = transformCells(p2Raw, R.int(0, 3), false);
    const c1 = Math.max(...p1.map((x) => x[1])) + 1;
    const r1 = Math.max(...p1.map((x) => x[0])) + 1;
    const c2 = Math.max(...p2.map((x) => x[1])) + 1;
    const r2 = Math.max(...p2.map((x) => x[0])) + 1;
    const cell = Math.min(13, Math.floor(84 / (c1 + c2 + 1)), Math.floor(74 / Math.max(r1, r2)));
    const totalW = (c1 + c2 + 1) * cell;
    const ox1 = (100 - totalW) / 2;
    const oy1 = (100 - r1 * cell) / 2;
    const ox2 = ox1 + (c1 + 1) * cell;
    const oy2 = (100 - r2 * cell) / 2;

    let g = `<rect x="4" y="4" width="92" height="92" rx="12" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1.8"/>`;
    p1.forEach(([r, c]) => {
      g += `<rect x="${(ox1 + c * cell).toFixed(1)}" y="${(oy1 + r * cell).toFixed(1)}" width="${cell}" height="${cell}" fill="${fill1}" stroke="#1E293B" stroke-width="1.8"/>`;
    });
    p2.forEach(([r, c]) => {
      g += `<rect x="${(ox2 + c * cell).toFixed(1)}" y="${(oy2 + r * cell).toFixed(1)}" width="${cell}" height="${cell}" fill="${fill2}" stroke="#1E293B" stroke-width="1.8"/>`;
    });
    return S.svgWrap(g, 100, 100);
  }

  function genExamPolyominoSquare(level) {
    const col1 = S.getColor(R.pick(S.MAIN_COLORS)).fill;
    const col2 = '#FDE047';
    const validSample = R.sample(VERIFIED_3X3_PAIRS, 3);
    const badPair = R.pick(IMPOSSIBLE_3X3_PAIRS);

    // 3x3 hedef kare gösterimi
    let gridSvg = '';
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        gridSvg += `<rect x="${114 + c * 24}" y="${16 + r * 24}" width="24" height="24" fill="#EEF2FF" stroke="#4F46E5" stroke-width="2" stroke-dasharray="3 2"/>`;
      }
    }
    gridSvg += `<rect x="114" y="16" width="72" height="72" fill="none" stroke="#1E293B" stroke-width="3"/>`;
    gridSvg += `<text x="150" y="108" text-anchor="middle" font-size="13" font-weight="800" fill="#334155">3×3 tam kare (9 birim) — parçalar döndürülebilir</text>`;

    const built = S.buildOptions(
      { sig: 'bad_' + cellsSig(badPair[0]) + '_' + cellsSig(badPair[1]), svg: drawPolyPairThumb(badPair[0], badPair[1], col1, col2) },
      validSample.map((pair, i) => ({
        sig: `ok_${i}_${cellsSig(pair[0])}`,
        svg: drawPolyPairThumb(pair[0], pair[1], col1, col2),
      }))
    );

    const prompt = 'Hangi seçenekteki iki parça döndürülerek birleştirildiğinde 3×3 TAM KARE OLUŞTURULAMAZ?';
    return {
      domain: 'parca_butun',
      level,
      prompt,
      speech: prompt,
      stimulusSvg: S.svgWrap(gridSvg, 300, 120),
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Her parçanın toplam kare sayısını (toplam 9 olmalı) ve en uzun kenarının 3 kareyi geçip geçmediğini kontrol et!',
      explanation: 'Diğer 3 seçenekteki iki parça döndürülünce boşluksuz 3×3 kare oluşturur; doğru seçenekteki parçalar 3×3 kareye sığmaz veya tam kapanmaz.',
    };
  }

  // =========================================================================
  // 5B. PARÇA BÜTÜN — İÇ İÇE RENKLİ ÇERÇEVE MOZAİK TAMAMLAMA (1. Sınıf BDS #16)
  // =========================================================================
  function genExamMosaicCutout(level) {
    const rings = level <= 3 ? 4 : 5;
    const cols = R.sample(S.MAIN_COLORS, rings);
    const W = 200, H = 140;
    const stepX = 16, stepY = 12;

    const drawNestedFrame = (clipId, ox, oy, scale = 1) => {
      let rects = '';
      for (let i = 0; i < rings; i++) {
        const x = i * stepX;
        const y = i * stepY;
        const w = W - i * stepX * 2;
        const h = H - i * stepY * 2;
        rects += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${S.getColor(cols[i]).fill}" stroke="#1E293B" stroke-width="2.2"/>`;
      }
      return `<g transform="translate(${ox} ${oy}) scale(${scale})">${rects}</g>`;
    };

    // Sağ alt köşeden (116..200, 72..140) kesilmiş parça!
    const cutX = 114, cutY = 66, cutW = 86, cutH = 74;
    let stim = drawNestedFrame('s', 20, 10, 1);
    stim += `<rect x="${20 + cutX}" y="${10 + cutY}" width="${cutW}" height="${cutH}" fill="#FFFFFF" stroke="#4F46E5" stroke-width="3" stroke-dasharray="5 4"/>`;
    stim += `<text x="${20 + cutX + cutW / 2}" y="${10 + cutY + cutH / 2 + 10}" text-anchor="middle" font-size="28" font-weight="900" fill="#4F46E5">?</text>`;

    const renderPatch = (colList, flipH = false) => {
      const cid = `mc_${R.int(10000, 999999)}`;
      let rects = '';
      for (let i = 0; i < rings; i++) {
        const x = i * stepX;
        const y = i * stepY;
        const w = W - i * stepX * 2;
        const h = H - i * stepY * 2;
        rects += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${S.getColor(colList[i]).fill}" stroke="#1E293B" stroke-width="2.4"/>`;
      }
      const innerTransform = flipH
        ? `translate(${cutW} 0) scale(-1 1) translate(${-cutX} ${-cutY})`
        : `translate(${-cutX} ${-cutY})`;
      return S.svgWrap(
        `<defs><clipPath id="${cid}"><rect x="7" y="13" width="${cutW}" height="${cutH}" rx="4"/></clipPath></defs>
         <g clip-path="url(#${cid})"><g transform="translate(7 13) ${innerTransform}">${rects}</g></g>
         <rect x="7" y="13" width="${cutW}" height="${cutH}" rx="4" fill="none" stroke="#1E293B" stroke-width="2.2"/>`,
        100,
        100
      );
    };

    const swapIdx = (arr, a, b) => {
      const c = [...arr];
      const t = c[a];
      c[a] = c[b];
      c[b] = t;
      return c;
    };

    const d1 = swapIdx(cols, 0, 1);
    const d2 = swapIdx(cols, 1, 2);
    const d3 = swapIdx(cols, rings - 2, rings - 1);

    const built = S.buildOptions(
      { sig: cols.join('_'), svg: renderPatch(cols, false) },
      [
        { sig: d1.join('_'), svg: renderPatch(d1, false) },
        { sig: d2.join('_'), svg: renderPatch(d2, false) },
        { sig: 'flip_' + cols.join('_'), svg: renderPatch(cols, true) },
        { sig: d3.join('_'), svg: renderPatch(d3, false) },
      ]
    );

    const prompt = 'Renkli çerçeve deseninde eksik bırakılan (?) köşeyi hangi parça tam olarak tamamlar?';
    return {
      domain: 'parca_butun',
      level,
      prompt,
      speech: prompt,
      stimulusSvg: S.svgWrap(stim, 240, 160),
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'En dış çerçeveden başlayarak renk sırasını tek tek içe doğru takip et ve köşe dönüş yönüne dikkat et!',
      explanation: 'Dıştan içe doğru çerçeve renklerinin sırası ve sağ-alt köşe birleşimi yalnızca doğru seçenekte tam örtüşmektedir.',
    };
  }

  // =========================================================================
  // 6. GÖRSEL ZEKA — ÇİZGİ KAFESİNDE GİZLİ ŞEKİL (MEB 2015 2. Sınıf #6)
  // =========================================================================
  function genExamEmbeddedFigure(level) {
    // 2x2 kare kafes: (0,0)-(2,2) kare, orta çizgiler (x=1, y=1), iki ana köşegen ve sağ-alt küçük köşegen!
    // Koordinatlar 0..2 birim (çizimde 10..90 px -> scale 40)
    const meshLines = [
      [[0, 0], [2, 0]], [[2, 0], [2, 2]], [[2, 2], [0, 2]], [[0, 2], [0, 0]], // dış kare
      [[1, 0], [1, 2]], [[0, 1], [2, 1]], // orta artı
      [[0, 0], [2, 2]], [[2, 0], [0, 2]], // iki ana köşegen
      [[1, 2], [2, 1]], // sağ-alt orta köşegen
    ];

    // Kesin doğrulanmış, görsel olarak 100% farklı kafes poligonları (her kenar meshLines parçasıdır!):
    const VALID_EMBEDDED_POOL = [
      { id: 'trap_bot', poly: [[1, 1], [2, 1], [2, 2], [0, 2]] },           // alt-sağ dik yamuk (sola eğik)
      { id: 'trap_top', poly: [[0, 0], [2, 0], [1, 1], [0, 1]] },           // üst-sol dik yamuk (sağa eğik)
      { id: 'trap_left', poly: [[0, 0], [1, 1], [1, 2], [0, 2]] },          // sol dikey yamuk
      { id: 'iso_tri_left', poly: [[0, 0], [1, 1], [0, 2]] },               // sol ikizkenar dik üçgen
      { id: 'pent_r', poly: [[0, 0], [2, 0], [2, 1], [1, 2], [0, 2]] },     // kesik köşeli 5-gen
      { id: 'bowtie_tri', poly: [[1, 0], [2, 0], [1, 1]] },                 // sağ-üst dik üçgen
    ];

    // Kafeste HİÇBİR YERDE BULUNMAYAN poligonlar (olmayan açılar/eğimler!):
    const ABSENT_POOL = [
      { id: 'no_hex', poly: [[0.5, 0], [1.5, 0], [2, 1], [1.5, 2], [0.5, 2], [0, 1]] }, // düzgün altıgen (yok!)
      { id: 'no_para', poly: [[0, 0.3], [1.3, 0.3], [2, 1.7], [0.7, 1.7]] },            // eğik paralelkenar (yok!)
      { id: 'no_chevron', poly: [[0, 0], [1.5, 0.4], [2, 1.2], [0.6, 1.8]] },           // kırık beşgen/dörtgen (yok!)
      { id: 'no_notch', poly: [[0, 0], [2, 0], [2, 2], [1.2, 1.4], [0, 2]] },           // çentikli içbükey (yok!)
    ];

    const renderPolyOpt = (poly, strokeCol = '#0F172A') => {
      const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
      const minX = Math.min(...xs), maxX = Math.max(...xs);
      const minY = Math.min(...ys), maxY = Math.max(...ys);
      const span = Math.max(maxX - minX, maxY - minY, 1);
      const sc = 66 / span;
      const ox = (100 - (maxX - minX) * sc) / 2 - minX * sc;
      const oy = (100 - (maxY - minY) * sc) / 2 - minY * sc;
      const ptsStr = poly.map(([x, y]) => `${(ox + x * sc).toFixed(1)},${(oy + y * sc).toFixed(1)}`).join(' ');
      return S.svgWrap(
        `<rect x="4" y="4" width="92" height="92" rx="12" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1.8"/>
         <polygon points="${ptsStr}" fill="#EFF6FF" stroke="${strokeCol}" stroke-width="3" stroke-linejoin="round"/>`,
        100,
        100
      );
    };

    const askPresent = level <= 4;
    let stim = `<rect x="44" y="10" width="132" height="132" rx="4" fill="#FFFFFF" stroke="#0F172A" stroke-width="3"/>`;
    meshLines.forEach(([[x1, y1], [x2, y2]]) => {
      stim += `<line x1="${44 + x1 * 66}" y1="${10 + y1 * 66}" x2="${44 + x2 * 66}" y2="${10 + y2 * 66}" stroke="#0F172A" stroke-width="2.6" stroke-linecap="round"/>`;
    });

    const chosenPresent = R.sample(VALID_EMBEDDED_POOL, askPresent ? 1 : 3);
    const chosenAbsent = R.sample(ABSENT_POOL, askPresent ? 3 : 1);

    const built = askPresent
      ? S.buildOptions(
          { sig: chosenPresent[0].id, svg: renderPolyOpt(chosenPresent[0].poly, '#1D4ED8') },
          chosenAbsent.map((x) => ({ sig: x.id, svg: renderPolyOpt(x.poly, '#1D4ED8') }))
        )
      : S.buildOptions(
          { sig: chosenAbsent[0].id, svg: renderPolyOpt(chosenAbsent[0].poly, '#1D4ED8') },
          chosenPresent.map((x) => ({ sig: x.id, svg: renderPolyOpt(x.poly, '#1D4ED8') }))
        );

    const prompt = askPresent
      ? 'Yukarıdaki çizimin çizgileri içinde aşağıdaki şekillerden hangisi GİZLENMİŞTİR?'
      : 'Yukarıdaki çizimin çizgileri içinde aşağıdaki şekillerden hangisi YOKTUR?';
    return {
      domain: 'gorsel_zeka',
      level,
      prompt,
      speech: prompt,
      stimulusSvg: S.svgWrap(stim, 220, 152),
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Seçeneklerdeki şeklin kenar eğimlerini ve köşelerini ana çizimdeki düz ve çapraz çizgilerin üzerinde gözünle tek tek takip et!',
      explanation: askPresent
        ? 'Doğru seçenekteki şeklin tüm kenarları ana kafesteki çizgiler boyunca birebir yer almaktadır.'
        : 'Diğer 3 şekil ana çizimin içinde birebir bulunur; doğru seçenekteki şeklin kenar eğimleri bu çizimde yoktur.',
    };
  }

  // =========================================================================
  // 7A. MATRİS — ÇİFT NESNELİ 3x3 HAREKET + ÇAKIŞMA (MEB 2016 3.&4.Sınıf #26/#31)
  // =========================================================================
  function genExamDualMoverMatrix(level) {
    // 3x3 matrisin her hücresinde 3x3 küçük ızgara; iki ayrı nesne farklı kuralla hareket eder!
    // Nesne A: içi boş büyük elmas/kare, Nesne B: dolu koyu daire/üçgen (aynı karede çakışınca iç içe görünür!)
    const colA = R.pick(['blue', 'purple', 'green']);
    const colB = R.pick(['red', 'orange', 'pink']);
    const fillA = S.getColor(colA).fill;
    const fillB = S.getColor(colB).fill;

    // 3x3 mini-grid içinde pozisyon (0..8 -> r=Math.floor(p/3), c=p%3)
    const startA = R.int(0, 8);
    const startB = (startA + R.pick([2, 4, 5])) % 9;
    const colStepA = R.pick([1, 2]);
    const rowStepA = R.pick([3, 1]);
    const colStepB = R.pick([2, 4, 8]); // ters veya çapraz hareket!
    const rowStepB = R.pick([1, 2, 6]);

    const posAt = (start, r, c, rStep, cStep) => (start + r * rStep + c * cStep) % 9;

    function renderMiniCell(pA, pB, size = 100) {
      const pad = 8, inner = size - pad * 2, step = inner / 3;
      let g = `<rect x="${pad}" y="${pad}" width="${inner}" height="${inner}" rx="6" fill="#FFFFFF" stroke="#334155" stroke-width="2.2"/>`;
      for (let i = 1; i < 3; i++) {
        g += `<line x1="${pad + i * step}" y1="${pad}" x2="${pad + i * step}" y2="${pad + inner}" stroke="#CBD5E1" stroke-width="1.3"/>`;
        g += `<line x1="${pad}" y1="${pad + i * step}" x2="${pad + inner}" y2="${pad + i * step}" stroke="#CBD5E1" stroke-width="1.3"/>`;
      }
      const cxA = pad + ((pA % 3) + 0.5) * step;
      const cyA = pad + (Math.floor(pA / 3) + 0.5) * step;
      const cxB = pad + ((pB % 3) + 0.5) * step;
      const cyB = pad + (Math.floor(pB / 3) + 0.5) * step;
      const radA = step * 0.4;
      // İçi boş elmas (çakışma halinde içindeki daire net görünsün!)
      g += `<polygon points="${cxA},${cyA - radA} ${cxA + radA},${cyA} ${cxA},${cyA + radA} ${cxA - radA},${cyA}" fill="none" stroke="${fillA}" stroke-width="3.2" stroke-linejoin="round"/>`;
      // Dolu daire
      g += `<circle cx="${cxB}" cy="${cyB}" r="${(step * 0.24).toFixed(1)}" fill="${fillB}" stroke="#1E293B" stroke-width="1.6"/>`;
      return g;
    }

    const cellSz = 78, gap = 8, pad = 10;
    const total = 3 * cellSz + 2 * gap + pad * 2;
    let stim = '';
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const x = pad + c * (cellSz + gap);
        const y = pad + r * (cellSz + gap);
        if (r === 2 && c === 2) {
          stim += `<rect x="${x}" y="${y}" width="${cellSz}" height="${cellSz}" rx="10" fill="#EEF2FF" stroke="#6366F1" stroke-width="3" stroke-dasharray="6 4"/>`;
          stim += `<text x="${x + cellSz / 2}" y="${y + cellSz / 2 + 11}" text-anchor="middle" font-size="30" font-weight="900" fill="#4F46E5">?</text>`;
        } else {
          const pA = posAt(startA, r, c, rowStepA, colStepA);
          const pB = posAt(startB, r, c, rowStepB, colStepB);
          stim += `<g transform="translate(${x} ${y}) scale(${(cellSz / 100).toFixed(3)})">${renderMiniCell(pA, pB, 100)}</g>`;
        }
      }
    }

    const ansA = posAt(startA, 2, 2, rowStepA, colStepA);
    const ansB = posAt(startB, 2, 2, rowStepB, colStepB);

    const wrongPairs = [
      [(ansA + 1) % 9, ansB],
      [ansA, (ansB + 1) % 9],
      [ansB, ansA],
      [(ansA + 3) % 9, (ansB + 2) % 9],
      [(ansA + 8) % 9, ansB],
    ].filter(([a, b]) => !(a === ansA && b === ansB));

    const built = S.buildOptions(
      { sig: `${ansA}_${ansB}`, svg: S.svgWrap(renderMiniCell(ansA, ansB, 100), 100, 100) },
      wrongPairs.map(([a, b]) => ({ sig: `${a}_${b}`, svg: S.svgWrap(renderMiniCell(a, b, 100), 100, 100) }))
    );

    const prompt = 'Tablodaki iki şeklin (elmas ve daire) her adımda nasıl ilerlediğini ayrı ayrı takip et! Soru işareti (?) yerine hangisi gelir?';
    return {
      domain: 'matris',
      level,
      prompt,
      speech: prompt,
      stimulusSvg: S.svgWrap(stim, total, total),
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Önce sadece elmasın soldan sağa kaç kare ilerlediğini bul, sonra sadece dairenin hareketini izle. İkisi aynı kareye gelirse iç içe biner!',
      explanation: 'Elmas ve daire her satırda ve sütunda sabit adım kurallarıyla hareket eder; son kutudaki konumları birleştirildiğinde doğru seçenek elde edilir.',
    };
  }

  // =========================================================================
  // 7B. MATRİS — 3x3 HÜCRE MANTIKSAL OR / AND / XOR (MEB 2016 3.&4.Sınıf #15/#20/#32)
  // =========================================================================
  function genExamBooleanGridMatrix(level) {
    const mode = level <= 6 ? 'OR' : level <= 8 ? R.pick(['OR', 'AND']) : 'XOR';
    const colKey = R.pick(['blue', 'purple', 'green', 'orange', 'pink']);
    const fillHex = S.getColor(colKey).fill;

    function makeRow() {
      for (let t = 0; t < 40; t++) {
        const a = new Set(R.sample([0, 1, 2, 3, 4, 5, 6, 7, 8], R.int(3, 4)));
        const b = new Set(R.sample([0, 1, 2, 3, 4, 5, 6, 7, 8], R.int(3, 4)));
        const c = new Set();
        for (let i = 0; i < 9; i++) {
          const inA = a.has(i), inB = b.has(i);
          if (mode === 'OR' && (inA || inB)) c.add(i);
          if (mode === 'AND' && (inA && inB)) c.add(i);
          if (mode === 'XOR' && (inA !== inB)) c.add(i);
        }
        // Çakışma ve anlamlı çıktı garantisi
        const overlap = [...a].filter((i) => b.has(i)).length;
        if (c.size >= 2 && c.size <= 7 && overlap >= 1 && overlap < Math.min(a.size, b.size)) {
          return [Array.from(a), Array.from(b), Array.from(c)];
        }
      }
      return [[0, 1, 4], [1, 4, 8], mode === 'AND' ? [1, 4] : mode === 'XOR' ? [0, 8] : [0, 1, 4, 8]];
    }

    const rows = [makeRow(), makeRow(), makeRow()];
    const renderMini = (cells, size = 100) => {
      const pad = 8, inner = size - pad * 2, step = inner / 3;
      const set = new Set(cells);
      let g = `<rect x="${pad}" y="${pad}" width="${inner}" height="${inner}" rx="6" fill="#FFFFFF" stroke="#334155" stroke-width="2.2"/>`;
      for (let i = 0; i < 9; i++) {
        const r = Math.floor(i / 3), c = i % 3;
        g += `<rect x="${(pad + c * step).toFixed(1)}" y="${(pad + r * step).toFixed(1)}" width="${step.toFixed(1)}" height="${step.toFixed(1)}" fill="${set.has(i) ? fillHex : '#FFFFFF'}" stroke="#94A3B8" stroke-width="1.4"/>`;
      }
      return g;
    };

    const cellSz = 78, gap = 8, pad = 10;
    const total = 3 * cellSz + 2 * gap + pad * 2;
    let stim = '';
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const x = pad + c * (cellSz + gap);
        const y = pad + r * (cellSz + gap);
        if (r === 2 && c === 2) {
          stim += `<rect x="${x}" y="${y}" width="${cellSz}" height="${cellSz}" rx="10" fill="#EEF2FF" stroke="#6366F1" stroke-width="3" stroke-dasharray="6 4"/>`;
          stim += `<text x="${x + cellSz / 2}" y="${y + cellSz / 2 + 11}" text-anchor="middle" font-size="30" font-weight="900" fill="#4F46E5">?</text>`;
        } else {
          stim += `<g transform="translate(${x} ${y}) scale(${(cellSz / 100).toFixed(3)})">${renderMini(rows[r][c], 100)}</g>`;
        }
      }
    }

    const ans = rows[2][2];
    const sigSet = (arr) => [...arr].sort((a, b) => a - b).join(',');
    const mutate = (base) => {
      const s = new Set(base);
      const flipIdx = R.int(0, 8);
      if (s.has(flipIdx)) s.delete(flipIdx);
      else s.add(flipIdx);
      if (s.size === 0) s.add((flipIdx + 1) % 9);
      return Array.from(s);
    };

    // En güçlü çeldiriciler: diğer mantıksal operatörler + 1 kare kayma
    const a2 = new Set(rows[2][0]), b2 = new Set(rows[2][1]);
    const altOr = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => a2.has(i) || b2.has(i));
    const altXor = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => a2.has(i) !== b2.has(i));
    const altAnd = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => a2.has(i) && b2.has(i));
    const dands = [altOr, altXor, altAnd, mutate(ans), mutate(ans), mutate(ans)].filter((x) => x.length > 0 && sigSet(x) !== sigSet(ans));

    const built = S.buildOptions(
      { sig: sigSet(ans), svg: S.svgWrap(renderMini(ans, 100), 100, 100) },
      dands.map((arr) => ({ sig: sigSet(arr), svg: S.svgWrap(renderMini(arr, 100), 100, 100) }))
    );

    const ruleDesc =
      mode === 'OR'
        ? 'Her satırda 1. ve 2. kutudaki boyalı kareler üst üste birleşerek 3. kutuyu oluşturuyor.'
        : mode === 'AND'
        ? 'Her satırda 1. ve 2. kutuda ORTAK boyalı olan kareler 3. kutuda kalıyor.'
        : 'Her satırda 1. ve 2. kutu üst üste konuyor; aynı yerde ÇAKIŞAN boyalı kareler birbirini siliyor!';

    const prompt = 'Her satırda ilk iki kareli tablo birleşerek üçüncüyü oluşturuyor. Soru işareti (?) yerine hangisi gelmelidir?';
    return {
      domain: 'matris',
      level,
      prompt,
      speech: prompt,
      stimulusSvg: S.svgWrap(stim, total, total),
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'İlk iki satırda 1. ve 2. kutuyu üst üste koyduğunu hayal et: boyalı kareler birleşiyor mu, ortaklar mı kalıyor, yoksa çakışanlar siliniyor mu?',
      explanation: ruleDesc,
    };
  }

  // =========================================================================
  // 8. TERAZİ VE DENGE — SAYISAL AĞIRLIKLI TERAZİ (3. Sınıf Deneme 3 #48–49)
  // =========================================================================
  function genExamNumericBalance(level) {
    const shapes = R.sample(['square', 'circle', 'triangle', 'star', 'hexagon'], 3);
    const colors = R.sample(S.MAIN_COLORS, 3);
    const A = { shape: shapes[0], color: colors[0] };
    const B = { shape: shapes[1], color: colors[1] };
    const C = { shape: shapes[2], color: colors[2] };

    const aVal = R.int(2, level >= 8 ? 8 : 5);
    const bVal = R.pick([2, 3, 4, 5, 6, 7, 8, 9].filter((n) => n !== aVal));
    const cVal = R.pick([1, 2, 3, 4, 5, 6, 7, 8].filter((n) => n !== aVal && n !== bVal));
    const threeScales = level >= 7;

    function drawNumScale(numVal, rightItems, oy) {
      const midX = 132, beamY = oy + 40;
      let g = `
        <polygon points="${midX},${beamY} ${midX - 12},${beamY + 18} ${midX + 12},${beamY + 18}" fill="#64748B" stroke="#1E293B" stroke-width="2"/>
        <line x1="56" y1="${beamY}" x2="208" y2="${beamY}" stroke="#334155" stroke-width="3.6" stroke-linecap="round"/>
        <rect x="24" y="${beamY - 7}" width="72" height="7" rx="3.5" fill="#94A3B8" stroke="#1E293B" stroke-width="1.8"/>
        <rect x="168" y="${beamY - 7}" width="84" height="7" rx="3.5" fill="#94A3B8" stroke="#1E293B" stroke-width="1.8"/>
        <rect x="38" y="${beamY - 36}" width="44" height="29" rx="6" fill="#EEF2FF" stroke="#4F46E5" stroke-width="2.4"/>
        <text x="60" y="${beamY - 15}" text-anchor="middle" font-size="18" font-weight="900" fill="#1E3A8A">${numVal}</text>
      `;
      const n = rightItems.length;
      const sz = n >= 3 ? 22 : 26;
      const totalW = n * sz + (n - 1) * 4;
      const sx = 168 + (84 - totalW) / 2;
      rightItems.forEach((it, idx) => {
        g += S.renderShape({ shape: it.shape, color: it.color, cx: sx + idx * (sz + 4) + sz / 2, cy: beamY - 21, r: sz * 0.44, strokeWidth: 2 });
      });
      return g;
    }

    const aCount = level <= 5 ? 2 : 3;
    let stim = drawNumScale(aVal * aCount, Array(aCount).fill(A), 6);
    stim += drawNumScale(aVal + bVal, [A, B], 74);
    let targetTok = B;
    let ans = bVal;
    let explain = '';

    if (threeScales) {
      stim += drawNumScale(bVal + cVal, [B, C], 142);
      targetTok = C;
      ans = cVal;
      explain = `1. teraziden ilk şekil = ${aVal * aCount} ÷ ${aCount} = ${aVal}. 2. teraziden ikinci şekil = ${aVal + bVal} − ${aVal} = ${bVal}. 3. teraziden aranan şekil = ${bVal + cVal} − ${bVal} = ${cVal}!`;
    } else {
      explain = `1. terazide ${aCount} eş şekil = ${aVal * aCount} olduğuna göre 1 tanesi ${aVal}'dir. 2. terazide ${aVal + bVal} − ${aVal} = ${bVal} bulunur!`;
    }

    const qY = threeScales ? 216 : 150;
    stim += `<rect x="64" y="${qY}" width="136" height="36" rx="10" fill="#FEF3C7" stroke="#F59E0B" stroke-width="2.2"/>`;
    stim += S.renderShape({ shape: targetTok.shape, color: targetTok.color, cx: 96, cy: qY + 18, r: 12, strokeWidth: 2 });
    stim += `<text x="150" y="${qY + 25}" text-anchor="middle" font-size="20" font-weight="900" fill="#B45309">=  ?</text>`;

    const wrongNums = R.shuffle([ans - 3, ans - 2, ans - 1, ans + 1, ans + 2, ans + 3, ans + 4].filter((n) => n >= 1 && n !== ans));
    const built = S.buildOptions(
      { sig: String(ans), svg: numCardOpt(ans, '#0F172A') },
      wrongNums.map((n) => ({ sig: String(n), svg: numCardOpt(n, '#0F172A') }))
    );

    const prompt = 'Dengedeki terazilere göre soru işareti (?) olan şeklin sayı değeri kaçtır?';
    return {
      domain: 'terazi_denge',
      level,
      prompt,
      speech: prompt,
      stimulusSvg: S.svgWrap(stim, 268, qY + 46),
      options: built.options,
      correctIndex: built.correctIndex,
      hint: `Önce en üstteki terazide aynı şekillerin toplamını bölerek bir tanesinin değerini bul, sonra alttaki terazide yerine koy!`,
      explanation: explain,
    };
  }

  // =========================================================================
  // 9A. SAYISAL MANTIK — 4x4 MİNİ SUDOKU (Hazırlık Testi 6 & 7 #8)
  // =========================================================================
  function genExamMiniSudoku(level) {
    // Kanonik 4x4 (2x2 kutulu) Sudoku + rastgele bant/sütun/sembol permütasyonu
    const base = [
      [0, 1, 2, 3],
      [2, 3, 0, 1],
      [1, 0, 3, 2],
      [3, 2, 1, 0],
    ];
    const rowOrder = [
      ...(Math.random() < 0.5 ? [0, 1] : [1, 0]),
      ...(Math.random() < 0.5 ? [2, 3] : [3, 2]),
    ];
    const colOrder = [
      ...(Math.random() < 0.5 ? [0, 1] : [1, 0]),
      ...(Math.random() < 0.5 ? [2, 3] : [3, 2]),
    ];
    const perm = R.shuffle([0, 1, 2, 3]);
    const grid = rowOrder.map((r) => colOrder.map((c) => perm[base[r][c]]));

    const useShapes = level <= 4; // 1-2. sınıf: 4 renkli şekil, 2-3. sınıf: 1..4 rakamları!
    const askSumTwo = !useShapes && level >= 8; // 3. sınıf ileri: ▲ + ● = ? (Test 7 #8!)

    const shapes = R.sample(['circle', 'square', 'triangle', 'star', 'diamond'], 4);
    const colors = R.sample(S.MAIN_COLORS, 4);

    // Gizlenecek hücreleri seç (satır+sütun+kutu ile kesin tek çözümlü bırak: her satırda en fazla 1-2 boş)
    const target1 = [R.int(0, 3), R.int(0, 3)];
    let target2 = null;
    if (askSumTwo) {
      // Farklı satır, farklı sütun, farklı 2x2 kutudan 2. hedef seç
      const cands = [];
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          if (r !== target1[0] && c !== target1[1] && (Math.floor(r / 2) !== Math.floor(target1[0] / 2) || Math.floor(c / 2) !== Math.floor(target1[1] / 2))) {
            cands.push([r, c]);
          }
        }
      }
      target2 = R.pick(cands);
    }

    const hiddenSet = new Set([`${target1[0]},${target1[1]}`]);
    if (target2) hiddenSet.add(`${target2[0]},${target2[1]}`);

    // Ek 2-3 boş kare aç ama hedeflerin satırında veya sütununda 3 ipucu kalsın ki çocuk doğrudan tek hamlede veya 2 hamlede kesin çözebilsin!
    const extraBlanks = level <= 3 ? 2 : 3;
    const otherCells = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const k = `${r},${c}`;
        if (hiddenSet.has(k)) continue;
        if (r === target1[0] || c === target1[1]) continue;
        if (target2 && (r === target2[0] || c === target2[1])) continue;
        otherCells.push(k);
      }
    }
    R.sample(otherCells, Math.min(extraBlanks, otherCells.length)).forEach((k) => hiddenSet.add(k));

    const cell = 44, pad = 12, total = 4 * cell + pad * 2;
    let stim = `<rect x="${pad}" y="${pad}" width="${4 * cell}" height="${4 * cell}" rx="6" fill="#FFFFFF" stroke="#0F172A" stroke-width="3"/>`;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const x = pad + c * cell, y = pad + r * cell;
        const k = `${r},${c}`;
        const isT1 = r === target1[0] && c === target1[1];
        const isT2 = target2 && r === target2[0] && c === target2[1];
        const bg = isT1 ? '#FEF3C7' : isT2 ? '#FCE7F3' : '#FFFFFF';
        stim += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${bg}" stroke="#CBD5E1" stroke-width="1.5"/>`;

        if (isT1) {
          stim += askSumTwo
            ? `<text x="${x + cell / 2}" y="${y + cell / 2 + 8}" text-anchor="middle" font-size="22" font-weight="900" fill="#D97706">▲</text>`
            : `<text x="${x + cell / 2}" y="${y + cell / 2 + 9}" text-anchor="middle" font-size="24" font-weight="900" fill="#4F46E5">?</text>`;
        } else if (isT2) {
          stim += `<text x="${x + cell / 2}" y="${y + cell / 2 + 8}" text-anchor="middle" font-size="22" font-weight="900" fill="#DB2777">●</text>`;
        } else if (!hiddenSet.has(k)) {
          const v = grid[r][c];
          if (useShapes) {
            stim += S.renderShape({ shape: shapes[v], color: colors[v], cx: x + cell / 2, cy: y + cell / 2, r: 14, strokeWidth: 2 });
          } else {
            stim += `<text x="${x + cell / 2}" y="${y + cell / 2 + 8}" text-anchor="middle" font-size="22" font-weight="900" fill="#0F172A">${v + 1}</text>`;
          }
        }
      }
    }
    // Kalın 2x2 kutu ayırıcıları
    stim += `<line x1="${pad + 2 * cell}" y1="${pad}" x2="${pad + 2 * cell}" y2="${pad + 4 * cell}" stroke="#0F172A" stroke-width="3"/>`;
    stim += `<line x1="${pad}" y1="${pad + 2 * cell}" x2="${pad + 4 * cell}" y2="${pad + 2 * cell}" stroke="#0F172A" stroke-width="3"/>`;

    const v1 = grid[target1[0]][target1[1]];
    if (useShapes) {
      const built = S.buildOptions(
        { sig: `sh_${v1}`, svg: S.svgWrap(S.renderShape({ shape: shapes[v1], color: colors[v1], r: 32 }), 100, 100) },
        [0, 1, 2, 3].filter((i) => i !== v1).map((i) => ({ sig: `sh_${i}`, svg: S.svgWrap(S.renderShape({ shape: shapes[i], color: colors[i], r: 32 }), 100, 100) }))
      );
      const prompt = '4×4 Mini Sudokuda her satırda, her sütunda ve her kalın 2×2 kutuda 4 farklı şekil 1 kez bulunur. Soru işareti (?) yerine hangisi gelir?';
      return {
        domain: 'sayisal_mantik',
        level,
        prompt,
        speech: prompt,
        stimulusSvg: S.svgWrap(stim, total, total),
        options: built.options,
        correctIndex: built.correctIndex,
        hint: 'Soru işaretinin bulunduğu satır ve sütunda hangi 3 şeklin kullanıldığına bak; eksik olan 4. şekil cevaptır!',
        explanation: 'Her satır ve sütunda 4 farklı şekil birer kez yer aldığı için soru işareti yerine eksik kalan tek şekil gelir.',
      };
    }

    if (askSumTwo) {
      const v2 = grid[target2[0]][target2[1]];
      const ans = (v1 + 1) + (v2 + 1);
      const wrongSums = R.shuffle([2, 3, 4, 5, 6, 7, 8].filter((n) => n !== ans));
      stim += `<text x="${total / 2}" y="${total + 20}" text-anchor="middle" font-size="16" font-weight="900" fill="#1E293B">▲ + ● = ?</text>`;
      const built = S.buildOptions(
        { sig: String(ans), svg: numCardOpt(ans, '#4F46E5') },
        wrongSums.map((n) => ({ sig: String(n), svg: numCardOpt(n, '#4F46E5') }))
      );
      const prompt = "Her satır, sütun ve 2×2 kutuda 1'den 4'e kadar rakamlar birer kez bulunur. ▲ + ● toplamı kaçtır?";
      return {
        domain: 'sayisal_mantik',
        level,
        prompt,
        speech: prompt,
        stimulusSvg: S.svgWrap(stim, total, total + 30),
        options: built.options,
        correctIndex: built.correctIndex,
        hint: 'Önce ▲ kutusunun satır/sütununda eksik olan rakamı, sonra ● kutusunun eksik rakamını bulup ikisini topla!',
        explanation: `Sudokuda ▲ = ${v1 + 1} ve ● = ${v2 + 1} olduğundan toplamları ${v1 + 1} + ${v2 + 1} = ${ans} olur!`,
      };
    }

    const ansNum = v1 + 1;
    const built = S.buildOptions(
      { sig: String(ansNum), svg: numCardOpt(ansNum, '#0F172A') },
      [1, 2, 3, 4].filter((n) => n !== ansNum).map((n) => ({ sig: String(n), svg: numCardOpt(n, '#0F172A') }))
    );
    const prompt = "4×4 Mini Sudokuda her satır, sütun ve 2×2 kutuda 1, 2, 3, 4 rakamları birer kez yer alır. Soru işareti (?) yerine kaç gelmelidir?";
    return {
      domain: 'sayisal_mantik',
      level,
      prompt,
      speech: prompt,
      stimulusSvg: S.svgWrap(stim, total, total),
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Soru işaretinin satırında ve sütununda bulunan rakamları ele; geriye kalan tek rakam cevaptır!',
      explanation: `Satır, sütun ve 2×2 kutu kuralına göre eksik kalan tek rakam ${ansNum}'dir.`,
    };
  }

  // =========================================================================
  // 9B. SAYISAL MANTIK — İKİLİ ATLAMALI SAYI DİZİSİ (MEB 2015 2. Sınıf #2)
  // =========================================================================
  function genExamAlternatingSequence(level) {
    // Örn: 2, 8, 4, 10, 6, 12, ?  (tek sıralar +2, çift sıralar +2 veya farklı artış!)
    const s1 = R.int(1, 7);
    const d1 = R.pick([2, 3, 4]);
    const s2 = s1 + R.pick([4, 5, 6, 7]);
    const d2 = level >= 8 ? R.pick([-2, 3, 4]) : d1;
    const seq = [s1, s2, s1 + d1, s2 + d2, s1 + 2 * d1, s2 + 2 * d2, s1 + 3 * d1];
    const ans = seq[6];

    const col1 = '#2563EB', col2 = '#0D9488';
    const box = 40, gap = 8, pad = 10;
    const totalW = 7 * box + 6 * gap + pad * 2;
    let stim = '';
    seq.forEach((n, i) => {
      const x = pad + i * (box + gap);
      const isQ = i === 6;
      const stroke = isQ ? '#6366F1' : '#334155';
      const fill = isQ ? '#EEF2FF' : '#FFFFFF';
      stim += `<rect x="${x}" y="20" width="${box}" height="${box}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="2.4" ${isQ ? 'stroke-dasharray="4 3"' : ''}/>`;
      stim += `<text x="${x + box / 2}" y="47" text-anchor="middle" font-size="18" font-weight="900" fill="${isQ ? '#4F46E5' : '#0F172A'}">${isQ ? '?' : n}</text>`;
      if (i < 6) stim += `<text x="${x + box + gap / 2}" y="45" text-anchor="middle" font-size="12" font-weight="900" fill="#94A3B8">,</text>`;
    });

    const wrongNums = R.shuffle([ans - 2, ans - 1, ans + 1, ans + 2, seq[5] + d2, seq[5] + 2].filter((n) => n >= 1 && n !== ans));
    const built = S.buildOptions(
      { sig: String(ans), svg: numCardOpt(ans, col1) },
      wrongNums.map((n) => ({ sig: String(n), svg: numCardOpt(n, col1) }))
    );

    const prompt = 'Bu atlamalı sayı örüntüsündeki gizli kuralı bul! Soru işareti (?) yerine hangi sayı gelmelidir?';
    return {
      domain: 'sayisal_mantik',
      level,
      prompt,
      speech: prompt,
      stimulusSvg: S.svgWrap(stim, totalW, 80),
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Bir sayı atlayarak (1., 3., 5. ve 7. sıradaki sayılara) bak! İki ayrı dizi iç içe geçmiş durumda.',
      explanation: `1., 3. ve 5. sayılar (${seq[0]}, ${seq[2]}, ${seq[4]}) her adımda ${d1} artıyor. Bu yüzden 7. sayı ${seq[4]} + ${d1} = ${ans} olur!`,
    };
  }

  // =========================================================================
  // 9C. SAYISAL MANTIK — HARFLİ İŞLEM KRİPTOGRAMI (MEB 2015 2. Sınıf #4)
  // =========================================================================
  function genExamCryptarithm(level) {
    // Örn: P R - R k = diff (borç almalı çıkarma!) -> P + R = ?
    let P = 8, Rdig = 3, k = 4, diff = 49;
    const isSub = level >= 8 || Math.random() < 0.55;
    let stim = '', ans = 0, hint = '', explanation = '';

    if (isSub) {
      for (let t = 0; t < 40; t++) {
        const candR = R.int(1, 7);
        const candK = R.int(candR + 1, 9); // kesin borç alma!
        const candP = R.int(candR + 2, 9);
        if (candP !== candR) {
          P = candP;
          Rdig = candR;
          k = candK;
          diff = (P * 10 + Rdig) - (Rdig * 10 + k);
          break;
        }
      }
      ans = P + Rdig;
      const d1 = Math.floor(diff / 10), d2 = diff % 10;
      stim = `
        <rect x="64" y="8" width="142" height="118" rx="14" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2.4"/>
        <text x="128" y="42" text-anchor="middle" font-size="24" font-weight="900" fill="#2563EB" letter-spacing="8">P R</text>
        <text x="90" y="72" text-anchor="middle" font-size="24" font-weight="900" fill="#EF4444">−</text>
        <text x="128" y="72" text-anchor="middle" font-size="24" font-weight="900" fill="#0F172A" letter-spacing="8">R ${k}</text>
        <line x1="88" y1="82" x2="176" y2="82" stroke="#1E293B" stroke-width="3"/>
        <text x="128" y="110" text-anchor="middle" font-size="24" font-weight="900" fill="#0F172A" letter-spacing="8">${d1} ${d2}</text>
        <text x="135" y="148" text-anchor="middle" font-size="16" font-weight="900" fill="#4F46E5">P + R = ?</text>
      `;
      hint = `Birler basamağında (10 + R) − ${k} = ${d2} işleminden önce R rakamını, sonra onlar basamağından P rakamını bul!`;
      explanation = `Birler basamağından R = ${Rdig} (${10 + Rdig} − ${k} = ${d2}, 1 onluk alındı). Onlar basamağından (P − 1) − ${Rdig} = ${d1} → P = ${P}. Toplam: ${P} + ${Rdig} = ${ans}!`;
    } else {
      // Toplama: A k + B A = sum (A != B, tek çözüm!)
      let A = 4, B = 3, sum = 77;
      for (let t = 0; t < 40; t++) {
        const cA = R.int(2, 7);
        const cK = R.int(1, 9 - cA); // eldesiz temiz toplama
        const cB = R.int(1, 8 - cA);
        if (cA !== cB) {
          A = cA;
          B = cB;
          k = cK;
          sum = (A * 10 + k) + (B * 10 + A);
          break;
        }
      }
      ans = A + B;
      const s1 = Math.floor(sum / 10), s2 = sum % 10;
      stim = `
        <rect x="64" y="8" width="142" height="118" rx="14" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2.4"/>
        <text x="128" y="42" text-anchor="middle" font-size="24" font-weight="900" fill="#2563EB" letter-spacing="8">A ${k}</text>
        <text x="90" y="72" text-anchor="middle" font-size="24" font-weight="900" fill="#10B981">+</text>
        <text x="128" y="72" text-anchor="middle" font-size="24" font-weight="900" fill="#0F172A" letter-spacing="8">B A</text>
        <line x1="88" y1="82" x2="176" y2="82" stroke="#1E293B" stroke-width="3"/>
        <text x="128" y="110" text-anchor="middle" font-size="24" font-weight="900" fill="#0F172A" letter-spacing="8">${s1} ${s2}</text>
        <text x="135" y="148" text-anchor="middle" font-size="16" font-weight="900" fill="#4F46E5">A + B = ?</text>
      `;
      hint = `Birler basamağında ${k} + A = ${s2} işleminden önce A rakamını, sonra onlar basamağından B rakamını bul!`;
      explanation = `Birler basamağından A = ${A} (${k} + ${A} = ${s2}). Onlar basamağından ${A} + B = ${s1} → B = ${B}. Toplam: ${A} + ${B} = ${ans}!`;
    }

    const wrongNums = R.shuffle([ans - 3, ans - 2, ans - 1, ans + 1, ans + 2, ans + 3].filter((n) => n >= 2 && n <= 18 && n !== ans));
    const built = S.buildOptions(
      { sig: String(ans), svg: numCardOpt(ans, '#1E293B') },
      wrongNums.map((n) => ({ sig: String(n), svg: numCardOpt(n, '#1E293B') }))
    );

    const prompt = `Yukarıdaki işlemde her harf farklı bir rakamı gösteriyor. ${isSub ? 'P + R' : 'A + B'} toplamı kaçtır?`;
    return {
      domain: 'sayisal_mantik',
      level,
      prompt,
      speech: prompt,
      stimulusSvg: S.svgWrap(stim, 270, 160),
      options: built.options,
      correctIndex: built.correctIndex,
      hint,
      explanation,
    };
  }

  // =========================================================================
  // 10A. SINIFLAMA — VENN BÖLGE KURALI (1. Sınıf Örnek #3 & Test 1 #5)
  // =========================================================================
  function genExamVennRegion(level) {
    // 4 kesin farklı Venn bölgesi: (daire içi / kare dışı), (kare içi / daire dışı), (ikisinin içi), (ikisinin dışı)
    const regions = [
      { id: 'c_only', label: 'DAİRENİN İÇİNDE ama KARENİN DIŞINDA', dot: [26, 50] },
      { id: 's_only', label: 'KARENİN İÇİNDE ama DAİRENİN DIŞINDA', dot: [76, 50] },
      { id: 'both', label: 'HEM DAİRENİN HEM KARENİN İÇİNDE', dot: [50, 50] },
      { id: 'neither', label: 'İKİSİNİN DE DIŞINDA', dot: [84, 18] },
    ];
    const target = R.pick(regions.slice(0, level <= 2 ? 3 : 4));
    const cCol = '#0EA5E9', sCol = '#EC4899';

    const renderVennOpt = (reg, flipLR) => {
      const cx = flipLR ? 64 : 36;
      const sx = flipLR ? 14 : 42;
      const dx = flipLR ? 100 - reg.dot[0] : reg.dot[0];
      const dy = reg.dot[1];
      return S.svgWrap(
        `<rect x="4" y="4" width="92" height="92" rx="12" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1.8"/>
         <circle cx="${cx}" cy="50" r="26" fill="rgba(14,165,233,0.12)" stroke="${cCol}" stroke-width="2.8"/>
         <rect x="${sx}" y="25" width="44" height="50" rx="4" fill="rgba(236,72,153,0.10)" stroke="${sCol}" stroke-width="2.8"/>
         <circle cx="${dx}" cy="${dy}" r="6.5" fill="#0F172A"/>`,
        100,
        100
      );
    };

    const stim = S.svgWrap(
      `<rect x="8" y="10" width="284" height="84" rx="14" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2.2"/>
       <circle cx="48" cy="40" r="14" fill="rgba(14,165,233,0.15)" stroke="${cCol}" stroke-width="2.5"/>
       <text x="48" y="72" text-anchor="middle" font-size="11.5" font-weight="800" fill="#0369A1">Daire</text>
       <rect x="92" y="26" width="28" height="28" rx="3" fill="rgba(236,72,153,0.15)" stroke="${sCol}" stroke-width="2.5"/>
       <text x="106" y="72" text-anchor="middle" font-size="11.5" font-weight="800" fill="#BE185D">Kare</text>
       <circle cx="160" cy="40" r="7" fill="#0F172A"/>
       <text x="160" y="72" text-anchor="middle" font-size="11.5" font-weight="800" fill="#0F172A">Nokta</text>
       <text x="234" y="46" text-anchor="middle" font-size="12" font-weight="900" fill="#4F46E5">Konumu Bul!</text>
       <text x="234" y="64" text-anchor="middle" font-size="11" font-weight="700" fill="#64748B">İçinde / Dışında</text>`,
      300,
      104
    );

    const others = regions.filter((r) => r.id !== target.id);
    const built = S.buildOptions(
      { sig: target.id, svg: renderVennOpt(target, Math.random() < 0.5) },
      others.map((r) => ({ sig: r.id, svg: renderVennOpt(r, Math.random() < 0.5) }))
    );

    const prompt = `Aşağıdaki şekillerin hangisinde siyah nokta ${target.label} yer almaktadır?`;
    return {
      domain: 'siniflama',
      level,
      prompt,
      speech: prompt,
      stimulusSvg: stim,
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Mavi dairenin sınırını ve pembe karenin sınırını ayrı ayrı gözünle kontrol et: nokta hangi sınırın içinde?',
      explanation: `Siyah nokta yalnızca doğru seçenekte ${target.label.toLowerCase()} bulunmaktadır.`,
    };
  }

  // =========================================================================
  // 10B. SINIFLAMA — İKİLİ GÖRSEL DÖNÜŞÜM FARKLISI (MEB 2016 3.&4.Sınıf #34/#42)
  // =========================================================================
  function genExamPairRelationOddOne(level) {
    // 3 seçenekteki (Sol → Sağ) çiftinde DIŞ şekil ile İÇ şekil yer değiştirir; 1 seçenekte kural bozulur!
    const allShapes = ['circle', 'square', 'triangle', 'diamond', 'hexagon', 'star'];
    const pairs = [];
    const used = new Set();
    while (pairs.length < 4) {
      const [s1, s2] = R.sample(allShapes, 2);
      const k = `${s1}_${s2}`;
      if (!used.has(k)) {
        used.add(k);
        pairs.push([s1, s2]);
      }
    }
    const cols = R.sample(S.MAIN_COLORS, 4);

    const renderNestedPair = (outer1, inner1, outer2, inner2, colKey) => {
      const stroke = S.getColor(colKey).fill;
      const drawNest = (outSh, inSh, ox) =>
        `<g transform="translate(${ox} 18) scale(0.44)">
          ${S.renderShape({ shape: outSh, color: colKey, r: 42, hollow: true, strokeWidth: 5 })}
          ${S.renderShape({ shape: inSh, color: colKey, r: 19, hollow: false, strokeWidth: 3 })}
         </g>`;
      return S.svgWrap(
        `<rect x="3" y="12" width="94" height="76" rx="12" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
         ${drawNest(outer1, inner1, 3)}
         <text x="50" y="56" text-anchor="middle" font-size="13" font-weight="900" fill="${stroke}">→</text>
         ${drawNest(outer2, inner2, 53)}`,
        100,
        100
      );
    };

    // 3 doğru kural: (A dış, B iç) → (B dış, A iç)
    const goodOpts = pairs.slice(0, 3).map(([s1, s2], i) => ({
      sig: `swap_${s1}_${s2}`,
      svg: renderNestedPair(s1, s2, s2, s1, cols[i]),
    }));
    // 1 kural bozucu: (A dış, B iç) → (A dış, C iç) veya aynı kalır!
    const [b1, b2] = pairs[3];
    const b3 = R.pick(allShapes.filter((s) => s !== b1 && s !== b2));
    const oddOpt = {
      sig: `break_${b1}_${b2}_${b3}`,
      svg: renderNestedPair(b1, b2, b1, b3, cols[3]),
    };

    const stim = S.svgWrap(
      `<rect x="10" y="12" width="260" height="62" rx="14" fill="#FDF2F8" stroke="#F472B6" stroke-width="2.2"/>
       <text x="140" y="38" text-anchor="middle" font-size="14" font-weight="900" fill="#9D174D">İkili İlişki Dedektifi</text>
       <text x="140" y="58" text-anchor="middle" font-size="12" font-weight="700" fill="#BE185D">3 çift aynı kurala uyuyor · 1 çift kuralı bozuyor!</text>`,
      280,
      86
    );

    const built = S.buildOptions(oddOpt, goodOpts);
    const prompt = 'Üç seçenekteki şekil çiftinde aynı iç-dış kuralı uygulanmıştır. FARKLI kuralı olan seçenek hangisidir?';
    return {
      domain: 'siniflama',
      level,
      prompt,
      speech: prompt,
      stimulusSvg: stim,
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Sol kutudaki dış ve iç şeklin sağ kutuda nasıl yer değiştirdiğine bak! Bir seçenekte bu yer değişimi yapılmamış.',
      explanation: 'Diğer 3 seçenekte dıştaki şekil içe, içteki şekil dışa geçmiştir; kuralı bozan seçenekte dış şekil aynı kalıp iç şekil değişmiştir.',
    };
  }

  // =========================================================================
  // 26. ALAN: RESFEBE VE KAVRAM İLİŞKİSİ (resfebe — Seviye 1–10)
  // Kaynaklar: 1. Sınıf Örnek #6–8, Test 10 Resfebe, MEB 2016 3.&4. Sınıf
  // =========================================================================
  const RESFEBE_EASY = [
    { parts: [{ t: 'txt', v: 'S' }, { t: 'ico', v: 'ari' }], ans: 'SARI', wrong: ['ARI', 'DARI', 'SIRA'], exp: 'S harfi + ARI görseli = SARI!' },
    { parts: [{ t: 'ico', v: 'fil' }, { t: 'txt', v: 'İZ' }], ans: 'FİLİZ', wrong: ['FİL', 'FİLE', 'KİLİT'], exp: 'FİL görseli + İZ hecesi = FİLİZ!' },
    { parts: [{ t: 'ico', v: 'ay' }, { t: 'txt', v: 'NA' }], ans: 'AYNA', wrong: ['AYVA', 'KAYA', 'MAYA'], exp: 'AY görseli + NA hecesi = AYNA!' },
    { parts: [{ t: 'ico', v: 'el' }, { t: 'txt', v: 'MA' }], ans: 'ELMA', wrong: ['ELMAS', 'SELMA', 'ARMA'], exp: 'EL görseli + MA hecesi = ELMA!' },
    { parts: [{ t: 'ico', v: 'top' }, { t: 'txt', v: 'RAK' }], ans: 'TOPRAK', wrong: ['TOPLU', 'YAPRAK', 'BAYRAK'], exp: 'TOP görseli + RAK hecesi = TOPRAK!' },
    { parts: [{ t: 'ico', v: 'ev' }, { t: 'txt', v: 'REN' }], ans: 'EVREN', wrong: ['EVLİ', 'SEREN', 'VEREN'], exp: 'EV görseli + REN hecesi = EVREN!' },
    { parts: [{ t: 'ico', v: 'göz' }, { t: 'txt', v: 'LÜK' }], ans: 'GÖZLÜK', wrong: ['GÖZCÜ', 'SÖZLÜK', 'YÜZLÜK'], exp: 'GÖZ görseli + LÜK eki = GÖZLÜK!' },
    { parts: [{ t: 'ico', v: 'bal' }, { t: 'txt', v: 'IK' }], ans: 'BALIK', wrong: ['BALON', 'KALIK', 'SALIK'], exp: 'BAL görseli + IK eki = BALIK!' },
    { parts: [{ t: 'ico', v: 'ok' }, { t: 'txt', v: 'UL' }], ans: 'OKUL', wrong: ['OKÇU', 'OĞUL', 'OLUK'], exp: 'OK görseli + UL eki = OKUL!' },
    { parts: [{ t: 'ico', v: 'at' }, { t: 'txt', v: 'KI' }], ans: 'ATKI', wrong: ['ATLI', 'KATKI', 'BASKI'], exp: 'AT görseli + KI eki = ATKI!' },
    { parts: [{ t: 'ico', v: 'yol' }, { t: 'txt', v: 'CU' }], ans: 'YOLCU', wrong: ['YOLLU', 'KOLCU', 'SOLCU'], exp: 'YOL görseli + CU eki = YOLCU!' },
    { parts: [{ t: 'ico', v: 'taş' }, { t: 'txt', v: 'MA' }], ans: 'TAŞMA', wrong: ['TAŞLI', 'BAŞMA', 'KAŞMA'], exp: 'TAŞ görseli + MA eki = TAŞMA!' },
  ];

  // %100 birebir ses uyumlu, tartışmasız 3-parçalı Resfebeler!
  const VERIFIED_RESFEBE_MED = [
    { parts: [{ t: 'txt', v: 'K' }, { t: 'ico', v: 'ay' }, { t: 'txt', v: 'AK' }], ans: 'KAYAK', wrong: ['KAYIK', 'AYAK', 'DAYAK'], exp: 'K + AY + AK = KAYAK!' },
    { parts: [{ t: 'txt', v: 'B' }, { t: 'ico', v: 'ay' }, { t: 'txt', v: 'RAK' }], ans: 'BAYRAK', wrong: ['TOPRAK', 'YAPRAK', 'KAYRAK'], exp: 'B + AY + RAK = BAYRAK!' },
    { parts: [{ t: 'txt', v: 'Ç' }, { t: 'ico', v: 'ari' }, { t: 'txt', v: 'K' }], ans: 'ÇARIK', wrong: ['SARIK', 'YARIK', 'TARIK'], exp: 'Ç + ARI + K = ÇARIK!' },
    { parts: [{ t: 'txt', v: 'S' }, { t: 'ico', v: 'ev' }, { t: 'txt', v: 'Gİ' }], ans: 'SEVGİ', wrong: ['SERGİ', 'BİLGİ', 'ÖVGÜ'], exp: 'S + EV + Gİ = SEVGİ!' },
    { parts: [{ t: 'txt', v: 'Ç' }, { t: 'ico', v: 'ev' }, { t: 'txt', v: 'RE' }], ans: 'ÇEVRE', wrong: ['DEVRE', 'CEVİZ', 'SEVGİ'], exp: 'Ç + EV + RE = ÇEVRE!' },
    { parts: [{ t: 'txt', v: 'M' }, { t: 'ico', v: 'ev' }, { t: 'txt', v: 'SİM' }], ans: 'MEVSİM', wrong: ['RESİM', 'KESİM', 'DEVRİM'], exp: 'M + EV + SİM = MEVSİM!' },
    { parts: [{ t: 'txt', v: 'K' }, { t: 'ico', v: 'ok' }, { t: 'txt', v: 'U' }], ans: 'KOKU', wrong: ['DOKU', 'OKU', 'KOYU'], exp: 'K + OK + U = KOKU!' },
    { parts: [{ t: 'txt', v: 'S' }, { t: 'ico', v: 'ok' }, { t: 'txt', v: 'AK' }], ans: 'SOKAK', wrong: ['KONAK', 'ORAK', 'ODAK'], exp: 'S + OK + AK = SOKAK!' },
    { parts: [{ t: 'txt', v: 'D' }, { t: 'ico', v: 'ok' }, { t: 'txt', v: 'UZ' }], ans: 'DOKUZ', wrong: ['OTUZ', 'SEKİZ', 'TOKAT'], exp: 'D + OK + UZ = DOKUZ!' },
    { parts: [{ t: 'txt', v: 'Ç' }, { t: 'ico', v: 'at' }, { t: 'txt', v: 'AL' }], ans: 'ÇATAL', wrong: ['MATAL', 'ÇATI', 'YATAK'], exp: 'Ç + AT + AL = ÇATAL!' },
    { parts: [{ t: 'txt', v: 'Y' }, { t: 'ico', v: 'at' }, { t: 'txt', v: 'AK' }], ans: 'YATAK', wrong: ['KATAK', 'BATAK', 'ÇATAL'], exp: 'Y + AT + AK = YATAK!' },
    { parts: [{ t: 'txt', v: 'K' }, { t: 'ico', v: 'el' }, { t: 'txt', v: 'EBEK' }], ans: 'KELEBEK', wrong: ['BEBEK', 'SEBEP', 'GELECEK'], exp: 'K + EL + EBEK = KELEBEK!' },
    { parts: [{ t: 'txt', v: 'G' }, { t: 'ico', v: 'el' }, { t: 'txt', v: 'İN' }], ans: 'GELİN', wrong: ['SELİN', 'BELİN', 'DERİN'], exp: 'G + EL + İN = GELİN!' },
    { parts: [{ t: 'txt', v: 'K' }, { t: 'ico', v: 'ay' }, { t: 'txt', v: 'IK' }], ans: 'KAYIK', wrong: ['KAYAK', 'AYIK', 'BIYIK'], exp: 'K + AY + IK = KAYIK!' },
  ];

  // Sayısal + Görsel İleri Resfebe (Seviye 7-10 — 3. Sınıf İleri!)
  const VERIFIED_RESFEBE_HARD = [
    { parts: [{ t: 'num', v: '100' }, { t: 'txt', v: 'ME' }], ans: 'YÜZME', wrong: ['BİNME', 'SÜZME', 'ÜZME'], exp: '100 (YÜZ) + ME = YÜZME!' },
    { parts: [{ t: 'num', v: '100' }, { t: 'txt', v: 'ÜK' }], ans: 'YÜZÜK', wrong: ['BÜZÜK', 'KÜTÜK', 'SÜZÜK'], exp: '100 (YÜZ) + ÜK = YÜZÜK!' },
    { parts: [{ t: 'num', v: '5' }, { t: 'txt', v: 'İK' }], ans: 'BEŞİK', wrong: ['EŞİK', 'KEŞİK', 'DEŞİK'], exp: '5 (BEŞ) + İK = BEŞİK!' },
    { parts: [{ t: 'num', v: '6' }, { t: 'txt', v: 'N' }], ans: 'ALTIN', wrong: ['ALTI', 'ALTIK', 'ATIN'], exp: '6 (ALTI) + N = ALTIN!' },
    { parts: [{ t: 'num', v: '10' }, { t: 'ico', v: 'ay' }], ans: 'ONAY', wrong: ['ONAR', 'OLAY', 'KOLAY'], exp: '10 (ON) + AY görseli = ONAY!' },
    { parts: [{ t: 'num', v: '1000' }, { t: 'txt', v: 'A' }], ans: 'BİNA', wrong: ['BİNİCİ', 'KINA', 'SINA'], exp: '1000 (BİN) + A = BİNA!' },
    { parts: [{ t: 'num', v: '3' }, { t: 'txt', v: 'GEN' }], ans: 'ÜÇGEN', wrong: ['DÖRTGEN', 'BEŞGEN', 'ERGEN'], exp: '3 (ÜÇ) + GEN = ÜÇGEN!' },
    { parts: [{ t: 'num', v: '2' }, { t: 'txt', v: 'Z' }], ans: 'İKİZ', wrong: ['ÜÇÜZ', 'SEKİZ', 'DENİZ'], exp: '2 (İKİ) + Z = İKİZ!' },
    { parts: [{ t: 'num', v: '1' }, { t: 'txt', v: 'İNCİ' }], ans: 'BİRİNCİ', wrong: ['İKİNCİ', 'BİRİKİM', 'İNCİ'], exp: '1 (BİR) + İNCİ = BİRİNCİ!' },
    { parts: [{ t: 'num', v: '1000' }, { t: 'txt', v: 'İCİ' }], ans: 'BİNİCİ', wrong: ['BİNA', 'YÜZÜCÜ', 'GİDİCİ'], exp: '1000 (BİN) + İCİ = BİNİCİ!' },
    { parts: [{ t: 'num', v: '10' }, { t: 'txt', v: 'AR' }], ans: 'ONAR', wrong: ['ONAY', 'PINAR', 'ÇINAR'], exp: '10 (ON) + AR = ONAR!' },
    { parts: [{ t: 'num', v: '100' }, { t: 'txt', v: 'ER' }], ans: 'YÜZER', wrong: ['YÜZME', 'GEZER', 'SÜZER'], exp: '100 (YÜZ) + ER = YÜZER!' },
  ];

  // MEB 2016 3. & 4. Sınıf Çıkmış Sözel-Kavramsal Analoji Havuzu!
  const VERBAL_ANALOGIES = [
    { a: 'Ahır', b: 'İnek', c: 'Kümes', ans: 'Tavuk', wrong: ['At', 'Koyun', 'Keçi'], exp: 'İnek ahırda yaşar, tavuk kümeste yaşar.' },
    { a: 'Yağmur', b: 'Sel', c: 'Kar', ans: 'Çığ', wrong: ['Deprem', 'Yangın', 'Heyelan'], exp: 'Aşırı yağmur sele, aşırı kar çığa yol açar.' },
    { a: 'Parmak', b: 'Yüzük', c: 'Kulak', ans: 'Küpe', wrong: ['Kafa', 'Burun', 'Bilezik'], exp: 'Parmağa yüzük takılır, kulağa küpe takılır.' },
    { a: 'Öğretmen', b: 'Sınıf', c: 'Hakem', ans: 'Saha', wrong: ['Düdük', 'Forma', 'Top'], exp: 'Öğretmen sınıfta, hakem sahada görev yapar.' },
    { a: 'Bacak', b: 'Diz', c: 'Kol', ans: 'Dirsek', wrong: ['El', 'Parmak', 'Avuç'], exp: 'Bacağın eklem yeri diz, kolun eklem yeri dirsektir.' },
    { a: 'Ekmek', b: 'Un', c: 'Peynir', ans: 'Süt', wrong: ['Tuz', 'Su', 'Tereyağı'], exp: 'Ekmek undan, peynir sütten yapılır.' },
    { a: 'Kaptan', b: 'Gemi', c: 'Pilot', ans: 'Uçak', wrong: ['Liman', 'Tren', 'Otobüs'], exp: 'Kaptan gemiyi, pilot uçağı yönetir.' },
    { a: 'Marangoz', b: 'Testere', c: 'Terzi', ans: 'Makas', wrong: ['Kumaş', 'İğne', 'Düğme'], exp: 'Marangoz kesmek için testere, terzi makas kullanır.' },
    { a: 'Ağaç', b: 'Orman', c: 'Asker', ans: 'Ordu', wrong: ['Silah', 'Kışla', 'Bayrak'], exp: 'Çok sayıda ağaç ormanı, çok sayıda asker orduyu oluşturur.' },
    { a: 'Yazar', b: 'Kitap', c: 'Ressam', ans: 'Tablo', wrong: ['Fırça', 'Boya', 'Tuval'], exp: 'Yazar kitap üretir, ressam tablo üretir.' },
  ];

  // MEB 2016 3. & 4. Sınıf "Farklı İlişki Hangisindedir?" Havuzu!
  const ODD_RELATION_SETS = [
    {
      good: [['Çam', 'Ağaç'], ['Güvercin', 'Kuş'], ['Kiraz', 'Meyve']],
      odd: ['Yaz', 'Ağustos'],
      exp: 'İlk üç çiftte tür → üst kavram ilişkisi vardır (Çam bir ağaçtır); Yaz–Ağustos ise mevsim → ay (bütünden parçaya) ilişkisidir.',
    },
    {
      good: [['Komutan', 'Ordu'], ['Müdür', 'Okul'], ['Yönetmen', 'Film']],
      odd: ['Mühendis', 'Mimar'],
      exp: 'İlk üç çiftte yönetici → yönettiği yapı ilişkisi vardır; Mühendis–Mimar ise iki ayrı meslektir.',
    },
    {
      good: [['Ekmek', 'Un'], ['Peynir', 'Süt'], ['Ayran', 'Yoğurt']],
      odd: ['Nane', 'Limon'],
      exp: 'İlk üç çiftte ürün → ana hammadde ilişkisi vardır; Nane–Limon birlikte kullanılan iki ayrı bitkidir.',
    },
    {
      good: [['Başlamak', 'Bitirmek'], ['Açmak', 'Kapamak'], ['Tutmak', 'Bırakmak']],
      odd: ['Görmek', 'Bakmak'],
      exp: 'İlk üç çift zıt anlamlı eylemlerdir; Görmek–Bakmak ise zıt anlamlı değildir.',
    },
    {
      good: [['Civciv', 'Tavuk'], ['Tay', 'At'], ['Buzağı', 'İnek']],
      odd: ['Kedi', 'Süt'],
      exp: 'İlk üç çiftte yavru → yetişkin hayvan ilişkisi vardır; Kedi–Süt ise hayvan–besin ilişkisidir.',
    },
    {
      good: [['Kaptan', 'Gemi'], ['Pilot', 'Uçak'], ['Şoför', 'Otobüs']],
      odd: ['Doktor', 'Hastane'],
      exp: 'İlk üç çiftte aracı kullanan kişi → araç ilişkisi vardır; Doktor–Hastane ise meslek → çalışma yeri ilişkisidir.',
    },
  ];

  function genResfebe(level) {
    // Seviye 7-10: %45 Sayısal Resfebe, %30 Sözel Analoji, %25 Farklı İlişki!
    if (level >= 7) {
      const roll = Math.random();
      if (roll < 0.32) {
        const item = R.pick(VERBAL_ANALOGIES);
        const stim = S.svgWrap(
          `<rect x="10" y="10" width="280" height="44" rx="12" fill="#EFF6FF" stroke="#3B82F6" stroke-width="2.2"/>
           <text x="150" y="38" text-anchor="middle" font-size="18" font-weight="900" fill="#1E3A8A">${item.a}  —  ${item.b}</text>
           <rect x="10" y="64" width="280" height="44" rx="12" fill="#FEF3C7" stroke="#F59E0B" stroke-width="2.4"/>
           <text x="150" y="92" text-anchor="middle" font-size="18" font-weight="900" fill="#B45309">${item.c}  —  ?</text>`,
          300,
          118
        );
        const built = S.buildOptions(
          { sig: item.ans, svg: wordCardOpt(item.ans) },
          item.wrong.map((w) => ({ sig: w, svg: wordCardOpt(w) }))
        );
        const prompt = 'İlk satırdaki iki kelime arasındaki anlam ilişkisini bul ve ikinci satıra uygula! Soru işareti (?) yerine hangisi gelir?';
        return {
          domain: 'resfebe',
          level,
          prompt,
          speech: `${item.a} ile ${item.b} arasındaki ilişkiyi bul! ${item.c} ile hangisi eşleşir?`,
          stimulusSvg: stim,
          options: built.options,
          correctIndex: built.correctIndex,
          hint: `${item.a} ile ${item.b} arasında nasıl bir bağ olduğunu bir cümleyle kur, aynı cümleyi ${item.c} için söyle!`,
          explanation: item.exp,
        };
      }
      if (roll < 0.58) {
        const set = R.pick(ODD_RELATION_SETS);
        const stim = S.svgWrap(
          `<rect x="10" y="12" width="280" height="68" rx="14" fill="#F5F3FF" stroke="#8B5CF6" stroke-width="2.4"/>
           <text x="150" y="40" text-anchor="middle" font-size="15" font-weight="900" fill="#5B21B6">Kavram İlişkisi Farklısı</text>
           <text x="150" y="62" text-anchor="middle" font-size="12.5" font-weight="700" fill="#6D28D9">Üç çift aynı anlam ilişkisine sahip · Farklıyı bul!</text>`,
          300,
          92
        );
        const built = S.buildOptions(
          { sig: set.odd.join('_'), svg: wordCardOpt(set.odd[0], set.odd[1]) },
          set.good.map((p) => ({ sig: p.join('_'), svg: wordCardOpt(p[0], p[1]) }))
        );
        const prompt = 'Seçeneklerdeki ikili kelimelerin üçünde aynı mantık ilişkisi vardır. FARKLI ilişkinin olduğu seçenek hangisidir?';
        return {
          domain: 'resfebe',
          level,
          prompt,
          speech: prompt,
          stimulusSvg: stim,
          options: built.options,
          correctIndex: built.correctIndex,
          hint: 'Her çiftteki ilk kelime ile ikinci kelime arasındaki anlam bağını (tür, zıtlık, üretim, görev yeri) karşılaştır!',
          explanation: set.exp,
        };
      }
    }

    // Görsel / Sayısal Resfebe (Seviye 1–3 Kolay, 4–6 Orta, 7–10 Sayısal İleri)
    const pool = level <= 3 ? RESFEBE_EASY : level <= 6 ? VERIFIED_RESFEBE_MED : VERIFIED_RESFEBE_HARD;
    const item = R.pick(pool);

    const n = item.parts.length;
    const slotW = n <= 2 ? 92 : n === 3 ? 76 : 64;
    const gap = 12;
    const totalW = n * slotW + (n - 1) * gap + 28;
    let stim = `<rect x="4" y="6" width="${totalW - 8}" height="96" rx="16" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2.4"/>`;

    item.parts.forEach((pt, idx) => {
      const cx = 14 + idx * (slotW + gap) + slotW / 2;
      if (pt.t === 'ico') {
        stim += renderResfebeIcon(pt.v, cx, 54, 0.72);
      } else if (pt.t === 'num') {
        stim += `<rect x="${cx - slotW / 2 + 4}" y="22" width="${slotW - 8}" height="64" rx="12" fill="#EEF2FF" stroke="#6366F1" stroke-width="2.5"/>`;
        stim += `<text x="${cx}" y="65" text-anchor="middle" font-size="${pt.v.length >= 4 ? 22 : 28}" font-weight="900" fill="#4338CA">${pt.v}</text>`;
      } else {
        const fs = pt.v.length <= 2 ? 36 : pt.v.length <= 3 ? 28 : 22;
        stim += `<text x="${cx}" y="66" text-anchor="middle" font-size="${fs}" font-weight="900" fill="#0F172A">${pt.v}</text>`;
      }
      if (idx < n - 1) {
        stim += `<text x="${14 + (idx + 1) * slotW + idx * gap + gap / 2}" y="62" text-anchor="middle" font-size="18" font-weight="900" fill="#94A3B8">+</text>`;
      }
    });

    const built = S.buildOptions(
      { sig: item.ans, svg: wordCardOpt(item.ans) },
      item.wrong.map((w) => ({ sig: w, svg: wordCardOpt(w) }))
    );

    const prompt = 'Yukarıdaki resfebede (görsel, sayı ve harfleri birleştirince) anlatılmak istenen kelime hangisidir?';
    return {
      domain: 'resfebe',
      level,
      prompt,
      speech: 'Yukarıdaki resfebede gizlenmiş kelime hangisidir? Görsellerin adını ve harfleri sırayla birleştir!',
      stimulusSvg: S.svgWrap(stim, totalW, 108),
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Soldan sağa her görselin veya sayının Türkçe adını sesli söyleyip yanındaki harflerle birleştir!',
      explanation: item.exp,
    };
  }

  App.Generators.resfebe = genResfebe;

  // =========================================================================
  // EKLEMELİ (ADDITIVE) ENTEGRASYON — MEVCUT HİÇBİR SORU TÜRÜ SİLİNMEZ!
  // =========================================================================
  function wrapExamAdditive(domainId, rules) {
    const orig = App.Generators[domainId];
    if (typeof orig !== 'function') return;
    App.Generators[domainId] = function (level) {
      const eligible = rules.filter((r) => level >= r.minL && level <= r.maxL);
      if (eligible.length > 0) {
        const totalProb = Math.min(0.62, eligible.reduce((s, r) => s + r.prob, 0));
        if (Math.random() < totalProb) {
          let pick = Math.random() * eligible.reduce((s, r) => s + r.prob, 0);
          for (const r of eligible) {
            pick -= r.prob;
            if (pick <= 0) {
              try {
                const q = r.fn(level);
                if (q) return q;
              } catch (err) {
                console.warn(`Exam-upgrade fallback (${domainId}):`, err);
              }
              break;
            }
          }
        }
      }
      return orig(level);
    };
  }

  wrapExamAdditive('kup_acilimi', [
    { minL: 1, maxL: 10, prob: 0.34, fn: genExamCubeNetValidity },
    { minL: 6, maxL: 10, prob: 0.26, fn: genExamRotatedDie },
  ]);

  wrapExamAdditive('sekil_cevirme', [
    { minL: 5, maxL: 10, prob: 0.38, fn: genExamImpossibleRotation },
  ]);

  wrapExamAdditive('katlama', [
    { minL: 4, maxL: 10, prob: 0.36, fn: genExamDiagonalFold },
  ]);

  wrapExamAdditive('perspektif', [
    { minL: 1, maxL: 9, prob: 0.38, fn: genExamConcentricTopView },
  ]);

  wrapExamAdditive('parca_butun', [
    { minL: 4, maxL: 10, prob: 0.32, fn: genExamPolyominoSquare },
    { minL: 1, maxL: 8, prob: 0.28, fn: genExamMosaicCutout },
  ]);

  wrapExamAdditive('gorsel_zeka', [
    { minL: 3, maxL: 10, prob: 0.38, fn: genExamEmbeddedFigure },
  ]);

  wrapExamAdditive('matris', [
    { minL: 6, maxL: 10, prob: 0.20, fn: genExamDualMoverMatrix },
    { minL: 5, maxL: 10, prob: 0.20, fn: genExamBooleanGridMatrix },
  ]);

  wrapExamAdditive('terazi_denge', [
    { minL: 4, maxL: 10, prob: 0.38, fn: genExamNumericBalance },
  ]);

  wrapExamAdditive('sayisal_mantik', [
    { minL: 2, maxL: 10, prob: 0.26, fn: genExamMiniSudoku },
    { minL: 5, maxL: 10, prob: 0.18, fn: genExamAlternatingSequence },
    { minL: 7, maxL: 10, prob: 0.18, fn: genExamCryptarithm },
  ]);

  wrapExamAdditive('siniflama', [
    { minL: 1, maxL: 6, prob: 0.34, fn: genExamVennRegion },
    { minL: 5, maxL: 10, prob: 0.30, fn: genExamPairRelationOddOne },
  ]);

  // Direct exports for automated stress testing
  App.ExamUpgrades = {
    genExamCubeNetValidity,
    genExamRotatedDie,
    genExamImpossibleRotation,
    genExamDiagonalFold,
    genExamConcentricTopView,
    genExamPolyominoSquare,
    genExamMosaicCutout,
    genExamEmbeddedFigure,
    genExamDualMoverMatrix,
    genExamBooleanGridMatrix,
    genExamNumericBalance,
    genExamMiniSudoku,
    genExamAlternatingSequence,
    genExamCryptarithm,
    genExamVennRegion,
    genExamPairRelationOddOne,
    genResfebe,
  };
})(window);
