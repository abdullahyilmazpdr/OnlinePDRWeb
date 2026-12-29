/* ============================================================
   BİLSEM Zeka Akademisi — 24-Domain Question Factory & Grade 1-3 Engine
   ============================================================ */
(function (global) {
  'use strict';

  const App = (global.BilsemApp = global.BilsemApp || {});
  const R = App.SVG.Rand;

  function normalizeSvgForCompare(svgStr) {
    return String(svgStr || '')
      .replace(/id="[^"]+"/g, 'id="X"')
      .replace(/url\(#[^)]+\)/g, 'url(#X)')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function validateQuestion(q) {
    if (!q || !Array.isArray(q.options) || q.options.length !== 4) return false;
    if (typeof q.correctIndex !== 'number' || q.correctIndex < 0 || q.correctIndex > 3) return false;
    const sigs = new Set(q.options.map((o) => o && o.sig));
    if (sigs.size !== 4) return false;
    if (q.options.some((o) => !o.svg || o.svg.length < 20)) return false;
    if (!q.stimulusSvg || q.stimulusSvg.length < 20) return false;

    // Görsel tekillik garantisi: iki farklı şık aynı SVG görüntüsünü üretemez (3'ü aynı 1'i farklı dikkat soruları hariç)
    const normSvgs = q.options.map((o) => normalizeSvgForCompare(o.svg));
    const correctNorm = normSvgs[q.correctIndex];
    const sameAsCorrectCount = normSvgs.filter((s) => s === correctNorm).length;
    if (sameAsCorrectCount !== 1) return false;
    if (!q.allowDuplicateDistractorSvgs) {
      if (new Set(normSvgs).size !== 4) return false;
    }
    return true;
  }

  // Maps student's visible Seviye (1..10) + Grade (1, 2, 3) + Difficulty Mode ('easy'|'normal'|'hard') into generator difficulty (1..10):
  //   1. Sınıf: Seviye 1..10 -> Diff 1..6  (Kolay: 1..5, Şampiyon: 2..7)
  //   2. Sınıf: Seviye 1..10 -> Diff 3..8  (Kolay: 2..7, Şampiyon: 4..9)
  //   3. Sınıf: Seviye 1..10 -> Diff 5..10 (Kolay: 4..9, Şampiyon: 6..10)
  function mapGradeDifficulty(userLevel, gradeNum, diffModeId = 'normal') {
    const g = App.GRADES[gradeNum] || App.GRADES[1];
    const dm = (App.DIFFICULTY_MODES && App.DIFFICULTY_MODES[diffModeId]) || { delta: 0 };
    const clamped = Math.max(1, Math.min(App.MAX_LEVEL, Math.round(userLevel)));
    const ratio = (clamped - 1) / (App.MAX_LEVEL - 1);
    const mapped = Math.round(g.minDiff + ratio * (g.maxDiff - g.minDiff)) + (dm.delta || 0);
    return Math.max(1, Math.min(App.MAX_LEVEL, mapped));
  }

  function applyGradeCalibration(q, displayLevel, gradeNum, diffModeId = 'normal') {
    const gConf = App.GRADES[gradeNum] || App.GRADES[1];
    const dm = (App.DIFFICULTY_MODES && App.DIFFICULTY_MODES[diffModeId]) || { memoryBonusMs: 0 };
    if (q) {
      q.displayLevel = displayLevel;
      q.grade = gConf.grade;
      q.difficultyMode = dm.id || 'normal';
      if (q.isMemory && q.memoryDurationMs) {
        q.memoryDurationMs = Math.max(2800, q.memoryDurationMs + (gConf.memoryBonusMs || 0) + (dm.memoryBonusMs || 0));
      }
    }
    return q;
  }

  // Generate question with explicit grade + difficultyMode calibration (or raw internal difficulty if opts.rawDifficulty = true)
  function generateQuestion(domainId, level = 1, opts = {}) {
    const gen = App.Generators[domainId];
    if (!gen) {
      throw new Error(`Bilinmeyen BİLSEM alanı: ${domainId}`);
    }
    const state = App.Storage.getState();
    const gradeNum = opts.grade || state.profile.grade || 1;
    const diffModeId = opts.difficultyMode || (state.settings && state.settings.difficultyMode) || 'normal';
    const displayLevel = Math.max(1, Math.min(App.MAX_LEVEL, Math.round(level)));
    const effectiveDiff = opts.rawDifficulty ? displayLevel : mapGradeDifficulty(displayLevel, gradeNum, diffModeId);

    let lastQ = null;
    for (let attempt = 0; attempt < 15; attempt++) {
      try {
        const q = gen(effectiveDiff);
        lastQ = q;
        if (validateQuestion(q)) {
          return applyGradeCalibration(q, displayLevel, gradeNum, diffModeId);
        }
      } catch (err) {
        console.warn(`Generator retry for ${domainId} D${effectiveDiff}:`, err);
      }
    }
    if (lastQ && lastQ.options && lastQ.options.length === 4) {
      return applyGradeCalibration(lastQ, displayLevel, gradeNum, diffModeId);
    }
    throw new Error(`Soru üretilemedi: ${domainId} Seviye ${displayLevel} (Zorluk ${effectiveDiff})`);
  }

  function generateLevelSession(domainId, level, count = App.QUESTIONS_PER_LEVEL) {
    const state = App.Storage.getState();
    const gConf = App.GRADES[state.profile.grade] || App.GRADES[1];
    const questions = [];
    const seenStimuli = new Set();
    for (let i = 0; i < count; i++) {
      let chosen = null;
      for (let t = 0; t < 8; t++) {
        const q = generateQuestion(domainId, level, { grade: gConf.grade });
        const key = `${q.prompt}_${q.options[q.correctIndex].sig}_${q.stimulusSvg.length}`;
        if (!seenStimuli.has(key) || t === 7) {
          seenStimuli.add(key);
          chosen = q;
          break;
        }
      }
      questions.push(chosen);
    }
    return {
      mode: 'practice',
      title: `${gConf.label} · ${App.DOMAIN_MAP[domainId].name} (Seviye ${level})`,
      domainId,
      level,
      questions,
    };
  }

  function generateDailyMission() {
    const state = App.Storage.getState();
    const gConf = App.GRADES[state.profile.grade] || App.GRADES[1];
    const totalCount = Math.max(8, Math.min(App.DOMAINS.length, state.settings.dailyGoalQuestions || gConf.dailyCount));

    const scored = App.DOMAINS.map((dom) => {
      const d = state.domains[dom.id];
      const acc = d.attempts > 0 ? d.correct / d.attempts : 0.4;
      const neverPlayedBonus = d.attempts === 0 ? 0.35 : 0;
      const ageDays = d.lastPlayed ? Math.min(7, (Date.now() - d.lastPlayed) / 86400000) : 5;
      const priority = (1 - acc) * 1.1 + neverPlayedBonus + ageDays * 0.08 + Math.random() * 0.25;
      return { dom, priority };
    });
    scored.sort((a, b) => b.priority - a.priority);

    const selectedIds = [];
    App.GALAXIES.forEach((gal) => {
      const inGal = scored.filter((x) => x.dom.galaxy === gal.id);
      inGal.slice(0, 2).forEach((x) => {
        if (!selectedIds.includes(x.dom.id)) selectedIds.push(x.dom.id);
      });
    });

    for (const item of scored) {
      if (selectedIds.length >= totalCount) break;
      if (!selectedIds.includes(item.dom.id)) selectedIds.push(item.dom.id);
    }

    const orderedIds = R.shuffle(selectedIds.slice(0, totalCount));
    const questions = orderedIds.map((domId) => {
      const lvl = App.Storage.getRecommendedLevel(domId);
      return generateQuestion(domId, lvl, { grade: gConf.grade });
    });

    return {
      mode: 'daily',
      title: `${gConf.label} Günlük Antrenman`,
      questions,
    };
  }

  // Authentic MEB BİLSEM Group Screening Exam Simulation calibrated per Grade (1, 2, 3) + Difficulty Mode
  function generateExamSession(examType = 'scan24') {
    const state = App.Storage.getState();
    const gConf = App.GRADES[state.profile.grade] || App.GRADES[1];
    const diffModeId = (state.settings && state.settings.difficultyMode) || 'normal';
    const dm = (App.DIFFICULTY_MODES && App.DIFFICULTY_MODES[diffModeId]) || { delta: 0 };
    const baseDiff = Math.max(1, Math.min(App.MAX_LEVEL, gConf.examBaseDiff + (dm.delta || 0)));
    const maxDiff = Math.max(baseDiff, Math.min(App.MAX_LEVEL, gConf.examMaxDiff + (dm.delta || 0)));

    let domainQueue = [];
    let durationSec = 22 * 60;
    let title = `${gConf.label} ${App.DOMAINS.length} Alan Tarama Sınavı`;

    if (examType === 'full30') {
      const coreExtras = [
        'matris',
        'kup_acilimi',
        'terazi_denge',
        'sayisal_mantik',
        'sekil_cevirme',
        'resfebe',
      ].slice(0, Math.max(0, 30 - App.DOMAINS.length));
      domainQueue = R.shuffle([...App.DOMAINS.map((d) => d.id), ...coreExtras]);
      durationSec = gConf.grade === 3 ? 25 * 60 : 22 * 60;
      title = `${gConf.label} Tam BİLSEM Denemesi (30 Soru)`;
    } else {
      // Exact 1 question from EVERY SINGLE BİLSEM cognitive domain (26 domains)!
      domainQueue = R.shuffle(App.DOMAINS.map((d) => d.id));
      durationSec = gConf.grade === 1 ? 20 * 60 : 22 * 60;
      title = `${gConf.label} ${App.DOMAINS.length} Alan Tarama Sınavı`;
    }

    const questions = domainQueue.map((domId, idx) => {
      const progress = idx / Math.max(1, domainQueue.length - 1);
      const span = Math.max(1, maxDiff - baseDiff);
      const diff = Math.min(App.MAX_LEVEL, Math.max(1, Math.round(baseDiff + progress * span)));
      return generateQuestion(domId, diff, { grade: gConf.grade, difficultyMode: diffModeId, rawDifficulty: true });
    });

    return {
      mode: 'exam',
      examType,
      title,
      durationSec,
      questions,
    };
  }

  App.Engine = {
    validateQuestion,
    mapGradeDifficulty,
    generateQuestion,
    generateLevelSession,
    generateDailyMission,
    generateExamSession,
  };
})(window);
