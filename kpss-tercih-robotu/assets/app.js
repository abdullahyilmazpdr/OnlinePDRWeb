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
      placeholder: "Mezuniyet kodu veya lisans programı yazın (örn. 3226, İşletme, Psikoloji, Bilgisayar...)",
      helpText: "Mezuniyet kodunuzu (örn. 3290, 3226, 3124) ya da lisans bölüm adınızı yazın; tercih edebileceğiniz nitelik kodları ve tüm uygun kadrolar otomatik listelensin.",
      lookupDesc: "Lisans mezuniyet program kodunuzu veya bölüm adınızı yazarak hangi 4xxx nitelik kodlarıyla tercih yapabileceğinizi ve bu dönem kaç kadro açıldığını öğrenin."
    },
    onlisans: {
      name: "Ön Lisans",
      tableLabel: "Tablo-2",
      universalCode: "3001",
      rangeLabel: "3xxx",
      osymPrefix: "2",
      placeholder: "Mezuniyet kodu veya ön lisans programı yazın (örn. 1102, Adalet, Bilgisayar, Sağlık...)",
      helpText: "Mezuniyet kodunuzu (örn. 1102, 1121, 1329) ya da ön lisans program adınızı yazın; tercih edebileceğiniz 3xxx nitelik kodları ve kadrolar anında listelensin.",
      lookupDesc: "Ön lisans mezuniyet program kodunuzu veya bölüm adınızı yazarak hangi 3xxx nitelik kodlarıyla tercih yapabileceğinizi ve bu dönem kaç kadro açıldığını öğrenin."
    },
    ortaogretim: {
      name: "Ortaöğretim (Lise)",
      tableLabel: "Tablo-1",
      universalCode: "2001",
      rangeLabel: "2xxx",
      osymPrefix: "1",
      placeholder: "Alan kodu, alan veya dal adı yazın (örn. 6001, Adalet, Elektrik, 6008 Hukuk Sekreterliği, 9008 Alani Yok...)",
      helpText: "Ortaöğretim alan kodunuzu (örn. 6001, 6013, 9008) veya alan/dal adınızı yazın; dalınıza özel nitelik kodlarını ve 2001 genel kadrolarını görün.",
      lookupDesc: "Lise alan kodunuzu veya alan/dal adınızı yazarak hangi 2xxx nitelik kodlarıyla tercih yapabileceğinizi (dal bazlı farklarla birlikte) anında öğrenin."
    }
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

    // Modal & Shortlist
    activeDetailKod: null,
    shortlist: [] // [{ kod, note }]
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

      // Period select
      const pSel = document.getElementById("periodSelect");
      pSel.innerHTML = periodsIndex.periods
        .map((p, i) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.label)}${i === 0 ? " (Güncel)" : ""}</option>`)
        .join("");

      const requestedPeriod = params.get("period");
      const validPeriod = periodsIndex.periods.find((p) => p.id === requestedPeriod);
      state.periodId = validPeriod ? validPeriod.id : periodsIndex.defaultPeriod || periodsIndex.periods[0].id;
      pSel.value = state.periodId;

      const requestedLevel = params.get("level");
      if (requestedLevel && LEVEL_CONFIG[requestedLevel]) {
        state.level = requestedLevel;
      }

      await loadActivePeriodAndLevel();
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
      setLoading(false);
    } catch (err) {
      console.error(err);
      setLoading(false, err.message || "Dönem verisi okunamadı.");
    }
  }

  function updateHeroAndLevelStats(periodMeta) {
    if (!periodMeta) return;
    document.getElementById("heroEyebrow").textContent = `${periodMeta.label} · ÖSYM Resmî Kılavuz Verileri`;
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
      `Aktif Dönem: ${periodMeta.label} · Son Güncelleme: ${periodMeta.updatedAt}`;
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
      const nits = ld.mezunToNitelik[id] || [uni];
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
      const searchBlob = normSearch(
        state.level === "ortaogretim"
          ? `${m.alanKod} ${m.dalKod} ${m.alanAd} ${m.dalAd} ${nits.join(" ")}`
          : `${m.kod} ${m.ad} ${nits.join(" ")}`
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
    state.page = 1;
    state.lookupQuery = "";
    state.lookupSelectedId = null;

    document.getElementById("robotMezunInput").value = "";
    document.getElementById("robotMezunInputClear").classList.add("hidden");
    document.getElementById("selectedMezunSummary").classList.add("hidden");
    document.getElementById("clearMezuniyetBtn").classList.add("hidden");
    document.getElementById("lookupMezunInput").value = "";
    document.getElementById("lookupMezunClear").classList.add("hidden");
    document.getElementById("lookupMezunDetail").classList.add("hidden");

    document.getElementById("filterCinsiyet").value = "";
    document.getElementById("filterOzelDurum").value = "";
    updateScopeButtonsUI();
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

    for (const k of kadrolar) {
      if (k.il) ilCounts[k.il] = (ilCounts[k.il] || 0) + 1;
      if (k.kurum) kurumCounts[k.kurum] = (kurumCounts[k.kurum] || 0) + 1;
      if (k.unvan) unvanCounts[k.unvan] = (unvanCounts[k.unvan] || 0) + 1;
      if (k.istihdam) istihdamCounts[k.istihdam] = (istihdamCounts[k.istihdam] || 0) + 1;
      for (const oc of k.ozel) {
        ozelCounts[oc] = (ozelCounts[oc] || 0) + 1;
      }
    }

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
      const shortTxt = txt.length > 44 ? txt.slice(0, 44) + "…" : txt;
      return `${code} — ${shortTxt}`;
    });
  }

  // =========================================================================
  // Filtering & Rendering (Tab 1: Robot)
  // =========================================================================

  function getEligibleCodesForSelectedMezun() {
    if (state.selectedSingleNit) {
      return new Set([state.selectedSingleNit]);
    }
    if (!state.selectedMezunId) return null;
    const uni = state.levelData.genelKod;
    const allNits = state.levelData.mezunToNitelik[state.selectedMezunId] || [uni];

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

      // 4. Özel koşul durumu
      if (state.ozelDurum === "none" && k.ozel.length > 0) continue;
      if (state.ozelDurum === "has" && k.ozel.length === 0) continue;
      if (state.ozelKod && !k.ozel.includes(state.ozelKod)) continue;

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
    }
    if (state.selectedSingleNit) {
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

    if (!chips.length) {
      box.classList.add("hidden");
      box.innerHTML = "";
      return;
    }

    box.classList.remove("hidden");
    box.innerHTML = chips
      .map(
        (c) => `<span class="filter-chip">${escapeHtml(c.label)}<button type="button" data-remove-chip="${escapeHtml(c.key)}" aria-label="Filtreyi kaldır">&times;</button></span>`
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
              state.selectedMezunId && state.mezunScope === "specific"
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

        // Match type badge if mezuniyet selected
        let matchTag = "";
        if (state.selectedMezunId && eligibleSet) {
          const hasSpec = k.ogrenim.some((c) => c !== uni && eligibleSet.has(c));
          matchTag = hasSpec
            ? `<span class="meta-tag match-spec">Bölümünüze Özel</span>`
            : `<span class="meta-tag match-genel">Genel (${escapeHtml(uni)})</span>`;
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

        // Özel koşullar — doğrudan okunabilir kutu!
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
              </div>`;
            })
            .join("");
          ozelHtml = `<div class="ozel-list-inline">${rows}</div>`;
        } else {
          ozelHtml = `<div class="no-ozel-note">✓ Ek özel koşul (sertifika, ehliyet, cinsiyet vb.) aranmamaktadır.</div>`;
        }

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
        const ozelStr = k.ozel.length
          ? k.ozel
              .map((c) => {
                const o = state.ozelData[c];
                const cat = o ? o.kategori : "diger";
                return `<span class="ozel-code-pill ozel-cat-${escapeHtml(cat)}" title="${escapeHtml(o ? o.aciklama : "")}" style="margin:1px;display:inline-block">${escapeHtml(c)}</span>`;
              })
              .join(" ")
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
  // Mezuniyet Combobox (Tab 1)
  // =========================================================================

  function renderMezunDropdown(searchText) {
    const dd = document.getElementById("robotMezunDropdown");
    const tokens = normSearch(searchText).split(" ").filter(Boolean);

    let matches = state.mezunSearchIndex;
    if (tokens.length > 0) {
      matches = matches.filter((m) => tokens.every((t) => m.searchBlob.includes(t)));
    }

    // Kod tam eşleşmelerini ve aktif kadrosu olanları öne çıkar
    const rawTrim = searchText.trim();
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
    if (!top.length) {
      dd.innerHTML = `<div class="combo-empty">"${escapeHtml(searchText)}" ile eşleşen mezuniyet kodu veya bölüm bulunamadı.</div>`;
    } else {
      dd.innerHTML = top
        .map((m) => {
          const rightText =
            m.specKadroCount > 0
              ? `${fmtNum(m.specKadroCount)} özel kadro (${fmtNum(m.specKontenjan)} kont.)`
              : `Sadece ${state.levelData.genelKod} genel`;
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
    state.selectedSingleNit = null;
    state.mezunScope = "all";
    state.page = 1;

    const inp = document.getElementById("robotMezunInput");
    inp.value = `${entry.codeLabel} — ${entry.label}`;
    document.getElementById("robotMezunInputClear").classList.remove("hidden");
    document.getElementById("clearMezuniyetBtn").classList.remove("hidden");
    closeMezunDropdown();

    renderSelectedMezunSummary(entry);
    updateScopeButtonsUI();
    applyRobotFilters();
  }

  function clearMezuniyetInRobot() {
    state.selectedMezunId = null;
    state.selectedSingleNit = null;
    state.mezunScope = "all";
    state.page = 1;

    document.getElementById("robotMezunInput").value = "";
    document.getElementById("robotMezunInputClear").classList.add("hidden");
    document.getElementById("clearMezuniyetBtn").classList.add("hidden");
    document.getElementById("selectedMezunSummary").classList.add("hidden");
    applyRobotFilters();
  }

  function renderSelectedMezunSummary(entry) {
    const box = document.getElementById("selectedMezunSummary");
    document.getElementById("selMezunCodeBadge").textContent = entry.codeLabel;
    document.getElementById("selMezunName").textContent = entry.label;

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

    // Seçilen mezuniyetin nitelik kodları için 2022-2025 geçmiş yıl özetleri & OnlinePDR detay linkleri
    const histStrip = document.getElementById("eligibleHistoricalStrip");
    if (histStrip) {
      const range = getHistYearRange();
      const rowsHtml = entry.nits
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

    box.classList.remove("hidden");
  }

  function updateScopeButtonsUI() {
    document.querySelectorAll("#selectedMezunSummary .scope-btn").forEach((btn) => {
      btn.classList.toggle("active", !state.selectedSingleNit && btn.dataset.scope === state.mezunScope);
    });
  }

  function resetAllRobotFilters() {
    state.selectedMezunId = null;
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
    state.page = 1;

    document.getElementById("robotMezunInput").value = "";
    document.getElementById("robotMezunInputClear").classList.add("hidden");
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

    applyRobotFilters();
  }

  // =========================================================================
  // Tab 2: Mezuniyet -> Nitelik Kodu Sorgulama
  // =========================================================================

  function renderMezuniyetLookup() {
    if (!state.levelData) return;
    const tokens = normSearch(state.lookupQuery).split(" ").filter(Boolean);
    const uni = state.levelData.genelKod;

    let list = state.mezunSearchIndex;
    if (state.lookupOnlyActive) {
      list = list.filter((x) => x.specKadroCount > 0);
    }
    if (tokens.length > 0) {
      list = list.filter((x) => tokens.every((t) => x.searchBlob.includes(t)));
    }

    const rawTrim = state.lookupQuery.trim();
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

    grid.innerHTML = shown
      .map((m) => {
        const isSel = state.lookupSelectedId === m.id;
        const pills = m.nits
          .map((c) => {
            const nit = state.levelData.nitelikler[c];
            const isUni = c === uni;
            const hasKadro = nit && nit.kadroSayisi > 0;
            return `<span class="nit-badge ${!isUni && hasKadro ? "matched" : ""}" style="padding:2px 7px;cursor:default">
              <code>${escapeHtml(c)}</code>
              ${isUni ? "<span>Genel</span>" : `<span>${fmtNum(nit ? nit.kadroSayisi : 0)} kadro</span>`}
            </span>`;
          })
          .join("");

        return `
          <div class="mezun-item-card ${isSel ? "selected" : ""}" data-lookup-mezun="${escapeHtml(m.id)}">
            <div class="mezun-item-head">
              <div>
                <div class="mezun-item-title">${escapeHtml(m.label)}</div>
                <div class="mezun-item-sub">
                  ${
                    m.specKadroCount > 0
                      ? `Bölüme özel <strong>${fmtNum(m.specKadroCount)} kadro</strong> (${fmtNum(m.specKontenjan)} kontenjan) + ${escapeHtml(uni)} genel kadroları`
                      : `Bu dönem bölüme özel kadro yok · Genel ${escapeHtml(uni)} kadrolarına başvurabilir`
                  }
                </div>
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

    panel.innerHTML = `
      <div class="lookup-detail-top">
        <div>
          <div class="selected-mezun-title" style="margin-bottom:4px">
            <span class="badge-mezun-code">${escapeHtml(entry.codeLabel)}</span>
            <strong style="font-size:17px">${escapeHtml(entry.label)}</strong>
          </div>
          <p class="section-desc">
            Bu mezuniyetle toplam <strong>${entry.nits.length} nitelik kodunda</strong> (${entry.specNits.length} bölüme özel + ${escapeHtml(uni)} genel) tercih hakkınız bulunuyor.
            Bu dönem toplam <strong>${fmtNum(totalKadro)} kadro (${fmtNum(totalKont)} kontenjan)</strong> açılmıştır.
          </p>
        </div>
        <button type="button" class="btn-primary" data-jump-mezun="${escapeHtml(entry.id)}">
          Uygun ${fmtNum(totalKadro)} Kadroyu Robot'ta Listele &rarr;
        </button>
      </div>
      <div class="lookup-detail-nits">${nitCards}</div>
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
                  ? `<button type="button" class="link-btn" data-jump-ozel="${escapeHtml(o.kod)}">Kadroları Gör &rarr;</button>`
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
    document.getElementById("detailSbbNo").textContent = k.sbb ? `SBB Kayıt: ${k.sbb}` : "";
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
            return `
              <div class="detail-cond-card ${cat === "cinsiyet" ? "cinsiyet" : "ozel"}">
                <div class="detail-cond-head">
                  <span class="ozel-code-pill ozel-cat-${escapeHtml(cat)}">${escapeHtml(code)}</span>
                  <span class="meta-tag">${escapeHtml(catLabel)}</span>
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
    if (document.getElementById("shortlistDrawer").classList.contains("hidden")) {
      document.body.classList.remove("modal-open");
    }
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
    }
    renderRobotResults(state.lastFiltered);
    if (state.activeDetailKod === kod) updateDetailModalShortlistBtn();
    if (!document.getElementById("shortlistDrawer").classList.contains("hidden")) {
      renderShortlistDrawer();
    }
  }

  function moveShortlistItem(idx, delta) {
    const target = idx + delta;
    if (target < 0 || target >= state.shortlist.length) return;
    const tmp = state.shortlist[idx];
    state.shortlist[idx] = state.shortlist[target];
    state.shortlist[target] = tmp;
    saveShortlist();
    renderShortlistDrawer();
    renderRobotResults(state.lastFiltered);
  }

  function openShortlistDrawer() {
    renderShortlistDrawer();
    document.getElementById("shortlistDrawer").classList.remove("hidden");
    document.body.classList.add("modal-open");
  }

  function closeShortlistDrawer() {
    document.getElementById("shortlistDrawer").classList.add("hidden");
    if (document.getElementById("detailModal").classList.contains("hidden")) {
      document.body.classList.remove("modal-open");
    }
  }

  function renderShortlistDrawer() {
    const box = document.getElementById("shortlistItemsContainer");
    if (!state.shortlist.length) {
      box.innerHTML = `
        <div class="empty-state" style="margin-top:16px">
          <h3>Tercih listeniz henüz boş</h3>
          <p>Beğendiğiniz kadrolardaki <strong>"+ Tercih Listeme Ekle"</strong> butonuna tıklayarak 30'a kadar kişisel tercih taslağı oluşturabilir, sıralayabilir ve Excel/PDF çıktısı alabilirsiniz.</p>
        </div>
      `;
      return;
    }

    box.innerHTML = state.shortlist
      .map((item, idx) => {
        const k = state.kadroMap.get(item.kod);
        if (!k) return "";
        const ozelWarn = k.ozel.length
          ? `<div style="margin-top:5px;display:flex;flex-wrap:wrap;gap:4px">${k.ozel
              .map((c) => {
                const o = state.ozelData[c];
                return `<span class="ozel-code-pill ozel-cat-${escapeHtml(o ? o.kategori : "diger")}" title="${escapeHtml(o ? o.aciklama : "")}">${escapeHtml(c)}</span>`;
              })
              .join("")}</div>`
          : "";
        return `
          <div class="shortlist-row">
            <div class="shortlist-rank">
              <span class="rank-num">${idx + 1}</span>
              <button type="button" class="rank-btn" data-move-up="${idx}" ${idx === 0 ? "disabled" : ""} title="Yukarı taşı">&uarr;</button>
              <button type="button" class="rank-btn" data-move-down="${idx}" ${idx === state.shortlist.length - 1 ? "disabled" : ""} title="Aşağı taşı">&darr;</button>
            </div>
            <div class="shortlist-content">
              <div class="shortlist-head">
                <button type="button" class="osym-code-chip" style="font-size:12.5px;padding:2px 7px" data-open-detail="${escapeHtml(k.kod)}">${escapeHtml(k.kod)}</button>
                <div style="display:flex;align-items:center;gap:6px">
                  <span class="meta-tag">${fmtNum(k.adet)} kont.</span>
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
  }

  function exportShortlistCsv() {
    if (!state.shortlist.length) {
      showToast("İndirilecek tercih bulunmuyor");
      return;
    }
    const headers = [
      "Sıra", "ÖSYM Kodu", "Kurum Adı", "Birim", "Kadro Unvanı", "İl", "İlçe",
      "İstihdam Şekli", "Kontenjan", "Öğrenim Nitelikleri", "Özel Koşullar", "Özel Koşul Açıklamaları", "Notum"
    ];
    const escCsv = (val) => `"${String(val || "").replace(/"/g, '""')}"`;

    const lines = [headers.map(escCsv).join(";")];
    state.shortlist.forEach((item, idx) => {
      const k = state.kadroMap.get(item.kod);
      if (!k) return;
      const ozelDescs = k.ozel
        .map((c) => `${c}: ${state.ozelData[c] ? state.ozelData[c].aciklama : ""}`)
        .join(" | ");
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
  }

  function printShortlist() {
    if (!state.shortlist.length) {
      showToast("Yazdırılacak tercih bulunmuyor");
      return;
    }
    const pMeta = state.periodsIndex.periods.find((p) => p.id === state.periodId);
    const title = `${pMeta ? pMeta.label : state.periodId} — ${LEVEL_CONFIG[state.level].name} Tercih Taslak Listesi`;
    const today = new Date().toLocaleDateString("tr-TR");

    const rowsHtml = state.shortlist
      .map((item, idx) => {
        const k = state.kadroMap.get(item.kod);
        if (!k) return "";
        const ozelTxt = k.ozel.length
          ? k.ozel
              .map((c) => `<div><strong>${escapeHtml(c)}:</strong> ${escapeHtml(state.ozelData[c] ? state.ozelData[c].aciklama : "")}</div>`)
              .join("")
          : "Yok";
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
      await loadActivePeriodAndLevel();
    });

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
      mezunClear.classList.toggle("hidden", !mezunInput.value);
      renderMezunDropdown(mezunInput.value);
    });
    mezunClear.addEventListener("click", () => {
      if (state.selectedMezunId) {
        clearMezuniyetInRobot();
      } else {
        mezunInput.value = "";
        mezunClear.classList.add("hidden");
        renderMezunDropdown("");
      }
      mezunInput.focus();
    });
    document.getElementById("clearMezuniyetBtn").addEventListener("click", clearMezuniyetInRobot);

    const mezunDd = document.getElementById("robotMezunDropdown");
    mezunDd.addEventListener("mousedown", (e) => {
      const btn = e.target.closest("[data-pick-mezun]");
      if (btn) {
        e.preventDefault();
        selectMezuniyetInRobot(btn.dataset.pickMezun);
      }
    });
    mezunDd.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-pick-mezun]");
      if (btn) selectMezuniyetInRobot(btn.dataset.pickMezun);
    });

    document.addEventListener("click", (e) => {
      if (!e.target.closest("#robotMezunCombobox")) closeMezunDropdown();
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
    bindSelect("filterOzelKod", "ozelKod");
    bindSelect("sortSelect", "sort");

    document.getElementById("resetAllFiltersBtn").addEventListener("click", resetAllRobotFilters);

    // Active filter chip removal
    document.getElementById("activeFilterChips").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-remove-chip]");
      if (!btn) return;
      const key = btn.dataset.removeChip;
      if (key === "mezun") {
        clearMezuniyetInRobot();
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
        state.selectedSingleNit = code;
        switchTab("robot");
        applyRobotFilters();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });

    // Detail Modal events
    document.getElementById("closeDetailModal").addEventListener("click", closeDetailModal);
    document.getElementById("detailCloseBtn").addEventListener("click", closeDetailModal);
    document.getElementById("detailModal").addEventListener("click", (e) => {
      if (e.target.id === "detailModal") closeDetailModal();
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
    document.getElementById("exportCsvBtn").addEventListener("click", exportShortlistCsv);
    document.getElementById("printListBtn").addEventListener("click", printShortlist);
    document.getElementById("copyCodesBtn").addEventListener("click", () => {
      if (!state.shortlist.length) {
        showToast("Kopyalanacak tercih bulunmuyor");
        return;
      }
      const text = state.shortlist.map((s, i) => `${i + 1}. ${s.kod}`).join("\n");
      copyText(text, `${state.shortlist.length} ÖSYM tercih kodu kopyalandı`);
    });
    document.getElementById("clearShortlistBtn").addEventListener("click", () => {
      if (!state.shortlist.length) return;
      if (window.confirm("Tercih listenizdeki tüm seçimleri temizlemek istediğinize emin misiniz?")) {
        state.shortlist = [];
        saveShortlist();
        renderShortlistDrawer();
        renderRobotResults(state.lastFiltered);
        showToast("Tercih listesi temizlendi");
      }
    });

    document.getElementById("shortlistItemsContainer").addEventListener("click", (e) => {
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

    // Escape key closes modal/drawer
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (!document.getElementById("detailModal").classList.contains("hidden")) {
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
