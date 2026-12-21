/* ============================================================
   BİLSEM Uzay Akademisi — Logic & Pattern Galaxy Generators (5 Domains)
   6. Matris (matris)
   7. Örüntü (oruntu)
   8. Mantıksal İlişki (mantiksal_iliski)
   9. Şifreleme (sifreleme)
   10. Algoritma (algoritma)
   ============================================================ */
(function (global) {
  'use strict';

  const App = (global.BilsemApp = global.BilsemApp || {});
  App.Generators = App.Generators || {};
  const S = App.SVG;
  const R = S.Rand;

  function renderCellToken(spec, size = 100) {
    const inner = S.renderCountShapes({
      shape: spec.shape,
      color: spec.color,
      count: spec.count || 1,
      rot: spec.rot || 0,
      hollow: !!spec.hollow,
      innerDot: !!spec.innerDot,
      innerShape: spec.innerShape || null,
      innerColor: spec.innerColor || 'white',
      r: spec.r || 30,
    });
    return S.svgWrap(inner, 100, 100);
  }

  function tokenSig(spec) {
    return [
      spec.shape,
      spec.color,
      spec.count || 1,
      spec.rot || 0,
      spec.hollow ? 1 : 0,
      spec.innerDot ? 1 : 0,
      spec.innerShape || '',
      spec.innerColor || '',
      spec.r || 30,
    ].join('_');
  }

  // =========================================================================
  // 6. MATRİS (Raven Progressive 2x2 and 3x3 Visual Matrices)
  // =========================================================================
  function genMatris(level) {
    const shapes = R.sample(['circle', 'square', 'triangle', 'star', 'diamond', 'hexagon'], 4);
    const colors = R.sample(S.MAIN_COLORS, 4);

    const is3x3 = level >= 6;
    let grid = [];
    let answer = null;
    let hint = '';
    let explanation = '';

    if (!is3x3) {
      // 2x2 Matrix
      const ruleType = level <= 2 ? R.pick(['rowShape_colColor', 'countStep']) : R.pick(['rowShape_colColor', 'hollowCol', 'rotRow', 'dotCol']);

      if (ruleType === 'rowShape_colColor') {
        grid = [
          [{ shape: shapes[0], color: colors[0] }, { shape: shapes[0], color: colors[1] }],
          [{ shape: shapes[1], color: colors[0] }, { shape: shapes[1], color: colors[1] }],
        ];
        hint = 'Satırlarda şekiller aynı kalıyor, sütunlarda renkler aynı kalıyor!';
        explanation = `Alt satırdaki şekil aynı kalmalı, sağ sütundaki renk (${S.getColor(colors[1]).name}) uygulanmalı.`;
      } else if (ruleType === 'countStep') {
        const s0 = shapes[0], s1 = shapes[1];
        grid = [
          [{ shape: s0, color: colors[0], count: 1 }, { shape: s0, color: colors[0], count: 2 }],
          [{ shape: s1, color: colors[1], count: 1 }, { shape: s1, color: colors[1], count: 2 }],
        ];
        hint = 'Soldan sağa geçince şekillerin sayısı nasıl değişmiş?';
        explanation = 'Her satırda soldan sağa şekil sayısı 1 iken 2 oluyor!';
      } else if (ruleType === 'hollowCol') {
        grid = [
          [{ shape: shapes[0], color: colors[0], hollow: false }, { shape: shapes[0], color: colors[0], hollow: true }],
          [{ shape: shapes[1], color: colors[1], hollow: false }, { shape: shapes[1], color: colors[1], hollow: true }],
        ];
        hint = 'Sol sütundaki şekillerin içi dolu, sağ sütundakilerin içi nasıl?';
        explanation = 'Sağ sütunda her şeklin içi boş (çerçeve) haline dönüşüyor.';
      } else if (ruleType === 'rotRow') {
        const rotShape = R.pick(['arrow', 'crescent', 'semi']);
        grid = [
          [{ shape: rotShape, color: colors[0], rot: 0 }, { shape: rotShape, color: colors[0], rot: 90 }],
          [{ shape: rotShape, color: colors[1], rot: 180 }, { shape: rotShape, color: colors[1], rot: 270 }],
        ];
        hint = 'Soldan sağa şeklin hangi yöne döndüğüne dikkat et!';
        explanation = 'Her satırda şekil saat yönünde 90 derece (bir çeyrek tur) dönüyor.';
      } else {
        grid = [
          [{ shape: shapes[0], color: colors[0], innerDot: false }, { shape: shapes[0], color: colors[1], innerDot: true }],
          [{ shape: shapes[1], color: colors[0], innerDot: false }, { shape: shapes[1], color: colors[1], innerDot: true }],
        ];
        hint = 'Hem rengin hem de ortadaki noktanın nasıl değiştiğine bak!';
        explanation = 'Sağ sütuna geçince renk değişiyor ve şeklin ortasına bir nokta ekleniyor.';
      }
      answer = grid[1][1];
    } else {
      // 3x3 Raven Matrix!
      const ruleType =
        level <= 7
          ? R.pick(['latin_shape_color', 'rowShape_colCount'])
          : R.pick(['latin_shape_color', 'latin_plus_dot', 'rowShape_colRot']);

      if (ruleType === 'latin_shape_color') {
        // Every row and column has all 3 shapes and all 3 colors!
        const s = shapes.slice(0, 3);
        const c = colors.slice(0, 3);
        grid = [
          [{ shape: s[0], color: c[0] }, { shape: s[1], color: c[1] }, { shape: s[2], color: c[2] }],
          [{ shape: s[1], color: c[2] }, { shape: s[2], color: c[0] }, { shape: s[0], color: c[1] }],
          [{ shape: s[2], color: c[1] }, { shape: s[0], color: c[2] }, { shape: s[1], color: c[0] }],
        ];
        hint = 'Her satırda ve sütunda 3 farklı şekil ve 3 farklı renk mutlaka birer kez bulunmalı!';
        explanation = 'Son satırda eksik olan şekil ve eksik olan rengi birleştirdiğimizde doğru cevap ortaya çıkar.';
      } else if (ruleType === 'rowShape_colCount') {
        const s = shapes.slice(0, 3);
        const c = colors.slice(0, 3);
        grid = [0, 1, 2].map((r) =>
          [0, 1, 2].map((col) => ({
            shape: s[r],
            color: c[(r + col) % 3],
            count: col + 1,
          }))
        );
        hint = 'Satırlarda şekil sabit, sütunlarda sayı 1 → 2 → 3 artıyor. Eksik rengi de kontrol et!';
        explanation = '3. satırın şeklinden 3 adet olmalı ve satırdaki eksik renk kullanılmalıdır.';
      } else if (ruleType === 'latin_plus_dot') {
        const s = shapes.slice(0, 3);
        const c = colors.slice(0, 3);
        grid = [
          [{ shape: s[0], color: c[0], innerDot: false }, { shape: s[1], color: c[1], innerDot: true }, { shape: s[2], color: c[2], hollow: true }],
          [{ shape: s[1], color: c[2], hollow: true }, { shape: s[2], color: c[0], innerDot: false }, { shape: s[0], color: c[1], innerDot: true }],
          [{ shape: s[2], color: c[1], innerDot: true }, { shape: s[0], color: c[2], hollow: true }, { shape: s[1], color: c[0], innerDot: false }],
        ];
        hint = 'Her satırda: 1 dolu, 1 noktalı, 1 içi boş şekil var. Şekil ve renkleri de kontrol et!';
        explanation = 'Her satır ve sütunda şekil, renk ve dolgu stili (dolu/noktalı/boş) birer kez yer alır.';
      } else {
        const c = colors.slice(0, 3);
        const rotShapes = ['arrow', 'crescent', 'semi'];
        grid = [0, 1, 2].map((r) =>
          [0, 1, 2].map((col) => ({
            shape: rotShapes[r],
            color: c[(r + col) % 3],
            rot: col * 90,
          }))
        );
        hint = 'Her satırda şekil soldan sağa 90° dönüyor. Renklerin dağılımına da bak!';
        explanation = '3. sütunda şekil 180 derece dönmüş olmalı ve satırdaki eksik renkte olmalıdır.';
      }
      answer = grid[2][2];
    }

    // Render stimulus matrix SVG
    const N = is3x3 ? 3 : 2;
    const cellSize = is3x3 ? 72 : 88;
    const pad = 10;
    const totalW = N * cellSize + pad * 2;
    let mSvg = `<rect x="2" y="2" width="${totalW - 4}" height="${totalW - 4}" rx="16" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2.5"/>`;

    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const x = pad + c * cellSize;
        const y = pad + r * cellSize;
        const isMissing = r === N - 1 && c === N - 1;
        if (isMissing) {
          mSvg += `<rect x="${x + 3}" y="${y + 3}" width="${cellSize - 6}" height="${cellSize - 6}" rx="10" fill="#EEF2FF" stroke="#6366F1" stroke-width="3" stroke-dasharray="6 4"/>`;
          mSvg += `<text x="${x + cellSize / 2}" y="${y + cellSize / 2 + 12}" text-anchor="middle" font-size="34" font-weight="900" fill="#4F46E5">?</text>`;
        } else {
          mSvg += `<rect x="${x + 3}" y="${y + 3}" width="${cellSize - 6}" height="${cellSize - 6}" rx="10" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2"/>`;
          const inner = S.renderCountShapes({ ...grid[r][c], r: 30 });
          const sc = (cellSize - 12) / 100;
          mSvg += `<g transform="translate(${x + 6} ${y + 6}) scale(${sc.toFixed(3)})">${inner}</g>`;
        }
      }
    }

    const stimulusSvg = S.svgWrap(mSvg, totalW, totalW);

    // Smart Distractors (rotation distractors only for non-90°-symmetric directional shapes!)
    const isDirectional = ['arrow', 'crescent', 'semi'].includes(answer.shape);
    const altColors = colors.filter((c) => c !== answer.color);
    const altShapes = shapes.filter((s) => s !== answer.shape);
    const candList = [
      ...(isDirectional
        ? [
            { ...answer, rot: ((answer.rot || 0) + 90) % 360 },
            { ...answer, rot: ((answer.rot || 0) + 180) % 360 },
          ]
        : []),
      { ...answer, color: altColors[0] || 'red' },
      { ...answer, shape: altShapes[0] || 'star' },
      { ...answer, color: altColors[1] || altColors[0] || 'blue', shape: altShapes[1] || altShapes[0] || 'diamond' },
      { ...answer, hollow: !answer.hollow },
      { ...answer, innerDot: !answer.innerDot },
      { ...answer, count: answer.count ? ((answer.count % 3) + 1) : 2 },
    ];

    const built = S.buildOptions(
      { sig: tokenSig(answer), svg: renderCellToken(answer) },
      candList.map((t) => ({ sig: tokenSig(t), svg: renderCellToken(t) }))
    );

    const prompt = 'Tablodaki kuralı bul! Soru işareti (?) yerine hangi şekil gelmelidir?';
    return {
      domain: 'matris',
      level,
      prompt,
      speech: 'Tablodaki gizli kuralı bul! Soru işareti yerine hangi şekil gelmelidir?',
      stimulusSvg,
      options: built.options,
      correctIndex: built.correctIndex,
      hint,
      explanation,
    };
  }

  // =========================================================================
  // 7. ÖRÜNTÜ (Pattern Recognition)
  // =========================================================================
  function genOruntu(level) {
    const shapes = R.sample(['circle', 'square', 'triangle', 'star', 'diamond', 'heart', 'hexagon'], 4);
    const colors = R.sample(S.MAIN_COLORS, 4);

    let seq = [];
    let missingIdx = 5;
    let hint = '';
    let explanation = '';

    if (level <= 2) {
      // ABABAB -> last missing
      const A = { shape: shapes[0], color: colors[0] };
      const B = { shape: shapes[1], color: colors[1] };
      seq = [A, B, A, B, A, B];
      missingIdx = 5;
      hint = 'Şekiller sırayla bir ondan bir bundan tekrar ediyor!';
      explanation = 'Örüntü A - B - A - B şeklinde tekrar ediyor. Sıradaki şekil B olmalıdır.';
    } else if (level <= 4) {
      // AAB or ABC
      const pat = R.pick(['ABC', 'AAB']);
      if (pat === 'ABC') {
        const A = { shape: shapes[0], color: colors[0] };
        const B = { shape: shapes[1], color: colors[1] };
        const C = { shape: shapes[2], color: colors[2] };
        seq = [A, B, C, A, B, C];
        missingIdx = 5;
        hint = 'Üçlü grubu (1 - 2 - 3) bul ve tekrarını izle!';
        explanation = 'Her üç şekilden sonra aynı sıra başa dönüyor.';
      } else {
        const A = { shape: shapes[0], color: colors[0] };
        const B = { shape: shapes[1], color: colors[1] };
        seq = [A, A, B, A, A, B];
        missingIdx = 5;
        hint = 'İki tane aynı şekilden sonra hangisi geliyor?';
        explanation = 'Örüntü iki aynı şekil, bir farklı şekil (A-A-B) düzeninde ilerliyor.';
      }
    } else if (level <= 6) {
      // Missing in the MIDDLE of an ABC or AABB sequence!
      const A = { shape: shapes[0], color: colors[0] };
      const B = { shape: shapes[1], color: colors[1] };
      const C = { shape: shapes[2], color: colors[2] };
      seq = [A, B, C, A, B, C, A];
      missingIdx = R.pick([3, 4]);
      hint = 'Soru işaretinin hem solundaki hem sağındaki komşu şekillere bak!';
      explanation = 'Üçlü tekrar düzeninde ortada eksik bırakılan halka komşularından anlaşılır.';
    } else if (level <= 8) {
      // Dual independent rules! Shapes cycle period 3, Colors cycle period 2!
      const s = shapes.slice(0, 3);
      const c = colors.slice(0, 2);
      seq = [0, 1, 2, 3, 4, 5].map((i) => ({ shape: s[i % 3], color: c[i % 2] }));
      missingIdx = 5;
      hint = 'Şekilleri ayrı, renkleri ayrı takip et! Şekiller 3’lü, renkler 2’li tekrar ediyor.';
      explanation = 'Şekiller 3 adımda bir, renkler ise 2 adımda bir tekrar ederek birleşiyor.';
    } else {
      // Growing / count + dual rule: 1, 2, 3, 1, 2, 3 while shape alternates A, B, A, B, A, B
      const s = shapes.slice(0, 2);
      const c = colors.slice(0, 3);
      seq = [0, 1, 2, 3, 4, 5].map((i) => ({
        shape: s[i % 2],
        color: c[i % 3],
        count: (i % 3) + 1,
      }));
      missingIdx = R.pick([4, 5]);
      hint = 'Hem şekli, hem rengi, hem de kutunun içindeki adet sayısını ayrı ayrı izle!';
      explanation = 'Şekiller 2’li, renkler ve adetler 3’lü döngüyle ilerliyor.';
    }

    const answer = seq[missingIdx];
    const cell = 64;
    const gap = 8;
    const pad = 12;
    const totalW = seq.length * cell + (seq.length - 1) * gap + pad * 2;
    let svg = '';
    seq.forEach((item, idx) => {
      const x = pad + idx * (cell + gap);
      const y = 14;
      if (idx === missingIdx) {
        svg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="12" fill="#EEF2FF" stroke="#6366F1" stroke-width="3" stroke-dasharray="6 4"/>`;
        svg += `<text x="${x + cell / 2}" y="${y + cell / 2 + 12}" text-anchor="middle" font-size="32" font-weight="900" fill="#4F46E5">?</text>`;
      } else {
        svg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="12" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>`;
        const inner = S.renderCountShapes({ ...item, r: 30 });
        svg += `<g transform="translate(${x + 4} ${y + 4}) scale(0.56)">${inner}</g>`;
      }
    });

    const stimulusSvg = S.svgWrap(svg, totalW, cell + 28);

    const candDistractors = [
      ...seq.filter((x) => tokenSig(x) !== tokenSig(answer)),
      { ...answer, color: colors.find((c) => c !== answer.color) || 'red' },
      { ...answer, shape: shapes.find((s) => s !== answer.shape) || 'star' },
      { ...answer, color: colors[3], shape: shapes[3] },
    ];

    const built = S.buildOptions(
      { sig: tokenSig(answer), svg: renderCellToken(answer) },
      candDistractors.map((t) => ({ sig: tokenSig(t), svg: renderCellToken(t) }))
    );

    const prompt = 'Örüntüdeki soru işareti (?) yerine hangi şekil gelmelidir?';
    return {
      domain: 'oruntu',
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
  // 8. MANTIKSAL İLİŞKİ (Visual Analogies: A → B :: C → ?)
  // =========================================================================
  function genMantiksalIliski(level) {
    const shapes = R.sample(['circle', 'square', 'triangle', 'star', 'diamond', 'hexagon'], 4);
    const colors = R.sample(S.MAIN_COLORS, 4);

    let A, B, C, D, hint, explanation;

    if (level <= 2) {
      const rule = R.pick(['double', 'hollow', 'sizeUp']);
      if (rule === 'double') {
        A = { shape: shapes[0], color: colors[0], count: 1 };
        B = { shape: shapes[0], color: colors[0], count: 2 };
        C = { shape: shapes[1], color: colors[1], count: 1 };
        D = { shape: shapes[1], color: colors[1], count: 2 };
        hint = 'Birinci şekilden ikinciye geçerken şeklin adedi nasıl değişmiş?';
        explanation = '1 şekil 2 şekle çıkmış! Aynı kuralı üçüncü şekle uygulayınca 2 tane olur.';
      } else if (rule === 'hollow') {
        A = { shape: shapes[0], color: colors[0], hollow: false };
        B = { shape: shapes[0], color: colors[0], hollow: true };
        C = { shape: shapes[1], color: colors[1], hollow: false };
        D = { shape: shapes[1], color: colors[1], hollow: true };
        hint = 'İlk şeklin içi doluydu, sonra içi ne oldu?';
        explanation = 'Dolu şekil içi boş çerçeveye dönüşmüş. Üçüncü şeklin de içi boş olmalı!';
      } else {
        A = { shape: shapes[0], color: colors[0], r: 17 };
        B = { shape: shapes[0], color: colors[0], r: 34 };
        C = { shape: shapes[1], color: colors[1], r: 17 };
        D = { shape: shapes[1], color: colors[1], r: 34 };
        hint = 'İlk şeklin boyutuna dikkat et: küçüldü mü, büyüdü mü?';
        explanation = 'Küçük şekil büyük şekle dönüşmüş!';
      }
    } else if (level <= 6) {
      const rule = R.pick(['innerOuterSwap', 'addInnerDotColor', 'rotate90']);
      if (rule === 'innerOuterSwap') {
        A = { shape: shapes[0], color: colors[0], innerShape: shapes[1], innerColor: colors[1] };
        B = { shape: shapes[1], color: colors[1], innerShape: shapes[0], innerColor: colors[0] };
        C = { shape: shapes[2], color: colors[2], innerShape: shapes[3], innerColor: colors[3] };
        D = { shape: shapes[3], color: colors[3], innerShape: shapes[2], innerColor: colors[2] };
        hint = 'İçteki şekil ile dıştaki şekil yer değiştirmiş!';
        explanation = 'İçteki şekil dışarıya, dıştaki şekil içeriye kendi renkleriyle yer değiştiriyor.';
      } else if (rule === 'addInnerDotColor') {
        A = { shape: shapes[0], color: colors[0], innerDot: false };
        B = { shape: shapes[0], color: colors[1], innerDot: true };
        C = { shape: shapes[1], color: colors[0], innerDot: false };
        D = { shape: shapes[1], color: colors[1], innerDot: true };
        hint = 'Hem renk değişmiş hem de şeklin ortasına bir nokta gelmiş!';
        explanation = `Şekil ${S.getColor(colors[1]).name} renge dönüşüyor ve ortasına nokta ekleniyor.`;
      } else {
        const sA = R.pick(['arrow', 'crescent']);
        const sC = sA === 'arrow' ? 'triangle' : 'arrow';
        A = { shape: sA, color: colors[0], rot: 0 };
        B = { shape: sA, color: colors[0], rot: 180 };
        C = { shape: sC, color: colors[1], rot: 0 };
        D = { shape: sC, color: colors[1], rot: 180 };
        hint = 'İlk şekil ters (baş aşağı) dönmüş!';
        explanation = 'Şekil yarım tur (180°) dönerek baş aşağı duruyor.';
      }
    } else {
      // Double transformation (swap inner-outer AND keep colors OR flip count + hollow)
      const rule = R.pick(['swapKeepColor', 'doubleAndHollow']);
      if (rule === 'swapKeepColor') {
        // Shapes swap inner/outer while colors STAY in outer/inner positions!
        A = { shape: shapes[0], color: colors[0], innerShape: shapes[1], innerColor: colors[1] };
        B = { shape: shapes[1], color: colors[0], innerShape: shapes[0], innerColor: colors[1] };
        C = { shape: shapes[2], color: colors[2], innerShape: shapes[3], innerColor: colors[3] };
        D = { shape: shapes[3], color: colors[2], innerShape: shapes[2], innerColor: colors[3] };
        hint = 'Dikkat! Sadece şekiller yer değiştiriyor ama renkler yerinde kalıyor!';
        explanation = 'İçteki ve dıştaki şekiller yer değiştirirken dış renk dışta, iç renk içte sabit kalıyor.';
      } else {
        A = { shape: shapes[0], color: colors[0], count: 1, hollow: false };
        B = { shape: shapes[0], color: colors[0], count: 3, hollow: true };
        C = { shape: shapes[1], color: colors[1], count: 1, hollow: false };
        D = { shape: shapes[1], color: colors[1], count: 3, hollow: true };
        hint = 'İki kural birden var: Sayı kaç oldu ve şekillerin içi nasıl oldu?';
        explanation = '1 dolu şekil, 3 tane içi boş şekle dönüşüyor!';
      }
    }

    const drawBox = (spec, x, y, isQ = false) => {
      if (isQ) {
        return `<rect x="${x}" y="${y}" width="78" height="78" rx="14" fill="#EEF2FF" stroke="#6366F1" stroke-width="3" stroke-dasharray="6 4"/>
                <text x="${x + 39}" y="${y + 52}" text-anchor="middle" font-size="36" font-weight="900" fill="#4F46E5">?</text>`;
      }
      const inner = S.renderCountShapes({ ...spec, r: spec.r || 30 });
      return `<rect x="${x}" y="${y}" width="78" height="78" rx="14" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2.5"/>
              <g transform="translate(${x + 5} ${y + 5}) scale(0.68)">${inner}</g>`;
    };

    const stimulusSvg = S.svgWrap(
      // Row 1: A -> B
      drawBox(A, 16, 10) +
        `<text x="118" y="58" text-anchor="middle" font-size="28" font-weight="900" fill="#4F46E5">→</text>` +
        drawBox(B, 142, 10) +
        `<line x1="20" y1="100" x2="216" y2="100" stroke="#E2E8F0" stroke-width="2" stroke-dasharray="5 4"/>` +
        // Row 2: C -> ?
        drawBox(C, 16, 112) +
        `<text x="118" y="160" text-anchor="middle" font-size="28" font-weight="900" fill="#4F46E5">→</text>` +
        drawBox(null, 142, 112, true),
      236,
      202
    );

    const distractors = [
      C,
      B,
      { ...D, color: colors.find((c) => c !== D.color) || 'red' },
      { ...D, shape: shapes.find((s) => s !== D.shape) || 'star' },
      { ...D, hollow: !D.hollow },
      { ...D, count: (D.count || 1) === 2 ? 3 : 2 },
      D.innerShape ? { ...D, innerColor: D.color, color: D.innerColor } : { ...D, innerDot: !D.innerDot },
    ];

    const built = S.buildOptions(
      { sig: tokenSig(D), svg: renderCellToken(D) },
      distractors.map((t) => ({ sig: tokenSig(t), svg: renderCellToken(t) }))
    );

    const prompt = 'Üstteki iki şekil arasındaki ilişkiyi bul! Alttaki soru işareti (?) yerine ne gelmelidir?';
    return {
      domain: 'mantiksal_iliski',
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
  // 9. ŞİFRELEME (Visual Ciphering / Symbol Coding — Iconic BİLSEM Area!)
  // =========================================================================
  function genSifreleme(level) {
    const iconPool = R.sample(
      ['rocket', 'sun', 'star_obj', 'moon', 'planet', 'flower', 'apple', 'car', 'fish', 'key'],
      4
    );
    const useDigits = level <= 4 || Math.random() < 0.6;
    const codePool = useDigits
      ? R.sample(['1', '2', '3', '4', '5', '6', '7', '8', '9'], 4)
      : R.sample(
          [
            { shape: 'circle', color: 'red' },
            { shape: 'square', color: 'blue' },
            { shape: 'triangle', color: 'green' },
            { shape: 'diamond', color: 'purple' },
            { shape: 'star', color: 'orange' },
          ],
          4
        );

    const mapping = {};
    iconPool.forEach((ic, i) => {
      mapping[ic] = codePool[i];
    });

    let clues = [];
    let query = [];

    if (level <= 2) {
      // Clear 2 clues of length 2 (using 3 symbols with 1 shared)
      clues = [
        [iconPool[0], iconPool[1]],
        [iconPool[1], iconPool[2]],
      ];
      query = [iconPool[2], iconPool[0]];
    } else if (level <= 5) {
      // 3-item clues, 3 symbols uniquely mapped
      clues = [
        [iconPool[0], iconPool[1], iconPool[2]],
        [iconPool[2], iconPool[0], iconPool[1]],
      ];
      query = [iconPool[1], iconPool[2], iconPool[0]];
    } else if (level <= 7) {
      // 4 symbols across 2-3 clues with one repeated symbol
      clues = [
        [iconPool[0], iconPool[1], iconPool[2]],
        [iconPool[2], iconPool[3], iconPool[0]],
      ];
      query = [iconPool[3], iconPool[1], iconPool[0]];
    } else {
      // 4-length cipher with repeated icon inside query!
      clues = [
        [iconPool[0], iconPool[1], iconPool[2], iconPool[3]],
        [iconPool[3], iconPool[0], iconPool[1], iconPool[2]],
      ];
      query = [iconPool[2], iconPool[0], iconPool[3], iconPool[0]];
    }
    const len = query.length;

    const codeKey = (val) => (typeof val === 'string' ? val : `${val.shape}_${val.color}`);
    const seqSig = (codes) => codes.map(codeKey).join('-');
    const answerCodes = query.map((ic) => mapping[ic]);

    const renderCodeToken = (val, x, y, size) => {
      if (typeof val === 'string') {
        return `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="8" fill="#FEF3C7" stroke="#F59E0B" stroke-width="2"/>
                <text x="${x + size / 2}" y="${y + size * 0.72}" text-anchor="middle" font-size="${Math.round(size * 0.62)}" font-weight="900" fill="#B45309">${val}</text>`;
      }
      const sc = (size - 4) / 100;
      return `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="8" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2"/>
              <g transform="translate(${x + 2} ${y + 2}) scale(${sc.toFixed(3)})">${S.renderShape({ ...val, r: 34 })}</g>`;
    };

    // Stimulus: clue rows + query row
    const itemS = len === 4 ? 36 : 42;
    const gap = 6;
    const groupW = len * itemS + (len - 1) * gap;
    const eqW = 36;
    const totalW = groupW * 2 + eqW + 32;
    const rowH = itemS + 14;
    const totalH = (clues.length + 1) * rowH + 22;

    let stim = '';
    clues.forEach((row, rIdx) => {
      const y = 10 + rIdx * rowH;
      stim += `<rect x="6" y="${y - 4}" width="${totalW - 12}" height="${itemS + 8}" rx="12" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>`;
      row.forEach((ic, i) => {
        const x = 16 + i * (itemS + gap);
        stim += S.renderIcon(ic, x + itemS / 2, y + itemS / 2, itemS / 100);
      });
      stim += `<text x="${16 + groupW + eqW / 2}" y="${y + itemS * 0.68}" text-anchor="middle" font-size="22" font-weight="900" fill="#64748B">=</text>`;
      row.forEach((ic, i) => {
        const x = 16 + groupW + eqW + i * (itemS + gap);
        stim += renderCodeToken(mapping[ic], x, y, itemS);
      });
    });

    // Query row
    const qy = 16 + clues.length * rowH;
    stim += `<rect x="6" y="${qy - 4}" width="${totalW - 12}" height="${itemS + 8}" rx="12" fill="#EEF2FF" stroke="#6366F1" stroke-width="2.5"/>`;
    query.forEach((ic, i) => {
      const x = 16 + i * (itemS + gap);
      stim += S.renderIcon(ic, x + itemS / 2, qy + itemS / 2, itemS / 100);
    });
    stim += `<text x="${16 + groupW + eqW / 2}" y="${qy + itemS * 0.68}" text-anchor="middle" font-size="22" font-weight="900" fill="#4F46E5">=</text>`;
    stim += `<rect x="${16 + groupW + eqW}" y="${qy}" width="${groupW}" height="${itemS}" rx="10" fill="#FFFFFF" stroke="#6366F1" stroke-width="2.5" stroke-dasharray="6 4"/>`;
    stim += `<text x="${16 + groupW + eqW + groupW / 2}" y="${qy + itemS * 0.72}" text-anchor="middle" font-size="26" font-weight="900" fill="#4F46E5">?</text>`;

    const stimulusSvg = S.svgWrap(stim, totalW, totalH);

    // Render an option card showing code sequence
    const renderCodeOption = (codes) => {
      const sz = codes.length === 4 ? 28 : codes.length === 3 ? 34 : 42;
      const g = 5;
      const w = codes.length * sz + (codes.length - 1) * g + 16;
      const h = sz + 24;
      let inner = '';
      codes.forEach((v, i) => {
        inner += renderCodeToken(v, 8 + i * (sz + g), 12, sz);
      });
      return S.svgWrap(inner, w, h);
    };

    // Distractors: reversed order, swapped adjacent pair, 1 wrong code
    const rev = [...answerCodes].reverse();
    const swap01 = [...answerCodes];
    [swap01[0], swap01[1]] = [swap01[1], swap01[0]];
    const swapLast = [...answerCodes];
    [swapLast[len - 1], swapLast[len - 2]] = [swapLast[len - 2], swapLast[len - 1]];
    const wrongOne = [...answerCodes];
    wrongOne[0] = codePool.find((c) => codeKey(c) !== codeKey(wrongOne[0])) || codePool[0];
    const wrongMid = [...answerCodes];
    wrongMid[len - 1] = codePool.find((c) => codeKey(c) !== codeKey(wrongMid[len - 1])) || codePool[1];

    const built = S.buildOptions(
      { sig: seqSig(answerCodes), svg: renderCodeOption(answerCodes) },
      [rev, swap01, swapLast, wrongOne, wrongMid].map((arr) => ({ sig: seqSig(arr), svg: renderCodeOption(arr) }))
    );

    const prompt = 'Yukarıdaki şifre tablosuna göre alttaki şekillerin şifresi hangisidir?';
    return {
      domain: 'sifreleme',
      level,
      prompt,
      speech: prompt,
      stimulusSvg,
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Her şeklin tam karşısındaki sıradaki kodu tek tek bul! İlk şeklin kodu ile başla.',
      explanation: 'Yukarıdaki satırlarda her şeklin kendi sırasındaki karşılığı verilmiştir. Aynı sırayı alttaki şekillere uyguluyoruz.',
    };
  }

  // =========================================================================
  // 10. ALGORİTMA (Grid Coding & Rocket Pathfinding!)
  // =========================================================================
  function genAlgoritma(level) {
    const N = level <= 3 ? 3 : level <= 7 ? 4 : 5;
    const dirs = {
      R: { dr: 0, dc: 1, sym: '→', color: '#2563EB', name: 'Sağ' },
      L: { dr: 0, dc: -1, sym: '←', color: '#8B5CF6', name: 'Sol' },
      U: { dr: -1, dc: 0, sym: '↑', color: '#10B981', name: 'Yukarı' },
      D: { dr: 1, dc: 0, sym: '↓', color: '#F97316', name: 'Aşağı' },
    };

    const pathLen = level <= 2 ? 2 : level <= 4 ? 3 : level <= 7 ? 4 : 5;
    const mode = Math.random() < 0.55 ? 'find_code' : 'find_destination';

    // Generate a clean non-self-intersecting path on NxN grid
    let start, pathCoords, commands;
    for (let tries = 0; tries < 40; tries++) {
      const sr = R.int(0, N - 1);
      const sc = R.int(0, N - 1);
      const coords = [[sr, sc]];
      const cmds = [];
      let r = sr, c = sc;
      let ok = true;
      for (let step = 0; step < pathLen; step++) {
        const validMoves = Object.keys(dirs).filter((k) => {
          const nr = r + dirs[k].dr;
          const nc = c + dirs[k].dc;
          return nr >= 0 && nr < N && nc >= 0 && nc < N && !coords.some(([cr, cc]) => cr === nr && cc === nc);
        });
        if (!validMoves.length) {
          ok = false;
          break;
        }
        const move = R.pick(validMoves);
        r += dirs[move].dr;
        c += dirs[move].dc;
        coords.push([r, c]);
        cmds.push(move);
      }
      if (ok && cmds.length === pathLen) {
        start = [sr, sc];
        pathCoords = coords;
        commands = cmds;
        break;
      }
    }

    const goal = pathCoords[pathCoords.length - 1];
    // Place asteroid obstacles ONLY on cells NOT on the path
    const freeCells = [];
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (!pathCoords.some(([pr, pc]) => pr === r && pc === c)) {
          freeCells.push([r, c]);
        }
      }
    }
    const numObstacles = Math.min(freeCells.length, level <= 2 ? 1 : level <= 5 ? 2 : 3);
    const obstacles = R.sample(freeCells, numObstacles);

    function simulate(cmds) {
      let r = start[0], c = start[1];
      for (const k of cmds) {
        r += dirs[k].dr;
        c += dirs[k].dc;
        if (r < 0 || r >= N || c < 0 || c >= N) return null;
        if (obstacles.some(([or, oc]) => or === r && oc === c)) return null;
      }
      return [r, c];
    }

    const drawGrid = (extraItems = []) => {
      const cell = N === 3 ? 52 : N === 4 ? 44 : 38;
      const pad = 10;
      const size = N * cell + pad * 2;
      let g = `<rect x="2" y="2" width="${size - 4}" height="${size - 4}" rx="14" fill="#0F172A" stroke="#334155" stroke-width="2.5"/>`;
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const x = pad + c * cell;
          const y = pad + r * cell;
          g += `<rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="7" fill="#1E293B" stroke="#334155" stroke-width="1.5"/>`;
        }
      }
      // Obstacles (asteroids)
      obstacles.forEach(([r, c]) => {
        const cx = pad + (c + 0.5) * cell;
        const cy = pad + (r + 0.5) * cell;
        g += `<circle cx="${cx}" cy="${cy}" r="${cell * 0.3}" fill="#64748B" stroke="#94A3B8" stroke-width="2"/>
              <circle cx="${cx - 4}" cy="${cy - 3}" r="${cell * 0.08}" fill="#334155"/>
              <circle cx="${cx + 5}" cy="${cy + 4}" r="${cell * 0.06}" fill="#334155"/>`;
      });
      // Rocket at start
      const rx = pad + (start[1] + 0.5) * cell;
      const ry = pad + (start[0] + 0.5) * cell;
      g += S.renderIcon('rocket', rx, ry, (cell * 0.85) / 100);

      // Extra items (star or candidate planets)
      extraItems.forEach((it) => {
        const ix = pad + (it.c + 0.5) * cell;
        const iy = pad + (it.r + 0.5) * cell;
        g += S.renderIcon(it.icon, ix, iy, (cell * 0.8) / 100);
      });
      return { g, size };
    };

    const renderArrowStrip = (cmds, boxSize = 30) => {
      const gap = 4;
      const w = cmds.length * boxSize + (cmds.length - 1) * gap + 12;
      const h = boxSize + 14;
      let inner = '';
      cmds.forEach((k, i) => {
        const x = 6 + i * (boxSize + gap);
        const y = 7;
        const d = dirs[k];
        inner += `<rect x="${x}" y="${y}" width="${boxSize}" height="${boxSize}" rx="7" fill="${d.color}" stroke="#0F172A" stroke-width="1.5"/>
                  <text x="${x + boxSize / 2}" y="${y + boxSize * 0.74}" text-anchor="middle" font-size="${Math.round(boxSize * 0.65)}" font-weight="900" fill="#FFFFFF">${d.sym}</text>`;
      });
      return S.svgWrap(inner, w, h);
    };

    if (mode === 'find_code') {
      const { g, size } = drawGrid([{ r: goal[0], c: goal[1], icon: 'star_obj' }]);
      const stimulusSvg = S.svgWrap(g, size, size);

      // Build wrong command options that DO NOT reach the goal safely!
      const distractorCmds = [];
      const keys = ['R', 'L', 'U', 'D'];
      for (let t = 0; t < 60 && distractorCmds.length < 8; t++) {
        const cp = [...commands];
        const idx = R.int(0, cp.length - 1);
        cp[idx] = R.pick(keys.filter((k) => k !== cp[idx]));
        const end = simulate(cp);
        if (!end || end[0] !== goal[0] || end[1] !== goal[1]) {
          distractorCmds.push(cp);
        }
      }
      // Also reverse commands if it doesn't accidentally hit goal
      const rev = [...commands].reverse();
      const revEnd = simulate(rev);
      if (!revEnd || revEnd[0] !== goal[0] || revEnd[1] !== goal[1]) {
        distractorCmds.unshift(rev);
      }

      const sz = commands.length >= 5 ? 24 : commands.length === 4 ? 27 : 32;
      const built = S.buildOptions(
        { sig: commands.join(''), svg: renderArrowStrip(commands, sz) },
        distractorCmds.map((c) => ({ sig: c.join(''), svg: renderArrowStrip(c, sz) }))
      );

      const prompt = 'Roketi taşlara (asteroidlere) çarpmadan yıldıza götüren kod hangisidir?';
      return {
        domain: 'algoritma',
        level,
        prompt,
        speech: 'Roketi taşlara çarpmadan yıldıza götüren ok komutları hangisidir?',
        stimulusSvg,
        options: built.options,
        correctIndex: built.correctIndex,
        hint: 'Roketin olduğu kareden başla ve her ok için parmağınla 1 kare ilerle!',
        explanation: `Doğru rota sırasıyla: ${commands.map((k) => dirs[k].name).join(' → ')}.`,
      };
    }

    // Mode B: Given command strip, which destination icon does the rocket reach?
    const destIcons = R.sample(['star_obj', 'planet', 'moon', 'sun'], 4);
    const otherSpots = [];
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (
          (r === start[0] && c === start[1]) ||
          (r === goal[0] && c === goal[1]) ||
          obstacles.some(([or, oc]) => or === r && oc === c)
        ) {
          continue;
        }
        otherSpots.push([r, c]);
      }
    }
    const decoys = R.sample(otherSpots, 3);
    const targets = [
      { r: goal[0], c: goal[1], icon: destIcons[0], isGoal: true },
      ...decoys.map(([r, c], i) => ({ r, c, icon: destIcons[i + 1], isGoal: false })),
    ];

    const { g, size } = drawGrid(targets);
    // Combine grid + command strip cleanly into one stimulus SVG
    const cmdBox = 30;
    const cmdW = commands.length * cmdBox + (commands.length - 1) * 5;
    const fullW = Math.max(size, cmdW + 30);
    const gx = (fullW - size) / 2;
    const cx = (fullW - cmdW) / 2;
    let stripInner = '';
    commands.forEach((k, i) => {
      const x = cx + i * (cmdBox + 5);
      const y = size + 12;
      stripInner += `<rect x="${x}" y="${y}" width="${cmdBox}" height="${cmdBox}" rx="7" fill="${dirs[k].color}" stroke="#0F172A" stroke-width="1.5"/>
                     <text x="${x + cmdBox / 2}" y="${y + 22}" text-anchor="middle" font-size="20" font-weight="900" fill="#FFFFFF">${dirs[k].sym}</text>`;
    });

    const stimulusSvg = S.svgWrap(`<g transform="translate(${gx} 0)">${g}</g>${stripInner}`, fullW, size + 50);

    const built = S.buildOptions(
      { sig: destIcons[0], svg: S.svgWrap(S.renderIcon(destIcons[0], 50, 50, 0.85), 100, 100) },
      destIcons.slice(1).map((ic) => ({ sig: ic, svg: S.svgWrap(S.renderIcon(ic, 50, 50, 0.85), 100, 100) }))
    );

    const prompt = 'Roket alttaki ok komutlarını sırayla takip ederse hangi hedefe ulaşır?';
    return {
      domain: 'algoritma',
      level,
      prompt,
      speech: prompt,
      stimulusSvg,
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Her ok 1 kare ilerlemek demektir! Soldan sağa tek tek sayarak ilerle.',
      explanation: `Roket ${commands.map((k) => dirs[k].name).join(' → ')} adımlarını izleyerek ${S.ICON_LABELS[destIcons[0]]} hedefine ulaşır.`,
    };
  }

  App.Generators.matris = genMatris;
  App.Generators.oruntu = genOruntu;
  App.Generators.mantiksal_iliski = genMantiksalIliski;
  App.Generators.sifreleme = genSifreleme;
  App.Generators.algoritma = genAlgoritma;
})(window);
