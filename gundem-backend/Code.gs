/**
 * ============================================================================
 * OnlinePDR Günlük Eğitim Gündemi — Otomatik Gmail → Web Durum + Brevo Bülten
 * ============================================================================
 * Hesap: onlinepdr42@gmail.com (veya bültenin düştüğü Gmail hesabı)
 * Gönderici: OnlinePDR Eğitim Gündemi <bulten@onlinepdr.com> (Brevo + Cloudflare SPF/DKIM)
 *
 * Görevleri:
 *  1. Gmail'e gelen "OnlinePDR Eğitim Gündemi" bültenini otomatik yakalar (10 dk tetikleyici).
 *  2. "OnlinePDR.com İçin Öne Çıkanlar" dahili not bölümünü OTOMATİK AYIKLAR (dışarıya çıkmaz).
 *  3. Google yönlendirme linklerini (google.com/url?q=...) gerçek kaynak URL'lerine temizler.
 *  4. Google E-Tablo'ya arşivler ve onlinepdr.com Durum/Hikaye okuyucusuna canlı JSON sunar.
 *  5. Brevo API ile Çift Onaylı (Double Opt-In) KVKK uyumlu abonelik & tek tıkla çıkış yönetir.
 *  6. Onaylı Brevo listesine günlük bülteni otomatik ve spama düşmeden gönderir.
 * ============================================================================
 */

var CONFIG_DEFAULTS = {
  SENDER_EMAIL: 'bulten@onlinepdr.com',
  SENDER_NAME: 'OnlinePDR Eğitim Gündemi',
  REPLY_TO_EMAIL: 'bulten@onlinepdr.com',
  SITE_URL: 'https://onlinepdr.com/gundem.html',
  GMAIL_QUERY: 'subject:"OnlinePDR Eğitim Gündemi" -subject:"[TEST]" -from:bulten@onlinepdr.com -label:OnlinePDR-Islendi newer_than:2d',
  GMAIL_LABEL: 'OnlinePDR-Islendi',
  AUTO_SEND_BREVO: 'false', // Test sonrası Script Özellikleri'nde 'true' yapın
  TEST_EMAIL: 'onlinepdr42@gmail.com',
  ARCHIVE_DAYS_LIMIT: '7',
  GITHUB_OWNER: 'abdullahyilmazpdr',
  GITHUB_REPO: 'OnlinePDRWeb',
  GITHUB_BRANCH: 'main',
  GITHUB_FILE_PATH: 'data/gundem.json'
};

var SHEETS = {
  EDITIONS: 'Yayinlar',
  ITEMS: 'Haberler',
  SUBSCRIBERS: 'Aboneler',
  LOGS: 'Log'
};

var CACHE_KEY_FEED = 'onlinepdr_gundem_feed_v1';

// ----------------------------------------------------------------------------
// 0. YAPILANDIRMA & YARDIMCILAR
// ----------------------------------------------------------------------------

function getCfg_(key) {
  var props = PropertiesService.getScriptProperties();
  var val = props.getProperty(key);
  if (val !== null && val !== undefined && String(val).trim() !== '') {
    return String(val).trim();
  }
  return CONFIG_DEFAULTS[key] || '';
}

function getSs_() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

function ensureSheets_() {
  var ss = getSs_();
  var defs = {};
  defs[SHEETS.EDITIONS] = [
    'dateIso', 'dateLabel', 'subject', 'msgId', 'itemCount',
    'brevoCampaignId', 'brevoStatus', 'processedAt'
  ];
  defs[SHEETS.ITEMS] = [
    'dateIso', 'dateLabel', 'order', 'category', 'title',
    'summary', 'sourceName', 'sourceUrl'
  ];
  defs[SHEETS.SUBSCRIBERS] = [
    'email', 'name', 'role', 'status', 'confirmToken',
    'unsubToken', 'kvkkConsentAt', 'confirmedAt', 'unsubscribedAt', 'brevoResult'
  ];
  defs[SHEETS.LOGS] = ['timestamp', 'event', 'detail'];

  Object.keys(defs).forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (!sh) {
      sh = ss.insertSheet(name);
      sh.appendRow(defs[name]);
      sh.setFrozenRows(1);
    }
  });
}

function logEvent_(event, detail) {
  try {
    ensureSheets_();
    var sh = getSs_().getSheetByName(SHEETS.LOGS);
    sh.appendRow([new Date().toISOString(), String(event), String(detail || '').slice(0, 1000)]);
  } catch (e) {
    Logger.log(event + ': ' + detail);
  }
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// ----------------------------------------------------------------------------
// 1. KURULUM & TETİKLEYİCİ YARDIMCI FONKSİYONLARI (Editörden 1 Kez Çalıştırın)
// ----------------------------------------------------------------------------

/**
 * İlk kurulumda veya güncellemede bir kez çalıştırın:
 * - Gerekli E-Tablo sekmelerini ve Gmail etiketini oluşturur.
 * - Varsa eski 10 dakikalık tetikleyiciyi siler; yerine günde yalnızca 1 kez
 *   bülten saatine uygun çalışan günlük tetikleyicileri (hafta içi 08:00, hafta sonu 11:00) kurar.
 * - Varsa eski [TEST] satırlarını ve tarih biçimlerini otomatik temizler.
 */
function ilkKurulumVeTetikleyiciKur() {
  ensureSheets_();
  getOrCreateLabel_(getCfg_('GMAIL_LABEL'));

  // Eski 10 dk ve günlük tetikleyicileri temizle
  var managed = { syncDailyDigest: true, syncWeekdayDigest: true, syncWeekendDigest: true };
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (managed[triggers[i].getHandlerFunction()]) {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }

  // Hafta içi 07:30 sonrası -> 08:00-09:00 arası (Cumartesi/Pazar atlar)
  ScriptApp.newTrigger('syncWeekdayDigest')
    .timeBased()
    .everyDays(1)
    .atHour(8)
    .inTimezone('Europe/Istanbul')
    .create();

  // Hafta sonu 10:30 sonrası -> 11:00-12:00 arası (hafta içi gecikme olursa da yedek yakalar)
  ScriptApp.newTrigger('syncWeekendDigest')
    .timeBased()
    .everyDays(1)
    .atHour(11)
    .inTimezone('Europe/Istanbul')
    .create();

  sheetTemizleVeYenile();
  logEvent_('SETUP', 'Günlük tetikleyiciler (hafta içi 08:00, hafta sonu 11:00) kuruldu ve tablo temizlendi.');
  Logger.log('Kurulum tamamlandı! Eski 10 dk tetikleyici kaldırıldı, günlük tetikleyiciler aktif.');
}

function syncWeekdayDigest() {
  var day = parseInt(Utilities.formatDate(new Date(), 'Europe/Istanbul', 'u'), 10); // 1=Pzt .. 7=Paz
  if (day >= 6) return; // Hafta sonu çalışma
  syncDailyDigest();
}

function syncWeekendDigest() {
  // Hafta sonu 10:30 mailini yakalar; hafta içi 08:00'da geciken mail olursa da yedek görevi görür
  syncDailyDigest();
}

/**
 * E-Tablodaki [TEST] yayınlarını, mükerrer satırları ve Date nesnesine dönüşmüş tarih hücrelerini temizler.
 */
function sheetTemizleVeYenile() {
  ensureSheets_();
  var ss = getSs_();
  var edSh = ss.getSheetByName(SHEETS.EDITIONS);
  var itSh = ss.getSheetByName(SHEETS.ITEMS);

  // Tarih sütunlarını düz metin (@) formatına sabitle
  edSh.getRange('A:B').setNumberFormat('@');
  itSh.getRange('A:B').setNumberFormat('@');

  // 1. Yayinlar sekmesini temizle
  var edLast = edSh.getLastRow();
  var validDates = {};
  if (edLast >= 2) {
    var edRows = edSh.getRange(2, 1, edLast - 1, 8).getValues();
    var keptEdByDate = {};
    for (var i = 0; i < edRows.length; i++) {
      var subj = String(edRows[i][2] || '');
      if (/^\s*(\[TEST\]|Re:|Fwd:|Ynt:|İlt:)/i.test(subj)) continue;
      var iso = normalizeCellDateIso_(edRows[i][0], edRows[i][7]);
      if (!iso) continue;
      var lbl = normalizeCellDateLabel_(edRows[i][1], iso, subj);
      edRows[i][0] = iso;
      edRows[i][1] = lbl;
      keptEdByDate[iso] = edRows[i];
      validDates[iso] = lbl;
    }
    edSh.getRange(2, 1, edLast - 1, 8).clearContent();
    var cleanEds = Object.keys(keptEdByDate).sort().map(function (k) { return keptEdByDate[k]; });
    if (cleanEds.length) {
      edSh.getRange(2, 1, cleanEds.length, 8).setValues(cleanEds);
    }
  }

  // 2. Haberler sekmesini temizle (tarih normalize + mükerrer / TEST kaynaklı genel satır temizliği)
  var itLast = itSh.getLastRow();
  if (itLast >= 2) {
    var itRows = itSh.getRange(2, 1, itLast - 1, 8).getValues();
    var seenKey = {};
    var cleanItems = [];
    for (var j = 0; j < itRows.length; j++) {
      var iso2 = normalizeCellDateIso_(itRows[j][0], '');
      if (!iso2 || !validDates[iso2]) continue;
      var cat = String(itRows[j][3] || '').trim();
      var title = String(itRows[j][4] || '').trim();
      if (!title) continue;
      // Eski [TEST] Brevo maili 'Eğitim Gündemi' varsayılan kategorisiyle başka güne sızdıysa atla
      var titleKey = title.toLowerCase();
      if (cat === 'Eğitim Gündemi' && seenKey['TITLE:' + titleKey]) continue;
      var dedupKey = iso2 + '|' + titleKey;
      if (seenKey[dedupKey]) continue;
      seenKey[dedupKey] = true;
      seenKey['TITLE:' + titleKey] = true;
      itRows[j][0] = iso2;
      itRows[j][1] = validDates[iso2];
      cleanItems.push(itRows[j]);
    }
    itSh.getRange(2, 1, itLast - 1, 8).clearContent();
    if (cleanItems.length) {
      itSh.getRange(2, 1, cleanItems.length, 8).setValues(cleanItems);
    }
  }

  CacheService.getScriptCache().remove(CACHE_KEY_FEED);
  // GITHUB_TOKEN tanımlıysa güncel temiz data/gundem.json'u GitHub'a otomatik pushla
  tryPushFeedToGithubIfConfigured_();
}

/**
 * GitHub otomatik push bağlantısını tek tıkla test etmek için çalıştırın.
 * Script Özellikleri (Script Properties) içinde GITHUB_TOKEN tanımlı olmalıdır.
 */
function testGithubPush() {
  ensureSheets_();
  var feed = buildFeedPayload_();
  if (!feed.latest) {
    throw new Error('E-Tabloda henüz yayın bulunamadı.');
  }
  var res = pushGundemJsonToGithub_(feed);
  Logger.log('GitHub otomatik push başarılı! Commit SHA: ' + (res && res.commit && res.commit.sha));
}

function tryPushFeedToGithubIfConfigured_() {
  var token = getCfg_('GITHUB_TOKEN');
  if (!token) return null;
  try {
    var feed = buildFeedPayload_();
    if (!feed.latest || !feed.latest.items || !feed.latest.items.length) return null;
    var res = pushGundemJsonToGithub_(feed);
    var sha = (res && res.commit && res.commit.sha) ? String(res.commit.sha).slice(0, 7) : 'ok';
    logEvent_('GITHUB_PUSH', feed.latest.dateIso + ' -> data/gundem.json pushlandı (' + sha + ')');
    return res;
  } catch (err) {
    logEvent_('GITHUB_PUSH_ERROR', String(err));
    return null;
  }
}

function pushGundemJsonToGithub_(feed) {
  var token = getCfg_('GITHUB_TOKEN');
  if (!token) {
    throw new Error('GITHUB_TOKEN Script Özellikleri içinde tanımlı değil.');
  }
  var owner = getCfg_('GITHUB_OWNER');
  var repo = getCfg_('GITHUB_REPO');
  var branch = getCfg_('GITHUB_BRANCH') || 'main';
  var filePath = getCfg_('GITHUB_FILE_PATH') || 'data/gundem.json';
  var apiUrl = 'https://api.github.com/repos/' + owner + '/' + repo + '/contents/' + filePath;

  var headers = {
    'Authorization': 'Bearer ' + token,
    'Accept': 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'OnlinePDR-Gundem-Bot'
  };

  // 1. Mevcut dosyanın SHA bilgisini al (güncelleme için zorunlu)
  var sha = '';
  var getRes = UrlFetchApp.fetch(apiUrl + '?ref=' + encodeURIComponent(branch), {
    method: 'get',
    headers: headers,
    muteHttpExceptions: true
  });
  if (getRes.getResponseCode() === 200) {
    var existing = JSON.parse(getRes.getContentText() || '{}');
    sha = existing.sha || '';
  }

  // 2. UTF-8 güvenli Base64 kodlama (Türkçe karakterler bozulmaz)
  var jsonStr = JSON.stringify(feed, null, 2) + '\n';
  var b64 = Utilities.base64Encode(jsonStr, Utilities.Charset.UTF_8);

  var label = (feed.latest && feed.latest.dateLabel) ? feed.latest.dateLabel : new Date().toISOString().slice(0, 10);
  var payload = {
    message: 'chore(gundem): otomatik gunluk egitim gundemi (' + label + ')',
    content: b64,
    branch: branch
  };
  if (sha) payload.sha = sha;

  var putRes = UrlFetchApp.fetch(apiUrl, {
    method: 'put',
    contentType: 'application/json',
    headers: headers,
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });
  var code = putRes.getResponseCode();
  var text = putRes.getContentText() || '{}';
  if (code < 200 || code >= 300) {
    throw new Error('GitHub HTTP ' + code + ': ' + text.slice(0, 300));
  }
  return JSON.parse(text);
}

/**
 * Sadece gelen son maili ayrıştırıp loglarda ve E-Tabloda görmek için (abonelere mail ATMAZ).
 */
function testSonMailiAyristirVeKaydet() {
  ensureSheets_();
  var threads = GmailApp.search('subject:"OnlinePDR Eğitim Gündemi"', 0, 1);
  if (!threads.length) {
    Logger.log('Eşleşen e-posta bulunamadı.');
    return;
  }
  var msgs = threads[0].getMessages();
  var msg = msgs[msgs.length - 1];
  var edition = parseDigestEmail_(msg.getSubject(), msg.getBody(), msg.getPlainBody(), msg.getDate(), msg.getId());
  Logger.log('Ayrıştırılan haber sayısı: ' + edition.items.length);
  Logger.log(JSON.stringify(edition, null, 2));
  saveEditionToSheet_(edition, '', 'TEST_ONLY');
  CacheService.getScriptCache().remove(CACHE_KEY_FEED);
  Logger.log('E-Tabloya kaydedildi ve web JSON önbelleği yenilendi.');
}

/**
 * Son yayını Brevo üzerinden YALNIZCA TEST_EMAIL adresine test olarak gönderir.
 */
function testSadeceBanaBrevoGonder() {
  ensureSheets_();
  var feed = buildFeedPayload_();
  if (!feed.latest || !feed.latest.items || !feed.latest.items.length) {
    throw new Error('Önce testSonMailiAyristirVeKaydet() çalıştırın veya E-Tabloda bir yayın olsun.');
  }
  var testEmail = getCfg_('TEST_EMAIL');
  var html = buildNewsletterHtml_(feed.latest, getCfg_('SITE_URL') + '?cikis=TEST_ORNEK');
  sendBrevoTransactional_(
    testEmail,
    'OnlinePDR Test',
    '[TEST] ' + feed.latest.subject,
    html
  );
  logEvent_('TEST_SEND', 'Brevo test maili gönderildi -> ' + testEmail);
  Logger.log('Test maili gönderildi: ' + testEmail);
}

// ----------------------------------------------------------------------------
// 2. OTOMATİK GMAIL TARAMA, BREVO DAĞITIM & GITHUB AUTO-PUSH (Günlük Tetikleyici)
// ----------------------------------------------------------------------------

function syncDailyDigest() {
  ensureSheets_();
  var query = getCfg_('GMAIL_QUERY');
  var labelName = getCfg_('GMAIL_LABEL');
  var label = getOrCreateLabel_(labelName);

  var threads = GmailApp.search(query, 0, 5);
  if (!threads || !threads.length) {
    return;
  }

  var existingMsgIds = getExistingMsgIds_();
  var autoSend = getCfg_('AUTO_SEND_BREVO').toLowerCase() === 'true';
  var anyNewSaved = false;

  for (var t = threads.length - 1; t >= 0; t--) {
    var thread = threads[t];
    var messages = thread.getMessages();
    var processedAny = false;

    for (var m = 0; m < messages.length; m++) {
      var msg = messages[m];
      var msgId = msg.getId();
      if (existingMsgIds[msgId]) {
        processedAny = true;
        continue;
      }

      var subject = msg.getSubject() || '';
      var fromAddr = String(msg.getFrom() || '').toLowerCase();
      if (subject.toLowerCase().indexOf('onlinepdr') === -1) {
        continue;
      }
      if (/^\s*(\[TEST\]|Re:|Fwd:|Ynt:|İlt:)/i.test(subject)) {
        continue;
      }
      if (fromAddr.indexOf('bulten@onlinepdr.com') !== -1) {
        continue;
      }

      var edition = parseDigestEmail_(subject, msg.getBody(), msg.getPlainBody(), msg.getDate(), msgId);
      if (!edition.items || edition.items.length === 0) {
        logEvent_('PARSE_EMPTY', 'Haber ayrıştırılamadı: ' + subject);
        continue;
      }

      var campaignId = '';
      var brevoStatus = 'SAVED_ONLY';

      if (autoSend) {
        try {
          var res = sendBrevoDailyCampaign_(edition);
          campaignId = String(res.campaignId || '');
          brevoStatus = res.status || 'SENT';
          logEvent_('BREVO_CAMPAIGN', edition.dateIso + ' -> ' + brevoStatus + ' (ID: ' + campaignId + ')');
        } catch (err) {
          brevoStatus = 'ERROR: ' + String(err).slice(0, 180);
          logEvent_('BREVO_ERROR', String(err));
        }
      }

      saveEditionToSheet_(edition, campaignId, brevoStatus);
      existingMsgIds[msgId] = true;
      processedAny = true;
      anyNewSaved = true;
    }

    if (processedAny) {
      thread.addLabel(label);
    }
  }

  CacheService.getScriptCache().remove(CACHE_KEY_FEED);
  if (anyNewSaved) {
    tryPushFeedToGithubIfConfigured_();
  }
}

function getOrCreateLabel_(name) {
  return GmailApp.getUserLabelByName(name) || GmailApp.createLabel(name);
}

function getExistingMsgIds_() {
  var sh = getSs_().getSheetByName(SHEETS.EDITIONS);
  var lastRow = sh.getLastRow();
  var map = {};
  if (lastRow < 2) return map;
  var vals = sh.getRange(2, 4, lastRow - 1, 1).getValues();
  for (var i = 0; i < vals.length; i++) {
    if (vals[i][0]) map[String(vals[i][0])] = true;
  }
  return map;
}

// ----------------------------------------------------------------------------
// 3. E-POSTA AYRIŞTIRICI (HTML + Düz Metin, Dahili Not Temizleyici, URL Çözücü)
// ----------------------------------------------------------------------------

function parseDigestEmail_(subject, htmlBody, plainBody, msgDate, msgId) {
  var tz = 'Europe/Istanbul';
  var dateObj = msgDate || new Date();
  var dateIso = Utilities.formatDate(dateObj, tz, 'yyyy-MM-dd');
  var publishedAt = Utilities.formatDate(dateObj, tz, "yyyy-MM-dd'T'HH:mm:ssXXX");

  var dateLabel = '';
  var subMatch = String(subject || '').match(/\|\s*(.+)$/);
  if (subMatch && subMatch[1]) {
    dateLabel = subMatch[1].trim();
  } else {
    dateLabel = formatTurkishDate_(dateObj);
  }

  var items = parseItemsFromHtml_(htmlBody || '');
  if (!items.length && plainBody) {
    items = parseItemsFromPlainText_(plainBody);
  }

  return {
    dateIso: dateIso,
    dateLabel: dateLabel,
    subject: String(subject || ('OnlinePDR Eğitim Gündemi | ' + dateLabel)).trim(),
    msgId: String(msgId || ''),
    publishedAt: publishedAt,
    items: items
  };
}

/**
 * HTML gövdeden <h3>...</h3> + <p>...</p> + <p>Kaynak: <a>...</a></p> yapısını ayırır.
 * "OnlinePDR.com İçin Öne Çıkanlar" dahili editör bölümünü KESİNLİKLE dışarıda bırakır.
 */
function parseItemsFromHtml_(html) {
  if (!html) return [];
  var clean = String(html);

  // Dahili editör notu bölümünü kes (yayınlanmaz!)
  clean = clean.replace(/<h[1-4][^>]*>[^<]*OnlinePDR\.com\s*[İI]çin\s*Öne\s*Çıkanlar[\s\S]*$/i, '');
  clean = clean.replace(/OnlinePDR\.com\s*[İI]çin\s*Öne\s*Çıkanlar[\s\S]*$/i, '');

  var items = [];
  var h3Regex = /<h3[^>]*>([\s\S]*?)<\/h3>([\s\S]*?)(?=<h3[^>]*>|<h2[^>]*>|$)/gi;
  var match;

  while ((match = h3Regex.exec(clean)) !== null) {
    var rawHeading = decodeHtmlEntities_(stripTags_(match[1])).replace(/\s+/g, ' ').trim();
    var blockHtml = match[2] || '';

    var parsedHead = splitHeading_(rawHeading, items.length + 1);
    if (!parsedHead.title) continue;

    var pMatches = blockHtml.match(/<p[^>]*>[\s\S]*?<\/p>/gi) || [];
    var summaryParts = [];
    var sourceName = '';
    var sourceUrl = '';

    for (var i = 0; i < pMatches.length; i++) {
      var pHtml = pMatches[i];
      var pText = decodeHtmlEntities_(stripTags_(pHtml)).replace(/\s+/g, ' ').trim();
      if (!pText) continue;

      if (/^Kaynak\s*:/i.test(pText)) {
        var aMatch = pHtml.match(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
        if (aMatch) {
          sourceUrl = unwrapSafeUrl_(decodeHtmlEntities_(aMatch[1]));
          sourceName = decodeHtmlEntities_(stripTags_(aMatch[2])).replace(/\s+/g, ' ').trim();
        } else {
          sourceName = pText.replace(/^Kaynak\s*:\s*/i, '').trim();
        }
      } else {
        summaryParts.push(pText);
      }
    }

    var summary = summaryParts.join(' ').replace(/\s+/g, ' ').trim();
    if (!summary) continue;

    // 5846 FSEK telif güvenliği: özetin kısa basın özeti sınırında kalmasını garantile
    if (summary.length > 480) {
      summary = summary.slice(0, 477).trim() + '...';
    }

    items.push({
      order: parsedHead.order,
      category: parsedHead.category,
      title: parsedHead.title,
      summary: summary,
      sourceName: sourceName || extractHostLabel_(sourceUrl) || 'Resmî Kaynak',
      sourceUrl: sourceUrl
    });
  }

  return items;
}

function parseItemsFromPlainText_(plain) {
  if (!plain) return [];
  var text = String(plain).replace(/\r\n/g, '\n');
  text = text.replace(/OnlinePDR\.com\s*[İI]çin\s*Öne\s*Çıkanlar[\s\S]*$/i, '');

  var lines = text.split('\n');
  var items = [];
  var cur = null;

  for (var i = 0; i < lines.length; i++) {
    var line = lines[i].trim();
    if (!line) continue;

    if (/^\d+\.\s*\[[^\]]+\]\s*.+/.test(line)) {
      if (cur && cur.summary) items.push(cur);
      var head = splitHeading_(line, items.length + 1);
      cur = {
        order: head.order,
        category: head.category,
        title: head.title,
        summary: '',
        sourceName: '',
        sourceUrl: ''
      };
    } else if (cur) {
      if (/^Kaynak\s*:/i.test(line)) {
        var mdLink = line.match(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/i);
        var urlOnly = line.match(/(https?:\/\/\S+)/i);
        if (mdLink) {
          cur.sourceName = mdLink[1].trim();
          cur.sourceUrl = unwrapSafeUrl_(mdLink[2].trim());
        } else if (urlOnly) {
          cur.sourceUrl = unwrapSafeUrl_(urlOnly[1].replace(/[)>.,]+$/, ''));
          cur.sourceName = line.replace(/^Kaynak\s*:\s*/i, '').replace(urlOnly[0], '').replace(/[()\[\]]/g, '').trim() || extractHostLabel_(cur.sourceUrl);
        } else {
          cur.sourceName = line.replace(/^Kaynak\s*:\s*/i, '').trim();
        }
      } else {
        var cleanLine = line.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1');
        cur.summary = (cur.summary ? cur.summary + ' ' : '') + cleanLine;
      }
    }
  }
  if (cur && cur.summary) items.push(cur);
  return items;
}

function splitHeading_(raw, fallbackOrder) {
  var m = String(raw || '').match(/^(\d+)\.\s*\[([^\]]+)\]\s*(.+)$/);
  if (m) {
    return {
      order: parseInt(m[1], 10) || fallbackOrder,
      category: m[2].trim(),
      title: m[3].trim()
    };
  }
  var m2 = String(raw || '').match(/^(\d+)\.\s*(.+)$/);
  if (m2) {
    return {
      order: parseInt(m2[1], 10) || fallbackOrder,
      category: 'Eğitim Gündemi',
      title: m2[2].trim()
    };
  }
  return { order: fallbackOrder, category: 'Eğitim Gündemi', title: String(raw || '').trim() };
}

function unwrapSafeUrl_(url) {
  var u = String(url || '').trim();
  for (var step = 0; step < 3; step++) {
    var m = u.match(/^https?:\/\/(?:www\.)?google\.com\/url\?(?:[^#]*&)?(?:q|url)=([^&]+)/i);
    if (!m) break;
    try {
      u = decodeURIComponent(m[1]);
    } catch (e) {
      break;
    }
  }
  if (!/^https?:\/\//i.test(u)) return '';
  return u;
}

function extractHostLabel_(url) {
  var m = String(url || '').match(/^https?:\/\/(?:www\.)?([^\/?#]+)/i);
  return m ? m[1] : '';
}

function stripTags_(html) {
  return String(html || '').replace(/<[^>]+>/g, ' ');
}

function decodeHtmlEntities_(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(parseInt(n, 10)); });
}

function formatTurkishDate_(d) {
  var months = [
    'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
    'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
  ];
  var day = parseInt(Utilities.formatDate(d, 'Europe/Istanbul', 'd'), 10);
  var mon = parseInt(Utilities.formatDate(d, 'Europe/Istanbul', 'M'), 10) - 1;
  var yr = Utilities.formatDate(d, 'Europe/Istanbul', 'yyyy');
  return day + ' ' + (months[mon] || '') + ' ' + yr;
}

function normalizeCellDateIso_(val, fallbackIso) {
  if (val instanceof Date && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, 'Europe/Istanbul', 'yyyy-MM-dd');
  }
  var s = String(val || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  var parsed = new Date(s);
  if (s && !isNaN(parsed.getTime())) {
    return Utilities.formatDate(parsed, 'Europe/Istanbul', 'yyyy-MM-dd');
  }
  var fb = String(fallbackIso || '').match(/^(\d{4}-\d{2}-\d{2})/);
  return fb ? fb[1] : '';
}

function normalizeCellDateLabel_(val, dateIso, subject) {
  var subMatch = String(subject || '').match(/\|\s*(.+)$/);
  if (subMatch && subMatch[1]) {
    return subMatch[1].trim();
  }
  if (val instanceof Date && !isNaN(val.getTime())) {
    return formatTurkishDate_(val);
  }
  var s = String(val || '').trim();
  if (s && !/GMT|^\w{3}\s+\w{3}\s+\d{2}/i.test(s)) {
    return s;
  }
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

// ----------------------------------------------------------------------------
// 4. GOOGLE E-TABLO KAYIT & CANLI JSON FEED OLUŞTURMA
// ----------------------------------------------------------------------------

function saveEditionToSheet_(edition, campaignId, brevoStatus) {
  var ss = getSs_();
  var edSh = ss.getSheetByName(SHEETS.EDITIONS);
  var itSh = ss.getSheetByName(SHEETS.ITEMS);

  // Tarih sütunlarını metin formatında tut (Google Sheets Date dönüşümünü önler)
  edSh.getRange('A:B').setNumberFormat('@');
  itSh.getRange('A:B').setNumberFormat('@');

  // Aynı günün eski satırlarını güncelle (mükerrer gün kaydı olmasın)
  deleteRowsByDateIso_(edSh, edition.dateIso);
  deleteRowsByDateIso_(itSh, edition.dateIso);

  var nextEdRow = edSh.getLastRow() + 1;
  edSh.getRange(nextEdRow, 1, 1, 8).setValues([[
    String(edition.dateIso),
    String(edition.dateLabel),
    edition.subject,
    edition.msgId,
    edition.items.length,
    campaignId,
    brevoStatus,
    edition.publishedAt
  ]]);

  var rows = [];
  for (var i = 0; i < edition.items.length; i++) {
    var it = edition.items[i];
    rows.push([
      String(edition.dateIso),
      String(edition.dateLabel),
      it.order,
      it.category,
      it.title,
      it.summary,
      it.sourceName,
      it.sourceUrl
    ]);
  }
  if (rows.length) {
    itSh.getRange(itSh.getLastRow() + 1, 1, rows.length, 8).setValues(rows);
  }
}

function deleteRowsByDateIso_(sheet, dateIso) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return;
  var vals = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (var r = vals.length - 1; r >= 0; r--) {
    if (normalizeCellDateIso_(vals[r][0], '') === String(dateIso)) {
      sheet.deleteRow(r + 2);
    }
  }
}

function buildFeedPayload_() {
  ensureSheets_();
  var ss = getSs_();
  var edSh = ss.getSheetByName(SHEETS.EDITIONS);
  var itSh = ss.getSheetByName(SHEETS.ITEMS);

  var edRows = edSh.getLastRow() >= 2 ? edSh.getRange(2, 1, edSh.getLastRow() - 1, 8).getValues() : [];
  var itRows = itSh.getLastRow() >= 2 ? itSh.getRange(2, 1, itSh.getLastRow() - 1, 8).getValues() : [];

  var itemsByDate = {};
  var seenPerDate = {};
  for (var i = 0; i < itRows.length; i++) {
    var dIso = normalizeCellDateIso_(itRows[i][0], '');
    if (!dIso) continue;
    var title = String(itRows[i][4] || '').trim();
    if (!title) continue;
    var dedup = dIso + '|' + title.toLowerCase();
    if (seenPerDate[dedup]) continue;
    seenPerDate[dedup] = true;
    if (!itemsByDate[dIso]) itemsByDate[dIso] = [];
    itemsByDate[dIso].push({
      order: Number(itRows[i][2]) || (itemsByDate[dIso].length + 1),
      category: String(itRows[i][3] || 'Eğitim'),
      title: title,
      summary: String(itRows[i][5] || ''),
      sourceName: String(itRows[i][6] || ''),
      sourceUrl: String(itRows[i][7] || '')
    });
  }

  var editionsByDate = {};
  for (var j = 0; j < edRows.length; j++) {
    var subj = String(edRows[j][2] || '');
    if (/^\s*(\[TEST\]|Re:|Fwd:|Ynt:|İlt:)/i.test(subj)) continue;
    var iso = normalizeCellDateIso_(edRows[j][0], edRows[j][7]);
    if (!iso || !itemsByDate[iso] || !itemsByDate[iso].length) continue;
    var lbl = normalizeCellDateLabel_(edRows[j][1], iso, subj);
    itemsByDate[iso].sort(function (a, b) { return a.order - b.order; });
    editionsByDate[iso] = {
      dateIso: iso,
      dateLabel: lbl,
      subject: subj || ('OnlinePDR Eğitim Gündemi | ' + lbl),
      publishedAt: String(edRows[j][7] || ''),
      items: itemsByDate[iso]
    };
  }

  var editions = Object.keys(editionsByDate).map(function (k) { return editionsByDate[k]; });
  editions.sort(function (a, b) {
    return a.dateIso < b.dateIso ? 1 : (a.dateIso > b.dateIso ? -1 : 0);
  });

  var limit = parseInt(getCfg_('ARCHIVE_DAYS_LIMIT'), 10) || 7;
  var sliced = editions.slice(0, limit);
  var availableDates = editions.map(function (ed) {
    return {
      dateIso: ed.dateIso,
      dateLabel: ed.dateLabel,
      itemCount: ed.items.length
    };
  });

  return {
    ok: true,
    updatedAt: new Date().toISOString(),
    schedule: 'Hafta içi 07:30 · Hafta sonu 10:30',
    totalDays: editions.length,
    latest: sliced.length ? sliced[0] : null,
    archive: sliced,
    availableDates: availableDates
  };
}

/**
 * Tek bir geçmiş günün (YYYY-MM-DD) tüm haber kartlarını isteğe bağlı (on-demand) döndürür.
 * Böylece 365+ günlük arşiv olsa bile ana yükleme hafif kalır, eski gün seçilince anında gelir.
 */
function buildSingleDayPayload_(targetIso) {
  var iso = String(targetIso || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return { ok: false, error: 'Geçersiz tarih formatı (YYYY-MM-DD bekleniyor).' };
  }
  ensureSheets_();
  var ss = getSs_();
  var edSh = ss.getSheetByName(SHEETS.EDITIONS);
  var itSh = ss.getSheetByName(SHEETS.ITEMS);

  var edRows = edSh.getLastRow() >= 2 ? edSh.getRange(2, 1, edSh.getLastRow() - 1, 8).getValues() : [];
  var itRows = itSh.getLastRow() >= 2 ? itSh.getRange(2, 1, itSh.getLastRow() - 1, 8).getValues() : [];

  var meta = null;
  for (var j = 0; j < edRows.length; j++) {
    var subj = String(edRows[j][2] || '');
    if (/^\s*(\[TEST\]|Re:|Fwd:|Ynt:|İlt:)/i.test(subj)) continue;
    if (normalizeCellDateIso_(edRows[j][0], edRows[j][7]) === iso) {
      meta = {
        dateIso: iso,
        dateLabel: normalizeCellDateLabel_(edRows[j][1], iso, subj),
        subject: subj || ('OnlinePDR Eğitim Gündemi | ' + normalizeCellDateLabel_(edRows[j][1], iso, subj)),
        publishedAt: String(edRows[j][7] || '')
      };
    }
  }

  var items = [];
  var seen = {};
  for (var i = 0; i < itRows.length; i++) {
    if (normalizeCellDateIso_(itRows[i][0], '') !== iso) continue;
    var title = String(itRows[i][4] || '').trim();
    if (!title) continue;
    var k = title.toLowerCase();
    if (seen[k]) continue;
    seen[k] = true;
    items.push({
      order: Number(itRows[i][2]) || (items.length + 1),
      category: String(itRows[i][3] || 'Eğitim'),
      title: title,
      summary: String(itRows[i][5] || ''),
      sourceName: String(itRows[i][6] || ''),
      sourceUrl: String(itRows[i][7] || '')
    });
  }

  if (!items.length) {
    return { ok: false, error: 'Bu tarihe ait bülten bulunamadı.' };
  }
  items.sort(function (a, b) { return a.order - b.order; });

  var fallbackLabel = normalizeCellDateLabel_('', iso, '');
  return {
    ok: true,
    edition: {
      dateIso: iso,
      dateLabel: meta ? meta.dateLabel : fallbackLabel,
      subject: meta ? meta.subject : ('OnlinePDR Eğitim Gündemi | ' + fallbackLabel),
      publishedAt: meta ? meta.publishedAt : '',
      items: items
    }
  };
}

// ----------------------------------------------------------------------------
// 5. BREVO API ENTEGRASYONU (Günlük Kampanya + Çift Onay + Tek Tıkla Çıkış)
// ----------------------------------------------------------------------------

function brevoFetch_(path, method, payload) {
  var apiKey = getCfg_('BREVO_API_KEY');
  if (!apiKey) {
    throw new Error('BREVO_API_KEY Script Özellikleri (Script Properties) içinde tanımlı değil.');
  }
  var opts = {
    method: method || 'POST',
    contentType: 'application/json',
    headers: {
      'api-key': apiKey,
      'accept': 'application/json'
    },
    muteHttpExceptions: true
  };
  if (payload) {
    opts.payload = JSON.stringify(payload);
  }
  var res = UrlFetchApp.fetch('https://api.brevo.com/v3' + path, opts);
  var code = res.getResponseCode();
  var text = res.getContentText() || '{}';
  var data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    data = { raw: text };
  }
  if (code < 200 || code >= 300) {
    throw new Error('Brevo HTTP ' + code + ': ' + text.slice(0, 300));
  }
  return data;
}

function sendBrevoTransactional_(toEmail, toName, subject, htmlContent) {
  return brevoFetch_('/smtp/email', 'POST', {
    sender: {
      name: getCfg_('SENDER_NAME'),
      email: getCfg_('SENDER_EMAIL')
    },
    replyTo: {
      name: getCfg_('SENDER_NAME'),
      email: getCfg_('REPLY_TO_EMAIL')
    },
    to: [{ email: toEmail, name: toName || toEmail }],
    subject: subject,
    htmlContent: htmlContent
  });
}

function sendBrevoDailyCampaign_(edition) {
  var listId = parseInt(getCfg_('BREVO_LIST_ID'), 10);
  if (!listId) {
    throw new Error('BREVO_LIST_ID Script Özellikleri içinde tanımlı değil.');
  }
  var htmlContent = buildNewsletterHtml_(edition, '{{ unsubscribe }}');

  var created = brevoFetch_('/emailCampaigns', 'POST', {
    name: 'OnlinePDR Gündem ' + edition.dateIso,
    subject: edition.subject,
    sender: {
      name: getCfg_('SENDER_NAME'),
      email: getCfg_('SENDER_EMAIL')
    },
    replyTo: getCfg_('REPLY_TO_EMAIL'),
    type: 'classic',
    htmlContent: htmlContent,
    recipients: {
      listIds: [listId]
    }
  });

  if (!created || !created.id) {
    throw new Error('Brevo kampanya ID alınamadı.');
  }

  brevoFetch_('/emailCampaigns/' + created.id + '/sendNow', 'POST', {});
  return { campaignId: created.id, status: 'SENT' };
}

function addConfirmedContactToBrevo_(email, name, role) {
  var listId = parseInt(getCfg_('BREVO_LIST_ID'), 10);
  if (!listId) {
    throw new Error('BREVO_LIST_ID tanımlı değil.');
  }
  return brevoFetch_('/contacts', 'POST', {
    email: email,
    attributes: {
      FIRSTNAME: name || '',
      ROLE: role || ''
    },
    listIds: [listId],
    updateEnabled: true
  });
}

function removeContactFromBrevoList_(email) {
  var listId = parseInt(getCfg_('BREVO_LIST_ID'), 10);
  if (!listId) return;
  try {
    brevoFetch_('/contacts/lists/' + listId + '/emails/remove', 'POST', {
      emails: [email]
    });
  } catch (e) {
    logEvent_('BREVO_REMOVE_WARN', email + ' -> ' + String(e));
  }
}

// ----------------------------------------------------------------------------
// 6. WEB UYGULAMASI HTTP UÇ NOKTALARI (doGet & doPost)
// ----------------------------------------------------------------------------

function doGet(e) {
  var params = (e && e.parameter) || {};
  var action = String(params.action || 'feed').toLowerCase();

  try {
    if (action === 'feed') {
      var cache = CacheService.getScriptCache();
      var cached = cache.get(CACHE_KEY_FEED);
      if (cached && params.nocache !== '1') {
        return ContentService.createTextOutput(cached).setMimeType(ContentService.MimeType.JSON);
      }
      var payload = buildFeedPayload_();
      var serialized = JSON.stringify(payload);
      if (serialized.length < 95000) {
        cache.put(CACHE_KEY_FEED, serialized, 300); // 5 dk önbellek
      }
      return ContentService.createTextOutput(serialized).setMimeType(ContentService.MimeType.JSON);
    }

    if (action === 'day') {
      var reqDate = String(params.date || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(reqDate)) {
        return jsonOut_({ ok: false, error: 'Geçersiz tarih parametresi.' });
      }
      var dayCache = CacheService.getScriptCache();
      var dayKey = 'onlinepdr_gundem_day_' + reqDate;
      var cachedDay = dayCache.get(dayKey);
      if (cachedDay && params.nocache !== '1') {
        return ContentService.createTextOutput(cachedDay).setMimeType(ContentService.MimeType.JSON);
      }
      var dayPayload = buildSingleDayPayload_(reqDate);
      var daySerialized = JSON.stringify(dayPayload);
      if (dayPayload.ok && daySerialized.length < 95000) {
        dayCache.put(dayKey, daySerialized, 3600); // Geçmiş gün 1 saat önbellekte
      }
      return ContentService.createTextOutput(daySerialized).setMimeType(ContentService.MimeType.JSON);
    }

    if (action === 'confirm') {
      return jsonOut_(handleConfirm_(params.token));
    }

    if (action === 'unsubscribe') {
      return jsonOut_(handleUnsubscribe_(params.token, params.email));
    }

    return jsonOut_({ ok: false, error: 'Geçersiz işlem.' });
  } catch (err) {
    logEvent_('GET_ERR', String(err));
    return jsonOut_({ ok: false, error: 'İşlem sırasında bir hata oluştu.' });
  }
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var body = JSON.parse(raw);
    var action = String(body.action || 'subscribe').toLowerCase();

    if (action === 'subscribe') {
      return jsonOut_(handleSubscribe_(body));
    }
    if (action === 'unsubscribe') {
      return jsonOut_(handleUnsubscribe_(body.token, body.email));
    }

    return jsonOut_({ ok: false, error: 'Geçersiz istek.' });
  } catch (err) {
    logEvent_('POST_ERR', String(err));
    return jsonOut_({ ok: false, error: 'İstek işlenemedi. Lütfen tekrar deneyin.' });
  }
}

function handleSubscribe_(body) {
  // Honeypot anti-spam kontrolü
  if (body.website && String(body.website).trim() !== '') {
    return { ok: true, message: 'Onay bağlantısı e-posta adresinize gönderildi.' };
  }

  var email = String(body.email || '').trim().toLowerCase();
  var name = String(body.name || '').trim().slice(0, 60);
  var role = String(body.role || '').trim().slice(0, 40);
  var kvkkConsent = body.kvkkConsent === true;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return { ok: false, error: 'Lütfen geçerli bir e-posta adresi girin.' };
  }
  if (!kvkkConsent) {
    return { ok: false, error: 'Devam etmek için KVKK ve bülten onay kutusunu işaretlemelisiniz.' };
  }

  // Hız sınırı (aynı adrese 3 dk içinde tekrar mail gönderimini engelle)
  var cache = CacheService.getScriptCache();
  var rateKey = 'sub_rate_' + Utilities.base64EncodeWebSafe(email).slice(0, 60);
  if (cache.get(rateKey)) {
    return { ok: false, error: 'Bu e-posta adresine az önce onay bağlantısı gönderildi. Lütfen gelen kutunuzu (ve gereksiz/spam klasörünü) kontrol edin.' };
  }

  ensureSheets_();
  var sh = getSs_().getSheetByName(SHEETS.SUBSCRIBERS);
  var rowIdx = findSubscriberRow_(sh, email);
  var nowIso = new Date().toISOString();
  var confirmToken = Utilities.getUuid().replace(/-/g, '');
  var unsubToken = Utilities.getUuid().replace(/-/g, '');

  if (rowIdx > 0) {
    var existingStatus = String(sh.getRange(rowIdx, 4).getValue());
    if (existingStatus === 'CONFIRMED') {
      return { ok: true, alreadySubscribed: true, message: 'Bu e-posta adresi zaten günlük eğitim gündemine abone!' };
    }
    sh.getRange(rowIdx, 2, 1, 6).setValues([[name, role, 'PENDING', confirmToken, unsubToken, nowIso]]);
  } else {
    sh.appendRow([email, name, role, 'PENDING', confirmToken, unsubToken, nowIso, '', '', '']);
  }

  var confirmUrl = getCfg_('SITE_URL') + '?onay=' + encodeURIComponent(confirmToken);
  var html = buildConfirmEmailHtml_(name, confirmUrl);

  sendBrevoTransactional_(
    email,
    name || email,
    'OnlinePDR Eğitim Gündemi — E-Posta Aboneliğinizi Onaylayın',
    html
  );

  cache.put(rateKey, '1', 180);
  logEvent_('SUBSCRIBE_PENDING', email);

  return {
    ok: true,
    message: 'Onay e-postası gönderildi! Gelen kutunuzdaki (veya gereksiz klasöründeki) "Aboneliğimi Onayla" düğmesine tıkladığınızda günlük bülteniniz aktifleşecektir.'
  };
}

function handleConfirm_(token) {
  var tok = String(token || '').trim();
  if (!tok || tok.length < 16) {
    return { ok: false, error: 'Geçersiz veya eksik onay bağlantısı.' };
  }
  ensureSheets_();
  var sh = getSs_().getSheetByName(SHEETS.SUBSCRIBERS);
  var lastRow = sh.getLastRow();
  if (lastRow < 2) return { ok: false, error: 'Onay kaydı bulunamadı.' };

  var data = sh.getRange(2, 1, lastRow - 1, 10).getValues();
  for (var i = 0; i < data.length; i++) {
    if (String(data[i][4]) === tok) {
      var email = String(data[i][0]);
      var name = String(data[i][1]);
      var role = String(data[i][2]);
      var rowNum = i + 2;

      var brevoRes = addConfirmedContactToBrevo_(email, name, role);
      sh.getRange(rowNum, 4).setValue('CONFIRMED');
      sh.getRange(rowNum, 8).setValue(new Date().toISOString());
      sh.getRange(rowNum, 10).setValue(JSON.stringify(brevoRes).slice(0, 200));

      logEvent_('SUBSCRIBE_CONFIRMED', email);
      return {
        ok: true,
        email: email,
        message: 'Aboneliğiniz başarıyla onaylandı! Artık hafta içi 07:30 ve hafta sonu 10:30 sonrası güncel eğitim özeti e-posta kutunuza gelecek.'
      };
    }
  }
  return { ok: false, error: 'Bu onay bağlantısı geçersiz veya süresi dolmuş.' };
}

function handleUnsubscribe_(token, emailParam) {
  ensureSheets_();
  var sh = getSs_().getSheetByName(SHEETS.SUBSCRIBERS);
  var lastRow = sh.getLastRow();
  if (lastRow < 2) return { ok: false, error: 'Abonelik kaydı bulunamadı.' };

  var tok = String(token || '').trim();
  var email = String(emailParam || '').trim().toLowerCase();
  var data = sh.getRange(2, 1, lastRow - 1, 10).getValues();

  for (var i = 0; i < data.length; i++) {
    var rowEmail = String(data[i][0]).toLowerCase();
    var rowUnsubTok = String(data[i][5]);
    if ((tok && rowUnsubTok === tok) || (!tok && email && rowEmail === email)) {
      var rowNum = i + 2;
      removeContactFromBrevoList_(rowEmail);
      sh.getRange(rowNum, 4).setValue('UNSUBSCRIBED');
      sh.getRange(rowNum, 9).setValue(new Date().toISOString());
      logEvent_('UNSUBSCRIBED', rowEmail);
      return { ok: true, message: 'Aboneliğiniz başarıyla sonlandırıldı. Artık günlük bülten almayacaksınız.' };
    }
  }
  return { ok: false, error: 'Belirtilen abonelik kaydı bulunamadı.' };
}

function findSubscriberRow_(sh, email) {
  var lastRow = sh.getLastRow();
  if (lastRow < 2) return -1;
  var vals = sh.getRange(2, 1, lastRow - 1, 1).getValues();
  for (var i = 0; i < vals.length; i++) {
    if (String(vals[i][0]).trim().toLowerCase() === email) {
      return i + 2;
    }
  }
  return -1;
}

// ----------------------------------------------------------------------------
// 7. MARKALI & YASAL UYUMLU E-POSTA HTML ŞABLONLARI
// ----------------------------------------------------------------------------

function escapeHtml_(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildConfirmEmailHtml_(name, confirmUrl) {
  var greeting = name ? ('Merhaba ' + escapeHtml_(name) + ',') : 'Merhaba,';
  return (
    '<!DOCTYPE html><html lang="tr"><body style="margin:0;padding:0;background:#f4f7fb;font-family:Segoe UI,Arial,sans-serif;color:#1e293b;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:28px 12px;">' +
    '<tr><td align="center">' +
    '<table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0;">' +
    '<tr><td style="background:linear-gradient(135deg,#1b2f45,#2980b9);padding:26px 28px;color:#ffffff;">' +
    '<div style="font-size:13px;opacity:0.85;letter-spacing:0.5px;">ONLINEPDR EĞİTİM GÜNDEMİ</div>' +
    '<h1 style="margin:6px 0 0;font-size:22px;font-weight:700;">E-Posta Aboneliğinizi Onaylayın</h1>' +
    '</td></tr>' +
    '<tr><td style="padding:28px;">' +
    '<p style="margin:0 0 14px;font-size:15px;line-height:1.6;">' + greeting + '</p>' +
    '<p style="margin:0 0 18px;font-size:15px;line-height:1.6;"><strong>OnlinePDR Günlük Eğitim Gündemi</strong> bültenine abone olmak için başvurunuzu aldık. Hafta içi 07:30, hafta sonu 10:30 sonrası güncel eğitim, MEB, ÖSYM, YÖK ve PDR gelişmelerinin kısa özetlerini almak için aşağıdaki düğmeye tıklayın:</p>' +
    '<p style="text-align:center;margin:26px 0;">' +
    '<a href="' + escapeHtml_(confirmUrl) + '" style="display:inline-block;background:#198754;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:13px 28px;border-radius:999px;">✅ Aboneliğimi Onayla</a>' +
    '</p>' +
    '<p style="margin:0 0 10px;font-size:13px;color:#64748b;line-height:1.5;">Bu isteği siz yapmadıysanız bu e-postayı güvenle silebilirsiniz; onaylamadığınız sürece adresinize hiçbir bülten gönderilmez.</p>' +
    '<hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;">' +
    '<p style="margin:0;font-size:12px;color:#94a3b8;">OnlinePDR · <a href="https://onlinepdr.com/privacy.html" style="color:#2980b9;">KVKK &amp; Gizlilik Politikası</a> · İletişim: bulten@onlinepdr.com</p>' +
    '</td></tr></table></td></tr></table></body></html>'
  );
}

function buildNewsletterHtml_(edition, unsubscribeHref) {
  var cardsHtml = '';
  for (var i = 0; i < edition.items.length; i++) {
    var it = edition.items[i];
    var sourcePart = it.sourceUrl
      ? '<a href="' + escapeHtml_(it.sourceUrl) + '" target="_blank" rel="noopener noreferrer" style="color:#0284c7;font-weight:600;text-decoration:none;">🔗 Kaynak: ' + escapeHtml_(it.sourceName) + ' →</a>'
      : '<span style="color:#64748b;">Kaynak: ' + escapeHtml_(it.sourceName) + '</span>';

    cardsHtml +=
      '<tr><td style="padding:0 0 14px;">' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #2980b9;border-radius:10px;">' +
      '<tr><td style="padding:16px 18px;">' +
      '<div style="margin-bottom:6px;">' +
      '<span style="display:inline-block;background:#e0f2fe;color:#0369a1;font-size:11px;font-weight:700;padding:3px 9px;border-radius:999px;text-transform:uppercase;">' + escapeHtml_(it.category) + '</span>' +
      '</div>' +
      '<h3 style="margin:0 0 8px;font-size:16px;line-height:1.35;color:#0f172a;">' + escapeHtml_(it.order + '. ' + it.title) + '</h3>' +
      '<p style="margin:0 0 10px;font-size:14px;line-height:1.6;color:#334155;">' + escapeHtml_(it.summary) + '</p>' +
      '<div style="font-size:13px;">' + sourcePart + '</div>' +
      '</td></tr></table></td></tr>';
  }

  return (
    '<!DOCTYPE html><html lang="tr"><body style="margin:0;padding:0;background:#eef3f9;font-family:Segoe UI,Arial,sans-serif;color:#1e293b;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 10px;">' +
    '<tr><td align="center">' +
    '<table role="presentation" width="100%" style="max-width:640px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #dbe5f0;">' +
    '<tr><td style="background:linear-gradient(135deg,#1b2f45 0%,#2980b9 100%);padding:26px 28px;color:#ffffff;">' +
    '<div style="font-size:12px;letter-spacing:0.8px;opacity:0.88;">ONLINEPDR · GÜNLÜK EĞİTİM &amp; PDR BÜLTENİ</div>' +
    '<h1 style="margin:6px 0 4px;font-size:23px;font-weight:800;">OnlinePDR Eğitim Gündemi</h1>' +
    '<div style="font-size:14px;opacity:0.92;">📅 ' + escapeHtml_(edition.dateLabel) + ' · ' + edition.items.length + ' Öne Çıkan Başlık</div>' +
    '<div style="margin-top:14px;">' +
    '<a href="' + escapeHtml_(getCfg_('SITE_URL')) + '" style="display:inline-block;background:#ffffff;color:#1b2f45;text-decoration:none;font-size:13px;font-weight:700;padding:8px 16px;border-radius:999px;">📱 Durum Kartlarıyla Sitede Oku →</a>' +
    '</div>' +
    '</td></tr>' +
    '<tr><td style="padding:22px 22px 8px;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">' + cardsHtml + '</table>' +
    '</td></tr>' +
    '<tr><td style="padding:16px 24px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.6;color:#64748b;">' +
    '<p style="margin:0 0 8px;"><strong>Yayın ve Kaynak Bildirimi (5846 FSEK):</strong> Bu bülten eğitim gündemindeki gelişmelerin özgün kısa özetlerini ve kaynak bağlantılarını sunar; haberlerin tam metni ilgili kaynak sitelerde yer alır. Düzeltme veya kaldırma talepleri için <a href="mailto:bulten@onlinepdr.com" style="color:#2980b9;">bulten@onlinepdr.com</a> adresine yazabilirsiniz.</p>' +
    '<p style="margin:0;">Bu e-postayı <a href="https://onlinepdr.com/gundem.html" style="color:#2980b9;">onlinepdr.com</a> üzerinden onaylı aboneliğiniz bulunduğu için alıyorsunuz. ' +
    '<a href="' + escapeHtml_(unsubscribeHref) + '" style="color:#dc2626;font-weight:700;">Abonelikten Tek Tıkla Çık</a> · ' +
    '<a href="https://onlinepdr.com/privacy.html#bulten" style="color:#2980b9;">KVKK &amp; Gizlilik</a></p>' +
    '</td></tr></table></td></tr></table></body></html>'
  );
}
