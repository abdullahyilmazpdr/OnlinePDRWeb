/* ============================================================
   BİLSEM Zeka Akademisi — MEB Tablet Sınavı Soru Kalıpları (Seviye 1–10)
   Mevcut 24 alanın soru havuzunu koruyarak zenginleştirir ve
   3 aşamalı sınav provası (Örnek İzle -> Alıştırma -> Tarama) örneklerini üretir.
   ============================================================ */
(function (global) {
  'use strict';

  const App = (global.BilsemApp = global.BilsemApp || {});
  App.Generators = App.Generators || {};
  const S = App.SVG;
  const R = S.Rand;

  // =========================================================================
  // ORTAK YARDIMCI ÇİZİMLER (MEB Tarzı [ ? ] Bellek Kartı, Saat, Çentikli Blok vb.)
  // =========================================================================
  function renderRecallQuestionCard(slots = 1) {
    if (slots <= 1) {
      return S.svgWrap(
        `<rect x="10" y="10" width="128" height="100" rx="16" fill="#FFFFFF" stroke="#64748B" stroke-width="3"/>
         <rect x="20" y="20" width="108" height="80" rx="11" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2" stroke-dasharray="6 4"/>
         <text x="74" y="74" text-anchor="middle" font-size="44" font-weight="900" fill="#1E293B">?</text>`,
        148,
        120
      );
    }
    const cellW = 52;
    const h = 68;
    const pad = 12;
    const totalW = slots * cellW + pad * 2;
    let g = `<rect x="${pad}" y="12" width="${slots * cellW}" height="${h}" rx="10" fill="#FFFFFF" stroke="#334155" stroke-width="2.8"/>`;
    for (let i = 0; i < slots; i++) {
      const x = pad + i * cellW;
      if (i > 0) {
        g += `<line x1="${x}" y1="12" x2="${x}" y2="${12 + h}" stroke="#334155" stroke-width="2.4"/>`;
      }
      g += `<text x="${x + cellW / 2}" y="56" text-anchor="middle" font-size="30" font-weight="900" fill="#1E293B">?</text>`;
    }
    return S.svgWrap(g, totalW, h + 24);
  }

  // Analog Saat Çizici (1-12 rakamlı, akrep ve yelkovanlı net vektör saat)
  function renderAnalogClock(hour, minute, size = 100) {
    const hNorm = ((hour % 12) + 12) % 12 || 12;
    const mNorm = ((minute % 60) + 60) % 60;
    const cx = 50, cy = 50, r = 42;
    let g = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#FFFFFF" stroke="#1E293B" stroke-width="3.2"/>`;
    g += `<circle cx="${cx}" cy="${cy}" r="${r - 3.5}" fill="none" stroke="#E2E8F0" stroke-width="1.2"/>`;

    for (let i = 1; i <= 12; i++) {
      const ang = ((i * 30 - 90) * Math.PI) / 180;
      const tx = cx + Math.cos(ang) * 31.5;
      const ty = cy + Math.sin(ang) * 31.5 + 3.4;
      const kx1 = cx + Math.cos(ang) * 37.5;
      const ky1 = cy + Math.sin(ang) * 37.5;
      const kx2 = cx + Math.cos(ang) * 40.5;
      const ky2 = cy + Math.sin(ang) * 40.5;
      g += `<line x1="${kx1.toFixed(1)}" y1="${ky1.toFixed(1)}" x2="${kx2.toFixed(1)}" y2="${ky2.toFixed(1)}" stroke="#475569" stroke-width="${i % 3 === 0 ? 2.2 : 1.3}"/>`;
      g += `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle" font-size="8.6" font-weight="900" fill="#0F172A">${i}</text>`;
    }

    const minDeg = mNorm * 6 - 90;
    const hrDeg = (hNorm % 12) * 30 + mNorm * 0.5 - 90;
    const minRad = (minDeg * Math.PI) / 180;
    const hrRad = (hrDeg * Math.PI) / 180;

    // Akrep (kısa, kalın, koyu lacivert)
    const hx = cx + Math.cos(hrRad) * 18.5;
    const hy = cy + Math.sin(hrRad) * 18.5;
    g += `<line x1="${cx}" y1="${cy}" x2="${hx.toFixed(1)}" y2="${hy.toFixed(1)}" stroke="#0F172A" stroke-width="4.4" stroke-linecap="round"/>`;

    // Yelkovan (uzun, belirgin kırmızı/mavi vurgu)
    const mx = cx + Math.cos(minRad) * 26.5;
    const my = cy + Math.sin(minRad) * 26.5;
    g += `<line x1="${cx}" y1="${cy}" x2="${mx.toFixed(1)}" y2="${my.toFixed(1)}" stroke="#DC2626" stroke-width="2.9" stroke-linecap="round"/>`;
    g += `<circle cx="${cx}" cy="${cy}" r="3.4" fill="#0F172A"/>`;

    return S.svgWrap(g, size, size);
  }

  // =========================================================================
  // 1. KISA SÜRELİ BELLEK — 6 MEB TABLET BELLEK AİLESİ (Seviye 1–10)
  // =========================================================================

  // 1A. Analog Saat Belleği (MEB #12-#13, L8-10 zihinsel zaman kaydırma destekli)
  function genMebClockMemory(level) {
    const durationMs = level <= 3 ? 5400 : level <= 6 ? 4800 : 4300;
    const minutePool = level <= 3 ? [0, 30] : level <= 6 ? [0, 15, 30, 45] : [0, 10, 15, 20, 30, 40, 45, 50];
    const shownHour = R.int(1, 12);
    let shownMin = R.pick(minutePool);
    // Akrep ile yelkovanın üst üste bindiği saatlerden kaçın (çeldirici netliği için)
    if (Math.abs((shownHour % 12) * 5 - shownMin) <= 3) {
      shownMin = (shownMin + 30) % 60;
    }

    const mentalShift = level >= 8 && Math.random() < 0.45 ? R.pick([30, 60]) : 0;
    const totalAnsMins = shownHour * 60 + shownMin + mentalShift;
    const ansHour = ((Math.floor(totalAnsMins / 60) - 1 + 12) % 12) + 1;
    const ansMin = totalAnsMins % 60;

    const sigClock = (h, m) => `${((h - 1 + 12) % 12) + 1}:${String(((m % 60) + 60) % 60).padStart(2, '0')}`;

    // Akrep-yelkovan takası çeldiricisi
    const swappedHour = Math.max(1, Math.min(12, Math.round(ansMin / 5) || 12));
    const swappedMin = ((ansHour % 12) * 5) % 60;

    const candClocks = [
      ...(mentalShift > 0 ? [[shownHour, shownMin]] : []),
      [swappedHour, swappedMin],
      [(ansHour % 12) + 1, ansMin],
      [((ansHour + 10) % 12) + 1, ansMin],
      [ansHour, (ansMin + 30) % 60],
      [ansHour, (60 - ansMin) % 60],
      [((ansHour + 5) % 12) + 1, (ansMin + 15) % 60],
    ];

    const built = S.buildOptions(
      { sig: sigClock(ansHour, ansMin), svg: renderAnalogClock(ansHour, ansMin, 100) },
      candClocks.map(([h, m]) => ({ sig: sigClock(h, m), svg: renderAnalogClock(h, m, 100) }))
    );

    const shownStr = sigClock(shownHour, shownMin);
    const ansStr = sigClock(ansHour, ansMin);
    const recallPrompt =
      mentalShift === 30
        ? 'Az önce gördüğün saatin YARIM SAAT (30 dakika) SONRASI hangisidir?'
        : mentalShift === 60
        ? 'Az önce gördüğün saatin TAM 1 SAAT SONRASI hangisidir?'
        : 'Az önce gördüğün saat aşağıdakilerden hangisiydi?';

    return {
      domain: 'kisa_sureli_bellek',
      level,
      isMemory: true,
      memoryDurationMs: durationMs,
      memoryPrompt: 'Saatin akrep ve yelkovanına dikkatle bak ve aklında tut!',
      prompt: recallPrompt,
      speech: 'Saatin akrep ve yelkovanına dikkatle bak ve saati aklında tut!',
      recallSpeech: recallPrompt,
      memoryStimulusSvg: S.svgWrap(
        `<rect x="10" y="6" width="140" height="140" rx="20" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2.5"/>
         <g transform="translate(18 14) scale(1.24)">${renderAnalogClock(shownHour, shownMin, 100).replace(/<svg[^>]*>|<\/svg>/g, '')}</g>`,
        160,
        152
      ),
      stimulusSvg: renderRecallQuestionCard(1),
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Kısa kol (akrep) saati, uzun kırmızı kol (yelkovan) dakikayı gösterir!',
      explanation:
        mentalShift > 0
          ? `Gösterilen saat ${shownStr} idi; ${mentalShift === 30 ? '30 dakika' : '1 saat'} sonrası ${ansStr} olur.`
          : `Gösterilen saat ${ansStr} idi.`,
    };
  }

  // 1B. Yatay Renk/Şekil Şeridi Belleği (MEB #14-#15: [🔴|🔵|🟡] -> [ ? | ? | ? ])
  function genMebStripMemory(level) {
    const slots = level <= 3 ? 3 : level <= 7 ? 4 : 5;
    const reverseAsk = level >= 9 && slots >= 4 && Math.random() < 0.4;
    const actualSlots = reverseAsk ? 4 : slots;
    const durationMs = level <= 3 ? 5200 : level <= 7 ? 4700 : 4400;

    const useVariedShapes = level >= 5;
    const colors = R.sample(S.MAIN_COLORS, Math.min(actualSlots + 1, S.MAIN_COLORS.length));
    const shapePool = ['circle', 'square', 'triangle', 'star', 'diamond'];

    const items = Array.from({ length: actualSlots }, (_, i) => ({
      color: colors[i % colors.length],
      shape: useVariedShapes ? shapePool[i % shapePool.length] : 'circle',
    }));
    // Karıştır ve palindrom olmamasını sağla
    let shown = R.shuffle(items);
    const sigStrip = (arr) => arr.map((x) => `${x.shape}_${x.color}`).join('|');
    if (sigStrip(shown) === sigStrip([...shown].reverse())) {
      shown[0] = { ...shown[0], color: S.MAIN_COLORS.find((c) => c !== shown[0].color && c !== shown[shown.length - 1].color) || 'purple' };
    }

    const answer = reverseAsk ? [...shown].reverse() : shown;

    const renderStrip = (arr, cellW = 46, h = 54) => {
      const pad = 8;
      const w = arr.length * cellW + pad * 2;
      let g = `<rect x="${pad}" y="8" width="${arr.length * cellW}" height="${h}" rx="9" fill="#FFFFFF" stroke="#1E293B" stroke-width="2.4"/>`;
      arr.forEach((it, idx) => {
        const x = pad + idx * cellW;
        if (idx > 0) {
          g += `<line x1="${x}" y1="8" x2="${x}" y2="${8 + h}" stroke="#1E293B" stroke-width="2"/>`;
        }
        const sc = Math.min(cellW, h) * 0.68;
        g += `<g transform="translate(${(x + cellW / 2 - sc / 2).toFixed(1)} ${(8 + h / 2 - sc / 2).toFixed(1)}) scale(${(sc / 100).toFixed(3)})">${S.renderShape({
          shape: it.shape,
          color: it.color,
          r: 34,
        })}</g>`;
      });
      return S.svgWrap(g, w, h + 16);
    };

    const swapAdj = (arr, i) => {
      const cp = arr.map((x) => ({ ...x }));
      [cp[i], cp[i + 1]] = [cp[i + 1], cp[i]];
      return cp;
    };
    const altColor = S.MAIN_COLORS.find((c) => !shown.some((x) => x.color === c)) || 'orange';
    const mutOne = (arr, idx) => {
      const cp = arr.map((x) => ({ ...x }));
      cp[idx] = { ...cp[idx], color: altColor };
      return cp;
    };

    const candStrips = [
      [...answer].reverse(),
      swapAdj(answer, 0),
      swapAdj(answer, actualSlots - 2),
      ...(actualSlots >= 4 ? [swapAdj(answer, 1)] : []),
      mutOne(answer, 1),
      mutOne(answer, 0),
    ];

    const optCellW = actualSlots === 3 ? 30 : actualSlots === 4 ? 23 : 19;
    const optH = actualSlots >= 5 ? 36 : 40;
    const built = S.buildOptions(
      { sig: sigStrip(answer), svg: renderStrip(answer, optCellW, optH) },
      candStrips.map((a) => ({ sig: sigStrip(a), svg: renderStrip(a, optCellW, optH) }))
    );

    const recallPrompt = reverseAsk
      ? 'Az önce gördüğün şeridin SAĞDAN SOLA (TERS) sıralanışı hangisidir?'
      : 'Az önce gördüğün şerit aşağıdakilerden hangisiydi?';

    return {
      domain: 'kisa_sureli_bellek',
      level,
      isMemory: true,
      memoryDurationMs: durationMs,
      memoryPrompt: 'Şeritteki renk ve şekil sırasını soldan sağa dikkatle aklında tut!',
      prompt: recallPrompt,
      speech: 'Şeritteki sırayı soldan sağa dikkatle aklında tut!',
      recallSpeech: recallPrompt,
      memoryStimulusSvg: renderStrip(shown, 56, 64),
      stimulusSvg: renderRecallQuestionCard(actualSlots),
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'İlk ve son kutudaki renge odaklanarak şıkları hızlıca eleyebilirsin!',
      explanation: reverseAsk
        ? 'Şeritteki şekiller sağdan sola ters çevrilerek doğru şık elde edilir.'
        : 'Doğru şık, gösterilen şeritteki renk ve şekil sırasının birebir aynısıdır.',
    };
  }

  // 1C. Soyut Çizgi Çerçeve + Çentik + Köşe Noktası Belleği (MEB #16-#17 — Sözel İsimlendirmeye Dirençli Görsel Bellek!)
  function genMebAbstractFrameMemory(level) {
    const durationMs = level <= 3 ? 5400 : level <= 7 ? 4800 : 4300;
    const frames = [
      // Açık ikizkenar/asimetrik çerçeveler
      { id: 'A', pts: [[18, 78], [50, 18], [82, 78]], dotAnchors: [[50, 38], [50, 10], [28, 74], [72, 74]], ticks: [[34, 48, -10, -6], [66, 48, 10, -6], [82, 78, 0, 11]] },
      { id: 'B', pts: [[20, 22], [78, 22], [78, 78], [26, 78]], dotAnchors: [[66, 34], [66, 66], [90, 50], [32, 34]], ticks: [[49, 22, 0, -11], [78, 50, 11, 0], [52, 78, 0, 11]] },
      { id: 'C', pts: [[20, 24], [80, 24], [24, 78], [82, 78]], dotAnchors: [[38, 34], [64, 68], [52, 14], [52, 88]], ticks: [[20, 24, 0, 12], [80, 24, 0, 12], [82, 78, 0, -12]] },
      { id: 'D', pts: [[22, 76], [22, 24], [56, 52], [82, 24], [82, 76]], dotAnchors: [[33, 46], [71, 46], [56, 66], [56, 36]], ticks: [[22, 50, -11, 0], [82, 50, 11, 0], [56, 52, 0, 12]] },
    ];

    const f = R.pick(frames);
    const rot = R.pick([0, 90, 180, 270]);
    const tickMask =
      level <= 3
        ? [1, 0, 0]
        : level <= 7
        ? R.pick([[1, 1, 0], [1, 0, 1], [0, 1, 1]])
        : R.pick([[1, 1, 0], [1, 0, 1], [1, 1, 1]]);
    const dotIdx = R.int(0, 3);
    const dotHollow = level >= 7 ? Math.random() < 0.5 : false;
    const secondDotIdx = level >= 8 ? (dotIdx + 2) % 4 : -1;

    const spec = { rot, ticks: tickMask, dotIdx, dotHollow, secondDotIdx };
    const sigSpec = (s) => `${f.id}_r${s.rot}_t${s.ticks.join('')}_d${s.dotIdx}_${s.dotHollow ? 'h' : 's'}_d2${s.secondDotIdx}`;

    const renderFrame = (s, size = 100) => {
      const poly = f.pts.map((p) => p.join(',')).join(' ');
      let inner = `<polyline points="${poly}" fill="none" stroke="#0F172A" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
      s.ticks.forEach((on, idx) => {
        if (!on) return;
        const [x, y, dx, dy] = f.ticks[idx];
        inner += `<line x1="${x}" y1="${y}" x2="${x + dx}" y2="${y + dy}" stroke="#0F172A" stroke-width="3.6" stroke-linecap="round"/>`;
      });
      const [dx1, dy1] = f.dotAnchors[s.dotIdx];
      inner += `<circle cx="${dx1}" cy="${dy1}" r="6.2" fill="${s.dotHollow ? '#FFFFFF' : '#FFFFFF'}" stroke="#0F172A" stroke-width="3.2"/>`;
      if (!s.dotHollow) {
        inner += `<circle cx="${dx1}" cy="${dy1}" r="3" fill="#0F172A"/>`;
      }
      if (s.secondDotIdx >= 0) {
        const [dx2, dy2] = f.dotAnchors[s.secondDotIdx];
        inner += `<circle cx="${dx2}" cy="${dy2}" r="5.2" fill="#0F172A"/>`;
      }
      const wrapped = `<rect x="4" y="4" width="92" height="92" rx="12" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
                       <g transform="rotate(${s.rot} 50 50)">${inner}</g>`;
      return S.svgWrap(wrapped, size, size);
    };

    const flipTicks = [spec.ticks[1], spec.ticks[0], spec.ticks[2]];
    const altTicks = [spec.ticks[0] ? 0 : 1, spec.ticks[1], spec.ticks[2] ? 0 : 1];
    const distractors = [
      { ...spec, dotIdx: (spec.dotIdx + 1) % 4 },
      { ...spec, ticks: sigSpec({ ...spec, ticks: flipTicks }) !== sigSpec(spec) ? flipTicks : altTicks },
      { ...spec, rot: (spec.rot + 90) % 360 },
      { ...spec, dotIdx: (spec.dotIdx + 2) % 4 },
      { ...spec, dotHollow: !spec.dotHollow },
      { ...spec, ticks: altTicks, dotIdx: (spec.dotIdx + 3) % 4 },
    ];

    const built = S.buildOptions(
      { sig: sigSpec(spec), svg: renderFrame(spec, 100) },
      distractors.map((d) => ({ sig: sigSpec(d), svg: renderFrame(d, 100) }))
    );

    return {
      domain: 'kisa_sureli_bellek',
      level,
      isMemory: true,
      memoryDurationMs: durationMs,
      memoryPrompt: 'Şeklin çizgilerine, küçük çentiklerine ve halkanın tam yerine dikkatle bak!',
      prompt: 'Az önce gördüğün çizim aşağıdakilerden hangisiydi?',
      speech: 'Şeklin açık tarafına, küçük çentiklerine ve halkanın yerine dikkatle bak!',
      recallSpeech: 'Az önce gördüğün çizim hangisiydi?',
      memoryStimulusSvg: S.svgWrap(
        `<g transform="scale(1.32)">${renderFrame(spec, 100).replace(/<svg[^>]*>|<\/svg>/g, '')}</g>`,
        132,
        132
      ),
      stimulusSvg: renderRecallQuestionCard(1),
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Şeklin açık ağzının ne tarafa baktığını ve küçük dairenin hangi köşede durduğunu hatırla!',
      explanation: 'Çizgilerin yönü, kenar çentikleri ve dairenin konumu birebir eşleşen tek seçenek doğru cevaptır.',
    };
  }

  // 1D. Renkli Hücreli 2×2 / 2×3 İkon Tablosu Belleği (MEB #18-#19)
  function genMebColoredTableMemory(level) {
    const rows = 2;
    const cols = level <= 3 ? 2 : 3;
    const durationMs = level <= 3 ? 5400 : level <= 7 ? 5000 : 4500;

    const bgPalette = ['#FDE68A', '#BFDBFE', '#BBF7D0', '#FBCFE8', '#DDD6FE', '#FED7AA'];
    const iconPool = ['rabbit', 'cat', 'mouse', 'bird', 'fish', 'bee', 'apple', 'cherry', 'strawberry', 'rocket', 'robot', 'backpack'];
    const total = rows * cols;
    const chosenIcons = R.sample(iconPool, total);
    const chosenBgs = R.sample(bgPalette, total);

    const makeGrid = (icons, bgs) => {
      const g = [];
      let k = 0;
      for (let r = 0; r < rows; r++) {
        const row = [];
        for (let c = 0; c < cols; c++) {
          row.push({ icon: icons[k], bg: bgs[k] });
          k++;
        }
        g.push(row);
      }
      return g;
    };

    const baseGrid = makeGrid(chosenIcons, chosenBgs);
    const sigGrid = (g) => g.map((r) => r.map((x) => `${x.icon}@${x.bg}`).join(',')).join('|');

    const renderIconTable = (g, cell = 38) => {
      const pad = 6;
      const w = cols * cell + pad * 2;
      const h = rows * cell + pad * 2;
      let s = `<rect x="${pad}" y="${pad}" width="${cols * cell}" height="${rows * cell}" rx="7" fill="#FFFFFF" stroke="#1E293B" stroke-width="2.2"/>`;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = pad + c * cell;
          const y = pad + r * cell;
          s += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${g[r][c].bg}" stroke="#1E293B" stroke-width="1.8"/>`;
          s += S.renderIcon(g[r][c].icon, x + cell / 2, y + cell / 2, (cell * 0.72) / 100);
        }
      }
      return S.svgWrap(s, w, h);
    };

    const swapIcons = (i1, i2) => {
      const ic = [...chosenIcons];
      [ic[i1], ic[i2]] = [ic[i2], ic[i1]];
      return makeGrid(ic, chosenBgs);
    };
    const swapBgs = (i1, i2) => {
      const bg = [...chosenBgs];
      [bg[i1], bg[i2]] = [bg[i2], bg[i1]];
      return makeGrid(chosenIcons, bg);
    };

    const cands = [
      swapIcons(0, 1),
      swapIcons(total - 2, total - 1),
      swapIcons(0, cols),
      swapBgs(0, 1),
      swapIcons(1, total - 1),
    ];

    const optCell = cols === 2 ? 36 : 28;
    const built = S.buildOptions(
      { sig: sigGrid(baseGrid), svg: renderIconTable(baseGrid, optCell) },
      cands.map((g) => ({ sig: sigGrid(g), svg: renderIconTable(g, optCell) }))
    );

    return {
      domain: 'kisa_sureli_bellek',
      level,
      isMemory: true,
      memoryDurationMs: durationMs,
      memoryPrompt: 'Tablodaki resimlerin yerlerine ve kutu renklerine dikkatle bak!',
      prompt: 'Az önce gördüğün renkli tablo aşağıdakilerden hangisiydi?',
      speech: 'Tablodaki resimlerin yerlerine ve kutu renklerine dikkatle bak!',
      recallSpeech: 'Az önce gördüğün renkli tablo hangisiydi?',
      memoryStimulusSvg: renderIconTable(baseGrid, 54),
      stimulusSvg: renderRecallQuestionCard(1),
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Üst satırdaki resimlerin sırasını ve altındaki kutu renklerini kontrol et!',
      explanation: 'Doğru şıkta hem tüm resimlerin konumu hem de arka plan renkleri birebir korunmuştur.',
    };
  }

  // 1E. 5 Çizgili Porte / Yatay Çizgi Üzerinde Sembol ve Sap/Kiriş Belleği (MEB #20-#21)
  function genMebStaffMemory(level) {
    const noteCount = level <= 3 ? 2 : level <= 7 ? 3 : 4;
    const durationMs = level <= 3 ? 5300 : level <= 7 ? 4800 : 4400;
    // ySlots 0..6: 5 çizgi (0, 2, 4, 6, 8 -> y = 24 + slot*7)
    // Çizgiler: slot 0 (y=24), 2 (y=38), 4 (y=52), 6 (y=66), 8 (y=80)
    const allowedSlots = [1, 2, 3, 4, 5, 6, 7];
    const notes = Array.from({ length: noteCount }, (_, i) => ({
      slot: allowedSlots[(i * 2 + R.int(0, 2)) % allowedSlots.length],
      stemUp: i % 2 === 0 ? true : Math.random() < 0.5,
      hollow: level >= 8 && i === noteCount - 1 ? true : false,
    }));
    // İlk iki notanın sap yönünü aynı yaparsak kirişle (beam) birleştirebiliriz (MEB #20-#21 gibi!)
    const beamedFirstTwo = noteCount >= 3 && Math.random() < 0.75;
    if (beamedFirstTwo) {
      notes[0].stemUp = true;
      notes[1].stemUp = true;
    }

    const sigStaff = (arr, beam) => `${beam ? 'B' : 'N'}_` + arr.map((n) => `${n.slot}${n.stemUp ? 'U' : 'D'}${n.hollow ? 'H' : 'S'}`).join('-');

    const renderStaff = (arr, beam, w = 112, h = 100) => {
      let g = `<rect x="4" y="6" width="${w - 8}" height="${h - 12}" rx="10" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.8"/>`;
      for (let lineIdx = 0; lineIdx < 5; lineIdx++) {
        const ly = 24 + lineIdx * 13;
        g += `<line x1="12" y1="${ly}" x2="${w - 12}" y2="${ly}" stroke="#334155" stroke-width="1.8"/>`;
      }
      const stepX = (w - 36) / Math.max(1, arr.length - 1);
      const stemTips = [];

      arr.forEach((n, idx) => {
        const nx = arr.length === 1 ? w / 2 : 18 + idx * stepX;
        const ny = 24 + n.slot * 6.5;
        const sx = n.stemUp ? nx + 5.2 : nx - 5.2;
        const tipY = n.stemUp ? Math.max(12, ny - 22) : Math.min(h - 12, ny + 22);
        stemTips.push({ sx, ny, tipY });
        g += `<ellipse cx="${nx.toFixed(1)}" cy="${ny.toFixed(1)}" rx="6" ry="4.4" transform="rotate(-15 ${nx.toFixed(1)} ${ny.toFixed(1)})" fill="${
          n.hollow ? '#FFFFFF' : '#0F172A'
        }" stroke="#0F172A" stroke-width="2.2"/>`;
      });

      if (beam && arr.length >= 2 && arr[0].stemUp && arr[1].stemUp) {
        const commonY = Math.min(stemTips[0].tipY, stemTips[1].tipY);
        stemTips[0].tipY = commonY;
        stemTips[1].tipY = commonY;
        g += `<line x1="${stemTips[0].sx.toFixed(1)}" y1="${commonY.toFixed(1)}" x2="${stemTips[1].sx.toFixed(1)}" y2="${commonY.toFixed(1)}" stroke="#0F172A" stroke-width="4" stroke-linecap="round"/>`;
      }

      stemTips.forEach((st) => {
        g += `<line x1="${st.sx.toFixed(1)}" y1="${st.ny.toFixed(1)}" x2="${st.sx.toFixed(1)}" y2="${st.tipY.toFixed(1)}" stroke="#0F172A" stroke-width="2.3" stroke-linecap="round"/>`;
      });

      return S.svgWrap(g, w, h);
    };

    const cloneNotes = () => notes.map((n) => ({ ...n }));
    const d1 = cloneNotes();
    d1[0].slot = d1[0].slot <= 5 ? d1[0].slot + 2 : d1[0].slot - 2;
    const d2 = cloneNotes();
    d2[noteCount - 1].slot = d2[noteCount - 1].slot >= 3 ? d2[noteCount - 1].slot - 2 : d2[noteCount - 1].slot + 2;
    const d3 = cloneNotes();
    d3[noteCount - 1].stemUp = !d3[noteCount - 1].stemUp;
    const d4 = cloneNotes().reverse();

    const candList = [
      { arr: d1, beam: beamedFirstTwo },
      { arr: d2, beam: beamedFirstTwo },
      { arr: d3, beam: beamedFirstTwo },
      { arr: notes, beam: !beamedFirstTwo },
      { arr: d4, beam: beamedFirstTwo },
    ];

    const built = S.buildOptions(
      { sig: sigStaff(notes, beamedFirstTwo), svg: renderStaff(notes, beamedFirstTwo, 108, 96) },
      candList.map((c) => ({ sig: sigStaff(c.arr, c.beam), svg: renderStaff(c.arr, c.beam, 108, 96) }))
    );

    return {
      domain: 'kisa_sureli_bellek',
      level,
      isMemory: true,
      memoryDurationMs: durationMs,
      memoryPrompt: 'Çizgilerin üzerindeki işaretlerin yüksekliklerine ve çubuk yönlerine dikkatle bak!',
      prompt: 'Az önce gördüğün çizgili şekil aşağıdakilerden hangisiydi?',
      speech: 'Çizgilerin üzerindeki sembollerin hangi aralıklarda durduğuna ve çubuklarına dikkatle bak!',
      recallSpeech: 'Az önce gördüğün çizgili şekil hangisiydi?',
      memoryStimulusSvg: S.svgWrap(
        `<g transform="scale(1.3)">${renderStaff(notes, beamedFirstTwo, 118, 96).replace(/<svg[^>]*>|<\/svg>/g, '')}</g>`,
        154,
        125
      ),
      stimulusSvg: renderRecallQuestionCard(1),
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'İlk ve son sembolün alttan kaçıncı çizgide olduğuna ve sapının yukarı mı aşağı mı baktığına odaklan!',
      explanation: 'Tüm sembollerin çizgi yükseklikleri, sap yönleri ve üst bağlantısı doğru şıkta birebir korunmuştur.',
    };
  }

  // 1F. Detaylı Oyun Evi Mikro-Fark Belleği (MEB #10-#11)
  function genMebPlayhouseMemory(level) {
    const durationMs = level <= 3 ? 5600 : level <= 7 ? 5000 : 4500;
    const cols = R.sample(['red', 'blue', 'yellow', 'green', 'purple', 'orange'], 4);
    const house = {
      roofColor: cols[0],
      wallColor: cols[1],
      slideColor: cols[2],
      slideRight: Math.random() < 0.5,
      winShape: R.pick(['circle', 'square']),
      flagRight: Math.random() < 0.5,
    };

    const sigHouse = (h) => `${h.roofColor}_${h.wallColor}_${h.slideColor}_sr${h.slideRight ? 1 : 0}_w${h.winShape}_fr${h.flagRight ? 1 : 0}`;

    const renderPlayhouse = (h, size = 104) => {
      const roof = S.getColor(h.roofColor).fill;
      const wall = S.getColor(h.wallColor).light;
      const slide = S.getColor(h.slideColor).fill;
      const st = '#1E293B';
      let g = `<rect x="4" y="4" width="96" height="92" rx="12" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.8"/>`;
      // Zemin çizgisi
      g += `<line x1="10" y1="84" x2="94" y2="84" stroke="#94A3B8" stroke-width="2.5" stroke-linecap="round"/>`;
      // Kaydırak (sağda veya solda!)
      if (h.slideRight) {
        g += `<path d="M66 56 L90 83 L80 83 L62 63 Z" fill="${slide}" stroke="${st}" stroke-width="2.2" stroke-linejoin="round"/>`;
      } else {
        g += `<path d="M38 56 L14 83 L24 83 L42 63 Z" fill="${slide}" stroke="${st}" stroke-width="2.2" stroke-linejoin="round"/>`;
      }
      // Gövde & Çatı
      g += `<rect x="32" y="44" width="40" height="40" rx="3" fill="${wall}" stroke="${st}" stroke-width="2.4"/>`;
      g += `<polygon points="27,45 52,22 77,45" fill="${roof}" stroke="${st}" stroke-width="2.4" stroke-linejoin="round"/>`;
      // Bayrak
      g += `<line x1="52" y1="10" x2="52" y2="22" stroke="${st}" stroke-width="2.2" stroke-linecap="round"/>`;
      const fx = h.flagRight ? 64 : 40;
      g += `<polygon points="52,10 ${fx},14 52,18" fill="${slide}" stroke="${st}" stroke-width="1.6" stroke-linejoin="round"/>`;
      // Pencere ve kapı
      if (h.winShape === 'circle') {
        g += `<circle cx="44" cy="56" r="6" fill="#FFFFFF" stroke="${st}" stroke-width="2"/>`;
      } else {
        g += `<rect x="38" y="50" width="12" height="12" rx="2" fill="#FFFFFF" stroke="${st}" stroke-width="2"/>`;
      }
      g += `<rect x="55" y="62" width="11" height="22" rx="2" fill="${roof}" stroke="${st}" stroke-width="2"/>`;
      return S.svgWrap(g, size, 100);
    };

    const altCol = cols[3];
    const distractors = [
      { ...house, slideRight: !house.slideRight },
      { ...house, winShape: house.winShape === 'circle' ? 'square' : 'circle' },
      { ...house, flagRight: !house.flagRight },
      { ...house, slideColor: altCol },
      { ...house, roofColor: altCol },
    ];

    const built = S.buildOptions(
      { sig: sigHouse(house), svg: renderPlayhouse(house, 104) },
      distractors.map((d) => ({ sig: sigHouse(d), svg: renderPlayhouse(d, 104) }))
    );

    return {
      domain: 'kisa_sureli_bellek',
      level,
      isMemory: true,
      memoryDurationMs: durationMs,
      memoryPrompt: 'Oyun evinin çatı rengine, kaydırağın yönüne, bayrağa ve pencere şekline dikkatle bak!',
      prompt: 'Az önce gördüğün oyun evi aşağıdakilerden hangisiydi?',
      speech: 'Oyun evinin renklerine, kaydırağın yönüne, bayrağa ve penceresine dikkatle bak!',
      recallSpeech: 'Az önce gördüğün oyun evi hangisiydi?',
      memoryStimulusSvg: S.svgWrap(
        `<g transform="scale(1.36)">${renderPlayhouse(house, 104).replace(/<svg[^>]*>|<\/svg>/g, '')}</g>`,
        142,
        136
      ),
      stimulusSvg: renderRecallQuestionCard(1),
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'Kaydırağın evin sağında mı solunda mı olduğunu, pencerenin şeklini ve bayrağın yönünü hatırla!',
      explanation: 'Çatı rengi, kaydırak yönü/rengi, bayrak yönü ve pencere şekli birebir aynı olan tek seçenek doğrudur.',
    };
  }

  // =========================================================================
  // 2. MATRİS — 4 MEB MATRİS AİLESİ (Seviye 1–10)
  // =========================================================================

  function render3x3MatrixFrame(cellRenderFn, missingR = 2, missingC = 2, N = 3) {
    const cellSize = N === 2 ? 84 : 72;
    const pad = 10;
    const totalW = N * cellSize + pad * 2;
    let mSvg = `<rect x="2" y="2" width="${totalW - 4}" height="${totalW - 4}" rx="14" fill="#FFFFFF" stroke="#64748B" stroke-width="2.5"/>`;
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const x = pad + c * cellSize;
        const y = pad + r * cellSize;
        if (r === missingR && c === missingC) {
          mSvg += `<rect x="${x + 3}" y="${y + 3}" width="${cellSize - 6}" height="${cellSize - 6}" rx="9" fill="#EEF2FF" stroke="#4F46E5" stroke-width="2.8" stroke-dasharray="6 4"/>`;
          mSvg += `<text x="${x + cellSize / 2}" y="${y + cellSize / 2 + 12}" text-anchor="middle" font-size="32" font-weight="900" fill="#4338CA">?</text>`;
        } else {
          mSvg += `<rect x="${x + 3}" y="${y + 3}" width="${cellSize - 6}" height="${cellSize - 6}" rx="9" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.8"/>`;
          const sc = (cellSize - 10) / 100;
          mSvg += `<g transform="translate(${(x + 5).toFixed(1)} ${(y + 5).toFixed(1)}) scale(${sc.toFixed(3)})">${cellRenderFn(r, c)}</g>`;
        }
      }
    }
    return S.svgWrap(mSvg, totalW, totalW);
  }

  // 2A. Çokgen + İç Delik Sayısı Matrisi (MEB #08, #22)
  function genMebPolygonHolesMatrix(level) {
    const N = level <= 2 ? 2 : 3;
    const polyPool = ['circle', 'square', 'triangle', 'pentagon', 'hexagon', 'diamond'];
    const shapes = R.sample(polyPool, 4);
    const colors = R.sample(S.MAIN_COLORS, 4);

    const holeCoords = {
      0: [],
      1: [[50, 52]],
      2: [[40, 52], [60, 52]],
      3: [[50, 42], [40, 59], [60, 59]],
      4: [[41, 43], [59, 43], [41, 60], [59, 60]],
    };

    const drawPolyHolesInner = (tok) => {
      let g = S.renderShape({ shape: tok.shape, color: tok.color, cx: 50, cy: 50, r: 36 });
      (holeCoords[tok.holes] || []).forEach(([hx, hy]) => {
        g += `<circle cx="${hx}" cy="${hy}" r="5.3" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.1"/>`;
      });
      return g;
    };
    const sigTok = (t) => `${t.shape}_${t.color}_h${t.holes}`;

    let grid = [];
    let missR = N - 1, missC = N - 1;
    let hint = '';
    let explanation = '';

    if (N === 2) {
      grid = [
        [{ shape: shapes[0], color: colors[0], holes: 1 }, { shape: shapes[0], color: colors[0], holes: 2 }],
        [{ shape: shapes[1], color: colors[1], holes: 1 }, { shape: shapes[1], color: colors[1], holes: 2 }],
      ];
      hint = 'Her satırda şeklin içindeki beyaz delik sayısı soldan sağa kaç artıyor?';
      explanation = 'Soldan sağa doğru şeklin içindeki beyaz delik sayısı 1 iken 2 oluyor.';
    } else if (level <= 6) {
      // Latin şekil/renk + sütun boyunca delik sayısı (0->1->2 veya 1->2->3)
      const baseHole = R.pick([0, 1]);
      grid = [0, 1, 2].map((r) =>
        [0, 1, 2].map((c) => ({
          shape: shapes[(r + c) % 3],
          color: colors[r],
          holes: baseHole + c,
        }))
      );
      hint = 'Her satırda 3 farklı şekil yer alıyor ve içteki beyaz delik sayısı soldan sağa 1’er artıyor!';
      explanation = `3. sütunda şeklin içinde ${baseHole + 2} adet beyaz delik bulunmalı ve satırdaki eksik şekil gelmelidir.`;
    } else {
      // Seviye 7-10: 1. sütundaki delik + 2. sütundaki delik = 3. sütundaki delik!
      const rowHoles = [
        [1, 1, 2],
        [1, 2, 3],
        [2, 2, 4],
      ];
      const permRows = R.shuffle(rowHoles);
      if (level >= 9 && Math.random() < 0.45) {
        missR = 1;
        missC = 2;
      }
      grid = [0, 1, 2].map((r) =>
        [0, 1, 2].map((c) => ({
          shape: shapes[(r + c) % 3],
          color: colors[(r + 2 * c) % 3],
          holes: permRows[r][c],
        }))
      );
      hint = 'Her satırda ilk iki kutudaki iç delik sayılarını topla; ayrıca satırdaki eksik şekil ve renge bak!';
      explanation = 'Her satırda 1. ve 2. kutudaki delik sayılarının toplamı 3. kutudaki delik sayısını verir; şekil ve renkler ise her satırda birer kez yer alır.';
    }

    const ans = grid[missR][missC];
    const altHoles = [0, 1, 2, 3, 4].filter((h) => h !== ans.holes);
    const altShapes = shapes.filter((s) => s !== ans.shape);
    const altColors = colors.filter((c) => c !== ans.color);

    const distractors = [
      { ...ans, holes: altHoles[0] },
      { ...ans, holes: altHoles[1] },
      { ...ans, shape: altShapes[0] },
      { ...ans, color: altColors[0] },
      { ...ans, shape: altShapes[0], holes: altHoles[0] },
    ];

    const built = S.buildOptions(
      { sig: sigTok(ans), svg: S.svgWrap(drawPolyHolesInner(ans), 100, 100) },
      distractors.map((d) => ({ sig: sigTok(d), svg: S.svgWrap(drawPolyHolesInner(d), 100, 100) }))
    );

    return {
      domain: 'matris',
      level,
      prompt: 'Tablodaki şekil ve delik kuralını bul! Soru işareti (?) yerine hangisi gelmelidir?',
      speech: 'Tablodaki kuralı bul! Soru işareti yerine hangi şekil gelmelidir?',
      stimulusSvg: render3x3MatrixFrame((r, c) => drawPolyHolesInner(grid[r][c]), missR, missC, N),
      options: built.options,
      correctIndex: built.correctIndex,
      hint,
      explanation,
    };
  }

  // 2B. Çentikli / Yarıklı Geometrik Blok Döndürme Matrisi (MEB #23-#24)
  function genMebNotchedBlockMatrix(level) {
    const N = level <= 2 ? 2 : 3;
    const blockTypes = ['uNotch', 'vChevron', 'slotHouse', 'tSlot'];
    const colors = R.sample(['blue', 'orange', 'green', 'purple', 'red'], 3);

    const drawNotchedInner = (tok) => {
      const col = S.getColor(tok.color);
      let path = '';
      if (tok.kind === 'uNotch') {
        // Üstten derin U yarıklı kare blok
        path = `<polygon points="18,18 38,18 38,48 62,48 62,18 82,18 82,82 18,82" fill="${col.fill}" stroke="#0F172A" stroke-width="3" stroke-linejoin="round"/>`;
      } else if (tok.kind === 'vChevron') {
        // Üstten V girintili, alttan V çıkıntılı ok-blok
        path = `<polygon points="20,18 50,42 80,18 80,64 50,86 20,64" fill="${col.fill}" stroke="#0F172A" stroke-width="3" stroke-linejoin="round"/>`;
      } else if (tok.kind === 'slotHouse') {
        // Sağ kenardan yarıklı beşgen/ev blok
        path = `<polygon points="18,38 50,14 82,38 82,45 52,45 52,59 82,59 82,82 18,82" fill="${col.fill}" stroke="#0F172A" stroke-width="3" stroke-linejoin="round"/>`;
      } else {
        // Üstten T kanallı blok
        path = `<polygon points="18,18 42,18 42,38 30,38 30,54 70,54 70,38 58,38 58,18 82,18 82,82 18,82" fill="${col.fill}" stroke="#0F172A" stroke-width="3" stroke-linejoin="round"/>`;
      }
      if (tok.dot) {
        path += `<circle cx="50" cy="69" r="5.5" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.2"/>`;
      }
      return `<g transform="rotate(${tok.rot} 50 50)">${path}</g>`;
    };

    const sigTok = (t) => `${t.kind}_${t.color}_r${((t.rot % 360) + 360) % 360}_d${t.dot ? 1 : 0}`;
    const chosenKinds = R.sample(blockTypes, 3);
    const stepDeg = level >= 8 ? R.pick([45, 90]) : 90;
    const baseRots = R.sample([0, 90, 180, 270], 3);
    const withDot = level >= 7;

    const grid = Array.from({ length: N }, (_, r) =>
      Array.from({ length: N }, (_, c) => ({
        kind: chosenKinds[r],
        color: level <= 4 ? colors[r] : colors[(r + c) % 3],
        rot: (baseRots[r] + c * stepDeg) % 360,
        dot: withDot ? (r + c) % 2 === 0 : false,
      }))
    );

    const missR = N - 1, missC = N - 1;
    const ans = grid[missR][missC];
    const distractors = [
      { ...ans, rot: (ans.rot + 90) % 360 },
      { ...ans, rot: (ans.rot + 180) % 360 },
      { ...ans, rot: (ans.rot + 270) % 360 },
      ...(stepDeg === 45 ? [{ ...ans, rot: (ans.rot + 45) % 360 }] : []),
      { ...ans, kind: chosenKinds[0] !== ans.kind ? chosenKinds[0] : chosenKinds[1] },
      { ...ans, color: colors.find((c) => c !== ans.color) || 'red' },
    ];

    const built = S.buildOptions(
      { sig: sigTok(ans), svg: S.svgWrap(drawNotchedInner(ans), 100, 100) },
      distractors.map((d) => ({ sig: sigTok(d), svg: S.svgWrap(drawNotchedInner(d), 100, 100) }))
    );

    return {
      domain: 'matris',
      level,
      prompt: 'Girintili blokların dönme kuralını bul! Soru işareti (?) yerine hangisi gelmelidir?',
      speech: 'Girintili şekillerin her adımda ne yöne döndüğünü bul! Soru işareti yerine hangisi gelmelidir?',
      stimulusSvg: render3x3MatrixFrame((r, c) => drawNotchedInner(grid[r][c]), missR, missC, N),
      options: built.options,
      correctIndex: built.correctIndex,
      hint: `Son satırdaki şeklin girintisinin (yarık kısmının) soldan sağa her kutuda saat yönünde ${stepDeg}° döndüğüne dikkat et!`,
      explanation: `Her satırda çentikli blok saat yönünde ${stepDeg} derece dönerek ilerliyor.`,
    };
  }

  // 2C. 3×3 Alt-Izgara (Mini-Tablo) Birikim ve Gezen Nokta Matrisi (MEB #26)
  function genMebSubGridMatrix(level) {
    // Her matris hücresi kendi içinde 3x3 mini ızgaradır (0..8 indeksli hücreler)
    const blockCol = R.pick(['yellow', 'cyan', 'green', 'orange']);
    const dotCol = blockCol === 'yellow' || blockCol === 'green' ? 'red' : 'yellow';

    const drawMiniCellInner = (state) => {
      const cell = 26;
      const ox = 11, oy = 11;
      let g = `<rect x="${ox}" y="${oy}" width="${cell * 3}" height="${cell * 3}" fill="#FFFFFF" stroke="#334155" stroke-width="2"/>`;
      for (let i = 0; i < 9; i++) {
        const r = Math.floor(i / 3), c = i % 3;
        const x = ox + c * cell, y = oy + r * cell;
        const filled = state.blocks.includes(i);
        g += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${
          filled ? S.getColor(blockCol).fill : '#FFFFFF'
        }" stroke="#475569" stroke-width="1.6"/>`;
        if (state.dot === i) {
          g += `<circle cx="${x + cell / 2}" cy="${y + cell / 2}" r="6.2" fill="${S.getColor(dotCol).fill}" stroke="#0F172A" stroke-width="1.8"/>`;
        }
      }
      return g;
    };

    const normBlocks = (arr) => [...new Set(arr)].sort((a, b) => a - b);
    const sigState = (st) => `B:${normBlocks(st.blocks).join(',')}|D:${st.dot}`;

    let grid = [];
    let hint = '';
    let explanation = '';

    if (level <= 4) {
      // Kural: 1. Sütun + 2. Sütun = 3. Sütun (Mini karelerin birleşimi)
      const allIdx = R.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]);
      grid = [0, 1, 2].map((r) => {
        const rotIdx = allIdx.map((v) => (v + r * 3) % 9);
        const b1 = [rotIdx[0], ...(r >= 1 ? [rotIdx[1]] : [])];
        const b2 = [rotIdx[2], ...(r === 2 ? [rotIdx[3]] : [])];
        return [
          { blocks: normBlocks(b1), dot: -1 },
          { blocks: normBlocks(b2), dot: -1 },
          { blocks: normBlocks([...b1, ...b2]), dot: -1 },
        ];
      });
      hint = 'Her satırda 1. kutudaki boyalı küçük kareler ile 2. kutudaki boyalı küçük kareler 3. kutuda birleşiyor!';
      explanation = 'Üçüncü sütundaki mini tablo, aynı satırdaki ilk iki mini tablonun boyalı karelerinin birleşimidir.';
    } else {
      // MEB #26 Kuralı: Boyalı kareler her sütunda 1 yeni kare eklenerek büyür + renkli nokta sıradaki kareye ilerler!
      const pathOrder = [0, 1, 2, 5, 8, 7, 6, 3, 4];
      const startOffset = R.int(0, 2);
      grid = [0, 1, 2].map((r) => {
        const rowStart = startOffset + r * 2;
        return [0, 1, 2].map((c) => {
          const count = c + 1 + (level >= 8 ? r : 0);
          const blocks = [];
          for (let k = 0; k < Math.min(6, count); k++) {
            blocks.push(pathOrder[(rowStart + k) % 9]);
          }
          const dot = pathOrder[(rowStart + 5 + c) % 9];
          return { blocks: normBlocks(blocks), dot };
        });
      });
      hint = 'Hem boyalı küçük karelerin soldan sağa nasıl eklendiğine hem de küçük yuvarlak noktanın hangi yöne ilerlediğine bak!';
      explanation = 'Her satırda soldan sağa geçtikçe sıradaki küçük kare boyanıyor ve yuvarlak işaretçi bir adım ileri taşınıyor.';
    }

    const ans = grid[2][2];
    const freeIdx = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => !ans.blocks.includes(i));
    const distractors = [
      ans.dot >= 0 ? { blocks: ans.blocks, dot: (ans.dot + 1) % 9 } : { blocks: normBlocks([...ans.blocks.slice(1), freeIdx[0] ?? 0]), dot: -1 },
      ans.dot >= 0 ? { blocks: ans.blocks, dot: (ans.dot + 2) % 9 } : { blocks: normBlocks(ans.blocks.slice(0, Math.max(1, ans.blocks.length - 1))), dot: -1 },
      { blocks: normBlocks([...ans.blocks.slice(0, -1), freeIdx[0] ?? ((ans.blocks[0] + 4) % 9)]), dot: ans.dot },
      { blocks: normBlocks(ans.blocks.map((i) => 8 - i)), dot: ans.dot >= 0 ? 8 - ans.dot : -1 },
      grid[2][1],
    ];

    const built = S.buildOptions(
      { sig: sigState(ans), svg: S.svgWrap(drawMiniCellInner(ans), 100, 100) },
      distractors.map((d) => ({ sig: sigState(d), svg: S.svgWrap(drawMiniCellInner(d), 100, 100) }))
    );

    return {
      domain: 'matris',
      level,
      prompt: 'Küçük kareli tablolardaki ilerleme kuralını çöz! Soru işareti (?) yerine hangisi gelmelidir?',
      speech: 'Küçük kareli tablolardaki kuralı bul! Soru işareti yerine hangisi gelmelidir?',
      stimulusSvg: render3x3MatrixFrame((r, c) => drawMiniCellInner(grid[r][c]), 2, 2, 3),
      options: built.options,
      correctIndex: built.correctIndex,
      hint,
      explanation,
    };
  }

  // 2D. İç-Dış Şekil ve Renk Çapraz Sentez Matrisi (MEB #27)
  function genMebCrossSynthesisMatrix(level) {
    const shapePool = R.sample(['circle', 'square', 'triangle', 'diamond', 'hexagon', 'pentagon'], 6);
    const colorPool = R.sample(['red', 'blue', 'yellow', 'green', 'purple', 'orange'], 6);
    const crossSwap = level >= 5; // L1-4: Dış=1.kutu, İç=2.kutu | L5-10 (MEB #27): Dış=(2.şekil + 1.renk), İç=(1.şekil + 2.renk)!

    const rows = [0, 1, 2].map((r) => {
      const s1 = shapePool[r];
      const s2 = shapePool[(r + 2) % 5 + (r === 2 ? 0 : 1)] === s1 ? shapePool[(r + 3) % 6] : shapePool[(r + 3) % 6];
      const c1 = colorPool[r];
      const c2 = colorPool[r + 3];
      const col3 = crossSwap
        ? { outerShape: s2, outerColor: c1, innerShape: s1, innerColor: c2 }
        : { outerShape: s1, outerColor: c1, innerShape: s2, innerColor: c2 };
      return {
        c1: { outerShape: s1, outerColor: c1, innerShape: null, innerColor: null },
        c2: { outerShape: s2, outerColor: c2, innerShape: null, innerColor: null },
        c3: col3,
      };
    });

    const drawNested = (tok) => {
      let g = S.renderShape({ shape: tok.outerShape, color: tok.outerColor, cx: 50, cy: 50, r: 37 });
      if (tok.innerShape) {
        g += S.renderShape({ shape: tok.innerShape, color: tok.innerColor, cx: 50, cy: 50, r: 17 });
      }
      return g;
    };
    const sigNested = (t) => `${t.outerShape}_${t.outerColor}__${t.innerShape || 'none'}_${t.innerColor || 'none'}`;

    const grid = rows.map((rw) => [rw.c1, rw.c2, rw.c3]);
    const r2 = rows[2];
    const s1 = r2.c1.outerShape, c1 = r2.c1.outerColor;
    const s2 = r2.c2.outerShape, c2 = r2.c2.outerColor;
    const ans = r2.c3;

    // 4 çapraz olasılığın tamamı harika bilişsel çeldiricilerdir!
    const candList = [
      { outerShape: s1, outerColor: c1, innerShape: s2, innerColor: c2 },
      { outerShape: s2, outerColor: c2, innerShape: s1, innerColor: c1 },
      { outerShape: s1, outerColor: c2, innerShape: s2, innerColor: c1 },
      { outerShape: s2, outerColor: c1, innerShape: s1, innerColor: c2 },
      { outerShape: s2, outerColor: c1, innerShape: s2, innerColor: c2 },
    ];

    const built = S.buildOptions(
      { sig: sigNested(ans), svg: S.svgWrap(drawNested(ans), 100, 100) },
      candList.map((d) => ({ sig: sigNested(d), svg: S.svgWrap(drawNested(d), 100, 100) }))
    );

    return {
      domain: 'matris',
      level,
      prompt: 'İlk iki kutudaki şekil ve renklerin 3. kutuda nasıl birleştiğini bul! Soru işareti (?) yerine hangisi gelir?',
      speech: 'İlk iki kutudaki şekillerin üçüncü kutuda nasıl iç içe birleştiğini çöz!',
      stimulusSvg: render3x3MatrixFrame((r, c) => drawNested(grid[r][c]), 2, 2, 3),
      options: built.options,
      correctIndex: built.correctIndex,
      hint: crossSwap
        ? '1. ve 2. satıra dikkatle bak: Hangi kutunun ŞEKLİ dışarıya geçiyor, hangi kutunun RENGİNİ alıyor?'
        : '1. kutudaki şekil dışta kalıyor, 2. kutudaki şekil onun tam içine yerleşiyor!',
      explanation: crossSwap
        ? '2. kutudaki şekil büyüyüp 1. kutunun rengini alarak dışa geçer; 1. kutudaki şekil ise 2. kutunun rengini alarak içe yerleşir!'
        : 'Her satırda 1. kutudaki şekil dışta, 2. kutudaki şekil kendi rengiyle içte yer alır.',
    };
  }

  // =========================================================================
  // 3. ŞİFRELEME — KARIŞIK KELİME / İKON GRUBU ↔ SAYI LİSTESİ ÇIKARIMI (MEB #32-#33)
  // Matematiksel tekil bijeksiyon doğrulayıcılı (%100 tek doğru cevap garantili!)
  // =========================================================================

  // Verilen kelime listesi ve karışık kod çoklu-kümesi (multiset) için kaç farklı harf->rakam bijeksiyonu olduğunu sayar
  function countValidBijections(words, codeList) {
    const letters = [...new Set(words.join('').split(''))];
    const usedCodes = new Array(codeList.length).fill(false);
    const foundMaps = new Set();

    function backtrack(wIdx, l2d, d2l) {
      if (wIdx === words.length) {
        const sig = letters.map((ch) => `${ch}=${l2d[ch]}`).join(',');
        foundMaps.add(sig);
        return;
      }
      const w = words[wIdx];
      for (let i = 0; i < codeList.length; i++) {
        if (usedCodes[i]) continue;
        const code = codeList[i];
        if (code.length !== w.length) continue;

        const nextL2D = { ...l2d };
        const nextD2L = { ...d2l };
        let ok = true;
        for (let k = 0; k < w.length; k++) {
          const ch = w[k];
          const dg = code[k];
          if (nextL2D[ch] !== undefined && nextL2D[ch] !== dg) {
            ok = false;
            break;
          }
          if (nextD2L[dg] !== undefined && nextD2L[dg] !== ch) {
            ok = false;
            break;
          }
          nextL2D[ch] = dg;
          nextD2L[dg] = ch;
        }
        if (ok) {
          usedCodes[i] = true;
          backtrack(wIdx + 1, nextL2D, nextD2L);
          usedCodes[i] = false;
          if (foundMaps.size > 1) return;
        }
      }
    }

    backtrack(0, {}, {});
    return foundMaps.size;
  }

  // Konumsal frekansları benzersiz olduğu matematiksel olarak kanıtlanmış kelime paketleri!
  // Örn. ['SAP', 'PAS', 'ASP', 'SPA']:
  //   1. harfler: S,P,A,S -> S iki kez!
  //   2. harfler: A,A,S,P -> A iki kez!
  //   3. harfler: P,S,P,A -> P iki kez!
  //   Dolayısıyla kodlar nasıl karıştırılırsa karıştırılsın S, A ve P tekil olarak %100 kesin bulunur!
  const CIPHER_PACKS_EASY = [
    { words: ['KAA', 'AKA', 'MAK'], extras: ['KAM', 'AMA'] },
    { words: ['SAA', 'ASA', 'TAS'], extras: ['SAT', 'ATA'] },
    { words: ['LAA', 'ALA', 'BAL'], extras: ['LAB', 'ABA'] },
    { words: ['NAA', 'ANA', 'KAN'], extras: ['NAK', 'AKA'] },
  ];

  const CIPHER_PACKS_MID = [
    { words: ['KAŞ', 'ŞAS', 'AŞK', 'ŞAK'], extras: ['KAS', 'SAK', 'AŞS'] },
    { words: ['SAP', 'PAS', 'ASP', 'SPA'], extras: ['APS', 'PSA'] },
    { words: ['TAK', 'KAT', 'AKT', 'KTA'], extras: ['ATK', 'TKA'] },
    { words: ['BAL', 'LAB', 'ALB', 'BLA'], extras: ['ABL', 'LBA'] },
    { words: ['NAR', 'RAN', 'ARN', 'NRA'], extras: ['ANR', 'RNA'] },
    { words: ['MAL', 'LAM', 'ALM', 'MLA'], extras: ['AML', 'LMA'] },
    { words: ['KAR', 'RAK', 'ARK', 'RKA'], extras: ['AKR', 'KRA'] },
  ];

  const CIPHER_PACKS_HARD = [
    { words: ['KASA', 'SAKA', 'AKAS', 'KASK'], extras: ['ASAK', 'SASK'] },
    { words: ['MASA', 'SAMA', 'AMAS', 'MASM'], extras: ['ASAM', 'SAMS'] },
    { words: ['KARA', 'RAKA', 'AKAR', 'KARK'], extras: ['ARAK', 'RARK'] },
    { words: ['TALA', 'LATA', 'ATAL', 'TALT'], extras: ['ATLA', 'LALT'] },
  ];

  function genMebShuffledCipher(level) {
    const packPool = level <= 3 ? CIPHER_PACKS_EASY : level <= 7 ? CIPHER_PACKS_MID : R.pick([CIPHER_PACKS_MID, CIPHER_PACKS_HARD]);
    const pack = R.pick(packPool);
    const words = pack.words;
    const uniqueLetters = [...new Set(words.join('').split(''))];
    const digits = R.sample(['1', '2', '3', '4', '5', '6', '7', '8', '9'], uniqueLetters.length);
    const letterToDigit = {};
    uniqueLetters.forEach((ch, idx) => {
      letterToDigit[ch] = digits[idx];
    });

    const encodeWord = (w) =>
      w
        .split('')
        .map((ch) => letterToDigit[ch])
        .join('');

    const trueCodes = words.map(encodeWord);
    // Kodları karıştır (birebir aynı sırada kalmasın ki gerçek MEB çıkarımı yapılsın!)
    let shuffledCodes = R.shuffle(trueCodes);
    for (let t = 0; t < 12; t++) {
      const samePos = shuffledCodes.filter((c, idx) => c === trueCodes[idx]).length;
      if (samePos <= 1) break;
      shuffledCodes = R.shuffle(trueCodes);
    }

    // Matematiksel tekillik kontrolü (countValidBijections !== 1 ise güvenli yedek)
    if (countValidBijections(words, shuffledCodes) !== 1) {
      return App.Generators._orig_sifreleme ? App.Generators._orig_sifreleme(level) : null;
    }

    // Seviye 8+ ve MID pakette yeni 5. kelimeyi sorarak şampiyon düzeyi sentez yaptır!
    const askNewWord = level >= 8 && packPool === CIPHER_PACKS_MID && pack.extras && pack.extras.length > 0;
    const targetWord = askNewWord ? R.pick(pack.extras) : R.pick(words);
    const answerCode = encodeWord(targetWord);

    // Zeki çeldiriciler: listedeki diğer kodlar + harf sırası karıştırılmış kodlar
    const otherCodes = trueCodes.filter((c) => c !== answerCode);
    const permDistractors = [];
    if (answerCode.length >= 3) {
      const arr = answerCode.split('');
      permDistractors.push([arr[1], arr[0], ...arr.slice(2)].join(''));
      permDistractors.push([...arr].reverse().join(''));
      permDistractors.push([arr[0], arr[arr.length - 1], ...arr.slice(1, -1)].join(''));
    }
    const extraDigit = ['1', '2', '3', '4', '5', '6', '7', '8', '9'].find((d) => !digits.includes(d)) || '9';
    permDistractors.push(extraDigit + answerCode.slice(1));

    const allDistractorCodes = [...otherCodes, ...permDistractors].filter((c) => c !== answerCode);

    const renderCodeOpt = (codeStr) =>
      S.svgWrap(
        `<rect x="8" y="18" width="84" height="64" rx="14" fill="#FFFFFF" stroke="#64748B" stroke-width="2.4"/>
         <text x="50" y="59" text-anchor="middle" font-size="${codeStr.length >= 4 ? 23 : 27}" font-weight="900" letter-spacing="2" fill="#0F172A">${codeStr}</text>`,
        100,
        100
      );

    const built = S.buildOptions(
      { sig: `code_${answerCode}`, svg: renderCodeOpt(answerCode) },
      allDistractorCodes.map((c) => ({ sig: `code_${c}`, svg: renderCodeOpt(c) }))
    );

    // MEB #32-#33 tarzı temiz iki sütunlu şifre tablosu + hedef soru kutusu
    const rowH = 31;
    const listH = words.length * rowH + 22;
    const totalH = listH + 54;
    let stim = `<rect x="8" y="6" width="284" height="${totalH - 12}" rx="16" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2.5"/>`;
    // Sol sütun (Kelimeler) & Sağ sütun (Karışık Sayılar)
    stim += `<rect x="22" y="16" width="112" height="${listH - 14}" rx="11" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.8"/>`;
    stim += `<rect x="166" y="16" width="112" height="${listH - 14}" rx="11" fill="#FEFCE8" stroke="#FDE047" stroke-width="1.8"/>`;
    stim += `<text x="150" y="${16 + (listH - 14) / 2 + 6}" text-anchor="middle" font-size="20" font-weight="900" fill="#64748B">⇄</text>`;

    words.forEach((w, idx) => {
      const y = 41 + idx * rowH;
      stim += `<text x="78" y="${y}" text-anchor="middle" font-size="18.5" font-weight="900" letter-spacing="2" fill="#1E293B">${w}</text>`;
      stim += `<text x="222" y="${y}" text-anchor="middle" font-size="18.5" font-weight="900" letter-spacing="2" fill="#854D0E">${shuffledCodes[idx]}</text>`;
    });

    const qY = listH + 12;
    stim += `<rect x="44" y="${qY}" width="212" height="36" rx="10" fill="#EEF2FF" stroke="#6366F1" stroke-width="2.4"/>`;
    stim += `<text x="150" y="${qY + 25}" text-anchor="middle" font-size="19.5" font-weight="900" letter-spacing="2" fill="#312E81">${targetWord}  =  ?</text>`;

    const mappingExplain = uniqueLetters.map((ch) => `${ch}=${letterToDigit[ch]}`).join(', ');
    const prompt = `Kelimeler ve sayı şifreleri karışık sırayla verilmiştir. "${targetWord}" kelimesinin şifresi hangisidir?`;

    return {
      domain: 'sifreleme',
      level,
      prompt,
      speech: `Kelimeler ve sayı şifreleri karışık sırayla verilmiştir. Hangi harfin hangi rakam olduğunu bularak ${targetWord} kelimesinin şifresini bul!`,
      stimulusSvg: S.svgWrap(stim, 300, totalH),
      options: built.options,
      correctIndex: built.correctIndex,
      hint: 'İlk harflere (veya son harflere) bak! En çok tekrar eden harf, sayıların aynı basamağında en çok tekrar eden rakamdır.',
      explanation: `Basamaklardaki tekrar sayılarından harf şifreleri (${mappingExplain}) bulunur. Buna göre ${targetWord} = ${answerCode} olur!`,
    };
  }

  // =========================================================================
  // 4. MANTIKSAL İLİŞKİ — SEMBOLLÜ İKİLİ İŞLEM TABLOSU (MEB #07 ve #37)
  // Seviye 1-3: Tek adımlı A ★ B = ?
  // Seviye 4-7: İki adımlı zincir A ★ B ★ C = ? (%100 tekil indirgeme garantili!)
  // Seviye 8-10: Üç adımlı zincir veya ters bilinmeyen (A ★ B) ★ ? = Hedef!
  // =========================================================================
  function genMebOperationTable(level) {
    const tokenDefs = R.shuffle([
      { id: 'S', shape: 'square', color: 'blue' },
      { id: 'T', shape: 'triangle', color: 'red' },
      { id: 'C', shape: 'circle', color: 'green' },
      { id: 'D', shape: 'diamond', color: 'yellow' },
      { id: 'P', shape: 'star', color: 'purple' },
    ]).slice(0, 4);

    const tokById = {};
    tokenDefs.forEach((t) => {
      tokById[t.id] = t;
    });
    const ids = tokenDefs.map((t) => t.id);

    const drawMiniTok = (id, x, y, size = 22) => {
      const t = tokById[id];
      return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(size / 100).toFixed(3)})">${S.renderShape({
        shape: t.shape,
        color: t.color,
        r: 38,
      })}</g>`;
    };

    const renderOptTok = (id) => {
      const t = tokById[id];
      return S.svgWrap(S.renderShape({ shape: t.shape, color: t.color, cx: 50, cy: 50, r: 34 }), 100, 100);
    };

    // Tüm 16 olası ikili çifti hazırla
    const allPairs = [];
    for (const a of ids) {
      for (const b of ids) {
        allPairs.push([a, b]);
      }
    }

    const rules = new Map(); // "A_B" -> resultId
    let queryTokens = [];    // örn. ['S', 'T'] veya ['S', 'T', 'C']
    let missingPos = -1;     // -1 ise sonuç '?' sorulur; >=0 ise soldaki bir sembol '?' sorulur!
    let queryResult = null;
    let answerId = ids[0];
    let hint = '';
    let explanation = '';

    if (level <= 3) {
      // 2x3 Tablo (6 kural), tek adımlı A B = ? (B A da tabloda farklı sonuçla yer alır ki sıra dikkati ölçülsün!)
      const [A, B, C, D] = ids;
      answerId = C;
      rules.set(`${A}_${B}`, C);
      rules.set(`${B}_${A}`, D);
      const remPairs = R.shuffle(allPairs.filter(([x, y]) => !rules.has(`${x}_${y}`))).slice(0, 4);
      remPairs.forEach(([x, y], i) => rules.set(`${x}_${y}`, ids[(i + 1) % 4]));
      queryTokens = [A, B];
      hint = 'Soru işaretinden önceki iki şeklin sırasına dikkat ederek yukarıdaki tabloda birebir aynı ikiliyi bul!';
      explanation = 'Tabloda bu iki şeklin yan yana geldiği satırdaki eşitliğin karşısı doğru cevabı verir.';
    } else if (level <= 7) {
      // MEB #37: 2x4 Tablo (8 kural), 2 adımlı zincir: A B C = ?
      // Tekillik Garantisi: (A, B) -> R1 ve (R1, C) -> Ans tabloda VAR; ama (B, C) tabloda YOK!
      // Böylece soldan sağa (A B) -> R1, ardından R1 C -> Ans tek geçerli işlem yoludur!
      const [A, B, C, D] = ids;
      const R1 = C;
      answerId = D;
      rules.set(`${A}_${B}`, R1);
      rules.set(`${R1}_${C}`, answerId);
      // Yanıltıcı ters sıralar
      if (`${B}_${A}` !== `${B}_${C}`) rules.set(`${B}_${A}`, A);
      const forbiddenKey = `${B}_${C}`;
      const remPairs = R.shuffle(allPairs.filter(([x, y]) => !rules.has(`${x}_${y}`) && `${x}_${y}` !== forbiddenKey));
      for (const [x, y] of remPairs) {
        if (rules.size >= 8) break;
        rules.set(`${x}_${y}`, ids[(rules.size + 1) % 4]);
      }
      queryTokens = [A, B, C];
      hint = 'Önce soldaki ilk iki şeklin tablodaki sonucunu bul; sonra çıkan şekli 3. şeklin soluna koyup tabloya tekrar bak!';
      explanation = 'İlk iki şeklin sonucu tabloda bulunur, ardından bu ara sonuç ile üçüncü şekil tekrar tabloda eşleştirilerek sonuca ulaşılır.';
    } else {
      // Seviye 8-10: Ters bilinmeyen işlemi! A B [?] = Target (Örn. (A B) -> R1, R1 [?] = Target olacak şekilde TEK bir X sembolü vardır!)
      const [A, B, C, D] = ids;
      const R1 = C;
      answerId = D;
      const Target = B;
      rules.set(`${A}_${B}`, R1);
      rules.set(`${R1}_${answerId}`, Target);
      // R1 ile başlayan diğer kuralların HİÇBİRİ Target sonucunu vermemeli (%100 tekil çözüm!)
      ids.filter((x) => x !== answerId).forEach((x, idx) => {
        const safeResults = ids.filter((r) => r !== Target);
        rules.set(`${R1}_${x}`, safeResults[idx % safeResults.length]);
      });
      const remPairs = R.shuffle(
        allPairs.filter(([x, y]) => !rules.has(`${x}_${y}`) && x !== B)
      );
      for (const [x, y] of remPairs) {
        if (rules.size >= 8) break;
        rules.set(`${x}_${y}`, ids[(rules.size + 2) % 4]);
      }
      queryTokens = [A, B, '?'];
      missingPos = 2;
      queryResult = Target;
      hint = 'Önce ilk iki şeklin tablodaki sonucunu bul! Sonra o sonucun yanına hangi şekil gelirse eşitliğin sağındaki şekil çıkar, tabloda ara!';
      explanation = 'İlk iki şekil birleştirildiğinde ara şekil elde edilir; tabloda bu ara şekli sonuca götüren tek şekil soru işaretinin yerini alır.';
    }

    const ruleEntries = R.shuffle([...rules.entries()]);
    const rowsCount = Math.ceil(ruleEntries.length / 2);
    const colW = 136;
    const rowH = 34;
    const tableW = colW * 2;
    const tableH = rowsCount * rowH;
    const stimW = tableW + 24;
    const stimH = tableH + 66;

    let stim = `<rect x="4" y="4" width="${stimW - 8}" height="${stimH - 8}" rx="15" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2.4"/>`;
    stim += `<rect x="12" y="12" width="${tableW}" height="${tableH}" rx="8" fill="#F8FAFC" stroke="#334155" stroke-width="2"/>`;
    stim += `<line x1="${12 + colW}" y1="12" x2="${12 + colW}" y2="${12 + tableH}" stroke="#334155" stroke-width="2"/>`;

    ruleEntries.forEach(([pairKey, resId], idx) => {
      const r = Math.floor(idx / 2);
      const c = idx % 2;
      const [lhsA, lhsB] = pairKey.split('_');
      const ox = 12 + c * colW;
      const oy = 12 + r * rowH;
      if (r > 0 && c === 0) {
        stim += `<line x1="12" y1="${oy}" x2="${12 + tableW}" y2="${oy}" stroke="#CBD5E1" stroke-width="1.6"/>`;
      }
      stim += drawMiniTok(lhsA, ox + 16, oy + 5, 24);
      stim += drawMiniTok(lhsB, ox + 43, oy + 5, 24);
      stim += `<text x="${ox + 79}" y="${oy + 23}" text-anchor="middle" font-size="18" font-weight="900" fill="#1E293B">=</text>`;
      stim += drawMiniTok(resId, ox + 94, oy + 5, 24);
    });

    // Alt sorgu satırı
    const qY = 18 + tableH;
    stim += `<rect x="42" y="${qY}" width="${stimW - 84}" height="38" rx="10" fill="#EEF2FF" stroke="#6366F1" stroke-width="2.3"/>`;
    const qCount = queryTokens.length;
    const startX = stimW / 2 - ((qCount * 28 + 52) / 2);
    queryTokens.forEach((tk, idx) => {
      const tx = startX + idx * 28;
      if (tk === '?') {
        stim += `<rect x="${tx + 1}" y="${qY + 6}" width="24" height="26" rx="6" fill="#FEF3C7" stroke="#D97706" stroke-width="2"/>`;
        stim += `<text x="${tx + 13}" y="${qY + 25}" text-anchor="middle" font-size="18" font-weight="900" fill="#B45309">?</text>`;
      } else {
        stim += drawMiniTok(tk, tx, qY + 6, 26);
      }
    });
    const eqX = startX + qCount * 28 + 12;
    stim += `<text x="${eqX}" y="${qY + 26}" text-anchor="middle" font-size="20" font-weight="900" fill="#1E293B">=</text>`;
    if (missingPos >= 0 && queryResult) {
      stim += drawMiniTok(queryResult, eqX + 16, qY + 6, 26);
    } else {
      stim += `<text x="${eqX + 26}" y="${qY + 27}" text-anchor="middle" font-size="23" font-weight="900" fill="#4338CA">?</text>`;
    }

    const built = S.buildOptions(
      { sig: `op_${answerId}`, svg: renderOptTok(answerId) },
      ids.filter((id) => id !== answerId).map((id) => ({ sig: `op_${id}`, svg: renderOptTok(id) }))
    );

    const prompt =
      missingPos >= 0
        ? 'Yukarıdaki şekil işlem tablosuna göre soru işareti (?) yerine hangi şekil gelmelidir?'
        : 'Yukarıdaki şekil işlem tablosuna göre işlemin sonucu (?) aşağıdakilerden hangisidir?';

    return {
      domain: 'mantiksal_iliski',
      level,
      prompt,
      speech: prompt,
      stimulusSvg: S.svgWrap(stim, stimW, stimH),
      options: built.options,
      correctIndex: built.correctIndex,
      hint,
      explanation,
    };
  }

  // =========================================================================
  // 5. KÜPLER — BASAMAKLI TERAS VE KEMERLİ KÖPRÜ YAPILARI + "1 birim küp" (MEB #34-#36)
  // =========================================================================
  function genMebArchAndTerraceCubes(level) {
    const cubeColor = R.pick(['orange', 'cyan', 'blue', 'green', 'purple']);
    const voxels = [];

    if (level <= 5) {
      // MEB #34-#35 tarzı geniş 4x3 veya 3x3 basamaklı teras (tamamen monotonik: sıfır gizli boşluk!)
      const W = level <= 2 ? 2 : level <= 4 ? 3 : 4;
      const D = level <= 2 ? 2 : 3;
      const maxH = level <= 2 ? 2 : 3;
      const h = Array.from({ length: W }, () => Array(D).fill(0));
      h[0][0] = maxH;
      for (let x = 0; x < W; x++) {
        for (let y = 0; y < D; y++) {
          if (x === 0 && y === 0) continue;
          const up = Math.min(x > 0 ? h[x - 1][y] : maxH, y > 0 ? h[x][y - 1] : maxH);
          h[x][y] = R.int(x + y <= 1 ? 1 : 0, up);
        }
      }
      for (let x = 0; x < W; x++) {
        for (let y = 0; y < D; y++) {
          for (let z = 0; z < h[x][y]; z++) {
            voxels.push({ x, y, z, color: cubeColor });
          }
        }
      }
    } else {
      // MEB #36 tarzı Kemerli Köprü / Geçit Yapısı!
      // Açıklık doğrudan ön-sağ (+x) veya ön-sol (+y) cepheye bakar; böylece kemer altı boşluk %100 görünürdür!
      const pillarH = level >= 9 ? 4 : 3;
      const spanAxisX = Math.random() < 0.5;
      const addCol = (x, y, h0, h1) => {
        for (let z = h0; z < h1; z++) {
          voxels.push({ x, y, z, color: cubeColor });
        }
      };

      if (spanAxisX) {
        // x = 0..3 boyunca kemer (x=0 ve x=3 ayak sütunları, x=1..2 üst köprü kirişi!), y=0 arka destek terası
        addCol(0, 0, 0, pillarH);
        addCol(3, 0, 0, pillarH);
        // Köprü üst kirişi (z = pillarH - 1): x = 1 ve x = 2
        addCol(1, 0, pillarH - 1, pillarH);
        addCol(2, 0, pillarH - 1, pillarH);
        // Ön ayak basamakları (monotonik alçalan, kemer önünü kapatmayan!)
        addCol(0, 1, 0, R.int(1, pillarH - 1));
        addCol(3, 1, 0, R.int(1, pillarH - 1));
        if (level >= 8) {
          addCol(0, 2, 0, 1);
          addCol(3, 2, 0, 1);
        }
      } else {
        // y = 0..3 boyunca kemer (y=0 ve y=3 ayak sütunları, y=1..2 üst köprü kirişi!)
        addCol(0, 0, 0, pillarH);
        addCol(0, 3, 0, pillarH);
        addCol(0, 1, pillarH - 1, pillarH);
        addCol(0, 2, pillarH - 1, pillarH);
        addCol(1, 0, 0, R.int(1, pillarH - 1));
        addCol(1, 3, 0, R.int(1, pillarH - 1));
        if (level >= 8) {
          addCol(2, 0, 0, 1);
          addCol(2, 3, 0, 1);
        }
      }
    }

    const total = voxels.length;
    const makeNumCard = (n) =>
      S.svgWrap(
        `<rect x="10" y="14" width="80" height="72" rx="16" fill="#FFFFFF" stroke="#64748B" stroke-width="2.4"/>
         <text x="50" y="61" text-anchor="middle" font-size="34" font-weight="900" fill="#0F172A">${n}</text>`,
        100,
        100
      );

    const offsets = R.shuffle([-3, -2, -1, 1, 2, 3]);
    const distractorNums = offsets.map((d) => total + d).filter((n) => n >= 2 && n !== total);
    const built = S.buildOptions(
      { sig: `cubes_${total}`, svg: makeNumCard(total) },
      distractorNums.map((n) => ({ sig: `cubes_${n}`, svg: makeNumCard(n) }))
    );

    const prompt = 'Görseldeki yapıda en az kaç tane birim küp vardır?';
    return {
      domain: 'kupler',
      level,
      prompt,
      speech: 'Görseldeki yapıda en az kaç tane birim küp vardır? Ayakların altındaki destek küplerini saymayı, kemer altındaki boşluğu ise saymamayı unutma!',
      stimulusSvg: S.renderIsoCubes(voxels, {
        width: 320,
        height: 198,
        cubeSize: level >= 6 ? 22 : 25,
        showUnitLegend: true,
        unitColor: cubeColor,
      }),
      options: built.options,
      correctIndex: built.correctIndex,
      hint:
        level >= 6
          ? 'Yan kulelerdeki tüm katları say, ortadaki köprünün altının boş olduğuna dikkat ederek üstteki köprü küplerini ekle!'
          : 'Her sütunun yüksekliğine göre sütun sütun topla; yüksek kulelerin altındaki destek küplerini unutma!',
      explanation: `Sütunları ve üst bağlantıları tek tek topladığımızda bu yapıda en az ${total} adet birim küp vardır.`,
    };
  }

  // =========================================================================
  // MEVCUT ÜRETİCİLERİ KORUYARAK HAVUZU ZENGİNLEŞTİREN SARMALAYICILAR (ADDITIVE)
  // =========================================================================
  function wrapAdditive(domainId, mebProbability, mebFnList) {
    const orig = App.Generators[domainId];
    App.Generators[`_orig_${domainId}`] = orig;
    App.Generators[domainId] = function (level) {
      if (!orig || Math.random() < mebProbability) {
        const fn = R.pick(mebFnList);
        const q = fn(level);
        if (q) return q;
      }
      return orig(level);
    };
  }

  wrapAdditive('kisa_sureli_bellek', 0.62, [
    genMebClockMemory,
    genMebStripMemory,
    genMebAbstractFrameMemory,
    genMebColoredTableMemory,
    genMebStaffMemory,
    genMebPlayhouseMemory,
  ]);

  wrapAdditive('matris', 0.56, [
    genMebPolygonHolesMatrix,
    genMebNotchedBlockMatrix,
    genMebSubGridMatrix,
    genMebCrossSynthesisMatrix,
  ]);

  wrapAdditive('sifreleme', 0.55, [genMebShuffledCipher]);

  wrapAdditive('mantiksal_iliski', 0.5, [genMebOperationTable]);

  wrapAdditive('kupler', 0.5, [genMebArchAndTerraceCubes]);

  // =========================================================================
  // 3 AŞAMALI TABLET SINAV PROVASI İÇİN ÖRNEK İZLEME VE ALIŞTIRMA SETLERİ
  //   Aşama 1 (Örnekleri İzleyelim): Dokunmadan animasyonlu el ile çözülen 3 örnek
  //   Aşama 2 (Tablet Alıştırmaları): Seç + "Sıradaki Soru" pratiği için 3 alıştırma
  // =========================================================================
  function buildShowcaseDemos() {
    // Örnek 1: Okul Çantası Görsel Bellek (MEB Tanıtım #01-#02 ruhuna uygun özgün vektör!)
    const bagSvg = S.svgWrap(
      `<rect x="14" y="10" width="112" height="112" rx="18" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2.5"/>` +
        S.renderIcon('backpack', 70, 66, 0.92),
      140,
      132
    );
    const demoOpts1 = ['ball', 'backpack', 'bicycle', 'apple'];
    const demo1 = {
      domain: 'kisa_sureli_bellek',
      level: 1,
      isMemory: true,
      memoryDurationMs: 3600,
      memoryPrompt: 'Bu görsele dikkatli bir şekilde bakalım ve aklımızda tutalım.',
      prompt: 'Az önce gördüğümüz nesneyi seçip "Sıradaki Soru" butonuna dokunuyoruz.',
      speech: 'Önce ekrandaki okul çantasına dikkatle bakıyoruz ve aklımızda tutuyoruz.',
      recallSpeech: 'Görsel kapandığında az önce gördüğümüz okul çantasını seçiyor ve Sıradaki Soru butonuna dokunuyoruz.',
      memoryStimulusSvg: bagSvg,
      stimulusSvg: renderRecallQuestionCard(1),
      options: demoOpts1.map((ic) => ({
        sig: ic,
        svg: S.svgWrap(S.renderIcon(ic, 50, 50, 0.85), 100, 100),
      })),
      correctIndex: 1,
    };

    // Örnek 2: 3x3 Meyve Sayısı Matrisi (MEB Tanıtım #03 ruhuna uygun 1-2-3 meyve matrisi!)
    const rowIcons = ['cherry', 'banana', 'strawberry'];
    const drawFruitCount = (ic, cnt) => {
      const coords =
        cnt === 1
          ? [[50, 50, 0.72]]
          : cnt === 2
          ? [[32, 50, 0.56], [68, 50, 0.56]]
          : [[50, 30, 0.48], [30, 68, 0.48], [70, 68, 0.48]];
      return coords.map(([x, y, sc]) => S.renderIcon(ic, x, y, sc)).join('');
    };
    const demo2 = {
      domain: 'matris',
      level: 1,
      isMemory: false,
      prompt: 'Tablodaki meyveler her satırda 1, 2, 3 diye artıyor. Eksik kutuya 3 çilek gelmelidir.',
      speech: 'İkinci örnekte her satırdaki meyve sayısı bir, iki, üç şeklinde artıyor. Soru işareti yerine üç çilek olan kutuyu seçiyoruz.',
      stimulusSvg: render3x3MatrixFrame((r, c) => drawFruitCount(rowIcons[r], c + 1), 2, 2, 3),
      options: [
        { sig: 'st_1', svg: S.svgWrap(drawFruitCount('strawberry', 1), 100, 100) },
        { sig: 'ch_3', svg: S.svgWrap(drawFruitCount('cherry', 3), 100, 100) },
        { sig: 'st_3', svg: S.svgWrap(drawFruitCount('strawberry', 3), 100, 100) },
        { sig: 'ba_2', svg: S.svgWrap(drawFruitCount('banana', 2), 100, 100) },
      ],
      correctIndex: 2,
    };

    // Örnek 3: İşlevsel İlişkilendirme — Sıcak Çorba -> Kaşık (MEB Tanıtım #04!)
    const demo3 = {
      domain: 'iliskilendirme',
      level: 1,
      isMemory: false,
      prompt: 'Görseldeki sıcak çorba ile en ilişkili nesne kaşıktır. Seçip ilerliyoruz.',
      speech: 'Üçüncü örnekte kasedeki sıcak çorba ile en ilişkili nesneyi arıyoruz. Çorbayı kaşıkla içtiğimiz için kaşığı seçip Sıradaki Soru butonuna basıyoruz.',
      stimulusSvg: S.svgWrap(
        `<rect x="14" y="10" width="116" height="108" rx="18" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2.5"/>` +
          S.renderIcon('soup', 72, 64, 0.9),
        144,
        128
      ),
      options: ['hammer', 'key', 'umbrella', 'spoon'].map((ic) => ({
        sig: ic,
        svg: S.svgWrap(S.renderIcon(ic, 50, 50, 0.85), 100, 100),
      })),
      correctIndex: 3,
    };

    return [demo1, demo2, demo3];
  }

  function buildWarmupExercises(gradeNum = 1) {
    const baseLvl = gradeNum === 1 ? 2 : gradeNum === 2 ? 4 : 5;
    return [
      genMebStripMemory(Math.min(4, baseLvl)),
      genMebOperationTable(gradeNum === 1 ? 2 : 4),
      genMebPolygonHolesMatrix(baseLvl),
    ];
  }

  App.MebPatterns = {
    renderRecallQuestionCard,
    renderAnalogClock,
    genMebClockMemory,
    genMebStripMemory,
    genMebAbstractFrameMemory,
    genMebColoredTableMemory,
    genMebStaffMemory,
    genMebPlayhouseMemory,
    genMebPolygonHolesMatrix,
    genMebNotchedBlockMatrix,
    genMebSubGridMatrix,
    genMebCrossSynthesisMatrix,
    genMebShuffledCipher,
    genMebOperationTable,
    genMebArchAndTerraceCubes,
    buildShowcaseDemos,
    buildWarmupExercises,
  };
})(window);
