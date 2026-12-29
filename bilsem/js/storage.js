/* ============================================================
   BİLSEM Zeka Akademisi — Multi-User Persistent Store
   Triple-Layer Durability: LocalStorage + IndexedDB + Cloud Sync
   ============================================================ */
(function (global) {
  'use strict';

  const App = (global.BilsemApp = global.BilsemApp || {});
  const LEGACY_KEY_V1 = 'bilsem_uzay_akademisi_v1';
  const STORE_KEY_V2 = 'bilsem_akademi_accounts_v2';
  const CONSENT_KEY = 'bilsem_kvkk_consent_v1';
  const IDB_NAME = 'bilsem_akademi_idb';
  const IDB_STORE = 'kv';
  const IDB_RECORD_KEY = 'root_store_v2';

  let guestModeOnly = false; // If true, ZERO data is written to device or cloud (KVKK opt-out!)

  function getConsent() {
    if (guestModeOnly) {
      return { accepted: false, guestMode: true, cloudConsent: false, analyticsConsent: false, version: App.LEGAL_VERSION };
    }
    try {
      const raw = global.localStorage.getItem(CONSENT_KEY);
      if (!raw) return { accepted: false, guestMode: false, cloudConsent: false, analyticsConsent: false, version: App.LEGAL_VERSION };
      const parsed = JSON.parse(raw);
      return {
        accepted: Boolean(parsed.accepted),
        guestMode: false,
        cloudConsent: Boolean(parsed.cloudConsent),
        analyticsConsent: parsed.analyticsConsent !== false,
        version: parsed.version || App.LEGAL_VERSION,
        acceptedAt: parsed.acceptedAt || null,
      };
    } catch (e) {
      return { accepted: false, guestMode: false, cloudConsent: false, analyticsConsent: false, version: App.LEGAL_VERSION };
    }
  }

  function hasDecidedConsent() {
    if (guestModeOnly) return true;
    return getConsent().accepted;
  }

  function acceptConsent({ cloudConsent = false, analyticsConsent = true } = {}) {
    guestModeOnly = false;
    const record = {
      accepted: true,
      cloudConsent: Boolean(cloudConsent),
      analyticsConsent: Boolean(analyticsConsent),
      version: App.LEGAL_VERSION,
      acceptedAt: new Date().toISOString(),
    };
    try {
      global.localStorage.setItem(CONSENT_KEY, JSON.stringify(record));
    } catch (e) {}
    if (App.Legal && App.Legal.applyGoogleConsent) App.Legal.applyGoogleConsent(record);
    save(false);
    return record;
  }

  function enableGuestMode() {
    guestModeOnly = true;
    const c = getConsent();
    if (App.Legal && App.Legal.applyGoogleConsent) App.Legal.applyGoogleConsent(c);
    return c;
  }

  function revokeConsentAndWipe() {
    guestModeOnly = false;
    try {
      global.localStorage.removeItem(CONSENT_KEY);
      global.localStorage.removeItem(STORE_KEY_V2);
      global.localStorage.removeItem(LEGACY_KEY_V1);
    } catch (e) {}
    try {
      if (global.indexedDB) global.indexedDB.deleteDatabase(IDB_NAME);
    } catch (e) {}
    rootStore = createDefaultRootStore();
    if (App.Legal && App.Legal.applyGoogleConsent) {
      App.Legal.applyGoogleConsent({ accepted: false, analyticsConsent: false });
    }
    return rootStore;
  }

  function getTodayKey() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getDateKeyOffset(daysBack) {
    const d = new Date();
    d.setDate(d.getDate() - daysBack);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function normalizeUsername(raw) {
    return String(raw || '')
      .trim()
      .toLowerCase()
      .replace(/ı/g, 'i')
      .replace(/ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/ş/g, 's')
      .replace(/ö/g, 'o')
      .replace(/ç/g, 'c')
      .replace(/[^a-z0-9_-]/g, '')
      .slice(0, 24);
  }

  function createDefaultUserState(opts = {}) {
    const gradeNum = [1, 2, 3].includes(Number(opts.grade)) ? Number(opts.grade) : 1;
    const gConf = App.GRADES[gradeNum] || App.GRADES[1];
    const themeId = App.THEMES[opts.theme] ? opts.theme : 'space';

    const domains = {};
    App.DOMAINS.forEach((d) => {
      domains[d.id] = {
        unlockedLevel: gConf.startLevel,
        bestStars: {},
        attempts: 0,
        correct: 0,
        totalTimeMs: 0,
        lastPlayed: null,
      };
    });

    return {
      version: 2,
      userId: opts.userId || 'local_default',
      username: opts.username || '',
      pin: opts.pin || '',
      isCloudAccount: Boolean(opts.isCloudAccount),
      updatedAt: Date.now(),
      profile: {
        name: opts.name || 'Küçük Kaşif',
        avatar: opts.avatar || '👨‍🚀',
        grade: gradeNum,
        theme: themeId,
      },
      settings: {
        voiceEnabled: gradeNum === 1 ? true : true,
        sfxEnabled: true,
        allLevelsUnlocked: false,
        dailyGoalQuestions: gConf.dailyCount,
        difficultyMode: 'normal',
      },
      stats: {
        totalStars: 0,
        totalAnswered: 0,
        totalCorrect: 0,
        streak: 0,
        bestStreak: 0,
        lastActiveDate: null,
        dailyCompletedDates: [],
        dailyProgressDate: getTodayKey(),
        dailyProgressCount: 0,
        examsCompleted: 0,
      },
      dailyLogs: {}, // { 'YYYY-MM-DD': { solved, correct, timeMs, completedDaily, domains: {} } }
      badges: [],
      domains,
      examHistory: [],
    };
  }

  function sanitizeUserState(raw, fallbackId = 'local_default') {
    const grade = raw && raw.profile && [1, 2, 3].includes(Number(raw.profile.grade))
      ? Number(raw.profile.grade)
      : raw && raw.profile && raw.profile.gradePreset === 'grade2'
      ? 2
      : raw && raw.profile && raw.profile.gradePreset === 'grade3'
      ? 3
      : 1;
    const base = createDefaultUserState({
      userId: (raw && raw.userId) || fallbackId,
      grade,
      theme: (raw && raw.profile && raw.profile.theme) || 'space',
    });

    if (!raw || typeof raw !== 'object') return base;

    const merged = {
      ...base,
      ...raw,
      version: 2,
      userId: raw.userId || fallbackId,
      updatedAt: Number(raw.updatedAt) || Date.now(),
      profile: {
        ...base.profile,
        ...(raw.profile || {}),
        grade,
        theme: App.THEMES[raw.profile && raw.profile.theme] ? raw.profile.theme : base.profile.theme,
      },
      settings: {
        ...base.settings,
        ...(raw.settings || {}),
        difficultyMode:
          App.DIFFICULTY_MODES && raw.settings && App.DIFFICULTY_MODES[raw.settings.difficultyMode]
            ? raw.settings.difficultyMode
            : 'normal',
      },
      stats: { ...base.stats, ...(raw.stats || {}) },
      dailyLogs: raw.dailyLogs && typeof raw.dailyLogs === 'object' ? { ...raw.dailyLogs } : {},
      badges: Array.isArray(raw.badges) ? Array.from(new Set(raw.badges)) : [],
      examHistory: Array.isArray(raw.examHistory) ? raw.examHistory.slice(0, 25) : [],
      domains: { ...base.domains },
    };

    App.DOMAINS.forEach((d) => {
      if (raw.domains && raw.domains[d.id]) {
        merged.domains[d.id] = {
          ...base.domains[d.id],
          ...raw.domains[d.id],
          bestStars: { ...(raw.domains[d.id].bestStars || {}) },
        };
      }
    });

    return merged;
  }

  // Non-destructive smart merge (local + cloud or localStorage + IndexedDB)
  function mergeUserStates(aRaw, bRaw) {
    if (!aRaw) return sanitizeUserState(bRaw);
    if (!bRaw) return sanitizeUserState(aRaw);
    const a = sanitizeUserState(aRaw);
    const b = sanitizeUserState(bRaw);
    const newer = (b.updatedAt || 0) > (a.updatedAt || 0) ? b : a;
    const older = newer === b ? a : b;

    const merged = sanitizeUserState(newer, newer.userId);
    merged.badges = Array.from(new Set([...older.badges, ...newer.badges]));
    merged.stats.totalStars = Math.max(a.stats.totalStars, b.stats.totalStars);
    merged.stats.totalAnswered = Math.max(a.stats.totalAnswered, b.stats.totalAnswered);
    merged.stats.totalCorrect = Math.max(a.stats.totalCorrect, b.stats.totalCorrect);
    merged.stats.bestStreak = Math.max(a.stats.bestStreak, b.stats.bestStreak);
    merged.stats.examsCompleted = Math.max(a.stats.examsCompleted, b.stats.examsCompleted);
    merged.stats.dailyCompletedDates = Array.from(
      new Set([...(a.stats.dailyCompletedDates || []), ...(b.stats.dailyCompletedDates || [])])
    ).sort();

    // Merge domains non-destructively
    App.DOMAINS.forEach((dom) => {
      const da = a.domains[dom.id];
      const db = b.domains[dom.id];
      const bestStars = { ...(da.bestStars || {}) };
      Object.keys(db.bestStars || {}).forEach((lvl) => {
        bestStars[lvl] = Math.max(bestStars[lvl] || 0, db.bestStars[lvl] || 0);
      });
      merged.domains[dom.id] = {
        unlockedLevel: Math.max(da.unlockedLevel || 1, db.unlockedLevel || 1),
        bestStars,
        attempts: Math.max(da.attempts || 0, db.attempts || 0),
        correct: Math.max(da.correct || 0, db.correct || 0),
        totalTimeMs: Math.max(da.totalTimeMs || 0, db.totalTimeMs || 0),
        lastPlayed: Math.max(da.lastPlayed || 0, db.lastPlayed || 0) || null,
      };
    });

    // Merge dailyLogs per date
    const allDates = new Set([...Object.keys(a.dailyLogs || {}), ...Object.keys(b.dailyLogs || {})]);
    merged.dailyLogs = {};
    allDates.forEach((dt) => {
      const la = (a.dailyLogs && a.dailyLogs[dt]) || { solved: 0, correct: 0, timeMs: 0, completedDaily: false, domains: {} };
      const lb = (b.dailyLogs && b.dailyLogs[dt]) || { solved: 0, correct: 0, timeMs: 0, completedDaily: false, domains: {} };
      const doms = { ...(la.domains || {}) };
      Object.keys(lb.domains || {}).forEach((did) => {
        const cur = doms[did] || { solved: 0, correct: 0 };
        doms[did] = {
          solved: Math.max(cur.solved || 0, lb.domains[did].solved || 0),
          correct: Math.max(cur.correct || 0, lb.domains[did].correct || 0),
        };
      });
      merged.dailyLogs[dt] = {
        solved: Math.max(la.solved || 0, lb.solved || 0),
        correct: Math.max(la.correct || 0, lb.correct || 0),
        timeMs: Math.max(la.timeMs || 0, lb.timeMs || 0),
        completedDaily: Boolean(la.completedDaily || lb.completedDaily),
        domains: doms,
      };
    });

    merged.updatedAt = Math.max(a.updatedAt || 0, b.updatedAt || 0);
    return merged;
  }

  // --- IndexedDB Mirror (prevents Safari/mobile localStorage eviction!) ---
  function openIdb() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) return reject(new Error('No IDB'));
      const req = global.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function writeIdbMirror(payload) {
    openIdb()
      .then((db) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(payload, IDB_RECORD_KEY);
      })
      .catch(() => {});
  }

  function readIdbMirror() {
    return openIdb()
      .then(
        (db) =>
          new Promise((resolve) => {
            const tx = db.transaction(IDB_STORE, 'readonly');
            const req = tx.objectStore(IDB_STORE).get(IDB_RECORD_KEY);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => resolve(null);
          })
      )
      .catch(() => null);
  }

  // Root multi-account store in memory
  let rootStore = null;

  function createDefaultRootStore() {
    const defUser = createDefaultUserState({ userId: 'local_default', name: 'Küçük Kaşif', grade: 1, theme: 'space' });
    return {
      version: 2,
      activeUserId: 'local_default',
      cloudUrl: App.DEFAULT_CLOUD_URL || '',
      pwaBannerDismissed: false,
      users: {
        local_default: defUser,
      },
    };
  }

  function load() {
    try {
      const rawV2 = global.localStorage.getItem(STORE_KEY_V2);
      if (rawV2) {
        const parsed = JSON.parse(rawV2);
        rootStore = {
          ...createDefaultRootStore(),
          ...parsed,
          users: {},
        };
        const uKeys = Object.keys(parsed.users || {});
        if (uKeys.length === 0) {
          rootStore.users.local_default = createDefaultUserState();
          rootStore.activeUserId = 'local_default';
        } else {
          uKeys.forEach((k) => {
            rootStore.users[k] = sanitizeUserState(parsed.users[k], k);
          });
          if (!rootStore.users[rootStore.activeUserId]) {
            rootStore.activeUserId = uKeys[0];
          }
        }
      } else {
        // Migrate seamlessly from v1 if present!
        const rawV1 = global.localStorage.getItem(LEGACY_KEY_V1);
        rootStore = createDefaultRootStore();
        if (rawV1) {
          const parsedV1 = JSON.parse(rawV1);
          rootStore.users.local_default = sanitizeUserState(parsedV1, 'local_default');
        }
        save(false);
      }
      if (!rootStore.cloudUrl && App.DEFAULT_CLOUD_URL) {
        rootStore.cloudUrl = App.DEFAULT_CLOUD_URL;
      }
      refreshStreakIntegrity(getState());
    } catch (e) {
      console.warn('Storage load fallback:', e);
      rootStore = createDefaultRootStore();
    }

    // Request persistent browser storage quota so mobile OS never clears data!
    if (global.navigator && global.navigator.storage && global.navigator.storage.persist) {
      global.navigator.storage.persist().catch(() => {});
    }

    return getState();
  }

  // Hydrate & recover from IndexedDB if localStorage was ever cleared by OS
  function hydrateFromIndexedDB(onRecovered) {
    return readIdbMirror().then((idbStore) => {
      if (!idbStore || !idbStore.users) return false;
      if (!rootStore) load();
      let changed = false;
      Object.keys(idbStore.users).forEach((uid) => {
        const idbUser = sanitizeUserState(idbStore.users[uid], uid);
        const curUser = rootStore.users[uid];
        if (!curUser) {
          rootStore.users[uid] = idbUser;
          changed = true;
        } else if (
          idbUser.stats.totalAnswered > curUser.stats.totalAnswered ||
          idbUser.stats.totalStars > curUser.stats.totalStars ||
          idbUser.badges.length > curUser.badges.length
        ) {
          rootStore.users[uid] = mergeUserStates(curUser, idbUser);
          changed = true;
        }
      });
      if (idbStore.activeUserId && rootStore.users[idbStore.activeUserId]) {
        const cur = rootStore.users[rootStore.activeUserId];
        const idbActive = rootStore.users[idbStore.activeUserId];
        if (cur.stats.totalAnswered === 0 && idbActive.stats.totalAnswered > 0) {
          rootStore.activeUserId = idbStore.activeUserId;
          changed = true;
        }
      }
      if (changed) {
        save(false);
        if (typeof onRecovered === 'function') onRecovered();
      }
      return changed;
    });
  }

  function save(triggerCloud = true) {
    if (!rootStore) return;
    // Strict KVKK respect: do NOT write to device or cloud before consent or in guest mode!
    if (guestModeOnly || !getConsent().accepted) return;
    const active = rootStore.users[rootStore.activeUserId];
    if (active) active.updatedAt = Date.now();
    try {
      const serialized = JSON.stringify(rootStore);
      global.localStorage.setItem(STORE_KEY_V2, serialized);
    } catch (e) {
      console.warn('LocalStorage write error:', e);
    }
    writeIdbMirror(rootStore);
    if (triggerCloud && getConsent().cloudConsent && App.Cloud && App.Cloud.scheduleAutoSync) {
      App.Cloud.scheduleAutoSync();
    }
  }

  // Flush safely on tab hide or reload
  if (global.addEventListener) {
    global.addEventListener('pagehide', () => save(false));
    global.document &&
      global.document.addEventListener('visibilitychange', () => {
        if (global.document.visibilityState === 'hidden') save(false);
      });
  }

  function refreshStreakIntegrity(s) {
    if (!s) return;
    const today = getTodayKey();
    const yesterday = getDateKeyOffset(1);
    if (s.stats.dailyProgressDate !== today) {
      s.stats.dailyProgressDate = today;
      s.stats.dailyProgressCount = (s.dailyLogs && s.dailyLogs[today] && s.dailyLogs[today].solved) || 0;
    }
    if (
      s.stats.lastActiveDate &&
      s.stats.lastActiveDate !== today &&
      s.stats.lastActiveDate !== yesterday
    ) {
      s.stats.streak = 0;
    }
  }

  function getRootStore() {
    if (!rootStore) load();
    return rootStore;
  }

  function getState() {
    const root = getRootStore();
    let s = root.users[root.activeUserId];
    if (!s) {
      s = createDefaultUserState();
      root.users[s.userId] = s;
      root.activeUserId = s.userId;
    }
    refreshStreakIntegrity(s);
    return s;
  }

  function getAllUsers() {
    const root = getRootStore();
    return Object.values(root.users);
  }

  function switchUser(userId) {
    const root = getRootStore();
    if (!root.users[userId]) return null;
    root.activeUserId = userId;
    save(false);
    return getState();
  }

  function createOrUpdateUser({ username, name, pin, grade, avatar, theme, isCloudAccount }) {
    const root = getRootStore();
    const norm = normalizeUsername(username || name) || `ogrenci_${Date.now()}`;
    if (root.users[norm]) {
      const existing = root.users[norm];
      if (name) existing.profile.name = name;
      if (pin) existing.pin = pin;
      if (grade) setGradeOnState(existing, Number(grade));
      if (avatar) existing.profile.avatar = avatar;
      if (theme && App.THEMES[theme]) existing.profile.theme = theme;
      if (isCloudAccount) existing.isCloudAccount = true;
      root.activeUserId = norm;
      save(true);
      return existing;
    }
    const fresh = createDefaultUserState({
      userId: norm,
      username: norm,
      pin: pin || '',
      name: name || username || 'Küçük Kaşif',
      grade: Number(grade) || 1,
      avatar: avatar || '👨‍🚀',
      theme: theme || 'space',
      isCloudAccount: Boolean(isCloudAccount),
    });
    root.users[norm] = fresh;
    root.activeUserId = norm;
    save(true);
    return fresh;
  }

  function replaceActiveUserWithMerged(remoteState) {
    const root = getRootStore();
    const uid = remoteState.userId || root.activeUserId;
    const existing = root.users[uid];
    root.users[uid] = existing ? mergeUserStates(existing, remoteState) : sanitizeUserState(remoteState, uid);
    root.users[uid].isCloudAccount = true;
    root.activeUserId = uid;
    save(false);
    return root.users[uid];
  }

  function getCloudUrl() {
    return (getRootStore().cloudUrl || App.DEFAULT_CLOUD_URL || '').trim();
  }

  function setCloudUrl(url) {
    getRootStore().cloudUrl = String(url || '').trim();
    save(false);
  }

  // --- Progress Recording ---
  function ensureTodayLog(s) {
    const today = getTodayKey();
    if (!s.dailyLogs) s.dailyLogs = {};
    if (!s.dailyLogs[today]) {
      s.dailyLogs[today] = {
        solved: 0,
        correct: 0,
        timeMs: 0,
        completedDaily: false,
        domains: {},
      };
    }
    return s.dailyLogs[today];
  }

  function recordAnswer(domainId, isCorrect, timeMs) {
    const s = getState();
    const d = s.domains[domainId];
    if (!d) return [];
    const safeTime = Math.min(Math.max(timeMs || 1000, 500), 120000);

    d.attempts += 1;
    if (isCorrect) d.correct += 1;
    d.totalTimeMs += safeTime;
    d.lastPlayed = Date.now();

    s.stats.totalAnswered += 1;
    if (isCorrect) {
      s.stats.totalCorrect += 1;
      // Incremental star every 3 correct answers so effort is visibly rewarded right away!
      if (s.stats.totalCorrect % 3 === 0) {
        s.stats.totalStars += 1;
      }
    }

    const today = getTodayKey();
    s.stats.dailyProgressDate = today;
    s.stats.dailyProgressCount = (s.stats.dailyProgressCount || 0) + 1;

    const log = ensureTodayLog(s);
    log.solved += 1;
    if (isCorrect) log.correct += 1;
    log.timeMs += safeTime;
    if (!log.domains[domainId]) log.domains[domainId] = { solved: 0, correct: 0 };
    log.domains[domainId].solved += 1;
    if (isCorrect) log.domains[domainId].correct += 1;

    const newBadges = checkBadges();
    save(true);
    return newBadges;
  }

  function recordLevelResult(domainId, level, correctCount, totalCount) {
    const s = getState();
    const d = s.domains[domainId];
    if (!d) return { earnedStars: 0, unlockedNext: false, newBadges: [] };

    const ratio = totalCount > 0 ? correctCount / totalCount : 0;
    let stars = 0;
    if (ratio >= 0.99) stars = 3;
    else if (ratio >= 0.79) stars = 2;
    else if (ratio >= 0.59) stars = 1;

    const prevBest = d.bestStars[level] || 0;
    const delta = Math.max(0, stars - prevBest);
    if (stars > prevBest) d.bestStars[level] = stars;
    s.stats.totalStars += delta > 0 ? delta : stars > 0 ? 1 : 0;

    let unlockedNext = false;
    if (stars >= 2 && level >= d.unlockedLevel && level < App.MAX_LEVEL) {
      d.unlockedLevel = level + 1;
      unlockedNext = true;
    }

    const newBadges = [];
    if (stars > 0 && !s.badges.includes('first_mission')) {
      s.badges.push('first_mission');
      newBadges.push('first_mission');
    }
    if (correctCount === totalCount && totalCount >= 5 && !s.badges.includes('perfect_round')) {
      s.badges.push('perfect_round');
      newBadges.push('perfect_round');
    }
    newBadges.push(...checkBadges());
    save(true);
    return { earnedStars: stars, unlockedNext, newBadges };
  }

  function completeDailyMission(correctCount, totalCount) {
    const s = getState();
    const today = getTodayKey();
    const yesterday = getDateKeyOffset(1);
    const log = ensureTodayLog(s);
    log.completedDaily = true;

    const alreadyDoneToday = s.stats.dailyCompletedDates.includes(today);
    if (!alreadyDoneToday) {
      s.stats.dailyCompletedDates.push(today);
      if (s.stats.lastActiveDate === yesterday) {
        s.stats.streak += 1;
      } else if (s.stats.lastActiveDate !== today) {
        s.stats.streak = 1;
      }
      s.stats.lastActiveDate = today;
      if (s.stats.streak > s.stats.bestStreak) {
        s.stats.bestStreak = s.stats.streak;
      }
    }

    const ratio = totalCount > 0 ? correctCount / totalCount : 0;
    const bonusStars = alreadyDoneToday ? 2 : ratio >= 0.8 ? 5 : 3;
    s.stats.totalStars += bonusStars;

    const newBadges = [];
    if (!s.badges.includes('first_mission')) {
      s.badges.push('first_mission');
      newBadges.push('first_mission');
    }
    if (correctCount === totalCount && totalCount >= 5 && !s.badges.includes('perfect_round')) {
      s.badges.push('perfect_round');
      newBadges.push('perfect_round');
    }
    newBadges.push(...checkBadges());
    save(true);
    return { bonusStars, streak: s.stats.streak, alreadyDoneToday, newBadges };
  }

  function recordExamResult(examSummary) {
    const s = getState();
    s.stats.examsCompleted += 1;
    s.stats.totalStars += Math.max(2, Math.round((examSummary.score / Math.max(1, examSummary.total)) * 8));
    s.examHistory.unshift({
      ...examSummary,
      grade: s.profile.grade,
      date: new Date().toISOString(),
    });
    if (s.examHistory.length > 25) s.examHistory.length = 25;
    const newBadges = checkBadges();
    save(true);
    return newBadges;
  }

  function checkBadges() {
    const s = getState();
    const earned = [];
    const grant = (id) => {
      if (!s.badges.includes(id)) {
        s.badges.push(id);
        earned.push(id);
      }
    };

    if (s.stats.totalAnswered >= 1) grant('first_step');
    if (s.stats.streak >= 3) grant('streak_3');
    if (s.stats.streak >= 7) grant('streak_7');
    if (s.stats.totalCorrect >= 100) grant('hundred_club');
    if (s.stats.examsCompleted >= 1) grant('exam_hero');

    const playedGalaxies = new Set();
    App.DOMAINS.forEach((d) => {
      if (s.domains[d.id] && s.domains[d.id].attempts > 0) playedGalaxies.add(d.galaxy);
    });
    if (playedGalaxies.size >= 4) grant('all_galaxies');

    if ((s.domains.kisa_sureli_bellek && s.domains.kisa_sureli_bellek.correct || 0) >= 10) grant('memory_master');
    if (
      ((s.domains.kupler && s.domains.kupler.correct) || 0) +
      ((s.domains.perspektif && s.domains.perspektif.correct) || 0) +
      ((s.domains.kup_acilimi && s.domains.kup_acilimi.correct) || 0) >= 10
    ) {
      grant('cube_architect');
    }
    if (
      ((s.domains.sifreleme && s.domains.sifreleme.correct) || 0) +
      ((s.domains.algoritma && s.domains.algoritma.correct) || 0) +
      ((s.domains.terazi_denge && s.domains.terazi_denge.correct) || 0) >= 10
    ) {
      grant('cipher_hero');
    }
    if (((s.domains.saatler && s.domains.saatler.correct) || 0) >= 10) {
      grant('time_master');
    }
    if (((s.domains.resfebe && s.domains.resfebe.correct) || 0) >= 10) {
      grant('resfebe_master');
    }

    return earned;
  }

  function setGradeOnState(s, gradeNum) {
    const g = [1, 2, 3].includes(Number(gradeNum)) ? Number(gradeNum) : 1;
    const gConf = App.GRADES[g];
    s.profile.grade = g;
    s.settings.dailyGoalQuestions = gConf.dailyCount;
    // NON-DESTRUCTIVE: Only raise minimum unlocked levels, NEVER wipe stars or badges!
    App.DOMAINS.forEach((dom) => {
      if (s.domains[dom.id].unlockedLevel < gConf.startLevel) {
        s.domains[dom.id].unlockedLevel = gConf.startLevel;
      }
    });
  }

  function setGrade(gradeNum) {
    const s = getState();
    setGradeOnState(s, gradeNum);
    save(true);
    return s;
  }

  function setTheme(themeId) {
    if (!App.THEMES[themeId]) return;
    const s = getState();
    s.profile.theme = themeId;
    save(true);
    return s;
  }

  function setDifficultyMode(modeId) {
    if (!App.DIFFICULTY_MODES || !App.DIFFICULTY_MODES[modeId]) return;
    const s = getState();
    s.settings.difficultyMode = modeId;
    save(true);
    return s;
  }

  function getCurrentRank() {
    const stars = getState().stats.totalStars;
    let rank = App.RANKS[0];
    for (const r of App.RANKS) {
      if (stars >= r.minStars) rank = r;
    }
    return rank;
  }

  function getNextRank() {
    const stars = getState().stats.totalStars;
    for (const r of App.RANKS) {
      if (stars < r.minStars) return r;
    }
    return null;
  }

  function getDomainAccuracy(domainId) {
    const d = getState().domains[domainId];
    if (!d || d.attempts === 0) return null;
    return Math.round((d.correct / d.attempts) * 100);
  }

  function getDomainAvgSec(domainId) {
    const d = getState().domains[domainId];
    if (!d || d.attempts === 0) return null;
    return (d.totalTimeMs / d.attempts / 1000).toFixed(1);
  }

  function getRecommendedLevel(domainId) {
    const s = getState();
    const d = s.domains[domainId];
    const gConf = App.GRADES[s.profile.grade] || App.GRADES[1];
    const base = Math.max(d ? d.unlockedLevel : 1, gConf.startLevel);
    if (!d || d.attempts < 3) return Math.min(base, App.MAX_LEVEL);
    const acc = d.correct / d.attempts;
    if (acc < 0.5 && base > gConf.startLevel) return base - 1;
    return Math.min(base, App.MAX_LEVEL);
  }

  function getWeakestDomains(limit = 3) {
    const s = getState();
    const list = App.DOMAINS.map((dom) => {
      const d = s.domains[dom.id];
      const acc = d.attempts > 0 ? d.correct / d.attempts : 0.45;
      const recencyPenalty = d.lastPlayed ? 0 : -0.15;
      return {
        domain: dom,
        score: acc + recencyPenalty,
        attempts: d.attempts,
        accuracy: d.attempts > 0 ? Math.round(acc * 100) : null,
      };
    });
    list.sort((a, b) => a.score - b.score || a.attempts - b.attempts);
    return list.slice(0, limit);
  }

  function getLastNDaysLogs(n = 14) {
    const s = getState();
    const out = [];
    const dayShort = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = getDateKeyOffset(i);
      const entry = (s.dailyLogs && s.dailyLogs[key]) || { solved: 0, correct: 0, timeMs: 0, completedDaily: false };
      out.push({
        date: key,
        dayLabel: `${d.getDate()}/${d.getMonth() + 1}`,
        weekday: dayShort[d.getDay()],
        solved: entry.solved || 0,
        correct: entry.correct || 0,
        timeMin: Math.round((entry.timeMs || 0) / 60000),
        completedDaily: Boolean(entry.completedDaily || s.stats.dailyCompletedDates.includes(key)),
      });
    }
    return out;
  }

  function resetActiveUser() {
    const root = getRootStore();
    const cur = getState();
    const fresh = createDefaultUserState({
      userId: cur.userId,
      username: cur.username,
      pin: cur.pin,
      name: cur.profile.name,
      avatar: cur.profile.avatar,
      grade: cur.profile.grade,
      theme: cur.profile.theme,
      isCloudAccount: cur.isCloudAccount,
    });
    root.users[cur.userId] = fresh;
    save(true);
    return fresh;
  }

  function exportJSON() {
    return JSON.stringify(getState(), null, 2);
  }

  function importJSON(jsonText) {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object' || !parsed.domains) {
      throw new Error('Geçersiz yedek dosyası');
    }
    const root = getRootStore();
    const cur = getState();
    root.users[cur.userId] = sanitizeUserState({ ...parsed, userId: cur.userId }, cur.userId);
    save(true);
    return getState();
  }

  App.Storage = {
    load,
    hydrateFromIndexedDB,
    save,
    getConsent,
    hasDecidedConsent,
    acceptConsent,
    enableGuestMode,
    revokeConsentAndWipe,
    getRootStore,
    getState,
    getAllUsers,
    switchUser,
    createOrUpdateUser,
    replaceActiveUserWithMerged,
    mergeUserStates,
    normalizeUsername,
    getCloudUrl,
    setCloudUrl,
    getTodayKey,
    getDateKeyOffset,
    recordAnswer,
    recordLevelResult,
    completeDailyMission,
    recordExamResult,
    setGrade,
    setTheme,
    setDifficultyMode,
    getCurrentRank,
    getNextRank,
    getDomainAccuracy,
    getDomainAvgSec,
    getRecommendedLevel,
    getWeakestDomains,
    getLastNDaysLogs,
    resetAll: resetActiveUser,
    exportJSON,
    importJSON,
  };
})(window);
