/**
 * OnlinePDR Kamu Atama & İŞKUR Günlük Raporu — Önem Dereceli İlan, Hikaye ve Reels İstemcisi
 *
 * KURULUM: Google Apps Script Web Uygulamasını dağıttıktan sonra
 * aşağıdaki KAMU_ATAMA_API_URL değerine https://script.google.com/macros/s/.../exec adresinizi,
 * KAMU_ATAMA_FB_URL değerine ise Facebook "Kamu Atama" sayfanızın tam bağlantısını yapıştırabilirsiniz.
 */
(function (global) {
  'use strict';

  var KAMU_ATAMA_API_URL = 'https://script.google.com/macros/s/AKfycbw6sNQacG-Pp-mc6k82mx1NRv78opOhkfkTO4pCSmDNTkpjCPvtlCCO3HLhN5tEfkWe/exec';
  var FALLBACK_JSON_URL = '../data/kamu-atama.json';
  var KAMU_ATAMA_FB_URL = 'https://www.facebook.com/kamuatama';
  var KAMU_ATAMA_IG_URL = 'https://www.instagram.com/kamu_atama/';
  var CACHE_KEY = 'onlinepdr_kamu_atama_cache_v1';
  var SEEN_KEY = 'onlinepdr_kamu_atama_seen_v1';
  var STORY_DURATION_MS = 9500;
  var VISIBLE_RECENT_DAYS = 5;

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
    importanceFilter: 'ALL',
    quickTag: 'ALL',
    searchQuery: '',
    sortBy: 'importance',
    archiveDrawerOpen: false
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

  function resolveVideoUrl(rawUrl) {
    var u = String(rawUrl || '').trim();
    if (!u) return '';
    if (/^https?:\/\//i.test(u)) return u;
    if (u.indexOf('kamu-atama/') === 0) {
      return '../' + u;
    }
    return u;
  }

  function getImportanceMeta(score) {
    var s = Math.max(1, Math.min(10, Number(score) || 5));
    if (s >= 9) {
      return {
        score: s,
        key: 'kritik',
        label: 'KRİTİK ÖNEM',
        emoji: '🔴',
        badgeClass: 'ka-imp-kritik',
        cardClass: 'ka-level-kritik',
        ringClass: 'ka-ring-kritik',
        fillColor: 'linear-gradient(90deg, #dc2626, #ea580c)',
        storyBg: 'linear-gradient(155deg, #450a0a 0%, #b91c1c 55%, #ea580c 100%)'
      };
    }
    if (s >= 7) {
      return {
        score: s,
        key: 'yuksek',
        label: 'YÜKSEK ÖNEM',
        emoji: '🟠',
        badgeClass: 'ka-imp-yuksek',
        cardClass: 'ka-level-yuksek',
        ringClass: 'ka-ring-yuksek',
        fillColor: 'linear-gradient(90deg, #ea580c, #f59e0b)',
        storyBg: 'linear-gradient(155deg, #431407 0%, #c2410c 55%, #d97706 100%)'
      };
    }
    if (s >= 4) {
      return {
        score: s,
        key: 'orta',
        label: 'ORTA ÖNEM',
        emoji: '🟡',
        badgeClass: 'ka-imp-orta',
        cardClass: 'ka-level-orta',
        ringClass: 'ka-ring-orta',
        fillColor: 'linear-gradient(90deg, #0284c7, #38bdf8)',
        storyBg: 'linear-gradient(155deg, #0f172a 0%, #1d4ed8 55%, #0284c7 100%)'
      };
    }
    return {
      score: s,
      key: 'yerel',
      label: 'YEREL / ÖZEL',
      emoji: '⚪',
      badgeClass: 'ka-imp-yerel',
      cardClass: 'ka-level-yerel',
      ringClass: 'ka-ring-yerel',
      fillColor: '#64748b',
      storyBg: 'linear-gradient(155deg, #1e293b 0%, #334155 60%, #475569 100%)'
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

  function fetchFeed(forceBust) {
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
        // Daha güncel tarihi seç ve GitHub Actions'ın ürettiği MP4 videoUrl bağlantılarını birleştir
        if (String(staticData.latest.dateIso) > String(apiData.latest.dateIso)) {
          chosen = mergeVideoUrlsFromStatic(staticData, apiData);
        } else {
          chosen = mergeVideoUrlsFromStatic(apiData, staticData);
        }
      } else if (hasValidItems(apiData)) {
        chosen = apiData;
      } else if (hasValidItems(staticData)) {
        chosen = staticData;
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
    state.feed = data;
    var archive = Array.isArray(data.archive) && data.archive.length ? data.archive : [data.latest];
    archive.forEach(function (ed) {
      if (ed && ed.dateIso) state.loadedDays[ed.dateIso] = ed;
    });
    if (data.latest.dateIso) {
      state.loadedDays[data.latest.dateIso] = data.latest;
    }
    state.activeEdition = data.latest;
    renderAll();
  }

  // --------------------------------------------------------------------------
  // EKRAN ÇİZİMİ
  // --------------------------------------------------------------------------
  function renderAll() {
    renderFbButtons();
    renderStatusStrip();
    renderKpiStrip();
    renderVideoShowcase();
    renderArchiveTabs();
    renderJobCards();
  }

  function renderFbButtons() {
    var links = document.querySelectorAll('.js-kamu-fb-page-link');
    for (var i = 0; i < links.length; i++) {
      links[i].setAttribute('href', KAMU_ATAMA_FB_URL);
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
    var highCount = 0;
    var kpssFreeCount = 0;

    items.forEach(function (it) {
      totalQuota += parseQuotaNumber(it.quota, it.quotaCount);
      if ((Number(it.importanceScore) || 0) >= 7) highCount++;
      if (isKpssFree(it)) kpssFreeCount++;
    });

    var quotaLabel = totalQuota > 0 ? totalQuota.toLocaleString('tr-TR') + '+' : (items.length + ' Kurum');

    el.innerHTML =
      '<div class="ka-kpi-card">' +
        '<div class="ka-kpi-icon" style="background:#fef2f2;color:#dc2626;"><i class="bi bi-fire"></i></div>' +
        '<div><div class="ka-kpi-val">' + highCount + ' İlan</div><div class="ka-kpi-lbl">Kritik & Yüksek Önem</div></div>' +
      '</div>' +
      '<div class="ka-kpi-card">' +
        '<div class="ka-kpi-icon" style="background:#ecfdf5;color:#059669;"><i class="bi bi-people-fill"></i></div>' +
        '<div><div class="ka-kpi-val">' + escapeHtml(quotaLabel) + '</div><div class="ka-kpi-lbl">Toplam Kadro / Kontenjan</div></div>' +
      '</div>' +
      '<div class="ka-kpi-card">' +
        '<div class="ka-kpi-icon" style="background:#fefce8;color:#ca8a04;"><i class="bi bi-check2-all"></i></div>' +
        '<div><div class="ka-kpi-val">' + kpssFreeCount + ' İlan</div><div class="ka-kpi-lbl">KPSS Şartsız / İŞKUR Kura</div></div>' +
      '</div>' +
      '<div class="ka-kpi-card">' +
        '<div class="ka-kpi-icon" style="background:#eff6ff;color:#2563eb;"><i class="bi bi-megaphone-fill"></i></div>' +
        '<div><div class="ka-kpi-val">' + items.length + ' Duyuru</div><div class="ka-kpi-lbl">' + escapeHtml(state.activeEdition.dateLabel || '') + ' Raporu</div></div>' +
      '</div>';
  }

  function renderStatusStrip() {
    var container = document.getElementById('ka-status-strip');
    if (!container || !state.activeEdition) return;
    var ed = state.activeEdition;
    var items = (ed.items || []).slice().sort(function (a, b) {
      return (Number(b.importanceScore) || 0) - (Number(a.importanceScore) || 0);
    });

    var ringsHtml = items.map(function (it, idx) {
      var meta = getImportanceMeta(it.importanceScore);
      var seenCls = isSeen(ed.dateIso, it.order) ? ' seen' : '';
      return (
        '<button type="button" class="opdr-ring-btn" data-story-idx="' + idx + '" title="' + escapeHtml(it.title) + '">' +
          '<span class="opdr-ring-wrap ' + meta.ringClass + seenCls + '">' +
            '<span class="opdr-ring-inner" style="background:' + meta.storyBg + ';">' +
              '<span class="opdr-ring-emoji">' + meta.emoji + '</span>' +
              '<span class="opdr-ring-num">' + meta.score + '/10</span>' +
            '</span>' +
          '</span>' +
          '<span class="opdr-ring-cat">' + escapeHtml(it.quota || it.category) + '</span>' +
          '<span class="opdr-ring-caption">' + escapeHtml(it.title) + '</span>' +
        '</button>'
      );
    }).join('');

    container.innerHTML =
      '<div class="opdr-status-shell">' +
        '<div class="opdr-status-head">' +
          '<div class="opdr-status-title-group">' +
            '<span class="opdr-live-pill"><span class="opdr-live-dot"></span> ÖNEM SIRALI HİKAYELER</span>' +
            '<h2 class="opdr-status-heading">Günün Kamu &amp; İŞKUR Alımlarını Hızlı Geç</h2>' +
            '<span class="opdr-status-date">' + escapeHtml(ed.dateLabel || '') + '</span>' +
          '</div>' +
          '<div class="opdr-status-actions">' +
            '<button type="button" class="opdr-btn-play" id="ka-play-all-stories"><i class="bi bi-play-fill"></i> Tümünü Oynat</button>' +
            '<a href="' + escapeHtml(KAMU_ATAMA_FB_URL) + '" target="_blank" rel="noopener noreferrer" class="opdr-btn-sub" style="background:#eff6ff;color:#1d4ed8;border-color:#bfdbfe;"><i class="bi bi-facebook"></i> Kamu Atama Facebook</a>' +
          '</div>' +
        '</div>' +
        '<div class="opdr-rings-track">' + ringsHtml + '</div>' +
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
      var meta = getImportanceMeta(it.importanceScore);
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
                '<span class="ka-video-badge">' + meta.emoji + ' ÖNEM: ' + meta.score + '/10</span>' +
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
              '<div style="font-size:11px;font-weight:700;opacity:0.85;text-align:center;">🎬 GitHub Actions MP4 Hazırlanıyor / Senaryo Hazır</div>' +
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
          '<h2><i class="bi bi-camera-reels-fill text-warning"></i> Günün Önemli Kamu Alım Videoları (Reels / Shorts)</h2>' +
          '<span class="ka-video-badge">🔥 EN ÇOK KİŞİYİ İLGİLENDİREN ALIMLAR</span>' +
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
      return (
        '<button type="button" class="gundem-date-pill' + activeCls + '" data-date-iso="' + escapeHtml(d.dateIso) + '">' +
          '<i class="bi bi-calendar3 me-1"></i>' + escapeHtml(d.dateLabel) +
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

    var filtered = state.activeEdition.items.filter(function (it) {
      var meta = getImportanceMeta(it.importanceScore);
      if (state.importanceFilter !== 'ALL' && meta.key !== state.importanceFilter) {
        return false;
      }
      var hay = normalizeTr(
        [it.title, it.summary, it.category, it.quota, it.education, it.kpss, it.sourceName].join(' ')
      );
      if (state.quickTag === 'ISKUR' && hay.indexOf('iskur') === -1) return false;
      if (state.quickTag === 'KPSS_FREE' && !isKpssFree(it)) return false;
      if (state.quickTag === 'LISE' && hay.indexOf('lise') === -1 && hay.indexOf('ortaogretim') === -1) return false;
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

  function renderJobCards() {
    var listEl = document.getElementById('ka-cards-list');
    if (!listEl) return;
    var items = getFilteredAndSortedItems();

    if (!items.length) {
      listEl.innerHTML =
        '<div class="col-12">' +
          '<div class="alert alert-light border text-center py-4">' +
            'Seçtiğiniz filtreye uygun kamu alım ilanı bulunamadı. Filtreleri sıfırlayarak tüm ilanları görebilirsiniz.' +
          '</div>' +
        '</div>';
      return;
    }

    var pageUrl = 'https://onlinepdr.com/kamu-atama/';
    listEl.innerHTML = items.map(function (it) {
      var meta = getImportanceMeta(it.importanceScore);
      var pct = meta.score * 10;
      var kpssCls = isKpssFree(it) ? ' ka-chip-kpss-free' : '';
      var shareText = meta.emoji + ' [' + meta.score + '/10 ' + meta.label + '] ' + it.title + ' (' + (it.quota || '') + ') — Detaylar: ' + pageUrl;
      var waHref = 'https://api.whatsapp.com/send?text=' + encodeURIComponent(shareText);
      var fbHref = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(pageUrl) + '&quote=' + encodeURIComponent(shareText);
      var vUrl = resolveVideoUrl(it.videoUrl);

      var videoBtnHtml = vUrl
        ? '<a href="' + escapeHtml(vUrl) + '" target="_blank" rel="noopener noreferrer" class="ka-icon-btn" style="background:#fef2f2;color:#b91c1c;border-color:#fecaca;"><i class="bi bi-play-circle-fill"></i> İzle</a>'
        : '';

      return (
        '<div class="col-12">' +
          '<article class="ka-job-card ' + meta.cardClass + '">' +
            '<div class="ka-card-header">' +
              '<div class="d-flex flex-wrap align-items-center gap-2">' +
                '<span class="ka-imp-badge ' + meta.badgeClass + '">' +
                  meta.emoji + ' ÖNEM: ' + meta.score + '/10 • ' + meta.label +
                '</span>' +
                '<span class="badge bg-light text-dark border fw-bold">' + escapeHtml(it.category || 'Kamu İlanı') + '</span>' +
              '</div>' +
              '<div class="ka-meter-wrap" title="Hitap ettiği kitle büyüklüğüne göre önem puanı: ' + meta.score + '/10">' +
                '<div class="ka-meter-track"><div class="ka-meter-fill" style="width:' + pct + '%;background:' + meta.fillColor + ';"></div></div>' +
              '</div>' +
            '</div>' +

            '<h3 class="ka-job-title">' + escapeHtml(it.title) + '</h3>' +

            '<div class="ka-meta-chips">' +
              (it.quota ? '<span class="ka-chip ka-chip-quota"><i class="bi bi-people-fill"></i> Kontenjan: ' + escapeHtml(it.quota) + '</span>' : '') +
              (it.education ? '<span class="ka-chip"><i class="bi bi-mortarboard-fill"></i> ' + escapeHtml(it.education) + '</span>' : '') +
              (it.kpss ? '<span class="ka-chip' + kpssCls + '"><i class="bi bi-award-fill"></i> ' + escapeHtml(it.kpss) + '</span>' : '') +
              (it.deadline ? '<span class="ka-chip ka-chip-deadline"><i class="bi bi-alarm-fill"></i> Son: ' + escapeHtml(it.deadline) + '</span>' : '') +
            '</div>' +

            '<p class="ka-job-summary">' + escapeHtml(it.summary) + '</p>' +

            '<div class="ka-card-footer">' +
              '<a href="' + escapeHtml(it.sourceUrl || '#') + '" target="_blank" rel="noopener noreferrer" class="ka-btn-source">' +
                '<i class="bi bi-box-arrow-up-right"></i> Başvuru &amp; Kaynak (' + escapeHtml(it.sourceName || 'Resmî İlan') + ')' +
              '</a>' +
              '<div class="ka-share-group">' +
                videoBtnHtml +
                '<a href="' + fbHref + '" target="_blank" rel="noopener noreferrer" class="ka-icon-btn ka-fb-share" title="Facebook\'ta Paylaş"><i class="bi bi-facebook"></i> Paylaş</a>' +
                '<a href="' + waHref + '" target="_blank" rel="noopener noreferrer" class="ka-icon-btn ka-wa-share" title="WhatsApp\'ta Paylaş"><i class="bi bi-whatsapp"></i> WhatsApp</a>' +
              '</div>' +
            '</div>' +
          '</article>' +
        '</div>'
      );
    }).join('');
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
            '<span class="opdr-story-avatar">📢</span>' +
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
      return (Number(b.importanceScore) || 0) - (Number(a.importanceScore) || 0);
    });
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
    var meta = getImportanceMeta(it.importanceScore);
    markSeen(state.activeEdition.dateIso, it.order);

    var card = document.getElementById('ka-story-card');
    card.style.background = meta.storyBg;
    document.getElementById('ka-story-date').textContent = state.activeEdition.dateLabel || '';

    var barsEl = document.getElementById('ka-story-bars');
    barsEl.innerHTML = items.map(function (_, i) {
      var w = i < state.storyIndex ? '100%' : '0%';
      return '<div class="opdr-bar-track"><div class="opdr-bar-fill" id="ka-bar-' + i + '" style="width:' + w + '"></div></div>';
    }).join('');

    document.getElementById('ka-story-body').innerHTML =
      '<div class="opdr-story-chip">' + meta.emoji + ' ÖNEM: ' + meta.score + '/10 • ' + meta.label + '</div>' +
      '<h3 class="opdr-story-title">' + escapeHtml(it.title) + '</h3>' +
      '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;">' +
        (it.quota ? '<span style="background:rgba(255,255,255,0.18);padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700;">👥 ' + escapeHtml(it.quota) + '</span>' : '') +
        (it.kpss ? '<span style="background:rgba(255,255,255,0.18);padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700;">📋 ' + escapeHtml(it.kpss) + '</span>' : '') +
        (it.deadline ? '<span style="background:rgba(255,255,255,0.18);padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700;">⏰ Son: ' + escapeHtml(it.deadline) + '</span>' : '') +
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
    var impBtns = document.querySelectorAll('[data-imp-filter]');
    for (var i = 0; i < impBtns.length; i++) {
      impBtns[i].addEventListener('click', function () {
        state.importanceFilter = this.getAttribute('data-imp-filter') || 'ALL';
        for (var j = 0; j < impBtns.length; j++) impBtns[j].classList.remove('active');
        this.classList.add('active');
        renderJobCards();
      });
    }

    var tagBtns = document.querySelectorAll('[data-quick-tag]');
    for (var k = 0; k < tagBtns.length; k++) {
      tagBtns[k].addEventListener('click', function () {
        state.quickTag = this.getAttribute('data-quick-tag') || 'ALL';
        for (var m = 0; m < tagBtns.length; m++) tagBtns[m].classList.remove('active');
        this.classList.add('active');
        renderJobCards();
      });
    }

    var searchInput = document.getElementById('ka-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        state.searchQuery = this.value || '';
        renderJobCards();
      });
    }

    var sortSelect = document.getElementById('ka-sort-select');
    if (sortSelect) {
      sortSelect.addEventListener('change', function () {
        state.sortBy = this.value || 'importance';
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

    fetchFeed(true)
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
