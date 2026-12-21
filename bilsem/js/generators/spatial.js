/* ============================================================
   BİLSEM Uzay Akademisi — Spatial Galaxy Generators (5 Domains)
   1. Şekil Çevirme (sekil_cevirme)
   2. Yansıma (yansima)
   3. Katlama (katlama)
   4. Küpler (kupler)
   5. Perspektif (perspektif)
   ============================================================ */
(function (global) {
  'use strict';

  const App = (global.BilsemApp = global.BilsemApp || {});
  App.Generators = App.Generators || {};
  const S = App.SVG;
  const R = S.Rand;

  // =========================================================================
  // 1. ŞEKİL ÇEVİRME (Shape Rotation)
  // =========================================================================
  function genSekilCevirme(level) {
    const colors = R.sample(S.MAIN_COLORS, 3);
    const variant = R.int(0, 7);

    // Levels 7-10 can also use 3x3 asymmetric colored mosaic rotation OR "find true rotation among mirror traps"
    if (level >= 8 && Math.random() < 0.5) {
      return genSekilCevirmeGrid(level);
    }

    const baseRot = level <= 2 ? 0 : R.pick([0, 90, 180, 270]);
    const angleChoices =
      level <= 2
        ? [{ deg: 90, dir: 'sağa (saat yönünde) 1 çeyrek tur', arrow: 'cw90' }]
        : level <= 5
        ? [
            { deg: 90, dir: 'sağa (saat yönünde) 1 çeyrek tur', arrow: 'cw90' },
            { deg: 270, dir: 'sola (saat yönünün tersine) 1 çeyrek tur', arrow: 'ccw90' },
            { deg: 180, dir: 'yarım tur (baş aşağı)', arrow: 'turn180' },
          ]
        : [
            { deg: 90, dir: 'sağa 1 çeyrek tur', arrow: 'cw90' },
            { deg: 270, dir: 'sola 1 çeyrek tur', arrow: 'ccw90' },
            { deg: 180, dir: 'yarım tur', arrow: 'turn180' },
          ];

    const move = R.pick(angleChoices);
    const targetRot = (baseRot + move.deg) % 360;
    const rawFig = S.renderAsymmetricFigure(variant, colors[0], colors[1], colors[2]);

    const renderState = (rot, flipX = false, flipY = false) =>
      S.svgWrap(
        `<rect x="4" y="4" width="92" height="92" rx="14" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>` +
          S.transformGroup(rawFig, { rot, flipX, flipY }, 50, 50),
        100,
        100
      );

    // Rotation indicator SVG icon
    let arrowSvg = '';
    if (move.arrow === 'cw90') {
      arrowSvg = `
        <path d="M 18 52 A 24 24 0 0 1 60 36" fill="none" stroke="#4F46E5" stroke-width="5.5" stroke-linecap="round"/>
        <polygon points="66,44 64,25 49,38" fill="#4F46E5"/>
        <text x="42" y="76" text-anchor="middle" font-size="13" font-weight="900" fill="#4338CA">SAĞA 90°</text>
      `;
    } else if (move.arrow === 'ccw90') {
      arrowSvg = `
        <path d="M 66 52 A 24 24 0 0 0 24 36" fill="none" stroke="#EC4899" stroke-width="5.5" stroke-linecap="round"/>
        <polygon points="18,44 20,25 35,38" fill="#EC4899"/>
        <text x="42" y="76" text-anchor="middle" font-size="13" font-weight="900" fill="#BE185D">SOLA 90°</text>
      `;
    } else {
      arrowSvg = `
        <path d="M 20 48 A 22 22 0 1 1 64 48" fill="none" stroke="#F59E0B" stroke-width="5.5" stroke-linecap="round"/>
        <polygon points="66,56 71,39 54,44" fill="#F59E0B"/>
        <text x="42" y="76" text-anchor="middle" font-size="13" font-weight="900" fill="#B45309">YARIM TUR</text>
      `;
    }

    const stimulusSvg = S.svgWrap(
      `<g transform="translate(12, 10)">
         <rect x="0" y="0" width="100" height="100" rx="16" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2.5"/>
         ${S.transformGroup(rawFig, { rot: baseRot }, 50, 50)}
       </g>
       <g transform="translate(124, 18)">${arrowSvg}</g>
       <g transform="translate(216, 10)">
         <rect x="0" y="0" width="100" height="100" rx="16" fill="#EEF2FF" stroke="#6366F1" stroke-width="3" stroke-dasharray="7 5"/>
         <text x="50" y="62" text-anchor="middle" font-size="40" font-weight="900" fill="#4F46E5">?</text>
       </g>`,
      328,
      120
    );

    const correctItem = { sig: `r${targetRot}_f0`, svg: renderState(targetRot, false, false) };

    // Build strong realistic distractors: other rotations + mirror-flip traps at higher levels
    const otherRots = [0, 90, 180, 270].filter((r) => r !== targetRot);
    const distractors = [];
    if (level >= 5) {
      distractors.push({ sig: `r${targetRot}_fx1`, svg: renderState(targetRot, true, false) });
    }
    otherRots.forEach((r) => {
      distractors.push({ sig: `r${r}_f0`, svg: renderState(r, false, false) });
    });
    distractors.push({ sig: `r${targetRot}_fy1`, svg: renderState(targetRot, false, true) });

    const built = S.buildOptions(correctItem, distractors);
    const prompt = `Bu şekil ${move.dir} döndürülürse hangisi olur?`;

    return {
      domain: 'sekil_cevirme',
      level,
      prompt,
      speech: prompt,
      stimulusSvg,
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Şeklin sivri veya renkli bir ucunu seç ve sadece o ucun nereye döneceğini takip et!',
      explanation: `Şekil ${move.dir} döndürüldüğünde her parçası birlikte döner ama ayna gibi ters çevrilmez.`,
    };
  }

  function genSekilCevirmeGrid(level) {
    // Find which option is a TRUE 90°/180°/270° rotation of the target 3x3 asymmetric tile (others are mirrored or altered)
    const cols = R.sample(S.MAIN_COLORS, 3);
    const base = [
      [cols[0], cols[1], null],
      [cols[0], null, null],
      [null, cols[2], cols[2]],
    ];

    const rot90 = (g) => [0, 1, 2].map((r) => [0, 1, 2].map((c) => g[2 - c][r]));
    const flipH = (g) => g.map((row) => [...row].reverse());
    const sigGrid = (g) => g.map((r) => r.map((x) => x || '_').join(',')).join('|');

    let target = base;
    const steps = R.pick([1, 2, 3]);
    for (let i = 0; i < steps; i++) target = rot90(target);

    // Distractors: mirrored rotations (impossible to reach by rotation alone!)
    let mir = flipH(base);
    const mirRots = [mir, rot90(mir), rot90(rot90(mir)), rot90(rot90(rot90(mir)))];

    const distractors = mirRots.map((m) => ({
      sig: sigGrid(m),
      svg: S.renderColorGrid(m, { cellSize: 26, pad: 8 }),
    }));

    const correctItem = {
      sig: sigGrid(target),
      svg: S.renderColorGrid(target, { cellSize: 26, pad: 8 }),
    };

    const built = S.buildOptions(correctItem, distractors);
    const prompt = 'Aşağıdakilerden hangisi bu karenin sadece DÖNDÜRÜLMÜŞ halidir?';

    return {
      domain: 'sekil_cevirme',
      level,
      prompt,
      speech: prompt,
      stimulusSvg: S.renderColorGrid(base, { cellSize: 34, pad: 10, frameBg: '#FFFFFF' }),
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Döndürülen şekil ters çevrilmez! Renklerin saat yönündeki sırası aynı kalmalıdır.',
      explanation: `Doğru şık, tablonun ${steps * 90} derece döndürülmüş halidir. Diğer şıklar aynadan ters çevrilmiştir.`,
    };
  }

  // =========================================================================
  // 2. YANSIMA (Mirror Reflection / Symmetry)
  // =========================================================================
  function genYansima(level) {
    const useGrid = level >= 5 && (level >= 7 || Math.random() < 0.55);
    const axis = level <= 3 ? 'vertical' : R.pick(['vertical', 'horizontal']);

    if (useGrid) {
      return genYansimaGrid(level, axis);
    }

    const colors = R.sample(S.MAIN_COLORS, 3);
    const variant = R.int(0, 7);
    const startRot = level <= 2 ? 0 : R.pick([0, 90, 180, 270]);
    const raw = S.transformGroup(S.renderAsymmetricFigure(variant, colors[0], colors[1], colors[2]), { rot: startRot }, 50, 50);

    const isVert = axis === 'vertical';
    const renderTile = (fx, fy, rot = 0) =>
      S.svgWrap(
        `<rect x="4" y="4" width="92" height="92" rx="14" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>` +
          S.transformGroup(raw, { flipX: fx, flipY: fy, rot }, 50, 50),
        100,
        100
      );

    let stimulusSvg = '';
    if (isVert) {
      stimulusSvg = S.svgWrap(
        `<g transform="translate(14, 12)">
           <rect x="0" y="0" width="100" height="100" rx="14" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2.5"/>
           ${raw}
         </g>
         <line x1="138" y1="6" x2="138" y2="118" stroke="#06B6D4" stroke-width="5" stroke-dasharray="8 6" stroke-linecap="round"/>
         <rect x="118" y="48" width="40" height="24" rx="12" fill="#ECFEFF" stroke="#06B6D4" stroke-width="2"/>
         <text x="138" y="64" text-anchor="middle" font-size="11" font-weight="900" fill="#0E7490">AYNA</text>
         <g transform="translate(162, 12)">
           <rect x="0" y="0" width="100" height="100" rx="14" fill="#EEF2FF" stroke="#6366F1" stroke-width="3" stroke-dasharray="7 5"/>
           <text x="50" y="62" text-anchor="middle" font-size="40" font-weight="900" fill="#4F46E5">?</text>
         </g>`,
        276,
        124
      );
    } else {
      stimulusSvg = S.svgWrap(
        `<g transform="translate(36, 8)">
           <rect x="0" y="0" width="88" height="88" rx="14" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2.5"/>
           <g transform="scale(0.88)">${raw}</g>
         </g>
         <line x1="14" y1="112" x2="146" y2="112" stroke="#06B6D4" stroke-width="5" stroke-dasharray="8 6" stroke-linecap="round"/>
         <rect x="58" y="100" width="44" height="22" rx="11" fill="#ECFEFF" stroke="#06B6D4" stroke-width="2"/>
         <text x="80" y="115" text-anchor="middle" font-size="10.5" font-weight="900" fill="#0E7490">AYNA</text>
         <g transform="translate(36, 128)">
           <rect x="0" y="0" width="88" height="88" rx="14" fill="#EEF2FF" stroke="#6366F1" stroke-width="3" stroke-dasharray="7 5"/>
           <text x="44" y="56" text-anchor="middle" font-size="36" font-weight="900" fill="#4F46E5">?</text>
         </g>`,
        160,
        224
      );
    }

    const correctItem = isVert
      ? { sig: 'fx1_fy0_r0', svg: renderTile(true, false, 0) }
      : { sig: 'fx0_fy1_r0', svg: renderTile(false, true, 0) };

    const distractors = [
      { sig: 'fx0_fy0_r0', svg: renderTile(false, false, 0) },
      isVert
        ? { sig: 'fx0_fy1_r0', svg: renderTile(false, true, 0) }
        : { sig: 'fx1_fy0_r0', svg: renderTile(true, false, 0) },
      { sig: 'fx1_fy1_r0', svg: renderTile(true, true, 0) },
      { sig: 'fx0_fy0_r90', svg: renderTile(false, false, 90) },
    ];

    const built = S.buildOptions(correctItem, distractors);
    const prompt = isVert
      ? 'Şeklin dikey aynadaki yansıması hangisidir?'
      : 'Şeklin altındaki aynada (su yansıması) görüntüsü nasıldır?';

    return {
      domain: 'yansima',
      level,
      prompt,
      speech: prompt,
      stimulusSvg,
      options: built.options,
      correctIndex: built.correctIndex,
      hint: isVert
        ? 'Aynaya yakın olan parça, yansımada da aynaya yakın tarafta olur!'
        : 'Aynaya yakın olan alt kısım, yansımada aynanın hemen altında üst tarafta kalır!',
      explanation: isVert
        ? 'Dikey aynada şeklin sağı ile solu yer değiştirir, üstü ve altı aynı kalır.'
        : 'Yatay aynada şeklin üstü ile altı yer değiştirir, sağı ve solu aynı kalır.',
    };
  }

  function genYansimaGrid(level, axis) {
    const size = level >= 8 ? 4 : 3;
    const cols = R.sample(S.MAIN_COLORS, level >= 7 ? 3 : 2);
    const flipH = (g) => g.map((r) => [...r].reverse());
    const flipV = (g) => [...g].reverse().map((r) => [...r]);
    const sigG = (g) => g.map((r) => r.map((x) => x || '_').join(',')).join('|');

    // Generate guaranteed asymmetric mosaic relative to both axes
    let grid;
    for (let tries = 0; tries < 25; tries++) {
      grid = Array.from({ length: size }, () => Array(size).fill(null));
      const count = size === 3 ? R.int(4, 5) : R.int(6, 8);
      for (let k = 0; k < count; k++) {
        grid[R.int(0, size - 1)][R.int(0, size - 1)] = R.pick(cols);
      }
      const s0 = sigG(grid);
      const sh = sigG(flipH(grid));
      const sv = sigG(flipV(grid));
      const sb = sigG(flipV(flipH(grid)));
      if (new Set([s0, sh, sv, sb]).size === 4) break;
    }

    const isVert = axis === 'vertical';
    const ans = isVert ? flipH(grid) : flipV(grid);
    const cell = size === 3 ? 28 : 22;
    const gW = size * cell + 16;

    const renderSmall = (g) => S.renderColorGrid(g, { cellSize: size === 3 ? 24 : 19, pad: 6 });
    const renderGridRaw = (g, ox, oy) => {
      let out = '';
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          const val = g[r][c];
          const fill = val ? S.getColor(val).fill : '#FFFFFF';
          out += `<rect x="${ox + c * cell}" y="${oy + r * cell}" width="${cell}" height="${cell}" rx="3" fill="${fill}" stroke="#334155" stroke-width="2"/>`;
        }
      }
      return out;
    };

    const bw = size * cell;
    const stimulusSvg = isVert
      ? S.svgWrap(
          renderGridRaw(grid, 12, 16) +
            `<line x1="${bw + 32}" y1="6" x2="${bw + 32}" y2="${bw + 26}" stroke="#06B6D4" stroke-width="5" stroke-dasharray="8 6" stroke-linecap="round"/>` +
            `<rect x="${bw + 50}" y="16" width="${bw}" height="${bw}" rx="10" fill="#EEF2FF" stroke="#6366F1" stroke-width="3" stroke-dasharray="6 5"/>` +
            `<text x="${bw + 50 + bw / 2}" y="${16 + bw / 2 + 12}" text-anchor="middle" font-size="34" font-weight="900" fill="#4F46E5">?</text>`,
          bw * 2 + 64,
          bw + 32
        )
      : S.svgWrap(
          renderGridRaw(grid, 28, 8) +
            `<line x1="10" y1="${bw + 22}" x2="${bw + 46}" y2="${bw + 22}" stroke="#06B6D4" stroke-width="5" stroke-dasharray="8 6" stroke-linecap="round"/>` +
            `<rect x="28" y="${bw + 36}" width="${bw}" height="${bw}" rx="10" fill="#EEF2FF" stroke="#6366F1" stroke-width="3" stroke-dasharray="6 5"/>` +
            `<text x="${28 + bw / 2}" y="${bw + 36 + bw / 2 + 12}" text-anchor="middle" font-size="34" font-weight="900" fill="#4F46E5">?</text>`,
          bw + 56,
          bw * 2 + 48
        );

    const mutateOne = (g) => {
      const cp = g.map((r) => [...r]);
      const r = R.int(0, size - 1);
      const c = R.int(0, size - 1);
      cp[r][c] = cp[r][c] ? null : cols[0];
      return cp;
    };

    const correctItem = { sig: sigG(ans), svg: renderSmall(ans) };
    const distractors = [
      { sig: sigG(grid), svg: renderSmall(grid) },
      { sig: sigG(isVert ? flipV(grid) : flipH(grid)), svg: renderSmall(isVert ? flipV(grid) : flipH(grid)) },
      { sig: sigG(flipV(flipH(grid))), svg: renderSmall(flipV(flipH(grid))) },
      { sig: sigG(mutateOne(ans)), svg: renderSmall(mutateOne(ans)) },
    ];

    const built = S.buildOptions(correctItem, distractors);
    const prompt = isVert
      ? 'Renkli tablonun dikey aynadaki yansıması hangisidir?'
      : 'Renkli tablonun altındaki aynadaki yansıması hangisidir?';

    return {
      domain: 'yansima',
      level,
      prompt,
      speech: prompt,
      stimulusSvg,
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Aynaya en yakın sütun veya satırdaki renkli kareleri tek tek kontrol et!',
      explanation: isVert
        ? 'Sağdaki sütunlar sola, soldaki sütunlar sağa ayna simetrisiyle geçer.'
        : 'Alttaki satırlar üste, üstteki satırlar alta ayna simetrisiyle geçer.',
    };
  }

  // =========================================================================
  // 3. KATLAMA (Paper Folding & Hole Punching)
  // =========================================================================
  function genKatlama(level) {
    // 4x4 discrete paper grid (rows 0..3, cols 0..3) guarantees crisp, unambiguous geometry!
    const twoFolds = level >= 7;
    const foldDir = twoFolds ? 'both' : R.pick(['right', 'bottom']);
    const paperColor = R.pick(['#DBEAFE', '#FEF3C7', '#FCE7F3', '#D1FAE5']);
    const holeColor = '#1E293B';

    // Select punch positions inside the folded active region
    let punches = [];
    const shapes = level >= 4 ? ['circle', 'square', 'triangle'] : ['circle'];

    if (foldDir === 'right') {
      // Fold left half onto right half -> active region is cols 2..3, rows 0..3
      const numPunches = level <= 3 ? 1 : 2;
      const candidates = [
        [0, 2], [0, 3], [1, 2], [1, 3],
        [2, 2], [2, 3], [3, 2], [3, 3],
      ];
      const chosen = R.sample(candidates, numPunches);
      punches = chosen.map(([r, c]) => ({ r, c, shape: R.pick(shapes) }));
    } else if (foldDir === 'bottom') {
      // Fold top half onto bottom half -> active region is rows 2..3, cols 0..3
      const numPunches = level <= 3 ? 1 : 2;
      const candidates = [
        [2, 0], [2, 1], [2, 2], [2, 3],
        [3, 0], [3, 1], [3, 2], [3, 3],
      ];
      const chosen = R.sample(candidates, numPunches);
      punches = chosen.map(([r, c]) => ({ r, c, shape: R.pick(shapes) }));
    } else {
      // Two folds: left->right, then top->bottom -> active region is bottom-right quadrant rows 2..3, cols 2..3
      const numPunches = level >= 9 ? 2 : 1;
      const candidates = [[2, 2], [2, 3], [3, 2], [3, 3]];
      const chosen = R.sample(candidates, numPunches);
      punches = chosen.map(([r, c]) => ({ r, c, shape: R.pick(shapes) }));
    }

    // Mathematically unfold (including vertical mirror flip on directional shapes across horizontal creases)!
    function computeUnfolded(punchList, dir) {
      const out = [];
      const add = (r, c, shape, flipY = false) => {
        if (!out.some((p) => p.r === r && p.c === c)) out.push({ r, c, shape, flipY: Boolean(flipY) });
      };
      punchList.forEach(({ r, c, shape }) => {
        add(r, c, shape, false);
        if (dir === 'right') {
          add(r, 3 - c, shape, false);
        } else if (dir === 'bottom') {
          add(3 - r, c, shape, shape === 'triangle');
        } else {
          // Unfold top-bottom (flips vertically) and left-right
          add(3 - r, c, shape, shape === 'triangle');
          add(r, 3 - c, shape, false);
          add(3 - r, 3 - c, shape, shape === 'triangle');
        }
      });
      return out;
    }

    const sigHoles = (list) =>
      [...list]
        .map((p) => `${p.r},${p.c},${p.shape}${p.shape === 'triangle' && p.flipY ? '_fy' : ''}`)
        .sort()
        .join('|');

    const drawHole = (x, y, r, shape, flipY = false) => {
      if (shape === 'square') {
        return `<rect x="${x - r}" y="${y - r}" width="${r * 2}" height="${r * 2}" rx="2" fill="${holeColor}"/>`;
      }
      if (shape === 'triangle') {
        if (flipY) {
          return `<polygon points="${x},${y + r * 1.15} ${x + r * 1.1},${y - r * 0.95} ${x - r * 1.1},${y - r * 0.95}" fill="${holeColor}"/>`;
        }
        return `<polygon points="${x},${y - r * 1.15} ${x + r * 1.1},${y + r * 0.95} ${x - r * 1.1},${y + r * 0.95}" fill="${holeColor}"/>`;
      }
      return `<circle cx="${x}" cy="${y}" r="${r}" fill="${holeColor}"/>`;
    };

    const renderUnfoldedPaper = (holeList, size = 96) => {
      const pad = 8;
      const inner = size - pad * 2;
      const step = inner / 4;
      let svg = `<rect x="${pad}" y="${pad}" width="${inner}" height="${inner}" rx="6" fill="${paperColor}" stroke="#334155" stroke-width="2.5"/>`;
      // Subtle crease lines
      if (foldDir === 'right' || foldDir === 'both') {
        svg += `<line x1="${size / 2}" y1="${pad}" x2="${size / 2}" y2="${size - pad}" stroke="#94A3B8" stroke-width="1.5" stroke-dasharray="4 3"/>`;
      }
      if (foldDir === 'bottom' || foldDir === 'both') {
        svg += `<line x1="${pad}" y1="${size / 2}" x2="${size - pad}" y2="${size / 2}" stroke="#94A3B8" stroke-width="1.5" stroke-dasharray="4 3"/>`;
      }
      holeList.forEach(({ r, c, shape, flipY }) => {
        const cx = pad + (c + 0.5) * step;
        const cy = pad + (r + 0.5) * step;
        svg += drawHole(cx, cy, step * 0.3, shape, flipY);
      });
      return S.svgWrap(svg, size, size);
    };

    // Build step-by-step folding diagram stimulus
    const box = 76;
    const step = box / 4;
    let stim = '';

    // Step 1: Fold diagram
    const s1x = 12, s1y = 18;
    stim += `<rect x="${s1x}" y="${s1y}" width="${box}" height="${box}" rx="5" fill="${paperColor}" stroke="#334155" stroke-width="2.5"/>`;
    if (foldDir === 'right' || foldDir === 'both') {
      stim += `<line x1="${s1x + box / 2}" y1="${s1y}" x2="${s1x + box / 2}" y2="${s1y + box}" stroke="#EF4444" stroke-width="2.5" stroke-dasharray="5 3"/>`;
      stim += `<path d="M ${s1x + 14} ${s1y + box / 2} Q ${s1x + box / 2} ${s1y + 10} ${s1x + box - 14} ${s1y + box / 2}" fill="none" stroke="#EF4444" stroke-width="3.5" stroke-linecap="round"/>`;
      stim += `<polygon points="${s1x + box - 10},${s1y + box / 2 + 2} ${s1x + box - 22},${s1y + box / 2 - 4} ${s1x + box - 17},${s1y + box / 2 + 8}" fill="#EF4444"/>`;
    } else {
      stim += `<line x1="${s1x}" y1="${s1y + box / 2}" x2="${s1x + box}" y2="${s1y + box / 2}" stroke="#EF4444" stroke-width="2.5" stroke-dasharray="5 3"/>`;
      stim += `<path d="M ${s1x + box / 2} ${s1y + 14} Q ${s1x + box - 10} ${s1y + box / 2} ${s1x + box / 2} ${s1y + box - 14}" fill="none" stroke="#EF4444" stroke-width="3.5" stroke-linecap="round"/>`;
      stim += `<polygon points="${s1x + box / 2 - 2},${s1y + box - 10} ${s1x + box / 2 + 6},${s1y + box - 20} ${s1x + box / 2 - 7},${s1y + box - 18}" fill="#EF4444"/>`;
    }
    stim += `<text x="${s1x + box / 2}" y="${s1y + box + 16}" text-anchor="middle" font-size="11" font-weight="800" fill="#475569">1. Katla</text>`;

    // Arrow 1 -> 2
    stim += `<text x="${s1x + box + 15}" y="${s1y + box / 2 + 6}" text-anchor="middle" font-size="22" font-weight="900" fill="#64748B">→</text>`;

    let nextX = s1x + box + 30;
    if (foldDir === 'both') {
      // Second fold: top -> bottom on right half
      stim += `<rect x="${nextX}" y="${s1y}" width="${box}" height="${box}" rx="5" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.5" stroke-dasharray="4 3"/>`;
      stim += `<rect x="${nextX + box / 2}" y="${s1y}" width="${box / 2}" height="${box}" rx="4" fill="${paperColor}" stroke="#334155" stroke-width="2.5"/>`;
      stim += `<line x1="${nextX + box / 2}" y1="${s1y + box / 2}" x2="${nextX + box}" y2="${s1y + box / 2}" stroke="#EF4444" stroke-width="2.5" stroke-dasharray="5 3"/>`;
      stim += `<path d="M ${nextX + box * 0.75} ${s1y + 12} Q ${nextX + box + 8} ${s1y + box / 2} ${nextX + box * 0.75} ${s1y + box - 14}" fill="none" stroke="#EF4444" stroke-width="3.5"/>`;
      stim += `<polygon points="${nextX + box * 0.75 - 2},${s1y + box - 10} ${nextX + box * 0.75 + 6},${s1y + box - 20} ${nextX + box * 0.75 - 7},${s1y + box - 18}" fill="#EF4444"/>`;
      stim += `<text x="${nextX + box / 2}" y="${s1y + box + 16}" text-anchor="middle" font-size="11" font-weight="800" fill="#475569">2. Tekrar Katla</text>`;
      stim += `<text x="${nextX + box + 15}" y="${s1y + box / 2 + 6}" text-anchor="middle" font-size="22" font-weight="900" fill="#64748B">→</text>`;
      nextX += box + 30;
    }

    // Punch step
    stim += `<rect x="${nextX}" y="${s1y}" width="${box}" height="${box}" rx="5" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.5" stroke-dasharray="4 3"/>`;
    if (foldDir === 'right') {
      stim += `<rect x="${nextX + box / 2}" y="${s1y}" width="${box / 2}" height="${box}" rx="4" fill="${paperColor}" stroke="#334155" stroke-width="2.5"/>`;
    } else if (foldDir === 'bottom') {
      stim += `<rect x="${nextX}" y="${s1y + box / 2}" width="${box}" height="${box / 2}" rx="4" fill="${paperColor}" stroke="#334155" stroke-width="2.5"/>`;
    } else {
      stim += `<rect x="${nextX + box / 2}" y="${s1y + box / 2}" width="${box / 2}" height="${box / 2}" rx="4" fill="${paperColor}" stroke="#334155" stroke-width="2.5"/>`;
    }
    punches.forEach(({ r, c, shape }) => {
      stim += drawHole(nextX + (c + 0.5) * step, s1y + (r + 0.5) * step, step * 0.3, shape);
    });
    stim += `<text x="${nextX + box / 2}" y="${s1y + box + 16}" text-anchor="middle" font-size="11" font-weight="800" fill="#475569">${foldDir === 'both' ? '3. Delik Aç' : '2. Delik Aç'}</text>`;

    // Arrow to ?
    stim += `<text x="${nextX + box + 15}" y="${s1y + box / 2 + 6}" text-anchor="middle" font-size="22" font-weight="900" fill="#64748B">→</text>`;
    const qx = nextX + box + 30;
    stim += `<rect x="${qx}" y="${s1y}" width="${box}" height="${box}" rx="8" fill="#EEF2FF" stroke="#6366F1" stroke-width="3" stroke-dasharray="6 4"/>`;
    stim += `<text x="${qx + box / 2}" y="${s1y + box / 2 + 12}" text-anchor="middle" font-size="34" font-weight="900" fill="#4F46E5">?</text>`;
    stim += `<text x="${qx + box / 2}" y="${s1y + box + 16}" text-anchor="middle" font-size="11" font-weight="800" fill="#4338CA">Açılınca?</text>`;

    const stimulusSvg = S.svgWrap(stim, qx + box + 12, s1y + box + 24);

    // Correct answer & smart distractors
    const correctHoles = computeUnfolded(punches, foldDir);
    const correctItem = { sig: sigHoles(correctHoles), svg: renderUnfoldedPaper(correctHoles) };

    const distractorSets = [];
    // If a triangle crosses a horizontal fold, forgetting vertical orientation flip is a classic spatial trap!
    if (foldDir !== 'right' && punches.some((p) => p.shape === 'triangle')) {
      distractorSets.push(correctHoles.map((p) => ({ ...p, flipY: false })));
    }
    // Trap 1: Unfolded along WRONG axis (translation instead of reflection)
    distractorSets.push(
      punches.flatMap(({ r, c, shape }) => {
        if (foldDir === 'right') return [{ r, c, shape }, { r, c: c - 2, shape }];
        if (foldDir === 'bottom') return [{ r, c, shape }, { r: r - 2, c, shape }];
        return [
          { r, c, shape },
          { r: r - 2, c, shape },
          { r, c: c - 2, shape },
          { r: r - 2, c: c - 2, shape },
        ];
      })
    );
    // Trap 2: Wrong fold axis symmetry
    distractorSets.push(computeUnfolded(punches, foldDir === 'right' ? 'bottom' : 'right'));
    // Trap 3: Only original punch (forgot unfolding doubles holes!)
    distractorSets.push([...punches]);
    // Trap 4: Shifted mirrored positions
    distractorSets.push(
      correctHoles.map((p, idx) =>
        idx === 0 ? { ...p, r: (p.r + 1) % 4 } : p
      )
    );
    // Trap 5: Diagonal mirror error
    distractorSets.push(
      punches.flatMap(({ r, c, shape }) => [
        { r, c, shape },
        { r: 3 - r, c: 3 - c, shape },
      ])
    );

    const distractors = distractorSets.map((set) => ({
      sig: sigHoles(set),
      svg: renderUnfoldedPaper(set),
    }));

    const built = S.buildOptions(correctItem, distractors);
    const prompt = twoFolds
      ? 'Kağıt iki kez katlanıp delik açıldı. Tamamen açıldığında nasıl görünür?'
      : 'Kağıt katlanıp delik açıldı. Geri açıldığında nasıl görünür?';

    return {
      domain: 'katlama',
      level,
      prompt,
      speech: prompt,
      stimulusSvg,
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Katlama çizgisini ayna gibi düşün! Kat çizgisine yakın olan delik, açılınca da çizgiye yakın olur.',
      explanation: twoFolds
        ? 'İki kez katlanan kağıtta açılan her delik, kağıt açılınca 4 parçada simetrik olarak 4 delik oluşturur!'
        : 'Kağıt bir kez katlandığında açılan delik, katlama çizgisinin diğer tarafında ayna görüntüsü olarak görünür.',
    };
  }

  // =========================================================================
  // 4. KÜPLER (3D Isometric Cube Counting & Completion)
  // =========================================================================
  function genKupler(level) {
    // Levels 7-10 sometimes ask "How many more cubes are needed to complete a 2x2x2 or 3x2x2 block?"
    const completionMode = level >= 7 && Math.random() < 0.45;
    const cubeColor = R.pick(['cyan', 'blue', 'orange', 'green', 'purple']);

    if (completionMode) {
      const W = level >= 9 ? 3 : 2;
      const D = 2;
      const H = 2;
      const fullTotal = W * D * H; // 8 or 12

      // Generate monotonic heightmap (back >= front) so zero cubes can ever hide behind front columns!
      let heights = Array.from({ length: W }, () => Array(D).fill(0));
      const targetMissing = R.int(2, Math.min(5, fullTotal - 3));
      const targetCount = fullTotal - targetMissing;
      let foundMono = false;

      for (let tries = 0; tries < 40; tries++) {
        const h = Array.from({ length: W }, () => Array(D).fill(0));
        let sum = 0;
        h[0][0] = H;
        sum += h[0][0];
        for (let x = 0; x < W; x++) {
          for (let y = 0; y < D; y++) {
            if (x === 0 && y === 0) continue;
            const upper = Math.min(
              x > 0 ? h[x - 1][y] : H,
              y > 0 ? h[x][y - 1] : H
            );
            h[x][y] = R.int(0, upper);
            sum += h[x][y];
          }
        }
        if (sum === targetCount) {
          heights = h;
          foundMono = true;
          break;
        }
      }
      if (!foundMono) {
        // Deterministic monotonic fill from (0,0) outward
        heights = Array.from({ length: W }, () => Array(D).fill(0));
        let rem = targetCount;
        for (let pass = 0; pass < H && rem > 0; pass++) {
          for (let x = 0; x < W && rem > 0; x++) {
            for (let y = 0; y < D && rem > 0; y++) {
              heights[x][y]++;
              rem--;
            }
          }
        }
      }

      const voxels = [];
      for (let x = 0; x < W; x++) {
        for (let y = 0; y < D; y++) {
          for (let z = 0; z < heights[x][y]; z++) {
            voxels.push({ x, y, z, color: cubeColor });
          }
        }
      }

      const missing = fullTotal - voxels.length;
      const makeNumCard = (n) =>
        S.svgWrap(
          `<rect x="10" y="10" width="80" height="80" rx="18" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2.5"/>
           <text x="50" y="61" text-anchor="middle" font-size="38" font-weight="900" fill="#1E293B">${n}</text>
           <text x="50" y="81" text-anchor="middle" font-size="11" font-weight="800" fill="#64748B">Küp</text>`,
          100,
          100
        );

      const candNums = R.shuffle([missing - 2, missing - 1, missing + 1, missing + 2, missing + 3].filter((n) => n >= 1));
      const built = S.buildOptions(
        { sig: String(missing), svg: makeNumCard(missing) },
        candNums.map((n) => ({ sig: String(n), svg: makeNumCard(n) }))
      );

      const blockLabel = W === 2 ? '2×2×2 büyük bir küp (8 küplük)' : '3×2×2 tam bir dikdörtgen prizma (12 küplük)';
      const prompt = `Bu yapıyı ${blockLabel} yapmak için kaç küp daha gerekir?`;

      return {
        domain: 'kupler',
        level,
        prompt,
        speech: prompt,
        stimulusSvg: S.renderIsoCubes(voxels, { width: 250, height: 188, cubeSize: 30, showBaseGrid: true, gridW: W, gridD: D }),
        options: built.options,
        correctIndex: built.correctIndex,
        hint: `Tam yapı ${fullTotal} küpten oluşur. Önce mevcut küpleri say, sonra ${fullTotal} sayısına kaç tane kaldığını bul!`,
        explanation: `Şu anda ${voxels.length} küp var. ${fullTotal} küpe tamamlamak için ${fullTotal} - ${voxels.length} = ${missing} küp daha gerekir.`,
      };
    }

    // Standard Gravity-Supported 3D Cube Counting!
    // Invariant: Back columns >= Front columns slightly or monotonic so every column top is clearly visible (NO hidden ambiguous empty holes behind a tall wall!)
    const maxW = level <= 2 ? 2 : 3;
    const maxD = level <= 2 ? 2 : 3;
    const maxH = level <= 3 ? 2 : level <= 6 ? 3 : 4;
    const minCubes = level <= 2 ? 3 : level <= 5 ? 6 : 9;
    const maxCubes = level <= 2 ? 6 : level <= 5 ? 11 : 17;

    let voxels = [];
    for (let attempt = 0; attempt < 30; attempt++) {
      // Non-increasing heightmap along +x and +y guarantees EVERY SINGLE COLUMN TOP IS 100% VISIBLE AND UNAMBIGUOUS!
      // Think about that! If h[x][y] >= h[x+1][y] and h[x][y] >= h[x][y+1], a taller block is ALWAYS in the back,
      // so NO empty space can ever hide behind a taller block! Every single puzzle is 100% mathematically unambiguous!
      const h = Array.from({ length: maxW }, () => Array(maxD).fill(0));
      h[0][0] = R.int(level <= 2 ? 1 : 2, maxH);
      for (let x = 0; x < maxW; x++) {
        for (let y = 0; y < maxD; y++) {
          if (x === 0 && y === 0) continue;
          const upper = Math.min(
            x > 0 ? h[x - 1][y] : maxH,
            y > 0 ? h[x][y - 1] : maxH
          );
          h[x][y] = R.int(0, upper);
        }
      }
      const list = [];
      for (let x = 0; x < maxW; x++) {
        for (let y = 0; y < maxD; y++) {
          for (let z = 0; z < h[x][y]; z++) {
            list.push({ x, y, z, color: cubeColor });
          }
        }
      }
      if (list.length >= minCubes && list.length <= maxCubes) {
        voxels = list;
        break;
      }
    }
    if (!voxels.length) {
      voxels = [
        { x: 0, y: 0, z: 0, color: cubeColor },
        { x: 0, y: 0, z: 1, color: cubeColor },
        { x: 1, y: 0, z: 0, color: cubeColor },
        { x: 0, y: 1, z: 0, color: cubeColor },
      ];
    }

    const total = voxels.length;
    const makeNumCard = (n) =>
      S.svgWrap(
        `<rect x="10" y="10" width="80" height="80" rx="18" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2.5"/>
         <text x="50" y="61" text-anchor="middle" font-size="38" font-weight="900" fill="#1E293B">${n}</text>
         <text x="50" y="81" text-anchor="middle" font-size="11" font-weight="800" fill="#64748B">Küp</text>`,
        100,
        100
      );

    const offsets = R.shuffle([-2, -1, 1, 2, 3]);
    const distractorNums = offsets.map((d) => total + d).filter((n) => n >= 2 && n !== total);
    const built = S.buildOptions(
      { sig: String(total), svg: makeNumCard(total) },
      distractorNums.map((n) => ({ sig: String(n), svg: makeNumCard(n) }))
    );

    const prompt = 'Bu 3 boyutlu yapıda toplam kaç tane küp vardır? (Alttaki görünmeyen destek küplerini unutma!)';
    return {
      domain: 'kupler',
      level,
      prompt,
      speech: 'Bu yapıda toplam kaç tane küp vardır? Üstteki küplerin altındaki destek küplerini de saymayı unutma!',
      stimulusSvg: S.renderIsoCubes(voxels, {
        width: 312,
        height: 196,
        cubeSize: maxW === 2 ? 30 : 25,
        showUnitLegend: true,
        unitColor: cubeColor,
      }),
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Her sütunu ayrı ayrı say: 2 katlı sütunda 2 küp, 3 katlı sütunda altta görünmeyenlerle birlikte 3 küp vardır!',
      explanation: `Her katın altındaki destek küplerini de saydığımızda bu yapıda tam ${total} küp bulunur.`,
    };
  }

  // =========================================================================
  // 5. PERSPEKTİF (Orthographic Top / Front / Right-Side Views of 3D Blocks)
  // =========================================================================
  function genPerspektif(level) {
    // Levels 1-4: Top View (Üstten) on 2x2 or 3x2 colored blocks
    // Levels 5-7: Top View OR Front View (Önden)
    // Levels 8-10: Top, Front, OR Right-Side View (Yandan) on 3x3 colored structures!
    const viewType =
      level <= 4
        ? 'top'
        : level <= 7
        ? R.pick(['top', 'front'])
        : R.pick(['top', 'front', 'right']);

    const W = level <= 3 ? 2 : 3;
    const D = level <= 3 ? 2 : level <= 6 ? 2 : 3;
    const maxH = viewType === 'top' ? (level <= 4 ? 2 : 3) : level <= 6 ? 2 : 3;

    const palette = R.sample(['red', 'blue', 'yellow', 'green', 'purple', 'orange'], 4);
    let voxels = [];
    let projection = [];

    const sig2D = (g) => g.map((r) => r.map((x) => x || '_').join(',')).join('|');

    // Compute exact orthographic 2D projection from our proven coordinate system:
    //   Top   (row=y 0..D-1, col=x 0..W-1): color of highest z at (x, y)
    //   Front (row=maxH-1-z, col=x 0..W-1): color of largest y at (x, z)
    //   Right (row=maxH-1-z, col=D-1-y):    color of largest x at (y, z)
    function project(voxList, view) {
      if (view === 'top') {
        const g = Array.from({ length: D }, () => Array(W).fill(null));
        for (let x = 0; x < W; x++) {
          for (let y = 0; y < D; y++) {
            let bestZ = -1;
            let bestCol = null;
            voxList.forEach((v) => {
              if (v.x === x && v.y === y && v.z > bestZ) {
                bestZ = v.z;
                bestCol = v.color;
              }
            });
            g[y][x] = bestCol;
          }
        }
        return g;
      }
      if (view === 'front') {
        const g = Array.from({ length: maxH }, () => Array(W).fill(null));
        for (let x = 0; x < W; x++) {
          for (let z = 0; z < maxH; z++) {
            let bestY = -1;
            let bestCol = null;
            voxList.forEach((v) => {
              if (v.x === x && v.z === z && v.y > bestY) {
                bestY = v.y;
                bestCol = v.color;
              }
            });
            g[maxH - 1 - z][x] = bestCol;
          }
        }
        return g;
      }
      // right side view
      const g = Array.from({ length: maxH }, () => Array(D).fill(null));
      for (let y = 0; y < D; y++) {
        for (let z = 0; z < maxH; z++) {
          let bestX = -1;
          let bestCol = null;
          voxList.forEach((v) => {
            if (v.y === y && v.z === z && v.x > bestX) {
              bestX = v.x;
              bestCol = v.color;
            }
          });
          g[maxH - 1 - z][D - 1 - y] = bestCol;
        }
      }
      return g;
    }

    // Generate clean, non-symmetric, zero-occlusion colored voxel structure!
    // Monotonic non-increasing heights from back (0,0) to front guarantee every visible top/front/right face is 100% unobstructed!
    for (let tries = 0; tries < 40; tries++) {
      const h = Array.from({ length: W }, () => Array(D).fill(0));
      h[0][0] = R.int(Math.min(2, maxH), maxH);
      for (let x = 0; x < W; x++) {
        for (let y = 0; y < D; y++) {
          if (x === 0 && y === 0) continue;
          const upper = Math.min(
            x > 0 ? h[x - 1][y] : maxH,
            y > 0 ? h[x][y - 1] : maxH
          );
          h[x][y] = R.int(0, upper);
        }
      }
      // Ensure at least 3 non-empty columns and varied heights
      const nonZero = h.flat().filter((v) => v > 0).length;
      if (nonZero < Math.max(3, Math.floor((W * D) * 0.6))) continue;

      const list = [];
      for (let x = 0; x < W; x++) {
        for (let y = 0; y < D; y++) {
          const colColor = palette[(x * 2 + y + R.int(0, 1)) % palette.length];
          for (let z = 0; z < h[x][y]; z++) {
            const c = z === h[x][y] - 1 ? colColor : palette[(x + y + z) % palette.length];
            list.push({ x, y, z, color: c });
          }
        }
      }
      const p = project(list, viewType);
      const flipH = p.map((r) => [...r].reverse());
      if (sig2D(p) !== sig2D(flipH)) {
        voxels = list;
        projection = p;
        break;
      }
    }

    if (!voxels.length) {
      voxels = [
        { x: 0, y: 0, z: 0, color: 'red' },
        { x: 0, y: 0, z: 1, color: 'yellow' },
        { x: 1, y: 0, z: 0, color: 'blue' },
        { x: 1, y: 1, z: 0, color: 'green' },
      ];
      projection = project(voxels, viewType);
    }

    const hideEmpty = viewType !== 'top';
    const renderView = (g) =>
      S.renderColorGrid(g, {
        cellSize: W === 2 && D === 2 ? 32 : 24,
        pad: 8,
        hideEmpty,
        bottomLabel: viewType === 'top' ? 'ÖN KENAR' : '',
      });

    const correctItem = { sig: sig2D(projection), svg: renderView(projection) };

    // Smart distractors: mirrored horizontally, flipped vertically (for top), swapped two cells, altered height
    const flipH = (g) => g.map((r) => [...r].reverse());
    const flipV = (g) => [...g].reverse().map((r) => [...r]);
    const swapTwo = (g) => {
      const cp = g.map((r) => [...r]);
      const filled = [];
      for (let r = 0; r < cp.length; r++) {
        for (let c = 0; c < cp[0].length; c++) {
          filled.push([r, c]);
        }
      }
      for (let t = 0; t < 15; t++) {
        const [a, b] = R.sample(filled, 2);
        if (cp[a[0]][a[1]] !== cp[b[0]][b[1]]) {
          const tmp = cp[a[0]][a[1]];
          cp[a[0]][a[1]] = cp[b[0]][b[1]];
          cp[b[0]][b[1]] = tmp;
          return cp;
        }
      }
      return cp;
    };
    const changeNthColor = (g, skip = 0) => {
      const cp = g.map((r) => [...r]);
      let seen = 0;
      for (let r = 0; r < cp.length; r++) {
        for (let c = 0; c < cp[0].length; c++) {
          if (cp[r][c]) {
            if (seen === skip) {
              const alt = palette.filter((p) => p !== cp[r][c]);
              cp[r][c] = alt[skip % alt.length] || 'orange';
              return cp;
            }
            seen++;
          }
        }
      }
      return cp;
    };

    const candDistractors = [
      flipH(projection),
      swapTwo(projection),
      viewType === 'top' ? flipV(projection) : changeNthColor(projection, 0),
      swapTwo(flipH(projection)),
      changeNthColor(projection, 0),
      changeNthColor(projection, 1),
      changeNthColor(projection, 2),
      flipV(projection),
    ].map((g) => ({ sig: sig2D(g), svg: renderView(g) }));

    const built = S.buildOptions(correctItem, candDistractors);

    const viewTexts = {
      top: {
        prompt: 'Bu küp yapısına TAM ÜSTTEN (kuş bakışı) bakarsan hangisini görürsün?',
        hint: 'En üstte görünen renkli yüzleri ve ÖN kenara yakın olan kareleri kontrol et!',
        exp: 'Üstten bakıldığında her sütunun sadece en üstteki küpünün rengi görünür.',
      },
      front: {
        prompt: 'Bu küp yapısına KIRMIZI OK yönünden (ÖNDEN) bakarsan hangisini görürsün?',
        hint: 'Soldan sağa her sütunun yüksekliğine ve en önde duran renklere dikkat et!',
        exp: 'Önden bakıldığında her sütundaki en yüksek kule ve ön yüzdeki renkler görünür.',
      },
      right: {
        prompt: 'Bu küp yapısına MAVİ OK yönünden (SAĞ YANDAN) bakarsan hangisini görürsün?',
        hint: 'Mavi okun baktığı tarafta ÖN kısım solda, ARKA kısım sağda kalır!',
        exp: 'Sağ yandan bakıldığında her sıradaki en sağda duran küplerin renkleri ve yükseklikleri görünür.',
      },
    };

    const txt = viewTexts[viewType];
    return {
      domain: 'perspektif',
      level,
      prompt: txt.prompt,
      speech: txt.prompt,
      stimulusSvg: S.renderIsoCubes(voxels, {
        width: 264,
        height: 210,
        cubeSize: W === 2 ? 32 : 25,
        showViewArrow: viewType,
        showBaseGrid: true,
        gridW: W,
        gridD: D,
      }),
      options: built.options,
      correctIndex: built.correctIndex,
      hint: txt.hint,
      explanation: txt.exp,
    };
  }

  App.Generators.sekil_cevirme = genSekilCevirme;
  App.Generators.yansima = genYansima;
  App.Generators.katlama = genKatlama;
  App.Generators.kupler = genKupler;
  App.Generators.perspektif = genPerspektif;
})(window);
