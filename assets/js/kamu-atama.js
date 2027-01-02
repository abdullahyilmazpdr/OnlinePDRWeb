/**
 * OnlinePDR Kamu Atama & İŞKUR Günlük Raporu — Hikaye, Reels ve İlan İstemcisi
 * Motto: "Bütün Kamu Personel Atamalarını Takip Edebilirsiniz"
 * (Önem puanı yalnızca arka planda yayın sıralaması için kullanılır, arayüzde gösterilmez.)
 */
(function (global) {
  'use strict';

  var KAMU_ATAMA_API_URL = 'https://script.google.com/macros/s/AKfycbw6sNQacG-Pp-mc6k82mx1NRv78opOhkfkTO4pCSmDNTkpjCPvtlCCO3HLhN5tEfkWe/exec';
  var FALLBACK_JSON_URL = '../data/kamu-atama.json';
  var KAMU_ATAMA_FB_URL = 'https://www.facebook.com/kamuatama';
  var KAMU_ATAMA_IG_URL = 'https://www.instagram.com/kamu_atama/';
  var CACHE_KEY = 'onlinepdr_kamu_atama_cache_v2';
  var SEEN_KEY = 'onlinepdr_kamu_atama_seen_v1';
  var STORY_DURATION_MS = 9500;
  var VISIBLE_RECENT_DAYS = 5;
  var PAGE_STEP = 25;

  var TR_MONTHS = [
    'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
    'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
  ];

  var state = {
    feed: null,
    activeEdition: null,
    loadedDays: {},
    storyIndex: 0,
    isOpen: false,
    isPaused: false,
    elapsedMs: 0,
    rafId: null,
    lastTick: 0,
    portalFilter: 'ALL',
    provinceFilter: 'ALL',
    quickTag: 'ALL',
    searchQuery: '',
    sortBy: 'editorial',
    visibleLimit: PAGE_STEP
  };

  function normalizeTr(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/ş/g, 's')
      .replace(/ı/g, 'i')
      .replace(/İ/g, 'i')
      .replace(/ö/g, 'o')
      .replace(/ç/g, 'c')
      .replace(/â/g, 'a')
      .replace(/î/g, 'i')
      .trim();
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * Google Sheets Date nesnesi dizgelerini ("Wed Dec 23 2026 00:00:00 GMT+0300...")
   * veya ISO tarihleri ("2026-12-23") temiz Türkçe tarihe ("23 Aralık 2026") dönüştürür.
   */
  function formatCleanTurkishDate(rawVal, fallbackIso) {
    var s = String(rawVal || '').trim();
    if (s && !/GMT|UTC|^\w{3}\s+\w{3}\s+\d{1,2}\s+\d{4}/i.test(s) && !/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(s)) {
      return s;
    }
    var isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})/) || String(fallbackIso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      var yr = isoMatch[1];
      var mo = parseInt(isoMatch[2], 10) - 1;
      var dy = parseInt(isoMatch[3], 10);
      if (TR_MONTHS[mo]) return dy + ' ' + TR_MONTHS[mo] + ' ' + yr;
    }
    if (s) {
      var parsed = new Date(s);
      if (!isNaN(parsed.getTime())) {
        return parsed.getDate() + ' ' + TR_MONTHS[parsed.getMonth()] + ' ' + parsed.getFullYear();
      }
    }
    return s || String(fallbackIso || '');
  }

  function enforceClientOfficialSource(it) {
    if (!it) return;
    var u = String(it.sourceUrl || '').trim();
    var isOff = /^https?:\/\/[^\/?#]+\.(gov\.tr|edu\.tr|bel\.tr|tsk\.tr|pol\.tr|k12\.tr|org\.tr)(?:[\/?#]|$)/i.test(u);
    if (isOff) {
      if (/memurlar|isinolsa|kamuajans|kamubulteni/i.test(String(it.sourceName || ''))) {
        it.sourceName = 'Resmî Kurum Duyurusu';
      }
      return;
    }
    if (it.officialPdfUrl && /^https?:\/\/[^\/?#]+\.gov\.tr/i.test(it.officialPdfUrl)) {
      it.sourceUrl = it.officialPdfUrl;
      it.sourceName = 'İŞKUR Resmî İlan (PDF)';
      return;
    }
    var hay = normalizeTr((it.title || '') + ' ' + (it.summary || '') + ' ' + (it.category || ''));
    if (hay.indexOf('osym') !== -1 || hay.indexOf('merkezi yerlestirme') !== -1) {
      it.sourceUrl = 'https://www.osym.gov.tr/';
      it.sourceName = 'ÖSYM Resmî Duyuruları';
    } else if (hay.indexOf('kariyer kapisi') !== -1 || hay.indexOf('4/b') !== -1) {
      it.sourceUrl = 'https://kariyerkapisi.gov.tr/isealim';
      it.sourceName = 'Kariyer Kapısı İşe Alım';
    } else if (hay.indexOf('sydv') !== -1 || hay.indexOf('kurum disi') !== -1 || hay.indexOf('kurumdisi') !== -1) {
      it.sourceUrl = 'https://www.iskur.gov.tr/ilanlar/kurumdisi-kamu-isci-alim-ilanlari/';
      it.sourceName = 'İŞKUR Kurum Dışı Kamu İşçi';
    } else if (hay.indexOf('iskur') !== -1 || hay.indexOf('isci') !== -1) {
      it.sourceUrl = 'https://esube.iskur.gov.tr/Istihdam/AcikIsIlanAra.aspx';
      it.sourceName = 'İŞKUR Açık İş İlanları';
    } else {
      it.sourceUrl = 'https://kamuilan.sbb.gov.tr/';
      it.sourceName = 'SBB Kamu İlan Platformu';
    }
  }

  function sanitizeEditionDates(ed) {
    if (!ed) return ed;
    ed.dateLabel = formatCleanTurkishDate(ed.dateLabel, ed.dateIso);
    if (Array.isArray(ed.items)) {
      ed.items.forEach(function (it) {
        if (it && it.deadline) {
          it.deadline = formatCleanTurkishDate(it.deadline, '');
        }
        enforceClientOfficialSource(it);
      });
    }
    return ed;
  }

  function resolveVideoUrl(rawUrl) {
    var u = String(rawUrl || '').trim();
    if (!u) return '';
    if (/^https?:\/\//i.test(u)) return u;
    if (u.indexOf('kamu-atama/') === 0) {
      return '../' + u;
    }
    return u;
  }

  /**
   * Kurum ve kadro türüne göre modern Bootstrap ikonu ve renk teması döndürür.
   */
  function getCategoryTheme(item) {
    var hay = normalizeTr((item.category || '') + ' ' + (item.title || '') + ' ' + (item.sourceName || ''));

    if (hay.indexOf('saglik') !== -1 || hay.indexOf('hastane') !== -1 || hay.indexOf('hemsire') !== -1) {
      return {
        icon: 'bi-hospital-fill',
        accent: '#059669',
        badgeBg: '#ecfdf5',
        badgeColor: '#065f46',
        badgeBorder: '#a7f3d0',
        avatarBg: 'linear-gradient(145deg, #065f46 0%, #10b981 100%)',
        storyBg: 'linear-gradient(155deg, #064e3b 0%, #047857 55%, #0d9488 100%)'
      };
    }
    if (hay.indexOf('osym') !== -1 || hay.indexOf('merkezi') !== -1) {
      return {
        icon: 'bi-patch-check-fill',
        accent: '#2563eb',
        badgeBg: '#eff6ff',
        badgeColor: '#1e40af',
        badgeBorder: '#bfdbfe',
        avatarBg: 'linear-gradient(145deg, #1e3a8a 0%, #2563eb 100%)',
        storyBg: 'linear-gradient(155deg, #0f172a 0%, #1e3a8a 55%, #2563eb 100%)'
      };
    }
    if (hay.indexOf('siber') !== -1 || hay.indexOf('polis') !== -1 || hay.indexOf('paem') !== -1 || hay.indexOf('jandarma') !== -1 || hay.indexOf('icisleri') !== -1 || hay.indexOf('msb') !== -1) {
      return {
        icon: 'bi-shield-lock-fill',
        accent: '#1d4ed8',
        badgeBg: '#eef2ff',
        badgeColor: '#3730a3',
        badgeBorder: '#c7d2fe',
        avatarBg: 'linear-gradient(145deg, #1e293b 0%, #3b82f6 100%)',
        storyBg: 'linear-gradient(155deg, #0f172a 0%, #1e3a5f 55%, #1d4ed8 100%)'
      };
    }
    if (hay.indexOf('tcdd') !== -1 || hay.indexOf('metro') !== -1 || hay.indexOf('ulastirma') !== -1 || hay.indexOf('kiyi emniyeti') !== -1) {
      return {
        icon: 'bi-train-front-fill',
        accent: '#0284c7',
        badgeBg: '#f0f9ff',
        badgeColor: '#075985',
        badgeBorder: '#bae6fd',
        avatarBg: 'linear-gradient(145deg, #0c4a6e 0%, #0284c7 100%)',
        storyBg: 'linear-gradient(155deg, #082f49 0%, #0369a1 55%, #0284c7 100%)'
      };
    }
    if (hay.indexOf('universite') !== -1 || hay.indexOf('akademik') !== -1 || hay.indexOf('ogretim uyesi') !== -1 || hay.indexOf('meb') !== -1 || hay.indexOf('ogretmen') !== -1) {
      return {
        icon: 'bi-mortarboard-fill',
        accent: '#6d28d9',
        badgeBg: '#f5f3ff',
        badgeColor: '#5b21b6',
        badgeBorder: '#ddd6fe',
        avatarBg: 'linear-gradient(145deg, #4c1d95 0%, #7c3aed 100%)',
        storyBg: 'linear-gradient(155deg, #1e1b4b 0%, #4c1d95 55%, #6d28d9 100%)'
      };
    }
    if (hay.indexOf('belediye') !== -1 || hay.indexOf('sydv') !== -1 || hay.indexOf('zabita') !== -1 || hay.indexOf('valilik') !== -1) {
      return {
        icon: 'bi-buildings-fill',
        accent: '#d97706',
        badgeBg: '#fffbeb',
        badgeColor: '#92400e',
        badgeBorder: '#fde68a',
        avatarBg: 'linear-gradient(145deg, #9a3412 0%, #ea580c 100%)',
        storyBg: 'linear-gradient(155deg, #431407 0%, #9a3412 55%, #d97706 100%)'
      };
    }
    if (hay.indexOf('iskur') !== -1 || hay.indexOf('isci') !== -1) {
      return {
        icon: 'bi-briefcase-fill',
        accent: '#0d9488',
        badgeBg: '#f0fdfa',
        badgeColor: '#115e59',
        badgeBorder: '#99f6e4',
        avatarBg: 'linear-gradient(145deg, #115e59 0%, #0d9488 100%)',
        storyBg: 'linear-gradient(155deg, #134e4a 0%, #0f766e 55%, #0284c7 100%)'
      };
    }
    return {
      icon: 'bi-bank2',
      accent: '#1b2f45',
      badgeBg: '#f1f5f9',
      badgeColor: '#1e293b',
      badgeBorder: '#cbd5e1',
      avatarBg: 'linear-gradient(145deg, #1b2f45 0%, #2980b9 100%)',
      storyBg: 'linear-gradient(155deg, #0f172a 0%, #1b2f45 55%, #2980b9 100%)'
    };
  }

  function parseQuotaNumber(quotaStr, explicitCount) {
    if (typeof explicitCount === 'number' && explicitCount > 0) return explicitCount;
    var clean = String(quotaStr || '').replace(/\./g, '').replace(/,/g, '');
    var m = clean.match(/(\d+)/);
    return m ? parseInt(m[1], 10) : 0;
  }

  function isKpssFree(item) {
    var k = normalizeTr((item.kpss || '') + ' ' + (item.title || '') + ' ' + (item.summary || ''));
    return k.indexOf('kpss sartsiz') !== -1 || k.indexOf('kpss yok') !== -1 || k.indexOf('kura') !== -1;
  }

  function getSeenMap() {
    try {
      return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') || {};
    } catch (e) {
      return {};
    }
  }

  function markSeen(dateIso, order) {
    try {
      var map = getSeenMap();
      map[dateIso + ':' + order] = 1;
      localStorage.setItem(SEEN_KEY, JSON.stringify(map));
    } catch (e) {}
  }

  function isSeen(dateIso, order) {
    return Boolean(getSeenMap()[dateIso + ':' + order]);
  }

  // --------------------------------------------------------------------------
  // VERİ ÇEKME (Statik GitHub JSON + Canlı Apps Script Birleşik Besleme)
  // --------------------------------------------------------------------------
  function mergeVideoUrlsFromStatic(targetFeed, staticFeed) {
    if (!targetFeed || !staticFeed) return targetFeed;
    var vMap = {};
    var collect = function (ed) {
      if (!ed || !Array.isArray(ed.items)) return;
      ed.items.forEach(function (it) {
        if (it.videoUrl) {
          vMap[ed.dateIso + '|ord:' + it.order] = it.videoUrl;
          vMap[ed.dateIso + '|ttl:' + it.title] = it.videoUrl;
        }
      });
    };
    collect(staticFeed.latest);
    (staticFeed.archive || []).forEach(collect);

    var apply = function (ed) {
      if (!ed || !Array.isArray(ed.items)) return;
      ed.items.forEach(function (it) {
        if (!it.videoUrl) {
          it.videoUrl = vMap[ed.dateIso + '|ttl:' + it.title] || vMap[ed.dateIso + '|ord:' + it.order] || '';
        }
      });
    };
    apply(targetFeed.latest);
    (targetFeed.archive || []).forEach(apply);
    return targetFeed;
  }

  function hasValidItems(feed) {
    return Boolean(feed && feed.latest && Array.isArray(feed.latest.items) && feed.latest.items.length > 0);
  }

  function fetchFeed() {
    var bust = 't=' + Date.now();
    var staticPromise = fetch(FALLBACK_JSON_URL + '?' + bust, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });

    var apiPromise = KAMU_ATAMA_API_URL
      ? fetch(KAMU_ATAMA_API_URL + (KAMU_ATAMA_API_URL.indexOf('?') === -1 ? '?' : '&') + 'action=feed&' + bust, { cache: 'no-store' })
          .then(function (r) { return r.ok ? r.json() : null; })
          .catch(function () { return null; })
      : Promise.resolve(null);

    return Promise.all([apiPromise, staticPromise]).then(function (results) {
      var apiData = results[0];
      var staticData = results[1];
      var chosen = null;

      if (hasValidItems(apiData) && hasValidItems(staticData)) {
        var staticIso = String(staticData.latest.dateIso);
        var apiIso = String(apiData.latest.dateIso);
        var staticLen = (staticData.latest.items || []).length;
        var apiLen = (apiData.latest.items || []).length;
        if (staticIso > apiIso || (staticIso === apiIso && staticLen >= apiLen)) {
          chosen = mergeVideoUrlsFromStatic(staticData, apiData);
        } else {
          chosen = mergeVideoUrlsFromStatic(apiData, staticData);
        }
      } else if (hasValidItems(staticData)) {
        chosen = staticData;
      } else if (hasValidItems(apiData)) {
        chosen = apiData;
      }

      if (!chosen) {
        throw new Error('Veri yüklenemedi');
      }
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(chosen));
      } catch (e) {}
      return chosen;
    });
  }

  function applyFeed(data) {
    if (!data || !data.latest) return;
    sanitizeEditionDates(data.latest);
    var archive = Array.isArray(data.archive) && data.archive.length ? data.archive : [data.latest];
    archive.forEach(function (ed) {
      sanitizeEditionDates(ed);
      if (ed && ed.dateIso) state.loadedDays[ed.dateIso] = ed;
    });
    if (Array.isArray(data.availableDates)) {
      data.availableDates.forEach(function (d) {
        if (d) d.dateLabel = formatCleanTurkishDate(d.dateLabel, d.dateIso);
      });
    }
    if (data.latest.dateIso) {
      state.loadedDays[data.latest.dateIso] = data.latest;
    }
    state.feed = data;
    state.activeEdition = data.latest;
    renderAll();
  }

  // --------------------------------------------------------------------------
  // EKRAN ÇİZİMİ
  // --------------------------------------------------------------------------
  function renderAll() {
    renderSocialLinks();
    populateProvinceOptions();
    updatePortalPillCounts();
    renderStatusStrip();
    renderKpiStrip();
    renderVideoShowcase();
    renderArchiveTabs();
    renderJobCards();
  }

  function getItemPortalGroups(it) {
    var groups = [];
    var addGrp = function (g) {
      if (g && groups.indexOf(g) === -1) groups.push(g);
    };
    if (Array.isArray(it.matchedPortals)) {
      it.matchedPortals.forEach(function (mp) {
        if (mp && mp !== 'GENEL_KAMU') addGrp(mp);
      });
    }
    var p = String(it.portalSource || '');
    var tag = String(it.iskurPortalTag || '');
    var sUrl = String(it.sourceUrl || '').toLowerCase();
    if (p === 'SBB_KAMUILAN' || tag === 'SBB_KAMUILAN' || sUrl.indexOf('kamuilan.sbb.gov.tr') !== -1) addGrp('SBB_KAMUILAN');
    if (p === 'KARIYER_KAPISI' || tag === 'KARIYER_KAPISI' || sUrl.indexOf('kariyerkapisi') !== -1 || sUrl.indexOf('osym.gov.tr') !== -1) addGrp('KARIYER_KAPISI');
    if (p === 'ESUBE_KAMU' || tag === 'ESUBE_KAMU' || sUrl.indexOf('esube.iskur.gov.tr') !== -1) addGrp('ESUBE_KAMU');
    if (p === 'KURUMDISI_ISCI' || tag === 'KURUMDISI_ISCI' || sUrl.indexOf('kurumdisi') !== -1) addGrp('KURUMDISI_ISCI');
    if (p === 'KAMU_MEMUR' || tag === 'KAMU_MEMUR') addGrp('KAMU_MEMUR');
    if (!groups.length) addGrp('SBB_KAMUILAN');
    return groups;
  }

  function updatePortalPillCounts() {
    if (!state.activeEdition || !Array.isArray(state.activeEdition.items)) return;
    var items = state.activeEdition.items;
    var counts = { ALL: items.length, SBB_KAMUILAN: 0, KARIYER_KAPISI: 0, ESUBE_KAMU: 0, KURUMDISI_ISCI: 0, KAMU_MEMUR: 0 };
    items.forEach(function (it) {
      getItemPortalGroups(it).forEach(function (g) {
        counts[g] = (counts[g] || 0) + 1;
      });
    });
    var labels = {
      ALL: 'Tüm Kaynaklar (' + counts.ALL + ')',
      SBB_KAMUILAN: 'Kamu İlan Platformu (' + counts.SBB_KAMUILAN + ')',
      KARIYER_KAPISI: 'Kariyer Kapısı & ÖSYM (' + counts.KARIYER_KAPISI + ')',
      ESUBE_KAMU: 'İŞKUR Açık İş / e-Şube (' + counts.ESUBE_KAMU + ')',
      KURUMDISI_ISCI: 'İŞKUR Kurum Dışı İşçi (' + counts.KURUMDISI_ISCI + ')',
      KAMU_MEMUR: 'İŞKUR Kamu Memur (' + counts.KAMU_MEMUR + ')'
    };
    var btns = document.querySelectorAll('[data-portal-filter]');
    for (var i = 0; i < btns.length; i++) {
      var key = btns[i].getAttribute('data-portal-filter');
      if (labels[key]) btns[i].textContent = labels[key];
    }
  }

  function populateProvinceOptions() {
    var sel = document.getElementById('ka-province-select');
    if (!sel || !state.activeEdition || !Array.isArray(state.activeEdition.items)) return;
    var provCounts = {};
    state.activeEdition.items.forEach(function (it) {
      var ps = Array.isArray(it.provinces) ? it.provinces : [];
      ps.forEach(function (pv) {
        if (pv) provCounts[pv] = (provCounts[pv] || 0) + 1;
      });
    });
    var sortedProvs = Object.keys(provCounts).sort(function (a, b) {
      return a.localeCompare(b, 'tr');
    });
    var prevVal = state.provinceFilter || 'ALL';
    var htmlOpts = '<option value="ALL">📍 Tüm İller (81 İl)</option>';
    sortedProvs.forEach(function (pv) {
      var selAttr = pv === prevVal ? ' selected' : '';
      htmlOpts += '<option value="' + escapeHtml(pv) + '"' + selAttr + '>' + escapeHtml(pv) + ' (' + provCounts[pv] + ')</option>';
    });
    sel.innerHTML = htmlOpts;
  }

  function renderSocialLinks() {
    var fbLinks = document.querySelectorAll('.js-kamu-fb-page-link');
    for (var i = 0; i < fbLinks.length; i++) {
      fbLinks[i].setAttribute('href', KAMU_ATAMA_FB_URL);
    }
    var igLinks = document.querySelectorAll('.js-kamu-ig-page-link');
    for (var j = 0; j < igLinks.length; j++) {
      igLinks[j].setAttribute('href', KAMU_ATAMA_IG_URL);
    }
  }

  function renderKpiStrip() {
    var el = document.getElementById('ka-kpi-strip');
    if (!el || !state.activeEdition) return;
    var items = state.activeEdition.items || [];
    var totalQuota = 0;
    var kpssFreeCount = 0;

    items.forEach(function (it) {
      totalQuota += parseQuotaNumber(it.quota, it.quotaCount);
      if (isKpssFree(it)) kpssFreeCount++;
    });

    var kpssReqCount = Math.max(0, items.length - kpssFreeCount);
    var quotaLabel = totalQuota > 0 ? totalQuota.toLocaleString('tr-TR') + '+' : (items.length + ' Kurum');

    el.innerHTML =
      '<div class="ka-kpi-card">' +
        '<div class="ka-kpi-icon" style="background:#eff6ff;color:#2563eb;"><i class="bi bi-megaphone-fill"></i></div>' +
        '<div><div class="ka-kpi-val">' + items.length + ' Aktif İlan</div><div class="ka-kpi-lbl">' + escapeHtml(state.activeEdition.dateLabel || '') + ' Raporu</div></div>' +
      '</div>' +
      '<div class="ka-kpi-card">' +
        '<div class="ka-kpi-icon" style="background:#ecfdf5;color:#059669;"><i class="bi bi-people-fill"></i></div>' +
        '<div><div class="ka-kpi-val">' + escapeHtml(quotaLabel) + '</div><div class="ka-kpi-lbl">Toplam Kadro / Kontenjan</div></div>' +
      '</div>' +
      '<div class="ka-kpi-card">' +
        '<div class="ka-kpi-icon" style="background:#fefce8;color:#ca8a04;"><i class="bi bi-check2-all"></i></div>' +
        '<div><div class="ka-kpi-val">' + kpssFreeCount + ' Duyuru</div><div class="ka-kpi-lbl">KPSS Şartsız / İŞKUR Kura</div></div>' +
      '</div>' +
      '<div class="ka-kpi-card">' +
        '<div class="ka-kpi-icon" style="background:#f5f3ff;color:#6d28d9;"><i class="bi bi-award-fill"></i></div>' +
        '<div><div class="ka-kpi-val">' + kpssReqCount + ' Duyuru</div><div class="ka-kpi-lbl">Memur, Sözleşmeli &amp; Akademik</div></div>' +
      '</div>';
  }

  function renderStatusStrip() {
    var container = document.getElementById('ka-status-strip');
    if (!container || !state.activeEdition) return;
    var ed = state.activeEdition;
    var items = getStoryItems();

    var tilesHtml = items.map(function (it, idx) {
      var theme = getCategoryTheme(it);
      var seenCls = isSeen(ed.dateIso, it.order) ? ' is-seen' : '';
      var shortChip = it.quota && it.quota !== 'Çoklu Kadro' ? it.quota : (it.category || 'Kamu İlanı');

      return (
        '<button type="button" class="ka-story-tile' + seenCls + '" data-story-idx="' + idx + '" title="' + escapeHtml(it.title) + '">' +
          '<span class="ka-story-avatar-ring">' +
            '<span class="ka-story-avatar-core" style="background:' + theme.avatarBg + ';">' +
              '<i class="bi ' + theme.icon + '"></i>' +
            '</span>' +
            '<span class="ka-story-order-dot">' + (idx + 1) + '</span>' +
          '</span>' +
          '<span class="ka-story-quota-pill">' + escapeHtml(shortChip) + '</span>' +
          '<span class="ka-story-title">' + escapeHtml(it.category || it.title) + '</span>' +
        '</button>'
      );
    }).join('');

    container.innerHTML =
      '<div class="opdr-status-shell">' +
        '<div class="opdr-status-head">' +
          '<div class="opdr-status-title-group">' +
            '<span class="opdr-live-pill"><span class="opdr-live-dot"></span> GÜNLÜK CANLI AKIŞ</span>' +
            '<h2 class="opdr-status-heading">Bütün Kamu Personel Atamalarını Takip Edebilirsiniz</h2>' +
            '<span class="opdr-status-date">' + escapeHtml(ed.dateLabel || '') + '</span>' +
          '</div>' +
          '<div class="opdr-status-actions">' +
            '<button type="button" class="opdr-btn-play" id="ka-play-all-stories"><i class="bi bi-play-fill"></i> Hikaye Modunda Oynat</button>' +
            '<a href="' + escapeHtml(KAMU_ATAMA_FB_URL) + '" target="_blank" rel="noopener noreferrer" class="opdr-btn-sub" style="background:#eff6ff;color:#1d4ed8;border-color:#bfdbfe;"><i class="bi bi-facebook"></i> Facebook</a>' +
            '<a href="' + escapeHtml(KAMU_ATAMA_IG_URL) + '" target="_blank" rel="noopener noreferrer" class="opdr-btn-sub" style="background:#fdf2f8;color:#be185d;border-color:#fbcfe8;"><i class="bi bi-instagram"></i> Instagram</a>' +
          '</div>' +
        '</div>' +
        '<div class="ka-stories-track">' + tilesHtml + '</div>' +
      '</div>';

    var btns = container.querySelectorAll('[data-story-idx]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function () {
        openStoryModal(parseInt(this.getAttribute('data-story-idx'), 10) || 0);
      });
    }
    var playAll = document.getElementById('ka-play-all-stories');
    if (playAll) {
      playAll.addEventListener('click', function () {
        openStoryModal(0);
      });
    }
  }

  function renderVideoShowcase() {
    var wrap = document.getElementById('ka-video-showcase-wrap');
    if (!wrap || !state.activeEdition) return;
    var ed = state.activeEdition;
    var items = ed.items || [];
    var pkgs = Array.isArray(ed.videoPackages) ? ed.videoPackages : [];

    var videoItems = [];
    items.forEach(function (it) {
      if (it.videoUrl) {
        var matchingPkg = null;
        for (var p = 0; p < pkgs.length; p++) {
          if (Number(pkgs[p].itemOrder) === Number(it.order)) matchingPkg = pkgs[p];
        }
        videoItems.push({ item: it, pkg: matchingPkg, videoUrl: resolveVideoUrl(it.videoUrl) });
      }
    });

    if (!videoItems.length && pkgs.length) {
      pkgs.forEach(function (pkg) {
        var matched = null;
        for (var i = 0; i < items.length; i++) {
          if (Number(items[i].order) === Number(pkg.itemOrder)) matched = items[i];
        }
        if (matched) {
          videoItems.push({ item: matched, pkg: pkg, videoUrl: resolveVideoUrl(matched.videoUrl || '') });
        }
      });
    }

    if (!videoItems.length) {
      wrap.innerHTML = '';
      return;
    }

    var cardsHtml = videoItems.map(function (entry) {
      var it = entry.item;
      var pkg = entry.pkg || {};
      var shareUrl = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent('https://onlinepdr.com/kamu-atama/');

      var mediaHtml = '';
      if (entry.videoUrl) {
        mediaHtml =
          '<div class="ka-video-frame-wrap">' +
            '<video controls playsinline preload="metadata" src="' + escapeHtml(entry.videoUrl) + '"></video>' +
          '</div>';
      } else {
        mediaHtml =
          '<div class="ka-video-frame-wrap">' +
            '<div class="ka-video-preview-poster">' +
              '<div>' +
                '<span class="ka-video-badge">' + escapeHtml(it.category || 'Kamu İlanı') + '</span>' +
                '<div style="font-size:1.02rem;font-weight:900;line-height:1.25;margin-top:10px;">' +
                  escapeHtml(pkg.shortTitle || it.title) +
                '</div>' +
                '<div style="font-size:11.5px;opacity:0.85;margin-top:5px;">' +
                  escapeHtml(pkg.subtitle || (it.quota + ' • ' + it.kpss)) +
                '</div>' +
              '</div>' +
              '<div style="font-size:12px;line-height:1.45;background:rgba(0,0,0,0.35);padding:10px;border-radius:10px;">' +
                '<div class="mb-1">✅ ' + escapeHtml(pkg.card1 || it.quota) + '</div>' +
                '<div class="mb-1">🎓 ' + escapeHtml(pkg.card2 || it.education) + '</div>' +
                '<div>⏰ ' + escapeHtml(pkg.card3 || ('Son: ' + it.deadline)) + '</div>' +
              '</div>' +
              '<div style="font-size:11px;font-weight:700;opacity:0.85;text-align:center;">🎬 Sesli Özet Hazırlanıyor</div>' +
            '</div>' +
          '</div>';
      }

      var dlBtn = entry.videoUrl
        ? '<a href="' + escapeHtml(entry.videoUrl) + '" download class="ka-vbtn ka-vbtn-dl"><i class="bi bi-download"></i> MP4 İndir</a>'
        : '';

      return (
        '<div class="ka-video-card">' +
          mediaHtml +
          '<div style="font-size:13.5px;font-weight:800;text-align:center;line-height:1.35;">' +
            escapeHtml(pkg.shortTitle || it.title) +
          '</div>' +
          '<div class="ka-video-actions">' +
            dlBtn +
            '<a href="' + shareUrl + '" target="_blank" rel="noopener noreferrer" class="ka-vbtn ka-vbtn-fb"><i class="bi bi-facebook"></i> Facebook\'ta Paylaş</a>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    wrap.innerHTML =
      '<div class="ka-video-showcase">' +
        '<div class="ka-video-showcase-head">' +
          '<h2><i class="bi bi-camera-reels-fill text-warning"></i> Günün Öne Çıkan Kamu Alım Videoları</h2>' +
          '<span class="ka-video-badge"><i class="bi bi-volume-up-fill me-1"></i> TÜRKÇE SESLİ ÖZET</span>' +
        '</div>' +
        '<div class="ka-video-grid">' + cardsHtml + '</div>' +
      '</div>';
  }

  function renderArchiveTabs() {
    var bar = document.getElementById('ka-archive-tabs');
    if (!bar || !state.feed) return;
    var dates = Array.isArray(state.feed.availableDates) && state.feed.availableDates.length
      ? state.feed.availableDates
      : [{ dateIso: state.activeEdition.dateIso, dateLabel: state.activeEdition.dateLabel }];

    var recent = dates.slice(0, VISIBLE_RECENT_DAYS);
    bar.innerHTML = recent.map(function (d) {
      var activeCls = state.activeEdition && state.activeEdition.dateIso === d.dateIso ? ' active' : '';
      var cleanLbl = formatCleanTurkishDate(d.dateLabel, d.dateIso);
      return (
        '<button type="button" class="gundem-date-pill' + activeCls + '" data-date-iso="' + escapeHtml(d.dateIso) + '">' +
          '<i class="bi bi-calendar3 me-1"></i>' + escapeHtml(cleanLbl) +
        '</button>'
      );
    }).join('');

    var pills = bar.querySelectorAll('[data-date-iso]');
    for (var i = 0; i < pills.length; i++) {
      pills[i].addEventListener('click', function () {
        selectDate(this.getAttribute('data-date-iso'));
      });
    }
  }

  function selectDate(dateIso) {
    if (!dateIso) return;
    if (state.loadedDays[dateIso]) {
      state.activeEdition = state.loadedDays[dateIso];
      renderAll();
      return;
    }
    if (!KAMU_ATAMA_API_URL) return;
    fetch(KAMU_ATAMA_API_URL + (KAMU_ATAMA_API_URL.indexOf('?') === -1 ? '?' : '&') + 'action=day&date=' + encodeURIComponent(dateIso))
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (res && res.ok && res.edition) {
          sanitizeEditionDates(res.edition);
          state.loadedDays[dateIso] = res.edition;
          state.activeEdition = res.edition;
          renderAll();
        }
      })
      .catch(function () {});
  }

  function getFilteredAndSortedItems() {
    if (!state.activeEdition || !Array.isArray(state.activeEdition.items)) return [];
    var q = normalizeTr(state.searchQuery);
    var provTarget = state.provinceFilter !== 'ALL' ? normalizeTr(state.provinceFilter) : '';

    var filtered = state.activeEdition.items.filter(function (it) {
      if (state.portalFilter !== 'ALL') {
        var grps = getItemPortalGroups(it);
        if (grps.indexOf(state.portalFilter) === -1) {
          return false;
        }
      }

      if (provTarget) {
        var itemProvs = Array.isArray(it.provinces) ? it.provinces.map(normalizeTr) : [];
        var inProvs = itemProvs.indexOf(provTarget) !== -1;
        var inText = normalizeTr((it.title || '') + ' ' + (it.summary || '')).indexOf(provTarget) !== -1;
        var isNationwide = normalizeTr((it.title || '') + ' ' + (it.summary || '')).indexOf('81 il') !== -1;
        if (!inProvs && !inText && !isNationwide) return false;
      }

      var subText = '';
      if (Array.isArray(it.subItems) && it.subItems.length) {
        subText = it.subItems.map(function (s) { return (s.jobNo || '') + ' ' + (s.province || '') + ' ' + (s.profession || ''); }).join(' ');
      }
      var hay = normalizeTr(
        [it.title, it.summary, it.category, it.quota, it.education, it.kpss, it.sourceName, (it.provinces || []).join(' '), subText].join(' ')
      );
      if (state.quickTag === 'ISKUR' && hay.indexOf('iskur') === -1 && hay.indexOf('isci') === -1) return false;
      if (state.quickTag === 'KPSS_FREE' && !isKpssFree(it)) return false;
      if (state.quickTag === 'MEMUR' && isKpssFree(it)) return false;
      if (state.quickTag === 'LISE' && hay.indexOf('lise') === -1 && hay.indexOf('ortaogretim') === -1 && hay.indexOf('ilkogretim') === -1 && hay.indexOf('ilkokul') === -1) return false;
      if (state.quickTag === 'ONLISANS' && hay.indexOf('onlisans') === -1 && hay.indexOf('on lisans') === -1) return false;
      if (state.quickTag === 'LISANS' && hay.indexOf('lisans') === -1) return false;

      if (q && hay.indexOf(q) === -1) return false;
      return true;
    });

    filtered.sort(function (a, b) {
      var impDiff = (Number(b.importanceScore) || 0) - (Number(a.importanceScore) || 0);
      var quotaDiff = parseQuotaNumber(b.quota, b.quotaCount) - parseQuotaNumber(a.quota, a.quotaCount);
      if (state.sortBy === 'quota') {
        return quotaDiff !== 0 ? quotaDiff : impDiff;
      }
      return impDiff !== 0 ? impDiff : quotaDiff;
    });

    return filtered;
  }

  function renderSubItemsDrawer(it, cardIdx) {
    if (!Array.isArray(it.subItems) || it.subItems.length <= 1) return '';
    var provTarget = state.provinceFilter !== 'ALL' ? normalizeTr(state.provinceFilter) : '';
    var subs = it.subItems;
    if (provTarget) {
      var matchedSubs = subs.filter(function (s) { return normalizeTr(s.province) === provTarget; });
      if (matchedSubs.length) subs = matchedSubs;
    }

    var rowsHtml = subs.map(function (s) {
      return (
        '<tr>' +
          '<td><strong>' + escapeHtml(s.province || '-') + '</strong></td>' +
          '<td>' + escapeHtml(s.profession || '-') + '</td>' +
          '<td><span class="badge bg-success-subtle text-success border">' + escapeHtml(String(s.quota || 1)) + ' Kişi</span></td>' +
          '<td><code>' + escapeHtml(s.jobNo || '') + '</code></td>' +
          '<td class="text-end"><a href="' + escapeHtml(s.url || '#') + '" target="_blank" rel="noopener noreferrer" class="ka-subitems-link">İlana Git <i class="bi bi-box-arrow-up-right"></i></a></td>' +
        '</tr>'
      );
    }).join('');

    var drawerId = 'ka-subdrawer-' + cardIdx;
    var autoOpen = Boolean(provTarget);
    return (
      '<div class="ka-subitems-wrap">' +
        '<button type="button" class="ka-subitems-toggle" data-toggle-sub="' + drawerId + '">' +
          '<span><i class="bi bi-geo-alt-fill me-1"></i> İl ve Branş Dağılımını Gör (' + subs.length + ' Açık İŞKUR İlanı)</span>' +
          '<i class="bi ' + (autoOpen ? 'bi-chevron-up' : 'bi-chevron-down') + '"></i>' +
        '</button>' +
        '<div class="ka-subitems-body" id="' + drawerId + '" style="display:' + (autoOpen ? 'block' : 'none') + ';">' +
          '<table class="ka-subitems-table">' +
            '<thead><tr><th>İl</th><th>Meslek / Kadro</th><th>Kontenjan</th><th>İŞKUR İlan No</th><th></th></tr></thead>' +
            '<tbody>' + rowsHtml + '</tbody>' +
          '</table>' +
        '</div>' +
      '</div>'
    );
  }

  function renderJobCards() {
    var listEl = document.getElementById('ka-cards-list');
    if (!listEl) return;
    var allItems = getFilteredAndSortedItems();

    if (!allItems.length) {
      listEl.innerHTML =
        '<div class="col-12">' +
          '<div class="alert alert-light border text-center py-4">' +
            'Seçtiğiniz filtreye uygun kamu alım ilanı bulunamadı. Filtreleri sıfırlayarak bütün kamu personel atamalarını görebilirsiniz.' +
          '</div>' +
        '</div>';
      return;
    }

    var items = allItems.slice(0, state.visibleLimit);
    var remaining = allItems.length - items.length;
    var pageUrl = 'https://onlinepdr.com/kamu-atama/';

    var cardsHtml = items.map(function (it, idx) {
      var theme = getCategoryTheme(it);
      var kpssCls = isKpssFree(it) ? ' ka-chip-kpss-free' : '';
      var cleanDeadline = formatCleanTurkishDate(it.deadline, '');
      var shareText = '📢 ' + it.title + (it.quota ? ' (' + it.quota + ')' : '') + ' — Bütün kamu personel atamaları için: ' + pageUrl;
      var waHref = 'https://api.whatsapp.com/send?text=' + encodeURIComponent(shareText);
      var fbHref = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(pageUrl) + '&quote=' + encodeURIComponent(shareText);
      var vUrl = resolveVideoUrl(it.videoUrl);

      var videoBtnHtml = vUrl
        ? '<a href="' + escapeHtml(vUrl) + '" target="_blank" rel="noopener noreferrer" class="ka-icon-btn" style="background:#eff6ff;color:#1d4ed8;border-color:#bfdbfe;"><i class="bi bi-play-circle-fill"></i> Videoyu İzle</a>'
        : '';

      var portalGroups = getItemPortalGroups(it);
      var multiPortalBadge = portalGroups.length > 1
        ? '<span class="ka-multi-portal-tag" title="Birden fazla resmî kamu platformunda ortak yayımlanan ilan tek kartta birleştirildi"><i class="bi bi-layers-fill"></i> ' + portalGroups.length + ' Resmî Platformda Ortak İlan</span>'
        : '';

      var extraLinks = [];
      var primaryUrlNorm = String(it.sourceUrl || '').trim();
      var seenExtraPortals = {};
      if (it.portalSource && it.portalSource !== 'GENEL_KAMU') {
        seenExtraPortals[it.portalSource] = true;
      }
      if (Array.isArray(it.portalLinks)) {
        it.portalLinks.forEach(function (pl) {
          var u = String((pl && pl.url) || '').trim();
          var pKey = String((pl && pl.portal) || pl.label || u);
          if (u && u !== primaryUrlNorm && u !== it.officialPdfUrl && !seenExtraPortals[pKey]) {
            seenExtraPortals[pKey] = true;
            extraLinks.push(
              '<a href="' + escapeHtml(u) + '" target="_blank" rel="noopener noreferrer" class="ka-icon-btn ka-alt-portal-btn">' +
                '<i class="bi bi-box-arrow-up-right"></i> ' + escapeHtml(pl.label || 'Ek Resmî Kanal') +
              '</a>'
            );
          }
        });
      }
      var extraLinksHtml = extraLinks.join('');

      var pdfBtnHtml = it.officialPdfUrl && it.officialPdfUrl !== primaryUrlNorm
        ? '<a href="' + escapeHtml(it.officialPdfUrl) + '" target="_blank" rel="noopener noreferrer" class="ka-icon-btn" style="background:#fef2f2;color:#b91c1c;border-color:#fecaca;"><i class="bi bi-file-earmark-pdf-fill"></i> Resmî PDF</a>'
        : '';

      return (
        '<div class="col-12">' +
          '<article class="ka-job-card" style="border-left-color:' + theme.accent + ';">' +
            '<div class="ka-card-header">' +
              '<div class="d-flex flex-wrap align-items-center gap-2">' +
                '<span class="ka-cat-badge" style="background:' + theme.badgeBg + ';color:' + theme.badgeColor + ';border:1px solid ' + theme.badgeBorder + ';">' +
                  '<i class="bi ' + theme.icon + '"></i> ' + escapeHtml(it.category || 'Kamu İlanı') +
                '</span>' +
                multiPortalBadge +
              '</div>' +
              '<span class="ka-source-tag"><i class="bi bi-link-45deg"></i> ' + escapeHtml(it.sourceName || 'Resmî İlan') + '</span>' +
            '</div>' +

            '<h3 class="ka-job-title">' + escapeHtml(it.title) + '</h3>' +

            '<div class="ka-meta-chips">' +
              (it.quota ? '<span class="ka-chip ka-chip-quota"><i class="bi bi-people-fill"></i> Kontenjan: ' + escapeHtml(it.quota) + '</span>' : '') +
              (it.education ? '<span class="ka-chip"><i class="bi bi-mortarboard-fill"></i> ' + escapeHtml(it.education) + '</span>' : '') +
              (it.kpss ? '<span class="ka-chip' + kpssCls + '"><i class="bi bi-award-fill"></i> ' + escapeHtml(it.kpss) + '</span>' : '') +
              (cleanDeadline ? '<span class="ka-chip ka-chip-deadline"><i class="bi bi-calendar-event-fill"></i> Son Başvuru: ' + escapeHtml(cleanDeadline) + '</span>' : '') +
            '</div>' +

            '<p class="ka-job-summary">' + escapeHtml(it.summary) + '</p>' +

            renderSubItemsDrawer(it, idx) +

            '<div class="ka-card-footer">' +
              '<a href="' + escapeHtml(it.sourceUrl || '#') + '" target="_blank" rel="noopener noreferrer" class="ka-btn-source">' +
                '<i class="bi bi-box-arrow-up-right"></i> Başvuru &amp; Kaynak (' + escapeHtml(it.sourceName || 'Resmî İlan') + ')' +
              '</a>' +
              '<div class="ka-share-group">' +
                extraLinksHtml +
                pdfBtnHtml +
                videoBtnHtml +
                '<a href="' + fbHref + '" target="_blank" rel="noopener noreferrer" class="ka-icon-btn ka-fb-share" title="Facebook\'ta Paylaş"><i class="bi bi-facebook"></i> Paylaş</a>' +
                '<a href="' + waHref + '" target="_blank" rel="noopener noreferrer" class="ka-icon-btn ka-wa-share" title="WhatsApp\'ta Paylaş"><i class="bi bi-whatsapp"></i> WhatsApp</a>' +
              '</div>' +
            '</div>' +
          '</article>' +
        '</div>'
      );
    }).join('');

    var moreHtml = '';
    if (remaining > 0) {
      moreHtml =
        '<div class="col-12 text-center pt-2">' +
          '<button type="button" class="ka-load-more-btn me-2" id="ka-btn-load-more">' +
            '<i class="bi bi-plus-circle me-1"></i> Daha Fazla İlan Göster (+' + Math.min(PAGE_STEP, remaining) + ' / Kalan: ' + remaining + ')' +
          '</button>' +
          '<button type="button" class="ka-pill-btn" id="ka-btn-load-all">Tümünü Aç (' + allItems.length + ')</button>' +
        '</div>';
    }

    listEl.innerHTML = cardsHtml + moreHtml;

    var subToggles = listEl.querySelectorAll('[data-toggle-sub]');
    for (var t = 0; t < subToggles.length; t++) {
      subToggles[t].addEventListener('click', function () {
        var targetId = this.getAttribute('data-toggle-sub');
        var body = document.getElementById(targetId);
        if (!body) return;
        var open = body.style.display !== 'none';
        body.style.display = open ? 'none' : 'block';
        var ic = this.querySelector('i.bi-chevron-down, i.bi-chevron-up');
        if (ic) ic.className = open ? 'bi bi-chevron-down' : 'bi bi-chevron-up';
      });
    }

    var btnMore = document.getElementById('ka-btn-load-more');
    if (btnMore) {
      btnMore.addEventListener('click', function () {
        state.visibleLimit += PAGE_STEP;
        renderJobCards();
      });
    }
    var btnAll = document.getElementById('ka-btn-load-all');
    if (btnAll) {
      btnAll.addEventListener('click', function () {
        state.visibleLimit = allItems.length + 100;
        renderJobCards();
      });
    }
  }

  // --------------------------------------------------------------------------
  // TAM EKRAN HİKAYE / DURUM OKUYUCU
  // --------------------------------------------------------------------------
  function ensureStoryModal() {
    var modal = document.getElementById('ka-story-modal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'ka-story-modal';
    modal.className = 'opdr-story-overlay';
    modal.style.display = 'none';
    modal.innerHTML =
      '<div class="opdr-story-card" id="ka-story-card">' +
        '<div class="opdr-story-bars" id="ka-story-bars"></div>' +
        '<div class="opdr-story-topbar">' +
          '<div class="opdr-story-brand">' +
            '<span class="opdr-story-avatar"><i class="bi bi-megaphone-fill"></i></span>' +
            '<div>' +
              '<div class="opdr-story-brand-name">OnlinePDR Kamu Atama</div>' +
              '<div class="opdr-story-brand-date" id="ka-story-date"></div>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="opdr-story-close" id="ka-story-close" aria-label="Kapat">&times;</button>' +
        '</div>' +
        '<div class="opdr-story-body" id="ka-story-body"></div>' +
        '<div class="opdr-story-footer" id="ka-story-footer"></div>' +
        '<button type="button" class="opdr-story-nav prev" id="ka-story-prev" aria-label="Önceki"></button>' +
        '<button type="button" class="opdr-story-nav next" id="ka-story-next" aria-label="Sonraki"></button>' +
      '</div>';
    document.body.appendChild(modal);

    document.getElementById('ka-story-close').addEventListener('click', closeStoryModal);
    document.getElementById('ka-story-prev').addEventListener('click', function () { stepStory(-1); });
    document.getElementById('ka-story-next').addEventListener('click', function () { stepStory(1); });
    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeStoryModal();
    });
    document.addEventListener('keydown', function (e) {
      if (!state.isOpen) return;
      if (e.key === 'Escape') closeStoryModal();
      if (e.key === 'ArrowRight') stepStory(1);
      if (e.key === 'ArrowLeft') stepStory(-1);
    });
    return modal;
  }

  function getStoryItems() {
    if (!state.activeEdition || !state.activeEdition.items) return [];
    return state.activeEdition.items.slice().sort(function (a, b) {
      var impDiff = (Number(b.importanceScore) || 0) - (Number(a.importanceScore) || 0);
      if (impDiff !== 0) return impDiff;
      return parseQuotaNumber(b.quota, b.quotaCount) - parseQuotaNumber(a.quota, a.quotaCount);
    }).slice(0, 15);
  }

  function openStoryModal(idx) {
    var items = getStoryItems();
    if (!items.length) return;
    var modal = ensureStoryModal();
    state.isOpen = true;
    state.storyIndex = Math.max(0, Math.min(items.length - 1, idx || 0));
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    showStorySlide();
  }

  function closeStoryModal() {
    state.isOpen = false;
    if (state.rafId) cancelAnimationFrame(state.rafId);
    var modal = document.getElementById('ka-story-modal');
    if (modal) modal.style.display = 'none';
    document.body.style.overflow = '';
    renderStatusStrip();
  }

  function stepStory(delta) {
    var items = getStoryItems();
    var next = state.storyIndex + delta;
    if (next < 0) next = 0;
    if (next >= items.length) {
      closeStoryModal();
      return;
    }
    state.storyIndex = next;
    showStorySlide();
  }

  function showStorySlide() {
    var items = getStoryItems();
    var it = items[state.storyIndex];
    if (!it) return;
    var theme = getCategoryTheme(it);
    var cleanDeadline = formatCleanTurkishDate(it.deadline, '');
    markSeen(state.activeEdition.dateIso, it.order);

    var card = document.getElementById('ka-story-card');
    card.style.background = theme.storyBg;
    document.getElementById('ka-story-date').textContent = state.activeEdition.dateLabel || '';

    var barsEl = document.getElementById('ka-story-bars');
    barsEl.innerHTML = items.map(function (_, i) {
      var w = i < state.storyIndex ? '100%' : '0%';
      return '<div class="opdr-bar-track"><div class="opdr-bar-fill" id="ka-bar-' + i + '" style="width:' + w + '"></div></div>';
    }).join('');

    document.getElementById('ka-story-body').innerHTML =
      '<div class="opdr-story-chip"><i class="bi ' + theme.icon + ' me-1"></i> ' + escapeHtml(it.category || 'Kamu Personel Alımı') + '</div>' +
      '<h3 class="opdr-story-title">' + escapeHtml(it.title) + '</h3>' +
      '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;">' +
        (it.quota ? '<span style="background:rgba(255,255,255,0.18);padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700;">👥 ' + escapeHtml(it.quota) + '</span>' : '') +
        (it.kpss ? '<span style="background:rgba(255,255,255,0.18);padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700;">📋 ' + escapeHtml(it.kpss) + '</span>' : '') +
        (cleanDeadline ? '<span style="background:rgba(255,255,255,0.18);padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700;">⏰ Son: ' + escapeHtml(cleanDeadline) + '</span>' : '') +
      '</div>' +
      '<p class="opdr-story-summary">' + escapeHtml(it.summary) + '</p>';

    document.getElementById('ka-story-footer').innerHTML =
      '<a href="' + escapeHtml(it.sourceUrl || '#') + '" target="_blank" rel="noopener noreferrer" class="opdr-story-cta">' +
        'Başvuru &amp; Resmî İlan (' + escapeHtml(it.sourceName || 'Kaynak') + ') <i class="bi bi-arrow-up-right"></i>' +
      '</a>';

    state.elapsedMs = 0;
    state.lastTick = performance.now();
    if (state.rafId) cancelAnimationFrame(state.rafId);
    state.rafId = requestAnimationFrame(tickStory);
  }

  function tickStory(now) {
    if (!state.isOpen) return;
    var dt = now - state.lastTick;
    state.lastTick = now;
    if (!state.isPaused) {
      state.elapsedMs += dt;
      var pct = Math.min(100, (state.elapsedMs / STORY_DURATION_MS) * 100);
      var bar = document.getElementById('ka-bar-' + state.storyIndex);
      if (bar) bar.style.width = pct + '%';
      if (state.elapsedMs >= STORY_DURATION_MS) {
        stepStory(1);
        return;
      }
    }
    state.rafId = requestAnimationFrame(tickStory);
  }

  // --------------------------------------------------------------------------
  // FİLTRE VE ETKİLEŞİM BAĞLANTILARI
  // --------------------------------------------------------------------------
  function bindControls() {
    var portalBtns = document.querySelectorAll('[data-portal-filter]');
    for (var p = 0; p < portalBtns.length; p++) {
      portalBtns[p].addEventListener('click', function () {
        state.portalFilter = this.getAttribute('data-portal-filter') || 'ALL';
        state.visibleLimit = PAGE_STEP;
        for (var q = 0; q < portalBtns.length; q++) portalBtns[q].classList.remove('active');
        this.classList.add('active');
        renderJobCards();
      });
    }

    var tagBtns = document.querySelectorAll('[data-quick-tag]');
    for (var k = 0; k < tagBtns.length; k++) {
      tagBtns[k].addEventListener('click', function () {
        state.quickTag = this.getAttribute('data-quick-tag') || 'ALL';
        state.visibleLimit = PAGE_STEP;
        for (var m = 0; m < tagBtns.length; m++) tagBtns[m].classList.remove('active');
        this.classList.add('active');
        renderJobCards();
      });
    }

    var provSelect = document.getElementById('ka-province-select');
    if (provSelect) {
      provSelect.addEventListener('change', function () {
        state.provinceFilter = this.value || 'ALL';
        state.visibleLimit = PAGE_STEP;
        renderJobCards();
      });
    }

    var searchInput = document.getElementById('ka-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        state.searchQuery = this.value || '';
        state.visibleLimit = PAGE_STEP;
        renderJobCards();
      });
    }

    var sortSelect = document.getElementById('ka-sort-select');
    if (sortSelect) {
      sortSelect.addEventListener('change', function () {
        state.sortBy = this.value || 'editorial';
        state.visibleLimit = PAGE_STEP;
        renderJobCards();
      });
    }
  }

  function init() {
    bindControls();
    try {
      var cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (cached && cached.latest) {
        applyFeed(cached);
      }
    } catch (e) {}

    fetchFeed()
      .then(function (data) {
        applyFeed(data);
      })
      .catch(function () {
        if (!state.feed) {
          var listEl = document.getElementById('ka-cards-list');
          if (listEl) {
            listEl.innerHTML = '<div class="col-12"><div class="alert alert-warning">Günlük kamu atama verisi şu anda yüklenemedi. Lütfen sayfayı yenileyin.</div></div>';
          }
        }
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
