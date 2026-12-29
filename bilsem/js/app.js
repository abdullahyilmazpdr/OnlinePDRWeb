/* ============================================================
   BİLSEM Zeka Akademisi (onlinepdr.com) — Main Interactive App
   Supports: Grades 1-3, 3 Themes, Multi-User Accounts, PWA Install,
             Dual Local Storage + Google Sheets Cloud Sync
   ============================================================ */
(function (global) {
  'use strict';

  const App = (global.BilsemApp = global.BilsemApp || {});
  const LETTERS = ['A', 'B', 'C', 'D'];

  let currentView = 'home';
  let selectedGalaxy = 'all';
  let activeSession = null;
  let rehearsalState = null;
  let memoryTimerId = null;
  let examTimerId = null;
  let perQuestionTimerId = null;
  let demoTimeoutIds = [];
  let parentUnlocked = false;
  let deferredInstallPrompt = null;
  let modalLocked = false;

  const $ = (id) => document.getElementById(id);

  // =========================================================================
  // Initialization, PWA Registration, KVKK Consent & Theme Application
  // =========================================================================
  function init() {
    App.Storage.load();
    applyTheme(App.Storage.getState().profile.theme);
    createAmbiance();
    setupPWA();
    bindTopbarEvents();
    bindMobileNavEvents();
    bindKeyboardShortcuts();
    refreshTopbar();
    renderHome();

    // KVKK First-Launch Parental Consent Check
    if (!App.Storage.hasDecidedConsent()) {
      openKvkkConsentModal();
    } else if (App.Storage.getConsent().accepted) {
      // Recover automatically from IndexedDB mirror if localStorage was cleared by OS
      App.Storage.hydrateFromIndexedDB(() => {
        applyTheme(App.Storage.getState().profile.theme);
        refreshTopbar();
        if (currentView === 'home') renderHome();
      });
    }

    // Listen to cloud sync indicator changes
    if (App.Cloud) {
      App.Cloud.onStatusChange(() => refreshTopbar());
      // Silently pull latest cloud state if user has active cloud account & cloud consent
      const s = App.Storage.getState();
      if (App.Storage.getConsent().cloudConsent && s.isCloudAccount && s.username && s.pin && App.Storage.getCloudUrl()) {
        App.Cloud.loginAccount({ username: s.username, pin: s.pin })
          .then(() => {
            applyTheme(App.Storage.getState().profile.theme);
            refreshTopbar();
            if (currentView === 'home') renderHome();
          })
          .catch(() => {});
      }
    }
  }

  function isStandaloneApp() {
    return Boolean(
      (global.matchMedia && global.matchMedia('(display-mode: standalone)').matches) ||
      global.navigator.standalone === true
    );
  }

  function setupPWA() {
    // Register offline Service Worker on http/https origins (skip cleanly on file://)
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    global.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      updateInstallButtonVisibility();
    });

    global.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      updateInstallButtonVisibility();
      showToast('🎉 Uygulama ana ekranına kuruldu!');
    });

    updateInstallButtonVisibility();
  }

  function updateInstallButtonVisibility() {
    const btn = $('btn-install-app');
    if (!btn) return;
    if (isStandaloneApp()) {
      btn.classList.add('hidden');
    } else {
      btn.classList.remove('hidden');
    }
  }

  async function triggerAppInstall() {
    App.Audio.playClick();
    if (deferredInstallPrompt) {
      try {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
          deferredInstallPrompt = null;
          updateInstallButtonVisibility();
          return;
        }
      } catch (e) {}
    }

    const ua = navigator.userAgent || '';
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

    openModal(`
      <h3 style="margin:0 0 8px">📲 Telefonuna Mobil Uygulama Olarak İndir</h3>
      <p style="margin:0 0 14px;color:var(--text-muted);font-size:14px;line-height:1.45">
        <strong>BİLSEM Zeka Akademisi</strong>'ni uygulama mağazasına gerek kalmadan telefonun ana ekranına ekleyebilir, tam ekran gerçek bir mobil uygulama gibi internetsiz bile oynayabilirsin!
      </p>
      <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:16px">
        <div style="padding:12px;border-radius:12px;background:var(--bg-pill);border:1.5px solid ${isIOS ? '#10b981' : 'var(--border-card)'}">
          <strong>🍎 iPhone / iPad (Safari):</strong>
          <ol style="margin:6px 0 0;padding-left:18px;font-size:13.5px;line-height:1.5">
            <li>Safari alt menüsündeki <strong>Paylaş (⬆️)</strong> simgesine dokunun.</li>
            <li>Aşağı kaydırıp <strong>"Ana Ekrana Ekle" (➕)</strong> seçeneğine dokunun.</li>
            <li>Sağ üstten <strong>"Ekle"</strong> deyin — uygulama simgesi hemen oluşur!</li>
          </ol>
        </div>
        <div style="padding:12px;border-radius:12px;background:var(--bg-pill);border:1.5px solid ${!isIOS ? '#10b981' : 'var(--border-card)'}">
          <strong>🤖 Android (Chrome / Samsung İnternet):</strong>
          <ol style="margin:6px 0 0;padding-left:18px;font-size:13.5px;line-height:1.5">
            <li>Tarayıcının sağ üstündeki <strong>Üç Nokta (⋮)</strong> menüsüne dokunun.</li>
            <li><strong>"Uygulamayı yükle"</strong> veya <strong>"Ana ekrana ekle"</strong> seçeneğine basın.</li>
            <li><strong>"Yükle"</strong> onayı ile tam ekran mobil uygulama hazır!</li>
          </ol>
        </div>
      </div>
      <div style="display:flex;justify-content:flex-end">
        <button class="btn btn-primary btn-sm" id="m-inst-ok">Anladım 👍</button>
      </div>
    `);
    $('m-inst-ok').onclick = closeModal;
  }

  function applyTheme(themeId) {
    const t = App.THEMES[themeId] || App.THEMES.space;
    document.documentElement.setAttribute('data-theme', t.id);
    const meta = $('meta-theme-color');
    if (meta) meta.setAttribute('content', t.metaThemeColor);
    if ($('brand-icon')) $('brand-icon').textContent = t.icon;
    if ($('brand-title')) $('brand-title').textContent = t.brandTitle;
    if ($('icon-theme')) $('icon-theme').textContent = t.icon;
  }

  function createAmbiance() {
    const sf = $('starfield');
    if (!sf) return;
    let html = '';
    for (let i = 0; i < 60; i++) {
      const x = (Math.random() * 100).toFixed(2);
      const y = (Math.random() * 100).toFixed(2);
      const sz = (1.6 + Math.random() * 2.8).toFixed(1);
      const dur = (2.6 + Math.random() * 4.5).toFixed(1);
      html += `<span class="star-dot" style="left:${x}%;top:${y}%;width:${sz}px;height:${sz}px;--dur:${dur}s"></span>`;
    }
    sf.innerHTML = html;
  }

  function bindTopbarEvents() {
    $('btn-home').addEventListener('click', () => {
      App.Audio.playClick();
      leaveActiveSession(() => renderHome());
    });

    $('btn-quick-grade').addEventListener('click', () => {
      App.Audio.playClick();
      openGradeQuickModal();
    });

    $('btn-install-app').addEventListener('click', triggerAppInstall);

    $('btn-theme-cycle').addEventListener('click', () => {
      App.Audio.playClick();
      const s = App.Storage.getState();
      const idx = App.THEME_ORDER.indexOf(s.profile.theme);
      const nextId = App.THEME_ORDER[(idx + 1) % App.THEME_ORDER.length];
      App.Storage.setTheme(nextId);
      applyTheme(nextId);
      refreshTopbar();
      if (currentView === 'home') renderHome();
      else if (currentView === 'parent') renderParentDashboard();
      showToast(`${App.THEMES[nextId].icon} Tema: ${App.THEMES[nextId].name}`);
    });

    $('btn-account-switch').addEventListener('click', () => {
      App.Audio.playClick();
      openAccountModal();
    });

    $('btn-toggle-voice').addEventListener('click', () => {
      const s = App.Storage.getState();
      s.settings.voiceEnabled = !s.settings.voiceEnabled;
      App.Storage.save();
      if (!s.settings.voiceEnabled) App.Audio.stopSpeaking();
      App.Audio.playClick();
      refreshTopbar();
      showToast(s.settings.voiceEnabled ? '🗣️ Sesli anlatım açıldı' : '🔇 Sesli anlatım kapatıldı');
    });

    $('btn-toggle-sfx').addEventListener('click', () => {
      const s = App.Storage.getState();
      s.settings.sfxEnabled = !s.settings.sfxEnabled;
      App.Storage.save();
      if (s.settings.sfxEnabled) App.Audio.playClick();
      refreshTopbar();
      showToast(s.settings.sfxEnabled ? '🔊 Ses efektleri açıldı' : '🔇 Ses efektleri kapatıldı');
    });

    $('btn-parent').addEventListener('click', () => {
      App.Audio.playClick();
      if (parentUnlocked) {
        leaveActiveSession(() => renderParentDashboard());
      } else {
        openParentGate();
      }
    });

    $('modal-backdrop').addEventListener('click', (e) => {
      if (e.target === $('modal-backdrop') && !modalLocked) closeModal();
    });
  }

  function bindMobileNavEvents() {
    document.querySelectorAll('.mnav-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        App.Audio.playClick();
        const target = btn.dataset.mnav;
        if (target === 'home') {
          leaveActiveSession(() => renderHome());
        } else if (target === 'daily') {
          leaveActiveSession(() => startSession(App.Engine.generateDailyMission()));
        } else if (target === 'domains') {
          leaveActiveSession(() => {
            renderHome();
            setTimeout(() => {
              const el = $('domains-section');
              if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 50);
          });
        } else if (target === 'exam') {
          openExamPickerModal();
        } else if (target === 'parent') {
          if (parentUnlocked) leaveActiveSession(() => renderParentDashboard());
          else openParentGate();
        }
      });
    });
  }

  function setSeoGuideVisible(show) {
    const el = $('seo-bilsem-guide');
    if (el) el.classList.toggle('hidden-seo-guide', !show);
  }

  function setMobileNavState(activeKey, hideDuringPlay = false) {
    setSeoGuideVisible(activeKey === 'home' && !hideDuringPlay);
    const nav = $('mobile-bottom-nav');
    if (!nav) return;
    nav.classList.toggle('hidden-nav', Boolean(hideDuringPlay));
    document.querySelectorAll('.mnav-item').forEach((b) => {
      b.classList.toggle('active', b.dataset.mnav === activeKey);
    });
  }

  function bindKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
      if ((currentView !== 'play' && currentView !== 'rehearsal') || (!$('modal-backdrop').classList.contains('hidden'))) return;
      const key = e.key.toLowerCase();
      const map = { '1': 0, a: 0, '2': 1, b: 1, '3': 2, c: 2, '4': 3, d: 3 };
      if (key in map) {
        const btn =
          document.querySelector(`.option-btn[data-idx="${map[key]}"]`) ||
          document.querySelector(`.tablet-opt-card[data-idx="${map[key]}"]`);
        if (btn && !btn.disabled) btn.click();
      } else if (key === 'enter') {
        const confirmBtn = $('btn-tablet-confirm');
        if (confirmBtn && !confirmBtn.disabled) {
          confirmBtn.click();
          return;
        }
        const nextBtn = $('btn-next-q');
        if (nextBtn) nextBtn.click();
      }
    });
  }

  function refreshTopbar() {
    const s = App.Storage.getState();
    const rank = App.Storage.getCurrentRank();
    const gConf = App.GRADES[s.profile.grade] || App.GRADES[1];
    const cloudInfo = App.Cloud ? App.Cloud.getStatus() : { status: 'local' };
    const syncIcon = s.isCloudAccount && cloudInfo.configured ? (cloudInfo.status === 'synced' ? '☁️' : cloudInfo.status === 'syncing' ? '🔄' : '👤') : '👤';

    $('cadet-greeting').textContent = `${App.SITE_BRAND} · ${s.profile.avatar} ${s.profile.name}`;
    $('stat-grade').textContent = gConf.label;
    $('stat-streak').textContent = s.stats.streak;
    $('stat-stars').textContent = s.stats.totalStars;
    $('stat-rank-icon').textContent = rank.icon;
    $('stat-rank-name').textContent = rank.name;
    $('icon-cloud').textContent = syncIcon;

    const vBtn = $('btn-toggle-voice');
    vBtn.classList.toggle('muted', !s.settings.voiceEnabled);
    $('icon-voice').textContent = s.settings.voiceEnabled ? '🗣️' : '🤐';

    const sBtn = $('btn-toggle-sfx');
    sBtn.classList.toggle('muted', !s.settings.sfxEnabled);
    $('icon-sfx').textContent = s.settings.sfxEnabled ? '🔊' : '🔇';
  }

  function scheduleDemoStep(fn, delayMs) {
    const id = setTimeout(fn, delayMs);
    demoTimeoutIds.push(id);
    return id;
  }

  function clearTimers() {
    if (memoryTimerId) {
      clearInterval(memoryTimerId);
      memoryTimerId = null;
    }
    if (examTimerId) {
      clearInterval(examTimerId);
      examTimerId = null;
    }
    if (perQuestionTimerId) {
      clearInterval(perQuestionTimerId);
      perQuestionTimerId = null;
    }
    if (demoTimeoutIds.length) {
      demoTimeoutIds.forEach((id) => clearTimeout(id));
      demoTimeoutIds = [];
    }
    App.Audio.stopSpeaking();
  }

  function leaveActiveSession(callback) {
    if (currentView === 'play' && activeSession && !activeSession.finished) {
      openModal(`
        <h3 style="margin:0 0 10px">Görevden çıkmak istiyor musun?</h3>
        <p style="margin:0 0 18px;color:var(--text-muted);font-size:14.5px">Şimdiye kadar çözdüğün soruların hepsi kaydedildi! Yine de görevi bırakıp çıkmak istiyor musun?</p>
        <div style="display:flex;gap:10px;justify-content:flex-end">
          <button class="btn btn-ghost btn-sm" id="m-cancel">Devam Et</button>
          <button class="btn btn-amber btn-sm" id="m-leave">Evet, Çık</button>
        </div>
      `);
      $('m-cancel').onclick = closeModal;
      $('m-leave').onclick = () => {
        closeModal();
        clearTimers();
        App.Storage.save(true);
        activeSession = null;
        rehearsalState = null;
        callback();
      };
      return;
    }
    clearTimers();
    activeSession = null;
    rehearsalState = null;
    callback();
  }

  function showToast(msg) {
    const box = $('toast-container');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.3s ease';
      setTimeout(() => el.remove(), 320);
    }, 2800);
  }

  function openModal(html, locked = false) {
    modalLocked = Boolean(locked);
    $('modal-card').innerHTML = html;
    $('modal-backdrop').classList.remove('hidden');
  }

  function closeModal() {
    modalLocked = false;
    $('modal-backdrop').classList.add('hidden');
  }

  // =========================================================================
  // KVKK FIRST-LAUNCH CONSENT & FULL POLICY MODAL
  // =========================================================================
  function openKvkkConsentModal() {
    openModal(App.Legal.getConsentModalHtml(), true);
    const chkReq = $('kvkk-chk-required');
    const chkAnalytics = $('kvkk-chk-analytics');
    const chkCloud = $('kvkk-chk-cloud');
    const btnAccept = $('btn-kvkk-accept');

    chkReq.addEventListener('change', () => {
      btnAccept.disabled = !chkReq.checked;
    });

    btnAccept.onclick = () => {
      if (!chkReq.checked) return;
      App.Storage.acceptConsent({
        cloudConsent: Boolean(chkCloud && chkCloud.checked),
        analyticsConsent: Boolean(chkAnalytics && chkAnalytics.checked),
      });
      closeModal();
      refreshTopbar();
      renderHome();
      showToast('🛡️ KVKK onayı kaydedildi. İyi çalışmalar!');
    };

    $('btn-kvkk-read-full').onclick = () => {
      openPolicyModal('kvkk', true);
    };

    $('btn-kvkk-guest').onclick = () => {
      App.Storage.enableGuestMode();
      closeModal();
      renderHome();
      showToast('👁️ Misafir modu aktif — cihaza veri kaydedilmeyecek.');
    };
  }

  function openPolicyModal(tab = 'kvkk', returnToConsent = false) {
    const consent = App.Storage.getConsent();
    openModal(App.Legal.getFullPolicyModalHtml(tab, consent), returnToConsent);

    document.querySelectorAll('[data-ptab]').forEach((b) => {
      b.onclick = () => openPolicyModal(b.dataset.ptab, returnToConsent);
    });

    $('btn-policy-close').onclick = () => {
      if (returnToConsent && !App.Storage.hasDecidedConsent()) {
        openKvkkConsentModal();
      } else {
        closeModal();
      }
    };

    $('btn-policy-revoke').onclick = () => {
      App.Storage.revokeConsentAndWipe();
      applyTheme('space');
      refreshTopbar();
      renderHome();
      showToast('🗑️ Onay geri çekildi ve tüm cihaz verileri silindi.');
      openKvkkConsentModal();
    };
  }

  function renderFooterHtml() {
    return `
      <footer class="site-footer">
        <div class="footer-policy-links">
          <button type="button" class="footer-link-btn" data-open-policy="kvkk">🛡️ KVKK Aydınlatma Metni</button>
          <button type="button" class="footer-link-btn" data-open-policy="privacy">🔒 Gizlilik ve Depolama Politikası</button>
          <button type="button" class="footer-link-btn" data-open-policy="terms">📋 Kullanım Koşulları</button>
          <button type="button" class="footer-link-btn" id="btn-footer-consent">⚙️ Veri Onay Ayarları</button>
        </div>
        <div>
          <a href="https://onlinepdr.com/" target="_blank" rel="noopener" style="color:inherit;text-decoration:underline">OnlinePDR (${App.SITE_BRAND})</a> · BİLSEM Grup Tarama Sınavı Hazırlık Akademisi (1., 2. ve 3. Sınıf · ${App.DOMAINS.length} Zeka Alanı) · Çocuk Dostu Eğitim Platformu
        </div>
      </footer>
    `;
  }

  function bindFooterEvents() {
    document.querySelectorAll('[data-open-policy]').forEach((btn) => {
      btn.onclick = () => {
        App.Audio.playClick();
        openPolicyModal(btn.dataset.openPolicy, false);
      };
    });
    const cBtn = $('btn-footer-consent');
    if (cBtn) {
      cBtn.onclick = () => {
        App.Audio.playClick();
        if (App.Storage.getConsent().guestMode || !App.Storage.getConsent().accepted) {
          openKvkkConsentModal();
        } else {
          openPolicyModal('kvkk', false);
        }
      };
    }
  }

  function openGradeQuickModal() {
    const s = App.Storage.getState();
    openModal(`
      <h3 style="margin:0 0 8px">🎒 Sınıf Düzeyi Seç</h3>
      <p style="margin:0 0 14px;color:var(--text-muted);font-size:14px">Sınıf değiştirdiğinde kazandığın yıldızlar ve rozetler <strong>kesinlikle silinmez</strong>, sadece soru zorluğu sınıfına göre uyarlanır!</p>
      <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:14px">
        ${[1, 2, 3]
          .map((g) => {
            const c = App.GRADES[g];
            const active = s.profile.grade === g;
            return `
              <button class="theme-card-opt ${active ? 'active' : ''}" data-pick-grade="${g}">
                <div style="display:flex;justify-content:space-between;align-items:center">
                  <strong>🎒 ${c.label} (${c.ageLabel})</strong>
                  <span style="font-size:12px;font-weight:800;color:var(--text-accent)">${active ? 'Seçili ✓' : 'Seç'}</span>
                </div>
                <div style="font-size:12.5px;color:var(--text-muted);margin-top:4px">${c.desc}</div>
              </button>
            `;
          })
          .join('')}
      </div>
      <div style="display:flex;justify-content:flex-end">
        <button class="btn btn-ghost btn-sm" id="m-gr-close">Kapat</button>
      </div>
    `);
    $('m-gr-close').onclick = closeModal;
    document.querySelectorAll('[data-pick-grade]').forEach((b) => {
      b.onclick = () => {
        const g = Number(b.dataset.pickGrade);
        App.Storage.setGrade(g);
        closeModal();
        refreshTopbar();
        if (currentView === 'home') renderHome();
        else if (currentView === 'parent') renderParentDashboard();
        showToast(`🎒 ${App.GRADES[g].label} düzeyi aktif edildi!`);
      };
    });
  }

  function openExamPickerModal() {
    const gConf = App.GRADES[App.Storage.getState().profile.grade] || App.GRADES[1];
    openModal(`
      <h3 style="margin:0 0 8px">🎓 ${gConf.label} BİLSEM Sınav & Tablet Provası</h3>
      <p style="margin:0 0 14px;color:var(--text-muted);font-size:13.8px;line-height:1.45">
        <strong>3 Aşamalı Gerçek Tablet Sınav Provası</strong> ile önce örnek çözümleri ekrana dokunmadan izle, sonra tablet alıştırması yap ve gerçek sınav kurallarıyla (soru süreli, geri dönüşsüz) taramaya katıl!
      </p>
      <div style="display:flex;flex-direction:column;gap:10px">
        <button class="btn btn-amber" id="m-reh24" style="justify-content:flex-start;text-align:left">
          🖥️ 3 Aşamalı Gerçek Tablet Provası (Örnek İzle → Alıştırma → ${App.DOMAINS.length} Soru)
        </button>
        <button class="btn btn-emerald" id="m-reh30" style="justify-content:flex-start;text-align:left">
          🖥️ 3 Aşamalı Genişletilmiş Tablet Provası (Örnek → Alıştırma → 30 Soru)
        </button>
        <div style="height:1px;background:var(--border-subtle);margin:2px 0"></div>
        <button class="btn btn-cyan btn-sm" id="m-ex24">📋 Klasik ${App.DOMAINS.length} Alan Tarama Sınavı (Serbest Gezinmeli · ${gConf.grade === 1 ? '19' : '21'} dk)</button>
        <button class="btn btn-primary btn-sm" id="m-ex30">🏆 Klasik 30 Soru BİLSEM Denemesi (Serbest Gezinmeli · ${gConf.grade === 3 ? '25' : '22'} dk)</button>
        <button class="btn btn-ghost btn-sm" id="m-exclose">Vazgeç</button>
      </div>
    `);
    $('m-reh24').onclick = () => { closeModal(); leaveActiveSession(() => startTabletRehearsal('scan24')); };
    $('m-reh30').onclick = () => { closeModal(); leaveActiveSession(() => startTabletRehearsal('full30')); };
    $('m-ex24').onclick = () => { closeModal(); leaveActiveSession(() => startSession(App.Engine.generateExamSession('scan24'))); };
    $('m-ex30').onclick = () => { closeModal(); leaveActiveSession(() => startSession(App.Engine.generateExamSession('full30'))); };
    $('m-exclose').onclick = closeModal;
  }

  // =========================================================================
  // STUDENT ACCOUNT & CLOUD SYNC MODAL
  // =========================================================================
  function openAccountModal(activeTab = 'profiles') {
    const users = App.Storage.getAllUsers();
    const active = App.Storage.getState();
    const cloudConfigured = Boolean(App.Storage.getCloudUrl());

    const profilesHtml = users
      .map(
        (u) => `
        <div class="profile-row ${u.userId === active.userId ? 'active' : ''}" data-switch-uid="${escapeHtml(u.userId)}">
          <div style="display:flex;align-items:center;gap:10px">
            <span style="font-size:26px">${u.profile.avatar}</span>
            <div>
              <strong>${escapeHtml(u.profile.name)}</strong>
              <div style="font-size:12px;color:var(--text-muted)">${u.profile.grade}. Sınıf · ⭐ ${u.stats.totalStars} · ${u.stats.totalAnswered} soru ${u.isCloudAccount ? '· ☁️' : ''}</div>
            </div>
          </div>
          <span style="font-size:12.5px;font-weight:900;color:${u.userId === active.userId ? '#10b981' : 'var(--text-muted)'}">${
            u.userId === active.userId ? 'Aktif ✓' : 'Geç →'
          }</span>
        </div>
      `
      )
      .join('');

    let tabBody = '';
    if (activeTab === 'profiles') {
      tabBody = `
        <div class="profile-list">${profilesHtml}</div>
        <div style="padding:10px 12px;border-radius:12px;background:var(--bg-pill);font-size:12.5px;color:var(--text-muted);line-height:1.45">
          💾 Tüm ilerlemen bu cihazda <strong>çift katmanlı hafıza (LocalStorage + IndexedDB)</strong> ile kalıcı olarak saklanır.${
            cloudConfigured
              ? ' ☁️ Google E-Tablolar bulut kaydı <strong>AKTİF</strong>!'
              : ' Farklı telefon/bilgisayarlar arası eşitleme için Veli Paneli’nden ücretsiz Google E-Tablolar bağlantısı ekleyebilirsiniz.'
          }
        </div>
      `;
    } else if (activeTab === 'register') {
      tabBody = `
        <div style="display:flex;flex-direction:column;gap:10px">
          <div class="field-group">
            <label>Öğrenci Takma Adı / Rumuz (KVKK için soyad yazmayınız)</label>
            <input type="text" id="acc-name" class="field-input" placeholder="Örn: Emir veya UzayPilotu" maxlength="24"/>
          </div>
          <div class="field-group">
            <label>Kullanıcı Adı (Giriş için, boşluksuz)</label>
            <input type="text" id="acc-user" class="field-input" placeholder="Örn: emir2019" maxlength="20"/>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
            <div class="field-group">
              <label>4 Haneli Şifre (PIN)</label>
              <input type="password" inputmode="numeric" id="acc-pin" class="field-input" placeholder="1234" maxlength="4"/>
            </div>
            <div class="field-group">
              <label>Sınıfı</label>
              <select id="acc-grade" class="field-select">
                <option value="1">1. Sınıf (6-7 yaş)</option>
                <option value="2">2. Sınıf (7-8 yaş)</option>
                <option value="3">3. Sınıf (8-9 yaş)</option>
              </select>
            </div>
          </div>
          <button class="btn btn-emerald" id="btn-acc-register">✨ Öğrenci Hesabı Oluştur</button>
        </div>
      `;
    } else {
      tabBody = `
        <div style="display:flex;flex-direction:column;gap:10px">
          <p style="margin:0;font-size:13px;color:var(--text-muted)">Başka bir cihazda oluşturduğun hesabına giriş yap; tüm yıldızların, rozetlerin ve açık seviyelerin hemen gelsin!</p>
          <div class="field-group">
            <label>Kullanıcı Adı</label>
            <input type="text" id="login-user" class="field-input" placeholder="Örn: emir2019" maxlength="24"/>
          </div>
          <div class="field-group">
            <label>4 Haneli Şifre (PIN)</label>
            <input type="password" inputmode="numeric" id="login-pin" class="field-input" placeholder="1234" maxlength="4"/>
          </div>
          <button class="btn btn-primary" id="btn-acc-login">☁️ Giriş Yap ve İlerlemeyi Getir</button>
        </div>
      `;
    }

    openModal(`
      <h3 style="margin:0 0 12px">👤 Öğrenci Hesapları ve Bulut Kaydı</h3>
      <div style="display:flex;gap:6px;margin-bottom:14px;flex-wrap:wrap">
        <button class="seg-btn ${activeTab === 'profiles' ? 'active' : ''}" data-atab="profiles">Profiller (${users.length})</button>
        <button class="seg-btn ${activeTab === 'register' ? 'active' : ''}" data-atab="register">+ Yeni Öğrenci</button>
        <button class="seg-btn ${activeTab === 'login' ? 'active' : ''}" data-atab="login">☁️ Giriş Yap</button>
      </div>
      ${tabBody}
      <div style="display:flex;justify-content:flex-end;margin-top:14px">
        <button class="btn btn-ghost btn-sm" id="m-acc-close">Kapat</button>
      </div>
    `);

    $('m-acc-close').onclick = closeModal;
    document.querySelectorAll('[data-atab]').forEach((b) => {
      b.onclick = () => openAccountModal(b.dataset.atab);
    });

    document.querySelectorAll('[data-switch-uid]').forEach((row) => {
      row.onclick = () => {
        App.Storage.switchUser(row.dataset.switchUid);
        applyTheme(App.Storage.getState().profile.theme);
        closeModal();
        refreshTopbar();
        renderHome();
        showToast(`👤 ${App.Storage.getState().profile.name} profiline geçildi!`);
      };
    });

    const regBtn = $('btn-acc-register');
    if (regBtn) {
      regBtn.onclick = async () => {
        const name = $('acc-name').value.trim();
        const username = $('acc-user').value.trim() || name;
        const pin = $('acc-pin').value.trim();
        const grade = Number($('acc-grade').value);
        regBtn.disabled = true;
        regBtn.textContent = 'Kaydediliyor...';
        try {
          const res = await App.Cloud.registerAccount({
            username,
            pin,
            name: name || username,
            grade,
            avatar: App.AVATARS[Math.floor(Math.random() * App.AVATARS.length)],
            theme: App.Storage.getState().profile.theme,
          });
          applyTheme(res.state.profile.theme);
          closeModal();
          refreshTopbar();
          renderHome();
          showToast(res.mode === 'cloud' ? '☁️ Hesap bulutta oluşturuldu!' : '✅ Yeni öğrenci profili oluşturuldu!');
        } catch (err) {
          showToast('❌ ' + err.message);
          regBtn.disabled = false;
          regBtn.textContent = '✨ Öğrenci Hesabı Oluştur';
        }
      };
    }

    const logBtn = $('btn-acc-login');
    if (logBtn) {
      logBtn.onclick = async () => {
        const username = $('login-user').value.trim();
        const pin = $('login-pin').value.trim();
        logBtn.disabled = true;
        logBtn.textContent = 'Bağlanıyor...';
        try {
          const res = await App.Cloud.loginAccount({ username, pin });
          applyTheme(res.state.profile.theme);
          closeModal();
          refreshTopbar();
          renderHome();
          showToast(`🎉 Hoş geldin ${res.state.profile.name}! İlerlemen yüklendi.`);
        } catch (err) {
          showToast('❌ ' + err.message);
          logBtn.disabled = false;
          logBtn.textContent = '☁️ Giriş Yap ve İlerlemeyi Getir';
        }
      };
    }
  }

  // =========================================================================
  // VIEW 1: HOME SCREEN
  // =========================================================================
  function renderHome() {
    currentView = 'home';
    clearTimers();
    setMobileNavState('home', false);
    refreshTopbar();

    const root = App.Storage.getRootStore();
    const s = App.Storage.getState();
    const theme = App.THEMES[s.profile.theme] || App.THEMES.space;
    const gConf = App.GRADES[s.profile.grade] || App.GRADES[1];
    const today = App.Storage.getTodayKey();
    const dailyDone = s.stats.dailyCompletedDates.includes(today);
    const rank = App.Storage.getCurrentRank();
    const nextRank = App.Storage.getNextRank();
    const rankPct = nextRank
      ? Math.min(100, Math.round(((s.stats.totalStars - rank.minStars) / (nextRank.minStars - rank.minStars)) * 100))
      : 100;

    // Weekly calendar chips
    const dayNames = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
    const weekHtml = [];
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date();
      d.setDate(d.getDate() - offset);
      const key = App.Storage.getDateKeyOffset(offset);
      const isDone = s.stats.dailyCompletedDates.includes(key);
      const isToday = key === today;
      weekHtml.push(`
        <div class="day-chip ${isDone ? 'done' : ''} ${isToday ? 'today' : ''}">
          <span>${dayNames[d.getDay()]}</span>
          <span class="day-mark">${isDone ? '⭐' : isToday ? theme.icon : '·'}</span>
        </div>
      `);
    }

    const filteredDomains =
      selectedGalaxy === 'all'
        ? App.DOMAINS
        : App.DOMAINS.filter((d) => d.galaxy === selectedGalaxy);

    const planetsHtml = filteredDomains
      .map((dom) => {
        const dState = s.domains[dom.id];
        const acc = App.Storage.getDomainAccuracy(dom.id);
        const earnedStars = Object.values(dState.bestStars || {}).reduce((a, b) => a + b, 0);
        return `
          <div class="planet-card" style="--planet-color:${dom.color}" data-domain="${dom.id}">
            <div class="planet-top">
              <div class="planet-orb">${dom.icon}</div>
              <span class="planet-lvl-badge">Seviye ${dState.unlockedLevel}/${App.MAX_LEVEL}</span>
            </div>
            <h4 class="planet-name">${dom.name}${dom.isNew ? '<span class="new-tag">YENİ</span>' : ''}</h4>
            <p class="planet-sub">${dom.shortDesc}</p>
            <div class="planet-footer">
              <span>⭐ ${earnedStars}/${App.MAX_LEVEL * 3}</span>
              <span>${acc !== null ? `%${acc} Başarı` : 'Başla →'}</span>
            </div>
          </div>
        `;
      })
      .join('');

    const badgesHtml = App.BADGES.map((b) => {
      const unlocked = s.badges.includes(b.id);
      return `
        <div class="badge-card ${unlocked ? '' : 'locked'}">
          <div class="badge-ico">${b.icon}</div>
          <div class="badge-info">
            <h4>${b.name}</h4>
            <p>${b.desc}</p>
          </div>
        </div>
      `;
    }).join('');

    const showPwaBanner = !isStandaloneApp() && !root.pwaBannerDismissed;
    const isGuest = App.Storage.getConsent().guestMode;

    $('main-container').innerHTML = `
      ${
        isGuest
          ? `<div class="guest-banner">
               <span>👁️ <strong>Misafir Modu:</strong> KVKK tercihiniz gereği cihaza veri kaydedilmiyor. İlerlemeyi saklamak için onay verebilirsiniz.</span>
               <button class="btn btn-emerald btn-sm" id="btn-guest-enable-save">✅ Kaydetmeyi Aç</button>
             </div>`
          : ''
      }
      ${
        showPwaBanner
          ? `<div class="pwa-banner" id="pwa-promo-banner">
               <div class="pwa-banner-left">
                 <span style="font-size:30px">📱</span>
                 <div>
                   <strong>Telefonuna Mobil Uygulama Olarak İndir!</strong>
                   <span>Ana ekrana ekle, tam ekran uygulama hissiyle internetsiz bile her gün oyna.</span>
                 </div>
               </div>
               <div style="display:flex;gap:8px;align-items:center">
                 <button class="btn btn-emerald btn-sm" id="btn-banner-install">📲 Uygulamayı İndir</button>
                 <button class="btn btn-ghost btn-sm" id="btn-banner-dismiss" title="Gizle">✕</button>
               </div>
             </div>`
          : ''
      }

      <div class="quick-controls-bar">
        <div class="segmented-group">
          <span class="seg-label">🎒 Sınıf:</span>
          ${[1, 2, 3]
            .map(
              (g) =>
                `<button class="seg-btn ${s.profile.grade === g ? 'active' : ''}" data-home-grade="${g}">${g}. Sınıf</button>`
            )
            .join('')}
        </div>

        <div class="segmented-group">
          <span class="seg-label">🎚️ Zorluk:</span>
          ${(App.DIFFICULTY_ORDER || ['easy', 'normal', 'hard']).map((mid) => {
            const dm = App.DIFFICULTY_MODES[mid];
            const curMode = (s.settings && s.settings.difficultyMode) || 'normal';
            return `<button class="seg-btn ${curMode === mid ? 'active' : ''}" data-home-diff="${mid}" title="${escapeHtml(dm.desc)}">${dm.icon} ${dm.label}</button>`;
          }).join('')}
        </div>

        <div class="segmented-group">
          <span class="seg-label">🎨 Tema:</span>
          ${App.THEME_ORDER.map((tid) => {
            const th = App.THEMES[tid];
            return `<button class="seg-btn ${s.profile.theme === tid ? 'active' : ''}" data-home-theme="${tid}">${th.icon} ${th.shortName}</button>`;
          }).join('')}
        </div>
      </div>

      <section class="hero-card">
        <div>
          <div class="hero-badge-row">
            <span class="pill-tag">${s.profile.avatar} ${escapeHtml(s.profile.name)}</span>
            <span class="pill-tag">🎒 ${gConf.label} (${gConf.ageLabel})</span>
            ${
              s.settings && s.settings.difficultyMode && s.settings.difficultyMode !== 'normal' && App.DIFFICULTY_MODES[s.settings.difficultyMode]
                ? `<span class="pill-tag">${App.DIFFICULTY_MODES[s.settings.difficultyMode].icon} ${App.DIFFICULTY_MODES[s.settings.difficultyMode].label} Modu</span>`
                : ''
            }
            <span class="pill-tag">${rank.icon} ${rank.name}</span>
          </div>
          <h1 class="hero-title">${dailyDone ? 'Bugünün BİLSEM Görevi Tamamlandı! 🎉' : `Bugünkü ${gConf.label} BİLSEM Görevine Hazır mısın?`}</h1>
          <p class="hero-desc">
            ${
              dailyDone
                ? `Süper gidiyorsun! İstersen ${App.DOMAINS.length} alandan seçip seviye atlayabilir ya da gerçek BİLSEM deneme sınavına katılabilirsin.`
                : `Her gün sadece 10-15 dakika çalışarak gerçek BİLSEM sınavındaki ${App.DOMAINS.length} zeka alanının tamamında ustalaş! Bugün ${gConf.label} düzeyinde ${s.settings.dailyGoalQuestions} akıllı soru seni bekliyor.`
            }
          </p>
          <div class="hero-actions">
            <button class="btn btn-amber btn-lg" id="btn-start-daily">
              ${theme.icon} ${dailyDone ? 'Ekstra Günlük Antrenman' : 'Günlük Göreve Başla'}
            </button>
            <button class="btn btn-emerald btn-lg" id="btn-start-tablet-rehearsal">
              🖥️ Gerçek Tablet Sınav Provası
            </button>
            <button class="btn btn-cyan btn-lg" id="btn-open-exam-modal">
              🎓 Sınav Seçenekleri
            </button>
          </div>
        </div>

        <div class="daily-tracker-box">
          <div class="daily-tracker-header">
            <span>🔥 Haftalık Çalışma Takvimi</span>
            <span style="color:#fde047">${s.stats.streak} Gün Seri</span>
          </div>
          <div class="week-dots">${weekHtml.join('')}</div>
          <div style="display:flex;justify-content:space-between;font-size:12.5px;font-weight:700;margin-bottom:6px;opacity:0.95">
            <span>${nextRank ? `Sonraki Rütbe: ${nextRank.icon} ${nextRank.name}` : 'En Yüksek Rütbedesin! 👑'}</span>
            <span>⭐ ${s.stats.totalStars}${nextRank ? ' / ' + nextRank.minStars : ''}</span>
          </div>
          <div class="progress-bar-wrap">
            <div class="progress-bar-fill" style="width:${rankPct}%"></div>
          </div>
        </div>
      </section>

      <section class="mode-grid">
        <div class="mode-card rehearsal-highlight" id="card-tablet-rehearsal">
          <div class="mode-card-icon">🖥️</div>
          <div>
            <h3>Gerçek Tablet Sınav Provası</h3>
            <p>1. Örnekleri İzle → 2. Tablet Alıştırmaları → 3. Soru Süreli Tarama! Gerçek sınav kullanım alışkanlığı kazandırır.</p>
          </div>
          <span class="btn btn-emerald btn-sm" style="align-self:flex-start">3 Aşamalı Başla →</span>
        </div>

        <div class="mode-card" id="card-daily">
          <div class="mode-card-icon">🌟</div>
          <div>
            <h3>Günlük Akıllı Antrenman</h3>
            <p>${gConf.label} düzeyinde zayıf kaldığın alanları otomatik seçer, her gün taze karma görev sunar.</p>
          </div>
          <span class="btn btn-amber btn-sm" style="align-self:flex-start">Hemen Oyna →</span>
        </div>

        <div class="mode-card" id="card-exam-24">
          <div class="mode-card-icon">📋</div>
          <div>
            <h3>${App.DOMAINS.length} Alan Tarama Sınavı</h3>
            <p>${gConf.label} düzeyinde tüm ${App.DOMAINS.length} alandan 1’er soru ile eksiksiz seviye kontrolü.</p>
          </div>
          <span class="btn btn-cyan btn-sm" style="align-self:flex-start">${App.DOMAINS.length} Soru Başla →</span>
        </div>

        <div class="mode-card" id="card-exam-30">
          <div class="mode-card-icon">🏆</div>
          <div>
            <h3>Tam BİLSEM Denemesi</h3>
            <p>${gConf.label} düzeyi 30 soru! Sınav sonunda alan bazlı detaylı veli raporu.</p>
          </div>
          <span class="btn btn-primary btn-sm" style="align-self:flex-start">30 Soru Başla →</span>
        </div>
      </section>

      <div class="section-header" id="domains-section">
        <h2 class="section-title">${theme.mapTitle}</h2>
      </div>

      <div class="galaxy-tabs" id="galaxy-tabs">
        <button class="galaxy-tab ${selectedGalaxy === 'all' ? 'active' : ''}" data-gal="all">✨ Tümü (${App.DOMAINS.length})</button>
        ${App.GALAXIES.map(
          (g) =>
            `<button class="galaxy-tab ${selectedGalaxy === g.id ? 'active' : ''}" data-gal="${g.id}">${g.icon} ${g.name}</button>`
        ).join('')}
      </div>

      <section class="planets-grid" id="planets-grid">
        ${planetsHtml}
      </section>

      <div class="section-header" style="margin-top:32px">
        <h2 class="section-title">🏅 Başarı Rozetlerin (${s.badges.length}/${App.BADGES.length})</h2>
      </div>
      <section class="badges-grid">${badgesHtml}</section>

      ${renderFooterHtml()}
    `;

    bindFooterEvents();
    const gSaveBtn = $('btn-guest-enable-save');
    if (gSaveBtn) gSaveBtn.onclick = () => openKvkkConsentModal();

    // Bind home events
    const bInst = $('btn-banner-install');
    if (bInst) bInst.onclick = triggerAppInstall;
    const bDis = $('btn-banner-dismiss');
    if (bDis) {
      bDis.onclick = () => {
        root.pwaBannerDismissed = true;
        App.Storage.save(false);
        const ban = $('pwa-promo-banner');
        if (ban) ban.remove();
      };
    }

    document.querySelectorAll('[data-home-grade]').forEach((btn) => {
      btn.onclick = () => {
        App.Audio.playClick();
        const g = Number(btn.dataset.homeGrade);
        App.Storage.setGrade(g);
        refreshTopbar();
        renderHome();
        showToast(`🎒 ${App.GRADES[g].label} seçildi! (İlerlemen korundu)`);
      };
    });

    document.querySelectorAll('[data-home-diff]').forEach((btn) => {
      btn.onclick = () => {
        App.Audio.playClick();
        const mid = btn.dataset.homeDiff;
        App.Storage.setDifficultyMode(mid);
        renderHome();
        const dm = App.DIFFICULTY_MODES[mid];
        showToast(`${dm.icon} ${dm.label} zorluk modu aktif! (${dm.desc})`);
      };
    });

    document.querySelectorAll('[data-home-theme]').forEach((btn) => {
      btn.onclick = () => {
        App.Audio.playClick();
        const tid = btn.dataset.homeTheme;
        App.Storage.setTheme(tid);
        applyTheme(tid);
        renderHome();
        showToast(`${App.THEMES[tid].icon} ${App.THEMES[tid].name} teması aktif!`);
      };
    });

    $('btn-start-daily').onclick = () => { App.Audio.playClick(); startSession(App.Engine.generateDailyMission()); };
    $('btn-start-tablet-rehearsal').onclick = () => { App.Audio.playClick(); startTabletRehearsal('scan24'); };
    $('card-tablet-rehearsal').onclick = () => { App.Audio.playClick(); startTabletRehearsal('scan24'); };
    $('card-daily').onclick = () => { App.Audio.playClick(); startSession(App.Engine.generateDailyMission()); };
    $('card-exam-24').onclick = () => { App.Audio.playClick(); startSession(App.Engine.generateExamSession('scan24')); };
    $('card-exam-30').onclick = () => { App.Audio.playClick(); startSession(App.Engine.generateExamSession('full30')); };
    $('btn-open-exam-modal').onclick = () => { App.Audio.playClick(); openExamPickerModal(); };

    document.querySelectorAll('.galaxy-tab').forEach((btn) => {
      btn.onclick = () => {
        App.Audio.playClick();
        selectedGalaxy = btn.dataset.gal;
        renderHome();
      };
    });

    document.querySelectorAll('.planet-card').forEach((card) => {
      card.onclick = () => {
        App.Audio.playClick();
        renderLevelSelect(card.dataset.domain);
      };
    });
  }

  // =========================================================================
  // VIEW 2: LEVEL SELECT SCREEN (Levels 1 -> 10)
  // =========================================================================
  function renderLevelSelect(domainId) {
    currentView = 'levels';
    clearTimers();
    setMobileNavState('domains', false);
    const dom = App.DOMAIN_MAP[domainId];
    const s = App.Storage.getState();
    const dState = s.domains[domainId];
    const unlockAll = s.settings.allLevelsUnlocked;
    const acc = App.Storage.getDomainAccuracy(domainId);

    const gConf = App.GRADES[s.profile.grade] || App.GRADES[1];
    const tierName = (lvl) => {
      if (lvl <= 2) return `${gConf.label} Başlangıç`;
      if (lvl <= 5) return `${gConf.label} Kaşif`;
      if (lvl <= 8) return `${gConf.label} İleri`;
      return `${gConf.label} Şampiyon`;
    };

    const tilesHtml = [];
    for (let lvl = 1; lvl <= App.MAX_LEVEL; lvl++) {
      const isUnlocked = unlockAll || lvl <= dState.unlockedLevel;
      const isCurrent = lvl === dState.unlockedLevel;
      const stars = dState.bestStars[lvl] || 0;
      const starStr = [1, 2, 3].map((n) => (n <= stars ? '⭐' : '☆')).join('');
      tilesHtml.push(`
        <div class="level-tile ${isUnlocked ? '' : 'locked'} ${isCurrent ? 'current' : ''}" data-lvl="${lvl}" data-unlocked="${isUnlocked ? '1' : '0'}">
          <div style="font-size:22px">${isUnlocked ? dom.icon : '🔒'}</div>
          <div class="level-num">Seviye ${lvl}</div>
          <div class="level-tier">${tierName(lvl)}</div>
          <div class="level-stars">${isUnlocked ? starStr : 'Kilitli'}</div>
        </div>
      `);
    }

    $('main-container').innerHTML = `
      <div style="margin-bottom:14px">
        <button class="btn btn-ghost btn-sm" id="btn-back-home">← ${App.DOMAINS.length} Alana Dön</button>
      </div>

      <div class="level-header-card">
        <div style="display:flex;align-items:center;gap:14px">
          <div class="planet-orb" style="width:62px;height:62px;font-size:32px;--planet-color:${dom.color}">${dom.icon}</div>
          <div>
            <span class="planet-lvl-badge" style="display:inline-block;margin-bottom:5px">${dom.planetName}</span>
            <h1 style="margin:0 0 4px;font-size:24px;font-weight:900">${dom.name}</h1>
            <p style="margin:0;color:var(--text-muted);font-size:14.5px">${dom.shortDesc}</p>
          </div>
        </div>
        <div style="text-align:right">
          <div style="font-size:13.5px;color:var(--text-muted);font-weight:700">Çözülen Soru: <strong style="color:var(--text-main)">${dState.attempts}</strong></div>
          <div style="font-size:13.5px;color:var(--text-muted);font-weight:700">Başarı Oranı: <strong style="color:#10b981">${acc !== null ? '%' + acc : 'Henüz yok'}</strong></div>
          <button class="btn btn-amber btn-sm" style="margin-top:8px" id="btn-play-recommended">
            🚀 Seviye ${dState.unlockedLevel} Oyna
          </button>
        </div>
      </div>

      <div class="level-grid">${tilesHtml.join('')}</div>
    `;

    $('btn-back-home').onclick = () => { App.Audio.playClick(); renderHome(); };
    $('btn-play-recommended').onclick = () => {
      App.Audio.playClick();
      startSession(App.Engine.generateLevelSession(domainId, dState.unlockedLevel));
    };

    document.querySelectorAll('.level-tile').forEach((tile) => {
      tile.onclick = () => {
        if (tile.dataset.unlocked !== '1') {
          showToast('🔒 Önce bir önceki seviyede en az 2 yıldız kazanmalısın!');
          return;
        }
        App.Audio.playClick();
        startSession(App.Engine.generateLevelSession(domainId, Number(tile.dataset.lvl)));
      };
    });
  }

  // =========================================================================
  // 3 AŞAMALI GERÇEK TABLET SINAV PROVASI
  //   Aşama 1: Örnekleri İzleyelim (Dokunmadan animasyonlu el çözümü)
  //   Aşama 2: Tablet Alıştırmaları (Seç + Sıradaki Soru onay pratiği)
  //   Aşama 3: Tarama Uygulaması (Soru süreli, ✓/✗ işaretsiz, ileri yönlü)
  // =========================================================================
  function startTabletRehearsal(examType = 'scan24') {
    clearTimers();
    currentView = 'rehearsal';
    setMobileNavState('exam', true);
    const grade = App.Storage.getState().profile.grade || 1;
    rehearsalState = {
      examType,
      grade,
      stage: 'intro_demos',
      demos: App.MebPatterns ? App.MebPatterns.buildShowcaseDemos(grade) : [],
      demoIdx: 0,
      demoMemoryDone: false,
      warmups: App.MebPatterns ? App.MebPatterns.buildWarmupExercises(grade) : [],
      warmupIdx: 0,
      warmupMemoryDone: [false, false, false],
      pendingChoice: null,
    };
    renderRehearsalStage();
  }

  function startTabletScreening(examType = 'scan24') {
    const grade = App.Storage.getState().profile.grade || 1;
    const base = App.Engine.generateExamSession(examType);
    base.tabletExamFlow = true;
    base.perQuestionSec = grade === 1 ? 45 : 40;
    base.title = `${grade}. Sınıf Tablet Tarama Uygulaması (${base.questions.length} Soru)`;
    rehearsalState = null;
    startSession(base);
  }

  function renderRehearsalRibbon(stepNum) {
    const cls = (n) => (n < stepNum ? 'reh-step-chip done' : n === stepNum ? 'reh-step-chip active' : 'reh-step-chip');
    return `
      <div class="rehearsal-steps-ribbon">
        <div class="${cls(1)}">${stepNum > 1 ? '✓' : '①'} Örnekleri İzleyelim</div>
        <div class="${cls(2)}">${stepNum > 2 ? '✓' : '②'} Tablet Alıştırmaları</div>
        <div class="${cls(3)}">③ Tarama Uygulaması</div>
      </div>
    `;
  }

  function renderRehearsalStage() {
    clearTimers();
    if (!rehearsalState) return renderHome();
    const st = rehearsalState;
    const s = App.Storage.getState();

    if (st.stage === 'intro_demos') {
      const speech =
        'Merhaba, tarama uygulamasına hazır mısın? Uygulamaya başlamadan önce örnek soruların nasıl çözüldüğünü ekrana dokunmadan dikkatli bir şekilde izleyelim. Hazır olduğunda Örnekleri İzleyelim butonuna dokunabilirsin.';
      $('main-container').innerHTML = `
        <div class="play-shell">
          <div class="play-hud">
            <button class="btn btn-ghost btn-sm" id="btn-reh-exit">← Ana Sayfa</button>
            <span class="play-meta-pill">🖥️ Gerçek Tablet Sınav Provası</span>
          </div>
          <div class="rehearsal-transition-card">
            ${renderRehearsalRibbon(1)}
            <div class="rehearsal-transition-body">
              <div class="rehearsal-guide-avatar">${s.profile.avatar || '👩‍🏫'}</div>
              <h2 style="margin:0 0 12px;font-size:23px;font-weight:900">1. Aşama: Örnekleri İzleyelim</h2>
              <div class="rehearsal-speech-box">${speech}</div>
              <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center">
                <button class="btn-tablet-next" id="btn-reh-go-demos">▶️ Örnekleri İzleyelim</button>
              </div>
              <div style="margin-top:16px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
                <button class="btn btn-ghost btn-sm" id="btn-reh-jump-warmup" style="color:#475569;border-color:#cbd5e1">Alıştırmalara Geç →</button>
                <button class="btn btn-ghost btn-sm" id="btn-reh-jump-exam" style="color:#475569;border-color:#cbd5e1">Doğrudan Taramaya Geç →</button>
              </div>
            </div>
          </div>
        </div>
      `;
      App.Audio.speak(speech);
      $('btn-reh-exit').onclick = () => { App.Audio.playClick(); rehearsalState = null; renderHome(); };
      $('btn-reh-go-demos').onclick = () => {
        App.Audio.playClick();
        st.stage = 'watch_demos';
        st.demoIdx = 0;
        st.demoMemoryDone = false;
        renderRehearsalStage();
      };
      $('btn-reh-jump-warmup').onclick = () => {
        App.Audio.playClick();
        st.stage = 'intro_warmup';
        renderRehearsalStage();
      };
      $('btn-reh-jump-exam').onclick = () => {
        App.Audio.playClick();
        st.stage = 'intro_screening';
        renderRehearsalStage();
      };
      return;
    }

    if (st.stage === 'watch_demos') {
      const q = st.demos[st.demoIdx];
      if (!q) {
        st.stage = 'intro_warmup';
        return renderRehearsalStage();
      }
      const inMem = Boolean(q.isMemory && !st.demoMemoryDone);
      const showSampleTimer = st.demoIdx === 2;

      $('main-container').innerHTML = `
        <div class="play-shell">
          <div class="play-hud">
            <div class="play-hud-left">
              <button class="btn btn-ghost btn-sm" id="btn-reh-exit">✕ Çık</button>
              <span class="play-meta-pill">Aşama 1/3 · Örnek İzleme (${st.demoIdx + 1}/${st.demos.length})</span>
            </div>
            <button class="btn btn-amber btn-sm" id="btn-reh-skip-watch">Alıştırmalara Geç →</button>
          </div>

          <div class="tablet-exam-frame" id="demo-tablet-frame">
            <div class="tablet-top-strip">
              <span class="tablet-stage-pill watch-pill">👀 Ekrana Dokunmadan İzleyelim · Örnek ${st.demoIdx + 1}</span>
              ${showSampleTimer ? `<div class="tablet-q-timer-badge" title="Soru Süre Sayacı Örneği">15</div>` : ''}
            </div>

            <div class="tablet-upper-zone">
              <div class="tablet-instruction-bubble">${inMem ? q.memoryPrompt : q.prompt}</div>
              <div class="tablet-stimulus-card">
                ${inMem ? q.memoryStimulusSvg : q.stimulusSvg}
                ${
                  inMem
                    ? `<div class="memory-countdown-bar" style="margin-top:10px;min-width:220px">
                         <div class="memory-track"><div class="memory-fill" id="mem-fill" style="width:100%"></div></div>
                       </div>`
                    : ''
                }
              </div>
            </div>

            ${
              inMem
                ? ''
                : `<div class="tablet-lower-dock" style="pointer-events:none">
                     <div class="tablet-options-row">
                       ${q.options
                         .map(
                           (opt, oIdx) => `
                           <button class="tablet-opt-card" data-idx="${oIdx}" disabled>
                             ${opt.svg}
                           </button>`
                         )
                         .join('')}
                     </div>
                     <div class="tablet-confirm-bar">
                       <button class="btn-tablet-next" id="btn-demo-next" disabled>Sıradaki Soru ➔</button>
                     </div>
                   </div>
                   <div class="demo-hand-pointer" id="demo-hand" style="left:50%;top:42%;opacity:0">👆</div>`
            }
          </div>
        </div>
      `;

      $('btn-reh-exit').onclick = () => { App.Audio.playClick(); clearTimers(); rehearsalState = null; renderHome(); };
      $('btn-reh-skip-watch').onclick = () => {
        App.Audio.playClick();
        clearTimers();
        st.stage = 'intro_warmup';
        renderRehearsalStage();
      };

      App.Audio.speak(inMem ? q.speech : q.recallSpeech || q.speech);

      if (inMem) {
        runMemoryCountdown(q.memoryDurationMs || 3400, () => {
          if (!rehearsalState || rehearsalState.stage !== 'watch_demos') return;
          App.Audio.playMemoryHide();
          st.demoMemoryDone = true;
          renderRehearsalStage();
        });
        return;
      }

      // Animasyonlu el ile doğru şıkkı seç ve "Sıradaki Soru ➔" butonuna dokun!
      const moveHandTo = (targetEl) => {
        const frame = $('demo-tablet-frame');
        const hand = $('demo-hand');
        if (!frame || !hand || !targetEl) return;
        const fr = frame.getBoundingClientRect();
        const tr = targetEl.getBoundingClientRect();
        hand.style.opacity = '1';
        hand.style.left = `${(tr.left - fr.left + tr.width * 0.55).toFixed(1)}px`;
        hand.style.top = `${(tr.top - fr.top + tr.height * 0.55).toFixed(1)}px`;
      };

      scheduleDemoStep(() => {
        const optEl = document.querySelector(`#demo-tablet-frame .tablet-opt-card[data-idx="${q.correctIndex}"]`);
        moveHandTo(optEl);
      }, 850);

      scheduleDemoStep(() => {
        const hand = $('demo-hand');
        const optEl = document.querySelector(`#demo-tablet-frame .tablet-opt-card[data-idx="${q.correctIndex}"]`);
        const nextEl = $('btn-demo-next');
        if (hand) hand.classList.add('tapping');
        if (optEl) optEl.classList.add('selected');
        if (nextEl) nextEl.disabled = false;
        App.Audio.playClick();
        scheduleDemoStep(() => { if (hand) hand.classList.remove('tapping'); }, 220);
      }, 1750);

      scheduleDemoStep(() => {
        moveHandTo($('btn-demo-next'));
      }, 2550);

      scheduleDemoStep(() => {
        const hand = $('demo-hand');
        const nextEl = $('btn-demo-next');
        if (hand) hand.classList.add('tapping');
        if (nextEl) nextEl.classList.add('pulse-demo');
        App.Audio.playCorrect();
      }, 3350);

      scheduleDemoStep(() => {
        if (!rehearsalState || rehearsalState.stage !== 'watch_demos') return;
        if (st.demoIdx < st.demos.length - 1) {
          st.demoIdx += 1;
          st.demoMemoryDone = false;
        } else {
          st.stage = 'intro_warmup';
        }
        renderRehearsalStage();
      }, 4100);
      return;
    }

    if (st.stage === 'intro_warmup') {
      const speech =
        'Henüz asıl tarama uygulamasında değiliz. Tablet ekranını nasıl kullanacağını anladığından emin olmak için bazı alıştırma sorularına cevap vermeni istiyoruz. Önce cevabını seç, ardından Sıradaki Soru butonuna dokun. Hazır olduğunda Alıştırmalar butonuna dokunabilirsin.';
      $('main-container').innerHTML = `
        <div class="play-shell">
          <div class="play-hud">
            <button class="btn btn-ghost btn-sm" id="btn-reh-exit">← Ana Sayfa</button>
            <span class="play-meta-pill">🖥️ Gerçek Tablet Sınav Provası</span>
          </div>
          <div class="rehearsal-transition-card">
            ${renderRehearsalRibbon(2)}
            <div class="rehearsal-transition-body">
              <div class="rehearsal-guide-avatar">🖐️</div>
              <h2 style="margin:0 0 12px;font-size:23px;font-weight:900">2. Aşama: Tablet Alıştırmaları</h2>
              <div class="rehearsal-speech-box">${speech}</div>
              <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center">
                <button class="btn-tablet-next" id="btn-reh-go-warmup">🖐️ Alıştırmalar</button>
              </div>
              <div style="margin-top:16px">
                <button class="btn btn-ghost btn-sm" id="btn-reh-jump-exam" style="color:#475569;border-color:#cbd5e1">Doğrudan Taramaya Geç →</button>
              </div>
            </div>
          </div>
        </div>
      `;
      App.Audio.speak(speech);
      $('btn-reh-exit').onclick = () => { App.Audio.playClick(); rehearsalState = null; renderHome(); };
      $('btn-reh-go-warmup').onclick = () => {
        App.Audio.playClick();
        st.stage = 'warmup';
        st.warmupIdx = 0;
        st.pendingChoice = null;
        renderRehearsalStage();
      };
      $('btn-reh-jump-exam').onclick = () => {
        App.Audio.playClick();
        st.stage = 'intro_screening';
        renderRehearsalStage();
      };
      return;
    }

    if (st.stage === 'warmup') {
      const q = st.warmups[st.warmupIdx];
      if (!q) {
        st.stage = 'intro_screening';
        return renderRehearsalStage();
      }
      const inMem = Boolean(q.isMemory && !st.warmupMemoryDone[st.warmupIdx]);

      $('main-container').innerHTML = `
        <div class="play-shell">
          <div class="play-hud">
            <div class="play-hud-left">
              <button class="btn btn-ghost btn-sm" id="btn-reh-exit">✕ Çık</button>
              <span class="play-meta-pill">Aşama 2/3 · Alıştırma ${st.warmupIdx + 1}/${st.warmups.length}</span>
            </div>
            <button class="btn btn-ghost btn-sm" id="btn-reh-skip-warmup">Taramaya Geç →</button>
          </div>

          <div class="tablet-exam-frame">
            <div class="tablet-top-strip">
              <span class="tablet-stage-pill warmup-pill">🖐️ Tablet Kullanım Alıştırması ${st.warmupIdx + 1} / ${st.warmups.length}</span>
              <button class="q-tool-btn" id="btn-reh-speak">🔊 Dinle</button>
            </div>

            <div class="tablet-upper-zone">
              <div class="tablet-instruction-bubble">${inMem ? q.memoryPrompt : q.prompt}</div>
              <div class="tablet-stimulus-card">
                ${inMem ? q.memoryStimulusSvg : q.stimulusSvg}
                ${
                  inMem
                    ? `<div class="memory-countdown-bar" style="margin-top:10px;min-width:240px">
                         <div class="memory-timer-text" id="mem-timer-text">Dikkatle incele!</div>
                         <div class="memory-track"><div class="memory-fill" id="mem-fill" style="width:100%"></div></div>
                       </div>`
                    : ''
                }
              </div>
            </div>

            ${
              inMem
                ? ''
                : `<div class="tablet-lower-dock">
                     <div class="tablet-options-row">
                       ${q.options
                         .map(
                           (opt, oIdx) => `
                           <button class="tablet-opt-card ${st.pendingChoice === oIdx ? 'selected' : ''}" data-idx="${oIdx}">
                             ${opt.svg}
                           </button>`
                         )
                         .join('')}
                     </div>
                     <div class="tablet-confirm-bar">
                       <button class="btn-tablet-next" id="btn-tablet-confirm" ${st.pendingChoice === null ? 'disabled' : ''}>
                         Sıradaki Soru ➔
                       </button>
                     </div>
                   </div>`
            }
          </div>
        </div>
      `;

      const spk = inMem ? q.speech : q.recallSpeech || q.speech || q.prompt;
      $('btn-reh-exit').onclick = () => { App.Audio.playClick(); clearTimers(); rehearsalState = null; renderHome(); };
      $('btn-reh-skip-warmup').onclick = () => { App.Audio.playClick(); clearTimers(); st.stage = 'intro_screening'; renderRehearsalStage(); };
      $('btn-reh-speak').onclick = () => { App.Audio.playClick(); App.Audio.speak(spk, true); };
      if (st.pendingChoice === null) App.Audio.speak(spk);

      if (inMem) {
        runMemoryCountdown(q.memoryDurationMs || 4600, () => {
          if (!rehearsalState || rehearsalState.stage !== 'warmup') return;
          App.Audio.playMemoryHide();
          st.warmupMemoryDone[st.warmupIdx] = true;
          renderRehearsalStage();
        });
        return;
      }

      document.querySelectorAll('.tablet-opt-card').forEach((card) => {
        card.onclick = () => {
          App.Audio.playClick();
          st.pendingChoice = Number(card.dataset.idx);
          document.querySelectorAll('.tablet-opt-card').forEach((el) => {
            el.classList.toggle('selected', Number(el.dataset.idx) === st.pendingChoice);
          });
          const cBtn = $('btn-tablet-confirm');
          if (cBtn) cBtn.disabled = false;
        };
      });

      const confirmBtn = $('btn-tablet-confirm');
      if (confirmBtn) {
        confirmBtn.onclick = () => {
          if (st.pendingChoice === null) return;
          const isOk = st.pendingChoice === q.correctIndex;
          if (isOk) {
            App.Audio.playCorrect();
            showToast('✅ Harika! Seçimini yaptın ve Sıradaki Soru ile ilerledin.');
          } else {
            App.Audio.playClick();
            showToast('👍 Tablet seçim adımı tamam! (Alıştırma puanı etkilemez)');
          }
          st.pendingChoice = null;
          if (st.warmupIdx < st.warmups.length - 1) {
            st.warmupIdx += 1;
          } else {
            st.stage = 'intro_screening';
          }
          renderRehearsalStage();
        };
      }
      return;
    }

    // st.stage === 'intro_screening'
    const qTotal = st.examType === 'full30' ? 30 : App.DOMAINS.length;
    const speech =
      'Artık tarama uygulamasına başlıyoruz! Bundan sonra verdiğin doğru yanıtlar için doğru işareti, yanlış yanıtlar için yanlış işareti gelmeyecektir. Cevaplama süresi biten veya geçilen soruya geri dönemeyeceksin. Hazır olduğunda Başlat butonuna dokunabilirsin.';
    $('main-container').innerHTML = `
      <div class="play-shell">
        <div class="play-hud">
          <button class="btn btn-ghost btn-sm" id="btn-reh-exit">← Ana Sayfa</button>
          <span class="play-meta-pill">🖥️ Gerçek Tablet Sınav Provası</span>
        </div>
        <div class="rehearsal-transition-card">
          ${renderRehearsalRibbon(3)}
          <div class="rehearsal-transition-body">
            <div class="rehearsal-guide-avatar">🚀</div>
            <h2 style="margin:0 0 12px;font-size:23px;font-weight:900">3. Aşama: Tarama Uygulaması (${qTotal} Soru)</h2>
            <div class="rehearsal-speech-box">
              Artık tarama uygulamasına başlıyoruz! Lütfen şu kurallara dikkat et:
              <ul class="rehearsal-rules-list">
                <li>Sınav sırasında verdiğin yanıtlar için <strong>✓ (doğru)</strong> veya <strong>✗ (yanlış)</strong> işareti <strong>GELMEYECEKTİR</strong> (tüm sonuçlar sınav sonunda gösterilir).</li>
                <li>Sağ üstteki <strong>süre sayacı</strong> biten veya <strong>"Sıradaki Soru"</strong> butonuna basılarak geçilen soruya <strong>geri dönülemez</strong>.</li>
              </ul>
            </div>
            <button class="btn-tablet-next" id="btn-reh-start-real">🚀 Başlat</button>
          </div>
        </div>
      </div>
    `;
    App.Audio.speak(speech);
    $('btn-reh-exit').onclick = () => { App.Audio.playClick(); rehearsalState = null; renderHome(); };
    $('btn-reh-start-real').onclick = () => {
      App.Audio.playClick();
      startTabletScreening(st.examType);
    };
  }

  // =========================================================================
  // VIEW 3: GAMEPLAY STAGE (Practice, Daily Mission, Exam + Tablet Familiarity UI)
  // =========================================================================
  function startPerQuestionTimer() {
    if (perQuestionTimerId) {
      clearInterval(perQuestionTimerId);
      perQuestionTimerId = null;
    }
    const ses = activeSession;
    if (!ses || !ses.tabletExamFlow || ses.finished) return;
    ses.questionRemainingSec = ses.perQuestionSec || 40;

    perQuestionTimerId = setInterval(() => {
      if (!activeSession || activeSession.finished || !activeSession.tabletExamFlow) return;
      activeSession.questionRemainingSec -= 1;
      const badge = $('tablet-q-timer');
      if (badge) {
        badge.textContent = Math.max(0, activeSession.questionRemainingSec);
        badge.classList.toggle('urgent', activeSession.questionRemainingSec <= 6);
      }
      if (activeSession.questionRemainingSec <= 0) {
        clearInterval(perQuestionTimerId);
        perQuestionTimerId = null;
        // Öğrenci bir kartı sarı çerçeveyle seçmiş ama "Sıradaki Soru"ya basmaya fırsat bulamamışsa seçimini koru!
        const idx = activeSession.index;
        const q = activeSession.questions[idx];
        if (activeSession.pendingChoice !== null && activeSession.pendingChoice !== undefined) {
          activeSession.answers[idx] = activeSession.pendingChoice;
          activeSession.results[idx] = activeSession.pendingChoice === q.correctIndex;
          activeSession.pendingChoice = null;
        }
        if (activeSession.index < activeSession.questions.length - 1) {
          activeSession.index += 1;
          renderQuestionView();
        } else {
          finishSession();
        }
      }
    }, 1000);
  }

  function startSession(sessionData) {
    clearTimers();
    currentView = 'play';
    setMobileNavState(sessionData.mode === 'exam' ? 'exam' : 'daily', true);
    activeSession = {
      ...sessionData,
      index: 0,
      pendingChoice: null,
      questionRemainingSec: sessionData.perQuestionSec || 40,
      answers: new Array(sessionData.questions.length).fill(null),
      results: new Array(sessionData.questions.length).fill(null),
      hintUsed: new Array(sessionData.questions.length).fill(false),
      memoryCompleted: new Array(sessionData.questions.length).fill(false),
      startedAt: Date.now(),
      questionStartAt: Date.now(),
      remainingSec: sessionData.durationSec || 0,
      finished: false,
    };

    if (activeSession.mode === 'exam' && !activeSession.tabletExamFlow) {
      examTimerId = setInterval(() => {
        if (!activeSession || activeSession.finished) return;
        activeSession.remainingSec -= 1;
        const el = $('hud-timer');
        if (el) el.textContent = formatTime(activeSession.remainingSec);
        if (activeSession.remainingSec <= 0) finishSession();
      }, 1000);
    }

    if (App.Legal && App.Legal.trackEvent) {
      App.Legal.trackEvent('bilsem_session_start', {
        mode: sessionData.tabletExamFlow ? 'tablet_rehearsal_exam' : sessionData.mode,
        grade: App.Storage.getState().profile.grade,
        domain: sessionData.domainId || 'mixed',
      });
    }

    renderQuestionView();
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function renderQuestionView() {
    if (memoryTimerId) {
      clearInterval(memoryTimerId);
      memoryTimerId = null;
    }
    if (perQuestionTimerId) {
      clearInterval(perQuestionTimerId);
      perQuestionTimerId = null;
    }

    const ses = activeSession;
    const idx = ses.index;
    const q = ses.questions[idx];
    const dom = App.DOMAIN_MAP[q.domain];
    const isExam = ses.mode === 'exam';
    const isTabletFlow = Boolean(ses.tabletExamFlow);
    const s = App.Storage.getState();
    const useTabletLayout = isTabletFlow || (!isExam && Boolean(s.settings.tabletUiPractice));
    const answered = ses.answers[idx] !== null;

    ses.questionStartAt = Date.now();
    const inMemoryPhase = Boolean(q.isMemory && !ses.memoryCompleted[idx] && !answered);

    const dotsHtml = ses.questions
      .map((_, i) => {
        let cls = 'q-dot';
        if (i === idx) cls += ' active';
        else if (isExam && ses.answers[i] !== null) cls += ' answered';
        else if (!isExam && ses.results[i] === true) cls += ' correct';
        else if (!isExam && ses.results[i] === false) cls += ' wrong';
        return `<span class="${cls}"></span>`;
      })
      .join('');

    // =======================================================================
    // A) İKİ BÖLGELİ TABLET SINAV GÖRÜNÜMÜ (Gerçek Sınav Provası veya Tablet Pratik Modu)
    // =======================================================================
    if (useTabletLayout) {
      const hintBanner =
        !isExam && ses.hintUsed[idx]
          ? `<div class="q-hint-banner" style="margin:0 0 8px;max-width:680px"><span>💡</span><span>${q.hint}</span></div>`
          : '';

      let feedbackBanner = '';
      if (!isExam && answered) {
        const ok = ses.results[idx];
        feedbackBanner = `
          <div class="feedback-panel ${ok ? 'ok' : 'no'}" style="margin:6px 0 0;max-width:740px;width:100%">
            <div class="feedback-text-wrap">
              <h4>${ok ? '🎉 Süpersin! Doğru Cevap!' : '💡 Doğru Şık Yeşil Çerçeveyle Gösterildi'}</h4>
              <p>${q.explanation}</p>
            </div>
          </div>
        `;
      }

      const tabletOptionsHtml = q.options
        .map((opt, oIdx) => {
          let cls = 'tablet-opt-card';
          let dis = '';
          if (isTabletFlow) {
            if (ses.pendingChoice === oIdx) cls += ' selected';
          } else if (!answered) {
            if (ses.pendingChoice === oIdx) cls += ' selected';
          } else {
            dis = 'disabled';
            if (oIdx === q.correctIndex) cls += ' correct-reveal';
            else if (oIdx === ses.answers[idx]) cls += ' wrong-reveal';
          }
          return `<button class="${cls}" data-idx="${oIdx}" ${dis}>${opt.svg}</button>`;
        })
        .join('');

      const isLast = idx === ses.questions.length - 1;
      const confirmLabel = !isTabletFlow && answered
        ? (isLast ? 'Sonucu Gör 🏆' : 'Sıradaki Soru ➔')
        : (isLast && isTabletFlow ? 'Sınavı Tamamla ➔' : 'Sıradaki Soru ➔');
      const confirmDisabled = (!answered && ses.pendingChoice === null) ? 'disabled' : '';

      $('main-container').innerHTML = `
        <div class="play-shell">
          <div class="play-hud">
            <div class="play-hud-left">
              <button class="btn btn-ghost btn-sm" id="btn-exit-play">✕ Çık</button>
              <span class="play-meta-pill">${ses.title}</span>
            </div>
            <div class="play-progress-track">${dotsHtml}</div>
            <div class="play-hud-left">
              <span class="play-meta-pill">Soru ${idx + 1} / ${ses.questions.length}</span>
            </div>
          </div>

          <div class="tablet-exam-frame">
            <div class="tablet-top-strip">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                <span class="tablet-stage-pill">${isTabletFlow ? `🖥️ Tarama Uygulaması` : `${dom.icon} ${dom.name} · Seviye ${q.displayLevel || q.level}`}</span>
                <button class="q-tool-btn" id="btn-speak-q" title="Soruyu Sesli Dinle">🔊 Dinle</button>
                ${!isExam && !inMemoryPhase && !answered ? `<button class="q-tool-btn hint-btn" id="btn-hint-q">💡 İpucu</button>` : ''}
                ${!isExam ? `<button class="q-tool-btn" id="btn-toggle-tablet-ui" title="Klasik Görünüme Geç">🎨 Klasik Görünüm</button>` : ''}
              </div>
              ${
                isTabletFlow && !inMemoryPhase
                  ? `<div class="tablet-q-timer-badge" id="tablet-q-timer" title="Bu soru için kalan süre">${ses.perQuestionSec || 40}</div>`
                  : ''
              }
            </div>

            <div class="tablet-upper-zone">
              ${hintBanner}
              <div class="tablet-instruction-bubble">${inMemoryPhase ? q.memoryPrompt : q.prompt}</div>
              <div class="tablet-stimulus-card">
                ${inMemoryPhase ? q.memoryStimulusSvg : q.stimulusSvg}
                ${
                  inMemoryPhase
                    ? `<div class="memory-countdown-bar" style="margin-top:10px;min-width:240px">
                         <div class="memory-timer-text" id="mem-timer-text">Dikkatle incele!</div>
                         <div class="memory-track"><div class="memory-fill" id="mem-fill" style="width:100%"></div></div>
                         ${
                           !isTabletFlow
                             ? `<button class="btn btn-primary btn-sm" id="btn-mem-ready" style="margin-top:6px">Aklımda Tuttum, Hazırım! 🚀</button>`
                             : ''
                         }
                       </div>`
                    : ''
                }
              </div>
              ${feedbackBanner}
            </div>

            ${
              inMemoryPhase
                ? ''
                : `<div class="tablet-lower-dock">
                     <div class="tablet-options-row">${tabletOptionsHtml}</div>
                     <div class="tablet-confirm-bar">
                       <button class="btn-tablet-next" id="btn-tablet-confirm" ${confirmDisabled}>${confirmLabel}</button>
                     </div>
                   </div>`
            }
          </div>
        </div>
      `;

      $('btn-exit-play').onclick = () => {
        App.Audio.playClick();
        leaveActiveSession(() => {
          if (ses.mode === 'practice' && ses.domainId) renderLevelSelect(ses.domainId);
          else renderHome();
        });
      };

      const toggleUiBtn = $('btn-toggle-tablet-ui');
      if (toggleUiBtn) {
        toggleUiBtn.onclick = () => {
          App.Audio.playClick();
          s.settings.tabletUiPractice = false;
          ses.pendingChoice = null;
          App.Storage.save(false);
          renderQuestionView();
        };
      }

      const speakText = inMemoryPhase ? q.speech : q.recallSpeech || q.speech || q.prompt;
      $('btn-speak-q').onclick = () => {
        App.Audio.playClick();
        App.Audio.speak(speakText, true);
      };
      if (!answered && ses.pendingChoice === null) App.Audio.speak(speakText);

      if (inMemoryPhase) {
        runMemoryCountdown(q.memoryDurationMs || 5000, () => {
          if (!activeSession || activeSession.index !== idx) return;
          App.Audio.playMemoryHide();
          activeSession.memoryCompleted[idx] = true;
          renderQuestionView();
        });
        const readyBtn = $('btn-mem-ready');
        if (readyBtn) {
          readyBtn.onclick = () => {
            App.Audio.playMemoryHide();
            if (memoryTimerId) clearInterval(memoryTimerId);
            activeSession.memoryCompleted[idx] = true;
            renderQuestionView();
          };
        }
        return;
      }

      if (isTabletFlow) {
        startPerQuestionTimer();
      }

      const hintBtn = $('btn-hint-q');
      if (hintBtn) {
        hintBtn.onclick = () => {
          App.Audio.playHint();
          ses.hintUsed[idx] = true;
          if (q.isMemory) {
            ses.memoryCompleted[idx] = false;
            q.memoryDurationMs = 2400;
            showToast('👀 Kısa bir tekrar bakışı açıldı!');
            renderQuestionView();
            return;
          }
          App.Audio.speak(q.hint);
          renderQuestionView();
        };
      }

      document.querySelectorAll('.tablet-opt-card').forEach((card) => {
        card.onclick = () => {
          if (!isTabletFlow && answered) return;
          App.Audio.playClick();
          ses.pendingChoice = Number(card.dataset.idx);
          document.querySelectorAll('.tablet-opt-card').forEach((el) => {
            el.classList.toggle('selected', Number(el.dataset.idx) === ses.pendingChoice);
          });
          const cBtn = $('btn-tablet-confirm');
          if (cBtn) cBtn.disabled = false;
        };
      });

      const confirmBtn = $('btn-tablet-confirm');
      if (confirmBtn) {
        confirmBtn.onclick = () => {
          if (isTabletFlow) {
            if (ses.pendingChoice === null) return;
            App.Audio.playClick();
            ses.answers[idx] = ses.pendingChoice;
            ses.results[idx] = ses.pendingChoice === q.correctIndex;
            ses.pendingChoice = null;
            if (ses.index < ses.questions.length - 1) {
              ses.index += 1;
              renderQuestionView();
            } else {
              finishSession();
            }
            return;
          }

          // Tablet görünümünde normal çalışma / günlük görev modu:
          // İlk basışta cevabı onaylayıp öğretici açıklamayı gösterir, ikinci basışta sıradaki soruya geçer!
          if (!answered) {
            if (ses.pendingChoice === null) return;
            const chosen = ses.pendingChoice;
            ses.pendingChoice = null;
            handleOptionSelect(chosen);
          } else {
            App.Audio.playClick();
            if (ses.index < ses.questions.length - 1) {
              ses.index += 1;
              renderQuestionView();
            } else {
              finishSession();
            }
          }
        };
      }
      return;
    }

    let bodyHtml = '';
    if (inMemoryPhase) {
      bodyHtml = `
        <div class="q-header">
          <div class="q-prompt-wrap">
            <span class="q-domain-tag">${dom.icon} ${dom.name} · 🎒 ${q.grade || 1}. Sınıf · Seviye ${q.displayLevel || q.level}</span>
            <h2 class="q-prompt">${q.memoryPrompt}</h2>
          </div>
          <div class="q-tools">
            <button class="q-tool-btn" id="btn-speak-q">🔊 Dinle</button>
          </div>
        </div>
        <div class="stimulus-stage">
          ${q.memoryStimulusSvg}
          <div class="memory-countdown-bar">
            <div class="memory-timer-text" id="mem-timer-text">Dikkatle incele!</div>
            <div class="memory-track"><div class="memory-fill" id="mem-fill" style="width:100%"></div></div>
            <button class="btn btn-primary btn-sm" id="btn-mem-ready" style="margin-top:6px">Aklımda Tuttum, Hazırım! 🚀</button>
          </div>
        </div>
      `;
    } else {
      const hintBanner =
        !isExam && ses.hintUsed[idx]
          ? `<div class="q-hint-banner"><span>💡</span><span>${q.hint}</span></div>`
          : '';

      const optionsHtml = q.options
        .map((opt, oIdx) => {
          let cls = 'option-btn';
          let disabledAttr = '';
          if (isExam) {
            if (ses.answers[idx] === oIdx) cls += ' selected';
          } else if (answered) {
            disabledAttr = 'disabled';
            if (oIdx === q.correctIndex) cls += ' correct-reveal';
            else if (oIdx === ses.answers[idx]) cls += ' wrong-reveal';
          }
          return `
            <button class="${cls}" data-idx="${oIdx}" ${disabledAttr}>
              <span class="option-letter">${LETTERS[oIdx]}</span>
              <div class="option-visual">${opt.svg}</div>
            </button>
          `;
        })
        .join('');

      let feedbackHtml = '';
      if (!isExam && answered) {
        const ok = ses.results[idx];
        const isLast = idx === ses.questions.length - 1;
        feedbackHtml = `
          <div class="feedback-panel ${ok ? 'ok' : 'no'}">
            <div class="feedback-text-wrap">
              <h4>${ok ? '🎉 Süpersin! Doğru Cevap!' : `💡 Yaklaştın! Doğru Cevap: ${LETTERS[q.correctIndex]}`}</h4>
              <p>${q.explanation}</p>
            </div>
            <button class="btn ${ok ? 'btn-emerald' : 'btn-primary'}" id="btn-next-q">
              ${isLast ? 'Sonucu Gör 🏆' : 'Sonraki Soru →'}
            </button>
          </div>
        `;
      }

      let examNavHtml = '';
      if (isExam) {
        const pills = ses.questions
          .map((_, i) => {
            const cls = `exam-q-pill ${i === idx ? 'active' : ses.answers[i] !== null ? 'answered' : ''}`;
            return `<button class="${cls}" data-jump="${i}">${i + 1}</button>`;
          })
          .join('');
        const answeredCount = ses.answers.filter((a) => a !== null).length;
        examNavHtml = `
          <div class="exam-nav-bar">
            <button class="btn btn-paper btn-sm" id="btn-exam-prev" ${idx === 0 ? 'disabled' : ''}>← Önceki</button>
            <span style="font-size:13.5px;font-weight:800;color:#475569">İşaretlenen: ${answeredCount}/${ses.questions.length}</span>
            <div style="display:flex;gap:8px">
              ${idx < ses.questions.length - 1 ? `<button class="btn btn-primary btn-sm" id="btn-exam-next">Sonraki →</button>` : ''}
              <button class="btn btn-emerald btn-sm" id="btn-exam-finish">Sınavı Bitir ✓</button>
            </div>
          </div>
          <div class="exam-q-pills">${pills}</div>
        `;
      }

      bodyHtml = `
        <div class="q-header">
          <div class="q-prompt-wrap">
            <span class="q-domain-tag">${dom.icon} ${dom.name}${isExam ? ` · 🎒 ${q.grade || 1}. Sınıf` : ` · 🎒 ${q.grade || 1}. Sınıf · Seviye ${q.displayLevel || q.level}`}</span>
            <h2 class="q-prompt">${q.prompt}</h2>
          </div>
          <div class="q-tools">
            <button class="q-tool-btn" id="btn-speak-q" title="Soruyu Sesli Dinle">🔊 Dinle</button>
            ${!isExam && !answered ? `<button class="q-tool-btn hint-btn" id="btn-hint-q" title="İpucu">💡 İpucu</button>` : ''}
            ${!isExam ? `<button class="q-tool-btn" id="btn-toggle-tablet-ui" title="Gerçek Tablet Sınav Görünümüne Geç">🖥️ Sınav Görünümü</button>` : ''}
          </div>
        </div>
        ${hintBanner}
        <div class="stimulus-stage">${q.stimulusSvg}</div>
        <div class="options-grid">${optionsHtml}</div>
        ${feedbackHtml}
        ${examNavHtml}
      `;
    }

    $('main-container').innerHTML = `
      <div class="play-shell">
        <div class="play-hud">
          <div class="play-hud-left">
            <button class="btn btn-ghost btn-sm" id="btn-exit-play">✕ Çık</button>
            <span class="play-meta-pill">${ses.title}</span>
          </div>
          <div class="play-progress-track">${dotsHtml}</div>
          <div class="play-hud-left">
            <span class="play-meta-pill">Soru ${idx + 1} / ${ses.questions.length}</span>
            ${isExam ? `<span class="play-meta-pill" style="border-color:#f59e0b">⏱️ <span id="hud-timer">${formatTime(ses.remainingSec)}</span></span>` : ''}
          </div>
        </div>

        <div class="question-card">
          ${bodyHtml}
        </div>
      </div>
    `;

    $('btn-exit-play').onclick = () => {
      App.Audio.playClick();
      leaveActiveSession(() => {
        if (ses.mode === 'practice' && ses.domainId) renderLevelSelect(ses.domainId);
        else renderHome();
      });
    };

    const speakText = inMemoryPhase ? q.speech : q.recallSpeech || q.speech || q.prompt;
    $('btn-speak-q').onclick = () => {
      App.Audio.playClick();
      App.Audio.speak(speakText, true);
    };

    if (!answered) App.Audio.speak(speakText);

    if (inMemoryPhase) {
      runMemoryCountdown(q.memoryDurationMs || 5000, () => {
        if (!activeSession || activeSession.index !== idx) return;
        App.Audio.playMemoryHide();
        activeSession.memoryCompleted[idx] = true;
        renderQuestionView();
      });
      $('btn-mem-ready').onclick = () => {
        App.Audio.playMemoryHide();
        if (memoryTimerId) clearInterval(memoryTimerId);
        activeSession.memoryCompleted[idx] = true;
        renderQuestionView();
      };
      return;
    }

    const toggleClassicToTablet = $('btn-toggle-tablet-ui');
    if (toggleClassicToTablet) {
      toggleClassicToTablet.onclick = () => {
        App.Audio.playClick();
        s.settings.tabletUiPractice = true;
        App.Storage.save(false);
        showToast('🖥️ Tablet Sınav Görünümü aktif! Şıkkı seçip "Sıradaki Soru" ile onayla.');
        renderQuestionView();
      };
    }

    const hintBtn = $('btn-hint-q');
    if (hintBtn) {
      hintBtn.onclick = () => {
        App.Audio.playHint();
        ses.hintUsed[idx] = true;
        if (q.isMemory) {
          ses.memoryCompleted[idx] = false;
          q.memoryDurationMs = 2400;
          showToast('👀 Kısa bir tekrar bakışı açıldı!');
          renderQuestionView();
          return;
        }
        App.Audio.speak(q.hint);
        renderQuestionView();
      };
    }

    document.querySelectorAll('.option-btn').forEach((btn) => {
      btn.onclick = () => handleOptionSelect(Number(btn.dataset.idx));
    });

    const nextBtn = $('btn-next-q');
    if (nextBtn) {
      nextBtn.onclick = () => {
        App.Audio.playClick();
        if (ses.index < ses.questions.length - 1) {
          ses.index += 1;
          renderQuestionView();
        } else {
          finishSession();
        }
      };
    }

    if (isExam) {
      const prev = $('btn-exam-prev');
      if (prev) prev.onclick = () => { App.Audio.playClick(); ses.index = Math.max(0, ses.index - 1); renderQuestionView(); };
      const nxt = $('btn-exam-next');
      if (nxt) nxt.onclick = () => { App.Audio.playClick(); ses.index = Math.min(ses.questions.length - 1, ses.index + 1); renderQuestionView(); };
      $('btn-exam-finish').onclick = () => {
        App.Audio.playClick();
        const unanswered = ses.answers.filter((a) => a === null).length;
        if (unanswered > 0) {
          openModal(`
            <h3 style="margin:0 0 8px">Sınavı Bitir? 🎓</h3>
            <p style="margin:0 0 18px;color:var(--text-muted);font-size:14.5px">Henüz cevaplamadığın <strong>${unanswered}</strong> soru var. Yine de sınavı bitirmek istiyor musun?</p>
            <div style="display:flex;gap:10px;justify-content:flex-end">
              <button class="btn btn-ghost btn-sm" id="m-ex-stay">Sorulara Dön</button>
              <button class="btn btn-emerald btn-sm" id="m-ex-go">Evet, Bitir</button>
            </div>
          `);
          $('m-ex-stay').onclick = closeModal;
          $('m-ex-go').onclick = () => { closeModal(); finishSession(); };
        } else {
          finishSession();
        }
      };
      document.querySelectorAll('.exam-q-pill').forEach((p) => {
        p.onclick = () => { App.Audio.playClick(); ses.index = Number(p.dataset.jump); renderQuestionView(); };
      });
    }
  }

  function runMemoryCountdown(durationMs, onComplete) {
    const start = Date.now();
    const fillEl = $('mem-fill');
    const txtEl = $('mem-timer-text');
    let lastSec = Math.ceil(durationMs / 1000);

    memoryTimerId = setInterval(() => {
      const elapsed = Date.now() - start;
      const rem = Math.max(0, durationMs - elapsed);
      const pct = (rem / durationMs) * 100;
      if (fillEl) fillEl.style.width = `${pct.toFixed(1)}%`;
      const secNow = Math.ceil(rem / 1000);
      if (txtEl) txtEl.textContent = `⏳ ${secNow} saniye sonra gizlenecek...`;
      if (secNow < lastSec && secNow > 0) {
        lastSec = secNow;
        App.Audio.playTick();
      }
      if (rem <= 0) {
        clearInterval(memoryTimerId);
        memoryTimerId = null;
        onComplete();
      }
    }, 60);
  }

  function handleOptionSelect(chosenIdx) {
    const ses = activeSession;
    const idx = ses.index;
    const q = ses.questions[idx];
    const timeMs = Date.now() - ses.questionStartAt;

    if (ses.mode === 'exam') {
      App.Audio.playClick();
      ses.answers[idx] = chosenIdx;
      ses.results[idx] = chosenIdx === q.correctIndex;
      renderQuestionView();
      return;
    }

    if (ses.answers[idx] !== null) return;
    const isCorrect = chosenIdx === q.correctIndex;
    ses.answers[idx] = chosenIdx;
    ses.results[idx] = isCorrect;

    const unlockedBadges = App.Storage.recordAnswer(q.domain, isCorrect, timeMs);
    if (unlockedBadges && unlockedBadges.length) {
      unlockedBadges.forEach((bid) => {
        const b = App.BADGES.find((x) => x.id === bid);
        if (b) showToast(`🏅 Yeni Rozet: ${b.icon} ${b.name}!`);
      });
    }
    refreshTopbar();

    if (isCorrect) {
      App.Audio.playCorrect();
    } else {
      App.Audio.playWrong();
      App.Audio.speak(q.explanation);
    }
    renderQuestionView();
  }

  // =========================================================================
  // VIEW 4: RESULTS SCREEN
  // =========================================================================
  function finishSession() {
    clearTimers();
    const ses = activeSession;
    ses.finished = true;
    currentView = 'result';
    setMobileNavState('home', false);

    const total = ses.questions.length;
    const durationSec = Math.max(1, Math.round((Date.now() - ses.startedAt) / 1000));

    const byDomain = {};
    let correctCount = 0;
    ses.questions.forEach((q, i) => {
      const ok = ses.answers[i] === q.correctIndex;
      if (ok) correctCount += 1;
      if (!byDomain[q.domain]) byDomain[q.domain] = { correct: 0, total: 0 };
      byDomain[q.domain].total += 1;
      if (ok) byDomain[q.domain].correct += 1;
      if (ses.mode === 'exam') {
        App.Storage.recordAnswer(q.domain, ok, Math.round((durationSec * 1000) / total));
      }
    });

    const pct = Math.round((correctCount / total) * 100);
    let earnedStars = pct >= 99 ? 3 : pct >= 79 ? 2 : pct >= 59 ? 1 : 0;
    let extraNote = '';
    let newBadges = [];

    if (ses.mode === 'practice') {
      const res = App.Storage.recordLevelResult(ses.domainId, ses.level, correctCount, total);
      earnedStars = res.earnedStars;
      newBadges = res.newBadges;
      if (res.unlockedNext) extraNote = `🔓 Harika! Seviye ${ses.level + 1} kilidi açıldı!`;
      else if (earnedStars < 2) extraNote = 'Bir sonraki seviyenin kilidini açmak için en az 4 doğru yapmalısın!';
    } else if (ses.mode === 'daily') {
      const res = App.Storage.completeDailyMission(correctCount, total);
      newBadges = res.newBadges;
      extraNote = `🔥 Günlük serin: ${res.streak} gün! +${res.bonusStars} Yıldız kazandın!`;
    } else if (ses.mode === 'exam') {
      newBadges = App.Storage.recordExamResult({
        mode: ses.examType,
        score: correctCount,
        total,
        durationSec,
        byDomain,
      });
      extraNote = `⏱️ Süre: ${formatTime(durationSec)} · Tüm sonuçlar Veli Paneli'ne kalıcı olarak kaydedildi.`;
    }

    if (App.Cloud) App.Cloud.syncNow();
    if (App.Legal && App.Legal.trackEvent) {
      App.Legal.trackEvent('bilsem_session_complete', {
        mode: ses.mode,
        grade: App.Storage.getState().profile.grade,
        domain: ses.domainId || 'mixed',
        score: correctCount,
        total,
        percent: pct,
      });
    }
    refreshTopbar();
    if (pct >= 60) {
      App.Audio.playCelebration();
      App.Audio.speak(`Harika iş çıkardın! ${total} sorudan ${correctCount} tanesini doğru bildin!`);
    } else {
      App.Audio.speak(`Güzel denemeydi! ${total} sorudan ${correctCount} doğru yaptın!`);
    }

    let breakdownHtml = '';
    if (ses.mode !== 'practice') {
      const rows = Object.keys(byDomain).map((domId) => {
        const d = App.DOMAIN_MAP[domId];
        const info = byDomain[domId];
        const ok = info.correct === info.total;
        return `
          <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;border-radius:10px;background:var(--bg-pill);border:1px solid var(--border-subtle)">
            <span style="font-weight:700;font-size:13.5px">${d.icon} ${d.name}</span>
            <span style="font-weight:900;color:${ok ? '#10b981' : '#f59e0b'}">${info.correct}/${info.total} ${ok ? '✓' : ''}</span>
          </div>
        `;
      });
      breakdownHtml = `
        <div style="text-align:left;margin:18px 0">
          <h4 style="margin:0 0 10px;font-size:15px">📊 Alan Bazlı Performans</h4>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(205px,1fr));gap:8px">${rows.join('')}</div>
        </div>
      `;
    }

    const badgesNotice = newBadges.length
      ? `<div style="margin:14px 0;padding:12px;border-radius:14px;background:rgba(245,158,11,0.16);border:1.5px solid #f59e0b;font-weight:800">
           🏅 Yeni Rozet Kazandın: ${newBadges.map((id) => {
             const b = App.BADGES.find((x) => x.id === id);
             return b ? `${b.icon} ${b.name}` : id;
           }).join(', ')}
         </div>`
      : '';

    const starDisplay = [1, 2, 3].map((n) => (n <= earnedStars ? '⭐' : '☆')).join('');

    $('main-container').innerHTML = `
      <div class="result-card">
        <div class="result-stars">${starDisplay}</div>
        <h1 class="result-title">${pct >= 80 ? 'Muhteşem Performans! 🚀' : pct >= 60 ? 'Çok İyi Gidiyorsun! 🌟' : 'Güzel Antrenman! 💪'}</h1>
        <p class="result-sub">${extraNote}</p>
        ${badgesNotice}

        <div class="result-metrics">
          <div class="metric-box"><div class="metric-val">${correctCount} / ${total}</div><div class="metric-lbl">Doğru Cevap</div></div>
          <div class="metric-box"><div class="metric-val">%${pct}</div><div class="metric-lbl">Başarı Oranı</div></div>
          <div class="metric-box"><div class="metric-val">${formatTime(durationSec)}</div><div class="metric-lbl">Süre</div></div>
        </div>

        ${breakdownHtml}

        <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:20px">
          ${
            ses.mode === 'practice' && earnedStars >= 2 && ses.level < App.MAX_LEVEL
              ? `<button class="btn btn-amber btn-lg" id="btn-res-next">Seviye ${ses.level + 1}'e Geç →</button>`
              : ''
          }
          <button class="btn btn-primary" id="btn-res-retry">🔄 Tekrar Oyna</button>
          <button class="btn btn-ghost" id="btn-res-home">🏠 Ana Sayfaya Dön</button>
        </div>
      </div>
    `;

    const nextLvlBtn = $('btn-res-next');
    if (nextLvlBtn) nextLvlBtn.onclick = () => { App.Audio.playClick(); startSession(App.Engine.generateLevelSession(ses.domainId, ses.level + 1)); };
    $('btn-res-retry').onclick = () => {
      App.Audio.playClick();
      if (ses.mode === 'practice') startSession(App.Engine.generateLevelSession(ses.domainId, ses.level));
      else if (ses.mode === 'daily') startSession(App.Engine.generateDailyMission());
      else if (ses.tabletExamFlow) startTabletRehearsal(ses.examType);
      else startSession(App.Engine.generateExamSession(ses.examType));
    };
    $('btn-res-home').onclick = () => { App.Audio.playClick(); renderHome(); };
  }

  // =========================================================================
  // VIEW 5: PARENT DASHBOARD (Veli Takip ve Günlük Gelişim Paneli)
  // =========================================================================
  function openParentGate() {
    const a = 4 + Math.floor(Math.random() * 5);
    const b = 3 + Math.floor(Math.random() * 6);
    const ans = a * b;
    openModal(`
      <h3 style="margin:0 0 8px">👨‍👩‍👦 Veli Kontrol Kapısı</h3>
      <p style="margin:0 0 14px;color:var(--text-muted);font-size:14px">Veli Takip Paneli'ne girmek için küçük işlemi çözün:</p>
      <div style="font-size:24px;font-weight:900;text-align:center;margin-bottom:14px;color:var(--text-accent)">${a} × ${b} = ?</div>
      <input type="number" inputmode="numeric" id="parent-gate-input" class="field-input" style="width:100%;text-align:center;font-size:20px;margin-bottom:14px" placeholder="Cevap..." autofocus />
      <div style="display:flex;gap:10px;justify-content:flex-end">
        <button class="btn btn-ghost btn-sm" id="pg-cancel">İptal</button>
        <button class="btn btn-primary btn-sm" id="pg-ok">Giriş Yap</button>
      </div>
    `);
    const submit = () => {
      if (Number($('parent-gate-input').value) === ans) {
        parentUnlocked = true;
        closeModal();
        leaveActiveSession(() => renderParentDashboard());
      } else {
        showToast('❌ Yanlış cevap, tekrar deneyin.');
      }
    };
    $('pg-cancel').onclick = closeModal;
    $('pg-ok').onclick = submit;
    $('parent-gate-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
  }

  function renderParentDashboard() {
    currentView = 'parent';
    clearTimers();
    setMobileNavState('parent', false);

    const s = App.Storage.getState();
    const overallAcc = s.stats.totalAnswered > 0 ? Math.round((s.stats.totalCorrect / s.stats.totalAnswered) * 100) : 0;
    const weakest = App.Storage.getWeakestDomains(3);
    const logs14 = App.Storage.getLastNDaysLogs(14);
    const maxDaySolved = Math.max(10, ...logs14.map((d) => d.solved));
    const todayLog = logs14[logs14.length - 1];
    const todayAcc = todayLog.solved > 0 ? Math.round((todayLog.correct / todayLog.solved) * 100) : 0;
    const cloudUrl = App.Storage.getCloudUrl();

    const chartBarsHtml = logs14
      .map((day) => {
        const hPct = day.solved > 0 ? Math.max(12, Math.round((day.solved / maxDaySolved) * 86)) : 4;
        return `
          <div class="log-col" title="${day.date}: ${day.solved} soru (${day.correct} doğru)">
            <span class="log-count">${day.solved > 0 ? day.solved : ''}</span>
            <div class="log-bar ${day.completedDaily ? 'done' : ''}" style="height:${hPct}%"></div>
            <span class="log-day">${day.dayLabel}</span>
          </div>
        `;
      })
      .join('');

    const tableRows = App.DOMAINS.map((dom) => {
      const d = s.domains[dom.id];
      const acc = App.Storage.getDomainAccuracy(dom.id);
      const avg = App.Storage.getDomainAvgSec(dom.id);
      const barCol = acc === null ? '#64748b' : acc >= 80 ? '#10b981' : acc >= 60 ? '#f59e0b' : '#f43f5e';
      return `
        <tr>
          <td><strong>${dom.icon} ${dom.name}</strong></td>
          <td>Seviye ${d.unlockedLevel}/${App.MAX_LEVEL}</td>
          <td>${d.attempts}</td>
          <td>
            <div class="mini-bar"><div class="mini-bar-fill" style="width:${acc || 0}%;background:${barCol}"></div></div>
            <strong>${acc !== null ? '%' + acc : '—'}</strong>
          </td>
          <td>${avg ? avg + ' sn' : '—'}</td>
          <td><button class="btn btn-primary btn-sm" data-train="${dom.id}">Çalıştır</button></td>
        </tr>
      `;
    }).join('');

    const weakCards = weakest
      .map(
        (w) => `
        <div style="background:var(--bg-pill);border:1.5px solid rgba(245,158,11,0.45);border-radius:14px;padding:14px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
            <strong style="font-size:15px">${w.domain.icon} ${w.domain.name}</strong>
            <span style="font-size:12.5px;color:var(--text-accent);font-weight:800">${w.accuracy !== null ? '%' + w.accuracy : 'Henüz çözülmedi'}</span>
          </div>
          <p style="margin:0 0 10px;font-size:13px;color:var(--text-muted);line-height:1.4">${w.domain.parentTip}</p>
          <button class="btn btn-amber btn-sm" data-train="${w.domain.id}">Bu Alanı Başlat →</button>
        </div>
      `
      )
      .join('');

    const examHistoryHtml = s.examHistory.length
      ? s.examHistory
          .slice(0, 6)
          .map((ex) => {
            const dt = new Date(ex.date).toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
            const p = Math.round((ex.score / Math.max(1, ex.total)) * 100);
            return `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:9px 12px;border-radius:11px;background:var(--bg-pill);border:1px solid var(--border-subtle);font-size:13.5px">
                <span><strong>${ex.grade || s.profile.grade}. Sınıf</strong> · ${ex.mode === 'full30' ? 'Tam Deneme (30)' : `${ex.total || App.DOMAINS.length} Alan Tarama`} · <span style="color:var(--text-muted)">${dt}</span></span>
                <strong style="color:${p >= 75 ? '#10b981' : '#f59e0b'}">${ex.score}/${ex.total} (%${p})</strong>
              </div>
            `;
          })
          .join('')
      : `<p style="margin:0;font-size:13.5px;color:var(--text-muted)">Henüz tamamlanmış BİLSEM deneme sınavı yok.</p>`;

    $('main-container').innerHTML = `
      <div class="parent-panel">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
          <div>
            <h1 style="margin:0;font-size:24px;font-weight:900">👨‍👩‍👦 Veli Takip ve Gelişim Paneli</h1>
            <div style="font-size:13px;color:var(--text-muted);font-weight:700">Aktif Öğrenci: ${s.profile.avatar} ${escapeHtml(s.profile.name)} (${s.profile.grade}. Sınıf) · ⭐ ${s.stats.totalStars} Yıldız · 🏅 ${s.badges.length} Rozet</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn-ghost btn-sm" id="btn-p-account">👤 Hesap Değiştir / Bulut</button>
            <button class="btn btn-primary btn-sm" id="btn-p-back">← Öğrenci Ekranına Dön</button>
          </div>
        </div>

        <div class="panel-card">
          <h3>📅 Günlük İlerleme Takibi (Bugün & Son 14 Gün)</h3>
          <div class="parent-summary-grid" style="margin-bottom:14px">
            <div class="metric-box"><div class="metric-val">${todayLog.solved}</div><div class="metric-lbl">Bugün Çözülen</div></div>
            <div class="metric-box"><div class="metric-val">${todayLog.solved > 0 ? '%' + todayAcc : '—'}</div><div class="metric-lbl">Bugünkü Başarı</div></div>
            <div class="metric-box"><div class="metric-val">${s.stats.totalAnswered}</div><div class="metric-lbl">Toplam Soru</div></div>
            <div class="metric-box"><div class="metric-val">%${overallAcc}</div><div class="metric-lbl">Genel Başarı</div></div>
            <div class="metric-box"><div class="metric-val">${s.stats.streak} 🔥</div><div class="metric-lbl">Günlük Seri (En İyi: ${s.stats.bestStreak})</div></div>
            <div class="metric-box"><div class="metric-val">${s.badges.length}/${App.BADGES.length}</div><div class="metric-lbl">Rozetler</div></div>
          </div>
          <div class="daily-log-chart">${chartBarsHtml}</div>
          <div style="margin-top:8px;font-size:12px;color:var(--text-muted);display:flex;gap:14px;flex-wrap:wrap">
            <span>🟢 Yeşil sütun: Günlük görev tamamlandı</span>
            <span>🔵 Mavi sütun: Alıştırma çözüldü</span>
          </div>
        </div>

        <div class="panel-card">
          <h3>🎯 Öncelikli Odaklanılması Önerilen 3 BİLSEM Alanı</h3>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px">${weakCards}</div>
        </div>

        <div class="panel-card" style="overflow-x:auto">
          <h3>🗺️ ${App.DOMAINS.length} BİLSEM Alanı Detaylı Performans Tablosu</h3>
          <table class="domain-analytics-table">
            <thead>
              <tr>
                <th>BİLSEM Alanı</th>
                <th>Açık Seviye</th>
                <th>Soru</th>
                <th>Başarı</th>
                <th>Ort. Süre</th>
                <th>Başlat</th>
              </tr>
            </thead>
            <tbody>${tableRows}</tbody>
          </table>
        </div>

        <div class="panel-card">
          <h3>🎓 Son BİLSEM Deneme Sınavları</h3>
          <div style="display:flex;flex-direction:column;gap:8px">${examHistoryHtml}</div>
        </div>

        <div class="panel-card">
          <h3>⚙️ Öğrenci Profili, Sınıf (1-3) ve Tema Ayarları</h3>
          <div class="settings-grid" style="margin-bottom:16px">
            <div class="field-group">
              <label>Öğrencinin Adı</label>
              <input type="text" id="set-name" class="field-input" value="${escapeHtml(s.profile.name)}" maxlength="24" />
            </div>

            <div class="field-group">
              <label>Sınıf Düzeyi (1., 2. veya 3. Sınıf)</label>
              <select id="set-grade" class="field-select">
                <option value="1" ${s.profile.grade === 1 ? 'selected' : ''}>1. Sınıf (6-7 yaş · Temel-Orta Zorluk Bandı)</option>
                <option value="2" ${s.profile.grade === 2 ? 'selected' : ''}>2. Sınıf (7-8 yaş · Orta-İleri Zorluk Bandı)</option>
                <option value="3" ${s.profile.grade === 3 ? 'selected' : ''}>3. Sınıf (8-9 yaş · İleri BİLSEM Şampiyon Bandı)</option>
              </select>
            </div>

            <div class="field-group">
              <label>Zorluk Ayarı (Sınıf İçi Kalibrasyon)</label>
              <select id="set-difficulty-mode" class="field-select">
                ${(App.DIFFICULTY_ORDER || ['easy', 'normal', 'hard'])
                  .map((mid) => {
                    const dm = App.DIFFICULTY_MODES[mid];
                    const cur = (s.settings && s.settings.difficultyMode) || 'normal';
                    return `<option value="${mid}" ${cur === mid ? 'selected' : ''}>${dm.icon} ${dm.label} — ${dm.desc}</option>`;
                  })
                  .join('')}
              </select>
            </div>

            <div class="field-group">
              <label>Günlük Görev Hedefi</label>
              <select id="set-daily-count" class="field-select">
                ${[8, 10, 12, 15, 20, 24]
                  .map((n) => `<option value="${n}" ${s.settings.dailyGoalQuestions === n ? 'selected' : ''}>${n} Soru / Gün</option>`)
                  .join('')}
              </select>
            </div>
          </div>

          <div class="field-group" style="margin-bottom:16px">
            <label>Görsel Tema Seçimi (3 Tema)</label>
            <div class="theme-picker-grid">
              ${App.THEME_ORDER.map((tid) => {
                const th = App.THEMES[tid];
                return `
                  <button type="button" class="theme-card-opt ${s.profile.theme === tid ? 'active' : ''}" data-pick-theme="${tid}">
                    <strong>${th.icon} ${th.name}</strong>
                    <div style="font-size:12px;color:var(--text-muted);margin-top:3px">${th.desc}</div>
                    <div class="theme-swatches">
                      ${th.previewColors.map((c) => `<span class="theme-swatch" style="background:${c}"></span>`).join('')}
                    </div>
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <div class="field-group" style="margin-bottom:16px">
            <label>Avatar Seçimi</label>
            <div class="avatar-picker">
              ${App.AVATARS.map(
                (av) => `<button type="button" class="avatar-opt ${s.profile.avatar === av ? 'active' : ''}" data-av="${av}">${av}</button>`
              ).join('')}
            </div>
          </div>

          <div style="margin-bottom:16px">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:700;font-size:14px">
              <input type="checkbox" id="set-unlock-all" ${s.settings.allLevelsUnlocked ? 'checked' : ''} />
              Tüm Seviyelerin (1-10) Kilidini Serbest Bırak
            </label>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:10px">
            <button class="btn btn-emerald btn-sm" id="btn-save-settings">💾 Ayarları Kaydet</button>
            <button class="btn btn-ghost btn-sm" id="btn-export-data">⬇️ Yedek İndir (JSON)</button>
            <label class="btn btn-ghost btn-sm" style="cursor:pointer">
              ⬆️ Yedek Yükle
              <input type="file" id="inp-import-json" accept="application/json" style="display:none" />
            </label>
          </div>
        </div>

        <div class="panel-card">
          <h3>☁️ Ücretsiz Google E-Tablolar Bulut Veritabanı (onlinepdr.com)</h3>
          <p style="margin:0 0 12px;font-size:13.5px;color:var(--text-muted);line-height:1.45">
            <code>google-sheets-backend/Code.gs</code> kodunu kendi Google E-Tablonuzda Web Uygulaması olarak yayınlayıp URL'sini buraya (veya kalıcı olarak <code>js/config.js</code> içine) eklediğinizde tüm öğrenciler cihazlar arası bulutta saklanır ve sonuçları tablonuza düşer.
          </p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <input type="url" id="set-cloud-url" class="field-input" style="flex:1;min-width:240px" value="${escapeHtml(cloudUrl)}" placeholder="https://script.google.com/macros/s/.../exec" />
            <button class="btn btn-cyan btn-sm" id="btn-test-cloud">🔗 Bağlan ve Test Et</button>
            <button class="btn btn-primary btn-sm" id="btn-sync-now">☁️ Şimdi Eşitle</button>
          </div>
        </div>

        <div class="panel-card" style="border-color:rgba(239,68,68,0.45)">
          <h3 style="color:#f43f5e">⚠️ Tehlikeli Bölge & KVKK Veri Silme</h3>
          <p style="margin:0 0 12px;font-size:13.5px;color:var(--text-muted)">Aktif öğrencinin ilerlemesini sıfırlayabilir veya KVKK Aydınlatma Metni üzerinden tüm cihaz verilerini ve onayınızı tamamen kaldırabilirsiniz.</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <button class="btn btn-danger btn-sm" id="btn-reset-data">🗑️ Aktif Öğrenci İlerlemesini Sıfırla</button>
            <button class="btn btn-ghost btn-sm" id="btn-p-kvkk">🛡️ KVKK & Veri Onay Yönetimi</button>
          </div>
        </div>
        ${renderFooterHtml()}
      </div>
    `;

    bindFooterEvents();
    $('btn-p-kvkk').onclick = () => { App.Audio.playClick(); openPolicyModal('kvkk', false); };

    $('btn-p-back').onclick = () => { App.Audio.playClick(); renderHome(); };
    $('btn-p-account').onclick = () => { App.Audio.playClick(); openAccountModal('profiles'); };

    document.querySelectorAll('[data-train]').forEach((btn) => {
      btn.onclick = () => {
        const domId = btn.dataset.train;
        App.Audio.playClick();
        startSession(App.Engine.generateLevelSession(domId, App.Storage.getRecommendedLevel(domId)));
      };
    });

    document.querySelectorAll('[data-pick-theme]').forEach((btn) => {
      btn.onclick = () => {
        const tid = btn.dataset.pickTheme;
        App.Storage.setTheme(tid);
        applyTheme(tid);
        renderParentDashboard();
        showToast(`${App.THEMES[tid].icon} ${App.THEMES[tid].name} teması seçildi!`);
      };
    });

    document.querySelectorAll('.avatar-opt').forEach((btn) => {
      btn.onclick = () => {
        s.profile.avatar = btn.dataset.av;
        App.Storage.save(true);
        refreshTopbar();
        renderParentDashboard();
      };
    });

    $('btn-save-settings').onclick = () => {
      const nameVal = $('set-name').value.trim();
      if (nameVal) s.profile.name = nameVal;
      const newGrade = Number($('set-grade').value);
      if (newGrade !== s.profile.grade) {
        App.Storage.setGrade(newGrade);
      }
      s.settings.dailyGoalQuestions = Number($('set-daily-count').value);
      const diffEl = $('set-difficulty-mode');
      if (diffEl && App.DIFFICULTY_MODES[diffEl.value]) {
        s.settings.difficultyMode = diffEl.value;
      }
      s.settings.allLevelsUnlocked = $('set-unlock-all').checked;
      App.Storage.save(true);
      refreshTopbar();
      showToast('✅ Ayarlar güvenle kaydedildi! (İlerleme korundu)');
    };

    $('btn-export-data').onclick = () => {
      const blob = new Blob([App.Storage.exportJSON()], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bilsem-${s.userId}-${App.Storage.getTodayKey()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('📦 Yedek dosyası indirildi!');
    };

    $('inp-import-json').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          App.Storage.importJSON(reader.result);
          applyTheme(App.Storage.getState().profile.theme);
          refreshTopbar();
          renderParentDashboard();
          showToast('✅ Yedek başarıyla yüklendi!');
        } catch (err) {
          showToast('❌ Yedek yüklenemedi: ' + err.message);
        }
      };
      reader.readAsText(file);
    });

    $('btn-test-cloud').onclick = async () => {
      const url = $('set-cloud-url').value.trim();
      App.Storage.setCloudUrl(url);
      if (!url) {
        showToast('ℹ️ Bulut adresi temizlendi (sadece cihaz hafızası aktif).');
        return;
      }
      showToast('🔄 Google E-Tablolar bağlantısı test ediliyor...');
      try {
        const res = await App.Cloud.testConnection(url);
        showToast('✅ ' + (res.message || 'Bağlantı başarılı!'));
      } catch (err) {
        showToast('❌ Bağlantı hatası: ' + err.message);
      }
    };

    $('btn-sync-now').onclick = async () => {
      const url = $('set-cloud-url').value.trim();
      if (url) App.Storage.setCloudUrl(url);
      if (!App.Storage.getCloudUrl()) {
        showToast('ℹ️ Önce Google Apps Script URL adresini yapıştırın.');
        return;
      }
      if (!s.isCloudAccount) {
        openAccountModal('register');
        showToast('👤 Bulut senkronizasyonu için önce öğrenci kullanıcı adı & PIN oluşturun.');
        return;
      }
      const ok = await App.Cloud.syncNow();
      showToast(ok ? '☁️ İlerleme Google E-Tabloya eşitlendi!' : '❌ Eşitleme başarısız oldu.');
    };

    $('btn-reset-data').onclick = () => {
      openModal(`
        <h3 style="margin:0 0 8px">⚠️ İlerlemeyi Sıfırlama Onayı</h3>
        <p style="margin:0 0 12px;color:var(--text-muted);font-size:14px">Yanlışlıkla sıfırlamayı önlemek için aşağıya büyük harfle <strong>SIFIRLA</strong> yazın:</p>
        <input type="text" id="confirm-reset-txt" class="field-input" style="width:100%;margin-bottom:14px" placeholder="SIFIRLA" />
        <div style="display:flex;gap:10px;justify-content:flex-end">
          <button class="btn btn-ghost btn-sm" id="m-r-cancel">Vazgeç</button>
          <button class="btn btn-danger btn-sm" id="m-r-ok">Kalıcı Sıfırla</button>
        </div>
      `);
      $('m-r-cancel').onclick = closeModal;
      $('m-r-ok').onclick = () => {
        if ($('confirm-reset-txt').value.trim().toUpperCase() !== 'SIFIRLA') {
          showToast('Lütfen onay için SIFIRLA yazın.');
          return;
        }
        App.Storage.resetAll();
        closeModal();
        refreshTopbar();
        showToast('🔄 Öğrenci ilerlemesi sıfırlandı.');
        renderParentDashboard();
      };
    };
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
