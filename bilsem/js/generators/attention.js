/* ============================================================
   BİLSEM Uzay Akademisi — Attention & Memory Galaxy Generators (4 Domains)
   16. Dikkat (dikkat)
   17. Eşleştirme (eslestirme)
   18. Dizilim (dizilim)
   19. Kısa Süreli Bellek (kisa_sureli_bellek)
   ============================================================ */
(function (global) {
  'use strict';

  const App = (global.BilsemApp = global.BilsemApp || {});
  App.Generators = App.Generators || {};
  const S = App.SVG;
  const R = S.Rand;

  // =========================================================================
  // 16. DİKKAT (Selective Attention: Odd-One-Out, Target Counting, Micro-Diff)
  // =========================================================================
  function genDikkat(level) {
    if (level <= 3 || (level <= 6 && Math.random() < 0.45)) {
      return genDikkatOddRobot(level);
    }
    if (level <= 7) {
      return genDikkatCounting(level);
    }
    return genDikkatMicroGrid(level);
  }

  function genDikkatOddRobot(level) {
    // 4 cute space robots: 3 are 100% identical, 1 has a crisp subtle visual difference!
    const bodyCol = R.pick(['blue', 'green', 'purple', 'orange']);
    const accentCol = R.pick(S.MAIN_COLORS.filter((c) => c !== bodyCol));
    const eyeShape = R.pick(['circle', 'square']);
    const antennaType = R.pick(['ball', 'star']);
    const mouthSmile = Math.random() < 0.5;
    const chestCount = R.pick([2, 3]);

    const baseSpec = {
      bodyCol,
      accentCol,
      eyeShape,
      antennaType,
      mouthSmile,
      chestCount,
      earCol: accentCol,
    };

    // Choose 1 crisp difference for the odd one out
    const diffKinds =
      level <= 2
        ? ['mouth', 'chest', 'antenna']
        : ['ear', 'eye', 'mouth', 'chest', 'antenna'];
    const diff = R.pick(diffKinds);
    const oddSpec = { ...baseSpec };
    let expText = '';
    if (diff === 'mouth') {
      oddSpec.mouthSmile = !baseSpec.mouthSmile;
      expText = 'Farklı olan robotun ağız ifadesi diğer üçünden farklı!';
    } else if (diff === 'chest') {
      oddSpec.chestCount = baseSpec.chestCount === 2 ? 3 : 2;
      expText = 'Farklı olan robotun göğsündeki düğme sayısı diğerlerinden farklı!';
    } else if (diff === 'antenna') {
      oddSpec.antennaType = baseSpec.antennaType === 'ball' ? 'star' : 'ball';
      expText = 'Farklı olan robotun anteninin ucundaki şekil diğerlerinden farklı!';
    } else if (diff === 'eye') {
      oddSpec.eyeShape = baseSpec.eyeShape === 'circle' ? 'square' : 'circle';
      expText = 'Farklı olan robotun gözlerinin şekli diğer üçünden farklı!';
    } else {
      oddSpec.earCol = S.MAIN_COLORS.find((c) => c !== bodyCol && c !== accentCol) || 'red';
      expText = 'Farklı olan robotun kulaklarının rengi diğerlerinden farklı!';
    }

    const drawRobot = (sp) => {
      const bc = S.getColor(sp.bodyCol).fill;
      const ac = S.getColor(sp.accentCol).fill;
      const ec = S.getColor(sp.earCol).fill;
      const st = '#1E293B';
      let g = '';
      // Antenna
      g += `<line x1="50" y1="26" x2="50" y2="12" stroke="${st}" stroke-width="3.5"/>`;
      if (sp.antennaType === 'ball') {
        g += `<circle cx="50" cy="11" r="6" fill="${ac}" stroke="${st}" stroke-width="2"/>`;
      } else {
        g += S.renderShape({ shape: 'star', color: sp.accentCol, cx: 50, cy: 11, r: 7, strokeWidth: 1.8 });
      }
      // Ears
      g += `<rect x="16" y="38" width="9" height="18" rx="4" fill="${ec}" stroke="${st}" stroke-width="2.2"/>`;
      g += `<rect x="75" y="38" width="9" height="18" rx="4" fill="${ec}" stroke="${st}" stroke-width="2.2"/>`;
      // Head
      g += `<rect x="24" y="25" width="52" height="40" rx="11" fill="${bc}" stroke="${st}" stroke-width="3"/>`;
      // Eyes
      if (sp.eyeShape === 'circle') {
        g += `<circle cx="39" cy="41" r="6" fill="#FFFFFF" stroke="${st}" stroke-width="2"/><circle cx="39" cy="41" r="2.5" fill="${st}"/>`;
        g += `<circle cx="61" cy="41" r="6" fill="#FFFFFF" stroke="${st}" stroke-width="2"/><circle cx="61" cy="41" r="2.5" fill="${st}"/>`;
      } else {
        g += `<rect x="33" y="35" width="12" height="12" rx="2" fill="#FFFFFF" stroke="${st}" stroke-width="2"/><circle cx="39" cy="41" r="2.5" fill="${st}"/>`;
        g += `<rect x="55" y="35" width="12" height="12" rx="2" fill="#FFFFFF" stroke="${st}" stroke-width="2"/><circle cx="61" cy="41" r="2.5" fill="${st}"/>`;
      }
      // Mouth
      if (sp.mouthSmile) {
        g += `<path d="M 38 54 Q 50 62 62 54" stroke="#FFFFFF" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
      } else {
        g += `<line x1="39" y1="56" x2="61" y2="56" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round"/>`;
      }
      // Torso & buttons
      g += `<rect x="30" y="67" width="40" height="24" rx="7" fill="${bc}" stroke="${st}" stroke-width="3"/>`;
      const xs = sp.chestCount === 2 ? [43, 57] : [38, 50, 62];
      xs.forEach((bx) => {
        g += `<circle cx="${bx}" cy="79" r="4.2" fill="${ac}" stroke="${st}" stroke-width="1.6"/>`;
      });
      return S.svgWrap(g, 100, 100);
    };

    // Place 1 odd robot + 3 identical normal robots directly in A/B/C/D options!
    const correctIndex = R.int(0, 3);
    const options = [0, 1, 2, 3].map((i) => ({
      svg: drawRobot(i === correctIndex ? oddSpec : baseSpec),
      sig: i === correctIndex ? 'odd' : `same_${i}`,
    }));

    const stimulusSvg = S.svgWrap(
      `<rect x="10" y="10" width="260" height="68" rx="16" fill="#FEF3C7" stroke="#F59E0B" stroke-width="2.5"/>
       <text x="140" y="39" text-anchor="middle" font-size="16" font-weight="900" fill="#92400E">🔎 DİKKAT RADARI</text>
       <text x="140" y="61" text-anchor="middle" font-size="13.5" font-weight="700" fill="#B45309">Üç robot birebir aynı, sadece BİRİ farklı!</text>`,
      280,
      88
    );

    const prompt = 'Aşağıdaki robotlardan hangisi diğer üçünden FARKLIDIR?';
    return {
      domain: 'dikkat',
      level,
      allowDuplicateDistractorSvgs: true,
      prompt,
      speech: 'Aşağıdaki dört robottan üçü birebir aynı, sadece biri farklı! Farklı olan robotu dikkatle bul!',
      stimulusSvg,
      options,
      correctIndex,
      hint: 'Robotların antenine, gözlerine, kulaklarına, ağzına ve düğmelerine sırayla bak!',
      explanation: expText,
    };
  }

  function genDikkatCounting(level) {
    // Visual Target Scan & Counting in a 4x4 grid!
    const targetShape = R.pick(['triangle', 'star', 'arrow', 'diamond', 'heart']);
    const targetColor = R.pick(S.MAIN_COLORS);
    const otherShapes = S.SHAPE_NAMES.filter((s) => s !== targetShape);
    const otherColors = S.MAIN_COLORS.filter((c) => c !== targetColor);

    const rows = 3;
    const cols = level <= 5 ? 4 : 5;
    const totalCells = rows * cols;
    const targetCount = R.int(3, Math.min(6, Math.floor(totalCells * 0.45)));

    const items = [];
    for (let i = 0; i < targetCount; i++) {
      items.push({ shape: targetShape, color: targetColor, rot: 0, isTarget: true });
    }
    while (items.length < totalCells) {
      const trapType = R.int(0, 2);
      if (trapType === 0) {
        // Same shape, wrong color!
        items.push({ shape: targetShape, color: R.pick(otherColors), rot: 0 });
      } else if (trapType === 1) {
        // Same color, wrong shape!
        items.push({ shape: R.pick(otherShapes), color: targetColor, rot: 0 });
      } else if (targetShape === 'triangle' || targetShape === 'arrow') {
        // Same shape & color, UPSIDE DOWN (for high attention!)
        items.push({ shape: targetShape, color: targetColor, rot: 180 });
      } else {
        items.push({ shape: R.pick(otherShapes), color: R.pick(otherColors), rot: 0 });
      }
    }
    const gridItems = R.shuffle(items);

    const cell = 44;
    const pad = 10;
    const gridW = cols * cell + pad * 2;
    const gridH = rows * cell + pad * 2;
    const topBand = 58;

    let stim = `<rect x="6" y="4" width="${gridW - 12}" height="46" rx="12" fill="#FEF3C7" stroke="#F59E0B" stroke-width="2"/>`;
    stim += `<text x="${gridW / 2 - 26}" y="33" text-anchor="end" font-size="14" font-weight="900" fill="#92400E">ARANAN ŞEKİL:</text>`;
    stim += `<g transform="translate(${gridW / 2 - 14} 6) scale(0.42)">${S.renderShape({ shape: targetShape, color: targetColor, r: 34 })}</g>`;

    stim += `<rect x="4" y="${topBand}" width="${gridW - 8}" height="${gridH - 4}" rx="14" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2.5"/>`;
    gridItems.forEach((it, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const x = pad + c * cell;
      const y = topBand + pad + r * cell;
      stim += `<rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="6" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="1.5"/>`;
      stim += `<g transform="translate(${x + 3} ${y + 3}) scale(0.38)">${S.renderShape({ shape: it.shape, color: it.color, rot: it.rot, r: 32 })}</g>`;
    });

    const stimulusSvg = S.svgWrap(stim, gridW, topBand + gridH + 4);

    const numCard = (n) =>
      S.svgWrap(
        `<rect x="10" y="10" width="80" height="80" rx="18" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2.5"/>
         <text x="50" y="61" text-anchor="middle" font-size="38" font-weight="900" fill="#1E293B">${n}</text>
         <text x="50" y="81" text-anchor="middle" font-size="11" font-weight="800" fill="#64748B">Tane</text>`,
        100,
        100
      );

    const nums = R.shuffle([targetCount - 2, targetCount - 1, targetCount + 1, targetCount + 2].filter((n) => n >= 1));
    const built = S.buildOptions(
      { sig: String(targetCount), svg: numCard(targetCount) },
      nums.map((n) => ({ sig: String(n), svg: numCard(n) }))
    );

    const prompt = 'Tabloda yukarıdaki aranan şeklin BİREBİR AYNISINDAN (aynı renk ve yön) kaç tane var?';
    return {
      domain: 'dikkat',
      level,
      prompt,
      speech: 'Tabloda yukarıda gösterilen şeklin rengi ve yönü birebir aynı olan kaç tane var? Dikkatle say!',
      stimulusSvg,
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Satır satır soldan sağa doğru tarayarak say! Ters dönmüş veya farklı renkli olanları sayma.',
      explanation: `Aranan şeklin birebir aynısından tabloda tam ${targetCount} tane vardır.`,
    };
  }

  function genDikkatMicroGrid(level) {
    // 3x3 Symbol Grid Exact Copy Hunt (distractors swap 2 cells or change 1 color!)
    const shapes = R.sample(['circle', 'square', 'triangle', 'star', 'diamond'], 4);
    const colors = R.sample(S.MAIN_COLORS, 4);
    const grid = [0, 1, 2].map(() =>
      [0, 1, 2].map(() => ({ shape: R.pick(shapes), color: R.pick(colors) }))
    );

    const sigG = (g) => g.map((r) => r.map((x) => `${x.shape}_${x.color}`).join(',')).join('|');
    const renderSymGrid = (g, cell = 30) => {
      const pad = 6;
      const w = 3 * cell + pad * 2;
      let inner = `<rect x="2" y="2" width="${w - 4}" height="${w - 4}" rx="10" fill="#FFFFFF" stroke="#64748B" stroke-width="2.2"/>`;
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const x = pad + c * cell;
          const y = pad + r * cell;
          inner += `<rect x="${x + 1}" y="${y + 1}" width="${cell - 2}" height="${cell - 2}" rx="4" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="1"/>`;
          inner += `<g transform="translate(${x + 2} ${y + 2}) scale(${((cell - 4) / 100).toFixed(3)})">${S.renderShape({
            shape: g[r][c].shape,
            color: g[r][c].color,
            r: 34,
          })}</g>`;
        }
      }
      return S.svgWrap(inner, w, w);
    };

    const mutateCell = (g, mode) => {
      const cp = g.map((r) => r.map((x) => ({ ...x })));
      if (mode === 0) {
        // Swap two distinct cells
        for (let t = 0; t < 20; t++) {
          const r1 = R.int(0, 2), c1 = R.int(0, 2), r2 = R.int(0, 2), c2 = R.int(0, 2);
          if (cp[r1][c1].shape !== cp[r2][c2].shape || cp[r1][c1].color !== cp[r2][c2].color) {
            [cp[r1][c1], cp[r2][c2]] = [cp[r2][c2], cp[r1][c1]];
            break;
          }
        }
      } else if (mode === 1) {
        const r = R.int(0, 2), c = R.int(0, 2);
        cp[r][c].color = colors.find((k) => k !== cp[r][c].color) || colors[0];
      } else {
        const r = R.int(0, 2), c = R.int(0, 2);
        cp[r][c].shape = shapes.find((k) => k !== cp[r][c].shape) || shapes[0];
      }
      return cp;
    };

    const built = S.buildOptions(
      { sig: sigG(grid), svg: renderSymGrid(grid, 27) },
      [mutateCell(grid, 0), mutateCell(grid, 1), mutateCell(grid, 2), mutateCell(grid, 0), mutateCell(grid, 1)].map((g) => ({
        sig: sigG(g),
        svg: renderSymGrid(g, 27),
      }))
    );

    const prompt = 'Yukarıdaki 3×3 tablonun BİREBİR AYNISINI dikkatle bul!';
    return {
      domain: 'dikkat',
      level,
      prompt,
      speech: prompt,
      stimulusSvg: renderSymGrid(grid, 38),
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Önce köşelerdeki şekilleri kontrol et, sonra orta satıra bakarak yanlış şıkları ele!',
      explanation: 'Doğru şıktaki tüm 9 kutucuğun hem şekli hem rengi yukarıdaki tabloyla birebir aynıdır.',
    };
  }

  // =========================================================================
  // 17. EŞLEŞTİRME (Exact Shadow / Multi-Feature Badge / Contour Matching)
  // =========================================================================
  function genEslestirme(level) {
    if (level <= 3) {
      // Exact Shadow Matching of Asymmetric Space Emblems!
      const variant = R.int(0, 7);
      const colors = R.sample(S.MAIN_COLORS, 3);
      const rot = R.pick([0, 90, 180, 270]);
      const rawColor = S.transformGroup(S.renderAsymmetricFigure(variant, colors[0], colors[1], colors[2]), { rot }, 50, 50);

      const toShadow = (v, r, fx = false) => {
        const darkFig = S.transformGroup(S.renderAsymmetricFigure(v, 'dark', 'dark', 'dark'), { rot: r, flipX: fx }, 50, 50);
        return S.svgWrap(
          `<rect x="4" y="4" width="92" height="92" rx="14" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2"/>${darkFig}`,
          100,
          100
        );
      };

      const stimulusSvg = S.svgWrap(
        `<rect x="6" y="6" width="108" height="108" rx="16" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2.5"/>
         <g transform="translate(10 10)">${rawColor}</g>`,
        120,
        120
      );

      const otherV = (variant + 1) % 8;
      const built = S.buildOptions(
        { sig: `v${variant}_r${rot}_f0`, svg: toShadow(variant, rot, false) },
        [
          { sig: `v${variant}_r${rot}_f1`, svg: toShadow(variant, rot, true) },
          { sig: `v${variant}_r${(rot + 90) % 360}_f0`, svg: toShadow(variant, (rot + 90) % 360, false) },
          { sig: `v${variant}_r${(rot + 180) % 360}_f0`, svg: toShadow(variant, (rot + 180) % 360, false) },
          { sig: `v${otherV}_r${rot}_f0`, svg: toShadow(otherV, rot, false) },
        ]
      );

      const prompt = 'Bu renkli şeklin DOĞRU GÖLGESİ hangisidir?';
      return {
        domain: 'eslestirme',
        level,
        prompt,
        speech: prompt,
        stimulusSvg,
        options: built.options,
        correctIndex: built.correctIndex,
        hint: 'Şeklin dış çizgisine ve çıkıntılarının hangi yöne baktığına dikkat et!',
        explanation: 'Doğru gölge, şekil hiç döndürülmeden ve ters çevrilmeden oluşan tam siluettir.',
      };
    }

    if (level <= 7) {
      // Multi-Feature Space Badge Matching (4 attributes: outer shape/color, inner shape/color, top dot color, stripe!)
      const shapes = R.sample(['circle', 'square', 'hexagon', 'diamond'], 3);
      const innerShs = R.sample(['star', 'triangle', 'heart', 'cross'], 3);
      const cols = R.sample(S.MAIN_COLORS, 4);

      const target = {
        outer: shapes[0],
        outerCol: cols[0],
        inner: innerShs[0],
        innerCol: cols[1],
        badgePos: R.pick(['top', 'bottom']),
        badgeCol: cols[2],
      };

      const sigBadge = (b) => `${b.outer}_${b.outerCol}_${b.inner}_${b.innerCol}_${b.badgePos}_${b.badgeCol}`;
      const renderBadge = (b) => {
        const by = b.badgePos === 'top' ? 16 : 84;
        const inner =
          S.renderShape({ shape: b.outer, color: b.outerCol, cx: 50, cy: 50, r: 35 }) +
          S.renderShape({ shape: b.inner, color: b.innerCol, cx: 50, cy: 50, r: 17 }) +
          `<circle cx="50" cy="${by}" r="8" fill="${S.getColor(b.badgeCol).fill}" stroke="#1E293B" stroke-width="2.5"/>`;
        return S.svgWrap(inner, 100, 100);
      };

      const distractors = [
        { ...target, badgePos: target.badgePos === 'top' ? 'bottom' : 'top' },
        { ...target, innerCol: cols[3] },
        { ...target, outerCol: cols[3] },
        { ...target, inner: innerShs[1] },
        { ...target, badgeCol: cols[3] },
      ];

      const built = S.buildOptions(
        { sig: sigBadge(target), svg: renderBadge(target) },
        distractors.map((d) => ({ sig: sigBadge(d), svg: renderBadge(d) }))
      );

      const prompt = 'Bu uzay rozetinin BİREBİR EŞİNİ (ikizini) bul!';
      return {
        domain: 'eslestirme',
        level,
        prompt,
        speech: prompt,
        stimulusSvg: S.svgWrap(
          `<rect x="6" y="6" width="108" height="108" rx="16" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2.5"/>
           <g transform="translate(10 10)">${renderBadge(target).replace(/<svg[^>]*>|<\/svg>/g, '')}</g>`,
          120,
          120
        ),
        options: built.options,
        correctIndex: built.correctIndex,
        hint: 'Dış şekle, içteki şeklin rengine ve küçük noktanın üstte mi altta mı olduğuna bak!',
        explanation: 'Tüm özellikleri (dış şekil, iç şekil, renkler ve nokta konumu) birebir eşleşen tek şık doğrudur.',
      };
    }

    // Levels 8-10: Lock-and-Key Complementary Contour Matching!
    const slots = 5;
    const heights = Array.from({ length: slots }, () => R.int(1, 3)); // tooth depths 1..3
    // Ensure asymmetric so reverse isn't identical
    if (heights.join('') === [...heights].reverse().join('')) {
      heights[0] = (heights[0] % 3) + 1;
    }
    const barColor = R.pick(['blue', 'purple', 'orange', 'green']);
    const compColor = S.MAIN_COLORS.find((c) => c !== barColor) || 'yellow';

    // Top piece has teeth pointing DOWN of lengths h[i] (1..3); complementary bottom piece has teeth pointing UP of lengths (4 - h[i])!
    const drawContour = (arr, isTop, colKey) => {
      const w = 100, h = 84;
      const bw = 16, startX = 10;
      const unit = 14;
      const fill = S.getColor(colKey).fill;
      let pts = [];
      if (isTop) {
        pts.push(`${startX},8`, `${startX + slots * bw},8`);
        for (let i = slots - 1; i >= 0; i--) {
          const y = 16 + arr[i] * unit;
          pts.push(`${startX + (i + 1) * bw},${y}`, `${startX + i * bw},${y}`);
        }
      } else {
        pts.push(`${startX},76`, `${startX + slots * bw},76`);
        for (let i = slots - 1; i >= 0; i--) {
          const y = 68 - arr[i] * unit;
          pts.push(`${startX + (i + 1) * bw},${y}`, `${startX + i * bw},${y}`);
        }
      }
      return S.svgWrap(`<polygon points="${pts.join(' ')}" fill="${fill}" stroke="#1E293B" stroke-width="2.5" stroke-linejoin="round"/>`, w, h);
    };

    const complement = heights.map((v) => 4 - v);
    const sigArr = (a) => a.join('-');
    const revComp = [...complement].reverse();
    const alt1 = [...complement]; alt1[1] = (alt1[1] % 3) + 1;
    const alt2 = [...complement]; alt2[3] = (alt2[3] % 3) + 1;
    const alt3 = [...heights];

    const built = S.buildOptions(
      { sig: sigArr(complement), svg: drawContour(complement, false, compColor) },
      [revComp, alt1, alt2, alt3].map((a) => ({ sig: sigArr(a), svg: drawContour(a, false, compColor) }))
    );

    const prompt = 'Yukarıdaki anahtar parçasına boşluk kalmadan TAM KİLİTLENEN alt parça hangisidir?';
    return {
      domain: 'eslestirme',
      level,
      prompt,
      speech: prompt,
      stimulusSvg: drawContour(heights, true, barColor),
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Üstteki uzun dişin altına kısa parça, kısa dişin altına ise uzun parça gelmelidir!',
      explanation: 'Doğru alt parça, üstteki her girinti ve çıkıntıyı tam karşılayarak arada boşluk bırakmaz.',
    };
  }

  // =========================================================================
  // 18. DİZİLİM (Spatial Shelf Arrangement, Swaps & Positional Rules)
  // =========================================================================
  function genDizilim(level) {
    const pool = ['rocket', 'planet', 'star_obj', 'moon', 'sun', 'robot', 'astronaut', 'flower'];
    const renderRow = (items, boxS = 30) => {
      const gap = 4;
      const w = items.length * boxS + (items.length - 1) * gap + 12;
      const h = boxS + 16;
      let s = '';
      items.forEach((ic, i) => {
        const x = 6 + i * (boxS + gap);
        s += `<rect x="${x}" y="8" width="${boxS}" height="${boxS}" rx="7" fill="#FFFFFF" stroke="#94A3B8" stroke-width="1.8"/>`;
        s += S.renderIcon(ic, x + boxS / 2, 8 + boxS / 2, (boxS - 4) / 100);
      });
      return S.svgWrap(s, w, h);
    };

    if (level <= 4) {
      // Visual Swap on 3-slot (L1-2) or 4-slot (L3-4) shelf with clear curved double swap arrow!
      const n = level <= 2 ? 3 : 4;
      const items = R.sample(pool, n);
      const [iA, iB] = R.sample(Array.from({ length: n }, (_, i) => i), 2).sort((a, b) => a - b);

      const ans = [...items];
      [ans[iA], ans[iB]] = [ans[iB], ans[iA]];

      const cell = 64, gap = 10, pad = 16;
      const totalW = n * cell + (n - 1) * gap + pad * 2;
      let stim = '';
      items.forEach((ic, idx) => {
        const x = pad + idx * (cell + gap);
        const y = 44;
        const hi = idx === iA || idx === iB;
        stim += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="12" fill="${hi ? '#FEF3C7' : '#FFFFFF'}" stroke="${hi ? '#F59E0B' : '#94A3B8'}" stroke-width="${hi ? 3 : 2}"/>`;
        stim += S.renderIcon(ic, x + cell / 2, y + cell / 2, 0.56);
        stim += `<text x="${x + cell / 2}" y="${y + cell + 16}" text-anchor="middle" font-size="12" font-weight="800" fill="#64748B">${idx + 1}.</text>`;
      });

      const x1 = pad + iA * (cell + gap) + cell / 2;
      const x2 = pad + iB * (cell + gap) + cell / 2;
      const midX = (x1 + x2) / 2;
      stim += `<path d="M ${x1} 38 Q ${midX} 4 ${x2} 38" fill="none" stroke="#EF4444" stroke-width="4" stroke-linecap="round"/>`;
      stim += `<polygon points="${x1 - 2},42 ${x1 - 7},29 ${x1 + 6},33" fill="#EF4444"/>`;
      stim += `<polygon points="${x2 + 2},42 ${x2 + 7},29 ${x2 - 6},33" fill="#EF4444"/>`;

      const stimulusSvg = S.svgWrap(stim, totalW, 132);

      // Permute distractors
      const perms = [];
      for (let t = 0; t < 25; t++) perms.push(R.shuffle(items));
      perms.unshift(items); // original unchanged is a great distractor

      const sz = n === 3 ? 30 : 25;
      const built = S.buildOptions(
        { sig: ans.join(','), svg: renderRow(ans, sz) },
        perms.map((p) => ({ sig: p.join(','), svg: renderRow(p, sz) }))
      );

      const prompt = `Kırmızı okla gösterilen ${iA + 1}. ve ${iB + 1}. sıradaki nesneler YER DEĞİŞTİRİRSE yeni dizilim hangisi olur?`;
      return {
        domain: 'dizilim',
        level,
        prompt,
        speech: `${iA + 1}. ve ${iB + 1}. sıradaki nesneler birbiriyle yer değiştirirse yeni dizilim hangisi olur?`,
        stimulusSvg,
        options: built.options,
        correctIndex: built.correctIndex,
        hint: `Sadece ${S.ICON_LABELS[items[iA]]} ile ${S.ICON_LABELS[items[iB]]} yer değiştirecek, diğerleri yerinde kalacak!`,
        explanation: `${iA + 1}. sıradaki ${S.ICON_LABELS[items[iA]]} ile ${iB + 1}. sıradaki ${S.ICON_LABELS[items[iB]]} yer değiştirdi.`,
      };
    }

    if (level <= 7) {
      // Positional Clues on a 3-slot or 4-slot shelf!
      const n = level <= 5 ? 3 : 4;
      const ans = R.sample(pool, n);
      // Generate crystal-clear visual clue rows!
      // Clue 1: item[0] is at slot 1 (En solda)
      // Clue 2: item[n-1] is at slot n (En sağda)
      // Clue 3 (if n=4): item[1] is directly to the LEFT of item[2]
      const clues = [
        { text: `${S.ICON_LABELS[ans[0]]} en SOLDA (1. sırada)`, iconA: ans[0], tag: '1. SIRA' },
        { text: `${S.ICON_LABELS[ans[n - 1]]} en SAĞDA (${n}. sırada)`, iconA: ans[n - 1], tag: `${n}. SIRA` },
      ];
      if (n === 4) {
        clues.push({
          text: `${S.ICON_LABELS[ans[1]]}, ${S.ICON_LABELS[ans[2]]} nesnesinin hemen SOLUNDA`,
          iconA: ans[1],
          iconB: ans[2],
          tag: 'SOLUNDA',
        });
      }

      const rowH = 42;
      const poolBandH = 44;
      const stimH = poolBandH + clues.length * rowH + 22;
      const shownPool = R.shuffle([...ans]);
      let stim = `<rect x="6" y="6" width="336" height="${stimH - 12}" rx="14" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2.5"/>`;
      stim += `<rect x="16" y="14" width="316" height="34" rx="9" fill="#EEF2FF" stroke="#C7D2FE" stroke-width="1.5"/>`;
      stim += `<text x="26" y="35" font-size="11.5" font-weight="900" fill="#3730A3">NESNELER:</text>`;
      shownPool.forEach((ic, idx) => {
        const px = 112 + idx * 48;
        stim += `<rect x="${px}" y="17" width="28" height="28" rx="6" fill="#FFFFFF" stroke="#A5B4FC" stroke-width="1.2"/>`;
        stim += S.renderIcon(ic, px + 14, 31, 0.24);
      });
      clues.forEach((cl, idx) => {
        const y = 14 + poolBandH + idx * rowH;
        stim += `<rect x="16" y="${y}" width="316" height="36" rx="10" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="1.5"/>`;
        if (cl.iconB) {
          stim += S.renderIcon(cl.iconA, 36, y + 18, 0.28);
          stim += `<text x="60" y="${y + 23}" text-anchor="middle" font-size="15" font-weight="900" fill="#F97316">◀</text>`;
          stim += S.renderIcon(cl.iconB, 84, y + 18, 0.28);
          stim += `<text x="106" y="${y + 22}" font-size="12" font-weight="800" fill="#1E293B">${S.ICON_LABELS[cl.iconA]}, ${S.ICON_LABELS[cl.iconB]} hemen solunda</text>`;
        } else {
          stim += S.renderIcon(cl.iconA, 36, y + 18, 0.28);
          stim += `<text x="62" y="${y + 22}" font-size="12.5" font-weight="800" fill="#1E293B">${cl.text}</text>`;
        }
      });

      const stimulusSvg = S.svgWrap(stim, 348, stimH);

      // Distractors that violate 1 clue each
      const d1 = [...ans]; [d1[0], d1[1]] = [d1[1], d1[0]];
      const d2 = [...ans]; [d2[n - 1], d2[n - 2]] = [d2[n - 2], d2[n - 1]];
      const d3 = n === 4 ? [ans[0], ans[2], ans[1], ans[3]] : [ans[2], ans[1], ans[0]];
      const d4 = [...ans].reverse();

      const sz = n === 3 ? 30 : 25;
      const built = S.buildOptions(
        { sig: ans.join(','), svg: renderRow(ans, sz) },
        [d1, d2, d3, d4].map((p) => ({ sig: p.join(','), svg: renderRow(p, sz) }))
      );

      const speechText = `Kurallara göre doğru dizilimi bul! ${clues.map((c) => c.text).join('. ')}.`;
      return {
        domain: 'dizilim',
        level,
        prompt: 'Verilen tüm kurallara uyan DOĞRU DİZİLİM hangisidir?',
        speech: speechText,
        stimulusSvg,
        options: built.options,
        correctIndex: built.correctIndex,
        hint: 'Önce en soldaki ve en sağdaki kutuları kontrol ederek yanlış şıkları ele!',
        explanation: `Doğru sıra soldan sağa: ${ans.map((ic) => S.ICON_LABELS[ic]).join(' → ')}.`,
      };
    }

    // Levels 8-10: Cyclic Right Shift ("Her nesne 1 adım sağa kayar, en sağdaki başa döner!")
    const items = R.sample(pool, 4);
    const dirRight = Math.random() < 0.5;
    const ans = dirRight
      ? [items[3], items[0], items[1], items[2]]
      : [items[1], items[2], items[3], items[0]];

    const cell = 58, gap = 8, pad = 16;
    const w = 4 * cell + 3 * gap + pad * 2;
    let stim = '';
    items.forEach((ic, i) => {
      const x = pad + i * (cell + gap);
      stim += `<rect x="${x}" y="14" width="${cell}" height="${cell}" rx="10" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2.2"/>`;
      stim += S.renderIcon(ic, x + cell / 2, 14 + cell / 2, 0.5);
    });
    stim += `<rect x="${w / 2 - 110}" y="84" width="220" height="30" rx="15" fill="#FEF3C7" stroke="#F59E0B" stroke-width="2"/>`;
    stim += `<text x="${w / 2}" y="104" text-anchor="middle" font-size="13" font-weight="900" fill="#B45309">${
      dirRight ? 'HER ŞEY 1 ADIM SAĞA KAYAR →' : '← HER ŞEY 1 ADIM SOLA KAYAR'
    }</text>`;

    const stimulusSvg = S.svgWrap(stim, w, 122);
    const opp = dirRight
      ? [items[1], items[2], items[3], items[0]]
      : [items[3], items[0], items[1], items[2]];
    const shift2 = [items[2], items[3], items[0], items[1]];
    const rev = [...items].reverse();

    const built = S.buildOptions(
      { sig: ans.join(','), svg: renderRow(ans, 25) },
      [opp, shift2, rev, items].map((p) => ({ sig: p.join(','), svg: renderRow(p, 25) }))
    );

    const prompt = dirRight
      ? 'Tüm şekiller 1 adım SAĞA kayarsa (en sağdaki en başa geçer) yeni dizilim hangisi olur?'
      : 'Tüm şekiller 1 adım SOLA kayarsa (en soldaki en sona geçer) yeni dizilim hangisi olur?';
    return {
      domain: 'dizilim',
      level,
      prompt,
      speech: prompt,
      stimulusSvg,
      options: built.options,
      correctIndex: built.correctIndex,
      hint: dirRight
        ? 'En sağdaki şekil 1. kutuya geçecek! Sadece ilk kutuya bakarak bile doğruyu yakalayabilirsin.'
        : 'En soldaki şekil en sona geçecek, 2. sıradaki artık en başta olacak!',
      explanation: `Yeni sıra: ${ans.map((ic) => S.ICON_LABELS[ic]).join(' → ')}.`,
    };
  }

  // =========================================================================
  // 19. KISA SÜRELİ BELLEK (Two-Phase Authentic BİLSEM Visual Memory!)
  // =========================================================================
  function genKisaSureliBellek(level) {
    const durationMs = level <= 2 ? 5500 : level <= 5 ? 5000 : level <= 8 ? 4500 : 4000;
    const iconPool = ['rocket', 'planet', 'star_obj', 'moon', 'sun', 'robot', 'astronaut', 'flower', 'apple', 'fish'];

    if (level <= 3 && Math.random() < 0.5) {
      // Subtype A: "What's Missing?" Show 4 items -> hide 1 -> ask which disappeared!
      const items = R.sample(iconPool, 4);
      const missingIdx = R.int(0, 3);
      const missingIcon = items[missingIdx];
      const remaining = items.filter((_, i) => i !== missingIdx);

      const drawCardRow = (arr, showQ = false) => {
        const cell = 64, gap = 10, pad = 12;
        const w = 4 * cell + 3 * gap + pad * 2;
        let g = '';
        for (let i = 0; i < 4; i++) {
          const x = pad + i * (cell + gap);
          if (showQ && i === 3) {
            g += `<rect x="${x}" y="12" width="${cell}" height="${cell}" rx="12" fill="#EEF2FF" stroke="#6366F1" stroke-width="3" stroke-dasharray="6 4"/>`;
            g += `<text x="${x + cell / 2}" y="56" text-anchor="middle" font-size="32" font-weight="900" fill="#4F46E5">?</text>`;
          } else {
            g += `<rect x="${x}" y="12" width="${cell}" height="${cell}" rx="12" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2.2"/>`;
            g += S.renderIcon(arr[i], x + cell / 2, 12 + cell / 2, 0.56);
          }
        }
        return S.svgWrap(g, w, 90);
      };

      const memoryStimulusSvg = drawCardRow(items, false);
      const recallStimulusSvg = drawCardRow(R.shuffle(remaining), true);

      const otherChoices = R.sample(iconPool.filter((ic) => !items.includes(ic)), 3);
      const built = S.buildOptions(
        { sig: missingIcon, svg: S.svgWrap(S.renderIcon(missingIcon, 50, 50, 0.85), 100, 100) },
        otherChoices.map((ic) => ({ sig: ic, svg: S.svgWrap(S.renderIcon(ic, 50, 50, 0.85), 100, 100) }))
      );

      return {
        domain: 'kisa_sureli_bellek',
        level,
        isMemory: true,
        memoryDurationMs: durationMs,
        memoryPrompt: 'Bu 4 nesneye dikkatle bak ve aklında tut!',
        prompt: 'Az önce gördüğün 4 nesneden HANGİSİ KAYBOLDU?',
        speech: 'Bu dört nesneye dikkatle bak ve aklında tut!',
        recallSpeech: 'Az önce gördüğün dört nesneden hangisi kayboldu?',
        memoryStimulusSvg,
        stimulusSvg: recallStimulusSvg,
        options: built.options,
        correctIndex: built.correctIndex,
        hint: 'Resimleri içinden sessizce isimlendirirsen (örneğin Roket, Güneş...) çok kolay hatırlarsın!',
        explanation: `Kaybolan nesne ${S.ICON_LABELS[missingIcon]} idi.`,
      };
    }

    if (level <= 6) {
      // Subtype B: 2x2 Grid Position Recall!
      const items = R.sample(iconPool, 4);
      const askIdx = R.int(0, 3);
      const answer = items[askIdx];

      const draw2x2 = (revealAll, highlightIdx = -1) => {
        const cell = 76, gap = 8, pad = 12;
        const size = 2 * cell + gap + pad * 2;
        let g = `<rect x="2" y="2" width="${size - 4}" height="${size - 4}" rx="16" fill="#F8FAFC" stroke="#94A3B8" stroke-width="2.5"/>`;
        for (let i = 0; i < 4; i++) {
          const r = Math.floor(i / 2), c = i % 2;
          const x = pad + c * (cell + gap);
          const y = pad + r * (cell + gap);
          if (revealAll) {
            g += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="12" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>`;
            g += S.renderIcon(items[i], x + cell / 2, y + cell / 2, 0.65);
          } else if (i === highlightIdx) {
            g += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="12" fill="#FEF3C7" stroke="#F59E0B" stroke-width="3.5"/>`;
            g += `<text x="${x + cell / 2}" y="${y + cell / 2 + 14}" text-anchor="middle" font-size="38" font-weight="900" fill="#D97706">?</text>`;
          } else {
            g += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="12" fill="#E2E8F0" stroke="#CBD5E1" stroke-width="2"/>`;
          }
        }
        return S.svgWrap(g, size, size);
      };

      const built = S.buildOptions(
        { sig: answer, svg: S.svgWrap(S.renderIcon(answer, 50, 50, 0.85), 100, 100) },
        items.filter((ic) => ic !== answer).map((ic) => ({ sig: ic, svg: S.svgWrap(S.renderIcon(ic, 50, 50, 0.85), 100, 100) }))
      );

      return {
        domain: 'kisa_sureli_bellek',
        level,
        isMemory: true,
        memoryDurationMs: durationMs,
        memoryPrompt: 'Hangi nesne hangi kutuda? Dikkatle bak ve yerlerini aklında tut!',
        prompt: 'Sarı soru işaretli (?) kutuda hangi nesne vardı?',
        speech: 'Hangi nesne hangi kutuda? Yerlerini dikkatle aklında tut!',
        recallSpeech: 'Sarı soru işaretli kutuda hangi nesne vardı?',
        memoryStimulusSvg: draw2x2(true),
        stimulusSvg: draw2x2(false, askIdx),
        options: built.options,
        correctIndex: built.correctIndex,
        hint: 'Üst sol, üst sağ, alt sol, alt sağ diye kutuların yerini hafızanda eşleştir!',
        explanation: `Soru işaretli kutuda ${S.ICON_LABELS[answer]} bulunuyordu.`,
      };
    }

    // Subtype C (Levels 7-10): 3x3 Star-Map Color Grid Exact Memory!
    const cols = R.sample(S.MAIN_COLORS, level >= 9 ? 3 : 2);
    const grid = Array.from({ length: 3 }, () => Array(3).fill(null));
    const cells = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) cells.push([r, c]);
    const filledCount = level >= 9 ? 5 : 4;
    const chosen = R.sample(cells, filledCount);
    chosen.forEach(([r, c], idx) => {
      grid[r][c] = cols[idx % cols.length];
    });

    const sigG = (g) => g.map((r) => r.map((x) => x || '_').join(',')).join('|');
    const flipH = (g) => g.map((r) => [...r].reverse());
    const flipV = (g) => [...g].reverse().map((r) => [...r]);
    const emptyOnes = cells.filter(([r, c]) => !grid[r][c]);
    const fullOnes = cells.filter(([r, c]) => grid[r][c]);
    const candidateGrids = [flipH(grid), flipV(grid)];
    for (let fi = 0; fi < fullOnes.length && candidateGrids.length < 10; fi++) {
      for (let ei = 0; ei < emptyOnes.length && candidateGrids.length < 10; ei++) {
        const cp = grid.map((r) => [...r]);
        const [fr, fc] = fullOnes[fi];
        const [er, ec] = emptyOnes[ei];
        cp[er][ec] = cp[fr][fc];
        cp[fr][fc] = null;
        candidateGrids.push(cp);
      }
    }

    const built = S.buildOptions(
      { sig: sigG(grid), svg: S.renderColorGrid(grid, { cellSize: 25, pad: 7 }) },
      R.shuffle(candidateGrids).map((g) => ({
        sig: sigG(g),
        svg: S.renderColorGrid(g, { cellSize: 25, pad: 7 }),
      }))
    );

    const curtainSvg = S.svgWrap(
      `<rect x="10" y="10" width="220" height="84" rx="16" fill="#EEF2FF" stroke="#6366F1" stroke-width="2.5" stroke-dasharray="6 4"/>
       <text x="120" y="47" text-anchor="middle" font-size="16" font-weight="900" fill="#4338CA">💫 HAFIZA ZAMANI!</text>
       <text x="120" y="71" text-anchor="middle" font-size="13.5" font-weight="700" fill="#4F46E5">Az önce gördüğün tabloyu seç!</text>`,
      240,
      104
    );

    return {
      domain: 'kisa_sureli_bellek',
      level,
      isMemory: true,
      memoryDurationMs: durationMs,
      memoryPrompt: 'Renkli karelerin yerlerine dikkatle bak ve fotoğraf gibi aklında tut!',
      prompt: 'Az önce gördüğün renkli tablo hangisiydi?',
      speech: 'Renkli karelerin yerlerine dikkatle bak ve aklında tut!',
      recallSpeech: 'Az önce gördüğün renkli tablo hangisiydi?',
      memoryStimulusSvg: S.renderColorGrid(grid, { cellSize: 42, pad: 10, frameBg: '#FFFFFF' }),
      stimulusSvg: curtainSvg,
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Karelerin oluşturduğu şekli bir harfe (L, T, köşegen gibi) benzetirsen hemen hatırlarsın!',
      explanation: 'Doğru şık, tüm renkli karelerin tam konumunu birebir yansıtır.',
    };
  }

  App.Generators.dikkat = genDikkat;
  App.Generators.eslestirme = genEslestirme;
  App.Generators.dizilim = genDizilim;
  App.Generators.kisa_sureli_bellek = genKisaSureliBellek;
})(window);
