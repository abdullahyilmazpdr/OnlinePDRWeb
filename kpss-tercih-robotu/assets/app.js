/* ==========================================================================
   OnlinePDR KPSS Tercih Robotu — Client-Side Engine
   ========================================================================== */

(() => {
  "use strict";

  const MAX_SHORTLIST = 30;
  const PAGE_SIZE = 30;

  const LEVEL_CONFIG = {
    lisans: {
      name: "Lisans",
      tableLabel: "Tablo-3",
      universalCode: "4001",
      rangeLabel: "4xxx",
      osymPrefix: "3",
      placeholder: "Mezuniyet kodu, lisans bölümü veya 4001 yazın (örn. 3226, İşletme, Psikoloji, 4001...)",
      helpText: "Mezuniyet kodunuzu (örn. 3290, 3226), lisans bölüm adınızı veya genel kod olan 4001'i yazın; tercih edebileceğiniz nitelik kodları ve uygun kadrolar otomatik listelensin.",
      lookupDesc: "Lisans mezuniyet program kodunuzu veya bölüm adınızı yazarak hangi 4xxx nitelik kodlarıyla tercih yapabileceğinizi ve bu dönem kaç kadro açıldığını öğrenin."
    },
    onlisans: {
      name: "Ön Lisans",
      tableLabel: "Tablo-2",
      universalCode: "3001",
      rangeLabel: "3xxx",
      osymPrefix: "2",
      placeholder: "Mezuniyet kodu, ön lisans programı veya 3001 yazın (örn. 1102, Adalet, Bilgisayar, 3001...)",
      helpText: "Mezuniyet kodunuzu (örn. 1102, 1121), ön lisans program adınızı veya genel kod olan 3001'i yazın; tercih edebileceğiniz 3xxx nitelik kodları ve kadrolar anında listelensin.",
      lookupDesc: "Ön lisans mezuniyet program kodunuzu veya bölüm adınızı yazarak hangi 3xxx nitelik kodlarıyla tercih yapabileceğinizi ve bu dönem kaç kadro açıldığını öğrenin."
    },
    ortaogretim: {
      name: "Ortaöğretim (Lise)",
      tableLabel: "Tablo-1",
      universalCode: "2001",
      rangeLabel: "2xxx",
      osymPrefix: "1",
      placeholder: "Alan kodu, alan/dal adı veya 2001 yazın (örn. 6001, Adalet, Elektrik, 9008, 2001...)",
      helpText: "Ortaöğretim alan kodunuzu (örn. 6001, 6013, 9008), alan/dal adınızı veya genel kod olan 2001'i yazın; dalınıza özel nitelik kodlarını ve 2001 genel kadrolarını görün.",
      lookupDesc: "Lise alan kodunuzu veya alan/dal adınızı yazarak hangi 2xxx nitelik kodlarıyla tercih yapabileceğinizi (dal bazlı farklarla birlikte) anında öğrenin."
    }
  };

  const UNIVERSAL_CODE_TO_LEVEL = {
    "4001": "lisans",
    "3001": "onlisans",
    "2001": "ortaogretim"
  };

  const OZEL_CAT_LABELS = {
    cinsiyet: "Cinsiyet",
    belge: "Sertifika / Belge",
    ehliyet: "Sürücü Belgesi",
    dil: "YDS / Dil",
    calisma: "Çalışma & Sağlık",
    kilavuz: "Başvurma Özel Şartı",
    diger: "Diğer Koşul"
  };

  const DEFAULT_HIST_URLS = {
    lisans: "https://onlinepdr.com/kpss-lisans-arastirmasi.html",
    onlisans: "https://onlinepdr.com/kpss-onlisans-arastirmasi.html",
    ortaogretim: "https://onlinepdr.com/kpss-ortaogretim-arastirmasi.html"
  };

  // =========================================================================
  // Application State
  // =========================================================================

  const state = {
    periodsIndex: null,
    historicalStats: null,
    periodId: null,
    level: "lisans",
    activeTab: "robot",
    cache: {}, // key: `${periodId}/${file}` -> JSON

    // Active loaded data
    levelData: null,
    ozelData: null,
    kadroMap: new Map(),
    mezunMap: new Map(),
    mezunSearchIndex: [],
    kadroSearchIndex: [],

    // Robot filters
    selectedMezunId: null,
    selectedDirectNit: null,
    transientUniversalNit: null,
    mezunScope: "all", // 'all' | 'specific' | 'universal'
    selectedSingleNit: null,
    query: "",
    il: "",
    kurum: "",
    unvan: "",
    istihdam: "",
    cinsiyet: "",
    ozelDurum: "",
    ozelKod: "",
    excludedOzelKodlar: new Set(),
    excludeOzelQuery: "",
    levelOzelCounts: {},
    sort: "kod_asc",
    viewMode: "cards",
    page: 1,
    lastFiltered: [],

    // Tab 2 (Mezuniyet lookup)
    lookupQuery: "",
    lookupOnlyActive: false,
    lookupSelectedId: null,

    // Tab 3 (Dictionary)
    dictMode: "ozel", // 'ozel' | 'nitelik'
    dictQuery: "",
    dictCategory: "",
    dictOnlyUsed: true,

    // Modal & Shortlist & AIS Transfer
    activeDetailKod: null,
    lastNoticedPeriodKey: null,
    periodCountdownTimer: null,
    shortlist: [], // [{ kod, note }]
    aisModeOpen: false,
    aisStepIdx: 0,
    aisCopiedSet: new Set(),
    aisPipWin: null
  };

  // =========================================================================
  // Utilities (Turkish Search, Formatting, Escaping)
  // =========================================================================

  const TR_MAP = {
    "İ": "i", "I": "ı", "ı": "i", "Ş": "s", "ş": "s",
    "Ğ": "g", "ğ": "g", "Ü": "u", "ü": "u", "Ö": "o", "ö": "o",
    "Ç": "c", "ç": "c", "Â": "a", "â": "a", "Î": "i", "î": "i", "Û": "u", "û": "u"
  };

  function normSearch(str) {
    if (!str) return "";
    let out = "";
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      out += TR_MAP[ch] !== undefined ? TR_MAP[ch] : ch.toLowerCase();
    }
    return out.replace(/\s+/g, " ").trim();
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtNum(n) {
    return Number(n || 0).toLocaleString("tr-TR");
  }

  function compareTr(a, b) {
    return String(a || "").localeCompare(String(b || ""), "tr-TR");
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 2600);
  }

  function trackEvent(eventName, params = {}) {
    try {
      if (typeof window.gtag === "function") {
        window.gtag("event", eventName, {
          kpss_period: state.periodId || "",
          kpss_level: state.level || "",
          ...params
        });
      }
    } catch {
      // Analytics engelli ise sessizce geç
    }
  }

  async function copyText(text, successMsg) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      showToast(successMsg || "Panoya kopyalandı");
    } catch {
      showToast("Kopyalama başarısız oldu");
    }
  }

  function getMezunId(m) {
    return state.level === "ortaogretim" ? m.id : m.kod;
  }

  function getMezunCodeLabel(m) {
    if (state.level === "ortaogretim") {
      return m.dalKod && m.dalKod !== "-" ? `${m.alanKod} / Dal ${m.dalKod}` : m.alanKod;
    }
    return m.kod;
  }

  function getMezunDisplayName(m) {
    if (state.level === "ortaogretim") {
      return m.dalKod && m.dalKod !== "-" ? `${m.alanAd} — ${m.dalAd}` : `${m.alanAd} (Dalı Yok)`;
    }
    return m.ad;
  }

  // =========================================================================
  // Historical Stats Helpers (OnlinePDR 2022-2025)
  // =========================================================================

  function getHistYearRange() {
    return (state.historicalStats && state.historicalStats.yilAraligi) || "2022–2025";
  }

  function getLevelHistoricalUrl(level = state.level) {
    const pages = state.historicalStats && state.historicalStats.genelSayfalar;
    return (pages && pages[level]) || DEFAULT_HIST_URLS[level] || DEFAULT_HIST_URLS.lisans;
  }

  function getNitHistorical(code, level = state.level) {
    const duzey = state.historicalStats && state.historicalStats.duzeyler && state.historicalStats.duzeyler[level];
    return duzey ? duzey[code] || null : null;
  }

  function formatHistScore(raw) {
    if (!raw || raw === "-") return "-";
    const s = String(raw).trim();
    const m = s.match(/^(\d+)[,.](\d+)$/);
    if (m) {
      return `${m[1]},${m[2].slice(0, 3)}`;
    }
    return s;
  }

  function formatHistKont(raw) {
    if (!raw || raw === "-") return "-";
    const s = String(raw).trim();
    if (/^\d+$/.test(s)) return fmtNum(Number(s));
    return s;
  }

  function getLatestYearEntry(hist) {
    if (!hist || !hist.yillar) return null;
    const years = (state.historicalStats && state.historicalStats.yillar) || Object.keys(hist.yillar).sort().reverse();
    for (const y of years) {
      const e = hist.yillar[y];
      if (e && (e.kont !== "-" || e.min !== "-")) {
        return { year: y, ...e };
      }
    }
    return null;
  }

  function pickBestHistoricalForKadro(k, eligibleSet) {
    const uni = state.levelData ? state.levelData.genelKod : "";
    if (eligibleSet && eligibleSet.size > 0) {
      for (const code of k.ogrenim) {
        if (code !== uni && eligibleSet.has(code)) {
          const h = getNitHistorical(code);
          if (h) return { code, hist: h };
        }
      }
      for (const code of k.ogrenim) {
        if (eligibleSet.has(code)) {
          const h = getNitHistorical(code);
          if (h) return { code, hist: h };
        }
      }
    }
    for (const code of k.ogrenim) {
      const h = getNitHistorical(code);
      if (h) return { code, hist: h };
    }
    return null;
  }

  function renderDetailHistoricalHtml(code) {
    const h = getNitHistorical(code);
    const range = getHistYearRange();
    if (!h) {
      return `
        <div class="detail-hist-box">
          <div class="detail-hist-head">
            <span>Geçmiş Yıllar (${escapeHtml(range)}) · Bu kodda merkezi atama kaydı bulunamadı</span>
            <a href="${escapeHtml(getLevelHistoricalUrl())}" target="_blank" rel="noopener" class="btn-hist-link">
              ${escapeHtml(LEVEL_CONFIG[state.level].name)} İstatistik Tablosu &#8599;
            </a>
          </div>
        </div>
      `;
    }
    const years = (state.historicalStats && state.historicalStats.yillar) || ["2025", "2024", "2023", "2022"];
    const yearTiles = years
      .map((y) => {
        const yObj = h.yillar && h.yillar[y];
        if (!yObj) {
          return `<div class="detail-hist-yr"><span>${escapeHtml(y)}</span><strong>-</strong><small style="color:#94a3b8">Atama yok</small></div>`;
        }
        return `<div class="detail-hist-yr">
          <span>${escapeHtml(y)} Min.</span>
          <strong>${escapeHtml(formatHistScore(yObj.min))}</strong>
          <small style="color:#64748b">${escapeHtml(formatHistKont(yObj.kont))} kont.</small>
        </div>`;
      })
      .join("");

    return `
      <div class="detail-hist-box">
        <div class="detail-hist-head">
          <span>Geçmiş Yıllar Atama Özeti (${escapeHtml(range)})</span>
          <a href="${escapeHtml(h.url)}" target="_blank" rel="noopener" class="btn-hist-link">
            ${escapeHtml(code)} Detaylı Analiz &amp; Puanlar &#8599;
          </a>
        </div>
        <div class="detail-hist-years">
          ${yearTiles}
          <div class="detail-hist-yr total">
            <span>Toplam / Ort.</span>
            <strong>${escapeHtml(formatHistScore(h.ortPuan))}</strong>
            <small style="color:#1e40af">${escapeHtml(formatHistKont(h.toplamKont))} kont.</small>
          </div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // Data Loading & Indexing
  // =========================================================================

  async function fetchJson(relPath) {
    if (state.cache[relPath]) return state.cache[relPath];
    const resp = await fetch(relPath, { cache: "no-cache" });
    if (!resp.ok) {
      throw new Error(`Veri dosyası yüklenemedi: ${relPath} (HTTP ${resp.status})`);
    }
    const json = await resp.json();
    state.cache[relPath] = json;
    return json;
  }

  function setLoading(isLoading, errorMsg) {
    const loadEl = document.getElementById("loadingBanner");
    const errEl = document.getElementById("errorBanner");
    loadEl.classList.toggle("hidden", !isLoading);
    if (errorMsg) {
      errEl.textContent = errorMsg;
      errEl.classList.remove("hidden");
    } else {
      errEl.classList.add("hidden");
    }
  }

  async function initApp() {
    const params = new URLSearchParams(window.location.search);
    if (params.get("embed") === "1") {
      document.body.classList.add("embed-mode");
    }

    bindGlobalEvents();
    setLoading(true);

    try {
      const [periodsIndex, historicalStats] = await Promise.all([
        fetchJson("data/periods.json"),
        fetchJson("data/gecmis-istatistikler.json").catch(() => null)
      ]);
      state.periodsIndex = periodsIndex;
      state.historicalStats = historicalStats;

      if (!periodsIndex.periods || !periodsIndex.periods.length) {
        throw new Error("Yayınlanmış KPSS dönemi bulunamadı. Lütfen guncelle.bat dosyasını çalıştırın.");
      }

      // Period select (duruma göre Güncel / Son Gün / Arşiv etiketiyle)
      const pSel = document.getElementById("periodSelect");
      renderPeriodSelectOptions();

      const requestedPeriod = params.get("period");
      const validPeriod = periodsIndex.periods.find((p) => p.id === requestedPeriod);
      state.periodId = validPeriod ? validPeriod.id : periodsIndex.defaultPeriod || periodsIndex.periods[0].id;
      pSel.value = state.periodId;

      const requestedLevel = params.get("level");
      if (requestedLevel && LEVEL_CONFIG[requestedLevel]) {
        state.level = requestedLevel;
      }

      const requestedQuery = (params.get("q") || "").trim();
      if (requestedQuery) {
        state.query = requestedQuery;
        const sqInput = document.getElementById("searchQueryInput");
        const sqClear = document.getElementById("searchQueryClear");
        if (sqInput) sqInput.value = requestedQuery;
        if (sqClear) sqClear.classList.remove("hidden");
      }

      await loadActivePeriodAndLevel(Boolean(requestedQuery));
      if (requestedQuery) {
        trackEvent("kpss_url_search", { search_term: requestedQuery.slice(0, 60) });
      }
      setLoading(false);
    } catch (err) {
      console.error(err);
      setLoading(false, err.message || "Veriler yüklenirken bir hata oluştu.");
    }
  }

  async function loadActivePeriodAndLevel(keepQuery = false) {
    setLoading(true);
    try {
      const periodMeta = state.periodsIndex.periods.find((p) => p.id === state.periodId);
      updateHeroAndLevelStats(periodMeta);

      const [ozelData, levelData] = await Promise.all([
        fetchJson(`data/${state.periodId}/ozel-kosullar.json`),
        fetchJson(`data/${state.periodId}/${state.level}.json`)
      ]);

      state.ozelData = ozelData;
      state.levelData = levelData;

      buildIndexes();
      loadShortlist();
      resetFiltersForLevelChange(keepQuery);
      updateLevelUITexts();
      populateFilterDropdowns();
      renderAllViews();
      evaluatePeriodNotice(periodMeta);
      setLoading(false);
    } catch (err) {
      console.error(err);
      setLoading(false, err.message || "Dönem verisi okunamadı.");
    }
  }

  // =========================================================================
  // Period Deadline & Archive Notice Modal (Türkiye Saati UTC+3)
  // =========================================================================

  function getTrDateKey(dateObj) {
    // Türkiye yıl boyu sabit UTC+3 kullanır
    const tr = new Date(dateObj.getTime() + 3 * 60 * 60 * 1000);
    const y = tr.getUTCFullYear();
    const m = String(tr.getUTCMonth() + 1).padStart(2, "0");
    const d = String(tr.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function formatTrDateFull(dateObj) {
    const months = [
      "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
      "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"
    ];
    const tr = new Date(dateObj.getTime() + 3 * 60 * 60 * 1000);
    return `${tr.getUTCDate()} ${months[tr.getUTCMonth()]} ${tr.getUTCFullYear()}`;
  }

  function formatRemainingTime(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const pad = (n) => String(n).padStart(2, "0");
    return `${pad(hrs)} saat ${pad(mins)} dk ${pad(secs)} sn`;
  }

  function getPeriodTimeStatus(periodMeta, nowDate = new Date()) {
    if (!periodMeta) return { status: "active", endDate: null, remainingMs: 0 };
    if (periodMeta.tercihBitis) {
      const endDate = new Date(periodMeta.tercihBitis);
      if (!Number.isNaN(endDate.getTime())) {
        const diff = endDate.getTime() - nowDate.getTime();
        if (diff < 0) {
          return { status: "expired", endDate, remainingMs: 0 };
        }
        if (getTrDateKey(nowDate) === getTrDateKey(endDate)) {
          return { status: "last_day", endDate, remainingMs: diff };
        }
        return { status: "active", endDate, remainingMs: diff };
      }
    }
    const defId = state.periodsIndex && state.periodsIndex.defaultPeriod;
    if (defId && periodMeta.id !== defId) {
      return { status: "expired", endDate: null, remainingMs: 0 };
    }
    return { status: "active", endDate: null, remainingMs: 0 };
  }

  function findBestActivePeriod(excludeId) {
    if (!state.periodsIndex || !state.periodsIndex.periods) return null;
    const now = new Date();
    const defId = state.periodsIndex.defaultPeriod;
    const defP = state.periodsIndex.periods.find((p) => p.id === defId && p.id !== excludeId);
    if (defP && getPeriodTimeStatus(defP, now).status !== "expired") return defP;
    return (
      state.periodsIndex.periods.find(
        (p) => p.id !== excludeId && getPeriodTimeStatus(p, now).status !== "expired"
      ) || null
    );
  }

  function getCompactPeriodLabel(p) {
    if (!p) return "";
    if (p.shortLabel) return p.shortLabel;
    return String(p.label || p.id).replace(/\s*\(Sağlık Bakanlığı\)/i, " · Sağlık");
  }

  function renderPeriodSelectOptions() {
    const pSel = document.getElementById("periodSelect");
    if (!pSel || !state.periodsIndex || !state.periodsIndex.periods) return;
    const now = new Date();
    const currentVal = state.periodId;
    pSel.innerHTML = state.periodsIndex.periods
      .map((p, i) => {
        const st = getPeriodTimeStatus(p, now).status;
        let suffix = "";
        if (st === "last_day") {
          suffix = " (Son Gün!)";
        } else if (st === "expired") {
          suffix = i === 0 ? " (Sona Erdi)" : " (Arşiv)";
        } else if (i === 0) {
          suffix = " (Güncel)";
        }
        return `<option value="${escapeHtml(p.id)}">${escapeHtml(getCompactPeriodLabel(p))}${suffix}</option>`;
      })
      .join("");
    if (currentVal) pSel.value = currentVal;
  }

  function stopPeriodCountdown() {
    if (state.periodCountdownTimer) {
      clearInterval(state.periodCountdownTimer);
      state.periodCountdownTimer = null;
    }
  }

  function updateBodyModalOpenClass() {
    const detailHidden = document.getElementById("detailModal").classList.contains("hidden");
    const drawerHidden = document.getElementById("shortlistDrawer").classList.contains("hidden");
    const noticeEl = document.getElementById("periodNoticeModal");
    const noticeHidden = !noticeEl || noticeEl.classList.contains("hidden");
    if (detailHidden && drawerHidden && noticeHidden) {
      document.body.classList.remove("modal-open");
    } else {
      document.body.classList.add("modal-open");
    }
  }

  function renderPeriodStatusBanner(periodMeta, timeInfo) {
    const banner = document.getElementById("periodStatusBanner");
    if (!banner || !periodMeta) return;

    if (timeInfo.status === "active") {
      banner.classList.add("hidden");
      banner.innerHTML = "";
      return;
    }

    const activePeer = findBestActivePeriod(periodMeta.id);

    if (timeInfo.status === "expired") {
      const dateTxt = periodMeta.tercihTarihleri
        ? ` (${escapeHtml(periodMeta.tercihTarihleri)})`
        : timeInfo.endDate
          ? ` (Son tarih: ${escapeHtml(formatTrDateFull(timeInfo.endDate))})`
          : "";
      banner.className = "period-status-banner is-expired";
      banner.innerHTML = `
        <div class="period-status-left">
          <span>⏱️ <strong>${escapeHtml(periodMeta.label)}</strong> tercih süreci sona ermiştir${dateTxt}. Bu dönemi şu an <strong>arşiv / inceleme</strong> amaçlı görüntülüyorsunuz.</span>
        </div>
        <div class="period-status-actions">
          ${
            activePeer
              ? `<button type="button" class="btn-switch-level" data-switch-period="${escapeHtml(activePeer.id)}">Güncel Döneme Geç (${escapeHtml(activePeer.label)}) &rarr;</button>`
              : ""
          }
          <button type="button" class="btn-ghost-sm" data-open-period-notice="1">Detay</button>
        </div>
      `;
      banner.classList.remove("hidden");
      return;
    }

    // last_day
    const endDayLabel = timeInfo.endDate ? formatTrDateFull(timeInfo.endDate) : "bugün";
    banner.className = "period-status-banner is-lastday";
    banner.innerHTML = `
      <div class="period-status-left">
        <span>🔔 <strong>${escapeHtml(periodMeta.label)} Tercihlerinde Son Gün!</strong> Başvurular bugün (${escapeHtml(endDayLabel)}) saat <strong>23:59</strong>'da sona erecektir. <strong id="periodBannerCountdown">${escapeHtml(formatRemainingTime(timeInfo.remainingMs))}</strong> kaldı.</span>
      </div>
      <div class="period-status-actions">
        <a href="https://ais.osym.gov.tr" target="_blank" rel="noopener" class="btn-ais-link" style="padding:5px 11px;font-size:12.5px">ÖSYM AİS &#8599;</a>
        <button type="button" class="btn-ghost-sm" data-open-period-notice="1">Hatırlatmayı Aç</button>
      </div>
    `;
    banner.classList.remove("hidden");
  }

  function startPeriodCountdown(periodMeta, endDate) {
    stopPeriodCountdown();
    if (!endDate) return;
    state.periodCountdownTimer = setInterval(() => {
      const now = new Date();
      const rem = endDate.getTime() - now.getTime();
      if (rem <= 0) {
        stopPeriodCountdown();
        renderPeriodSelectOptions();
        state.lastNoticedPeriodKey = null;
        evaluatePeriodNotice(periodMeta, true);
        return;
      }
      const txt = formatRemainingTime(rem);
      const modalCd = document.getElementById("periodModalCountdown");
      if (modalCd) modalCd.textContent = txt;
      const bannerCd = document.getElementById("periodBannerCountdown");
      if (bannerCd) bannerCd.textContent = txt;
    }, 1000);
  }

  function openPeriodNoticeModal(periodMeta, timeInfo) {
    const modal = document.getElementById("periodNoticeModal");
    const badge = document.getElementById("periodNoticeBadge");
    const title = document.getElementById("periodNoticeTitle");
    const body = document.getElementById("periodNoticeBody");
    const footer = document.getElementById("periodNoticeFooter");
    if (!modal || !periodMeta) return;

    const activePeer = findBestActivePeriod(periodMeta.id);

    if (timeInfo.status === "expired") {
      const endLabel = timeInfo.endDate ? `${formatTrDateFull(timeInfo.endDate)} saat 23:59` : null;
      badge.className = "period-notice-badge is-expired";
      badge.textContent = "⏱️ Tercih Süreci Sona Erdi (Arşiv)";
      title.textContent = `${periodMeta.label} Tercih Süreci Sona Ermiştir`;

      body.innerHTML = `
        <p class="period-notice-lead">
          <strong>${escapeHtml(periodMeta.label)}</strong> kılavuzu için ÖSYM tercih başvuru süreci${endLabel ? ` <strong>${escapeHtml(endLabel)}</strong> itibarıyla` : ""} sona ermiştir.
        </p>
        <div class="period-notice-box">
          ${periodMeta.tercihTarihleri ? `<div><strong>Tercih Takvimi:</strong> ${escapeHtml(periodMeta.tercihTarihleri)}</div>` : ""}
          <div style="margin-top:${periodMeta.tercihTarihleri ? "6px" : "0"}">
            Bu döneme ait kadro, kontenjan, nitelik kodu ve özel koşul kayıtlarını <strong>arşiv ve inceleme amacıyla</strong> görüntülemeye devam edebilirsiniz; ancak ÖSYM AİS üzerinden yeni tercih bildirimi yapılamamaktadır.
          </div>
          ${
            activePeer
              ? `<div style="margin-top:8px;color:#0f2557"><strong>Aktif Dönem:</strong> Şu anda <strong>${escapeHtml(activePeer.label)}</strong>${activePeer.tercihTarihleri ? ` (${escapeHtml(activePeer.tercihTarihleri)})` : ""} tercih süreci devam etmektedir.</div>`
              : ""
          }
        </div>
      `;

      footer.innerHTML = activePeer
        ? `
          <button type="button" class="btn-secondary" data-close-period-notice="1">Arşivi İncelemeye Devam Et</button>
          <button type="button" class="btn-primary" data-switch-period="${escapeHtml(activePeer.id)}">Güncel Döneme Geç (${escapeHtml(activePeer.label)}) &rarr;</button>
        `
        : `<button type="button" class="btn-primary" data-close-period-notice="1">Anladım, Arşivi İncele</button>`;
    } else if (timeInfo.status === "last_day") {
      const endDayLabel = timeInfo.endDate ? formatTrDateFull(timeInfo.endDate) : "bugün";
      badge.className = "period-notice-badge is-lastday";
      badge.textContent = "🔔 Tercihlerde Son Gün!";
      title.textContent = `${periodMeta.label} Tercihlerinde Son Gün!`;

      body.innerHTML = `
        <div class="period-countdown-box">
          <span>Tercih bitişine kalan süre (TSİ 23:59)</span>
          <strong id="periodModalCountdown">${escapeHtml(formatRemainingTime(timeInfo.remainingMs))}</strong>
        </div>
        <p class="period-notice-lead">
          <strong>${escapeHtml(periodMeta.label)}</strong> tercih bildirim işlemleri <strong>bugün (${escapeHtml(endDayLabel)}) saat 23:59'da</strong> sona erecektir.
        </p>
        <div class="period-notice-box is-lastday">
          <div>• ÖSYM tarafından tercih süresi uzatılmamaktadır.</div>
          <div style="margin-top:4px">• Oluşturduğunuz tercih listenizi <strong>ais.osym.gov.tr</strong> üzerinden onaylayıp yerleştirme ücretini kılavuzda belirtilen son ödeme tarihine kadar yatırmayı unutmayınız.</div>
        </div>
      `;

      footer.innerHTML = `
        <a href="https://ais.osym.gov.tr" target="_blank" rel="noopener" class="btn-ais-link">ÖSYM AİS'e Git &#8599;</a>
        <button type="button" class="btn-primary" data-close-period-notice="1">Anladım, Tercih Robotuna Devam Et</button>
      `;
    }

    modal.classList.remove("hidden");
    updateBodyModalOpenClass();
    trackEvent("kpss_period_notice_open", { notice_status: timeInfo.status });
  }

  function closePeriodNoticeModal() {
    const modal = document.getElementById("periodNoticeModal");
    if (modal) modal.classList.add("hidden");
    updateBodyModalOpenClass();
  }

  function evaluatePeriodNotice(periodMeta, forceOpen = false) {
    if (!periodMeta) return;
    stopPeriodCountdown();
    renderPeriodSelectOptions();

    const timeInfo = getPeriodTimeStatus(periodMeta, new Date());
    renderPeriodStatusBanner(periodMeta, timeInfo);

    const noticeKey = `${periodMeta.id}:${timeInfo.status}`;
    if (timeInfo.status === "last_day" && timeInfo.endDate) {
      startPeriodCountdown(periodMeta, timeInfo.endDate);
    }

    if (timeInfo.status === "expired" || timeInfo.status === "last_day") {
      if (forceOpen || state.lastNoticedPeriodKey !== noticeKey) {
        state.lastNoticedPeriodKey = noticeKey;
        openPeriodNoticeModal(periodMeta, timeInfo);
      }
    } else {
      state.lastNoticedPeriodKey = noticeKey;
      closePeriodNoticeModal();
    }
  }

  async function switchToPeriod(periodId) {
    if (!periodId || !state.periodsIndex) return;
    const valid = state.periodsIndex.periods.find((p) => p.id === periodId);
    if (!valid) return;
    closePeriodNoticeModal();
    state.periodId = periodId;
    state.lastNoticedPeriodKey = null;
    const pSel = document.getElementById("periodSelect");
    if (pSel) pSel.value = periodId;
    await loadActivePeriodAndLevel();
  }

  function hasGeneralOpenings() {
    if (!state.levelData) return false;
    const uni = state.levelData.genelKod;
    const nit = state.levelData.nitelikler && state.levelData.nitelikler[uni];
    return Boolean(nit && nit.kadroSayisi > 0);
  }

  function updateHeroAndLevelStats(periodMeta) {
    if (!periodMeta) return;
    const tarihPart = periodMeta.tercihTarihleri ? ` · Tercih: ${periodMeta.tercihTarihleri}` : "";
    document.getElementById("heroEyebrow").textContent = `${periodMeta.label}${tarihPart} · ÖSYM Resmî Kılavuz Verileri`;
    document.getElementById("heroTitle").textContent = `${periodMeta.label} Tercih Robotu`;
    document.title = `${periodMeta.label} Tercih Robotu | OnlinePDR`;

    document.getElementById("heroPeriodStats").innerHTML = `
      <div class="hero-stat-pill">
        <strong>${fmtNum(periodMeta.toplamKadro)}</strong>
        <span>Toplam Kadro Satırı</span>
      </div>
      <div class="hero-stat-pill">
        <strong>${fmtNum(periodMeta.toplamKontenjan)}</strong>
        <span>Toplam Kontenjan</span>
      </div>
    `;

    const d = periodMeta.duzeyler || {};
    if (d.lisans) {
      document.getElementById("levelMetaLisans").textContent =
        `${fmtNum(d.lisans.kadroSayisi)} kadro · ${fmtNum(d.lisans.toplamKontenjan)} kontenjan`;
    }
    if (d.onlisans) {
      document.getElementById("levelMetaOnlisans").textContent =
        `${fmtNum(d.onlisans.kadroSayisi)} kadro · ${fmtNum(d.onlisans.toplamKontenjan)} kontenjan`;
    }
    if (d.ortaogretim) {
      document.getElementById("levelMetaOrtaogretim").textContent =
        `${fmtNum(d.ortaogretim.kadroSayisi)} kadro · ${fmtNum(d.ortaogretim.toplamKontenjan)} kontenjan`;
    }

    document.getElementById("footerMeta").textContent =
      `Aktif Dönem: ${periodMeta.label}${periodMeta.tercihTarihleri ? ` · Tercih: ${periodMeta.tercihTarihleri}` : ""} · Son Güncelleme: ${periodMeta.updatedAt}`;
  }

  function buildIndexes() {
    const ld = state.levelData;
    const uni = ld.genelKod;

    state.kadroMap = new Map();
    state.kadroSearchIndex = ld.kadrolar.map((k) => {
      state.kadroMap.set(k.kod, k);
      const searchBlob = normSearch(
        [
          k.kod, k.sbb, k.kurum, k.unvan, k.il, k.ilce, k.birim, k.istihdam, k.teskilat,
          k.aciklama || "",
          ...k.ogrenim, ...k.ozel
        ].join(" ")
      );
      return { kadro: k, searchBlob };
    });

    // Her nitelik kodu için kaç kadro/kontenjan olduğunu biliyoruz; mezuniyet öğelerini zenginleştir
    state.mezunMap = new Map();
    state.mezunSearchIndex = ld.mezuniyet.map((m) => {
      const id = getMezunId(m);
      state.mezunMap.set(id, m);
      const nits = Array.isArray(ld.mezunToNitelik[id]) ? ld.mezunToNitelik[id] : [uni];
      const specNits = nits.filter((c) => c !== uni);

      // Bölüme özel aktif kadro/kontenjan sayısını kesin hesapla (tek kadro 2 nitelikle eşleşirse çift sayma!)
      let specKadroCount = 0;
      let specKontenjan = 0;
      if (specNits.length > 0) {
        const specSet = new Set(specNits);
        for (const k of ld.kadrolar) {
          if (k.ogrenim.some((c) => specSet.has(c))) {
            specKadroCount++;
            specKontenjan += k.adet;
          }
        }
      }

      const label = getMezunDisplayName(m);
      const codeLabel = getMezunCodeLabel(m);
      // Genel nitelik kodunu (4001/3001/2001) bölüm arama indeksine ekleme; aksi halde 4001 yazılınca tüm bölümler eşleşir.
      const searchBlob = normSearch(
        state.level === "ortaogretim"
          ? `${m.alanKod} ${m.dalKod} ${m.alanAd} ${m.dalAd} ${specNits.join(" ")}`
          : `${m.kod} ${m.ad} ${specNits.join(" ")}`
      );

      return {
        id,
        item: m,
        codeLabel,
        label,
        nits,
        specNits,
        specKadroCount,
        specKontenjan,
        searchBlob
      };
    });
  }

  function resetFiltersForLevelChange(keepQuery) {
    state.selectedMezunId = null;
    state.selectedDirectNit = null;
    state.transientUniversalNit = null;
    state.mezunScope = "all";
    state.selectedSingleNit = null;
    if (!keepQuery) {
      state.query = "";
      document.getElementById("searchQueryInput").value = "";
      document.getElementById("searchQueryClear").classList.add("hidden");
    }
    state.il = "";
    state.kurum = "";
    state.unvan = "";
    state.istihdam = "";
    state.cinsiyet = "";
    state.ozelDurum = "";
    state.ozelKod = "";
    state.excludedOzelKodlar.clear();
    state.excludeOzelQuery = "";
    state.page = 1;
    state.lookupQuery = "";
    state.lookupSelectedId = null;
    state.aisStepIdx = 0;
    state.aisCopiedSet.clear();

    document.getElementById("robotMezunInput").value = "";
    document.getElementById("robotMezunInputClear").classList.add("hidden");
    document.getElementById("mezunUniversalHint").classList.add("hidden");
    document.getElementById("selectedMezunSummary").classList.add("hidden");
    document.getElementById("clearMezuniyetBtn").classList.add("hidden");
    document.getElementById("lookupMezunInput").value = "";
    document.getElementById("lookupMezunClear").classList.add("hidden");
    document.getElementById("lookupMezunDetail").classList.add("hidden");
    document.getElementById("lookupUniversalBanner").classList.add("hidden");

    const exclSearch = document.getElementById("excludeOzelSearchInput");
    if (exclSearch) exclSearch.value = "";
    closeExcludeOzelPopover();

    document.getElementById("filterCinsiyet").value = "";
    document.getElementById("filterOzelDurum").value = "";
    updateScopeButtonsUI();
    syncAisPipWindow();
  }

  function updateLevelUITexts() {
    const cfg = LEVEL_CONFIG[state.level];
    document.querySelectorAll(".level-card").forEach((btn) => {
      const isAct = btn.dataset.level === state.level;
      btn.classList.toggle("active", isAct);
      btn.setAttribute("aria-selected", String(isAct));
    });

    document.getElementById("robotMezunInput").placeholder = cfg.placeholder;
    document.getElementById("mezuniyetHelpText").textContent = cfg.helpText;
    document.getElementById("lookupMezunDesc").textContent = cfg.lookupDesc;
    document.querySelectorAll(".uni-code-label").forEach((el) => {
      el.textContent = cfg.universalCode;
    });
    document.querySelectorAll(".dict-level-range").forEach((el) => {
      el.textContent = cfg.rangeLabel;
    });

    const histLink = document.getElementById("heroHistoricalLink");
    const histLinkText = document.getElementById("heroHistoricalLinkText");
    const histRange = document.getElementById("heroHistoricalRange");
    if (histLink && histLinkText) {
      histLink.href = getLevelHistoricalUrl(state.level);
      histLinkText.textContent = `${cfg.name} Geçmiş Yıllar ↗`;
      if (histRange) histRange.textContent = `${getHistYearRange()} Atama İstatistikleri`;
    }
  }

  function populateFilterDropdowns() {
    const kadrolar = state.levelData.kadrolar;

    const ilCounts = {};
    const kurumCounts = {};
    const unvanCounts = {};
    const istihdamCounts = {};
    const ozelCounts = {};
    const ozelDetailCounts = {};

    for (const k of kadrolar) {
      if (k.il) ilCounts[k.il] = (ilCounts[k.il] || 0) + 1;
      if (k.kurum) kurumCounts[k.kurum] = (kurumCounts[k.kurum] || 0) + 1;
      if (k.unvan) unvanCounts[k.unvan] = (unvanCounts[k.unvan] || 0) + 1;
      if (k.istihdam) istihdamCounts[k.istihdam] = (istihdamCounts[k.istihdam] || 0) + 1;
      for (const oc of k.ozel) {
        ozelCounts[oc] = (ozelCounts[oc] || 0) + 1;
        if (!ozelDetailCounts[oc]) ozelDetailCounts[oc] = { kadro: 0, kont: 0 };
        ozelDetailCounts[oc].kadro += 1;
        ozelDetailCounts[oc].kont += k.adet;
      }
    }
    state.levelOzelCounts = ozelDetailCounts;

    const fillSelect = (id, defaultLabel, countsMap, labelFn) => {
      const sel = document.getElementById(id);
      const keys = Object.keys(countsMap).sort(compareTr);
      sel.innerHTML =
        `<option value="">${escapeHtml(defaultLabel)}</option>` +
        keys
          .map((k) => {
            const lbl = labelFn ? labelFn(k) : k;
            return `<option value="${escapeHtml(k)}">${escapeHtml(lbl)} (${countsMap[k]})</option>`;
          })
          .join("");
      sel.value = "";
    };

    fillSelect("filterIl", "Tüm İller", ilCounts);
    fillSelect("filterKurum", "Tüm Kurumlar", kurumCounts);
    fillSelect("filterUnvan", "Tüm Unvanlar", unvanCounts);
    fillSelect("filterIstihdam", "Tümü (Memur / Sözleşmeli / KİT)", istihdamCounts);
    fillSelect("filterOzelKod", "Seçiniz (Bu dönem kullanılanlar)", ozelCounts, (code) => {
      const o = state.ozelData[code];
      const txt = o ? o.aciklama : "";
      const shortTxt = txt.length > 64 ? txt.slice(0, 64) + "…" : txt;
      return `${code} — ${shortTxt}`;
    });

    updateExcludeOzelTriggerUI();
    renderExcludeOzelPopover();
  }

  // =========================================================================
  // Multi-Select Exclude Special Qualification Codes
  // =========================================================================

  const OZEL_CAT_ORDER = {
    ehliyet: 1,
    belge: 2,
    dil: 3,
    calisma: 4,
    cinsiyet: 5,
    diger: 6,
    kilavuz: 7
  };

  function getExcludeOzelPresets() {
    const usedCodes = Object.keys(state.levelOzelCounts || {});
    if (!usedCodes.length || !state.ozelData) return [];

    const ehliyetCodes = usedCodes.filter((c) => state.ozelData[c] && state.ozelData[c].kategori === "ehliyet");
    const dilCodes = usedCodes.filter((c) => state.ozelData[c] && state.ozelData[c].kategori === "dil");
    const vardiyaCodes = usedCodes.filter((c) => c === "7248" || c === "7300");
    const presets = [];

    if (ehliyetCodes.length) {
      presets.push({ id: "ehliyet", label: "Tüm Sürücü Belgeleri", codes: ehliyetCodes });
    }
    if (dilCodes.length) {
      presets.push({ id: "dil", label: "YDS / Yabancı Dil", codes: dilCodes });
    }
    if (state.levelOzelCounts["6551"]) {
      presets.push({ id: "6551", label: "ÖGG Kimlik Kartı (6551)", codes: ["6551"] });
    }
    if (state.levelOzelCounts["6225"]) {
      presets.push({ id: "6225", label: "Bilgisayar Sertifikası (6225)", codes: ["6225"] });
    }
    if (vardiyaCodes.length) {
      presets.push({ id: "vardiya", label: "Vardiya Şartları", codes: vardiyaCodes });
    }
    return presets;
  }

  function updateExcludeOzelTriggerUI() {
    const btn = document.getElementById("excludeOzelTrigger");
    const txtEl = document.getElementById("excludeOzelTriggerText");
    const badgeEl = document.getElementById("excludeOzelCountBadge");
    const clearBtn = document.getElementById("clearExcludedOzelBtn");
    if (!btn || !txtEl || !badgeEl) return;

    const codes = Array.from(state.excludedOzelKodlar);
    if (!codes.length) {
      btn.classList.remove("has-excluded");
      txtEl.textContent = "Hariç tutmak için seçin (örn. D Sınıfı Ehliyet, YDS, ÖGG, Vardiya...)";
      badgeEl.classList.add("hidden");
      if (clearBtn) clearBtn.classList.add("hidden");
      return;
    }

    btn.classList.add("has-excluded");
    badgeEl.textContent = String(codes.length);
    badgeEl.classList.remove("hidden");
    if (clearBtn) clearBtn.classList.remove("hidden");

    const preview = codes
      .slice(0, 2)
      .map((c) => {
        const o = state.ozelData && state.ozelData[c];
        if (!o) return c;
        const short = o.aciklama.length > 26 ? o.aciklama.slice(0, 26) + "…" : o.aciklama;
        return `${c} (${short})`;
      })
      .join(", ");
    txtEl.textContent =
      codes.length > 2
        ? `${codes.length} özel koşul hariç tutuldu: ${preview} +${codes.length - 2}`
        : `Hariç tutulan: ${preview}`;
  }

  function renderExcludeOzelPopover() {
    const listEl = document.getElementById("excludeOzelList");
    const presetsEl = document.getElementById("excludeOzelPresets");
    if (!listEl || !presetsEl || !state.ozelData) return;

    const presets = getExcludeOzelPresets();
    if (presets.length) {
      presetsEl.classList.remove("hidden");
      presetsEl.innerHTML = presets
        .map((p) => {
          const allSelected = p.codes.every((c) => state.excludedOzelKodlar.has(c));
          return `<button type="button" class="exclude-preset-pill ${allSelected ? "active" : ""}" data-exclude-preset="${escapeHtml(p.id)}" title="Bu gruptaki koşulları topluca hariç tut / geri al">
            ${allSelected ? "✓ " : "✕ "}${escapeHtml(p.label)}
          </button>`;
        })
        .join("");
    } else {
      presetsEl.classList.add("hidden");
      presetsEl.innerHTML = "";
    }

    const usedCodes = Object.keys(state.levelOzelCounts || {});
    const qTokens = normSearch(state.excludeOzelQuery).split(" ").filter(Boolean);

    const items = usedCodes
      .map((code) => {
        const o = state.ozelData[code] || { kod: code, aciklama: "Özel koşul", kategori: "diger" };
        const usage = state.levelOzelCounts[code] || { kadro: 0, kont: 0 };
        const catLabel = OZEL_CAT_LABELS[o.kategori] || "";
        const blob = normSearch(`${code} ${o.aciklama} ${catLabel}`);
        return { code, o, usage, blob };
      })
      .filter((item) => qTokens.every((t) => item.blob.includes(t)))
      .sort((a, b) => {
        const ca = OZEL_CAT_ORDER[a.o.kategori] || 99;
        const cb = OZEL_CAT_ORDER[b.o.kategori] || 99;
        return ca - cb || compareTr(a.code, b.code);
      });

    if (!items.length) {
      listEl.innerHTML = `<div class="combo-empty">Aramanızla eşleşen özel koşul bulunamadı.</div>`;
      return;
    }

    listEl.innerHTML = items
      .map(({ code, o, usage }) => {
        const checked = state.excludedOzelKodlar.has(code);
        const cat = o.kategori || "diger";
        return `
          <label class="exclude-option-row ${checked ? "is-excluded" : ""}">
            <input type="checkbox" data-exclude-check="${escapeHtml(code)}" ${checked ? "checked" : ""} />
            <div class="exclude-opt-body">
              <span class="ozel-code-pill ozel-cat-${escapeHtml(cat)}">${escapeHtml(code)}</span>
              <span>${escapeHtml(o.aciklama)}</span>
            </div>
            <span class="exclude-opt-count">${fmtNum(usage.kadro)} kadro</span>
          </label>
        `;
      })
      .join("");
  }

  function openExcludeOzelPopover() {
    const pop = document.getElementById("excludeOzelPopover");
    const trig = document.getElementById("excludeOzelTrigger");
    if (!pop || !trig) return;
    renderExcludeOzelPopover();
    pop.classList.remove("hidden");
    trig.setAttribute("aria-expanded", "true");
    const inp = document.getElementById("excludeOzelSearchInput");
    if (inp) inp.focus();
  }

  function closeExcludeOzelPopover() {
    const pop = document.getElementById("excludeOzelPopover");
    const trig = document.getElementById("excludeOzelTrigger");
    if (!pop || !trig) return;
    pop.classList.add("hidden");
    trig.setAttribute("aria-expanded", "false");
  }

  function toggleExcludeOzelKod(code, notify = false) {
    if (!code) return;
    const willExclude = !state.excludedOzelKodlar.has(code);
    if (willExclude) {
      state.excludedOzelKodlar.add(code);
      if (state.ozelKod === code) {
        state.ozelKod = "";
        const sel = document.getElementById("filterOzelKod");
        if (sel) sel.value = "";
      }
      if (notify) showToast(`${code} özel koşulu isteyen kadrolar listeden çıkarıldı`);
    } else {
      state.excludedOzelKodlar.delete(code);
      if (notify) showToast(`${code} hariç tutma filtresi kaldırıldı`);
    }
    state.page = 1;
    updateExcludeOzelTriggerUI();
    renderExcludeOzelPopover();
    applyRobotFilters();
    if (state.activeDetailKod) openDetailModal(state.activeDetailKod);
  }

  // =========================================================================
  // Filtering & Rendering (Tab 1: Robot)
  // =========================================================================

  function getEligibleCodesForSelectedMezun() {
    if (state.selectedSingleNit) {
      return new Set([state.selectedSingleNit]);
    }
    if (state.selectedDirectNit) {
      return new Set([state.selectedDirectNit]);
    }
    if (state.transientUniversalNit) {
      return new Set([state.transientUniversalNit]);
    }
    if (!state.selectedMezunId) return null;
    const uni = state.levelData.genelKod;
    const allNits = Array.isArray(state.levelData.mezunToNitelik[state.selectedMezunId])
      ? state.levelData.mezunToNitelik[state.selectedMezunId]
      : [uni];

    if (state.mezunScope === "specific") {
      return new Set(allNits.filter((c) => c !== uni));
    }
    if (state.mezunScope === "universal") {
      return new Set([uni]);
    }
    return new Set(allNits);
  }

  function applyRobotFilters() {
    const ld = state.levelData;
    if (!ld) return;

    const eligibleSet = getEligibleCodesForSelectedMezun();
    const queryTokens = normSearch(state.query).split(" ").filter(Boolean);

    // Çapraz düzey 9 haneli ÖSYM kodu tespiti
    checkCrossLevelOsymCode(state.query.trim());

    const filtered = [];
    for (const entry of state.kadroSearchIndex) {
      const k = entry.kadro;

      // 1. Mezuniyet / Nitelik eşleşmesi
      if (eligibleSet !== null) {
        if (eligibleSet.size === 0) continue;
        let ok = false;
        for (const c of k.ogrenim) {
          if (eligibleSet.has(c)) {
            ok = true;
            break;
          }
        }
        if (!ok) continue;
      }

      // 2. Temel dropdown filtreleri
      if (state.il && k.il !== state.il) continue;
      if (state.kurum && k.kurum !== state.kurum) continue;
      if (state.unvan && k.unvan !== state.unvan) continue;
      if (state.istihdam && k.istihdam !== state.istihdam) continue;

      // 3. Cinsiyet filtresi (1101 Erkek, 1103 Kadın)
      if (state.cinsiyet === "erkek" && k.ozel.includes("1103")) continue;
      if (state.cinsiyet === "kadin" && k.ozel.includes("1101")) continue;

      // 4. Özel koşul durumu & Hariç tutulan özel koşullar
      if (state.ozelDurum === "none" && k.ozel.length > 0) continue;
      if (state.ozelDurum === "has" && k.ozel.length === 0) continue;
      if (state.ozelKod && !k.ozel.includes(state.ozelKod)) continue;
      if (state.excludedOzelKodlar.size > 0) {
        let excludedHit = false;
        for (const oc of k.ozel) {
          if (state.excludedOzelKodlar.has(oc)) {
            excludedHit = true;
            break;
          }
        }
        if (excludedHit) continue;
      }

      // 5. Serbest metin / Tercih Kodu / Nitelik Kodu arama (çok kelimeli VE)
      if (queryTokens.length > 0) {
        let matchAll = true;
        for (const tok of queryTokens) {
          if (!entry.searchBlob.includes(tok)) {
            matchAll = false;
            break;
          }
        }
        if (!matchAll) continue;
      }

      filtered.push(k);
    }

    // Sıralama
    filtered.sort((a, b) => {
      switch (state.sort) {
        case "adet_desc":
          return b.adet - a.adet || compareTr(a.kod, b.kod);
        case "il_asc":
          return compareTr(a.il, b.il) || compareTr(a.kurum, b.kurum);
        case "kurum_asc":
          return compareTr(a.kurum, b.kurum) || compareTr(a.unvan, b.unvan);
        case "ozel_asc":
          return a.ozel.length - b.ozel.length || b.adet - a.adet || compareTr(a.kod, b.kod);
        case "kod_asc":
        default:
          return compareTr(a.kod, b.kod);
      }
    });

    state.lastFiltered = filtered;
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (state.page > totalPages) state.page = 1;

    renderRobotKpis(filtered);
    renderActiveFilterChips();
    renderRobotResults(filtered);
    renderPagination(filtered.length);
  }

  function checkCrossLevelOsymCode(rawQuery) {
    const hintEl = document.getElementById("crossLevelHint");
    if (!/^\d{9}$/.test(rawQuery)) {
      hintEl.classList.add("hidden");
      return;
    }
    const prefix = rawQuery[0];
    const targetLevel = Object.keys(LEVEL_CONFIG).find((lvl) => LEVEL_CONFIG[lvl].osymPrefix === prefix);
    if (targetLevel && targetLevel !== state.level) {
      const cfg = LEVEL_CONFIG[targetLevel];
      hintEl.innerHTML = `
        <span><strong>${escapeHtml(rawQuery)}</strong> tercih kodu <strong>${escapeHtml(cfg.name)} (${escapeHtml(cfg.tableLabel)})</strong> tablosuna aittir.</span>
        <button type="button" class="btn-switch-level" id="switchLevelForCodeBtn">${escapeHtml(cfg.name)} sekmesine geç ve göster &rarr;</button>
      `;
      hintEl.classList.remove("hidden");
      document.getElementById("switchLevelForCodeBtn").addEventListener("click", async () => {
        state.level = targetLevel;
        await loadActivePeriodAndLevel(true);
      });
    } else {
      hintEl.classList.add("hidden");
    }
  }

  function renderRobotKpis(list) {
    let kontenjan = 0;
    const kurumSet = new Set();
    const ilSet = new Set();
    for (const k of list) {
      kontenjan += k.adet;
      if (k.kurum) kurumSet.add(k.kurum);
      if (k.il) ilSet.add(k.il);
    }
    document.getElementById("resKadroCount").textContent = fmtNum(list.length);
    document.getElementById("resKontenjanCount").textContent = fmtNum(kontenjan);
    document.getElementById("resKurumCount").textContent = fmtNum(kurumSet.size);
    document.getElementById("resIlCount").textContent = fmtNum(ilSet.size);
  }

  function renderActiveFilterChips() {
    const box = document.getElementById("activeFilterChips");
    const chips = [];

    if (state.selectedMezunId) {
      const m = state.mezunMap.get(state.selectedMezunId);
      if (m) {
        chips.push({ key: "mezun", label: `Mezuniyet: ${getMezunCodeLabel(m)} ${getMezunDisplayName(m)}` });
      }
    } else if (state.selectedDirectNit) {
      const isUni = state.levelData && state.selectedDirectNit === state.levelData.genelKod;
      chips.push({
        key: "directNit",
        label: isUni ? `Genel Nitelik Kodu: ${state.selectedDirectNit}` : `Öğrenim Nitelik Kodu: ${state.selectedDirectNit}`
      });
    } else if (state.transientUniversalNit) {
      chips.push({
        key: "transientUni",
        label: `Genel Nitelik Kodu: ${state.transientUniversalNit}`
      });
    }
    if (state.selectedSingleNit && state.selectedSingleNit !== state.selectedDirectNit) {
      chips.push({ key: "singleNit", label: `Nitelik Kodu: ${state.selectedSingleNit}` });
    }
    if (state.query.trim()) chips.push({ key: "query", label: `Arama: "${state.query.trim()}"` });
    if (state.il) chips.push({ key: "il", label: `İl: ${state.il}` });
    if (state.kurum) chips.push({ key: "kurum", label: `Kurum: ${state.kurum}` });
    if (state.unvan) chips.push({ key: "unvan", label: `Unvan: ${state.unvan}` });
    if (state.istihdam) chips.push({ key: "istihdam", label: `İstihdam: ${state.istihdam}` });
    if (state.cinsiyet) {
      chips.push({ key: "cinsiyet", label: `Cinsiyet: ${state.cinsiyet === "erkek" ? "Erkek" : "Kadın"}` });
    }
    if (state.ozelDurum === "none") chips.push({ key: "ozelDurum", label: "Sadece Özel Koşulsuz" });
    if (state.ozelDurum === "has") chips.push({ key: "ozelDurum", label: "Özel Koşul İçerenler" });
    if (state.ozelKod) chips.push({ key: "ozelKod", label: `Özel Koşul: ${state.ozelKod}` });
    for (const exCode of state.excludedOzelKodlar) {
      const o = state.ozelData && state.ozelData[exCode];
      const shortTxt = o ? (o.aciklama.length > 34 ? o.aciklama.slice(0, 34) + "…" : o.aciklama) : "";
      chips.push({
        key: `excl:${exCode}`,
        label: shortTxt ? `Hariç: ${exCode} (${shortTxt})` : `Hariç: ${exCode}`,
        excluded: true
      });
    }

    if (!chips.length) {
      box.classList.add("hidden");
      box.innerHTML = "";
      return;
    }

    box.classList.remove("hidden");
    box.innerHTML = chips
      .map(
        (c) => `<span class="filter-chip ${c.excluded ? "excluded" : ""}">${escapeHtml(c.label)}<button type="button" data-remove-chip="${escapeHtml(c.key)}" aria-label="Filtreyi kaldır">&times;</button></span>`
      )
      .join("");
  }

  function istihdamClass(val) {
    const v = normSearch(val);
    if (v.includes("kit")) return "istihdam-kit";
    if (v.includes("sozlesmeli")) return "istihdam-soz";
    return "istihdam-memur";
  }

  function renderRobotResults(list) {
    const container = document.getElementById("resultsContainer");

    if (!list.length) {
      container.innerHTML = `
        <div class="empty-state">
          <h3>Seçtiğiniz filtrelere uygun kadro bulunamadı</h3>
          <p>
            ${
              state.selectedMezunId && state.mezunScope === "specific" && hasGeneralOpenings()
                ? `Bu mezuniyetin özel nitelik kodlarında bu dönem (veya seçtiğiniz ilde) kadro açılmamış olabilir. <strong>"Bölüme Özel + Genel (${escapeHtml(state.levelData.genelKod)})"</strong> seçeneğini deneyebilirsiniz.`
                : "Arama kelimesini veya il/kurum/özel koşul filtrelerini genişleterek tekrar deneyebilirsiniz."
            }
          </p>
          <button type="button" class="btn-primary" id="emptyResetBtn">Filtreleri Temizle</button>
        </div>
      `;
      const btn = document.getElementById("emptyResetBtn");
      if (btn) btn.addEventListener("click", resetAllRobotFilters);
      return;
    }

    const start = (state.page - 1) * PAGE_SIZE;
    const slice = list.slice(start, start + PAGE_SIZE);
    const eligibleSet = getEligibleCodesForSelectedMezun();
    const uni = state.levelData.genelKod;
    const shortlistIndexMap = new Map(state.shortlist.map((s, idx) => [s.kod, idx + 1]));

    if (state.viewMode === "table") {
      container.innerHTML = renderTableHtml(slice, eligibleSet, shortlistIndexMap);
      return;
    }

    const cardsHtml = slice
      .map((k) => {
        const rank = shortlistIndexMap.get(k.kod);
        const isAdded = Boolean(rank);
        const locParts = [k.il, k.ilce].filter(Boolean).join(" / ");
        const sinifDer = [k.sinif, k.derece ? `${k.derece}. Derece` : ""].filter(Boolean).join(" · ");

        // Match type badge if mezuniyet or direct nitelik selected
        let matchTag = "";
        if (state.selectedMezunId && eligibleSet) {
          const hasSpec = k.ogrenim.some((c) => c !== uni && eligibleSet.has(c));
          matchTag = hasSpec
            ? `<span class="meta-tag match-spec">Bölümünüze Özel</span>`
            : `<span class="meta-tag match-genel">Genel (${escapeHtml(uni)})</span>`;
        } else if ((state.selectedDirectNit === uni || state.transientUniversalNit === uni) && eligibleSet) {
          matchTag = `<span class="meta-tag match-genel">Genel (${escapeHtml(uni)})</span>`;
        }

        // Öğrenim nitelikleri badges
        const ogrenimBadges = k.ogrenim.length
          ? k.ogrenim
              .map((code) => {
                const nit = state.levelData.nitelikler[code];
                const isMatched = eligibleSet && eligibleSet.has(code);
                const shortDesc = nit ? nit.aciklama : "";
                const snippet = shortDesc.length > 52 ? shortDesc.slice(0, 52) + "…" : shortDesc;
                return `<button type="button" class="nit-badge ${isMatched ? "matched" : ""}" data-open-detail="${escapeHtml(k.kod)}" title="${escapeHtml(shortDesc)}">
                  <code>${escapeHtml(code)}</code>
                  <span>${escapeHtml(snippet)}</span>
                </button>`;
              })
              .join("")
          : `<span class="meta-tag match-genel">Öğrenim koşulu özel şartta belirtilmiştir</span>`;

        // Özel koşullar — doğrudan okunabilir kutu + tek tıkla hariç tutma!
        let ozelHtml = "";
        if (k.ozel.length > 0) {
          const rows = k.ozel
            .map((code) => {
              const obj = state.ozelData[code];
              const cat = obj ? obj.kategori : "diger";
              const desc = obj ? obj.aciklama : "Özel koşul açıklaması";
              return `<div class="ozel-inline-row">
                <span class="ozel-code-pill ozel-cat-${escapeHtml(cat)}">${escapeHtml(code)}</span>
                <span>${escapeHtml(desc)}</span>
                <button type="button" class="btn-quick-exclude" data-exclude-ozel="${escapeHtml(code)}" title="Bu özel koşulu (${escapeHtml(code)}) isteyen kadroları sonuçlardan çıkar">&times; Hariç Tut</button>
              </div>`;
            })
            .join("");
          ozelHtml = `<div class="ozel-list-inline">${rows}</div>`;
        } else if (!k.aciklama) {
          ozelHtml = `<div class="no-ozel-note">✓ Ek özel koşul (sertifika, ehliyet, cinsiyet vb.) aranmamaktadır.</div>`;
        }

        const aciklamaHtml = k.aciklama
          ? `<div class="kadro-aciklama-note"><strong>📌 Kılavuz Açıklaması:</strong> <span>${escapeHtml(k.aciklama)}</span></div>`
          : "";

        return `
          <article class="kadro-card ${isAdded ? "in-shortlist" : ""}">
            <div class="kadro-top">
              <div class="kadro-head-left">
                <div class="kadro-code-bar">
                  <button type="button" class="osym-code-chip" data-copy-code="${escapeHtml(k.kod)}" title="ÖSYM tercih kodunu kopyala">
                    <span>${escapeHtml(k.kod)}</span>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                  </button>
                  <span class="meta-tag ${istihdamClass(k.istihdam)}">${escapeHtml(k.istihdam)}</span>
                  ${k.teskilat ? `<span class="meta-tag">${escapeHtml(k.teskilat)}</span>` : ""}
                  ${sinifDer ? `<span class="meta-tag">${escapeHtml(sinifDer)}</span>` : ""}
                  ${matchTag}
                </div>
                <h3 class="kadro-kurum">${escapeHtml(k.kurum)}${k.birim ? ` <small style="font-weight:500;color:#64748b">(${escapeHtml(k.birim)})</small>` : ""}</h3>
                <div class="kadro-unvan-loc">
                  <span class="kadro-unvan">${escapeHtml(k.unvan)}</span>
                  <span class="kadro-loc">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                    ${escapeHtml(locParts)}
                  </span>
                </div>
              </div>
              <div class="kadro-head-right">
                <div class="kontenjan-box">
                  <strong>${fmtNum(k.adet)}</strong>
                  <span>Kontenjan</span>
                </div>
              </div>
            </div>

            <div class="kadro-conditions">
              <div class="cond-group">
                <span class="cond-label">Öğrenim:</span>
                ${ogrenimBadges}
              </div>
              ${ozelHtml}
              ${aciklamaHtml}
            </div>

            <div class="kadro-footer">
              <div class="kadro-footer-left">
                <button type="button" class="btn-detail" data-open-detail="${escapeHtml(k.kod)}">
                  Tüm Koşulları &amp; Detayları Oku
                </button>
                ${(() => {
                  const best = pickBestHistoricalForKadro(k, eligibleSet);
                  if (best) {
                    const latest = getLatestYearEntry(best.hist);
                    const scoreSnippet = latest && latest.min !== "-"
                      ? `${latest.year} Min: ${formatHistScore(latest.min)}`
                      : `Ort: ${formatHistScore(best.hist.ortPuan)}`;
                    return `<a href="${escapeHtml(best.hist.url)}" target="_blank" rel="noopener" class="btn-hist-link" title="${escapeHtml(best.code)} nitelik kodunun ${escapeHtml(getHistYearRange())} OnlinePDR atama istatistikleri ve taban puanları">
                      📊 ${escapeHtml(best.code)} Geçmiş Yıllar (${escapeHtml(scoreSnippet)}) &#8599;
                    </a>`;
                  }
                  return `<a href="${escapeHtml(getLevelHistoricalUrl())}" target="_blank" rel="noopener" class="btn-hist-link" title="OnlinePDR ${escapeHtml(LEVEL_CONFIG[state.level].name)} geçmiş yıllar istatistikleri">
                    📊 Geçmiş Yıllar (${escapeHtml(getHistYearRange())}) &#8599;
                  </a>`;
                })()}
              </div>
              <button type="button" class="btn-add-shortlist ${isAdded ? "added" : ""}" data-toggle-shortlist="${escapeHtml(k.kod)}">
                ${isAdded ? `✓ Tercih Listemde (#${rank})` : "+ Tercih Listeme Ekle"}
              </button>
            </div>
          </article>
        `;
      })
      .join("");

    container.innerHTML = cardsHtml;
  }

  function renderTableHtml(slice, eligibleSet, shortlistIndexMap) {
    const rows = slice
      .map((k) => {
        const rank = shortlistIndexMap.get(k.kod);
        const isAdded = Boolean(rank);
        const loc = [k.il, k.ilce].filter(Boolean).join(" / ");
        const ogrenimStr = k.ogrenim
          .map((c) => {
            const matched = eligibleSet && eligibleSet.has(c);
            return `<span class="nit-badge ${matched ? "matched" : ""}" style="padding:1px 6px;margin:1px" data-open-detail="${escapeHtml(k.kod)}"><code>${escapeHtml(c)}</code></span>`;
          })
          .join(" ");
        const ozelParts = [];
        if (k.ozel.length) {
          ozelParts.push(
            k.ozel
              .map((c) => {
                const o = state.ozelData[c];
                const cat = o ? o.kategori : "diger";
                return `<span class="ozel-code-pill ozel-cat-${escapeHtml(cat)}" title="${escapeHtml(o ? o.aciklama : "")}" style="margin:1px;display:inline-block">${escapeHtml(c)}</span>`;
              })
              .join(" ")
          );
        }
        if (k.aciklama) {
          ozelParts.push(
            `<button type="button" class="aciklama-table-pill" data-open-detail="${escapeHtml(k.kod)}" title="${escapeHtml(k.aciklama)}">📌 Açıklama</button>`
          );
        }
        const ozelStr = ozelParts.length
          ? ozelParts.join(" ")
          : `<span style="color:#0f766e;font-size:12px">Yok</span>`;

        return `
          <tr class="${isAdded ? "in-shortlist" : ""}">
            <td>
              <button type="button" class="osym-code-chip" style="font-size:12.5px;padding:2px 7px" data-copy-code="${escapeHtml(k.kod)}">${escapeHtml(k.kod)}</button>
            </td>
            <td>
              <strong>${escapeHtml(k.kurum)}</strong>
              ${k.birim ? `<div style="font-size:11.8px;color:#64748b">${escapeHtml(k.birim)}</div>` : ""}
              <div style="font-size:11.8px;color:#64748b">${escapeHtml(k.istihdam)}${k.sinif ? ` · ${escapeHtml(k.sinif)}/${escapeHtml(k.derece)}` : ""}</div>
            </td>
            <td><strong>${escapeHtml(k.unvan)}</strong></td>
            <td>${escapeHtml(loc)}</td>
            <td style="text-align:center"><strong>${fmtNum(k.adet)}</strong></td>
            <td>${ogrenimStr || "-"}</td>
            <td>${ozelStr}</td>
            <td style="white-space:nowrap">
              <button type="button" class="btn-detail" style="padding:4px 8px;font-size:12px" data-open-detail="${escapeHtml(k.kod)}">Detay</button>
              ${(() => {
                const best = pickBestHistoricalForKadro(k, eligibleSet);
                const href = best ? best.hist.url : getLevelHistoricalUrl();
                const tip = best
                  ? `${best.code} Geçmiş Yıllar (${getHistYearRange()}) · Ort: ${formatHistScore(best.hist.ortPuan)}`
                  : `${LEVEL_CONFIG[state.level].name} Geçmiş Yıllar İstatistikleri`;
                return `<a href="${escapeHtml(href)}" target="_blank" rel="noopener" class="btn-hist-link" style="padding:4px 7px;font-size:12px" title="${escapeHtml(tip)}">📊</a>`;
              })()}
              <button type="button" class="btn-add-shortlist ${isAdded ? "added" : ""}" style="padding:4px 8px;font-size:12px" data-toggle-shortlist="${escapeHtml(k.kod)}">${isAdded ? `#${rank}` : "+ Ekle"}</button>
            </td>
          </tr>
        `;
      })
      .join("");

    return `
      <div class="table-scroll-wrap">
        <table class="kadro-table">
          <thead>
            <tr>
              <th>ÖSYM Kodu</th>
              <th>Kurum / İstihdam</th>
              <th>Unvan</th>
              <th>İl / İlçe</th>
              <th style="text-align:center">Adet</th>
              <th>Öğrenim</th>
              <th>Özel Koşullar</th>
              <th>İşlem</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  }

  function renderPagination(totalItems) {
    const bar = document.getElementById("paginationBar");
    const totalPages = Math.ceil(totalItems / PAGE_SIZE);
    if (totalPages <= 1) {
      bar.classList.add("hidden");
      return;
    }

    const start = (state.page - 1) * PAGE_SIZE + 1;
    const end = Math.min(totalItems, state.page * PAGE_SIZE);

    const pages = [];
    const addBtn = (p, label, disabled = false, active = false) => {
      pages.push(
        `<button type="button" class="page-btn ${active ? "active" : ""}" data-page="${p}" ${disabled ? "disabled" : ""}>${label}</button>`
      );
    };

    addBtn(state.page - 1, "&laquo; Önceki", state.page <= 1);

    const windowStart = Math.max(1, state.page - 2);
    const windowEnd = Math.min(totalPages, state.page + 2);
    if (windowStart > 1) {
      addBtn(1, "1", false, state.page === 1);
      if (windowStart > 2) pages.push(`<span style="padding:0 4px;color:#94a3b8">…</span>`);
    }
    for (let p = windowStart; p <= windowEnd; p++) {
      addBtn(p, String(p), false, p === state.page);
    }
    if (windowEnd < totalPages) {
      if (windowEnd < totalPages - 1) pages.push(`<span style="padding:0 4px;color:#94a3b8">…</span>`);
      addBtn(totalPages, String(totalPages), false, state.page === totalPages);
    }

    addBtn(state.page + 1, "Sonraki &raquo;", state.page >= totalPages);

    bar.innerHTML = `
      <div class="page-info">${fmtNum(totalItems)} kadrodan <strong>${fmtNum(start)}–${fmtNum(end)}</strong> arası gösteriliyor (Sayfa ${state.page} / ${totalPages})</div>
      <div class="page-buttons">${pages.join("")}</div>
    `;
    bar.classList.remove("hidden");
  }

  // =========================================================================
  // Mezuniyet & Genel Kod (4001 / 3001 / 2001) Combobox (Tab 1)
  // =========================================================================

  function updateMezunUniversalHint(rawText) {
    const hintEl = document.getElementById("mezunUniversalHint");
    if (!hintEl || !state.levelData) return;
    const rawTrim = String(rawText || "").trim();
    const uniTarget = UNIVERSAL_CODE_TO_LEVEL[rawTrim];

    if (uniTarget && uniTarget !== state.level) {
      const targetCfg = LEVEL_CONFIG[uniTarget];
      const curCfg = LEVEL_CONFIG[state.level];
      hintEl.innerHTML = `
        <span><strong>${escapeHtml(rawTrim)}</strong> bir mezuniyet (bölüm) kodu değil, <strong>${escapeHtml(targetCfg.name)} (${escapeHtml(targetCfg.tableLabel)})</strong> düzeyinin Genel Nitelik Kodudur <em>(şu an ${escapeHtml(curCfg.name)} sekmesindesiniz)</em>.</span>
        <button type="button" class="btn-switch-level" data-switch-level-nit="${escapeHtml(uniTarget)}|${escapeHtml(rawTrim)}">${escapeHtml(targetCfg.name)} sekmesine geç ve ${escapeHtml(rawTrim)} kadrolarını listele &rarr;</button>
      `;
      hintEl.classList.remove("hidden");
      return;
    }
    hintEl.classList.add("hidden");
  }

  function handleMezunInputTyping(rawVal) {
    const mezunClear = document.getElementById("robotMezunInputClear");
    mezunClear.classList.toggle("hidden", !rawVal);

    // Kullanıcı daha önce bir bölüm veya doğrudan nitelik seçmişken kutuyu elle değiştirirse önceki seçimi temizle
    if (state.selectedMezunId || state.selectedDirectNit) {
      state.selectedMezunId = null;
      state.selectedDirectNit = null;
      state.selectedSingleNit = null;
      document.getElementById("selectedMezunSummary").classList.add("hidden");
      document.getElementById("clearMezuniyetBtn").classList.add("hidden");
    }

    const rawTrim = rawVal.trim();
    const uniTarget = UNIVERSAL_CODE_TO_LEVEL[rawTrim];
    const prevTransient = state.transientUniversalNit;

    if (uniTarget && uniTarget === state.level) {
      state.transientUniversalNit = rawTrim;
    } else {
      state.transientUniversalNit = null;
    }

    updateMezunUniversalHint(rawTrim);
    renderMezunDropdown(rawVal);

    if (prevTransient !== state.transientUniversalNit) {
      state.page = 1;
      applyRobotFilters();
    }
  }

  function renderMezunDropdown(searchText) {
    const dd = document.getElementById("robotMezunDropdown");
    if (!state.levelData) return;

    const rawTrim = String(searchText || "").trim();
    const normVal = normSearch(searchText);
    const tokens = normVal.split(" ").filter(Boolean);
    const uni = state.levelData.genelKod;
    const uniNit = state.levelData.nitelikler[uni];
    const cfg = LEVEL_CONFIG[state.level];
    const uniTarget = UNIVERSAL_CODE_TO_LEVEL[rawTrim];

    // 1. Kullanıcı tam olarak 4001 / 3001 / 2001 yazdıysa özel bilgilendirme ve tek tık aksiyonu göster
    if (uniTarget) {
      if (uniTarget === state.level) {
        const kCount = uniNit ? uniNit.kadroSayisi : 0;
        const kont = uniNit ? uniNit.kontenjan : 0;
        dd.innerHTML = `
          <div class="combo-special-notice">
            <strong>ℹ️ ${escapeHtml(rawTrim)} Genel Nitelik Kodudur:</strong>
            ${escapeHtml(rawTrim)} bir bölüm mezuniyet kodu değil, <strong>herhangi bir ${escapeHtml(cfg.name.toLowerCase())} programından mezun olan tüm adayların</strong> başvurabildiği genel öğrenim kodudur. Aşağıdaki sonuçlar otomatik olarak <strong>${escapeHtml(rawTrim)}</strong> kadrolarına filtrelendi:
          </div>
          <button type="button" class="combo-special-btn" data-pick-direct-nit="${escapeHtml(rawTrim)}" role="option">
            <div class="combo-left">
              <span class="combo-code">${escapeHtml(rawTrim)}</span>
              <span class="combo-name"><strong>Sadece ${escapeHtml(rawTrim)} Genel ${escapeHtml(cfg.name)} Kadrolarını Göster</strong> — ${escapeHtml(uniNit ? uniNit.aciklama : "")}</span>
            </div>
            <span class="combo-right">${fmtNum(kCount)} kadro (${fmtNum(kont)} kont.) · Sabitle &rarr;</span>
          </button>
          <div style="padding:6px 10px 4px;font-size:12px;color:#64748b">
            İpucu: Kendi bölümünüze özel kadroları ve ${escapeHtml(rawTrim)} genel kadrolarını bir arada görmek için bu kutuya <strong>mezun olduğunuz bölüm adını</strong> (örn. İşletme, Psikoloji, Adalet) veya mezuniyet kodunu yazabilirsiniz.
          </div>
        `;
      } else {
        const targetCfg = LEVEL_CONFIG[uniTarget];
        dd.innerHTML = `
          <div class="combo-special-notice cross-level">
            <strong>🔄 Farklı Öğrenim Düzeyi Genel Kodu:</strong>
            Yazdığınız <strong>${escapeHtml(rawTrim)}</strong> kodu bir bölüm mezuniyet kodu değil, <strong>${escapeHtml(targetCfg.name)} (${escapeHtml(targetCfg.tableLabel)})</strong> mezunlarının ortak genel nitelik kodudur. Şu an <strong>${escapeHtml(cfg.name)}</strong> sekmesindesiniz.
          </div>
          <button type="button" class="combo-special-btn cross-level" data-switch-level-nit="${escapeHtml(uniTarget)}|${escapeHtml(rawTrim)}" role="option">
            <div class="combo-left">
              <span class="combo-code">${escapeHtml(rawTrim)}</span>
              <span class="combo-name"><strong>${escapeHtml(targetCfg.name)} Sekmesine Geç ve ${escapeHtml(rawTrim)} Genel Kadrolarını Listele</strong></span>
            </div>
            <span class="combo-right">${escapeHtml(targetCfg.name)} &rarr;</span>
          </button>
        `;
      }
      dd.classList.remove("hidden");
      document.getElementById("robotMezunInput").setAttribute("aria-expanded", "true");
      return;
    }

    // 2. Üst kısayol kartları (kutu boşken / "genel" yazılınca genel kod kısayolu veya 4 haneli nitelik kodu kısayolu)
    let specialTopHtml = "";
    const isGeneralKeyword =
      !rawTrim ||
      (rawTrim.length >= 3 && uni.startsWith(rawTrim)) ||
      ["genel", "herhangi", "duz", "memur"].some((kw) => normVal.includes(kw));

    if (isGeneralKeyword && uniNit && uniNit.kadroSayisi > 0) {
      specialTopHtml += `
        <button type="button" class="combo-special-btn" data-pick-direct-nit="${escapeHtml(uni)}" role="option">
          <div class="combo-left">
            <span class="combo-code">${escapeHtml(uni)}</span>
            <span class="combo-name"><strong>Sadece ${escapeHtml(uni)} Genel ${escapeHtml(cfg.name)} Kadrolarını Listele</strong> (Herhangi bir ${escapeHtml(cfg.name.toLowerCase())} mezuniyeti)</span>
          </div>
          <span class="combo-right">${fmtNum(uniNit.kadroSayisi)} kadro (${fmtNum(uniNit.kontenjan)} kont.)</span>
        </button>
      `;
    } else if (/^\d{4}$/.test(rawTrim) && state.levelData.nitelikler[rawTrim]) {
      const directNit = state.levelData.nitelikler[rawTrim];
      const shortNitDesc = directNit.aciklama.length > 70 ? directNit.aciklama.slice(0, 70) + "…" : directNit.aciklama;
      specialTopHtml += `
        <button type="button" class="combo-special-btn" data-pick-direct-nit="${escapeHtml(rawTrim)}" role="option">
          <div class="combo-left">
            <span class="combo-code">${escapeHtml(rawTrim)}</span>
            <span class="combo-name"><strong>${escapeHtml(rawTrim)} Öğrenim Nitelik Koduyla Doğrudan Filtrele</strong> — ${escapeHtml(shortNitDesc)}</span>
          </div>
          <span class="combo-right">${fmtNum(directNit.kadroSayisi)} kadro (${fmtNum(directNit.kontenjan)} kont.)</span>
        </button>
      `;
    }

    let matches = state.mezunSearchIndex;
    if (tokens.length > 0) {
      matches = matches.filter((m) => tokens.every((t) => m.searchBlob.includes(t)));
    }

    // Kod tam eşleşmelerini ve aktif kadrosu olanları öne çıkar
    const sorted = matches.slice().sort((a, b) => {
      if (rawTrim) {
        const aExact = a.codeLabel.startsWith(rawTrim) ? 1 : 0;
        const bExact = b.codeLabel.startsWith(rawTrim) ? 1 : 0;
        if (aExact !== bExact) return bExact - aExact;
      }
      if (a.specKadroCount !== b.specKadroCount) {
        return b.specKadroCount - a.specKadroCount;
      }
      return compareTr(a.label, b.label);
    });

    const top = sorted.slice(0, 60);
    if (!top.length && !specialTopHtml) {
      dd.innerHTML = `<div class="combo-empty">"${escapeHtml(searchText)}" ile eşleşen mezuniyet kodu veya bölüm bulunamadı.<div style="margin-top:4px;font-size:12px">Farklı bir öğrenim düzeyine (Lisans / Ön Lisans / Ortaöğretim) ait kod arıyorsanız üstten düzeyi değiştirebilirsiniz.</div></div>`;
    } else {
      const dividerHtml =
        specialTopHtml && top.length
          ? `<div class="combo-section-divider">Mezuniyet Bölümü / Programı Seçin (${fmtNum(matches.length)})</div>`
          : "";
      const hasGen = hasGeneralOpenings();
      const itemsHtml = top
        .map((m) => {
          const rightText =
            m.specKadroCount > 0
              ? `${fmtNum(m.specKadroCount)} özel kadro (${fmtNum(m.specKontenjan)} kont.)`
              : hasGen
                ? `Sadece ${state.levelData.genelKod} genel`
                : "Bu dönem kadro yok";
          return `
            <button type="button" class="combo-item" data-pick-mezun="${escapeHtml(m.id)}" role="option">
              <div class="combo-left">
                <span class="combo-code">${escapeHtml(m.codeLabel)}</span>
                <span class="combo-name">${escapeHtml(m.label)}</span>
              </div>
              <span class="combo-right ${m.specKadroCount === 0 ? "muted" : ""}">${escapeHtml(rightText)}</span>
            </button>
          `;
        })
        .join("");
      dd.innerHTML = specialTopHtml + dividerHtml + itemsHtml;
    }
    dd.classList.remove("hidden");
    document.getElementById("robotMezunInput").setAttribute("aria-expanded", "true");
  }

  function closeMezunDropdown() {
    document.getElementById("robotMezunDropdown").classList.add("hidden");
    document.getElementById("robotMezunInput").setAttribute("aria-expanded", "false");
  }

  function selectMezuniyetInRobot(mezunId) {
    const entry = state.mezunSearchIndex.find((x) => x.id === mezunId);
    if (!entry) return;

    state.selectedMezunId = mezunId;
    state.selectedDirectNit = null;
    state.transientUniversalNit = null;
    state.selectedSingleNit = null;
    state.mezunScope = "all";
    state.page = 1;

    const inp = document.getElementById("robotMezunInput");
    inp.value = `${entry.codeLabel} — ${entry.label}`;
    document.getElementById("robotMezunInputClear").classList.remove("hidden");
    document.getElementById("mezunUniversalHint").classList.add("hidden");
    const clearBtn = document.getElementById("clearMezuniyetBtn");
    clearBtn.textContent = "Mezuniyet Seçimini Kaldır ×";
    clearBtn.classList.remove("hidden");
    closeMezunDropdown();

    renderSelectedMezunSummary(entry);
    updateScopeButtonsUI();
    applyRobotFilters();
    trackEvent("kpss_mezuniyet_select", { mezun_code: entry.codeLabel });
  }

  function selectDirectNitInRobot(nitCode) {
    if (!state.levelData || !state.levelData.nitelikler[nitCode]) return;
    const nit = state.levelData.nitelikler[nitCode];
    const cfg = LEVEL_CONFIG[state.level];
    const isUni = nitCode === state.levelData.genelKod;

    state.selectedMezunId = null;
    state.selectedDirectNit = nitCode;
    state.transientUniversalNit = null;
    state.selectedSingleNit = nitCode;
    state.mezunScope = isUni ? "universal" : "all";
    state.page = 1;

    const inp = document.getElementById("robotMezunInput");
    inp.value = isUni
      ? `${nitCode} — Genel ${cfg.name} Nitelik Kodu (${nit.aciklama})`
      : `${nitCode} — Öğrenim Nitelik Kodu`;
    document.getElementById("robotMezunInputClear").classList.remove("hidden");
    document.getElementById("mezunUniversalHint").classList.add("hidden");
    const clearBtn = document.getElementById("clearMezuniyetBtn");
    clearBtn.textContent = isUni ? "Genel Kod Seçimini Kaldır ×" : "Nitelik Seçimini Kaldır ×";
    clearBtn.classList.remove("hidden");
    closeMezunDropdown();

    renderSelectedDirectNitSummary(nitCode);
    applyRobotFilters();
  }

  async function switchLevelAndSelectUniversal(targetLevel, nitCode) {
    if (!LEVEL_CONFIG[targetLevel]) return;
    state.level = targetLevel;
    await loadActivePeriodAndLevel(false);
    selectDirectNitInRobot(nitCode);
  }

  function clearMezuniyetInRobot() {
    state.selectedMezunId = null;
    state.selectedDirectNit = null;
    state.transientUniversalNit = null;
    state.selectedSingleNit = null;
    state.mezunScope = "all";
    state.page = 1;

    document.getElementById("robotMezunInput").value = "";
    document.getElementById("robotMezunInputClear").classList.add("hidden");
    document.getElementById("mezunUniversalHint").classList.add("hidden");
    document.getElementById("clearMezuniyetBtn").classList.add("hidden");
    document.getElementById("selectedMezunSummary").classList.add("hidden");
    applyRobotFilters();
  }

  function renderHistoricalStripForCodes(codes) {
    const histStrip = document.getElementById("eligibleHistoricalStrip");
    if (!histStrip) return;
    const uni = state.levelData.genelKod;
    const range = getHistYearRange();
    const rowsHtml = codes
      .map((code) => {
        const h = getNitHistorical(code);
        const isUni = code === uni;
        if (!h) {
          return `
            <div class="hist-row">
              <div class="hist-row-metrics">
                <span class="combo-code">${escapeHtml(code)}</span>
                <span style="color:#64748b">${escapeHtml(range)} merkezi atamalarında bu kod için geçmiş kayıt bulunmuyor.</span>
              </div>
              <a href="${escapeHtml(getLevelHistoricalUrl())}" target="_blank" rel="noopener" class="btn-hist-link">
                Tüm ${escapeHtml(LEVEL_CONFIG[state.level].name)} İstatistikleri &#8599;
              </a>
            </div>
          `;
        }
        const latest = getLatestYearEntry(h);
        return `
          <div class="hist-row">
            <div class="hist-row-metrics">
              <span class="combo-code">${escapeHtml(code)}</span>
              ${isUni ? `<span class="meta-tag match-genel">Genel</span>` : ""}
              ${
                latest
                  ? `<span class="hist-metric-chip">${escapeHtml(latest.year)} Min: <strong>${escapeHtml(formatHistScore(latest.min))}</strong> (${escapeHtml(formatHistKont(latest.kont))} kont.)</span>`
                  : ""
              }
              <span class="hist-metric-chip">4 Yıl Toplam: <strong>${escapeHtml(formatHistKont(h.toplamKont))}</strong> kont.</span>
              <span class="hist-metric-chip">Ort. Taban: <strong>${escapeHtml(formatHistScore(h.ortPuan))}</strong></span>
            </div>
            <a href="${escapeHtml(h.url)}" target="_blank" rel="noopener" class="btn-hist-link">
              📊 ${escapeHtml(code)} Geçmiş Yıl Analizi &#8599;
            </a>
          </div>
        `;
      })
      .join("");

    histStrip.innerHTML = `
      <div class="hist-strip-title">
        <span>📊 Geçmiş Yıllar Durumu (${escapeHtml(range)} OnlinePDR KPSS Araştırması)</span>
        <a href="${escapeHtml(getLevelHistoricalUrl())}" target="_blank" rel="noopener">
          Tüm ${escapeHtml(LEVEL_CONFIG[state.level].name)} Karşılaştırma Tablosu &#8599;
        </a>
      </div>
      <div class="hist-row-list">${rowsHtml}</div>
    `;
    histStrip.classList.remove("hidden");
  }

  function renderSelectedDirectNitSummary(nitCode) {
    const box = document.getElementById("selectedMezunSummary");
    const nit = state.levelData.nitelikler[nitCode];
    if (!nit) return;
    const isUni = nitCode === state.levelData.genelKod;
    const cfg = LEVEL_CONFIG[state.level];

    document.getElementById("selMezunCodeBadge").textContent = isUni ? `${nitCode} · Genel Kod` : `${nitCode} · Nitelik Kodu`;
    document.getElementById("selMezunName").textContent = nit.aciklama;

    const scopeGroup = document.getElementById("mezunScopeGroup");
    if (scopeGroup) scopeGroup.classList.add("hidden");

    const lbl = document.getElementById("eligibleNitsLabel");
    if (lbl) {
      lbl.textContent = isUni
        ? `ℹ️ ${nitCode} bir bölüm mezuniyet kodu değil, tüm ${cfg.name} mezunlarının tercih edebildiği genel nitelik kodudur. Kendi bölümünüze özel kadroları da görmek için yukarıdan mezun olduğunuz bölümü arayabilirsiniz.`
        : `Şu an doğrudan ${nitCode} öğrenim nitelik koduna sahip kadrolar listelenmektedir:`;
    }

    document.getElementById("eligibleNitsPills").innerHTML = `
      <span class="nit-select-pill ${isUni ? "universal" : ""} active" style="cursor:default">
        <span class="nit-code">${escapeHtml(nitCode)}</span>
        <span>${isUni ? "Genel Öğrenim Kodu" : "Öğrenim Nitelik Kodu"}</span>
        <span class="nit-count">${fmtNum(nit.kadroSayisi)} kadro / ${fmtNum(nit.kontenjan)} kont.</span>
      </span>
    `;

    renderHistoricalStripForCodes([nitCode]);
    box.classList.remove("hidden");
  }

  function renderSelectedMezunSummary(entry) {
    const box = document.getElementById("selectedMezunSummary");
    document.getElementById("selMezunCodeBadge").textContent = entry.codeLabel;
    document.getElementById("selMezunName").textContent = entry.label;

    const hasGen = hasGeneralOpenings();
    const scopeGroup = document.getElementById("mezunScopeGroup");
    if (scopeGroup) scopeGroup.classList.toggle("hidden", !hasGen || entry.nits.length === 0);

    const lbl = document.getElementById("eligibleNitsLabel");
    if (entry.nits.length === 0) {
      const pMeta = state.periodsIndex && state.periodsIndex.periods.find((p) => p.id === state.periodId);
      if (lbl) {
        lbl.textContent = `Bu bölüm/program için seçili dönemde (${pMeta ? pMeta.label : state.periodId}) açılmış kadro bulunmamaktadır. Üstteki dönem seçiciden önceki merkezi yerleştirme arşivine bakabilirsiniz.`;
      }
      document.getElementById("eligibleNitsPills").innerHTML = "";
      const histStrip = document.getElementById("eligibleHistoricalStrip");
      if (histStrip) histStrip.classList.add("hidden");
      box.classList.remove("hidden");
      return;
    }

    if (lbl) {
      lbl.textContent =
        "Bu mezuniyetle tercih edebileceğiniz nitelik kodları (bir koda tıklayarak sadece o koda göre filtreleyebilirsiniz):";
    }

    const uni = state.levelData.genelKod;
    const pillsHtml = entry.nits
      .map((code) => {
        const nit = state.levelData.nitelikler[code];
        const isUni = code === uni;
        const isAct = state.selectedSingleNit === code;
        const kCount = nit ? nit.kadroSayisi : 0;
        const kont = nit ? nit.kontenjan : 0;
        const title = nit ? nit.aciklama : "";
        return `
          <button type="button" class="nit-select-pill ${isUni ? "universal" : ""} ${isAct ? "active" : ""}" data-filter-nit="${escapeHtml(code)}" title="${escapeHtml(title)}">
            <span class="nit-code">${escapeHtml(code)}</span>
            <span>${isUni ? "Genel" : "Bölüm Kodu"}</span>
            <span class="nit-count">${fmtNum(kCount)} kadro / ${fmtNum(kont)} kont.</span>
          </button>
        `;
      })
      .join("");

    document.getElementById("eligibleNitsPills").innerHTML = pillsHtml;
    renderHistoricalStripForCodes(entry.nits);
    box.classList.remove("hidden");
  }

  function updateScopeButtonsUI() {
    document.querySelectorAll("#selectedMezunSummary .scope-btn").forEach((btn) => {
      btn.classList.toggle("active", !state.selectedSingleNit && btn.dataset.scope === state.mezunScope);
    });
  }

  function resetAllRobotFilters() {
    state.selectedMezunId = null;
    state.selectedDirectNit = null;
    state.transientUniversalNit = null;
    state.selectedSingleNit = null;
    state.mezunScope = "all";
    state.query = "";
    state.il = "";
    state.kurum = "";
    state.unvan = "";
    state.istihdam = "";
    state.cinsiyet = "";
    state.ozelDurum = "";
    state.ozelKod = "";
    state.excludedOzelKodlar.clear();
    state.excludeOzelQuery = "";
    state.page = 1;

    document.getElementById("robotMezunInput").value = "";
    document.getElementById("robotMezunInputClear").classList.add("hidden");
    document.getElementById("mezunUniversalHint").classList.add("hidden");
    document.getElementById("clearMezuniyetBtn").classList.add("hidden");
    document.getElementById("selectedMezunSummary").classList.add("hidden");
    document.getElementById("searchQueryInput").value = "";
    document.getElementById("searchQueryClear").classList.add("hidden");
    document.getElementById("filterIl").value = "";
    document.getElementById("filterKurum").value = "";
    document.getElementById("filterUnvan").value = "";
    document.getElementById("filterIstihdam").value = "";
    document.getElementById("filterCinsiyet").value = "";
    document.getElementById("filterOzelDurum").value = "";
    document.getElementById("filterOzelKod").value = "";
    const exclSearch = document.getElementById("excludeOzelSearchInput");
    if (exclSearch) exclSearch.value = "";
    closeExcludeOzelPopover();
    updateExcludeOzelTriggerUI();
    renderExcludeOzelPopover();

    applyRobotFilters();
  }

  // =========================================================================
  // Tab 2: Mezuniyet -> Nitelik Kodu Sorgulama
  // =========================================================================

  function renderMezuniyetLookup() {
    if (!state.levelData) return;
    const rawTrim = state.lookupQuery.trim();
    const uniTarget = UNIVERSAL_CODE_TO_LEVEL[rawTrim];
    const uni = state.levelData.genelKod;
    const uniBanner = document.getElementById("lookupUniversalBanner");

    if (uniBanner) {
      if (uniTarget) {
        const targetCfg = LEVEL_CONFIG[uniTarget];
        const sameLvl = uniTarget === state.level;
        const uniNit = sameLvl ? state.levelData.nitelikler[rawTrim] : null;
        uniBanner.innerHTML = sameLvl
          ? `
            <span><strong>ℹ️ ${escapeHtml(rawTrim)}</strong> tek bir bölüme ait mezuniyet kodu değil; <strong>tüm ${escapeHtml(targetCfg.name)} mezunlarının</strong> tercih edebildiği <strong>Genel Öğrenim Nitelik Kodudur</strong> (${fmtNum(uniNit ? uniNit.kadroSayisi : 0)} kadro / ${fmtNum(uniNit ? uniNit.kontenjan : 0)} kontenjan).</span>
            <button type="button" class="btn-switch-level" style="background:var(--teal)" data-lookup-jump-uni="${escapeHtml(uniTarget)}|${escapeHtml(rawTrim)}">Robot'ta ${escapeHtml(rawTrim)} Kadrolarını Listele &rarr;</button>
          `
          : `
            <span><strong>🔄 ${escapeHtml(rawTrim)}</strong> bir bölüm mezuniyet kodu değil, <strong>${escapeHtml(targetCfg.name)} (${escapeHtml(targetCfg.tableLabel)})</strong> düzeyinin <strong>Genel Öğrenim Nitelik Kodudur</strong>.</span>
            <button type="button" class="btn-switch-level" data-lookup-jump-uni="${escapeHtml(uniTarget)}|${escapeHtml(rawTrim)}">${escapeHtml(targetCfg.name)} Sekmesine Geç ve ${escapeHtml(rawTrim)} Kadrolarını Gör &rarr;</button>
          `;
        uniBanner.classList.remove("hidden");
      } else {
        uniBanner.classList.add("hidden");
      }
    }

    const tokens = uniTarget && uniTarget === state.level
      ? []
      : normSearch(state.lookupQuery).split(" ").filter(Boolean);

    let list = state.mezunSearchIndex;
    if (state.lookupOnlyActive) {
      list = list.filter((x) => x.specKadroCount > 0);
    }
    if (tokens.length > 0) {
      list = list.filter((x) => tokens.every((t) => x.searchBlob.includes(t)));
    }
    list = list.slice().sort((a, b) => {
      if (rawTrim) {
        const aExact = a.codeLabel.startsWith(rawTrim) ? 1 : 0;
        const bExact = b.codeLabel.startsWith(rawTrim) ? 1 : 0;
        if (aExact !== bExact) return bExact - aExact;
      }
      if (a.specKadroCount !== b.specKadroCount) return b.specKadroCount - a.specKadroCount;
      return compareTr(a.label, b.label);
    });

    const statsEl = document.getElementById("lookupMezunStats");
    const limit = 90;
    statsEl.textContent = `${fmtNum(list.length)} mezuniyet kaydı bulundu${list.length > limit ? ` (ilk ${limit} kayıt gösteriliyor — daraltmak için arama kutusuna yazın)` : ""}. Detayları görmek için bir karta tıklayın.`;

    const grid = document.getElementById("lookupMezunList");
    const shown = list.slice(0, limit);

    if (!shown.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><h3>Eşleşen mezuniyet kaydı bulunamadı</h3><p>Farklı bir kod veya bölüm anahtar kelimesi deneyin.</p></div>`;
      return;
    }

    const hasGen = hasGeneralOpenings();
    grid.innerHTML = shown
      .map((m) => {
        const isSel = state.lookupSelectedId === m.id;
        const pills = m.nits.length
          ? m.nits
              .map((c) => {
                const nit = state.levelData.nitelikler[c];
                const isUni = c === uni;
                const hasKadro = nit && nit.kadroSayisi > 0;
                return `<span class="nit-badge ${!isUni && hasKadro ? "matched" : ""}" style="padding:2px 7px;cursor:default">
                  <code>${escapeHtml(c)}</code>
                  ${isUni ? "<span>Genel</span>" : `<span>${fmtNum(nit ? nit.kadroSayisi : 0)} kadro</span>`}
                </span>`;
              })
              .join("")
          : `<span style="font-size:12px;color:#94a3b8">Bu dönem nitelik eşleşmesi yok</span>`;

        const subText =
          m.specKadroCount > 0
            ? `Bölüme özel <strong>${fmtNum(m.specKadroCount)} kadro</strong> (${fmtNum(m.specKontenjan)} kontenjan)${hasGen ? ` + ${escapeHtml(uni)} genel kadroları` : ""}`
            : hasGen
              ? `Bu dönem bölüme özel kadro yok · Genel ${escapeHtml(uni)} kadrolarına başvurabilir`
              : "Bu dönem bu bölüm için kadro açılmamıştır";

        return `
          <div class="mezun-item-card ${isSel ? "selected" : ""}" data-lookup-mezun="${escapeHtml(m.id)}">
            <div class="mezun-item-head">
              <div>
                <div class="mezun-item-title">${escapeHtml(m.label)}</div>
                <div class="mezun-item-sub">${subText}</div>
              </div>
              <span class="combo-code">${escapeHtml(m.codeLabel)}</span>
            </div>
            <div class="mezun-nits-mini">${pills}</div>
          </div>
        `;
      })
      .join("");
  }

  function showMezuniyetLookupDetail(mezunId) {
    const entry = state.mezunSearchIndex.find((x) => x.id === mezunId);
    const panel = document.getElementById("lookupMezunDetail");
    if (!entry) {
      panel.classList.add("hidden");
      return;
    }
    state.lookupSelectedId = mezunId;

    const ld = state.levelData;
    const uni = ld.genelKod;

    // Toplam uygun kadro (özel + genel)
    const eligibleSet = new Set(entry.nits);
    let totalKadro = 0;
    let totalKont = 0;
    for (const k of ld.kadrolar) {
      if (k.ogrenim.some((c) => eligibleSet.has(c))) {
        totalKadro++;
        totalKont += k.adet;
      }
    }

    const nitCards = entry.nits
      .map((code) => {
        const nit = ld.nitelikler[code];
        const isUni = code === uni;
        const h = getNitHistorical(code);
        const latest = h ? getLatestYearEntry(h) : null;
        const histBlock = h
          ? `<div style="margin:8px 0 10px;padding:7px 9px;border-radius:7px;background:#f8fafc;border:1px solid #dbeafe;font-size:12px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px">
              <span><strong>${escapeHtml(getHistYearRange())}:</strong> ${escapeHtml(formatHistKont(h.toplamKont))} kont. · Ort: <strong>${escapeHtml(formatHistScore(h.ortPuan))}</strong>${latest ? ` · ${escapeHtml(latest.year)} Min: <strong>${escapeHtml(formatHistScore(latest.min))}</strong>` : ""}</span>
              <a href="${escapeHtml(h.url)}" target="_blank" rel="noopener" class="btn-hist-link" style="padding:3px 8px;font-size:11.8px">📊 Geçmiş Yıllar &#8599;</a>
            </div>`
          : `<div style="margin:8px 0 10px;font-size:12px;color:#64748b">
              ${escapeHtml(getHistYearRange())} döneminde merkezi atama kaydı yok · <a href="${escapeHtml(getLevelHistoricalUrl())}" target="_blank" rel="noopener" style="color:var(--primary);font-weight:600;text-decoration:none">Tüm tablo &#8599;</a>
            </div>`;
        return `
          <div class="nit-detail-card ${isUni ? "universal" : ""}">
            <div class="nit-detail-head">
              <span class="nit-code-big">${escapeHtml(code)} ${isUni ? "<small style='font-weight:600;color:#64748b'>(Genel Kod)</small>" : ""}</span>
              <span class="meta-tag ${nit && nit.kadroSayisi > 0 ? "match-spec" : ""}">
                ${fmtNum(nit ? nit.kadroSayisi : 0)} kadro · ${fmtNum(nit ? nit.kontenjan : 0)} kont.
              </span>
            </div>
            <p class="dict-card-desc" style="font-size:13.2px;margin-bottom:4px">${escapeHtml(nit ? nit.aciklama : "")}</p>
            ${histBlock}
            ${
              nit && nit.kadroSayisi > 0
                ? `<button type="button" class="link-btn" data-jump-mezun-id="${escapeHtml(entry.id)}" data-jump-nit-code="${escapeHtml(code)}">Sadece ${escapeHtml(code)} kodlu ${fmtNum(nit.kadroSayisi)} kadroyu gör &rarr;</button>`
                : `<span style="font-size:12px;color:#64748b">Bu dönemde bu nitelik kodunda kadro açılmamıştır.</span>`
            }
          </div>
        `;
      })
      .join("");

    const hasGen = hasGeneralOpenings();
    const nitSummaryText =
      entry.nits.length > 0
        ? `Bu mezuniyetle toplam <strong>${entry.nits.length} nitelik kodunda</strong> (${entry.specNits.length} bölüme özel${hasGen ? ` + ${escapeHtml(uni)} genel` : ""}) tercih hakkınız bulunuyor. Bu dönem toplam <strong>${fmtNum(totalKadro)} kadro (${fmtNum(totalKont)} kontenjan)</strong> açılmıştır.`
        : `Bu mezuniyet için seçili dönemde açılmış kadro bulunmamaktadır. Üstteki dönem seçiciden diğer KPSS dönemlerini inceleyebilirsiniz.`;

    panel.innerHTML = `
      <div class="lookup-detail-top">
        <div>
          <div class="selected-mezun-title" style="margin-bottom:4px">
            <span class="badge-mezun-code">${escapeHtml(entry.codeLabel)}</span>
            <strong style="font-size:17px">${escapeHtml(entry.label)}</strong>
          </div>
          <p class="section-desc">${nitSummaryText}</p>
        </div>
        ${
          totalKadro > 0
            ? `<button type="button" class="btn-primary" data-jump-mezun="${escapeHtml(entry.id)}">Uygun ${fmtNum(totalKadro)} Kadroyu Robot'ta Listele &rarr;</button>`
            : ""
        }
      </div>
      ${nitCards ? `<div class="lookup-detail-nits">${nitCards}</div>` : ""}
    `;
    panel.classList.remove("hidden");
    renderMezuniyetLookup();
    panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  // =========================================================================
  // Tab 3: Özel Koşullar & Nitelik Kodları Sözlüğü
  // =========================================================================

  function renderDictionary() {
    if (!state.levelData || !state.ozelData) return;

    const catBar = document.getElementById("dictCategoryPills");
    catBar.classList.toggle("hidden", state.dictMode !== "ozel");

    const tokens = normSearch(state.dictQuery).split(" ").filter(Boolean);
    const container = document.getElementById("dictResultsList");
    const statsLine = document.getElementById("dictStatsLine");

    if (state.dictMode === "ozel") {
      // Bu aktif düzeyde her özel koşulun kaç kadroda geçtiğini hesapla
      const levelUsage = {};
      for (const k of state.levelData.kadrolar) {
        for (const oc of k.ozel) {
          if (!levelUsage[oc]) levelUsage[oc] = { kadro: 0, kont: 0 };
          levelUsage[oc].kadro++;
          levelUsage[oc].kont += k.adet;
        }
      }

      let items = Object.values(state.ozelData).map((o) => ({
        ...o,
        levelKadro: levelUsage[o.kod] ? levelUsage[o.kod].kadro : 0,
        levelKont: levelUsage[o.kod] ? levelUsage[o.kod].kont : 0,
        blob: normSearch(`${o.kod} ${o.aciklama} ${OZEL_CAT_LABELS[o.kategori] || ""}`)
      }));

      if (state.dictOnlyUsed) {
        items = items.filter((x) => x.levelKadro > 0);
      }
      if (state.dictCategory) {
        items = items.filter((x) => x.kategori === state.dictCategory);
      }
      if (tokens.length > 0) {
        items = items.filter((x) => tokens.every((t) => x.blob.includes(t)));
      }

      items.sort((a, b) => b.levelKadro - a.levelKadro || compareTr(a.kod, b.kod));

      statsLine.textContent = `${LEVEL_CONFIG[state.level].name} düzeyi için ${fmtNum(items.length)} özel koşul kodu gösteriliyor.`;

      if (!items.length) {
        container.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><h3>Özel koşul bulunamadı</h3><p>Tüm ÖSYM özel koşullarını görmek için "Sadece bu dönemde kadrosu olan kodlar" işaretini kaldırabilirsiniz.</p></div>`;
        return;
      }

      container.innerHTML = items
        .map((o) => `
          <div class="dict-card">
            <div>
              <div class="dict-card-top" style="margin-bottom:8px">
                <span class="ozel-code-pill ozel-cat-${escapeHtml(o.kategori)}" style="font-size:14px;padding:3px 10px">${escapeHtml(o.kod)}</span>
                <span class="meta-tag">${escapeHtml(OZEL_CAT_LABELS[o.kategori] || "Özel Koşul")}</span>
              </div>
              <p class="dict-card-desc">${escapeHtml(o.aciklama)}</p>
              ${
                o.kategori === "kilavuz"
                  ? `<div class="detail-guide-tip">Bu koşul için ÖSYM Kılavuzu'ndaki ilgili "Başvurma Özel Şartları" maddesini mutlaka inceleyiniz.</div>`
                  : ""
              }
            </div>
            <div class="dict-card-foot">
              <span>${LEVEL_CONFIG[state.level].name}: <strong>${fmtNum(o.levelKadro)} kadro</strong> (${fmtNum(o.levelKont)} kont.)</span>
              ${
                o.levelKadro > 0
                  ? `<div style="display:flex;align-items:center;gap:8px">
                      <button type="button" class="btn-quick-exclude ${state.excludedOzelKodlar.has(o.kod) ? "active" : ""}" data-dict-exclude="${escapeHtml(o.kod)}">${state.excludedOzelKodlar.has(o.kod) ? "✓ Hariç Tutuldu" : "× Hariç Tut"}</button>
                      <button type="button" class="link-btn" data-jump-ozel="${escapeHtml(o.kod)}">Kadroları Gör &rarr;</button>
                    </div>`
                  : `<span>Bu düzeyde kadro yok</span>`
              }
            </div>
          </div>
        `)
        .join("");
    } else {
      // Öğrenim Nitelikleri (2xxx / 3xxx / 4xxx)
      let items = Object.values(state.levelData.nitelikler).map((n) => ({
        ...n,
        blob: normSearch(`${n.kod} ${n.aciklama} ${(n.mezunKodlari || []).join(" ")}`)
      }));

      if (state.dictOnlyUsed) {
        items = items.filter((x) => x.kadroSayisi > 0);
      }
      if (tokens.length > 0) {
        items = items.filter((x) => tokens.every((t) => x.blob.includes(t)));
      }

      items.sort((a, b) => b.kadroSayisi - a.kadroSayisi || compareTr(a.kod, b.kod));

      const limit = 120;
      statsLine.textContent = `${LEVEL_CONFIG[state.level].name} için ${fmtNum(items.length)} öğrenim nitelik kodu bulundu${items.length > limit ? ` (ilk ${limit} kayıt gösteriliyor)` : ""}.`;

      const shown = items.slice(0, limit);
      if (!shown.length) {
        container.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><h3>Nitelik kodu bulunamadı</h3><p>Aramanızı değiştirin veya tüm kodları görmek için onay kutusunu kaldırın.</p></div>`;
        return;
      }

      container.innerHTML = shown
        .map((n) => {
          const codeCount =
            state.level === "ortaogretim"
              ? (n.kurallar || []).length
              : (n.mezunKodlari || []).length;
          const h = getNitHistorical(n.kod);
          const histMeta = h
            ? `<div style="margin-top:8px;display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:12px">
                <span class="hist-metric-chip">${escapeHtml(getHistYearRange())}: <strong>${escapeHtml(formatHistKont(h.toplamKont))}</strong> kont.</span>
                <span class="hist-metric-chip">Ort. Taban: <strong>${escapeHtml(formatHistScore(h.ortPuan))}</strong></span>
              </div>`
            : "";
          return `
            <div class="dict-card">
              <div>
                <div class="dict-card-top" style="margin-bottom:8px">
                  <span class="nit-code-big">${escapeHtml(n.kod)}</span>
                  <span class="meta-tag ${n.genel ? "match-genel" : ""}">${n.genel ? "Genel Öğrenim Kodu" : `${codeCount} mezuniyet bağlantısı`}</span>
                </div>
                <p class="dict-card-desc">${escapeHtml(n.aciklama)}</p>
                ${histMeta}
              </div>
              <div class="dict-card-foot">
                <span><strong>${fmtNum(n.kadroSayisi)} kadro</strong> · ${fmtNum(n.kontenjan)} kont.</span>
                <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
                  ${
                    h
                      ? `<a href="${escapeHtml(h.url)}" target="_blank" rel="noopener" class="btn-hist-link" style="padding:3px 8px;font-size:11.8px">📊 Geçmiş Yıllar &#8599;</a>`
                      : ""
                  }
                  ${
                    n.kadroSayisi > 0
                      ? `<button type="button" class="link-btn" data-jump-nitelik="${escapeHtml(n.kod)}">Kadroları Gör &rarr;</button>`
                      : `<span>Kadro yok</span>`
                  }
                </div>
              </div>
            </div>
          `;
        })
        .join("");
    }
  }

  // =========================================================================
  // Kadro Detail Modal
  // =========================================================================

  function openDetailModal(kod) {
    const k = state.kadroMap.get(kod);
    if (!k) return;
    state.activeDetailKod = kod;

    document.getElementById("detailOsymCode").textContent = k.kod;
    document.getElementById("detailSbbNo").textContent = k.sbb ? `Kayıt / SB Kodu: ${k.sbb}` : "";
    document.getElementById("detailModalTitle").textContent = k.kurum;
    document.getElementById("detailModalSub").textContent =
      `${k.unvan} · ${[k.il, k.ilce].filter(Boolean).join(" / ")}${k.birim ? ` · ${k.birim}` : ""}`;

    const eligibleSet = getEligibleCodesForSelectedMezun();

    const ogrenimHtml = k.ogrenim.length
      ? k.ogrenim
          .map((code) => {
            const nit = state.levelData.nitelikler[code];
            const isMatched = eligibleSet && eligibleSet.has(code);
            let acceptedListHtml = "";

            if (nit && !nit.genel) {
              if (state.level === "ortaogretim" && nit.kurallar && nit.kurallar.length) {
                acceptedListHtml = `<div style="margin-top:7px;font-size:12.2px;color:#475569">
                  <strong>Kabul Edilen Alan/Dallar:</strong> ${nit.kurallar.map((r) => `${escapeHtml(r.alanKod)}${r.dalKod !== "*" ? `/Dal ${escapeHtml(r.dalKod)}` : " (Tüm Dallar)"}`).join(", ")}
                </div>`;
              } else if (nit.mezunKodlari && nit.mezunKodlari.length) {
                acceptedListHtml = `<div style="margin-top:7px;font-size:12.2px;color:#475569">
                  <strong>Kabul Edilen Mezuniyet Kodları:</strong> ${nit.mezunKodlari.map((mc) => `<code>${escapeHtml(mc)}</code>`).join(", ")}
                </div>`;
              }
            }

            return `
              <div class="detail-cond-card ${isMatched ? "matched" : ""}">
                <div class="detail-cond-head">
                  <span class="combo-code">${escapeHtml(code)}</span>
                  ${isMatched ? `<span class="meta-tag match-spec">✓ Mezuniyetinizle Uyumlu</span>` : ""}
                  ${nit && nit.genel ? `<span class="meta-tag match-genel">Genel Mezuniyet Kodu</span>` : ""}
                </div>
                <p class="detail-cond-text">${escapeHtml(nit ? nit.aciklama : "Açıklama bulunamadı.")}</p>
                ${acceptedListHtml}
                ${renderDetailHistoricalHtml(code)}
              </div>
            `;
          })
          .join("")
      : `<div class="detail-cond-card ozel"><p class="detail-cond-text">Bu kadroda ayrı bir öğrenim nitelik kodu belirtilmemiştir; mezuniyet şartı aşağıdaki özel koşul maddesinde yer almaktadır.</p></div>`;

    const ozelHtml = k.ozel.length
      ? k.ozel
          .map((code) => {
            const o = state.ozelData[code];
            const cat = o ? o.kategori : "diger";
            const catLabel = OZEL_CAT_LABELS[cat] || "Özel Koşul";
            const isExcl = state.excludedOzelKodlar.has(code);
            return `
              <div class="detail-cond-card ${cat === "cinsiyet" ? "cinsiyet" : "ozel"}">
                <div class="detail-cond-head">
                  <span class="ozel-code-pill ozel-cat-${escapeHtml(cat)}">${escapeHtml(code)}</span>
                  <span class="meta-tag">${escapeHtml(catLabel)}</span>
                  <button type="button" class="btn-quick-exclude ${isExcl ? "active" : ""}" data-exclude-ozel="${escapeHtml(code)}">${isExcl ? "✓ Hariç Tutuldu (Geri Al)" : "× Bu Koşulu Hariç Tut"}</button>
                </div>
                <p class="detail-cond-text">${escapeHtml(o ? o.aciklama : "Özel koşul")}</p>
                ${
                  cat === "kilavuz"
                    ? `<div class="detail-guide-tip">⚠️ Dikkat: Bu kod ÖSYM KPSS Tercih Kılavuzu'ndaki <strong>Başvurma Özel Şartları</strong> bölümüne atıfta bulunmaktadır. Tercih etmeden önce ilgili kurum/unvan maddesini mutlaka okuyunuz.</div>`
                    : ""
                }
              </div>
            `;
          })
          .join("")
      : `<div class="detail-cond-card matched"><p class="detail-cond-text">✓ Bu kadro/pozisyon için ek bir özel koşul (sertifika, sürücü belgesi, cinsiyet, vardiya vb.) belirtilmemiştir.</p></div>`;

    document.getElementById("detailModalBody").innerHTML = `
      <div class="detail-meta-grid">
        <div class="detail-meta-box"><span>Kontenjan (Adet)</span><strong>${fmtNum(k.adet)} Kişi</strong></div>
        <div class="detail-meta-box"><span>İl / İlçe</span><strong>${escapeHtml([k.il, k.ilce].filter(Boolean).join(" / "))}</strong></div>
        <div class="detail-meta-box"><span>İstihdam Şekli</span><strong>${escapeHtml(k.istihdam || "-")}</strong></div>
        <div class="detail-meta-box"><span>Teşkilat</span><strong>${escapeHtml(k.teskilat || "-")}</strong></div>
        ${k.sinif ? `<div class="detail-meta-box"><span>Hizmet Sınıfı</span><strong>${escapeHtml(k.sinif)}</strong></div>` : ""}
        ${k.derece ? `<div class="detail-meta-box"><span>Kadro Derecesi</span><strong>${escapeHtml(k.derece)}</strong></div>` : ""}
      </div>

      <h4 class="detail-section-title">Aranan Öğrenim Nitelikleri ${k.ogrenim.length > 1 ? "<small style='font-weight:500;color:#64748b'>(Aşağıdakilerden herhangi birini sağlamak yeterlidir)</small>" : ""}</h4>
      ${ogrenimHtml}

      <h4 class="detail-section-title">İstenen Özel Koşullar ${k.ozel.length > 1 ? "<small style='font-weight:500;color:#64748b'>(Aşağıdaki tüm koşulların birlikte sağlanması gerekir)</small>" : ""}</h4>
      ${ozelHtml}
      ${
        k.aciklama
          ? `<h4 class="detail-section-title">Kılavuz Pozisyon Açıklaması</h4>
             <div class="detail-cond-card aciklama">
               <p class="detail-cond-text"><strong>📌 Önemli Not:</strong> ${escapeHtml(k.aciklama)}</p>
             </div>`
          : ""
      }
    `;

    updateDetailModalShortlistBtn();
    document.getElementById("detailModal").classList.remove("hidden");
    document.body.classList.add("modal-open");
  }

  function updateDetailModalShortlistBtn() {
    const btn = document.getElementById("detailToggleShortlistBtn");
    const idx = state.shortlist.findIndex((x) => x.kod === state.activeDetailKod);
    if (idx >= 0) {
      btn.textContent = `✓ Tercih Listemde (#${idx + 1}) — Çıkar`;
      btn.classList.add("added");
    } else {
      btn.textContent = "+ Tercih Listeme Ekle";
      btn.classList.remove("added");
    }
  }

  function closeDetailModal() {
    document.getElementById("detailModal").classList.add("hidden");
    state.activeDetailKod = null;
    updateBodyModalOpenClass();
  }

  // =========================================================================
  // 30'lu Kişisel Tercih Listesi (Shortlist)
  // =========================================================================

  function shortlistStorageKey() {
    return `onlinepdr_kpss_shortlist_${state.periodId}_${state.level}`;
  }

  function loadShortlist() {
    try {
      const raw = localStorage.getItem(shortlistStorageKey());
      const parsed = raw ? JSON.parse(raw) : [];
      // Sadece bu dönem/düzeyde geçerli kodları koru
      state.shortlist = Array.isArray(parsed)
        ? parsed.filter((x) => x && state.kadroMap.has(x.kod)).slice(0, MAX_SHORTLIST)
        : [];
    } catch {
      state.shortlist = [];
    }
    updateShortlistBadges();
  }

  function saveShortlist() {
    try {
      localStorage.setItem(shortlistStorageKey(), JSON.stringify(state.shortlist));
    } catch {
      // Storage quota veya gizli pencere
    }
    updateShortlistBadges();
  }

  function updateShortlistBadges() {
    const n = state.shortlist.length;
    document.getElementById("shortlistCountBadge").textContent = `${n}/${MAX_SHORTLIST}`;
    document.getElementById("shortlistDrawerCount").textContent = `${n} / ${MAX_SHORTLIST}`;
    const pMeta = state.periodsIndex && state.periodsIndex.periods.find((p) => p.id === state.periodId);
    document.getElementById("shortlistDrawerSub").textContent =
      `${pMeta ? pMeta.label : state.periodId} · ${LEVEL_CONFIG[state.level].name} — Tarayıcınızda otomatik saklanır.`;
  }

  function toggleShortlist(kod) {
    const idx = state.shortlist.findIndex((x) => x.kod === kod);
    if (idx >= 0) {
      state.shortlist.splice(idx, 1);
      state.aisCopiedSet.delete(kod);
      if (state.aisStepIdx >= state.shortlist.length) {
        state.aisStepIdx = Math.max(0, state.shortlist.length - 1);
      }
      saveShortlist();
      showToast(`${kod} tercih listenizden çıkarıldı`);
    } else {
      if (state.shortlist.length >= MAX_SHORTLIST) {
        showToast(`ÖSYM en fazla ${MAX_SHORTLIST} tercih hakkı tanır. Yeni eklemek için önce bir tercih çıkarın.`);
        return;
      }
      state.shortlist.push({ kod, note: "" });
      saveShortlist();
      showToast(`${kod} tercih listenize (#${state.shortlist.length}) eklendi`);
      trackEvent("kpss_shortlist_add", { osym_code: kod, list_size: state.shortlist.length });
    }
    renderRobotResults(state.lastFiltered);
    if (state.activeDetailKod === kod) updateDetailModalShortlistBtn();
    if (!document.getElementById("shortlistDrawer").classList.contains("hidden")) {
      renderShortlistDrawer();
    }
    syncAisPipWindow();
  }

  function reorderShortlistToIndex(fromIdx, toIdx) {
    const len = state.shortlist.length;
    if (fromIdx < 0 || fromIdx >= len || toIdx < 0 || toIdx >= len || fromIdx === toIdx) return;
    const [moved] = state.shortlist.splice(fromIdx, 1);
    state.shortlist.splice(toIdx, 0, moved);
    saveShortlist();
    renderShortlistDrawer();
    renderRobotResults(state.lastFiltered);
    if (state.activeDetailKod) updateDetailModalShortlistBtn();
    syncAisPipWindow();
    showToast(`Tercih ${fromIdx + 1}. sıradan ${toIdx + 1}. sıraya taşındı`);
  }

  function moveShortlistItem(idx, delta) {
    reorderShortlistToIndex(idx, idx + delta);
  }

  function openShortlistDrawer() {
    renderShortlistDrawer();
    document.getElementById("shortlistDrawer").classList.remove("hidden");
    document.body.classList.add("modal-open");
  }

  function closeShortlistDrawer() {
    document.getElementById("shortlistDrawer").classList.add("hidden");
    updateBodyModalOpenClass();
  }

  // =========================================================================
  // ÖSYM AİS Sequential Transfer Assistant & Always-on-Top Mini Window
  // =========================================================================

  async function copyCodeInContext(kod, targetWin) {
    const win = targetWin || window;
    const doc = win.document || document;
    try {
      if (win.navigator && win.navigator.clipboard && win.isSecureContext) {
        await win.navigator.clipboard.writeText(kod);
        return true;
      }
    } catch {
      // Fallback below
    }
    try {
      const ta = doc.createElement("textarea");
      ta.value = kod;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      doc.body.appendChild(ta);
      ta.select();
      doc.execCommand("copy");
      doc.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  }

  async function copyShortlistStepCode(idx, advanceNext = false, targetWin = window) {
    if (idx < 0 || idx >= state.shortlist.length) return;
    const item = state.shortlist[idx];
    const ok = await copyCodeInContext(item.kod, targetWin);
    state.aisCopiedSet.add(item.kod);
    if (advanceNext) {
      if (idx < state.shortlist.length - 1) {
        state.aisStepIdx = idx + 1;
      } else {
        state.aisStepIdx = idx;
      }
    } else {
      state.aisStepIdx = idx < state.shortlist.length - 1 ? idx + 1 : idx;
    }
    if (ok) {
      showToast(`${idx + 1}. tercih kodu kopyalandı: ${item.kod}`);
    } else {
      showToast("Kopyalama başarısız oldu");
    }
    if (!document.getElementById("shortlistDrawer").classList.contains("hidden")) {
      renderShortlistDrawer(advanceNext);
    }
    syncAisPipWindow();
  }

  function renderAisTransferPanel() {
    const panel = document.getElementById("aisTransferPanel");
    const triggerBtn = document.getElementById("toggleAisModeBtn");
    if (!panel || !triggerBtn) return;

    if (!state.shortlist.length) {
      state.aisModeOpen = false;
    }
    triggerBtn.classList.toggle("active", state.aisModeOpen);

    if (!state.aisModeOpen || !state.shortlist.length) {
      panel.classList.add("hidden");
      panel.innerHTML = "";
      return;
    }

    if (state.aisStepIdx >= state.shortlist.length) {
      state.aisStepIdx = state.shortlist.length - 1;
    }
    if (state.aisStepIdx < 0) state.aisStepIdx = 0;

    const curIdx = state.aisStepIdx;
    const curItem = state.shortlist[curIdx];
    const k = state.kadroMap.get(curItem.kod);
    const total = state.shortlist.length;
    const copiedCount = state.shortlist.filter((s) => state.aisCopiedSet.has(s.kod)).length;
    const loc = k ? [k.il, k.ilce].filter(Boolean).join(" / ") : "";
    const isLast = curIdx >= total - 1;

    panel.innerHTML = `
      <div class="ais-panel-top">
        <span class="ais-panel-title">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" aria-hidden="true"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
          ÖSYM AİS Adım Adım Aktarım Yardımcısı
        </span>
        <div class="ais-panel-links">
          <button type="button" class="btn-ais-pip" data-ais-open-pip="1" title="AİS sekmesinin üzerinde her zaman üstte kalan mini kopyalama penceresi aç">
            🪟 Yüzen Mini Pencere
          </button>
          <a href="https://ais.osym.gov.tr" target="_blank" rel="noopener" class="btn-ais-pip" style="text-decoration:none">
            ais.osym.gov.tr &#8599;
          </a>
        </div>
      </div>
      <p class="ais-info-note">
        ÖSYM AİS tüm kodların tek seferde toplu yapıştırılmasına izin vermez; her satıra <strong>9 haneli saf kod</strong> tek tek girilir. Aşağıdaki butonla sıradaki kodu tek tıkla kopyalayıp AİS'teki ilgili satıra (<strong>Ctrl+V</strong>) yapıştırın:
      </p>
      <div class="ais-step-card">
        <div class="ais-step-head">
          <span class="ais-step-badge">Sıradaki: ${curIdx + 1}. Tercih / ${total}</span>
          <span class="ais-progress-text">${copiedCount} / ${total} tercih kopyalandı</span>
        </div>
        <div class="ais-step-code-row">
          <span class="ais-step-code">${escapeHtml(curItem.kod)}</span>
          ${state.aisCopiedSet.has(curItem.kod) ? `<span class="meta-tag match-spec">✓ Panoya Kopyalandı</span>` : `<span class="meta-tag">Kopyalanmaya Hazır</span>`}
        </div>
        ${
          k
            ? `<div class="ais-step-verify">
                <strong>AİS Ekranda Görünmesi Gereken:</strong> ${escapeHtml(k.kurum)} — <strong>${escapeHtml(k.unvan)}</strong> (${escapeHtml(loc)} · ${fmtNum(k.adet)} kont.)
              </div>`
            : ""
        }
        <div class="ais-step-actions">
          <button type="button" class="btn-ais-nav" data-ais-prev="1" ${curIdx <= 0 ? "disabled" : ""} title="Önceki tercih">&larr;</button>
          <button type="button" class="btn-ais-copy-next" data-ais-copy-advance="1">
            ${
              isLast
                ? `📋 ${curIdx + 1}. Kodu (${escapeHtml(curItem.kod)}) Kopyala`
                : `📋 ${curIdx + 1}. Kodu Kopyala &amp; ${curIdx + 2}. Tercihe Geç`
            }
          </button>
          <button type="button" class="btn-ais-nav" data-ais-next="1" ${isLast ? "disabled" : ""} title="Sonraki tercih">&rarr;</button>
          <button type="button" class="btn-ais-nav" data-ais-reset="1" title="Baştan başla">Sıfırla</button>
        </div>
      </div>
    `;
    panel.classList.remove("hidden");
  }

  async function openAisFloatingWindow() {
    if (!state.shortlist.length) {
      showToast("Önce tercih listenize kadro ekleyin");
      return;
    }
    try {
      if (state.aisPipWin && !state.aisPipWin.closed) {
        state.aisPipWin.focus();
        syncAisPipWindow();
        return;
      }

      let pipWin = null;
      if ("documentPictureInPicture" in window && window.documentPictureInPicture) {
        try {
          pipWin = await window.documentPictureInPicture.requestWindow({
            width: 390,
            height: 320
          });
        } catch {
          pipWin = null;
        }
      }
      if (!pipWin) {
        pipWin = window.open(
          "",
          "OnlinePDRAisHelper",
          "width=400,height=420,menubar=no,toolbar=no,location=no,status=no,resizable=yes,scrollbars=yes"
        );
      }
      if (!pipWin) {
        showToast("Tarayıcı açılır pencereyi engelledi; çekmece içindeki AİS modunu kullanabilirsiniz.");
        return;
      }

      state.aisPipWin = pipWin;
      const doc = pipWin.document;
      doc.open();
      doc.write(`<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8" />
<title>OnlinePDR → ÖSYM AİS Aktarım Yardımcısı</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 12px; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; background: #f4f7fb; color: #0f172a; font-size: 13px; }
  .head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
  .title { font-weight: 800; font-size: 13.5px; color: #0f2557; }
  .prog { font-size: 11.5px; font-weight: 700; color: #0f766e; background: #ccfbf1; padding: 2px 8px; border-radius: 999px; }
  .card { background: #fff; border: 1.5px solid #bfdbfe; border-radius: 10px; padding: 11px 12px; box-shadow: 0 2px 8px rgba(15,23,42,0.06); margin-bottom: 10px; }
  .step { font-size: 11.5px; font-weight: 800; color: #1d4ed8; text-transform: uppercase; margin-bottom: 4px; }
  .code { font-family: ui-monospace, Consolas, monospace; font-size: 22px; font-weight: 800; color: #0f2557; letter-spacing: 0.04em; margin-bottom: 4px; }
  .desc { font-size: 12px; color: #475569; line-height: 1.35; margin-bottom: 10px; }
  .desc strong { color: #0f172a; }
  .btns { display: flex; gap: 6px; }
  button { cursor: pointer; font-family: inherit; border-radius: 7px; font-weight: 700; border: 1px solid #cbd5e1; background: #f8fafc; color: #334155; padding: 8px 10px; font-size: 12px; }
  button.primary { flex: 1; background: #1d4ed8; border-color: #1d4ed8; color: #fff; font-size: 12.5px; }
  button.primary:hover { background: #1e40af; }
  button:disabled { opacity: 0.4; cursor: not-allowed; }
  .mini-list { max-height: 135px; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; }
  .mini-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 5px 8px; border-radius: 7px; background: #fff; border: 1px solid #e2e8f0; font-size: 12px; cursor: pointer; text-align: left; width: 100%; font-weight: 600; }
  .mini-row.act { border-color: #1d4ed8; background: #eff6ff; }
  .mini-row.done { border-left: 3px solid #10b981; }
  .mini-code { font-family: ui-monospace, Consolas, monospace; font-weight: 800; color: #0f2557; }
  .toast-mini { font-size: 11.5px; font-weight: 700; color: #166534; margin-top: 6px; min-height: 16px; }
</style>
</head>
<body>
  <div id="pipRoot"></div>
</body>
</html>`);
      doc.close();

      pipWin.addEventListener("pagehide", () => {
        if (state.aisPipWin === pipWin) state.aisPipWin = null;
      });

      doc.addEventListener("click", (e) => {
        const copyAdv = e.target.closest("[data-pip-copy]");
        if (copyAdv) {
          copyShortlistStepCode(state.aisStepIdx, true, pipWin);
          const msg = doc.getElementById("pipToastMsg");
          if (msg) msg.textContent = "✓ Kopyalandı — Şimdi AİS kutusuna Ctrl+V yapın";
          return;
        }
        const prev = e.target.closest("[data-pip-prev]");
        if (prev && state.aisStepIdx > 0) {
          state.aisStepIdx--;
          renderShortlistDrawer();
          syncAisPipWindow();
          return;
        }
        const next = e.target.closest("[data-pip-next]");
        if (next && state.aisStepIdx < state.shortlist.length - 1) {
          state.aisStepIdx++;
          renderShortlistDrawer();
          syncAisPipWindow();
          return;
        }
        const jumpRow = e.target.closest("[data-pip-idx]");
        if (jumpRow) {
          copyShortlistStepCode(Number(jumpRow.dataset.pipIdx), false, pipWin);
        }
      });

      syncAisPipWindow();
    } catch (err) {
      console.error(err);
      showToast("Mini pencere açılamadı; çekmece içindeki AİS modunu kullanabilirsiniz.");
    }
  }

  function syncAisPipWindow() {
    const pipWin = state.aisPipWin;
    if (!pipWin || pipWin.closed) {
      state.aisPipWin = null;
      return;
    }
    const root = pipWin.document && pipWin.document.getElementById("pipRoot");
    if (!root) return;

    if (!state.shortlist.length) {
      root.innerHTML = `<div class="card">Tercih listeniz boş.</div>`;
      return;
    }
    if (state.aisStepIdx >= state.shortlist.length) state.aisStepIdx = state.shortlist.length - 1;
    const curIdx = state.aisStepIdx;
    const curItem = state.shortlist[curIdx];
    const k = state.kadroMap.get(curItem.kod);
    const total = state.shortlist.length;
    const copiedCount = state.shortlist.filter((s) => state.aisCopiedSet.has(s.kod)).length;
    const isLast = curIdx >= total - 1;
    const loc = k ? [k.il, k.ilce].filter(Boolean).join(" / ") : "";

    const listHtml = state.shortlist
      .map((s, i) => {
        const sk = state.kadroMap.get(s.kod);
        const isDone = state.aisCopiedSet.has(s.kod);
        return `<button type="button" class="mini-row ${i === curIdx ? "act" : ""} ${isDone ? "done" : ""}" data-pip-idx="${i}">
          <span>${i + 1}. <span class="mini-code">${escapeHtml(s.kod)}</span> · ${escapeHtml(sk ? sk.il : "")}</span>
          <span>${isDone ? "✓" : "Kopyala"}</span>
        </button>`;
      })
      .join("");

    root.innerHTML = `
      <div class="head">
        <span class="title">ÖSYM AİS Aktarım (${escapeHtml(LEVEL_CONFIG[state.level].name)})</span>
        <span class="prog">${copiedCount}/${total} aktarıldı</span>
      </div>
      <div class="card">
        <div class="step">${curIdx + 1}. Tercih / ${total}</div>
        <div class="code">${escapeHtml(curItem.kod)}</div>
        <div class="desc">${k ? `<strong>${escapeHtml(k.kurum)}</strong><br/>${escapeHtml(k.unvan)} (${escapeHtml(loc)})` : ""}</div>
        <div class="btns">
          <button type="button" data-pip-prev="1" ${curIdx <= 0 ? "disabled" : ""}>&larr;</button>
          <button type="button" class="primary" data-pip-copy="1">${isLast ? `📋 ${curIdx + 1}. Kodu Kopyala` : `📋 Kopyala & ${curIdx + 2}. Sıraya Geç`}</button>
          <button type="button" data-pip-next="1" ${isLast ? "disabled" : ""}>&rarr;</button>
        </div>
        <div class="toast-mini" id="pipToastMsg">${state.aisCopiedSet.has(curItem.kod) ? "✓ Bu kod panoya kopyalandı" : "Butona tıklayıp AİS satırına Ctrl+V yapın"}</div>
      </div>
      <div class="mini-list">${listHtml}</div>
    `;
  }

  function renderShortlistDrawer(scrollToActiveAis = false) {
    const box = document.getElementById("shortlistItemsContainer");
    const dragHint = document.getElementById("shortlistDragHint");

    renderAisTransferPanel();

    if (!state.shortlist.length) {
      if (dragHint) dragHint.classList.add("hidden");
      box.innerHTML = `
        <div class="empty-state" style="margin-top:16px">
          <h3>Tercih listeniz henüz boş</h3>
          <p>Beğendiğiniz kadrolardaki <strong>"+ Tercih Listeme Ekle"</strong> butonuna tıklayarak 30'a kadar kişisel tercih taslağı oluşturabilir, sürükle-bırak ile sıralayabilir, AİS'e tek tıkla aktarabilir ve Excel/PDF çıktısı alabilirsiniz.</p>
        </div>
      `;
      return;
    }

    if (dragHint) {
      dragHint.classList.toggle("hidden", state.shortlist.length < 2);
    }

    box.innerHTML = state.shortlist
      .map((item, idx) => {
        const k = state.kadroMap.get(item.kod);
        if (!k) return "";
        const isCopied = state.aisCopiedSet.has(k.kod);
        const isAisCurrent = state.aisModeOpen && state.aisStepIdx === idx;
        const ozelWarn = k.ozel.length
          ? `<div style="margin-top:5px;display:flex;flex-wrap:wrap;gap:4px">${k.ozel
              .map((c) => {
                const o = state.ozelData[c];
                return `<span class="ozel-code-pill ozel-cat-${escapeHtml(o ? o.kategori : "diger")}" title="${escapeHtml(o ? o.aciklama : "")}">${escapeHtml(c)}</span>`;
              })
              .join("")}</div>`
          : "";
        return `
          <div class="shortlist-row ${isCopied ? "copied-to-ais" : ""} ${isAisCurrent ? "ais-active-step" : ""}" data-shortlist-idx="${idx}" data-shortlist-kod="${escapeHtml(k.kod)}">
            <div class="shortlist-rank">
              <span class="drag-handle" data-drag-handle="${idx}" title="Sürükleyip bırakarak tercih sırasını değiştirin" aria-label="Sürükle bırak tutamacı">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="5" r="1.8"/><circle cx="15" cy="5" r="1.8"/><circle cx="9" cy="12" r="1.8"/><circle cx="15" cy="12" r="1.8"/><circle cx="9" cy="19" r="1.8"/><circle cx="15" cy="19" r="1.8"/></svg>
              </span>
              <button type="button" class="rank-num" data-jump-rank="${idx}" title="Sıra numarasını yazarak taşımak için tıklayın (${idx + 1}. tercih)">${idx + 1}</button>
              <button type="button" class="rank-btn" data-move-up="${idx}" ${idx === 0 ? "disabled" : ""} title="Bir sıra yukarı taşı">&uarr;</button>
              <button type="button" class="rank-btn" data-move-down="${idx}" ${idx === state.shortlist.length - 1 ? "disabled" : ""} title="Bir sıra aşağı taşı">&darr;</button>
            </div>
            <div class="shortlist-content">
              <div class="shortlist-head">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                  <button type="button" class="osym-code-chip" style="font-size:12.5px;padding:2px 7px" data-ais-copy-idx="${idx}" title="Saf 9 haneli ÖSYM kodunu panoya kopyala">
                    <span>${escapeHtml(k.kod)}</span>
                  </button>
                  <button type="button" class="btn-copy-row ${isCopied ? "copied" : ""}" data-ais-copy-idx="${idx}" title="ÖSYM AİS'e yapıştırmak için 9 haneli kodu kopyala">
                    ${isCopied ? "✓ Kopyalandı" : "📋 Kopyala"}
                  </button>
                </div>
                <div style="display:flex;align-items:center;gap:8px">
                  <span class="meta-tag">${fmtNum(k.adet)} kont.</span>
                  <button type="button" class="link-btn" data-open-detail="${escapeHtml(k.kod)}">Detay</button>
                  <button type="button" class="link-btn" style="color:#be123c" data-remove-shortlist="${escapeHtml(k.kod)}">Çıkar</button>
                </div>
              </div>
              <div style="font-weight:700;font-size:13.5px;line-height:1.3">${escapeHtml(k.kurum)}</div>
              <div style="font-size:12.5px;color:#475569">${escapeHtml(k.unvan)} · ${escapeHtml([k.il, k.ilce].filter(Boolean).join(" / "))}</div>
              ${ozelWarn}
              <input type="text" class="shortlist-note-input" data-note-idx="${idx}" value="${escapeHtml(item.note || "")}" placeholder="Kişisel not ekle (örn. ulaşım kolay, özel şartı kontrol et)..." />
            </div>
          </div>
        `;
      })
      .join("");

    if (scrollToActiveAis && state.aisModeOpen) {
      const actEl = box.querySelector(".shortlist-row.ais-active-step");
      if (actEl) actEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  function startInlineRankEdit(btnEl, currentIdx) {
    const total = state.shortlist.length;
    if (total < 2) return;
    const inp = document.createElement("input");
    inp.type = "number";
    inp.className = "rank-jump-input";
    inp.min = "1";
    inp.max = String(total);
    inp.value = String(currentIdx + 1);
    inp.setAttribute("aria-label", "Yeni tercih sırası");

    let committed = false;
    const finish = (applyChange) => {
      if (committed) return;
      committed = true;
      if (applyChange) {
        const parsed = parseInt(inp.value, 10);
        if (!Number.isNaN(parsed)) {
          const targetIdx = Math.max(0, Math.min(total - 1, parsed - 1));
          if (targetIdx !== currentIdx) {
            reorderShortlistToIndex(currentIdx, targetIdx);
            return;
          }
        }
      }
      renderShortlistDrawer();
    };

    inp.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        finish(true);
      } else if (ev.key === "Escape") {
        ev.preventDefault();
        finish(false);
      }
    });
    inp.addEventListener("blur", () => finish(true));

    btnEl.replaceWith(inp);
    inp.focus();
    inp.select();
  }

  function bindShortlistDragAndDrop() {
    const box = document.getElementById("shortlistItemsContainer");
    if (!box) return;

    let drag = null;

    const clearIndicators = () => {
      box.querySelectorAll(".shortlist-row").forEach((r) => {
        r.classList.remove("drop-before", "drop-after", "is-dragging");
      });
    };

    const computeDropSlot = (clientY) => {
      const rows = Array.from(box.querySelectorAll(".shortlist-row"));
      rows.forEach((r) => r.classList.remove("drop-before", "drop-after"));
      if (!rows.length || !drag) return null;

      for (let i = 0; i < rows.length; i++) {
        const rect = rows[i].getBoundingClientRect();
        const mid = rect.top + rect.height / 2;
        if (clientY < mid) {
          if (i !== drag.fromIdx && i !== drag.fromIdx + 1) {
            rows[i].classList.add("drop-before");
          }
          return i;
        }
      }
      const lastIdx = rows.length - 1;
      if (rows.length !== drag.fromIdx && rows.length !== drag.fromIdx + 1) {
        rows[lastIdx].classList.add("drop-after");
      }
      return rows.length;
    };

    const runAutoScroll = () => {
      if (!drag || !drag.started) return;
      const rect = box.getBoundingClientRect();
      const edge = 56;
      let delta = 0;
      if (drag.lastY < rect.top + edge) {
        delta = -Math.ceil(((rect.top + edge - drag.lastY) / edge) * 11);
      } else if (drag.lastY > rect.bottom - edge) {
        delta = Math.ceil(((drag.lastY - (rect.bottom - edge)) / edge) * 11);
      }
      if (delta !== 0) {
        box.scrollTop += delta;
        drag.slot = computeDropSlot(drag.lastY);
      }
      drag.raf = requestAnimationFrame(runAutoScroll);
    };

    const onPointerMove = (e) => {
      if (!drag || e.pointerId !== drag.pointerId) return;
      drag.lastY = e.clientY;
      if (!drag.started) {
        const threshold = drag.onHandle ? 3 : 6;
        if (Math.abs(e.clientY - drag.startY) < threshold) return;
        drag.started = true;
        drag.rowEl.classList.add("is-dragging");
        document.body.classList.add("dragging-shortlist");
        drag.raf = requestAnimationFrame(runAutoScroll);
      }
      e.preventDefault();
      drag.slot = computeDropSlot(e.clientY);
    };

    const endDrag = (e, commit) => {
      if (!drag || (e && e.pointerId !== undefined && e.pointerId !== drag.pointerId)) return;
      const finished = drag;
      drag = null;
      if (finished.raf) cancelAnimationFrame(finished.raf);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      document.body.classList.remove("dragging-shortlist");
      clearIndicators();

      if (commit && finished.started && finished.slot !== null) {
        const fromIdx = finished.fromIdx;
        const slot = finished.slot;
        if (slot !== fromIdx && slot !== fromIdx + 1) {
          const toIdx = fromIdx < slot ? slot - 1 : slot;
          reorderShortlistToIndex(fromIdx, toIdx);
        }
      }
    };

    const onPointerUp = (e) => endDrag(e, true);
    const onPointerCancel = (e) => endDrag(e, false);

    box.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || state.shortlist.length < 2) return;
      const row = e.target.closest(".shortlist-row");
      if (!row) return;

      const onHandle = Boolean(e.target.closest("[data-drag-handle]"));
      if (!onHandle) {
        if (e.pointerType === "touch") return;
        if (e.target.closest("button, input, textarea, a, select")) return;
      } else {
        e.preventDefault();
      }

      const fromIdx = Number(row.dataset.shortlistIdx);
      if (Number.isNaN(fromIdx)) return;

      drag = {
        pointerId: e.pointerId,
        fromIdx,
        rowEl: row,
        onHandle,
        startY: e.clientY,
        lastY: e.clientY,
        started: false,
        slot: null,
        raf: null
      };

      window.addEventListener("pointermove", onPointerMove, { passive: false });
      window.addEventListener("pointerup", onPointerUp);
      window.addEventListener("pointercancel", onPointerCancel);
    });
  }

  function exportShortlistCsv() {
    if (!state.shortlist.length) {
      showToast("İndirilecek tercih bulunmuyor");
      return;
    }
    const headers = [
      "Sıra", "ÖSYM Kodu", "Kurum Adı", "Birim", "Kadro Unvanı", "İl", "İlçe",
      "İstihdam Şekli", "Kontenjan", "Öğrenim Nitelikleri", "Özel Koşullar", "Özel Koşul / Kılavuz Açıklamaları", "Notum"
    ];
    const escCsv = (val) => `"${String(val || "").replace(/"/g, '""')}"`;

    const lines = [headers.map(escCsv).join(";")];
    state.shortlist.forEach((item, idx) => {
      const k = state.kadroMap.get(item.kod);
      if (!k) return;
      const ozelParts = k.ozel.map((c) => `${c}: ${state.ozelData[c] ? state.ozelData[c].aciklama : ""}`);
      if (k.aciklama) ozelParts.push(`Açıklama: ${k.aciklama}`);
      const ozelDescs = ozelParts.join(" | ");
      lines.push(
        [
          idx + 1, k.kod, k.kurum, k.birim, k.unvan, k.il, k.ilce,
          k.istihdam, k.adet, k.ogrenim.join(", "), k.ozel.join(", "), ozelDescs, item.note || ""
        ]
          .map(escCsv)
          .join(";")
      );
    });

    const bom = "\uFEFF";
    const blob = new Blob([bom + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kpss-${state.periodId}-${state.level}-tercih-listem.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("Excel uyumlu tercih listeniz indirildi");
    trackEvent("kpss_export_csv", { list_size: state.shortlist.length });
  }

  function printShortlist() {
    if (!state.shortlist.length) {
      showToast("Yazdırılacak tercih bulunmuyor");
      return;
    }
    trackEvent("kpss_print_list", { list_size: state.shortlist.length });
    const pMeta = state.periodsIndex.periods.find((p) => p.id === state.periodId);
    const title = `${pMeta ? pMeta.label : state.periodId} — ${LEVEL_CONFIG[state.level].name} Tercih Taslak Listesi`;
    const today = new Date().toLocaleDateString("tr-TR");

    const rowsHtml = state.shortlist
      .map((item, idx) => {
        const k = state.kadroMap.get(item.kod);
        if (!k) return "";
        const ozelParts = [];
        if (k.ozel.length) {
          ozelParts.push(
            k.ozel
              .map((c) => `<div><strong>${escapeHtml(c)}:</strong> ${escapeHtml(state.ozelData[c] ? state.ozelData[c].aciklama : "")}</div>`)
              .join("")
          );
        }
        if (k.aciklama) {
          ozelParts.push(`<div><strong>Açıklama:</strong> ${escapeHtml(k.aciklama)}</div>`);
        }
        const ozelTxt = ozelParts.length ? ozelParts.join("") : "Yok";
        return `
          <tr>
            <td style="text-align:center;font-weight:700">${idx + 1}</td>
            <td style="font-family:monospace;font-weight:700">${escapeHtml(k.kod)}</td>
            <td><strong>${escapeHtml(k.kurum)}</strong>${k.birim ? ` (${escapeHtml(k.birim)})` : ""}<br/>${escapeHtml(k.unvan)}</td>
            <td>${escapeHtml([k.il, k.ilce].filter(Boolean).join(" / "))}</td>
            <td style="text-align:center">${fmtNum(k.adet)}</td>
            <td>${escapeHtml(k.ogrenim.join(", "))}</td>
            <td>${ozelTxt}</td>
            <td>${escapeHtml(item.note || "")}</td>
          </tr>
        `;
      })
      .join("");

    document.getElementById("printSheet").innerHTML = `
      <div class="print-header">
        <div>
          <h1>${escapeHtml(title)}</h1>
          <div style="font-size:12px;color:#475569">OnlinePDR KPSS Tercih Robotu (onlinepdr.com) · Toplam ${state.shortlist.length} Tercih</div>
        </div>
        <div style="font-size:12px">Tarih: ${escapeHtml(today)}</div>
      </div>
      <table class="print-table">
        <thead>
          <tr>
            <th>#</th>
            <th>ÖSYM Kodu</th>
            <th>Kurum / Unvan</th>
            <th>İl / İlçe</th>
            <th>Adet</th>
            <th>Öğrenim</th>
            <th>Özel Koşullar</th>
            <th>Not</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <p style="font-size:10.5px;margin-top:12px;color:#475569">
        Bu belge, yapay zekâ desteğiyle hazırlanan tercih robotundan alınmış kişisel bir taslaktır. Resmî başvurunuzu ais.osym.gov.tr üzerinden tamamlamadan önce tüm kadro, nitelik kodu ve özel şart bilgilerini resmî ÖSYM kılavuzundan mutlaka kontrol ediniz.
      </p>
    `;
    window.print();
  }

  // =========================================================================
  // Tab Switching & Render Orchestrator
  // =========================================================================

  function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll(".ws-tab").forEach((btn) => {
      const isAct = btn.dataset.tab === tabName;
      btn.classList.toggle("active", isAct);
      btn.setAttribute("aria-selected", String(isAct));
    });
    document.querySelectorAll(".tab-panel").forEach((p) => {
      p.classList.toggle("active", p.id === `tab-${tabName}`);
    });
    if (tabName === "mezuniyet") renderMezuniyetLookup();
    if (tabName === "kosullar") renderDictionary();
  }

  function renderAllViews() {
    applyRobotFilters();
    renderMezuniyetLookup();
    renderDictionary();
  }

  // =========================================================================
  // Event Binding
  // =========================================================================

  function bindGlobalEvents() {
    // Dönem değişimi
    document.getElementById("periodSelect").addEventListener("change", async (e) => {
      state.periodId = e.target.value;
      state.lastNoticedPeriodKey = null;
      await loadActivePeriodAndLevel();
    });

    // Dönem durum şeridi ve bilgi modalı olayları
    const statusBanner = document.getElementById("periodStatusBanner");
    if (statusBanner) {
      statusBanner.addEventListener("click", (e) => {
        const sw = e.target.closest("[data-switch-period]");
        if (sw) return switchToPeriod(sw.dataset.switchPeriod);
        if (e.target.closest("[data-open-period-notice]")) {
          const pMeta = state.periodsIndex && state.periodsIndex.periods.find((p) => p.id === state.periodId);
          if (pMeta) evaluatePeriodNotice(pMeta, true);
        }
      });
    }

    const periodNoticeModal = document.getElementById("periodNoticeModal");
    if (periodNoticeModal) {
      periodNoticeModal.addEventListener("click", (e) => {
        if (e.target.id === "periodNoticeModal" || e.target.closest("[data-close-period-notice]")) {
          closePeriodNoticeModal();
          return;
        }
        const sw = e.target.closest("[data-switch-period]");
        if (sw) {
          switchToPeriod(sw.dataset.switchPeriod);
        }
      });
    }
    const closePeriodNoticeBtn = document.getElementById("closePeriodNoticeModal");
    if (closePeriodNoticeBtn) {
      closePeriodNoticeBtn.addEventListener("click", closePeriodNoticeModal);
    }

    // Öğrenim düzeyi değişimi
    document.querySelectorAll(".level-card").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (btn.dataset.level === state.level) return;
        state.level = btn.dataset.level;
        await loadActivePeriodAndLevel();
      });
    });

    // Çalışma alanı sekmeleri
    document.querySelectorAll(".ws-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    // Mezuniyet combobox (Tab 1)
    const mezunInput = document.getElementById("robotMezunInput");
    const mezunClear = document.getElementById("robotMezunInputClear");
    mezunInput.addEventListener("focus", () => renderMezunDropdown(mezunInput.value));
    mezunInput.addEventListener("input", () => {
      handleMezunInputTyping(mezunInput.value);
    });
    mezunInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        const dd = document.getElementById("robotMezunDropdown");
        if (!dd.classList.contains("hidden")) {
          const firstAction = dd.querySelector("[data-pick-direct-nit], [data-switch-level-nit], [data-pick-mezun]");
          if (firstAction) {
            e.preventDefault();
            firstAction.click();
          }
        }
      } else if (e.key === "Escape") {
        closeMezunDropdown();
      }
    });
    mezunClear.addEventListener("click", () => {
      if (state.selectedMezunId || state.selectedDirectNit || state.transientUniversalNit) {
        clearMezuniyetInRobot();
      } else {
        mezunInput.value = "";
        mezunClear.classList.add("hidden");
        document.getElementById("mezunUniversalHint").classList.add("hidden");
      }
      renderMezunDropdown("");
      mezunInput.focus();
    });
    document.getElementById("clearMezuniyetBtn").addEventListener("click", clearMezuniyetInRobot);

    const handleMezunDropdownAction = (target, ev) => {
      const pickMezun = target.closest("[data-pick-mezun]");
      if (pickMezun) {
        if (ev) ev.preventDefault();
        selectMezuniyetInRobot(pickMezun.dataset.pickMezun);
        return true;
      }
      const pickDirectNit = target.closest("[data-pick-direct-nit]");
      if (pickDirectNit) {
        if (ev) ev.preventDefault();
        selectDirectNitInRobot(pickDirectNit.dataset.pickDirectNit);
        return true;
      }
      const swLevel = target.closest("[data-switch-level-nit]");
      if (swLevel) {
        if (ev) ev.preventDefault();
        const [lvl, code] = swLevel.dataset.switchLevelNit.split("|");
        switchLevelAndSelectUniversal(lvl, code);
        return true;
      }
      return false;
    };

    const mezunDd = document.getElementById("robotMezunDropdown");
    mezunDd.addEventListener("mousedown", (e) => {
      handleMezunDropdownAction(e.target, e);
    });
    mezunDd.addEventListener("click", (e) => {
      handleMezunDropdownAction(e.target, null);
    });

    document.getElementById("mezunUniversalHint").addEventListener("click", (e) => {
      const swLevel = e.target.closest("[data-switch-level-nit]");
      if (swLevel) {
        const [lvl, code] = swLevel.dataset.switchLevelNit.split("|");
        switchLevelAndSelectUniversal(lvl, code);
      }
    });

    document.addEventListener("click", (e) => {
      if (!e.target.closest("#robotMezunCombobox")) closeMezunDropdown();
      if (!e.target.closest("#excludeOzelWrap")) closeExcludeOzelPopover();
    });

    // Scope buttons (Bölüme Özel + Genel / Sadece Özel / Sadece Genel)
    document.querySelectorAll("#selectedMezunSummary .scope-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedSingleNit = null;
        state.mezunScope = btn.dataset.scope;
        state.page = 1;
        updateScopeButtonsUI();
        const entry = state.mezunSearchIndex.find((x) => x.id === state.selectedMezunId);
        if (entry) renderSelectedMezunSummary(entry);
        applyRobotFilters();
      });
    });

    // Eligible nitelik pills click
    document.getElementById("eligibleNitsPills").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-filter-nit]");
      if (!btn) return;
      const code = btn.dataset.filterNit;
      state.selectedSingleNit = state.selectedSingleNit === code ? null : code;
      state.page = 1;
      const entry = state.mezunSearchIndex.find((x) => x.id === state.selectedMezunId);
      if (entry) renderSelectedMezunSummary(entry);
      updateScopeButtonsUI();
      applyRobotFilters();
    });

    // Search & filter inputs
    let searchTimer = null;
    const sqInput = document.getElementById("searchQueryInput");
    const sqClear = document.getElementById("searchQueryClear");
    sqInput.addEventListener("input", () => {
      sqClear.classList.toggle("hidden", !sqInput.value);
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.query = sqInput.value;
        state.page = 1;
        applyRobotFilters();
      }, 120);
    });
    sqClear.addEventListener("click", () => {
      sqInput.value = "";
      sqClear.classList.add("hidden");
      state.query = "";
      state.page = 1;
      applyRobotFilters();
      sqInput.focus();
    });

    const bindSelect = (id, key) => {
      document.getElementById(id).addEventListener("change", (e) => {
        state[key] = e.target.value;
        state.page = 1;
        applyRobotFilters();
      });
    };
    bindSelect("filterIl", "il");
    bindSelect("filterKurum", "kurum");
    bindSelect("filterUnvan", "unvan");
    bindSelect("filterIstihdam", "istihdam");
    bindSelect("filterCinsiyet", "cinsiyet");
    bindSelect("filterOzelDurum", "ozelDurum");
    document.getElementById("filterOzelKod").addEventListener("change", (e) => {
      const val = e.target.value;
      state.ozelKod = val;
      if (val && state.excludedOzelKodlar.has(val)) {
        state.excludedOzelKodlar.delete(val);
        updateExcludeOzelTriggerUI();
        renderExcludeOzelPopover();
      }
      state.page = 1;
      applyRobotFilters();
    });
    bindSelect("sortSelect", "sort");

    // Multi-Select Exclude Special Conditions events
    document.getElementById("excludeOzelTrigger").addEventListener("click", () => {
      const pop = document.getElementById("excludeOzelPopover");
      if (pop.classList.contains("hidden")) {
        openExcludeOzelPopover();
      } else {
        closeExcludeOzelPopover();
      }
    });
    document.getElementById("excludeOzelSearchInput").addEventListener("input", (e) => {
      state.excludeOzelQuery = e.target.value;
      renderExcludeOzelPopover();
    });
    document.getElementById("clearExcludedOzelBtn").addEventListener("click", () => {
      state.excludedOzelKodlar.clear();
      state.page = 1;
      updateExcludeOzelTriggerUI();
      renderExcludeOzelPopover();
      applyRobotFilters();
      showToast("Hariç tutulan tüm özel koşullar temizlendi");
    });
    document.getElementById("excludeOzelPresets").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-exclude-preset]");
      if (!btn) return;
      const preset = getExcludeOzelPresets().find((p) => p.id === btn.dataset.excludePreset);
      if (!preset) return;
      const allSelected = preset.codes.every((c) => state.excludedOzelKodlar.has(c));
      for (const c of preset.codes) {
        if (allSelected) {
          state.excludedOzelKodlar.delete(c);
        } else {
          state.excludedOzelKodlar.add(c);
          if (state.ozelKod === c) {
            state.ozelKod = "";
            document.getElementById("filterOzelKod").value = "";
          }
        }
      }
      state.page = 1;
      updateExcludeOzelTriggerUI();
      renderExcludeOzelPopover();
      applyRobotFilters();
    });
    document.getElementById("excludeOzelList").addEventListener("change", (e) => {
      const chk = e.target.closest("[data-exclude-check]");
      if (!chk) return;
      const code = chk.dataset.excludeCheck;
      if (chk.checked) {
        state.excludedOzelKodlar.add(code);
        if (state.ozelKod === code) {
          state.ozelKod = "";
          document.getElementById("filterOzelKod").value = "";
        }
      } else {
        state.excludedOzelKodlar.delete(code);
      }
      state.page = 1;
      updateExcludeOzelTriggerUI();
      renderExcludeOzelPopover();
      applyRobotFilters();
    });

    document.getElementById("resetAllFiltersBtn").addEventListener("click", resetAllRobotFilters);

    // Active filter chip removal
    document.getElementById("activeFilterChips").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-remove-chip]");
      if (!btn) return;
      const key = btn.dataset.removeChip;
      if (key === "mezun" || key === "directNit" || key === "transientUni") {
        clearMezuniyetInRobot();
        return;
      }
      if (key.startsWith("excl:")) {
        const exCode = key.slice(5);
        state.excludedOzelKodlar.delete(exCode);
        state.page = 1;
        updateExcludeOzelTriggerUI();
        renderExcludeOzelPopover();
        applyRobotFilters();
        return;
      }
      if (key === "singleNit") {
        state.selectedSingleNit = null;
        const entry = state.mezunSearchIndex.find((x) => x.id === state.selectedMezunId);
        if (entry) renderSelectedMezunSummary(entry);
        updateScopeButtonsUI();
      } else if (key === "query") {
        state.query = "";
        sqInput.value = "";
        sqClear.classList.add("hidden");
      } else {
        state[key] = "";
        const mapId = {
          il: "filterIl", kurum: "filterKurum", unvan: "filterUnvan",
          istihdam: "filterIstihdam", cinsiyet: "filterCinsiyet",
          ozelDurum: "filterOzelDurum", ozelKod: "filterOzelKod"
        };
        if (mapId[key]) document.getElementById(mapId[key]).value = "";
      }
      state.page = 1;
      applyRobotFilters();
    });

    // View mode toggle
    document.querySelectorAll(".view-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.viewMode = btn.dataset.view;
        document.querySelectorAll(".view-btn").forEach((b) => b.classList.toggle("active", b === btn));
        renderRobotResults(state.lastFiltered);
      });
    });

    // Delegated clicks on Robot results
    document.getElementById("resultsContainer").addEventListener("click", (e) => {
      const copyBtn = e.target.closest("[data-copy-code]");
      if (copyBtn) {
        copyText(copyBtn.dataset.copyCode, `ÖSYM kodu kopyalandı: ${copyBtn.dataset.copyCode}`);
        return;
      }
      const exclBtn = e.target.closest("[data-exclude-ozel]");
      if (exclBtn) {
        toggleExcludeOzelKod(exclBtn.dataset.excludeOzel, true);
        return;
      }
      const detailBtn = e.target.closest("[data-open-detail]");
      if (detailBtn) {
        openDetailModal(detailBtn.dataset.openDetail);
        return;
      }
      const addBtn = e.target.closest("[data-toggle-shortlist]");
      if (addBtn) {
        toggleShortlist(addBtn.dataset.toggleShortlist);
      }
    });

    // Pagination
    document.getElementById("paginationBar").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-page]");
      if (!btn || btn.disabled) return;
      state.page = Number(btn.dataset.page);
      renderRobotResults(state.lastFiltered);
      renderPagination(state.lastFiltered.length);
      document.querySelector(".results-toolbar").scrollIntoView({ behavior: "smooth", block: "start" });
    });

    // Tab 2: Mezuniyet Lookup events
    const lmInput = document.getElementById("lookupMezunInput");
    const lmClear = document.getElementById("lookupMezunClear");
    lmInput.addEventListener("input", () => {
      lmClear.classList.toggle("hidden", !lmInput.value);
      state.lookupQuery = lmInput.value;
      renderMezuniyetLookup();
    });
    lmClear.addEventListener("click", () => {
      lmInput.value = "";
      lmClear.classList.add("hidden");
      state.lookupQuery = "";
      renderMezuniyetLookup();
      lmInput.focus();
    });
    document.getElementById("lookupOnlyActiveCheck").addEventListener("change", (e) => {
      state.lookupOnlyActive = e.target.checked;
      renderMezuniyetLookup();
    });

    document.getElementById("lookupUniversalBanner").addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-lookup-jump-uni]");
      if (!btn) return;
      const [lvl, code] = btn.dataset.lookupJumpUni.split("|");
      switchTab("robot");
      if (lvl !== state.level) {
        await switchLevelAndSelectUniversal(lvl, code);
      } else {
        selectDirectNitInRobot(code);
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    document.getElementById("lookupMezunList").addEventListener("click", (e) => {
      const card = e.target.closest("[data-lookup-mezun]");
      if (card) showMezuniyetLookupDetail(card.dataset.lookupMezun);
    });

    document.getElementById("lookupMezunDetail").addEventListener("click", (e) => {
      const jumpAll = e.target.closest("[data-jump-mezun]");
      if (jumpAll) {
        switchTab("robot");
        selectMezuniyetInRobot(jumpAll.dataset.jumpMezun);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      const jumpNit = e.target.closest("[data-jump-nit-code]");
      if (jumpNit) {
        const mId = jumpNit.dataset.jumpMezunId;
        const nitCode = jumpNit.dataset.jumpNitCode;
        switchTab("robot");
        selectMezuniyetInRobot(mId);
        state.selectedSingleNit = nitCode;
        const entry = state.mezunSearchIndex.find((x) => x.id === mId);
        if (entry) renderSelectedMezunSummary(entry);
        updateScopeButtonsUI();
        applyRobotFilters();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });

    // Tab 3: Dictionary events
    document.querySelectorAll("#tab-kosullar .scope-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.dictMode = btn.dataset.dict;
        document.querySelectorAll("#tab-kosullar .scope-btn").forEach((b) => b.classList.toggle("active", b === btn));
        renderDictionary();
      });
    });

    const dInput = document.getElementById("dictSearchInput");
    const dClear = document.getElementById("dictSearchClear");
    dInput.addEventListener("input", () => {
      dClear.classList.toggle("hidden", !dInput.value);
      state.dictQuery = dInput.value;
      renderDictionary();
    });
    dClear.addEventListener("click", () => {
      dInput.value = "";
      dClear.classList.add("hidden");
      state.dictQuery = "";
      renderDictionary();
      dInput.focus();
    });
    document.getElementById("dictOnlyUsedCheck").addEventListener("change", (e) => {
      state.dictOnlyUsed = e.target.checked;
      renderDictionary();
    });
    document.getElementById("dictCategoryPills").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cat]");
      if (!btn) return;
      state.dictCategory = btn.dataset.cat;
      document.querySelectorAll("#dictCategoryPills .cat-pill").forEach((b) => b.classList.toggle("active", b === btn));
      renderDictionary();
    });

    document.getElementById("dictResultsList").addEventListener("click", (e) => {
      const dExcl = e.target.closest("[data-dict-exclude]");
      if (dExcl) {
        toggleExcludeOzelKod(dExcl.dataset.dictExclude, true);
        renderDictionary();
        return;
      }
      const jOzel = e.target.closest("[data-jump-ozel]");
      if (jOzel) {
        const code = jOzel.dataset.jumpOzel;
        resetAllRobotFilters();
        state.ozelKod = code;
        document.getElementById("filterOzelKod").value = code;
        switchTab("robot");
        applyRobotFilters();
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      const jNit = e.target.closest("[data-jump-nitelik]");
      if (jNit) {
        const code = jNit.dataset.jumpNitelik;
        resetAllRobotFilters();
        switchTab("robot");
        selectDirectNitInRobot(code);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });

    // Detail Modal events
    document.getElementById("closeDetailModal").addEventListener("click", closeDetailModal);
    document.getElementById("detailCloseBtn").addEventListener("click", closeDetailModal);
    document.getElementById("detailModal").addEventListener("click", (e) => {
      if (e.target.id === "detailModal") {
        closeDetailModal();
        return;
      }
      const exclBtn = e.target.closest("[data-exclude-ozel]");
      if (exclBtn) {
        toggleExcludeOzelKod(exclBtn.dataset.excludeOzel, true);
      }
    });
    document.getElementById("detailCopyCodeBtn").addEventListener("click", () => {
      if (state.activeDetailKod) copyText(state.activeDetailKod, `ÖSYM kodu kopyalandı: ${state.activeDetailKod}`);
    });
    document.getElementById("detailToggleShortlistBtn").addEventListener("click", () => {
      if (state.activeDetailKod) toggleShortlist(state.activeDetailKod);
    });

    // Shortlist Drawer events
    document.getElementById("openShortlistBtn").addEventListener("click", openShortlistDrawer);
    document.getElementById("closeShortlistBtn").addEventListener("click", closeShortlistDrawer);
    document.getElementById("shortlistDrawer").addEventListener("click", (e) => {
      if (e.target.id === "shortlistDrawer") closeShortlistDrawer();
    });
    document.getElementById("toggleAisModeBtn").addEventListener("click", () => {
      if (!state.shortlist.length) {
        showToast("AİS aktarımı için önce tercih listenize kadro ekleyin");
        return;
      }
      state.aisModeOpen = !state.aisModeOpen;
      if (state.aisModeOpen) {
        const firstUncopied = state.shortlist.findIndex((s) => !state.aisCopiedSet.has(s.kod));
        state.aisStepIdx = firstUncopied >= 0 ? firstUncopied : 0;
      }
      renderShortlistDrawer(true);
    });
    document.getElementById("aisTransferPanel").addEventListener("click", (e) => {
      if (e.target.closest("[data-ais-copy-advance]")) {
        copyShortlistStepCode(state.aisStepIdx, true, window);
        return;
      }
      if (e.target.closest("[data-ais-prev]")) {
        if (state.aisStepIdx > 0) {
          state.aisStepIdx--;
          renderShortlistDrawer(true);
          syncAisPipWindow();
        }
        return;
      }
      if (e.target.closest("[data-ais-next]")) {
        if (state.aisStepIdx < state.shortlist.length - 1) {
          state.aisStepIdx++;
          renderShortlistDrawer(true);
          syncAisPipWindow();
        }
        return;
      }
      if (e.target.closest("[data-ais-reset]")) {
        state.aisStepIdx = 0;
        state.aisCopiedSet.clear();
        renderShortlistDrawer(true);
        syncAisPipWindow();
        showToast("AİS aktarım ilerlemesi sıfırlandı");
        return;
      }
      if (e.target.closest("[data-ais-open-pip]")) {
        openAisFloatingWindow();
      }
    });
    document.getElementById("exportCsvBtn").addEventListener("click", exportShortlistCsv);
    document.getElementById("printListBtn").addEventListener("click", printShortlist);
    document.getElementById("copyCodesBtn").addEventListener("click", () => {
      if (!state.shortlist.length) {
        showToast("Kopyalanacak tercih bulunmuyor");
        return;
      }
      // Saf 9 haneli kodları sıra numarası eklemeden kopyala (Excel / Pano geçmişi uyumlu)
      const text = state.shortlist.map((s) => s.kod).join("\n");
      copyText(text, `${state.shortlist.length} saf ÖSYM kodu kopyalandı (AİS için "AİS'e Sırayla Aktar" modunu kullanabilirsiniz)`);
    });
    document.getElementById("clearShortlistBtn").addEventListener("click", () => {
      if (!state.shortlist.length) return;
      if (window.confirm("Tercih listenizdeki tüm seçimleri temizlemek istediğinize emin misiniz?")) {
        state.shortlist = [];
        state.aisStepIdx = 0;
        state.aisCopiedSet.clear();
        state.aisModeOpen = false;
        saveShortlist();
        renderShortlistDrawer();
        renderRobotResults(state.lastFiltered);
        syncAisPipWindow();
        showToast("Tercih listesi temizlendi");
      }
    });

    bindShortlistDragAndDrop();

    document.getElementById("shortlistItemsContainer").addEventListener("click", (e) => {
      const copyRow = e.target.closest("[data-ais-copy-idx]");
      if (copyRow) return copyShortlistStepCode(Number(copyRow.dataset.aisCopyIdx), false, window);
      const jumpRank = e.target.closest("[data-jump-rank]");
      if (jumpRank) return startInlineRankEdit(jumpRank, Number(jumpRank.dataset.jumpRank));
      const up = e.target.closest("[data-move-up]");
      if (up) return moveShortlistItem(Number(up.dataset.moveUp), -1);
      const down = e.target.closest("[data-move-down]");
      if (down) return moveShortlistItem(Number(down.dataset.moveDown), 1);
      const rem = e.target.closest("[data-remove-shortlist]");
      if (rem) return toggleShortlist(rem.dataset.removeShortlist);
      const det = e.target.closest("[data-open-detail]");
      if (det) return openDetailModal(det.dataset.openDetail);
    });

    document.getElementById("shortlistItemsContainer").addEventListener("input", (e) => {
      const inp = e.target.closest("[data-note-idx]");
      if (!inp) return;
      const idx = Number(inp.dataset.noteIdx);
      if (state.shortlist[idx]) {
        state.shortlist[idx].note = inp.value;
        saveShortlist();
      }
    });

    // Escape key closes popovers/modal/drawer
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        const exclPop = document.getElementById("excludeOzelPopover");
        const noticeModal = document.getElementById("periodNoticeModal");
        if (exclPop && !exclPop.classList.contains("hidden")) {
          closeExcludeOzelPopover();
        } else if (noticeModal && !noticeModal.classList.contains("hidden")) {
          closePeriodNoticeModal();
        } else if (!document.getElementById("detailModal").classList.contains("hidden")) {
          closeDetailModal();
        } else if (!document.getElementById("shortlistDrawer").classList.contains("hidden")) {
          closeShortlistDrawer();
        }
      }
    });
  }

  // Start!
  document.addEventListener("DOMContentLoaded", initApp);
})();
