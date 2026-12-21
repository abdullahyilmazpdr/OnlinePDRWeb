/* ============================================================
   BİLSEM Zeka Akademisi — 5 Authentic MEB BİLSEM Domains
   20. Küp Açılımı (kup_acilimi)
   21. Terazi ve Denge (terazi_denge)
   22. Sayısal Mantık (sayisal_mantik)
   23. Sınıflama / Kural Bozucu (siniflama)
   24. Görsel Takip / Yol Bulma (gorsel_takip)
   ============================================================ */
(function (global) {
  'use strict';

  const App = (global.BilsemApp = global.BilsemApp || {});
  App.Generators = App.Generators || {};
  const S = App.SVG;
  const R = S.Rand;

  // =========================================================================
  // 20. KÜP AÇILIMI (1-4-1 Verified Cube Nets — Opposite Face Deduction!)
  // Theorem: In any 1-4-1 net (strip of 4 cells + 1 wing on each side),
  //   strip[0] <-> strip[2], strip[1] <-> strip[3], leftWing <-> rightWing!
  // =========================================================================
  function genKupAcilimi(level) {
    // Choose 6 strictly distinct face tokens
    const useIcons = level <= 3;
    const faceTokens = useIcons
      ? R.sample(['rocket', 'sun', 'star_obj', 'moon', 'planet', 'flower', 'apple', 'fish', 'car', 'key'], 6).map((ic) => ({
          sig: `ic_${ic}`,
          label: S.ICON_LABELS[ic],
          render: (x, y, sz) => S.renderIcon(ic, x + sz / 2, y + sz / 2, (sz * 0.78) / 100),
          renderOpt: () => S.svgWrap(S.renderIcon(ic, 50, 50, 0.84), 100, 100),
        }))
      : (() => {
          const shapes = R.sample(['circle', 'square', 'triangle', 'star', 'diamond', 'heart', 'hexagon', 'cross'], 6);
          const colors = R.sample(S.MAIN_COLORS, 6);
          return shapes.map((sh, i) => ({
            sig: `sh_${sh}_${colors[i]}`,
            label: `${S.getColor(colors[i]).name} şekil`,
            render: (x, y, sz) =>
              `<g transform="translate(${x + 4} ${y + 4}) scale(${((sz - 8) / 100).toFixed(3)})">${S.renderShape({
                shape: sh,
                color: colors[i],
                r: 34,
              })}</g>`,
            renderOpt: () => S.svgWrap(S.renderShape({ shape: sh, color: colors[i], r: 34 }), 100, 100),
          }));
        })();

    // Choose 1-4-1 wing positions: L1-3 classic cross (1,1), L4+ shifted wings, L7+ also horizontal!
    const rL = level <= 3 ? 1 : R.int(0, 3);
    const rR = level <= 3 ? 1 : R.int(0, 3);
    const horizontal = level >= 6 && Math.random() < 0.5;

    // 6 faces indexed 0..5:
    //   0..3 = central strip of 4 (0<->2, 1<->3)
    //   4 = left/top wing, 5 = right/bottom wing (4<->5)
    const oppMap = { 0: 2, 2: 0, 1: 3, 3: 1, 4: 5, 5: 4 };
    const coords = horizontal
      ? [
          { r: 1, c: 0 }, { r: 1, c: 1 }, { r: 1, c: 2 }, { r: 1, c: 3 },
          { r: 0, c: rL }, { r: 2, c: rR },
        ]
      : [
          { r: 0, c: 1 }, { r: 1, c: 1 }, { r: 2, c: 1 }, { r: 3, c: 1 },
          { r: rL, c: 0 }, { r: rR, c: 2 },
        ];

    const targetIdx = level <= 2 ? R.pick([0, 4]) : R.int(0, 5);
    const answerIdx = oppMap[targetIdx];

    const cell = horizontal ? 48 : 44;
    const rows = horizontal ? 3 : 4;
    const cols = horizontal ? 4 : 3;
    const pad = 14;
    const w = cols * cell + pad * 2;
    const h = rows * cell + pad * 2;

    let stim = '';
    coords.forEach((pos, idx) => {
      const x = pad + pos.c * cell;
      const y = pad + pos.r * cell;
      const isTarget = idx === targetIdx;
      stim += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="6" fill="${isTarget ? '#FEF3C7' : '#FFFFFF'}" stroke="${isTarget ? '#F59E0B' : '#334155'}" stroke-width="${isTarget ? 3.5 : 2.2}"/>`;
      stim += faceTokens[idx].render(x, y, cell);
      if (isTarget) {
        stim += `<rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="5" fill="none" stroke="#EF4444" stroke-width="2" stroke-dasharray="5 3"/>`;
      }
    });

    const stimulusSvg = S.svgWrap(stim, w, h);

    // Distractors: 3 of the 4 adjacent (non-opposite, non-target) faces on the SAME cube net!
    const otherIdxs = [0, 1, 2, 3, 4, 5].filter((i) => i !== targetIdx && i !== answerIdx);
    const built = S.buildOptions(
      { sig: faceTokens[answerIdx].sig, svg: faceTokens[answerIdx].renderOpt() },
      R.shuffle(otherIdxs).map((i) => ({ sig: faceTokens[i].sig, svg: faceTokens[i].renderOpt() }))
    );

    const prompt = 'Bu açık küp katlanıp kapatıldığında SARI ÇERÇEVELİ yüzün TAM KARŞISINDA hangi yüz kalır?';
    return {
      domain: 'kup_acilimi',
      level,
      prompt,
      speech: 'Bu açık küp katlanıp kapatıldığında sarı çerçeveli yüzün tam karşısında hangisi kalır?',
      stimulusSvg,
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Düz sıradaki karelerde bir kare atlayarak gidince karşılıklı yüzü bulursun! Yan kanatlar ise her zaman birbirinin karşısındadır.',
      explanation: 'Küp katlandığında komşu olmayan, bir yüz atlanarak karşılıklı gelen (veya iki yan kanattaki) yüzler birbirine tam karşı durur.',
    };
  }

  // =========================================================================
  // 21. TERAZİ VE DENGE (Visual Balance Scale Logical Deduction!)
  // =========================================================================
  function genTeraziDenge(level) {
    const shapes = R.sample(['star', 'circle', 'square', 'triangle', 'diamond', 'hexagon'], 4);
    const colors = R.sample(S.MAIN_COLORS, 4);
    const tok = (idx) => ({ shape: shapes[idx], color: colors[idx] });

    // Helper: draw a balanced scale with arrays of tokens on left pan and right pan (or '?' on right)
    function drawBalanceRow(leftItems, rightItems, ox, oy, rowW = 280, isQuestion = false) {
      const midX = ox + rowW / 2;
      const beamY = oy + 44;
      const panW = 92;
      const leftX = ox + 16;
      const rightX = ox + rowW - 16 - panW;

      let g = '';
      // Base & fulcrum
      g += `<polygon points="${midX},${beamY} ${midX - 14},${beamY + 22} ${midX + 14},${beamY + 22}" fill="#64748B" stroke="#1E293B" stroke-width="2" stroke-linejoin="round"/>`;
      g += `<line x1="${midX - 24}" y1="${beamY + 22}" x2="${midX + 24}" y2="${beamY + 22}" stroke="#1E293B" stroke-width="3.5" stroke-linecap="round"/>`;
      // Beam
      g += `<line x1="${leftX + panW / 2}" y1="${beamY}" x2="${rightX + panW / 2}" y2="${beamY}" stroke="#334155" stroke-width="4" stroke-linecap="round"/>`;
      g += `<circle cx="${midX}" cy="${beamY}" r="5" fill="#F59E0B" stroke="#1E293B" stroke-width="2"/>`;
      // Pans
      g += `<rect x="${leftX}" y="${beamY - 8}" width="${panW}" height="8" rx="4" fill="#94A3B8" stroke="#1E293B" stroke-width="2"/>`;
      g += `<rect x="${rightX}" y="${beamY - 8}" width="${panW}" height="8" rx="4" fill="${isQuestion ? '#C7D2FE' : '#94A3B8'}" stroke="${isQuestion ? '#4F46E5' : '#1E293B'}" stroke-width="2"/>`;

      const placeTokens = (arr, px) => {
        const n = arr.length;
        const maxPerRow = n <= 3 ? n : Math.ceil(n / 2);
        const rowsN = n <= 3 ? 1 : 2;
        const sz = n <= 2 ? 26 : n === 3 ? 23 : 19;
        let s = '';
        arr.forEach((it, idx) => {
          const r = Math.floor(idx / maxPerRow);
          const c = idx % maxPerRow;
          const itemsInThisRow = r === rowsN - 1 ? n - r * maxPerRow : maxPerRow;
          const totalRowW = itemsInThisRow * sz + (itemsInThisRow - 1) * 3;
          const startX = px + (panW - totalRowW) / 2;
          const cx = startX + c * (sz + 3) + sz / 2;
          const cy = beamY - 12 - (rowsN - 1 - r) * (sz + 2) - sz / 2 + 2;
          s += S.renderShape({ shape: it.shape, color: it.color, cx, cy, r: sz * 0.44, strokeWidth: 2 });
        });
        return s;
      };

      g += placeTokens(leftItems, leftX);
      if (isQuestion) {
        g += `<rect x="${rightX + 20}" y="${beamY - 40}" width="52" height="28" rx="8" fill="#EEF2FF" stroke="#6366F1" stroke-width="2.5" stroke-dasharray="4 3"/>`;
        g += `<text x="${rightX + 46}" y="${beamY - 20}" text-anchor="middle" font-size="20" font-weight="900" fill="#4F46E5">?</text>`;
      } else {
        g += placeTokens(rightItems, rightX);
      }
      return g;
    }

    const renderGroupOption = (items) => {
      const n = items.length;
      const layouts = {
        1: [[50, 50, 26]],
        2: [[30, 50, 19], [70, 50, 19]],
        3: [[50, 28, 16], [28, 68, 16], [72, 68, 16]],
        4: [[30, 30, 16], [70, 30, 16], [30, 70, 16], [70, 70, 16]],
        5: [[26, 28, 14], [50, 28, 14], [74, 28, 14], [36, 70, 14], [64, 70, 14]],
        6: [[24, 30, 13], [50, 30, 13], [76, 30, 13], [24, 70, 13], [50, 70, 13], [76, 70, 13]],
      };
      const pts = layouts[Math.min(6, Math.max(1, n))];
      const inner = items
        .slice(0, 6)
        .map((it, i) => S.renderShape({ shape: it.shape, color: it.color, cx: pts[i][0], cy: pts[i][1], r: pts[i][2], strokeWidth: 2.2 }))
        .join('');
      return S.svgWrap(inner, 100, 100);
    };

    const sigItems = (arr) => arr.map((it) => `${it.shape}_${it.color}`).sort().join('|');

    const A = tok(0), B = tok(1), C = tok(2);
    let scalesSvg = '';
    let ansArr = [];
    let distractorArrs = [];
    let hint = '';
    let explanation = '';

    if (level <= 3) {
      // Direct multiplication: 1 A = k B (k = 2 or 3) -> 2 A = 2k B!
      const k = level <= 2 ? 2 : R.pick([2, 3]);
      const ansCount = 2 * k;
      scalesSvg =
        drawBalanceRow([A], Array(k).fill(B), 10, 8, 280, false) +
        drawBalanceRow([A, A], [], 10, 86, 280, true);
      ansArr = Array(ansCount).fill(B);
      const wrongCounts = [k, ansCount - 1, ansCount + 1, 1].filter((n) => n >= 1 && n <= 6 && n !== ansCount);
      distractorArrs = [
        ...wrongCounts.map((n) => Array(n).fill(B)),
        Array(ansCount).fill(C),
      ];
      hint = `1 tane şekil ${k} küçük şekle eşitse, 2 tanesi kaç tane eder?`;
      explanation = `1 şekil = ${k} adet olduğuna göre, 2 şekil = ${k} + ${k} = ${ansCount} adet eder!`;
    } else if (level <= 6) {
      // Transitive 2-step scale: 1 A = 2 B; 1 B = k C (k = 2 or 3) -> 1 A = 2k C!
      const k = level <= 5 ? 2 : R.pick([2, 3]);
      const ansCount = 2 * k; // 4 or 6
      scalesSvg =
        drawBalanceRow([A], [B, B], 10, 6, 280, false) +
        drawBalanceRow([B], Array(k).fill(C), 10, 82, 280, false) +
        drawBalanceRow([A], [], 10, 158, 280, true);
      ansArr = Array(ansCount).fill(C);
      const wrongCounts = [k, ansCount - 1, ansCount === 4 ? 5 : 5, 2, 3].filter((n) => n >= 1 && n <= 6 && n !== ansCount);
      distractorArrs = [
        ...wrongCounts.map((n) => Array(n).fill(C)),
        Array(k).fill(B),
      ];
      hint = `Her bir orta şeklin yerine ${k} tane küçük şekil koyarak toplamı say!`;
      explanation = `Üst terazideki 2 orta şeklin her biri ${k} küçük şekil ettiğine göre toplam ${ansCount} adet gerekir.`;
    } else {
      // Compound equation (3rd grade BİLSEM!): 1 A = 1 B + 1 C; 1 B = k C (k=2 or 3) -> 1 A = (k+1) C OR 1 A + 1 C = (k+2) C!
      const k = R.pick([2, 3]);
      const addExtra = level >= 9 && k === 2;
      const ansCount = addExtra ? k + 2 : k + 1; // 3, 4, or 4
      scalesSvg =
        drawBalanceRow([A], [B, C], 10, 6, 280, false) +
        drawBalanceRow([B], Array(k).fill(C), 10, 82, 280, false) +
        drawBalanceRow(addExtra ? [A, C] : [A], [], 10, 158, 280, true);
      ansArr = Array(ansCount).fill(C);
      const wrongCounts = [1, 2, 3, 4, 5, 6].filter((n) => n !== ansCount);
      distractorArrs = [
        ...R.shuffle(wrongCounts).slice(0, 3).map((n) => Array(n).fill(C)),
        [B, C],
      ];
      hint = `Birinci terazideki şeklin yerine ikinci teraziden bulduğun ${k} adet eşdeğerini yerleştir!`;
      explanation = addExtra
        ? `1 büyük şekil = ${k} + 1 = ${k + 1} küçük şekil eder. Yanına 1 tane daha eklenince toplam ${ansCount} olur!`
        : `İkinci teraziden 1 orta şekil = ${k} küçük şekildir. Yanındaki 1 tane ile birlikte toplam ${ansCount} eder!`;
    }

    const stimH = level <= 3 ? 164 : 236;
    const stimulusSvg = S.svgWrap(scalesSvg, 300, stimH);

    const built = S.buildOptions(
      { sig: sigItems(ansArr), svg: renderGroupOption(ansArr) },
      distractorArrs.map((arr) => ({ sig: sigItems(arr), svg: renderGroupOption(arr) }))
    );

    const prompt = 'Teraziler dengededir! En alttaki teraziyi dengelemek için soru işareti (?) yerine hangisi konmalıdır?';
    return {
      domain: 'terazi_denge',
      level,
      prompt,
      speech: 'Teraziler dengede! En alttaki teraziyi dengelemek için soru işareti yerine hangisi gelmelidir?',
      stimulusSvg,
      options: built.options,
      correctIndex: built.correctIndex,
      hint,
      explanation,
    };
  }

  // =========================================================================
  // 22. SAYISAL MANTIK (Visual Domino Steps, Polygon-Side Logic, Number Triads!)
  // =========================================================================
  function genSayisalMantik(level) {
    const color = R.pick(S.MAIN_COLORS);
    const fillCol = S.getColor(color).fill;

    // Helper: crisp visual domino/die dot card for numbers 1..9
    function drawDotCard(n, colKey = color) {
      const c = S.getColor(colKey).fill;
      const dotPos = {
        1: [[50, 50]],
        2: [[30, 30], [70, 70]],
        3: [[28, 28], [50, 50], [72, 72]],
        4: [[30, 30], [70, 30], [30, 70], [70, 70]],
        5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
        6: [[30, 24], [70, 24], [30, 50], [70, 50], [30, 76], [70, 76]],
        7: [[26, 24], [74, 24], [50, 38], [26, 54], [74, 54], [34, 78], [66, 78]],
        8: [[26, 22], [74, 22], [26, 42], [74, 42], [26, 62], [74, 62], [26, 80], [74, 80]],
        9: [[25, 25], [50, 25], [75, 25], [25, 50], [50, 50], [75, 50], [25, 75], [50, 75], [75, 75]],
      };
      const pts = dotPos[Math.min(9, Math.max(1, n))];
      let g = `<rect x="8" y="8" width="84" height="84" rx="14" fill="#FFFFFF" stroke="#334155" stroke-width="2.5"/>`;
      pts.forEach(([x, y]) => {
        g += `<circle cx="${x}" cy="${y}" r="8.2" fill="${c}" stroke="#1E293B" stroke-width="1.8"/>`;
      });
      return g;
    }

    const numBadgeOpt = (n) =>
      S.svgWrap(
        `<rect x="10" y="10" width="80" height="80" rx="18" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2.5"/>
         <text x="50" y="63" text-anchor="middle" font-size="38" font-weight="900" fill="#1E293B">${n}</text>`,
        100,
        100
      );

    if (level <= 3) {
      // Grade 1: Visual Dot Card Sequence (e.g. 2, 4, 6, ? -> 8; or 1, 3, 5, ? -> 7; or 7, 5, 3, ? -> 1!)
      const seqChoices = [
        { seq: [1, 2, 3, 4], stepText: 'her adımda 1 nokta artıyor' },
        { seq: [2, 4, 6, 8], stepText: 'her adımda 2 nokta artıyor' },
        { seq: [1, 3, 5, 7], stepText: 'her adımda 2 nokta artıyor' },
        { seq: [8, 6, 4, 2], stepText: 'her adımda 2 nokta azalıyor' },
        { seq: [7, 5, 3, 1], stepText: 'her adımda 2 nokta azalıyor' },
        { seq: [2, 3, 4, 5], stepText: 'her adımda 1 nokta artıyor' },
      ];
      const chosen = R.pick(seqChoices);
      const missingIdx = level <= 2 ? 3 : R.pick([2, 3]);
      const ans = chosen.seq[missingIdx];

      const box = 72, gap = 22, pad = 12;
      const totalW = 4 * box + 3 * gap + pad * 2;
      let stim = '';
      chosen.seq.forEach((n, idx) => {
        const x = pad + idx * (box + gap);
        if (idx === missingIdx) {
          stim += `<rect x="${x}" y="12" width="${box}" height="${box}" rx="12" fill="#EEF2FF" stroke="#6366F1" stroke-width="3" stroke-dasharray="6 4"/>`;
          stim += `<text x="${x + box / 2}" y="59" text-anchor="middle" font-size="32" font-weight="900" fill="#4F46E5">?</text>`;
        } else {
          stim += `<g transform="translate(${x} 12) scale(0.72)">${drawDotCard(n)}</g>`;
        }
        if (idx < 3) {
          stim += `<text x="${x + box + gap / 2}" y="54" text-anchor="middle" font-size="20" font-weight="900" fill="#94A3B8">→</text>`;
        }
      });

      const distractors = R.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9].filter((n) => n !== ans)).slice(0, 4);
      const built = S.buildOptions(
        { sig: String(ans), svg: S.svgWrap(drawDotCard(ans), 100, 100) },
        distractors.map((n) => ({ sig: String(n), svg: S.svgWrap(drawDotCard(n), 100, 100) }))
      );

      const prompt = 'Kartlardaki noktaların artış/azalış düzenini bul! Soru işareti (?) yerine hangi kart gelmelidir?';
      return {
        domain: 'sayisal_mantik',
        level,
        prompt,
        speech: prompt,
        stimulusSvg: S.svgWrap(stim, totalW, 96),
        options: built.options,
        correctIndex: built.correctIndex,
        hint: 'Her karttaki noktaları say ve bir sonraki karta geçerken kaç nokta eklendiğini (veya eksildiğini) bul!',
        explanation: `Noktalar ${chosen.stepText}. Bu yüzden soru işareti yerine ${ans} noktalı kart gelir.`,
      };
    }

    if (level <= 6) {
      // Grade 2: Shape Side-Count Rule OR Number Sequence!
      if (Math.random() < 0.5) {
        // Polygon sides = number (or sides * 2 at L6)!
        const mult = level >= 6 ? 2 : 1;
        const polys = [
          { shape: 'triangle', sides: 3, name: 'üçgen (3 kenar)' },
          { shape: 'square', sides: 4, name: 'kare (4 kenar)' },
          { shape: 'pentagon', sides: 5, name: 'beşgen (5 kenar)' },
          { shape: 'hexagon', sides: 6, name: 'altıgen (6 kenar)' },
        ];
        const ordered = R.shuffle(polys);
        const target = ordered[3];
        const ans = target.sides * mult;
        const cols = R.sample(S.MAIN_COLORS, 4);

        const drawPolyNum = (p, cKey, valText, x) => {
          let g = `<rect x="${x}" y="12" width="78" height="86" rx="13" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2.2"/>`;
          g += `<g transform="translate(${x + 4} 16) scale(0.7)">${S.renderShape({ shape: p.shape, color: cKey, r: 36, hollow: true })}</g>`;
          g += `<text x="${x + 39}" y="61" text-anchor="middle" font-size="22" font-weight="900" fill="${valText === '?' ? '#4F46E5' : '#0F172A'}">${valText}</text>`;
          return g;
        };

        let stim = '';
        ordered.forEach((p, idx) => {
          stim += drawPolyNum(p, cols[idx], idx === 3 ? '?' : String(p.sides * mult), 10 + idx * 88);
        });

        const wrongNums = R.shuffle([ans - 2, ans - 1, ans + 1, ans + 2, ans + 3].filter((n) => n >= 1 && n !== ans));
        const built = S.buildOptions(
          { sig: String(ans), svg: numBadgeOpt(ans) },
          wrongNums.map((n) => ({ sig: String(n), svg: numBadgeOpt(n) }))
        );

        const prompt = 'Şekillerin içindeki sayıların gizli kuralını bul! Soru işareti (?) yerine hangi sayı gelmelidir?';
        return {
          domain: 'sayisal_mantik',
          level,
          prompt,
          speech: prompt,
          stimulusSvg: S.svgWrap(stim, 362, 110),
          options: built.options,
          correctIndex: built.correctIndex,
          hint: 'Her şeklin kaç kenarı olduğunu say ve içindeki sayıyla karşılaştır!',
          explanation:
            mult === 1
              ? `Her şeklin içine kendi kenar sayısı yazılmış! ${target.name} olduğu için cevap ${ans}.`
              : `Her şeklin içine kenar sayısının 2 katı yazılmış! ${target.sides} × 2 = ${ans}.`,
        };
      }

      // Skip-counting visual number sequence (Grade 2)
      const step = R.pick([2, 3, 4, 5, -2, -3]);
      const start = step > 0 ? R.int(2, 10) : R.int(16, 26);
      const seq = [0, 1, 2, 3, 4].map((i) => start + i * step);
      const missingIdx = R.pick([3, 4]);
      const ans = seq[missingIdx];

      const box = 56, gap = 16, pad = 10;
      const totalW = 5 * box + 4 * gap + pad * 2;
      let stim = '';
      seq.forEach((n, i) => {
        const x = pad + i * (box + gap);
        const isQ = i === missingIdx;
        stim += `<rect x="${x}" y="16" width="${box}" height="${box}" rx="14" fill="${isQ ? '#EEF2FF' : fillCol}" stroke="${isQ ? '#6366F1' : '#1E293B'}" stroke-width="2.5" ${isQ ? 'stroke-dasharray="5 3"' : ''}/>`;
        stim += `<text x="${x + box / 2}" y="53" text-anchor="middle" font-size="24" font-weight="900" fill="${isQ ? '#4F46E5' : color === 'yellow' ? '#0F172A' : '#FFFFFF'}">${isQ ? '?' : n}</text>`;
        if (i < 4) stim += `<text x="${x + box + gap / 2}" y="51" text-anchor="middle" font-size="16" font-weight="900" fill="#94A3B8">→</text>`;
      });

      const wrongNums = R.shuffle([ans - 3, ans - 2, ans - 1, ans + 1, ans + 2, ans + 3].filter((n) => n >= 0 && n !== ans));
      const built = S.buildOptions(
        { sig: String(ans), svg: numBadgeOpt(ans) },
        wrongNums.map((n) => ({ sig: String(n), svg: numBadgeOpt(n) }))
      );

      const prompt = 'Sayı dizisindeki kuralı bul! Soru işareti (?) yerine hangi sayı gelmelidir?';
      return {
        domain: 'sayisal_mantik',
        level,
        prompt,
        speech: prompt,
        stimulusSvg: S.svgWrap(stim, totalW, 88),
        options: built.options,
        correctIndex: built.correctIndex,
        hint: 'Yan yana duran iki sayı arasındaki farkı bul: kaç artıyor veya kaç azalıyor?',
        explanation: `Sayılar her adımda ${step > 0 ? step + ' artıyor' : Math.abs(step) + ' azalıyor'}. Bu yüzden cevap ${ans}.`,
      };
    }

    // Levels 7-10 (Grade 3): Visual Number Triads! (3 triangles where Top = Left + Right, or Center = Left + Right + Top, or Top = Left*2 + Right!)
    const ruleKind = level >= 9 ? R.pick(['sum3', 'doublePlus']) : R.pick(['sum2', 'sum3']);
    const triads = [];
    const usedPairs = new Set();
    for (let i = 0; i < 3; i++) {
      let a = R.int(2, 8);
      let b = R.int(2, 9);
      for (let t = 0; t < 20; t++) {
        if (a !== b && !usedPairs.has(`${a}_${b}`)) break;
        a = R.int(2, 8);
        b = R.int(2, 9);
      }
      usedPairs.add(`${a}_${b}`);
      const c = R.int(1, 5);
      if (ruleKind === 'sum2') {
        triads.push({ top: a + b, left: a, right: b, center: null });
      } else if (ruleKind === 'sum3') {
        triads.push({ top: c, left: a, right: b, center: a + b + c });
      } else {
        triads.push({ top: a * 2 + b, left: a, right: b, center: null });
      }
    }

    const ans = ruleKind === 'sum3' ? triads[2].center : triads[2].top;
    const drawTriad = (tr, ox, hideAns) => {
      const cx = ox + 52;
      let g = `<polygon points="${cx},12 ${ox + 98},96 ${ox + 6},96" fill="#F8FAFC" stroke="#334155" stroke-width="2.5" stroke-linejoin="round"/>`;
      // Top circle
      const topQ = hideAns && ruleKind !== 'sum3';
      g += `<circle cx="${cx}" cy="24" r="16" fill="${topQ ? '#EEF2FF' : '#DBEAFE'}" stroke="${topQ ? '#6366F1' : '#2563EB'}" stroke-width="2.5"/>`;
      g += `<text x="${cx}" y="30" text-anchor="middle" font-size="16" font-weight="900" fill="${topQ ? '#4F46E5' : '#1E3A8A'}">${topQ ? '?' : tr.top}</text>`;
      // Left & Right corners
      g += `<circle cx="${ox + 18}" cy="90" r="15" fill="#FEF3C7" stroke="#F59E0B" stroke-width="2.2"/>`;
      g += `<text x="${ox + 18}" y="95" text-anchor="middle" font-size="15" font-weight="900" fill="#92400E">${tr.left}</text>`;
      g += `<circle cx="${ox + 86}" cy="90" r="15" fill="#D1FAE5" stroke="#10B981" stroke-width="2.2"/>`;
      g += `<text x="${ox + 86}" y="95" text-anchor="middle" font-size="15" font-weight="900" fill="#065F46">${tr.right}</text>`;
      // Optional center circle
      if (ruleKind === 'sum3') {
        const cenQ = hideAns;
        g += `<circle cx="${cx}" cy="66" r="16" fill="${cenQ ? '#EEF2FF' : '#FCE7F3'}" stroke="${cenQ ? '#6366F1' : '#EC4899'}" stroke-width="2.5"/>`;
        g += `<text x="${cx}" y="72" text-anchor="middle" font-size="16" font-weight="900" fill="${cenQ ? '#4F46E5' : '#9D174D'}">${cenQ ? '?' : tr.center}</text>`;
      }
      return g;
    };

    const stimulusSvg = S.svgWrap(
      drawTriad(triads[0], 8, false) + drawTriad(triads[1], 124, false) + drawTriad(triads[2], 240, true),
      352,
      114
    );

    const wrongNums = R.shuffle([ans - 3, ans - 2, ans - 1, ans + 1, ans + 2, ans + 4].filter((n) => n >= 1 && n !== ans));
    const built = S.buildOptions(
      { sig: String(ans), svg: numBadgeOpt(ans) },
      wrongNums.map((n) => ({ sig: String(n), svg: numBadgeOpt(n) }))
    );

    const ruleExp =
      ruleKind === 'sum2'
        ? `Alttaki iki köşedeki sayıların toplamı üstteki sayıyı veriyor: ${triads[2].left} + ${triads[2].right} = ${ans}!`
        : ruleKind === 'sum3'
        ? `Üç köşedeki sayıların toplamı ortadaki sayıyı veriyor: ${triads[2].top} + ${triads[2].left} + ${triads[2].right} = ${ans}!`
        : `Sol köşedeki sayının 2 katı ile sağ köşedeki sayı toplanınca üstteki sayı bulunuyor: (${triads[2].left} × 2) + ${triads[2].right} = ${ans}!`;

    const prompt = 'İlk iki üçgendeki sayı kuralını çöz! Üçüncü üçgendeki soru işareti (?) yerine hangi sayı gelmelidir?';
    return {
      domain: 'sayisal_mantik',
      level,
      prompt,
      speech: prompt,
      stimulusSvg,
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Köşelerdeki sayıları toplayarak (veya iki katını alarak) ortadaki/üstteki sayıyı nasıl elde ettiğini bul!',
      explanation: ruleExp,
    };
  }

  // =========================================================================
  // 23. SINIFLAMA / KURAL BOZUCU (Abstract Visual Classification — Odd Rule Out!)
  // =========================================================================
  function genSiniflama(level) {
    let cards = []; // 3 rule-followers + 1 odd rule-breaker
    let hint = '';
    let explanation = '';

    if (level <= 3) {
      const kind = R.pick(['hollowVsSolid', 'curvedVsAngular', 'conceptGroup']);
      if (kind === 'hollowVsSolid') {
        const sh = R.sample(['square', 'triangle', 'pentagon', 'hexagon', 'diamond'], 4);
        const co = R.sample(S.MAIN_COLORS, 4);
        const majorityHollow = Math.random() < 0.5;
        cards = [0, 1, 2, 3].map((i) => ({
          isOdd: i === 0,
          sig: `${sh[i]}_${co[i]}_${i === 0 ? !majorityHollow : majorityHollow}`,
          svg: S.svgWrap(S.renderShape({ shape: sh[i], color: co[i], hollow: i === 0 ? !majorityHollow : majorityHollow, r: 32 }), 100, 100),
        }));
        hint = 'Renklere veya şekillere değil, şekillerin içinin DOLU mu BOŞ mu olduğuna dikkat et!';
        explanation = majorityHollow
          ? 'Üç şeklin içi boş (çerçeve), yalnızca biri tam dolu boyalıdır.'
          : 'Üç şeklin içi tam dolu boyalı, yalnızca biri içi boştur.';
      } else if (kind === 'curvedVsAngular') {
        const angulars = R.sample(['square', 'triangle', 'pentagon', 'hexagon', 'diamond'], 3);
        const co = R.sample(S.MAIN_COLORS, 4);
        cards = [
          { isOdd: true, sig: 'odd_circle', svg: S.svgWrap(S.renderShape({ shape: 'circle', color: co[0], r: 32 }), 100, 100) },
          ...angulars.map((sh, i) => ({
            isOdd: false,
            sig: `ang_${sh}`,
            svg: S.svgWrap(S.renderShape({ shape: sh, color: co[i + 1], r: 32 }), 100, 100),
          })),
        ];
        hint = 'Şekillerin köşelerine bak! Üçünün sivri köşeleri var, birinin hiç köşesi yok.';
        explanation = 'Üç şekil köşeli (düz kenarlı), yalnızca daire tamamen yuvarlaktır ve köşesi yoktur.';
      } else {
        const sets = [
          { grp: ['fish', 'bird', 'rabbit', 'bee'], odd: ['car', 'rocket', 'clock', 'hammer'], why: 'Üçü canlı hayvan, yalnızca biri cansız bir nesnedir.' },
          { grp: ['car', 'ship', 'plane', 'rocket'], odd: ['apple', 'flower', 'carrot', 'fish'], why: 'Üçü ulaşım aracıdır, yalnızca biri araç değildir.' },
          { grp: ['pencil', 'notebook', 'scissors', 'book'], odd: ['sun', 'fish', 'carrot', 'umbrella'], why: 'Üçü okul/kırtasiye eşyasıdır, yalnızca biri bu gruba girmez.' },
        ];
        const s = R.pick(sets);
        const three = R.sample(s.grp, 3);
        const one = R.pick(s.odd);
        cards = [
          { isOdd: true, sig: `odd_${one}`, svg: S.svgWrap(S.renderIcon(one, 50, 50, 0.85), 100, 100) },
          ...three.map((ic) => ({ isOdd: false, sig: `g_${ic}`, svg: S.svgWrap(S.renderIcon(ic, 50, 50, 0.85), 100, 100) })),
        ];
        hint = 'Üç resim aynı gruba ait! Hangi resim diğer üçünün grubuna uymuyor?';
        explanation = s.why;
      }
    } else if (level <= 6) {
      const kind = R.pick(['innerMatchesOuter', 'sameCount']);
      if (kind === 'innerMatchesOuter') {
        const sh = R.sample(['circle', 'square', 'triangle', 'star', 'hexagon', 'diamond'], 5);
        const co = R.sample(S.MAIN_COLORS, 4);
        cards = [
          {
            isOdd: true,
            sig: `odd_${sh[0]}_${sh[4]}`,
            svg: S.svgWrap(S.renderShape({ shape: sh[0], color: co[0], innerShape: sh[4], innerColor: 'white', r: 35 }), 100, 100),
          },
          ...[1, 2, 3].map((i) => ({
            isOdd: false,
            sig: `same_${sh[i]}`,
            svg: S.svgWrap(S.renderShape({ shape: sh[i], color: co[i], innerShape: sh[i], innerColor: 'white', r: 35 }), 100, 100),
          })),
        ];
        hint = 'Her karttaki dıştaki şekil ile içindeki beyaz şekli karşılaştır!';
        explanation = 'Üç kartta içteki ve dıştaki şekil aynı türdedir; yalnızca bir kartta içteki şekil farklıdır!';
      } else {
        const sh = R.sample(['square', 'triangle', 'pentagon', 'hexagon', 'diamond'], 4);
        const co = R.sample(S.MAIN_COLORS, 4);
        const baseCnt = R.pick([2, 3]);
        const oddCnt = baseCnt === 2 ? 3 : 4;
        cards = [
          { isOdd: true, sig: `odd_${oddCnt}`, svg: S.svgWrap(S.renderCountShapes({ shape: sh[0], color: co[0], count: oddCnt }), 100, 100) },
          ...[1, 2, 3].map((i) => ({
            isOdd: false,
            sig: `c_${i}_${baseCnt}`,
            svg: S.svgWrap(S.renderCountShapes({ shape: sh[i], color: co[i], count: baseCnt }), 100, 100),
          })),
        ];
        hint = 'Her kutunun içinde kaç tane şekil olduğunu say!';
        explanation = `Üç kutuda ${baseCnt}’şer şekil varken yalnızca bir kutuda ${oddCnt} şekil vardır!`;
      }
    } else {
      // Grade 3 (Levels 7-10): Polygon sides = inner dot count OR 3 rotations vs 1 mirror flip!
      if (Math.random() < 0.55) {
        const polys = [
          { shape: 'triangle', sides: 3 },
          { shape: 'square', sides: 4 },
          { shape: 'pentagon', sides: 5 },
          { shape: 'hexagon', sides: 6 },
        ];
        const cols = R.sample(S.MAIN_COLORS, 4);
        const oddIdx = R.int(0, 3);
        const drawPolyDots = (p, cKey, dots) => {
          const pts = {
            2: [[42, 50], [58, 50]],
            3: [[50, 41], [41, 56], [59, 56]],
            4: [[42, 42], [58, 42], [42, 58], [58, 58]],
            5: [[40, 42], [60, 42], [50, 50], [40, 60], [60, 60]],
            6: [[40, 40], [50, 40], [60, 40], [40, 58], [50, 58], [60, 58]],
          }[dots];
          let g = S.renderShape({ shape: p.shape, color: cKey, r: 38, hollow: true });
          pts.forEach(([x, y]) => {
            g += `<circle cx="${x}" cy="${y}" r="3.6" fill="#0F172A"/>`;
          });
          return S.svgWrap(g, 100, 100);
        };
        cards = polys.map((p, i) => {
          const isOdd = i === oddIdx;
          const dots = isOdd ? (p.sides === 3 ? 4 : p.sides - 1) : p.sides;
          return {
            isOdd,
            sig: `${p.shape}_${dots}`,
            svg: drawPolyDots(p, cols[i], dots),
          };
        });
        hint = 'Her şeklin KENAR SAYISINI say, sonra içindeki NOKTA SAYISI ile karşılaştır!';
        explanation = 'Üç şekilde kenar sayısı ile içindeki nokta sayısı eşittir; yalnızca kuralı bozan şekilde nokta sayısı tutmuyor!';
      } else {
        // 3 Rotations vs 1 Mirror Flip!
        const variant = R.int(0, 7);
        const cols = R.sample(S.MAIN_COLORS, 3);
        const raw = S.renderAsymmetricFigure(variant, cols[0], cols[1], cols[2]);
        const rots = R.shuffle([0, 90, 180, 270]);
        cards = [
          {
            isOdd: true,
            sig: 'mirrored',
            svg: S.svgWrap(S.transformGroup(raw, { rot: rots[0], flipX: true }, 50, 50), 100, 100),
          },
          ...[1, 2, 3].map((i) => ({
            isOdd: false,
            sig: `rot_${rots[i]}`,
            svg: S.svgWrap(S.transformGroup(raw, { rot: rots[i] }, 50, 50), 100, 100),
          })),
        ];
        hint = 'Üç şekil aynı şeklin sadece DÖNDÜRÜLMÜŞ hali; biri ise AYNADAN TERS ÇEVRİLMİŞ!';
        explanation = 'Kuralı bozan şekil diğer üçü gibi döndürülerek elde edilemez, aynadan ters çevrilmiştir!';
      }
    }

    const correctItem = cards.find((c) => c.isOdd);
    const distractors = cards.filter((c) => !c.isOdd);
    const built = S.buildOptions(correctItem, distractors);

    const stimulusSvg = S.svgWrap(
      `<rect x="10" y="10" width="328" height="68" rx="16" fill="#FCE7F3" stroke="#EC4899" stroke-width="2.5"/>
       <text x="174" y="38" text-anchor="middle" font-size="15.5" font-weight="900" fill="#9D174D">🔍 KURAL DEDEKTİFİ</text>
       <text x="174" y="61" text-anchor="middle" font-size="12.5" font-weight="700" fill="#BE185D">Üç şekil ortak bir kurala uyuyor, BİRİ bozuyor!</text>`,
      348,
      88
    );

    const prompt = 'Aşağıdaki 4 şekilden üçü aynı kurala uyuyor. Kuralı BOZAN (farklı gruptaki) hangisidir?';
    return {
      domain: 'siniflama',
      level,
      prompt,
      speech: 'Aşağıdaki dört şekilden üçü aynı gizli kurala uyuyor, biri kuralı bozuyor! Farklı olanı bul!',
      stimulusSvg,
      options: built.options,
      correctIndex: built.correctIndex,
      hint,
      explanation,
    };
  }

  // =========================================================================
  // 24. GÖRSEL TAKİP / KABLO İZLEME (Braided Path Visual Tracking!)
  // Mathematically exact over/under braid swaps -> 100% unambiguous tracing!
  // =========================================================================
  function genGorselTakip(level) {
    const laneCount = 4;
    const lanesX = [48, 120, 192, 264];
    const startIcons = R.sample(['rocket', 'astronaut', 'robot', 'plane'], 4);
    const endIcons = R.sample(['star_obj', 'planet', 'moon', 'sun'], 4);
    const targetStartIdx = R.int(0, 3);

    const layers = level <= 2 ? 2 : level <= 5 ? 3 : level <= 8 ? 4 : 5;
    const layerH = layers <= 3 ? 42 : 34;
    const topY = 58;
    const botY = topY + layers * layerH;
    const totalH = botY + 62;
    const totalW = 312;

    // Build mathematically valid non-overlapping adjacent swaps per layer
    // Track which original start node currently occupies each lane
    const laneOwner = [0, 1, 2, 3];
    const swapPlan = [];
    for (let l = 0; l < layers; l++) {
      // Pick 1 or 2 disjoint adjacent swap indices from {0, 1, 2}
      const patternChoices =
        level <= 3
          ? [[0], [1], [2]]
          : [[0, 2], [1], [0], [2]];
      const swaps = R.pick(patternChoices);
      swapPlan.push(swaps);
    }

    // Build path polylines/curves for each of the 4 starting strands
    const strandSegments = [[], [], [], []]; // each item: { d, crossesOver }
    const currentPos = [0, 1, 2, 3]; // currentPos[strand] = lane index

    for (let l = 0; l < layers; l++) {
      const y1 = topY + l * layerH;
      const y2 = y1 + layerH;
      const ym1 = y1 + layerH * 0.55;
      const ym2 = y2 - layerH * 0.55;
      const swaps = swapPlan[l];

      const swappedLanes = new Set();
      swaps.forEach((leftLane) => {
        swappedLanes.add(leftLane);
        swappedLanes.add(leftLane + 1);
        const sA = laneOwner[leftLane];
        const sB = laneOwner[leftLane + 1];
        const xA = lanesX[leftLane];
        const xB = lanesX[leftLane + 1];
        // sA moves left -> right, sB moves right -> left
        strandSegments[sA].push({ d: `M ${xA} ${y1} C ${xA} ${ym1}, ${xB} ${ym2}, ${xB} ${y2}`, over: l % 2 === 0 });
        strandSegments[sB].push({ d: `M ${xB} ${y1} C ${xB} ${ym1}, ${xA} ${ym2}, ${xA} ${y2}`, over: l % 2 !== 0 });
        // Update lane ownership
        laneOwner[leftLane] = sB;
        laneOwner[leftLane + 1] = sA;
        currentPos[sA] = leftLane + 1;
        currentPos[sB] = leftLane;
      });

      // Straight segments for unswapped lanes
      for (let lane = 0; lane < laneCount; lane++) {
        if (!swappedLanes.has(lane)) {
          const s = laneOwner[lane];
          const x = lanesX[lane];
          strandSegments[s].push({ d: `M ${x} ${y1} L ${x} ${y2}`, over: false });
        }
      }
    }

    const answerLane = currentPos[targetStartIdx];
    const answerIcon = endIcons[answerLane];

    // Draw all strands cleanly: draw under-segments first, then white bridge halos + over-segments!
    let cablesSvg = '';
    const lineColor = '#334155';
    const drawSegList = (overOnly) => {
      for (let s = 0; s < 4; s++) {
        strandSegments[s].forEach((seg) => {
          if (seg.over === overOnly) {
            if (overOnly) {
              cablesSvg += `<path d="${seg.d}" fill="none" stroke="#F8FAFC" stroke-width="10" stroke-linecap="round"/>`;
            }
            cablesSvg += `<path d="${seg.d}" fill="none" stroke="${lineColor}" stroke-width="4" stroke-linecap="round"/>`;
          }
        });
      }
    };
    drawSegList(false);
    drawSegList(true);

    // Top start nodes & Bottom end stations
    let nodesSvg = '';
    for (let i = 0; i < 4; i++) {
      const x = lanesX[i];
      const isTarget = i === targetStartIdx;
      nodesSvg += `<rect x="${x - 24}" y="8" width="48" height="48" rx="12" fill="${isTarget ? '#FEF3C7' : '#FFFFFF'}" stroke="${isTarget ? '#EF4444' : '#94A3B8'}" stroke-width="${isTarget ? 3.5 : 2}"/>`;
      nodesSvg += S.renderIcon(startIcons[i], x, 32, 0.44);
      // Endpoint anchor dot
      nodesSvg += `<circle cx="${x}" cy="${topY}" r="4.5" fill="${isTarget ? '#EF4444' : '#334155'}"/>`;

      // Bottom station
      nodesSvg += `<circle cx="${x}" cy="${botY}" r="4.5" fill="#334155"/>`;
      nodesSvg += `<rect x="${x - 24}" y="${botY + 6}" width="48" height="48" rx="12" fill="#FFFFFF" stroke="#6366F1" stroke-width="2.2"/>`;
      nodesSvg += S.renderIcon(endIcons[i], x, botY + 30, 0.44);
    }

    const stimulusSvg = S.svgWrap(cablesSvg + nodesSvg, totalW, totalH);

    const built = S.buildOptions(
      { sig: answerIcon, svg: S.svgWrap(S.renderIcon(answerIcon, 50, 50, 0.85), 100, 100) },
      endIcons
        .filter((ic) => ic !== answerIcon)
        .map((ic) => ({ sig: ic, svg: S.svgWrap(S.renderIcon(ic, 50, 50, 0.85), 100, 100) }))
    );

    const startName = S.ICON_LABELS[startIcons[targetStartIdx]];
    const prompt = `Kırmızı çerçeveli ${startName} çizgisini gözlerinle takip et! Altta hangi hedefe ulaşıyor?`;
    return {
      domain: 'gorsel_takip',
      level,
      prompt,
      speech: `Kırmızı çerçeveli ${startName} çizgisini dikkatle takip et! Altta hangi hedefe ulaşıyor?`,
      stimulusSvg,
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Çizgilerin kesiştiği yerlerde şaşırmamak için yolu parmağınla veya gözlerinle yavaşça takip et!',
      explanation: `${startName} çizgisi takip edildiğinde alttaki ${S.ICON_LABELS[answerIcon]} hedefine bağlanır.`,
    };
  }

  App.Generators.kup_acilimi = genKupAcilimi;
  App.Generators.terazi_denge = genTeraziDenge;
  App.Generators.sayisal_mantik = genSayisalMantik;
  App.Generators.siniflama = genSiniflama;
  App.Generators.gorsel_takip = genGorselTakip;
})(window);
