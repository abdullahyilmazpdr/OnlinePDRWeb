/* ============================================================
   BİLSEM Zeka Akademisi — Free Google Sheets Cloud Sync Client
   Works seamlessly with Google Apps Script Web App (Zero CORS issues!)
   ============================================================ */
(function (global) {
  'use strict';

  const App = (global.BilsemApp = global.BilsemApp || {});

  let syncTimer = null;
  let lastSyncStatus = 'local'; // 'local' | 'syncing' | 'synced' | 'error'
  let lastSyncTime = null;
  const listeners = [];

  function notifyStatus(status) {
    lastSyncStatus = status;
    if (status === 'synced') lastSyncTime = Date.now();
    listeners.forEach((fn) => {
      try { fn(status, lastSyncTime); } catch (e) {}
    });
  }

  function onStatusChange(fn) {
    listeners.push(fn);
  }

  function getStatus() {
    return { status: lastSyncStatus, lastSyncTime, configured: Boolean(App.Storage.getCloudUrl()) };
  }

  async function callGas(payload) {
    const url = App.Storage.getCloudUrl();
    if (!url) {
      throw new Error('Bulut adresi (Google Apps Script URL) henüz ayarlanmamış.');
    }
    // Use text/plain to avoid CORS preflight OPTIONS on Google Apps Script Web Apps!
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      throw new Error(`Sunucu yanıt hatası (${res.status})`);
    }
    const data = await res.json();
    if (!data || data.ok === false) {
      throw new Error((data && data.error) || 'Bulut işlemi başarısız oldu.');
    }
    return data;
  }

  // Register new student account in Google Sheets
  async function registerAccount({ username, pin, name, grade, avatar, theme }) {
    const norm = App.Storage.normalizeUsername(username);
    if (!norm || norm.length < 3) throw new Error('Kullanıcı adı en az 3 harf/rakam olmalıdır.');
    if (!/^\d{4}$/.test(String(pin || ''))) throw new Error('Şifre (PIN) 4 rakamdan oluşmalıdır.');

    const localState = App.Storage.createOrUpdateUser({
      username: norm,
      pin: String(pin),
      name: name || username,
      grade,
      avatar,
      theme,
      isCloudAccount: true,
    });

    if (!App.Storage.getCloudUrl()) {
      notifyStatus('local');
      return { mode: 'local', state: localState };
    }

    notifyStatus('syncing');
    try {
      const resp = await callGas({
        action: 'register',
        username: norm,
        pin: String(pin),
        state: localState,
      });
      if (resp.state) {
        App.Storage.replaceActiveUserWithMerged(resp.state);
      }
      notifyStatus('synced');
      return { mode: 'cloud', state: App.Storage.getState() };
    } catch (err) {
      notifyStatus('error');
      throw err;
    }
  }

  // Login from ANY device (phone, tablet, PC) and restore full progress!
  async function loginAccount({ username, pin }) {
    const norm = App.Storage.normalizeUsername(username);
    if (!norm) throw new Error('Lütfen kullanıcı adını girin.');
    if (!/^\d{4}$/.test(String(pin || ''))) throw new Error('Lütfen 4 haneli şifreyi girin.');

    // Check local first if cloud URL not configured
    const url = App.Storage.getCloudUrl();
    if (!url) {
      const users = App.Storage.getAllUsers();
      const found = users.find((u) => u.userId === norm && (!u.pin || u.pin === String(pin)));
      if (!found) {
        throw new Error('Bu cihazda böyle bir hesap bulunamadı. (Farklı cihazdan giriş için Bulut bağlantısı gerekir.)');
      }
      App.Storage.switchUser(found.userId);
      notifyStatus('local');
      return { mode: 'local', state: App.Storage.getState() };
    }

    notifyStatus('syncing');
    try {
      const resp = await callGas({
        action: 'login',
        username: norm,
        pin: String(pin),
      });
      if (!resp.state) throw new Error('Hesap verisi okunamadı.');
      const merged = App.Storage.replaceActiveUserWithMerged({
        ...resp.state,
        userId: norm,
        username: norm,
        pin: String(pin),
        isCloudAccount: true,
      });
      notifyStatus('synced');
      return { mode: 'cloud', state: merged };
    } catch (err) {
      notifyStatus('error');
      throw err;
    }
  }

  // Sync current active cloud account silently in background
  async function syncNow() {
    const url = App.Storage.getCloudUrl();
    const s = App.Storage.getState();
    if (!url || !s.isCloudAccount || !s.username || !s.pin) {
      notifyStatus('local');
      return false;
    }
    notifyStatus('syncing');
    try {
      const weakest = App.Storage.getWeakestDomains(3).map((w) => w.domain.name).join(', ');
      const todayKey = App.Storage.getTodayKey();
      const todayLog = (s.dailyLogs && s.dailyLogs[todayKey]) || { solved: 0, correct: 0, timeMs: 0 };

      const resp = await callGas({
        action: 'sync',
        username: s.username,
        pin: s.pin,
        state: s,
        summary: {
          name: s.profile.name,
          grade: s.profile.grade,
          totalAnswered: s.stats.totalAnswered,
          totalCorrect: s.stats.totalCorrect,
          accuracy: s.stats.totalAnswered > 0 ? Math.round((s.stats.totalCorrect / s.stats.totalAnswered) * 100) : 0,
          stars: s.stats.totalStars,
          streak: s.stats.streak,
          badgesCount: s.badges.length,
          weakest,
          todayDate: todayKey,
          todaySolved: todayLog.solved || 0,
          todayCorrect: todayLog.correct || 0,
        },
      });
      if (resp.state) {
        App.Storage.replaceActiveUserWithMerged(resp.state);
      }
      notifyStatus('synced');
      return true;
    } catch (err) {
      console.warn('Cloud sync deferred (will retry):', err.message);
      notifyStatus('error');
      return false;
    }
  }

  function scheduleAutoSync() {
    const url = App.Storage.getCloudUrl();
    const s = App.Storage.getState();
    if (!url || !s.isCloudAccount || !s.username || !s.pin) return;
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      syncNow();
    }, 1800);
  }

  async function testConnection(customUrl) {
    const target = String(customUrl || App.Storage.getCloudUrl() || '').trim();
    if (!target) throw new Error('Lütfen geçerli bir Google Apps Script Web App URL girin.');
    const res = await fetch(target, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'ping' }),
    });
    const data = await res.json();
    if (!data || !data.ok) throw new Error('Bağlantı doğrulanamadı.');
    return data;
  }

  App.Cloud = {
    registerAccount,
    loginAccount,
    syncNow,
    scheduleAutoSync,
    testConnection,
    getStatus,
    onStatusChange,
  };
})(window);
