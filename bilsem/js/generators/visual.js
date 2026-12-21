/* ============================================================
   BİLSEM Uzay Akademisi — Visual Intelligence Galaxy Generators (5 Domains)
   11. Parça Bütün (parca_butun)
   12. Negatif Şekiller (negatif_sekiller)
   13. Görsel Zeka (gorsel_zeka)
   14. İlişkilendirme (iliskilendirme)
   15. Görsel Sıralama (gorsel_siralama)
   ============================================================ */
(function (global) {
  'use strict';

  const App = (global.BilsemApp = global.BilsemApp || {});
  App.Generators = App.Generators || {};
  const S = App.SVG;
  const R = S.Rand;

  let uidCounter = 1;
  function nextUid(prefix = 'cl') {
    uidCounter += 1;
    return `${prefix}_${uidCounter}_${Math.floor(Math.random() * 9999)}`;
  }

  // =========================================================================
  // 11. PARÇA BÜTÜN (Part-Whole Completion & Assembly)
  // =========================================================================
  function genParcaButun(level) {
    if (level >= 6 && Math.random() < 0.5) {
      return genParcaButunAssembly(level);
    }

    // Crisp Symmetric Geometric Quilt / Medallion with 1 Missing Quadrant!
    const cols = R.sample(S.MAIN_COLORS, 4);
    const cBg = '#FFFFFF';
    const c1 = S.getColor(cols[0]).fill;
    const c2 = S.getColor(cols[1]).fill;
    const c3 = S.getColor(cols[2]).fill;
    const c4 = S.getColor(cols[3]).fill;
    const st = '#1E293B';

    const style = R.int(0, 3);
    const drawFullArtwork = (colA, colB, colC, colD) => {
      if (style === 0) {
        // Concentric target + diagonal cross + corner circles
        return `
          <rect x="0" y="0" width="160" height="160" fill="#F8FAFC"/>
          <polygon points="0,0 160,160 160,0" fill="${colD}" opacity="0.22"/>
          <line x1="0" y1="0" x2="160" y2="160" stroke="${colC}" stroke-width="10"/>
          <line x1="160" y1="0" x2="0" y2="160" stroke="${colC}" stroke-width="10"/>
          <circle cx="80" cy="80" r="64" fill="none" stroke="${colA}" stroke-width="14"/>
          <circle cx="80" cy="80" r="36" fill="${colB}" stroke="${st}" stroke-width="3"/>
          <circle cx="80" cy="80" r="14" fill="${colC}" stroke="${st}" stroke-width="2.5"/>
          <circle cx="24" cy="24" r="12" fill="${colB}" stroke="${st}" stroke-width="2.5"/>
          <circle cx="136" cy="24" r="12" fill="${colB}" stroke="${st}" stroke-width="2.5"/>
          <circle cx="24" cy="136" r="12" fill="${colB}" stroke="${st}" stroke-width="2.5"/>
          <circle cx="136" cy="136" r="12" fill="${colB}" stroke="${st}" stroke-width="2.5"/>
        `;
      }
      if (style === 1) {
        // Diamond quilt with outer border & corner squares
        return `
          <rect x="0" y="0" width="160" height="160" fill="${colD}" opacity="0.28"/>
          <rect x="10" y="10" width="140" height="140" fill="none" stroke="${colA}" stroke-width="10"/>
          <polygon points="80,12 148,80 80,148 12,80" fill="${colB}" stroke="${st}" stroke-width="3"/>
          <polygon points="80,42 118,80 80,118 42,80" fill="${colC}" stroke="${st}" stroke-width="3"/>
          <rect x="14" y="14" width="22" height="22" rx="4" fill="${colC}" stroke="${st}" stroke-width="2.5"/>
          <rect x="124" y="14" width="22" height="22" rx="4" fill="${colC}" stroke="${st}" stroke-width="2.5"/>
          <rect x="14" y="124" width="22" height="22" rx="4" fill="${colC}" stroke="${st}" stroke-width="2.5"/>
          <rect x="124" y="124" width="22" height="22" rx="4" fill="${colC}" stroke="${st}" stroke-width="2.5"/>
        `;
      }
      if (style === 2) {
        // Starburst sun pattern with corner arcs
        return `
          <rect x="0" y="0" width="160" height="160" fill="#FFFFFF"/>
          <circle cx="0" cy="0" r="40" fill="${colC}" stroke="${st}" stroke-width="3"/>
          <circle cx="160" cy="0" r="40" fill="${colC}" stroke="${st}" stroke-width="3"/>
          <circle cx="0" cy="160" r="40" fill="${colC}" stroke="${st}" stroke-width="3"/>
          <circle cx="160" cy="160" r="40" fill="${colC}" stroke="${st}" stroke-width="3"/>
          <line x1="80" y1="0" x2="80" y2="160" stroke="${colA}" stroke-width="10"/>
          <line x1="0" y1="80" x2="160" y2="80" stroke="${colA}" stroke-width="10"/>
          <circle cx="80" cy="80" r="44" fill="${colB}" stroke="${st}" stroke-width="3"/>
          <rect x="60" y="60" width="40" height="40" rx="6" fill="${colD}" stroke="${st}" stroke-width="3"/>
        `;
      }
      // Style 3: Nested rounded squares + diagonal bands
      return `
        <rect x="0" y="0" width="160" height="160" fill="#F8FAFC"/>
        <rect x="16" y="16" width="128" height="128" rx="22" fill="${colA}" stroke="${st}" stroke-width="3"/>
        <rect x="38" y="38" width="84" height="84" rx="14" fill="${colB}" stroke="${st}" stroke-width="3"/>
        <line x1="0" y1="80" x2="160" y2="80" stroke="${st}" stroke-width="4"/>
        <line x1="80" y1="0" x2="80" y2="160" stroke="${st}" stroke-width="4"/>
        <circle cx="80" cy="80" r="24" fill="${colC}" stroke="${st}" stroke-width="3"/>
        <circle cx="28" cy="28" r="7" fill="#FFFFFF"/><circle cx="132" cy="28" r="7" fill="#FFFFFF"/>
        <circle cx="28" cy="132" r="7" fill="#FFFFFF"/><circle cx="132" cy="132" r="7" fill="#FFFFFF"/>
      `;
    };

    // Quadrant to cut out: [0=TL, 1=TR, 2=BL, 3=BR] (Levels 1-3 always BR for gentleness, 4+ any quadrant!)
    const quad = level <= 3 ? 3 : R.pick([0, 1, 2, 3]);
    const qCoords = [
      { x: 0, y: 0 },   // TL
      { x: 80, y: 0 },  // TR
      { x: 0, y: 80 },  // BL
      { x: 80, y: 80 }, // BR
    ];
    const qc = qCoords[quad];
    const fullArt = drawFullArtwork(c1, c2, c3, c4);
    const clipFullId = nextUid('qfull');

    const stimulusSvg = S.svgWrap(
      `<defs>
         <clipPath id="${clipFullId}"><rect x="6" y="6" width="160" height="160" rx="12"/></clipPath>
       </defs>
       <g clip-path="url(#${clipFullId})">
         <g transform="translate(6 6)">${fullArt}</g>
         <rect x="${6 + qc.x}" y="${6 + qc.y}" width="80" height="80" fill="#EEF2FF"/>
       </g>
       <rect x="6" y="6" width="160" height="160" rx="12" fill="none" stroke="#334155" stroke-width="3"/>
       <rect x="${6 + qc.x}" y="${6 + qc.y}" width="80" height="80" fill="none" stroke="#4F46E5" stroke-width="3" stroke-dasharray="6 4"/>
       <text x="${6 + qc.x + 40}" y="${6 + qc.y + 52}" text-anchor="middle" font-size="34" font-weight="900" fill="#4F46E5">?</text>`,
      172,
      172
    );

    // Helper to crop a specific quadrant (optionally rotated or color-swapped!)
    const renderPiece = (artStr, qIdx, rot = 0) => {
      const p = qCoords[qIdx];
      const cid = nextUid('qp');
      return S.svgWrap(
        `<defs><clipPath id="${cid}"><rect x="10" y="10" width="80" height="80" rx="8"/></clipPath></defs>
         <g clip-path="url(#${cid})">
           <g transform="rotate(${rot} 50 50) translate(${10 - p.x} ${10 - p.y})">${artStr}</g>
         </g>
         <rect x="10" y="10" width="80" height="80" rx="8" fill="none" stroke="#334155" stroke-width="2.5"/>`,
        100,
        100
      );
    };

    const swappedArt1 = drawFullArtwork(c2, c1, c3, c4);
    const swappedArt2 = drawFullArtwork(c1, c3, c2, c4);

    // Build options: correct quadrant vs other rotated orientations & color swaps!
    const correctItem = { sig: `ok_${quad}`, svg: renderPiece(fullArt, quad, 0) };
    const distractors = [
      { sig: 'rot90', svg: renderPiece(fullArt, quad, 90) },
      { sig: 'rot180', svg: renderPiece(fullArt, quad, 180) },
      { sig: 'rot270', svg: renderPiece(fullArt, quad, 270) },
      { sig: 'swap1', svg: renderPiece(swappedArt1, quad, 0) },
      { sig: 'swap2', svg: renderPiece(swappedArt2, quad, 0) },
    ];

    const built = S.buildOptions(correctItem, distractors);
    const prompt = 'Resmin eksik olan parçasını bul! Hangi parça soru işareti (?) yerine tam oturur?';

    return {
      domain: 'parca_butun',
      level,
      prompt,
      speech: prompt,
      stimulusSvg,
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Kesik kenarlardaki çizgilerin ve renklerin devamlılığını takip et! Parça döndürülmeden tam oturmalı.',
      explanation: 'Doğru parça, hem renklerin hem de ortadan gelen çizgilerin yönünü kesintisiz tamamlar.',
    };
  }

  function genParcaButunAssembly(level) {
    // Polyomino Assembly: Combine 2 colored pieces (without rotation) to form a 3x3 target!
    const cols = R.sample(S.MAIN_COLORS, 2);
    const c1 = cols[0], c2 = cols[1];

    // Pre-verified clean complementary pairs on 3x3 grid that fit tightly together
    const puzzles = [
      {
        p1: [[c1, c1, null], [c1, null, null], [null, null, null]],
        p2: [[null, null, c2], [null, c2, c2], [null, c2, null]],
        whole: [[c1, c1, c2], [c1, c2, c2], [null, c2, null]],
      },
      {
        p1: [[c1, null, null], [c1, c1, null], [c1, null, null]],
        p2: [[null, c2, c2], [null, null, c2], [null, c2, c2]],
        whole: [[c1, c2, c2], [c1, c1, c2], [c1, c2, c2]],
      },
      {
        p1: [[null, c1, null], [c1, c1, c1], [null, null, null]],
        p2: [[c2, null, null], [null, null, null], [c2, c2, c2]],
        whole: [[c2, c1, null], [c1, c1, c1], [c2, c2, c2]],
      },
      {
        p1: [[c1, c1, null], [null, c1, null], [null, c1, c1]],
        p2: [[null, null, c2], [c2, null, c2], [c2, null, null]],
        whole: [[c1, c1, c2], [c2, c1, c2], [c2, c1, c1]],
      },
    ];
    const puz = R.pick(puzzles);
    const sigG = (g) => g.map((r) => r.map((x) => x || '_').join(',')).join('|');

    const drawPieceMini = (g, ox, oy, cell = 24) => {
      let s = '';
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          if (g[r][c]) {
            s += `<rect x="${ox + c * cell}" y="${oy + r * cell}" width="${cell}" height="${cell}" rx="3" fill="${S.getColor(g[r][c]).fill}" stroke="#1E293B" stroke-width="2"/>`;
          }
        }
      }
      return s;
    };

    const stimulusSvg = S.svgWrap(
      `<rect x="8" y="10" width="90" height="90" rx="12" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>` +
        drawPieceMini(puz.p1, 17, 19, 24) +
        `<text x="118" y="64" text-anchor="middle" font-size="30" font-weight="900" fill="#4F46E5">+</text>` +
        `<rect x="138" y="10" width="90" height="90" rx="12" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>` +
        drawPieceMini(puz.p2, 147, 19, 24) +
        `<text x="248" y="64" text-anchor="middle" font-size="30" font-weight="900" fill="#4F46E5">=</text>` +
        `<rect x="268" y="10" width="84" height="90" rx="12" fill="#EEF2FF" stroke="#6366F1" stroke-width="3" stroke-dasharray="6 4"/>` +
        `<text x="310" y="66" text-anchor="middle" font-size="34" font-weight="900" fill="#4F46E5">?</text>`,
      360,
      110
    );

    const flipH = (g) => g.map((r) => [...r].reverse());
    const flipV = (g) => [...g].reverse().map((r) => [...r]);
    const swapColors = (g) => g.map((r) => r.map((x) => (x === c1 ? c2 : x === c2 ? c1 : null)));
    const mutate = (g) => {
      const cp = g.map((r) => [...r]);
      cp[1][1] = cp[1][1] === c1 ? c2 : c1;
      return cp;
    };

    const renderOpt = (g) => S.renderColorGrid(g, { cellSize: 25, pad: 8, hideEmpty: true });
    const built = S.buildOptions(
      { sig: sigG(puz.whole), svg: renderOpt(puz.whole) },
      [flipH(puz.whole), flipV(puz.whole), swapColors(puz.whole), mutate(puz.whole)].map((g) => ({
        sig: sigG(g),
        svg: renderOpt(g),
      }))
    );

    const prompt = 'Bu iki renkli parça döndürülmeden birleştirilirse hangi bütün oluşur?';
    return {
      domain: 'parca_butun',
      level,
      prompt,
      speech: prompt,
      stimulusSvg,
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Her iki parçanın renklerini ve kare sayılarını koruyarak boşluklara yerleştir!',
      explanation: 'İki parça döndürülmeden birbirine yaklaştırıldığında doğru bütün elde edilir.',
    };
  }

  // =========================================================================
  // 12. NEGATİF ŞEKİLLER (Black/White Figure-Ground Inversion & Cutouts)
  // =========================================================================
  function genNegatifSekiller(level) {
    if (level <= 4) {
      // Bold high-contrast geometric emblem inversion (Black <-> White!)
      const shapes = R.sample(['star', 'triangle', 'heart', 'crescent', 'diamond', 'cross', 'arrow'], 3);
      const innerShapes = ['circle', 'square', 'triangle', 'star'];
      const mainShape = shapes[0];
      const innerShape = R.pick(innerShapes.filter((s) => s !== mainShape));
      const darkBg = Math.random() < 0.5;

      const drawEmblem = (isDarkBg, outerSh, innerSh, hasInner, rot = 0) => {
        const bg = isDarkBg ? '#0F172A' : '#FFFFFF';
        const fg = isDarkBg ? '#FFFFFF' : '#0F172A';
        const innerFg = isDarkBg ? '#0F172A' : '#FFFFFF';
        let g = `<rect x="6" y="6" width="88" height="88" rx="12" fill="${bg}" stroke="#0F172A" stroke-width="3"/>`;
        let sh = S.shapePath(outerSh, 50, 50, 32).replace('/>', ` fill="${fg}" stroke="${fg}" stroke-width="2" />`);
        if (hasInner) {
          sh += S.shapePath(innerSh, 50, 50, 14).replace('/>', ` fill="${innerFg}" />`);
        }
        g += `<g transform="rotate(${rot} 50 50)">${sh}</g>`;
        return S.svgWrap(g, 100, 100);
      };

      const hasInner = level >= 3;
      const stim = drawEmblem(darkBg, mainShape, innerShape, hasInner, 0);
      const correctSvg = drawEmblem(!darkBg, mainShape, innerShape, hasInner, 0);

      const distractors = [
        { sig: 'same', svg: drawEmblem(darkBg, mainShape, innerShape, hasInner, 0) },
        { sig: 'diffShape', svg: drawEmblem(!darkBg, shapes[1], innerShape, hasInner, 0) },
        { sig: 'noInner', svg: drawEmblem(!darkBg, mainShape, innerShape, !hasInner, 0) },
        { sig: 'rot180', svg: drawEmblem(!darkBg, shapes[2], innerShape, hasInner, 0) },
      ];

      const built = S.buildOptions({ sig: 'correct_inv', svg: correctSvg }, distractors);
      const prompt = 'Bu şeklin NEGATİFİ (siyah yerler beyaz, beyaz yerler siyah olursa) hangisidir?';

      return {
        domain: 'negatif_sekiller',
        level,
        prompt,
        speech: 'Siyah olan tüm yerler beyaz, beyaz olan tüm yerler siyah olursa hangi şekil oluşur?',
        stimulusSvg: stim,
        options: built.options,
        correctIndex: built.correctIndex,
        hint: 'Zemin siyahsa beyaz olacak, şekil beyazsa siyah olacak! İçteki şekli de tersine çevirmeyi unutma.',
        explanation: 'Negatif görüntüde tüm siyah bölgeler beyaza, tüm beyaz bölgeler siyaha dönüşür.',
      };
    }

    // Levels 5-10: 3x3 Binary Black/White Grid Inversion!
    const N = level >= 9 ? 4 : 3;
    const sigB = (g) => g.map((r) => r.map((v) => (v ? '1' : '0')).join('')).join('|');
    const invert = (g) => g.map((r) => r.map((v) => (v ? 0 : 1)));
    const flipH = (g) => g.map((r) => [...r].reverse());
    const flipV = (g) => [...g].reverse().map((r) => [...r]);

    let grid;
    for (let t = 0; t < 25; t++) {
      grid = Array.from({ length: N }, () => Array.from({ length: N }, () => (Math.random() < 0.48 ? 1 : 0)));
      const ones = grid.flat().reduce((a, b) => a + b, 0);
      if (ones >= Math.floor(N * N * 0.35) && ones <= Math.ceil(N * N * 0.65)) {
        const inv = invert(grid);
        if (sigB(inv) !== sigB(grid) && sigB(inv) !== sigB(flipH(inv))) break;
      }
    }

    const ans = invert(grid);
    const renderBW = (g, cell = N === 3 ? 28 : 22) => {
      const pad = 8;
      const w = N * cell + pad * 2;
      let inner = `<rect x="2" y="2" width="${w - 4}" height="${w - 4}" rx="10" fill="#F1F5F9" stroke="#334155" stroke-width="2.5"/>`;
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          inner += `<rect x="${pad + c * cell}" y="${pad + r * cell}" width="${cell}" height="${cell}" fill="${g[r][c] ? '#0F172A' : '#FFFFFF'}" stroke="#475569" stroke-width="1.8"/>`;
        }
      }
      return S.svgWrap(inner, w, w);
    };

    const mutate1 = (g) => {
      const cp = g.map((r) => [...r]);
      const r = R.int(0, N - 1), c = R.int(0, N - 1);
      cp[r][c] = cp[r][c] ? 0 : 1;
      return cp;
    };

    const built = S.buildOptions(
      { sig: sigB(ans), svg: renderBW(ans, N === 3 ? 24 : 19) },
      [grid, flipH(ans), flipV(ans), mutate1(ans), mutate1(ans)].map((g) => ({
        sig: sigB(g),
        svg: renderBW(g, N === 3 ? 24 : 19),
      }))
    );

    const prompt = 'Bu tablonun NEGATİFİ hangisidir? (Siyah kareler beyaz, beyaz kareler siyah olacak!)';
    return {
      domain: 'negatif_sekiller',
      level,
      prompt,
      speech: prompt,
      stimulusSvg: renderBW(grid, N === 3 ? 34 : 26),
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Köşe karelerden başla! Üst soldaki kare siyahsa cevabın üst sol karesi beyaz olmalı.',
      explanation: 'Tablodaki her siyah kare beyaza, her beyaz kare siyaha dönüştürüldüğünde doğru negatif elde edilir.',
    };
  }

  // =========================================================================
  // 13. GÖRSEL ZEKA (Visual Synthesis: Superposition & Subtraction)
  // =========================================================================
  function genGorselZeka(level) {
    const mode = level <= 4 ? 'add' : level <= 7 ? R.pick(['add', 'sub']) : R.pick(['add', 'sub', 'xor']);
    const N = 3;
    const cols = R.sample(S.MAIN_COLORS, 2);
    const sigG = (g) => g.map((r) => r.map((x) => x || '_').join(',')).join('|');

    const empty = () => Array.from({ length: N }, () => Array(N).fill(null));
    const allCells = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) allCells.push([r, c]);

    let A = empty(), B = empty(), res = empty();
    let opSymbol = '+';
    let prompt = '';
    let hint = '';
    let explanation = '';

    if (mode === 'add') {
      opSymbol = '+';
      const picked = R.sample(allCells, level <= 2 ? 4 : 5);
      const splitAt = Math.floor(picked.length / 2);
      picked.slice(0, splitAt).forEach(([r, c]) => {
        A[r][c] = cols[0];
        res[r][c] = cols[0];
      });
      picked.slice(splitAt).forEach(([r, c]) => {
        B[r][c] = level <= 3 ? cols[0] : cols[1];
        res[r][c] = level <= 3 ? cols[0] : cols[1];
      });
      prompt = 'Bu iki şeffaf kart üst üste konulursa hangisi oluşur?';
      hint = 'Birinci karttaki ve ikinci karttaki tüm renkli kareler tek tabloda birleşir!';
      explanation = 'İki şeffaf kart üst üste getirildiğinde her iki karttaki dolu kareler birlikte görünür.';
    } else if (mode === 'sub') {
      opSymbol = '−';
      const picked = R.sample(allCells, 6);
      picked.forEach(([r, c]) => {
        A[r][c] = cols[0];
        res[r][c] = cols[0];
      });
      const toRemove = picked.slice(0, R.int(2, 3));
      toRemove.forEach(([r, c]) => {
        B[r][c] = cols[0];
        res[r][c] = null;
      });
      prompt = 'Birinci karttan, ikinci karttaki kareler ÇIKARILIRSA geriye ne kalır?';
      hint = 'İkinci kartta boyalı olan kareleri birinci karttan silip kalanlara bak!';
      explanation = 'İkinci karttaki konumlar birinci karttan çıkarıldığında yalnızca ortak olmayan kareler kalır.';
    } else {
      // XOR: Same overlapping spots cancel out!
      opSymbol = '⊕';
      const shared = R.sample(allCells, 2);
      const rem = allCells.filter(([r, c]) => !shared.some(([sr, sc]) => sr === r && sc === c));
      const onlyA = rem.slice(0, 2);
      const onlyB = rem.slice(2, 4);
      shared.forEach(([r, c]) => { A[r][c] = cols[0]; B[r][c] = cols[0]; });
      onlyA.forEach(([r, c]) => { A[r][c] = cols[0]; res[r][c] = cols[0]; });
      onlyB.forEach(([r, c]) => { B[r][c] = cols[0]; res[r][c] = cols[0]; });
      prompt = 'İki kart üst üste konuluyor! AYNI kareye denk gelenler siliniyor. Sonuç hangisi olur?';
      hint = 'Her iki kartta da aynı yerde bulunan kareleri yok say, sadece tek kartta olanları birleştir!';
      explanation = 'Çakışan ortak kareler birbirini götürür; yalnızca tek bir kartta bulunan kareler kalır.';
    }

    const drawMini = (g, ox, oy, cell = 24) => {
      let s = '';
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const fill = g[r][c] ? S.getColor(g[r][c]).fill : '#FFFFFF';
          s += `<rect x="${ox + c * cell}" y="${oy + r * cell}" width="${cell}" height="${cell}" rx="3" fill="${fill}" stroke="#334155" stroke-width="1.8"/>`;
        }
      }
      return s;
    };

    const stimulusSvg = S.svgWrap(
      drawMini(A, 12, 16, 24) +
        `<text x="102" y="62" text-anchor="middle" font-size="28" font-weight="900" fill="#4F46E5">${opSymbol}</text>` +
        drawMini(B, 122, 16, 24) +
        `<text x="212" y="62" text-anchor="middle" font-size="28" font-weight="900" fill="#4F46E5">=</text>` +
        `<rect x="232" y="16" width="72" height="72" rx="10" fill="#EEF2FF" stroke="#6366F1" stroke-width="3" stroke-dasharray="6 4"/>` +
        `<text x="268" y="64" text-anchor="middle" font-size="32" font-weight="900" fill="#4F46E5">?</text>`,
      316,
      104
    );

    const flipH = (g) => g.map((r) => [...r].reverse());
    const flipV = (g) => [...g].reverse().map((r) => [...r]);
    const shuffledCells = R.shuffle(allCells);
    const mutateAt = (g, idx, colIdx = 0) => {
      const cp = g.map((r) => [...r]);
      const [r, c] = shuffledCells[idx % shuffledCells.length];
      cp[r][c] = cp[r][c] ? null : cols[colIdx % cols.length];
      return cp;
    };
    const unionAll = () => {
      const u = empty();
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) u[r][c] = A[r][c] || B[r][c];
      return u;
    };

    const renderOpt = (g) => S.renderColorGrid(g, { cellSize: 24, pad: 7 });
    const built = S.buildOptions(
      { sig: sigG(res), svg: renderOpt(res) },
      [
        unionAll(),
        A,
        B,
        flipH(res),
        flipV(res),
        mutateAt(res, 0, 0),
        mutateAt(res, 1, 1),
        mutateAt(res, 2, 0),
        mutateAt(res, 3, 1),
      ].map((g) => ({
        sig: sigG(g),
        svg: renderOpt(g),
      }))
    );

    return {
      domain: 'gorsel_zeka',
      level,
      prompt,
      speech: prompt,
      stimulusSvg,
      options: built.options,
      correctIndex: built.correctIndex,
      hint,
      explanation,
    };
  }

  // =========================================================================
  // 14. İLİŞKİLENDİRME (Conceptual & Functional Association)
  // =========================================================================
  const ASSOC_PAIRS = [
    { a: 'soup', b: 'spoon', why: 'Sıcak çorbayı kaşık ile içeriz!' },
    { a: 'palette', b: 'easel', why: 'Ressam boya paletini resim şövalesiyle birlikte kullanır!' },
    { a: 'wheat', b: 'bread', why: 'Ekmek, buğdaydan elde edilen unla yapılır!' },
    { a: 'mouse', b: 'cheese', why: 'Fare peynir yemeyi çok sever!' },
    { a: 'cat', b: 'milkbowl', why: 'Kedi kaseden süt içer!' },
    { a: 'rocket', b: 'astronaut', why: 'Astronot uzaya roketle gider!' },
    { a: 'sun', b: 'sunglasses', why: 'Güneşli havada güneş gözlüğü takarız!' },
    { a: 'raincloud', b: 'umbrella', why: 'Yağmur yağdığında şemsiye kullanırız!' },
    { a: 'key', b: 'lock', why: 'Anahtar kilidi açar!' },
    { a: 'bee', b: 'flower', why: 'Arılar çiçeklerden bal özü toplar!' },
    { a: 'fish', b: 'aquarium', why: 'Balık akvaryumun içinde yaşar!' },
    { a: 'pencil', b: 'notebook', why: 'Kalemle deftere yazı yazarız!' },
    { a: 'rabbit', b: 'carrot', why: 'Tavşan havuç yemeyi çok sever!' },
    { a: 'hammer', b: 'nail', why: 'Çekiç ile çivi çakılır!' },
    { a: 'battery', b: 'flashlight', why: 'El feneri pil ile çalışır!' },
    { a: 'ship', b: 'anchor', why: 'Gemiler durmak için çapa atar!' },
    { a: 'flower', b: 'wateringcan', why: 'Çiçekleri sulama kabıyla sularız!' },
    { a: 'star_obj', b: 'telescope', why: 'Yıldızları teleskopla izleriz!' },
    { a: 'bird', b: 'nest', why: 'Kuşlar yuvalarında yaşar!' },
    { a: 'scissors', b: 'paper', why: 'Makas ile kağıt keseriz!' },
    { a: 'apple', b: 'tree', why: 'Elma ağaçta yetişir!' },
    { a: 'car', b: 'wheel', why: 'Araba tekerlekleriyle gider!' },
  ];

  const ASSOC_GROUPS = [
    { name: 'gökyüzünde uçanlar', items: ['bird', 'plane', 'balloon', 'butterfly'], outside: ['fish', 'car', 'anchor', 'carrot', 'lock', 'hammer'] },
    { name: 'uzay ve gökyüzü cisimleri', items: ['sun', 'moon', 'planet', 'star_obj'], outside: ['apple', 'scissors', 'hammer', 'carrot', 'cup', 'wheel'] },
    { name: 'canlı hayvanlar', items: ['fish', 'bird', 'rabbit', 'cat'], outside: ['rocket', 'clock', 'pencil', 'key', 'umbrella', 'book'] },
    { name: 'okul ve kırtasiye eşyaları', items: ['pencil', 'notebook', 'scissors', 'backpack'], outside: ['fish', 'sun', 'rabbit', 'ship', 'apple', 'tree'] },
    { name: 'ulaşım araçları', items: ['car', 'ship', 'plane', 'bicycle'], outside: ['flower', 'carrot', 'key', 'clock', 'apple', 'bee'] },
    { name: 'meyveler', items: ['apple', 'cherry', 'banana', 'strawberry'], outside: ['hammer', 'lock', 'car', 'clock', 'umbrella', 'key'] },
  ];

  function genIliskilendirme(level) {
    const renderIconCard = (ic) => S.svgWrap(S.renderIcon(ic, 50, 50, 0.88), 100, 100);

    if (level <= 4) {
      // Direct conceptual pair!
      const pair = R.pick(ASSOC_PAIRS);
      const flip = Math.random() < 0.5;
      const given = flip ? pair.b : pair.a;
      const answer = flip ? pair.a : pair.b;

      const forbidden = new Set([given, answer]);
      // Also exclude pairs that share given/answer (e.g. flower has bee & wateringcan)
      ASSOC_PAIRS.forEach((p) => {
        if (p.a === given || p.b === given) {
          forbidden.add(p.a);
          forbidden.add(p.b);
        }
      });
      const allIcons = Object.keys(S.ICON_LABELS).filter((k) => !forbidden.has(k));
      const distractors = R.sample(allIcons, 4);

      const stimulusSvg = S.svgWrap(
        `<rect x="12" y="10" width="96" height="96" rx="16" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2.5"/>` +
          S.renderIcon(given, 60, 58, 0.82) +
          `<text x="136" y="68" text-anchor="middle" font-size="30" font-weight="900" fill="#EC4899">↔</text>` +
          `<rect x="164" y="10" width="96" height="96" rx="16" fill="#FDF2F8" stroke="#EC4899" stroke-width="3" stroke-dasharray="6 4"/>` +
          `<text x="212" y="70" text-anchor="middle" font-size="38" font-weight="900" fill="#DB2777">?</text>`,
        272,
        116
      );

      const built = S.buildOptions(
        { sig: answer, svg: renderIconCard(answer) },
        distractors.map((ic) => ({ sig: ic, svg: renderIconCard(ic) }))
      );

      const prompt = 'Yukarıdaki resimle en çok ilişkili olan hangisidir?';
      return {
        domain: 'iliskilendirme',
        level,
        prompt,
        speech: prompt,
        stimulusSvg,
        options: built.options,
        correctIndex: built.correctIndex,
        hint: `Resimdeki nesneyi (${S.ICON_LABELS[given]}) nerede veya neyle birlikte kullanırız?`,
        explanation: pair.why,
      };
    }

    if (level <= 7) {
      // Group Membership: 3 items form a category, which 4th joins them?
      const grp = R.pick(ASSOC_GROUPS);
      const shuffled = R.shuffle(grp.items);
      const shown = shuffled.slice(0, 3);
      const answer = shuffled[3];
      const distractors = R.sample(grp.outside, 4);

      const stimulusSvg = S.svgWrap(
        shown
          .map(
            (ic, i) =>
              `<rect x="${10 + i * 94}" y="12" width="84" height="84" rx="14" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2.5"/>` +
              S.renderIcon(ic, 52 + i * 94, 54, 0.74)
          )
          .join('') +
          `<rect x="${10 + 3 * 94}" y="12" width="84" height="84" rx="14" fill="#FDF2F8" stroke="#EC4899" stroke-width="3" stroke-dasharray="6 4"/>` +
          `<text x="${52 + 3 * 94}" y="66" text-anchor="middle" font-size="36" font-weight="900" fill="#DB2777">?</text>`,
        386,
        108
      );

      const built = S.buildOptions(
        { sig: answer, svg: renderIconCard(answer) },
        distractors.map((ic) => ({ sig: ic, svg: renderIconCard(ic) }))
      );

      const prompt = 'Bu 3 resim aynı gruptadır. Aşağıdakilerden hangisi bu gruba katılır?';
      return {
        domain: 'iliskilendirme',
        level,
        prompt,
        speech: prompt,
        stimulusSvg,
        options: built.options,
        correctIndex: built.correctIndex,
        hint: 'Üç resmin ortak özelliğini düşün! Hepsi aynı türden şeyler.',
        explanation: `Bu gruptakilerin hepsi "${grp.name}" grubuna aittir. ${S.ICON_LABELS[answer]} da bu gruba katılır!`,
      };
    }

    // Levels 8-10: Conceptual Analogy! (A : B :: C : ?)
    const analogies = [
      { a: 'mouse', b: 'cheese', c: 'cat', d: 'milkbowl', why: 'Fare peynirle, kedi ise sütle beslenir!' },
      { a: 'tree', b: 'book', c: 'wheat', d: 'bread', why: 'Ağaçtan kağıt/kitap üretilir; buğdaydan ise ekmek üretilir!' },
      { a: 'palette', b: 'easel', c: 'pencil', d: 'notebook', why: 'Boya paleti şövaleyle, kalem ise defterle birlikte kullanılır!' },
      { a: 'soup', b: 'spoon', c: 'paper', d: 'scissors', why: 'Çorba için kaşık, kağıt kesmek için makas kullanılır!' },
      { a: 'bird', b: 'nest', c: 'fish', d: 'aquarium', why: 'Kuş yuvada, balık akvaryumda yaşar!' },
      { a: 'raincloud', b: 'umbrella', c: 'sun', d: 'sunglasses', why: 'Yağmurda şemsiye, güneşte gözlük kullanılır!' },
      { a: 'car', b: 'wheel', c: 'ship', d: 'anchor', why: 'Tekerlek arabanın, çapa geminin parçasıdır!' },
      { a: 'hammer', b: 'nail', c: 'key', d: 'lock', why: 'Çekiç çiviyi çakar, anahtar kilidi açar!' },
      { a: 'rabbit', b: 'carrot', c: 'bee', d: 'flower', why: 'Tavşan havuçtan, arı çiçekten beslenir!' },
      { a: 'battery', b: 'flashlight', c: 'rocket', d: 'astronaut', why: 'Pil el feneriyle, roket astronotla ilişkilidir!' },
    ];
    const an = R.pick(analogies);
    const forbidden = new Set([an.a, an.b, an.c, an.d]);
    const distractors = R.sample(Object.keys(S.ICON_LABELS).filter((k) => !forbidden.has(k)), 4);

    const box = (ic, x, y) =>
      `<rect x="${x}" y="${y}" width="76" height="76" rx="13" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2.5"/>` +
      S.renderIcon(ic, x + 38, y + 38, 0.68);

    const stimulusSvg = S.svgWrap(
      box(an.a, 14, 10) +
        `<text x="114" y="57" text-anchor="middle" font-size="26" font-weight="900" fill="#EC4899">→</text>` +
        box(an.b, 138, 10) +
        `<line x1="16" y1="98" x2="214" y2="98" stroke="#E2E8F0" stroke-width="2" stroke-dasharray="5 4"/>` +
        box(an.c, 14, 110) +
        `<text x="114" y="157" text-anchor="middle" font-size="26" font-weight="900" fill="#EC4899">→</text>` +
        `<rect x="138" y="110" width="76" height="76" rx="13" fill="#FDF2F8" stroke="#EC4899" stroke-width="3" stroke-dasharray="6 4"/>` +
        `<text x="176" y="160" text-anchor="middle" font-size="34" font-weight="900" fill="#DB2777">?</text>`,
      228,
      198
    );

    const built = S.buildOptions(
      { sig: an.d, svg: renderIconCard(an.d) },
      distractors.map((ic) => ({ sig: ic, svg: renderIconCard(ic) }))
    );

    const prompt = 'Üstteki iki resim arasındaki ilişkiyi bul! Alttaki soru işareti (?) yerine hangisi gelmelidir?';
    return {
      domain: 'iliskilendirme',
      level,
      prompt,
      speech: prompt,
      stimulusSvg,
      options: built.options,
      correctIndex: built.correctIndex,
      hint: `${S.ICON_LABELS[an.a]} ile ${S.ICON_LABELS[an.b]} arasındaki bağı ${S.ICON_LABELS[an.c]} için de kur!`,
      explanation: an.why,
    };
  }

  // =========================================================================
  // 15. GÖRSEL SIRALAMA (Visual Progression / Ordering)
  // =========================================================================
  function genGorselSiralama(level) {
    const color = R.pick(S.MAIN_COLORS);
    const shape = R.pick(['circle', 'square', 'triangle', 'star', 'hexagon']);
    const subtype =
      level <= 2
        ? R.pick(['count', 'fuel', 'size'])
        : level <= 5
        ? R.pick(['orbit', 'rotation', 'fuel', 'count'])
        : R.pick(['orbit', 'rotation', 'dualOrbit']);

    let frames = []; // [{ sig, inner }] drawn in 100x100
    let missingIdx = 3;
    let hint = '';
    let explanation = '';

    if (subtype === 'count') {
      const counts = Math.random() < 0.7 ? [1, 2, 3, 4] : [4, 3, 2, 1];
      missingIdx = level <= 3 ? 3 : R.pick([1, 2, 3]);
      frames = counts.map((cnt) => ({
        sig: `c_${cnt}`,
        inner: S.renderCountShapes({ shape, color, count: cnt }),
      }));
      hint = 'Her kutudaki şekil sayısını sırayla say: artıyor mu, azalıyor mu?';
      explanation = counts[0] < counts[1] ? 'Şekil sayısı her adımda 1 artıyor (1 → 2 → 3 → 4).' : 'Şekil sayısı her adımda 1 azalıyor (4 → 3 → 2 → 1).';
    } else if (subtype === 'size') {
      const radii = [12, 20, 29, 38];
      const ordered = Math.random() < 0.75 ? radii : [...radii].reverse();
      missingIdx = level <= 3 ? 3 : R.pick([1, 2]);
      frames = ordered.map((r) => ({
        sig: `r_${r}`,
        inner: S.renderShape({ shape, color, cx: 50, cy: 50, r }),
      }));
      hint = 'Şeklin boyutunu incele: adım adım büyüyor mu, küçülüyor mu?';
      explanation = 'Şekil soldan sağa doğru düzenli adımlarla boyut değiştiriyor.';
    } else if (subtype === 'fuel') {
      const levels = [1, 2, 3, 4];
      missingIdx = level <= 3 ? 3 : R.pick([1, 2, 3]);
      const drawTank = (lv) => {
        const fillCol = S.getColor(color).fill;
        let t = `<rect x="28" y="14" width="44" height="72" rx="8" fill="#FFFFFF" stroke="#1E293B" stroke-width="3"/>`;
        for (let i = 0; i < 4; i++) {
          const y = 68 - i * 16;
          if (i < lv) {
            t += `<rect x="33" y="${y}" width="34" height="13" rx="3" fill="${fillCol}"/>`;
          } else {
            t += `<rect x="33" y="${y}" width="34" height="13" rx="3" fill="#F1F5F9" stroke="#CBD5E1" stroke-width="1"/>`;
          }
        }
        return t;
      };
      frames = levels.map((lv) => ({ sig: `f_${lv}`, inner: drawTank(lv) }));
      hint = 'Roket yakıt deposundaki dolu çizgileri say! Her adımda kaç tane ekleniyor?';
      explanation = 'Yakıt deposu her adımda 1 seviye daha doluyor (1 → 2 → 3 → 4).';
    } else if (subtype === 'rotation') {
      const rotSh = R.pick(['arrow', 'crescent']);
      const step = level >= 6 ? 45 : 90;
      const start = R.pick([0, 90]);
      const angles = [0, 1, 2, 3].map((i) => (start + i * step) % 360);
      missingIdx = level <= 4 ? 3 : R.pick([2, 3]);
      frames = angles.map((ang) => ({
        sig: `rot_${ang}`,
        inner:
          `<circle cx="50" cy="50" r="38" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2"/>` +
          S.renderShape({ shape: rotSh, color, cx: 50, cy: 50, r: 28, rot: ang }),
      }));
      hint = 'Şeklin sivri ucunun saat yönünde nasıl döndüğünü izle!';
      explanation = `Şekil her adımda saat yönünde ${step} derece dönerek ilerliyor.`;
    } else if (subtype === 'orbit') {
      // Dot moves around 4 corners of a 2x2 grid clockwise (or counterclockwise)
      const cw = [
        [0, 0], [0, 1], [1, 1], [1, 0],
      ];
      const start = R.int(0, 3);
      const pts = [0, 1, 2, 3].map((i) => cw[(start + i) % 4]);
      missingIdx = level <= 5 ? 3 : R.pick([1, 2, 3]);
      const drawOrbit = ([r, c]) => {
        let g = `<rect x="14" y="14" width="72" height="72" rx="8" fill="#FFFFFF" stroke="#334155" stroke-width="2.5"/>
                 <line x1="50" y1="14" x2="50" y2="86" stroke="#CBD5E1" stroke-width="2"/>
                 <line x1="14" y1="50" x2="86" y2="50" stroke="#CBD5E1" stroke-width="2"/>`;
        g += S.renderShape({ shape: 'circle', color, cx: 32 + c * 36, cy: 32 + r * 36, r: 12 });
        return g;
      };
      frames = pts.map(([r, c]) => ({ sig: `orb_${r}_${c}`, inner: drawOrbit([r, c]) }));
      hint = 'Renkli top her adımda saat yönünde bir sonraki kutuya zıplıyor!';
      explanation = 'Top karelerin içinde saat yönünde düzenli olarak dönüyor.';
    } else {
      // Dual Orbit (Levels 6-10): 2 dots move on a 3x3 perimeter (one CW, color alternates)
      const perim = [[0,0],[0,1],[0,2],[1,2],[2,2],[2,1],[2,0],[1,0]];
      const start = R.int(0, 7);
      const step = 2;
      const color2 = S.MAIN_COLORS.find((c) => c !== color) || 'red';
      const states = [0, 1, 2, 3].map((i) => ({
        pos: perim[(start + i * step) % 8],
        col: i % 2 === 0 ? color : color2,
      }));
      missingIdx = R.pick([2, 3]);
      const drawDual = (st) => {
        let g = '';
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            g += `<rect x="${14 + c * 24}" y="${14 + r * 24}" width="24" height="24" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.8"/>`;
          }
        }
        g += S.renderShape({
          shape: 'star',
          color: st.col,
          cx: 26 + st.pos[1] * 24,
          cy: 26 + st.pos[0] * 24,
          r: 9,
        });
        return g;
      };
      frames = states.map((st) => ({ sig: `d_${st.pos[0]}_${st.pos[1]}_${st.col}`, inner: drawDual(st) }));
      hint = 'Yıldız köşelerde saat yönünde ilerliyor ve her adımda rengi değişiyor!';
      explanation = 'Yıldız bir sonraki köşeye geçerken rengini de sırayla değiştiriyor.';
    }

    const answer = frames[missingIdx];
    // Render 4-frame sequence stimulus with arrows
    const boxS = 72;
    const gap = 24;
    const totalW = 4 * boxS + 3 * gap + 24;
    let stim = '';
    frames.forEach((fr, idx) => {
      const x = 12 + idx * (boxS + gap);
      const y = 14;
      if (idx === missingIdx) {
        stim += `<rect x="${x}" y="${y}" width="${boxS}" height="${boxS}" rx="12" fill="#EEF2FF" stroke="#6366F1" stroke-width="3" stroke-dasharray="6 4"/>`;
        stim += `<text x="${x + boxS / 2}" y="${y + boxS / 2 + 12}" text-anchor="middle" font-size="32" font-weight="900" fill="#4F46E5">?</text>`;
      } else {
        stim += `<rect x="${x}" y="${y}" width="${boxS}" height="${boxS}" rx="12" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2.2"/>`;
        stim += `<g transform="translate(${x + 4} ${y + 4}) scale(0.64)">${fr.inner}</g>`;
      }
      if (idx < 3) {
        stim += `<text x="${x + boxS + gap / 2}" y="${y + boxS / 2 + 8}" text-anchor="middle" font-size="20" font-weight="900" fill="#94A3B8">→</text>`;
      }
    });

    const stimulusSvg = S.svgWrap(stim, totalW, boxS + 28);

    // Extra distractors beyond the other 3 frames
    const extraDistractors = [];
    if (subtype === 'count') {
      extraDistractors.push({ sig: 'c_5', inner: S.renderCountShapes({ shape, color: S.MAIN_COLORS.find((c) => c !== color), count: 2 }) });
    } else if (subtype === 'fuel') {
      extraDistractors.push({ sig: 'f_0', inner: `<rect x="28" y="14" width="44" height="72" rx="8" fill="#FFFFFF" stroke="#1E293B" stroke-width="3"/>` });
    }

    const allDistractors = [...frames.filter((f) => f.sig !== answer.sig), ...extraDistractors];
    const built = S.buildOptions(
      { sig: answer.sig, svg: S.svgWrap(answer.inner, 100, 100) },
      allDistractors.map((f) => ({ sig: f.sig, svg: S.svgWrap(f.inner, 100, 100) }))
    );

    const prompt = 'Görsel sıralamadaki düzeni bul! Soru işareti (?) yerine hangisi gelmelidir?';
    return {
      domain: 'gorsel_siralama',
      level,
      prompt,
      speech: prompt,
      stimulusSvg,
      options: built.options,
      correctIndex: built.correctIndex,
      hint,
      explanation,
    };
  }

  App.Generators.parca_butun = genParcaButun;
  App.Generators.negatif_sekiller = genNegatifSekiller;
  App.Generators.gorsel_zeka = genGorselZeka;
  App.Generators.iliskilendirme = genIliskilendirme;
  App.Generators.gorsel_siralama = genGorselSiralama;
})(window);
