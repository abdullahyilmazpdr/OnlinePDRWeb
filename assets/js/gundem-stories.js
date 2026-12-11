/**
 * OnlinePDR Günlük Eğitim Gündemi — Durum (Stories) Okuyucu & Bülten Abonelik İstemcisi
 *
 * KURULUM: Google Apps Script Web Uygulamasını dağıttıktan sonra
 * aşağıdaki GUNDEM_API_URL değerine https://script.google.com/macros/s/.../exec adresinizi yapıştırın.
 */
(function (global) {
  'use strict';

  var GUNDEM_API_URL = 'https://script.google.com/macros/s/AKfycbwMxL2DK0UkOKfK8D3HBK19qtBLL-3w6r3PzPvzfGbzl_lm0jtc3PuqCuXtCQD9ydb4/exec';
  var FALLBACK_JSON_URL = 'data/gundem.json';
  var CACHE_KEY = 'onlinepdr_gundem_cache_v2';
  var SEEN_KEY = 'onlinepdr_gundem_seen_v1';
  var STORY_DURATION_MS = 9000;

  var state = {
    feed: null,
    activeEdition: null,
    storyIndex: 0,
    isOpen: false,
    isPaused: false,
    elapsedMs: 0,
    rafId: null,
    lastTick: 0,
    selectedCategory: 'Tümü',
    searchQuery: '',
    userPickedDate: false
  };

  // Kategori renk & ikon haritası (telifli haber fotoğrafı yerine özgün temalı kartlar)
  function getCategoryStyle(cat) {
    var c = normalizeTr(cat || '');
    if (c.indexOf('pdr') !== -1 || c.indexOf('rehber') !== -1) {
      return { emoji: '🧭', bg: 'linear-gradient(155deg, #0f172a 0%, #0369a1 55%, #0d9488 100%)', chipBg: '#ccfbf1', chipColor: '#0f766e' };
    }
    if (c.indexOf('etwinning') !== -1) {
      return { emoji: '🤝', bg: 'linear-gradient(155deg, #1e1b4b 0%, #2563eb 55%, #06b6d4 100%)', chipBg: '#dbeafe', chipColor: '#1d4ed8' };
    }
    if (c.indexOf('meb') !== -1) {
      return { emoji: '🏛️', bg: 'linear-gradient(155deg, #1b2f45 0%, #1d4ed8 60%, #0284c7 100%)', chipBg: '#e0f2fe', chipColor: '#0369a1' };
    }
    if (c.indexOf('osym') !== -1) {
      return { emoji: '📝', bg: 'linear-gradient(155deg, #450a0a 0%, #b91c1c 58%, #ea580c 100%)', chipBg: '#fee2e2', chipColor: '#b91c1c' };
    }
    if (c.indexOf('yok') !== -1) {
      return { emoji: '🎓', bg: 'linear-gradient(155deg, #1e1b4b 0%, #4f46e5 58%, #7c3aed 100%)', chipBg: '#ede9fe', chipColor: '#6d28d9' };
    }
    if (c.indexOf('yapay') !== -1 || c.indexOf('teknoloji') !== -1) {
      return { emoji: '🤖', bg: 'linear-gradient(155deg, #090d24 0%, #4338ca 52%, #0891b2 100%)', chipBg: '#e0e7ff', chipColor: '#3730a3' };
    }
    if (c.indexOf('uluslararasi') !== -1 || c.indexOf('unesco') !== -1) {
      return { emoji: '🌍', bg: 'linear-gradient(155deg, #064e3b 0%, #0f766e 55%, #0284c7 100%)', chipBg: '#d1fae5', chipColor: '#047857' };
    }
    return { emoji: '📰', bg: 'linear-gradient(155deg, #1b2f45 0%, #2980b9 60%, #16a085 100%)', chipBg: '#e0f2fe', chipColor: '#0369a1' };
  }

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
      var key = dateIso + ':' + order;
      map[key] = 1;
      localStorage.setItem(SEEN_KEY, JSON.stringify(map));
    } catch (e) {}
  }

  function isSeen(dateIso, order) {
    return Boolean(getSeenMap()[dateIso + ':' + order]);
  }

  // --------------------------------------------------------------------------
  // VERİ TEMİZLEME & NORMALİZASYON (Sheets Date/TEST koruması)
  // --------------------------------------------------------------------------
  function normalizeDateIsoClient(rawIso, publishedAt) {
    var s = String(rawIso || '').trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    var pubMatch = String(publishedAt || '').match(/^(\d{4}-\d{2}-\d{2})/);
    if (pubMatch) return pubMatch[1];
    var parsed = new Date(s);
    if (s && !isNaN(parsed.getTime())) {
      var y = parsed.getFullYear();
      var m = String(parsed.getMonth() + 1).padStart(2, '0');
      var d = String(parsed.getDate()).padStart(2, '0');
      return y + '-' + m + '-' + d;
    }
    return s;
  }

  function formatTurkishDateLabelClient(rawLabel, dateIso, subject) {
    var subMatch = String(subject || '').match(/\|\s*(.+)$/);
    if (subMatch && subMatch[1]) return subMatch[1].trim();
    var s = String(rawLabel || '').trim();
    if (s && !/GMT|^\w{3}\s+\w{3}\s+\d{2}/i.test(s)) return s;
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) {
      var parts = dateIso.split('-');
      var months = [
        'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
        'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
      ];
      return parseInt(parts[2], 10) + ' ' + (months[parseInt(parts[1], 10) - 1] || '') + ' ' + parts[0];
    }
    return dateIso || s;
  }

  function sanitizeFeed(rawFeed) {
    if (!rawFeed || !rawFeed.ok) return rawFeed;
    var rawList = (rawFeed.archive && rawFeed.archive.length)
      ? rawFeed.archive.slice()
      : (rawFeed.latest ? [rawFeed.latest] : []);

    var byDate = {};
    for (var i = 0; i < rawList.length; i++) {
      var ed = rawList[i];
      if (!ed || !ed.items || !ed.items.length) continue;
      var subj = String(ed.subject || '');
      if (/^\s*(\[TEST\]|Re:|Fwd:|Ynt:|İlt:)/i.test(subj)) continue;
      var iso = normalizeDateIsoClient(ed.dateIso, ed.publishedAt);
      if (!iso) continue;
      var lbl = formatTurkishDateLabelClient(ed.dateLabel, iso, subj);
      byDate[iso] = {
        dateIso: iso,
        dateLabel: lbl,
        subject: subj || ('OnlinePDR Eğitim Gündemi | ' + lbl),
        publishedAt: ed.publishedAt || '',
        items: ed.items.slice()
      };
    }

    // Eskiden yeniye doğru cross-day [TEST] sızıntılarını temizle
    var ascDates = Object.keys(byDate).sort();
    var seenOlderTitles = {};
    for (var d = 0; d < ascDates.length; d++) {
      var edition = byDate[ascDates[d]];
      var seenInDay = {};
      var cleaned = [];
      for (var k = 0; k < edition.items.length; k++) {
        var it = edition.items[k];
        if (!it || !it.title) continue;
        var tKey = String(it.title).trim().toLowerCase();
        if (it.category === 'Eğitim Gündemi' && seenOlderTitles[tKey]) continue;
        if (seenInDay[tKey]) continue;
        seenInDay[tKey] = true;
        cleaned.push(it);
      }
      cleaned.sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
      for (var n = 0; n < cleaned.length; n++) {
        seenOlderTitles[String(cleaned[n].title).trim().toLowerCase()] = true;
      }
      edition.items = cleaned;
    }

    var archive = ascDates
      .map(function (iso) { return byDate[iso]; })
      .filter(function (ed) { return ed.items && ed.items.length > 0; })
      .sort(function (a, b) { return a.dateIso < b.dateIso ? 1 : (a.dateIso > b.dateIso ? -1 : 0); });

    return {
      ok: true,
      updatedAt: rawFeed.updatedAt || new Date().toISOString(),
      schedule: rawFeed.schedule || 'Hafta içi 07:30 · Hafta sonu 10:30',
      latest: archive.length ? archive[0] : null,
      archive: archive
    };
  }

  // --------------------------------------------------------------------------
  // VERİ YÜKLEME (Anında Statik data/gundem.json + Arka Planda Canlı GAS Eşitleme)
  // Böylece sayfa <50ms'de açılır ve hiçbir gün manuel git push gerekmez!
  // --------------------------------------------------------------------------
  function fetchStaticFeed() {
    var hourBucket = new Date().toISOString().slice(0, 13);
    return fetch(FALLBACK_JSON_URL + '?v=' + encodeURIComponent(hourBucket))
      .then(function (r) { return r.json(); })
      .then(sanitizeFeed);
  }

  function fetchLiveGasFeed() {
    if (!GUNDEM_API_URL) return Promise.reject(new Error('no api url'));
    return fetch(GUNDEM_API_URL + (GUNDEM_API_URL.indexOf('?') === -1 ? '?action=feed' : '&action=feed'))
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var clean = sanitizeFeed(d);
        if (clean && clean.ok && clean.latest && clean.latest.items && clean.latest.items.length) {
          try { localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data: clean })); } catch (e) {}
          return clean;
        }
        throw new Error('empty live feed');
      });
  }

  function isNewerFeed(candidate, current) {
    if (!candidate || !candidate.latest) return false;
    if (!current || !current.latest) return true;
    if (candidate.latest.dateIso > current.latest.dateIso) return true;
    if (candidate.latest.dateIso === current.latest.dateIso && (candidate.archive || []).length > (current.archive || []).length) {
      return true;
    }
    return false;
  }

  function loadFeedWithInstantPaint(onFeed) {
    var painted = null;

    // 1. Varsa LocalStorage önbelleğini anında çiz
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.data && parsed.data.latest) {
          painted = sanitizeFeed(parsed.data);
          onFeed(painted);
        }
      }
    } catch (e) {}

    // 2. GitHub Pages üzerindeki statik data/gundem.json dosyasını (<50ms) yükle
    fetchStaticFeed()
      .then(function (staticFeed) {
        if (isNewerFeed(staticFeed, painted) || !painted) {
          painted = staticFeed;
          onFeed(staticFeed);
        }
      })
      .catch(function () {});

    // 3. Canlı Google Apps Script API'den en güncel veriyi kontrol et (daha yeniyse anında güncelle)
    fetchLiveGasFeed()
      .then(function (liveFeed) {
        if (isNewerFeed(liveFeed, painted) || !painted) {
          painted = liveFeed;
          onFeed(liveFeed);
        }
      })
      .catch(function () {});
  }

  // --------------------------------------------------------------------------
  // WHATSAPP / INSTAGRAM TARZI DURUM HALKALARI ŞERİDİ
  // --------------------------------------------------------------------------
  function renderStatusStrip(container, edition, isFullPage) {
    if (!container || !edition || !edition.items || !edition.items.length) return;

    var ringsHtml = edition.items.map(function (item, idx) {
      var st = getCategoryStyle(item.category);
      var seenCls = isSeen(edition.dateIso, item.order) ? ' is-seen' : '';
      return (
        '<button type="button" class="opdr-ring-item' + seenCls + '" data-story-idx="' + idx + '" aria-label="' + escapeHtml(item.title) + '">' +
        '<div class="opdr-ring-outer">' +
        '<div class="opdr-ring-inner" style="background:' + st.bg + '">' +
        '<span class="opdr-ring-emoji">' + st.emoji + '</span>' +
        '</div>' +
        '<span class="opdr-ring-num">' + item.order + '</span>' +
        '</div>' +
        '<span class="opdr-ring-cat" style="background:' + st.chipBg + ';color:' + st.chipColor + '">' + escapeHtml(item.category) + '</span>' +
        '<span class="opdr-ring-caption">' + escapeHtml(item.title) + '</span>' +
        '</button>'
      );
    }).join('');

    var subHref = isFullPage ? '#abone-ol' : 'gundem.html#abone-ol';
    var archiveBtn = isFullPage
      ? ''
      : '<a href="gundem.html" class="opdr-btn-archive">Tüm Arşiv <i class="bi bi-arrow-right"></i></a>';

    container.innerHTML =
      '<div class="opdr-status-shell">' +
      '<div class="opdr-status-head">' +
      '<div class="opdr-status-title-group">' +
      '<span class="opdr-live-pill"><span class="opdr-live-dot"></span>GÜNLÜK DURUM</span>' +
      '<h2 class="opdr-status-heading">OnlinePDR Eğitim Gündemi</h2>' +
      '<span class="opdr-status-date">📅 ' + escapeHtml(edition.dateLabel) + ' · ' + edition.items.length + ' Başlık</span>' +
      '</div>' +
      '<div class="opdr-status-actions">' +
      '<button type="button" class="opdr-btn-play" data-story-open-first="1"><i class="bi bi-play-circle-fill"></i> Durumları İzle</button>' +
      '<a href="' + subHref + '" class="opdr-btn-sub"><i class="bi bi-envelope-paper-heart"></i> Ücretsiz Abone Ol</a>' +
      archiveBtn +
      '</div>' +
      '</div>' +
      '<div class="opdr-rings-track">' + ringsHtml + '</div>' +
      '<div class="opdr-status-foot">' +
      '<span>⏰ Her gün güncellenir: <strong>Hafta içi 07:30</strong> · <strong>Hafta sonu 10:30</strong></span>' +
      '<span>⚖️ Özgün kısa basın özetleri · Tam metin ilgili resmî ve haber kaynaklarındadır.</span>' +
      '</div>' +
      '</div>';

    container.querySelectorAll('[data-story-idx]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openStoryViewer(edition, parseInt(btn.getAttribute('data-story-idx'), 10) || 0);
      });
    });

    var playFirst = container.querySelector('[data-story-open-first]');
    if (playFirst) {
      playFirst.addEventListener('click', function () {
        openStoryViewer(edition, 0);
      });
    }
  }

  // --------------------------------------------------------------------------
  // TAM EKRAN KAYDIRMALI HİKAYE OKUYUCU (WHATSAPP / TELEGRAM STATUS)
  // --------------------------------------------------------------------------
  function ensureOverlay() {
    var existing = document.getElementById('opdr-story-overlay');
    if (existing) return existing;

    var el = document.createElement('div');
    el.id = 'opdr-story-overlay';
    el.className = 'opdr-story-overlay';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Günlük Eğitim Gündemi Hikaye Okuyucu');

    el.innerHTML =
      '<button type="button" class="opdr-story-nav prev" id="opdr-story-prev" aria-label="Önceki">&#8249;</button>' +
      '<div class="opdr-story-stage" id="opdr-story-stage">' +
      '<div class="opdr-story-bars" id="opdr-story-bars"></div>' +
      '<div class="opdr-story-top">' +
      '<div class="opdr-story-meta">' +
      '<div class="opdr-story-avatar" id="opdr-story-avatar">📰</div>' +
      '<div>' +
      '<div class="opdr-story-brand">OnlinePDR Eğitim Gündemi</div>' +
      '<div class="opdr-story-sub" id="opdr-story-sub"></div>' +
      '</div>' +
      '</div>' +
      '<div class="opdr-story-controls">' +
      '<button type="button" class="opdr-story-icon-btn" id="opdr-story-pause" title="Duraklat / Devam Et" aria-label="Duraklat">⏸</button>' +
      '<button type="button" class="opdr-story-icon-btn" id="opdr-story-close" title="Kapat" aria-label="Kapat">✕</button>' +
      '</div>' +
      '</div>' +
      '<div class="opdr-story-body" id="opdr-story-body">' +
      '<div class="opdr-story-cat-pill" id="opdr-story-cat"></div>' +
      '<h3 class="opdr-story-title" id="opdr-story-title"></h3>' +
      '<p class="opdr-story-summary" id="opdr-story-summary"></p>' +
      '</div>' +
      '<div class="opdr-story-bottom">' +
      '<a href="#" target="_blank" rel="noopener noreferrer nofollow" class="opdr-story-source-btn" id="opdr-story-source">🔗 Haberin Kaynağına Git ↗</a>' +
      '<div class="opdr-story-subrow">' +
      '<button type="button" class="opdr-story-mini-btn" id="opdr-story-share">📤 Paylaş</button>' +
      '<a href="gundem.html#abone-ol" class="opdr-story-mini-btn" id="opdr-story-sub-link">📧 Günlük Bültene Abone Ol</a>' +
      '</div>' +
      '<div class="opdr-story-legal">5846 FSEK uyumlu özgün kısa basın özeti · Tam metin kaynak sitededir.</div>' +
      '</div>' +
      '</div>' +
      '<button type="button" class="opdr-story-nav next" id="opdr-story-next" aria-label="Sonraki">&#8250;</button>';

    document.body.appendChild(el);

    el.querySelector('#opdr-story-close').addEventListener('click', closeStoryViewer);
    el.querySelector('#opdr-story-prev').addEventListener('click', prevStory);
    el.querySelector('#opdr-story-next').addEventListener('click', nextStory);
    el.querySelector('#opdr-story-pause').addEventListener('click', togglePause);
    el.querySelector('#opdr-story-share').addEventListener('click', shareCurrentStory);

    el.addEventListener('click', function (ev) {
      if (ev.target === el) closeStoryViewer();
    });

    // Kart gövdesine dokunarak sol/sağ geçiş + mobil kaydırma (swipe)
    var bodyEl = el.querySelector('#opdr-story-body');
    var touchStartX = 0;
    var touchStartY = 0;

    bodyEl.addEventListener('click', function (ev) {
      var rect = bodyEl.getBoundingClientRect();
      var relX = ev.clientX - rect.left;
      if (relX < rect.width * 0.32) {
        prevStory();
      } else {
        nextStory();
      }
    });

    var stageEl = el.querySelector('#opdr-story-stage');
    stageEl.addEventListener('touchstart', function (ev) {
      if (!ev.touches || !ev.touches.length) return;
      touchStartX = ev.touches[0].clientX;
      touchStartY = ev.touches[0].clientY;
    }, { passive: true });

    stageEl.addEventListener('touchend', function (ev) {
      if (!ev.changedTouches || !ev.changedTouches.length) return;
      var dx = ev.changedTouches[0].clientX - touchStartX;
      var dy = ev.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) nextStory();
        else prevStory();
      }
    }, { passive: true });

    document.addEventListener('keydown', function (ev) {
      if (!state.isOpen) return;
      if (ev.key === 'Escape') closeStoryViewer();
      else if (ev.key === 'ArrowRight') nextStory();
      else if (ev.key === 'ArrowLeft') prevStory();
      else if (ev.key === ' ') {
        ev.preventDefault();
        togglePause();
      }
    });

    return el;
  }

  function openStoryViewer(edition, idx) {
    if (!edition || !edition.items || !edition.items.length) return;
    state.activeEdition = edition;
    state.storyIndex = Math.max(0, Math.min(idx || 0, edition.items.length - 1));
    state.isOpen = true;
    state.isPaused = false;
    state.elapsedMs = 0;

    var el = ensureOverlay();
    el.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    renderCurrentStory();
    startStoryTimer();
  }

  function closeStoryViewer() {
    state.isOpen = false;
    stopStoryTimer();
    var el = document.getElementById('opdr-story-overlay');
    if (el) el.classList.remove('is-open');
    document.body.style.overflow = '';
    refreshSeenRings();
  }

  function prevStory() {
    if (!state.activeEdition) return;
    if (state.storyIndex > 0) {
      state.storyIndex -= 1;
    } else {
      state.storyIndex = 0;
    }
    state.elapsedMs = 0;
    renderCurrentStory();
  }

  function nextStory() {
    if (!state.activeEdition) return;
    if (state.storyIndex < state.activeEdition.items.length - 1) {
      state.storyIndex += 1;
      state.elapsedMs = 0;
      renderCurrentStory();
    } else {
      closeStoryViewer();
    }
  }

  function togglePause() {
    state.isPaused = !state.isPaused;
    var btn = document.getElementById('opdr-story-pause');
    if (btn) btn.textContent = state.isPaused ? '▶' : '⏸';
    if (!state.isPaused) {
      state.lastTick = performance.now();
    }
  }

  function renderCurrentStory() {
    var ed = state.activeEdition;
    var item = ed.items[state.storyIndex];
    var st = getCategoryStyle(item.category);
    markSeen(ed.dateIso, item.order);

    var stage = document.getElementById('opdr-story-stage');
    stage.style.background = st.bg;

    var barsEl = document.getElementById('opdr-story-bars');
    barsEl.innerHTML = ed.items.map(function (_, i) {
      var cls = i < state.storyIndex ? ' is-done' : '';
      return '<div class="opdr-story-bar' + cls + '"><div class="opdr-story-bar-fill" id="opdr-bar-fill-' + i + '"></div></div>';
    }).join('');

    document.getElementById('opdr-story-avatar').textContent = st.emoji;
    document.getElementById('opdr-story-sub').textContent = ed.dateLabel + ' · ' + (state.storyIndex + 1) + ' / ' + ed.items.length;
    document.getElementById('opdr-story-cat').textContent = st.emoji + ' ' + item.category;
    document.getElementById('opdr-story-title').textContent = item.order + '. ' + item.title;
    document.getElementById('opdr-story-summary').textContent = item.summary;

    var srcBtn = document.getElementById('opdr-story-source');
    if (item.sourceUrl) {
      srcBtn.style.display = 'flex';
      srcBtn.href = item.sourceUrl;
      srcBtn.textContent = '🔗 Haberin Kaynağına Git (' + item.sourceName + ') ↗';
    } else {
      srcBtn.style.display = 'none';
    }

    var pauseBtn = document.getElementById('opdr-story-pause');
    if (pauseBtn) pauseBtn.textContent = state.isPaused ? '▶' : '⏸';
  }

  function startStoryTimer() {
    stopStoryTimer();
    state.lastTick = performance.now();

    function tick(now) {
      if (!state.isOpen) return;
      if (!state.isPaused) {
        state.elapsedMs += Math.min(120, now - state.lastTick);
        var pct = Math.min(100, (state.elapsedMs / STORY_DURATION_MS) * 100);
        var fill = document.getElementById('opdr-bar-fill-' + state.storyIndex);
        if (fill) fill.style.width = pct + '%';
        if (state.elapsedMs >= STORY_DURATION_MS) {
          nextStory();
        }
      }
      state.lastTick = now;
      state.rafId = requestAnimationFrame(tick);
    }
    state.rafId = requestAnimationFrame(tick);
  }

  function stopStoryTimer() {
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
  }

  function refreshSeenRings() {
    if (!state.activeEdition) return;
    document.querySelectorAll('[data-story-idx]').forEach(function (btn) {
      var idx = parseInt(btn.getAttribute('data-story-idx'), 10);
      var item = state.activeEdition.items[idx];
      if (item && isSeen(state.activeEdition.dateIso, item.order)) {
        btn.classList.add('is-seen');
      }
    });
  }

  function shareCurrentStory() {
    if (!state.activeEdition) return;
    var item = state.activeEdition.items[state.storyIndex];
    var shareText = '📰 ' + item.title + '\n\n' + item.summary + '\n\nOnlinePDR Günlük Eğitim Gündemi: https://onlinepdr.com/gundem.html';
    if (navigator.share) {
      navigator.share({
        title: item.title,
        text: shareText,
        url: 'https://onlinepdr.com/gundem.html'
      }).catch(function () {});
    } else {
      window.open('https://wa.me/?text=' + encodeURIComponent(shareText), '_blank', 'noopener,noreferrer');
    }
  }

  // --------------------------------------------------------------------------
  // GUNDEM.HTML SAYFA MANTIĞI (Arşiv, Kategori Filtresi, Çift Onaylı Abonelik)
  // --------------------------------------------------------------------------
  function renderFullPage(feed) {
    var listEl = document.getElementById('gundem-cards-list');
    if (!listEl) return;

    var edition = state.activeEdition || feed.latest;
    if (!edition) {
      listEl.innerHTML = '<div class="alert alert-info">Henüz yayınlanmış günlük bülten bulunamadı.</div>';
      return;
    }

    // Arşiv tarih seçici
    var archiveBar = document.getElementById('gundem-archive-tabs');
    if (archiveBar && feed.archive && feed.archive.length) {
      archiveBar.innerHTML = feed.archive.map(function (ed) {
        var active = ed.dateIso === edition.dateIso ? ' active' : '';
        return '<button type="button" class="gundem-date-pill' + active + '" data-date-iso="' + escapeHtml(ed.dateIso) + '">📅 ' + escapeHtml(ed.dateLabel) + ' <span class="badge bg-light text-dark ms-1">' + ed.items.length + '</span></button>';
      }).join('');
      archiveBar.querySelectorAll('[data-date-iso]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var iso = btn.getAttribute('data-date-iso');
          var found = feed.archive.find(function (x) { return x.dateIso === iso; });
          if (found) {
            state.userPickedDate = true;
            state.activeEdition = found;
            state.selectedCategory = 'Tümü';
            var strip = document.getElementById('onlinepdr-gundem-status-strip');
            if (strip) renderStatusStrip(strip, found, true);
            renderFullPage(feed);
          }
        });
      });
    }

    // Kategori filtreleri
    var catsEl = document.getElementById('gundem-category-filters');
    if (catsEl) {
      var catSet = ['Tümü'];
      edition.items.forEach(function (it) {
        if (catSet.indexOf(it.category) === -1) catSet.push(it.category);
      });
      catsEl.innerHTML = catSet.map(function (cat) {
        var active = cat === state.selectedCategory ? ' active' : '';
        return '<button type="button" class="gundem-cat-btn' + active + '" data-cat="' + escapeHtml(cat) + '">' + escapeHtml(cat) + '</button>';
      }).join('');
      catsEl.querySelectorAll('[data-cat]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.selectedCategory = btn.getAttribute('data-cat');
          renderFullPage(feed);
        });
      });
    }

    // Filtrelenmiş haber kartları
    var q = normalizeTr(state.searchQuery);
    var filtered = edition.items.filter(function (it) {
      var catOk = state.selectedCategory === 'Tümü' || it.category === state.selectedCategory;
      var qOk = !q || normalizeTr(it.title + ' ' + it.summary + ' ' + it.category + ' ' + it.sourceName).indexOf(q) !== -1;
      return catOk && qOk;
    });

    if (!filtered.length) {
      listEl.innerHTML = '<div class="col-12"><div class="alert alert-light border text-center py-4">Aramanızla eşleşen başlık bulunamadı.</div></div>';
      return;
    }

    listEl.innerHTML = filtered.map(function (it) {
      var origIdx = edition.items.indexOf(it);
      var st = getCategoryStyle(it.category);
      var srcLink = it.sourceUrl
        ? '<a href="' + escapeHtml(it.sourceUrl) + '" target="_blank" rel="noopener noreferrer nofollow" class="gundem-source-link"><i class="bi bi-box-arrow-up-right me-1"></i>Kaynak: ' + escapeHtml(it.sourceName) + '</a>'
        : '<span class="text-muted small">Kaynak: ' + escapeHtml(it.sourceName) + '</span>';

      return (
        '<div class="col-md-6">' +
        '<article class="gundem-news-card h-100">' +
        '<div class="gundem-card-top">' +
        '<span class="gundem-card-cat" style="background:' + st.chipBg + ';color:' + st.chipColor + '">' + st.emoji + ' ' + escapeHtml(it.category) + '</span>' +
        '<span class="gundem-card-num">#' + it.order + '</span>' +
        '</div>' +
        '<h3 class="gundem-card-title">' + escapeHtml(it.title) + '</h3>' +
        '<p class="gundem-card-summary">' + escapeHtml(it.summary) + '</p>' +
        '<div class="gundem-card-foot">' +
        srcLink +
        '<button type="button" class="gundem-story-btn" data-open-story="' + origIdx + '"><i class="bi bi-play-circle"></i> Durumda Oku</button>' +
        '</div>' +
        '</article>' +
        '</div>'
      );
    }).join('');

    listEl.querySelectorAll('[data-open-story]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openStoryViewer(edition, parseInt(btn.getAttribute('data-open-story'), 10) || 0);
      });
    });
  }

  function initSubscribeForm() {
    var form = document.getElementById('gundem-subscribe-form');
    if (!form) return;
    var msgBox = document.getElementById('gundem-sub-feedback');
    var submitBtn = document.getElementById('gundem-sub-btn');

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var email = (form.querySelector('[name="email"]').value || '').trim();
      var name = (form.querySelector('[name="name"]').value || '').trim();
      var role = (form.querySelector('[name="role"]').value || '').trim();
      var website = (form.querySelector('[name="website"]').value || '').trim();
      var kvkk = form.querySelector('[name="kvkk"]').checked;

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        showFeedback(msgBox, 'danger', 'Lütfen geçerli bir e-posta adresi girin.');
        return;
      }
      if (!kvkk) {
        showFeedback(msgBox, 'warning', 'Lütfen KVKK ve günlük bülten onay kutusunu işaretleyin.');
        return;
      }

      if (!GUNDEM_API_URL) {
        showFeedback(
          msgBox,
          'info',
          'Otomatik abonelik sunucusu şu an kurulum aşamasında. Kurulum tamamlanır tamamlanmaz bu formdan tek tıkla abone olabilirsiniz; dilerseniz şimdiden bulten@onlinepdr.com adresine mail atarak listeye eklenebilirsiniz.'
        );
        return;
      }

      submitBtn.disabled = true;
      var oldLabel = submitBtn.innerHTML;
      submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Onay bağlantısı gönderiliyor...';

      fetch(GUNDEM_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'subscribe',
          email: email,
          name: name,
          role: role,
          kvkkConsent: true,
          website: website
        })
      })
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (res && res.ok) {
            showFeedback(msgBox, 'success', '✅ ' + (res.message || 'Onay e-postası gönderildi!'));
            form.reset();
          } else {
            showFeedback(msgBox, 'danger', (res && res.error) || 'Abonelik isteği tamamlanamadı.');
          }
        })
        .catch(function () {
          showFeedback(msgBox, 'danger', 'Bağlantı hatası oluştu. Lütfen birkaç saniye sonra tekrar deneyin.');
        })
        .finally(function () {
          submitBtn.disabled = false;
          submitBtn.innerHTML = oldLabel;
        });
    });
  }

  function handleUrlTokens() {
    var banner = document.getElementById('gundem-token-banner');
    if (!banner) return;
    var params = new URLSearchParams(window.location.search);
    var confirmTok = params.get('onay');
    var unsubTok = params.get('cikis');
    if (!confirmTok && !unsubTok) return;

    if (!GUNDEM_API_URL) {
      showFeedback(banner, 'info', 'Abonelik onay servisi henüz yapılandırılmadı.');
      return;
    }

    var action = confirmTok ? 'confirm' : 'unsubscribe';
    var token = confirmTok || unsubTok;
    showFeedback(banner, 'info', 'İşleminiz doğrulanıyor, lütfen bekleyin...');

    fetch(GUNDEM_API_URL + '?action=' + action + '&token=' + encodeURIComponent(token))
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (res && res.ok) {
          showFeedback(banner, 'success', (confirmTok ? '🎉 ' : '✅ ') + res.message);
        } else {
          showFeedback(banner, 'danger', (res && res.error) || 'İşlem tamamlanamadı.');
        }
      })
      .catch(function () {
        showFeedback(banner, 'danger', 'Doğrulama sırasında bağlantı hatası oluştu.');
      });
  }

  function showFeedback(el, type, text) {
    if (!el) return;
    el.className = 'alert alert-' + type + ' mt-3 mb-0';
    el.textContent = text;
    el.style.display = 'block';
  }

  // --------------------------------------------------------------------------
  // BAŞLATMA
  // --------------------------------------------------------------------------
  function boot() {
    var stripEl = document.getElementById('onlinepdr-gundem-status-strip');
    var isFullPage = Boolean(document.getElementById('gundem-cards-list'));

    if (isFullPage) {
      handleUrlTokens();
      initSubscribeForm();
      var searchInput = document.getElementById('gundem-search-input');
      if (searchInput) {
        searchInput.addEventListener('input', function () {
          state.searchQuery = searchInput.value || '';
          if (state.feed) renderFullPage(state.feed);
        });
      }
    }

    if (!stripEl && !isFullPage) return;

    loadFeedWithInstantPaint(function (feed) {
      if (!feed || !feed.latest) return;
      state.feed = feed;
      var keepDate = state.userPickedDate && state.activeEdition && state.activeEdition.dateIso;
      var matched = keepDate && (feed.archive || []).find(function (x) { return x.dateIso === keepDate; });
      state.activeEdition = matched || feed.latest;
      if (stripEl) renderStatusStrip(stripEl, state.activeEdition, isFullPage);
      if (isFullPage) renderFullPage(feed);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
