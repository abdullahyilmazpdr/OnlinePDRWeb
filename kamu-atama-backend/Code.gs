/**
 * ============================================================================
 * OnlinePDR Kamu Atama & İŞKUR Gündemi — Otomatik Gmail → Sheets → GitHub Botu
 * ============================================================================
 * Hesap: onlinepdr42@gmail.com (Gemini Günlük Görev e-postasının düştüğü hesap)
 *
 * Görevleri:
 *  1. Gmail'e gelen "OnlinePDR Kamu Atama Gündemi" raporunu her sabah yakalar.
 *  2. Her ilanın Önem Puanını (1-10), Kontenjan, Öğrenim, KPSS ve Son Başvuru
 *     alanlarını ayrıştırıp önem sırasına (hitap ettiği kişi sayısına) göre dizer.
 *  3. Alt kısımdaki "OnlinePDR.com Kamu Atama Video ve Facebook Paketi" bölümünü
 *     web ilan metninden ayıklar; içindeki [VIDEO_1]/[VIDEO_2] seslendirme
 *     senaryolarını ve [GUNLUK_FACEBOOK_POST] metnini yapılandırılmış JSON'a yazar.
 *  4. Google yönlendirme linklerini (google.com/url?q=...) gerçek URL'ye çözer.
 *  5. data/kamu-atama.json dosyasını GitHub'a otomatik pushlar -> bu push anında
 *     GitHub Actions'ı tetikleyerek Türkçe sesli 9:16 MP4 Reels videolarını üretir
 *     ve Facebook "Kamu Atama" sayfasında haberleri + videoları otomatik paylaşır!
 * ============================================================================
 */

var CONFIG_DEFAULTS = {
  SITE_URL: 'https://onlinepdr.com/kamu-atama/',
  GMAIL_QUERY: 'subject:"OnlinePDR Kamu Atama Gündemi" -subject:"[TEST]" -label:OnlinePDR-KamuAtama-Islendi newer_than:2d',
  GMAIL_LABEL: 'OnlinePDR-KamuAtama-Islendi',
  ARCHIVE_DAYS_LIMIT: '7',
  GITHUB_OWNER: 'abdullahyilmazpdr',
  GITHUB_REPO: 'OnlinePDRWeb',
  GITHUB_BRANCH: 'main',
  GITHUB_FILE_PATH: 'data/kamu-atama.json'
};

var SHEETS = {
  EDITIONS: 'Yayinlar',
  ITEMS: 'Ilanlar',
  VIDEOS: 'VideoPaketleri',
  LOGS: 'Log'
};

var CACHE_KEY_FEED = 'onlinepdr_kamu_atama_feed_v1';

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
    'facebookDailyPost', 'processedAt'
  ];
  defs[SHEETS.ITEMS] = [
    'dateIso', 'dateLabel', 'order', 'importanceScore', 'importanceLevel',
    'category', 'quota', 'quotaCount', 'education', 'kpss', 'deadline',
    'title', 'summary', 'sourceName', 'sourceUrl', 'videoUrl'
  ];
  defs[SHEETS.VIDEOS] = [
    'dateIso', 'slot', 'itemOrder', 'shortTitle', 'subtitle',
    'card1', 'card2', 'card3', 'voiceover', 'fbVideoCaption'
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
// 1. İLK KURULUM VE GÜNLÜK TETİKLEYİCİ (Editörden 1 Kez Çalıştırın)
// ----------------------------------------------------------------------------

function ilkKurulumVeTetikleyiciKur() {
  ensureSheets_();
  getOrCreateLabel_(getCfg_('GMAIL_LABEL'));

  var managed = { syncKamuDailyDigest: true, syncKamuBackupDigest: true };
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (managed[triggers[i].getHandlerFunction()]) {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }

  // Sabah 08:15 Gemini görevinden hemen sonra 08:45-09:30 arası yakalar
  ScriptApp.newTrigger('syncKamuDailyDigest')
    .timeBased()
    .everyDays(1)
    .atHour(8)
    .nearMinute(45)
    .inTimezone('Europe/Istanbul')
    .create();

  // Gecikmeli e-postalar için öğle öncesi yedek kontrol (11:30)
  ScriptApp.newTrigger('syncKamuBackupDigest')
    .timeBased()
    .everyDays(1)
    .atHour(11)
    .nearMinute(30)
    .inTimezone('Europe/Istanbul')
    .create();

  logEvent_('SETUP', 'Kamu Atama günlük tetikleyicileri (08:45 ve 11:30) başarıyla kuruldu.');
  Logger.log('Kurulum tamamlandı! Günlük tetikleyiciler aktif.');
}

function syncKamuBackupDigest() {
  syncKamuDailyDigest();
}

// ----------------------------------------------------------------------------
// 2. GÜNLÜK GMAIL TARAMA VE GITHUB OTOMATİK PUSH
// ----------------------------------------------------------------------------

function syncKamuDailyDigest() {
  ensureSheets_();
  var query = getCfg_('GMAIL_QUERY');
  var label = getOrCreateLabel_(getCfg_('GMAIL_LABEL'));
  var threads = GmailApp.search(query, 0, 5);
  if (!threads || !threads.length) return;

  var existingMsgIds = getExistingMsgIds_();
  var anyNewSaved = false;

  for (var t = threads.length - 1; t >= 0; t--) {
    var thread = threads[t];
    var msgs = thread.getMessages();
    var processedAny = false;

    for (var m = 0; m < msgs.length; m++) {
      var msg = msgs[m];
      var msgId = msg.getId();
      if (existingMsgIds[msgId]) {
        processedAny = true;
        continue;
      }

      var subject = msg.getSubject() || '';
      if (/^\s*(\[TEST\]|Re:|Fwd:|Ynt:|İlt:)/i.test(subject)) continue;

      var edition = parseKamuDigestEmail_(subject, msg.getBody(), msg.getPlainBody(), msg.getDate(), msgId);
      if (!edition.items || !edition.items.length) {
        logEvent_('PARSE_EMPTY', 'Kamu ilanı ayrıştırılamadı: ' + subject);
        continue;
      }

      saveEditionToSheet_(edition);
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

function testSonMailiAyristirVeKaydet() {
  ensureSheets_();
  var threads = GmailApp.search('subject:"OnlinePDR Kamu Atama Gündemi"', 0, 1);
  if (!threads.length) {
    Logger.log('Eşleşen "OnlinePDR Kamu Atama Gündemi" e-postası bulunamadı.');
    return;
  }
  var msgs = threads[0].getMessages();
  var msg = msgs[msgs.length - 1];
  var edition = parseKamuDigestEmail_(msg.getSubject(), msg.getBody(), msg.getPlainBody(), msg.getDate(), msg.getId());
  Logger.log('Ayrıştırılan ilan sayısı: ' + edition.items.length);
  Logger.log('Video paketi sayısı: ' + edition.videoPackages.length);
  saveEditionToSheet_(edition);
  CacheService.getScriptCache().remove(CACHE_KEY_FEED);
  Logger.log('E-Tabloya kaydedildi.');
}

function testGithubPush() {
  ensureSheets_();
  var feed = buildFeedPayload_();
  if (!feed.latest) {
    throw new Error('E-Tabloda henüz kamu atama yayını bulunamadı.');
  }
  var res = pushKamuJsonToGithub_(feed);
  Logger.log('GitHub push başarılı! Commit SHA: ' + (res && res.commit && res.commit.sha));
}

// ----------------------------------------------------------------------------
// 3. E-POSTA AYRIŞTIRICI (Önem Puanı, İlan Alanları, Video & Facebook Paketi)
// ----------------------------------------------------------------------------

function parseKamuDigestEmail_(subject, htmlBody, plainBody, msgDate, msgId) {
  var tz = 'Europe/Istanbul';
  var dateObj = msgDate || new Date();
  var dateIso = Utilities.formatDate(dateObj, tz, 'yyyy-MM-dd');
  var publishedAt = Utilities.formatDate(dateObj, tz, "yyyy-MM-dd'T'HH:mm:ssXXX");

  var subMatch = String(subject || '').match(/\|\s*(.+)$/);
  var dateLabel = (subMatch && subMatch[1]) ? subMatch[1].trim() : formatTurkishDate_(dateObj);

  // Önce alt kısımdaki Video & Facebook paketini düz metin veya HTML'den çıkar
  var rawTextForPack = plainBody ? String(plainBody) : decodeHtmlEntities_(stripTagsWithNewlines_(htmlBody || ''));
  var automationPack = extractAutomationPackage_(rawTextForPack);

  var items = parseItemsFromHtml_(htmlBody || '');
  if (!items.length && plainBody) {
    items = parseItemsFromPlainText_(plainBody);
  }

  // Hitap ettiği kişi sayısına (Önem Puanı -> Kontenjan) göre yukarıdan aşağı sırala
  items.sort(function (a, b) {
    var sDiff = (b.importanceScore || 0) - (a.importanceScore || 0);
    if (sDiff !== 0) return sDiff;
    return (b.quotaCount || 0) - (a.quotaCount || 0);
  });

  // Sıralama sonrası order numaralarını 1..N olarak sabitle ve video paketi eşleşmesini koru
  var oldToNewOrder = {};
  for (var i = 0; i < items.length; i++) {
    oldToNewOrder[items[i].order] = i + 1;
    items[i].order = i + 1;
  }
  for (var v = 0; v < automationPack.videoPackages.length; v++) {
    var origOrd = automationPack.videoPackages[v].itemOrder;
    if (oldToNewOrder[origOrd]) {
      automationPack.videoPackages[v].itemOrder = oldToNewOrder[origOrd];
    }
  }

  // Eğer Gemini alt pakette video veya FB özeti üretmediyse otomatik yedek oluştur
  if (!automationPack.videoPackages.length && items.length) {
    automationPack.videoPackages = buildFallbackVideoPackages_(items, dateLabel);
  }
  var fbDailyPost = automationPack.facebookDailyPost || buildFallbackFbDailyPost_(items, dateLabel);

  return {
    dateIso: dateIso,
    dateLabel: dateLabel,
    subject: String(subject || ('OnlinePDR Kamu Atama Gündemi | ' + dateLabel)).trim(),
    msgId: String(msgId || ''),
    publishedAt: publishedAt,
    facebookDailyPost: fbDailyPost,
    videoPackages: automationPack.videoPackages,
    items: items
  };
}

function parseItemsFromHtml_(html) {
  if (!html) return [];
  var clean = String(html);
  // Video & Facebook otomasyon paketini kes (ilan listesine sızmasın)
  clean = clean.replace(/<h[1-4][^>]*>[^<]*OnlinePDR\.com\s*Kamu\s*Atama\s*Video[\s\S]*$/i, '');
  clean = clean.replace(/OnlinePDR\.com\s*Kamu\s*Atama\s*Video[\s\S]*$/i, '');
  clean = clean.replace(/\[VIDEO_1\][\s\S]*$/i, '');

  var items = [];
  var h3Regex = /<h3[^>]*>([\s\S]*?)<\/h3>([\s\S]*?)(?=<h3[^>]*>|<h2[^>]*>|$)/gi;
  var match;

  while ((match = h3Regex.exec(clean)) !== null) {
    var rawHeading = decodeHtmlEntities_(stripTags_(match[1])).replace(/\s+/g, ' ').trim();
    var blockHtml = match[2] || '';
    var head = parseKamuHeading_(rawHeading, items.length + 1);
    if (!head.title) continue;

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
    if (summary.length > 480) summary = summary.slice(0, 477).trim() + '...';

    var finalScore = head.importanceScore || estimateImportanceScore_(head, summary);
    var safeSource = enforceOfficialSource_(sourceUrl, sourceName, head.title + ' ' + summary + ' ' + head.category);
    items.push({
      order: head.order,
      importanceScore: finalScore,
      importanceLevel: scoreToLevel_(finalScore),
      category: head.category || 'Kamu İlanı',
      quota: head.quota || 'Çoklu Kadro',
      quotaCount: parseQuotaInt_(head.quota || head.title),
      education: head.education || 'İlan Kılavuzunda',
      kpss: head.kpss || 'Kurum Şartları',
      deadline: head.deadline || 'Güncel İlan',
      title: head.title,
      summary: summary,
      sourceName: safeSource.name,
      sourceUrl: safeSource.url,
      videoUrl: ''
    });
  }
  return items;
}

function parseItemsFromPlainText_(plain) {
  if (!plain) return [];
  var text = String(plain).replace(/\r\n/g, '\n');
  text = text.replace(/OnlinePDR\.com\s*Kamu\s*Atama\s*Video[\s\S]*$/i, '');
  text = text.replace(/\[VIDEO_1\][\s\S]*$/i, '');

  var lines = text.split('\n');
  var items = [];
  var cur = null;

  for (var i = 0; i < lines.length; i++) {
    var line = lines[i].trim();
    if (!line) continue;

    if (/^\d+\.\s*\[[^\]]+\]\s*.+/.test(line)) {
      if (cur && cur.summary) items.push(finalizePlainItem_(cur));
      var head = parseKamuHeading_(line, items.length + 1);
      cur = {
        head: head,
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
  if (cur && cur.summary) items.push(finalizePlainItem_(cur));
  return items;
}

function finalizePlainItem_(cur) {
  var h = cur.head;
  var summary = cur.summary.length > 480 ? cur.summary.slice(0, 477).trim() + '...' : cur.summary;
  var sc = h.importanceScore || estimateImportanceScore_(h, summary);
  var safeSource = enforceOfficialSource_(cur.sourceUrl, cur.sourceName, h.title + ' ' + summary + ' ' + h.category);
  return {
    order: h.order,
    importanceScore: sc,
    importanceLevel: scoreToLevel_(sc),
    category: h.category || 'Kamu İlanı',
    quota: h.quota || 'Çoklu Kadro',
    quotaCount: parseQuotaInt_(h.quota || h.title),
    education: h.education || 'İlan Kılavuzunda',
    kpss: h.kpss || 'Kurum Şartları',
    deadline: h.deadline || 'Güncel İlan',
    title: h.title,
    summary: summary,
    sourceName: safeSource.name,
    sourceUrl: safeSource.url,
    videoUrl: ''
  };
}

/**
 * Üçüncü taraf derleme/haber sitelerini (memurlar.net vb.) kaynak olarak yayınlamaz;
 * yalnızca .gov.tr / .edu.tr / .bel.tr / .org.tr resmî adreslerini kabul eder.
 */
function enforceOfficialSource_(rawUrl, rawName, contextText) {
  var u = String(rawUrl || '').trim();
  var host = extractHostLabel_(u).toLowerCase();
  var isOfficial = /\.(gov\.tr|edu\.tr|bel\.tr|tsk\.tr|pol\.tr|k12\.tr|org\.tr)$/i.test(host);
  if (isOfficial) {
    var cleanName = String(rawName || '').trim();
    if (!cleanName || /memurlar|isinolsa|kamuajans|kamubulteni/i.test(cleanName)) {
      cleanName = host;
    }
    return { url: u, name: cleanName };
  }
  var ctx = String(contextText || '').toLowerCase();
  if (ctx.indexOf('ösym') !== -1 || ctx.indexOf('osym') !== -1 || ctx.indexOf('merkezi yerleştirme') !== -1) {
    return { url: 'https://www.osym.gov.tr/', name: 'ÖSYM Resmî Duyuruları' };
  }
  if (ctx.indexOf('kariyer kapısı') !== -1 || ctx.indexOf('4/b') !== -1) {
    return { url: 'https://kariyerkapisi.gov.tr/isealim', name: 'Kariyer Kapısı İşe Alım' };
  }
  if (ctx.indexOf('sydv') !== -1 || ctx.indexOf('kurum dışı') !== -1 || ctx.indexOf('kurumdışı') !== -1 || ctx.indexOf('personel a.ş') !== -1) {
    return { url: 'https://www.iskur.gov.tr/ilanlar/kurumdisi-kamu-isci-alim-ilanlari/', name: 'İŞKUR Kurum Dışı Kamu İşçi' };
  }
  if (ctx.indexOf('işkur') !== -1 || ctx.indexOf('iskur') !== -1 || ctx.indexOf('sürekli işçi') !== -1 || ctx.indexOf('daimi işçi') !== -1 || ctx.indexOf('noter kurası') !== -1) {
    return { url: 'https://esube.iskur.gov.tr/Istihdam/AcikIsIlanAra.aspx', name: 'İŞKUR Açık İş İlanları' };
  }
  if (ctx.indexOf('resmî gazete') !== -1 || ctx.indexOf('öğretim üyesi') !== -1) {
    return { url: 'https://www.resmigazete.gov.tr/', name: 'Resmî Gazete' };
  }
  return { url: 'https://kamuilan.sbb.gov.tr/', name: 'SBB Kamu İlan Platformu' };
}

/**
 * Örnek başlık:
 * "1. [Önem: 10/10 - KRİTİK | Kategori: Sağlık Bakanlığı | Kontenjan: 8.939 Kişi | Öğrenim: Lise, Önlisans | KPSS: KPSS Şartsız | Son Başvuru: 28 Aralık 2026] Başlık"
 */
function parseKamuHeading_(raw, fallbackOrder) {
  var out = {
    order: fallbackOrder,
    importanceScore: 0,
    category: '',
    quota: '',
    education: '',
    kpss: '',
    deadline: '',
    title: ''
  };

  var m = String(raw || '').match(/^(\d+)\.\s*\[([^\]]+)\]\s*(.+)$/);
  if (!m) {
    var m2 = String(raw || '').match(/^(\d+)\.\s*(.+)$/);
    out.order = m2 ? (parseInt(m2[1], 10) || fallbackOrder) : fallbackOrder;
    out.title = m2 ? m2[2].trim() : String(raw || '').trim();
    return out;
  }

  out.order = parseInt(m[1], 10) || fallbackOrder;
  out.title = m[3].trim();
  var parts = m[2].split('|');

  for (var i = 0; i < parts.length; i++) {
    var seg = parts[i].trim();
    if (!seg) continue;
    if (/^Önem\s*:/i.test(seg) || /^Onem\s*:/i.test(seg) || /\d+\s*\/\s*10/.test(seg)) {
      var sm = seg.match(/(\d+)\s*\/\s*10/);
      if (sm) out.importanceScore = Math.max(1, Math.min(10, parseInt(sm[1], 10)));
    } else if (/^Kategori\s*:/i.test(seg)) {
      out.category = seg.replace(/^Kategori\s*:\s*/i, '').trim();
    } else if (/^Kontenjan\s*:/i.test(seg)) {
      out.quota = seg.replace(/^Kontenjan\s*:\s*/i, '').trim();
    } else if (/^(Öğrenim|Ogrenim|Mezuniyet)\s*:/i.test(seg)) {
      out.education = seg.replace(/^(Öğrenim|Ogrenim|Mezuniyet)\s*:\s*/i, '').trim();
    } else if (/^KPSS\s*:/i.test(seg)) {
      out.kpss = seg.replace(/^KPSS\s*:\s*/i, '').trim();
    } else if (/^Son\s*Başvuru\s*:/i.test(seg) || /^Son\s*Tarih\s*:/i.test(seg)) {
      out.deadline = seg.replace(/^Son\s*(Başvuru|Tarih)\s*:\s*/i, '').trim();
    } else if (!out.category) {
      out.category = seg;
    }
  }
  return out;
}

function extractAutomationPackage_(text) {
  var result = {
    videoPackages: [],
    facebookDailyPost: ''
  };
  if (!text) return result;

  var videoRegex = /\[VIDEO_(\d+)\]([\s\S]*?)\[\/VIDEO_\1\]/gi;
  var vm;
  while ((vm = videoRegex.exec(text)) !== null) {
    var slot = parseInt(vm[1], 10) || (result.videoPackages.length + 1);
    var body = vm[2] || '';
    var pkg = {
      slot: slot,
      itemOrder: parseInt(extractField_(body, 'ILAN_SIRA'), 10) || slot,
      shortTitle: extractField_(body, 'KISA_BASLIK'),
      subtitle: extractField_(body, 'ALT_BASLIK'),
      card1: extractField_(body, 'KART_1'),
      card2: extractField_(body, 'KART_2'),
      card3: extractField_(body, 'KART_3'),
      voiceover: extractField_(body, 'SESLENDIRME'),
      fbVideoCaption: extractMultilineField_(body, 'FB_VIDEO_METNI')
    };
    if (pkg.shortTitle || pkg.voiceover) {
      result.videoPackages.push(pkg);
    }
  }

  var fbMatch = text.match(/\[GUNLUK_FACEBOOK_POST\]([\s\S]*?)\[\/GUNLUK_FACEBOOK_POST\]/i);
  if (fbMatch && fbMatch[1]) {
    result.facebookDailyPost = cleanGmailRedirectArtifacts_(fbMatch[1].trim());
  }
  return result;
}

function cleanGmailRedirectArtifacts_(txt) {
  return String(txt || '')
    .replace(/\s*<https?:\/\/(?:www\.)?google\.com\/url\?[^>]+>/gi, '')
    .trim();
}

function extractField_(block, key) {
  var re = new RegExp('(?:^|\\n)\\s*' + key + '\\s*:\\s*([\\s\\S]*?)(?=\\n\\s*[A-Z_0-9]{3,}\\s*:|$)', 'i');
  var m = String(block || '').match(re);
  return m ? cleanGmailRedirectArtifacts_(m[1].replace(/\s*\n\s*/g, ' ').trim()) : '';
}

function extractMultilineField_(block, key) {
  var re = new RegExp(key + '\\s*:\\s*([\\s\\S]*)$', 'i');
  var m = String(block || '').match(re);
  return m ? cleanGmailRedirectArtifacts_(m[1].trim()) : '';
}

function estimateImportanceScore_(head, summary) {
  var q = parseQuotaInt_(head.quota || head.title || summary);
  var score = 3;
  if (q >= 1000) score = 8;
  else if (q >= 250) score = 7;
  else if (q >= 50) score = 6;
  else if (q >= 15) score = 5;
  var txt = ((head.title || '') + ' ' + (head.kpss || '') + ' ' + (head.education || '') + ' ' + (summary || '')).toLowerCase();
  if (txt.indexOf('kpss şartsız') !== -1 || txt.indexOf('kura') !== -1 || txt.indexOf('işkur') !== -1) score += 1;
  if (txt.indexOf('81 il') !== -1 || txt.indexOf('türkiye geneli') !== -1 || txt.indexOf('merkezi') !== -1) score += 1;
  return Math.max(1, Math.min(10, score));
}

function scoreToLevel_(score) {
  var s = Number(score) || 5;
  if (s >= 9) return 'KRİTİK';
  if (s >= 7) return 'YÜKSEK';
  if (s >= 4) return 'ORTA';
  return 'YEREL';
}

function parseQuotaInt_(str) {
  var clean = String(str || '').replace(/\./g, '').replace(/,/g, '');
  var m = clean.match(/(\d+)/);
  return m ? parseInt(m[1], 10) : 0;
}

function buildFallbackVideoPackages_(items, dateLabel) {
  var pkgs = [];
  for (var i = 0; i < items.length && pkgs.length < 2; i++) {
    var it = items[i];
    if ((it.importanceScore || 0) < 7) continue;
    pkgs.push({
      slot: pkgs.length + 1,
      itemOrder: it.order,
      shortTitle: it.title.slice(0, 52).toUpperCase(),
      subtitle: (it.quota || 'Kamu Alımı') + ' • ' + (it.kpss || ''),
      card1: 'Kontenjan: ' + (it.quota || 'Çoklu Kadro') + ' (' + (it.category || '') + ')',
      card2: 'Öğrenim & Şart: ' + (it.education || '') + ' | ' + (it.kpss || ''),
      card3: 'Son Başvuru: ' + (it.deadline || 'Güncel İlan'),
      voiceover: 'Kamu adayları dikkat! ' + it.summary + ' Başvuru bağlantısı ve tüm detaylar için onlinepdr nokta com kamu atama sayfasını ziyaret edebilirsiniz.',
      fbVideoCaption: '🚨 ÖNEMLİ KAMU ALIMI (' + it.importanceScore + '/10) | ' + it.title + '\n\n👥 Kontenjan: ' + it.quota + '\n🎓 Öğrenim: ' + it.education + '\n⏰ Son Başvuru: ' + it.deadline + '\n\n👉 Detaylar ve başvuru ekranı:\nhttps://onlinepdr.com/kamu-atama/\n\n#KamuAtama #İŞKUR #PersonelAlımı #KPSS'
    });
  }
  return pkgs;
}

function buildFallbackFbDailyPost_(items, dateLabel) {
  var lines = [
    '📢 GÜNÜN KAMU ATAMA VE İŞKUR ALIM RAPORU (' + dateLabel + ')',
    'Bütün Kamu Personel Atamalarını Takip Edebilirsiniz!',
    ''
  ];
  var top = items.slice(0, 5);
  for (var i = 0; i < top.length; i++) {
    var it = top[i];
    lines.push('📌 ' + it.title + ' (' + (it.quota || '') + ' • Son: ' + (it.deadline || 'Güncel') + ')');
  }
  lines.push('');
  lines.push('👉 Tüm ilanların başvuru şartları ve resmi başvuru ekranları için:');
  lines.push('https://onlinepdr.com/kamu-atama/');
  lines.push('');
  lines.push('#KamuAtama #İŞKUR #KamuPersoneliAlımı #KPSS #MemurAlımı');
  return lines.join('\n');
}

// ----------------------------------------------------------------------------
// 4. SHEETS KAYIT, GITHUB PUSH VE CANLI JSON SERVİSİ
// ----------------------------------------------------------------------------

function saveEditionToSheet_(edition) {
  var ss = getSs_();
  var edSh = ss.getSheetByName(SHEETS.EDITIONS);
  var itSh = ss.getSheetByName(SHEETS.ITEMS);
  var vdSh = ss.getSheetByName(SHEETS.VIDEOS);

  edSh.getRange('A:B').setNumberFormat('@');
  itSh.getRange('A:B').setNumberFormat('@');
  itSh.getRange('K:K').setNumberFormat('@');
  vdSh.getRange('A:A').setNumberFormat('@');

  // Varsa mevcut videoUrl bağlantılarını koru
  var existingVideoUrls = getExistingVideoUrlsForDate_(itSh, edition.dateIso);

  deleteRowsByDateIso_(edSh, edition.dateIso);
  deleteRowsByDateIso_(itSh, edition.dateIso);
  deleteRowsByDateIso_(vdSh, edition.dateIso);

  edSh.appendRow([
    String(edition.dateIso),
    String(edition.dateLabel),
    edition.subject,
    edition.msgId,
    edition.items.length,
    edition.facebookDailyPost || '',
    edition.publishedAt
  ]);

  var itemRows = [];
  for (var i = 0; i < edition.items.length; i++) {
    var it = edition.items[i];
    itemRows.push([
      String(edition.dateIso),
      String(edition.dateLabel),
      it.order,
      it.importanceScore,
      it.importanceLevel,
      it.category,
      it.quota,
      it.quotaCount,
      it.education,
      it.kpss,
      it.deadline,
      it.title,
      it.summary,
      it.sourceName,
      it.sourceUrl,
      it.videoUrl || existingVideoUrls[it.order] || ''
    ]);
  }
  if (itemRows.length) {
    itSh.getRange(itSh.getLastRow() + 1, 1, itemRows.length, 16).setValues(itemRows);
  }

  var vidRows = [];
  for (var v = 0; v < (edition.videoPackages || []).length; v++) {
    var vp = edition.videoPackages[v];
    vidRows.push([
      String(edition.dateIso),
      vp.slot,
      vp.itemOrder,
      vp.shortTitle,
      vp.subtitle,
      vp.card1,
      vp.card2,
      vp.card3,
      vp.voiceover,
      vp.fbVideoCaption
    ]);
  }
  if (vidRows.length) {
    vdSh.getRange(vdSh.getLastRow() + 1, 1, vidRows.length, 10).setValues(vidRows);
  }
}

function getExistingVideoUrlsForDate_(itSh, dateIso) {
  var map = {};
  var last = itSh.getLastRow();
  if (last < 2) return map;
  var rows = itSh.getRange(2, 1, last - 1, 16).getValues();
  for (var i = 0; i < rows.length; i++) {
    if (normalizeDateIso_(rows[i][0]) === String(dateIso) && rows[i][15]) {
      map[Number(rows[i][2])] = String(rows[i][15]);
    }
  }
  return map;
}

function deleteRowsByDateIso_(sheet, dateIso) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return;
  var vals = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (var r = vals.length - 1; r >= 0; r--) {
    if (normalizeDateIso_(vals[r][0]) === String(dateIso)) {
      sheet.deleteRow(r + 2);
    }
  }
}

function buildFeedPayload_() {
  ensureSheets_();
  var ss = getSs_();
  var edSh = ss.getSheetByName(SHEETS.EDITIONS);
  var itSh = ss.getSheetByName(SHEETS.ITEMS);
  var vdSh = ss.getSheetByName(SHEETS.VIDEOS);

  var edRows = edSh.getLastRow() >= 2 ? edSh.getRange(2, 1, edSh.getLastRow() - 1, 7).getValues() : [];
  var itRows = itSh.getLastRow() >= 2 ? itSh.getRange(2, 1, itSh.getLastRow() - 1, 16).getValues() : [];
  var vdRows = vdSh.getLastRow() >= 2 ? vdSh.getRange(2, 1, vdSh.getLastRow() - 1, 10).getValues() : [];

  var itemsByDate = {};
  for (var i = 0; i < itRows.length; i++) {
    var dIso = normalizeDateIso_(itRows[i][0]);
    if (!dIso || !itRows[i][11]) continue;
    if (!itemsByDate[dIso]) itemsByDate[dIso] = [];
    itemsByDate[dIso].push({
      order: Number(itRows[i][2]) || (itemsByDate[dIso].length + 1),
      importanceScore: Number(itRows[i][3]) || 5,
      importanceLevel: String(itRows[i][4] || 'ORTA'),
      category: String(itRows[i][5] || 'Kamu İlanı'),
      quota: String(itRows[i][6] || ''),
      quotaCount: Number(itRows[i][7]) || 0,
      education: String(itRows[i][8] || ''),
      kpss: String(itRows[i][9] || ''),
      deadline: formatDisplayDateCell_(itRows[i][10], ''),
      title: String(itRows[i][11] || ''),
      summary: String(itRows[i][12] || ''),
      sourceName: String(itRows[i][13] || ''),
      sourceUrl: String(itRows[i][14] || ''),
      videoUrl: String(itRows[i][15] || '')
    });
  }

  var vidsByDate = {};
  for (var v = 0; v < vdRows.length; v++) {
    var vIso = normalizeDateIso_(vdRows[v][0]);
    if (!vIso) continue;
    if (!vidsByDate[vIso]) vidsByDate[vIso] = [];
    vidsByDate[vIso].push({
      slot: Number(vdRows[v][1]) || 1,
      itemOrder: Number(vdRows[v][2]) || 1,
      shortTitle: String(vdRows[v][3] || ''),
      subtitle: String(vdRows[v][4] || ''),
      card1: String(vdRows[v][5] || ''),
      card2: String(vdRows[v][6] || ''),
      card3: String(vdRows[v][7] || ''),
      voiceover: String(vdRows[v][8] || ''),
      fbVideoCaption: String(vdRows[v][9] || '')
    });
  }

  var editionsByDate = {};
  for (var j = 0; j < edRows.length; j++) {
    var iso = normalizeDateIso_(edRows[j][0]);
    if (!iso || !itemsByDate[iso] || !itemsByDate[iso].length) continue;
    itemsByDate[iso].sort(function (a, b) {
      return (b.importanceScore - a.importanceScore) || (b.quotaCount - a.quotaCount) || (a.order - b.order);
    });
    editionsByDate[iso] = {
      dateIso: iso,
      dateLabel: formatDisplayDateCell_(edRows[j][1], iso),
      subject: String(edRows[j][2] || ''),
      facebookDailyPost: String(edRows[j][5] || ''),
      publishedAt: String(edRows[j][6] || ''),
      videoPackages: vidsByDate[iso] || [],
      items: itemsByDate[iso]
    };
  }

  var editions = Object.keys(editionsByDate).map(function (k) { return editionsByDate[k]; });
  editions.sort(function (a, b) { return a.dateIso < b.dateIso ? 1 : -1; });

  var limit = parseInt(getCfg_('ARCHIVE_DAYS_LIMIT'), 10) || 7;
  var sliced = editions.slice(0, limit);

  return {
    ok: true,
    updatedAt: new Date().toISOString(),
    schedule: 'Her gün 08:15 otomatik tarama',
    totalDays: editions.length,
    latest: sliced.length ? sliced[0] : null,
    archive: sliced,
    availableDates: editions.map(function (ed) {
      return { dateIso: ed.dateIso, dateLabel: ed.dateLabel, itemCount: ed.items.length };
    })
  };
}

function tryPushFeedToGithubIfConfigured_() {
  var token = getCfg_('GITHUB_TOKEN');
  if (!token) return null;
  try {
    var feed = buildFeedPayload_();
    if (!feed.latest || !feed.latest.items || !feed.latest.items.length) return null;
    var res = pushKamuJsonToGithub_(feed);
    var sha = (res && res.commit && res.commit.sha) ? String(res.commit.sha).slice(0, 7) : 'ok';
    logEvent_('GITHUB_PUSH', feed.latest.dateIso + ' -> data/kamu-atama.json pushlandı (' + sha + ')');
    return res;
  } catch (err) {
    logEvent_('GITHUB_PUSH_ERROR', String(err));
    return null;
  }
}

function pushKamuJsonToGithub_(feed) {
  var token = getCfg_('GITHUB_TOKEN');
  if (!token) throw new Error('GITHUB_TOKEN Script Özellikleri içinde tanımlı değil.');

  var owner = getCfg_('GITHUB_OWNER');
  var repo = getCfg_('GITHUB_REPO');
  var branch = getCfg_('GITHUB_BRANCH') || 'main';
  var filePath = getCfg_('GITHUB_FILE_PATH') || 'data/kamu-atama.json';
  var apiUrl = 'https://api.github.com/repos/' + owner + '/' + repo + '/contents/' + filePath;

  var headers = {
    'Authorization': 'Bearer ' + token,
    'Accept': 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'OnlinePDR-KamuAtama-Bot'
  };

  var sha = '';
  var getRes = UrlFetchApp.fetch(apiUrl + '?ref=' + encodeURIComponent(branch), {
    method: 'get',
    headers: headers,
    muteHttpExceptions: true
  });
  if (getRes.getResponseCode() === 200) {
    var existing = JSON.parse(getRes.getContentText() || '{}');
    sha = existing.sha || '';
    // GitHub'daki mevcut videoUrl alanlarını koru
    try {
      var prevJson = JSON.parse(Utilities.newBlob(Utilities.base64Decode(existing.content || '')).getDataAsString('UTF-8'));
      mergeExistingVideoUrls_(feed, prevJson);
    } catch (e) {}
  }

  var jsonStr = JSON.stringify(feed, null, 2) + '\n';
  var b64 = Utilities.base64Encode(jsonStr, Utilities.Charset.UTF_8);
  var label = (feed.latest && feed.latest.dateLabel) ? feed.latest.dateLabel : new Date().toISOString().slice(0, 10);

  var payload = {
    message: 'chore(kamu-atama): otomatik gunluk kamu atama raporu (' + label + ')',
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

function mergeExistingVideoUrls_(newFeed, oldFeed) {
  if (!oldFeed || !Array.isArray(oldFeed.archive)) return;
  var videoMap = {};
  oldFeed.archive.forEach(function (ed) {
    (ed.items || []).forEach(function (it) {
      if (it.videoUrl) videoMap[ed.dateIso + '|' + it.title] = it.videoUrl;
    });
  });
  (newFeed.archive || []).forEach(function (ed) {
    (ed.items || []).forEach(function (it) {
      var key = ed.dateIso + '|' + it.title;
      if (!it.videoUrl && videoMap[key]) it.videoUrl = videoMap[key];
    });
  });
  if (newFeed.latest && Array.isArray(newFeed.latest.items)) {
    newFeed.latest.items.forEach(function (it) {
      var key = newFeed.latest.dateIso + '|' + it.title;
      if (!it.videoUrl && videoMap[key]) it.videoUrl = videoMap[key];
    });
  }
}

function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action) : 'feed';
  if (action === 'day' && e.parameter.date) {
    var feedAll = buildFeedPayload_();
    var target = String(e.parameter.date);
    for (var i = 0; i < (feedAll.archive || []).length; i++) {
      if (feedAll.archive[i].dateIso === target) {
        return jsonOut_({ ok: true, edition: feedAll.archive[i] });
      }
    }
    return jsonOut_({ ok: false, error: 'Tarih bulunamadı' });
  }

  var cache = CacheService.getScriptCache();
  var cached = cache.get(CACHE_KEY_FEED);
  if (cached) {
    return ContentService.createTextOutput(cached).setMimeType(ContentService.MimeType.JSON);
  }
  var payload = buildFeedPayload_();
  var str = JSON.stringify(payload);
  if (str.length < 95000) cache.put(CACHE_KEY_FEED, str, 300);
  return ContentService.createTextOutput(str).setMimeType(ContentService.MimeType.JSON);
}

// ----------------------------------------------------------------------------
// YARDIMCILAR
// ----------------------------------------------------------------------------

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

function unwrapSafeUrl_(url) {
  var u = String(url || '').trim();
  for (var step = 0; step < 3; step++) {
    var m = u.match(/^https?:\/\/(?:www\.)?google\.com\/url\?(?:[^#]*&)?(?:q|url)=([^&]+)/i);
    if (!m) break;
    try { u = decodeURIComponent(m[1]); } catch (e) { break; }
  }
  return /^https?:\/\//i.test(u) ? u : '';
}

function extractHostLabel_(url) {
  var m = String(url || '').match(/^https?:\/\/(?:www\.)?([^\/?#]+)/i);
  return m ? m[1] : '';
}

function stripTags_(html) {
  return String(html || '').replace(/<[^>]+>/g, ' ');
}

function stripTagsWithNewlines_(html) {
  return String(html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li)>/gi, '\n')
    .replace(/<[^>]+>/g, '');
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

function normalizeDateIso_(val) {
  if (val instanceof Date && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, 'Europe/Istanbul', 'yyyy-MM-dd');
  }
  var s = String(val || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  var d = new Date(s);
  return (!isNaN(d.getTime())) ? Utilities.formatDate(d, 'Europe/Istanbul', 'yyyy-MM-dd') : '';
}

function formatDisplayDateCell_(val, fallbackIso) {
  if (val instanceof Date && !isNaN(val.getTime())) {
    return formatTurkishDate_(val);
  }
  var s = String(val || '').trim();
  if (s && !/GMT|UTC|^\w{3}\s+\w{3}\s+\d{1,2}\s+\d{4}/i.test(s) && !/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return s;
  }
  if (s) {
    var d = new Date(s);
    if (!isNaN(d.getTime())) return formatTurkishDate_(d);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(fallbackIso || ''))) {
    var d2 = new Date(fallbackIso + 'T12:00:00+03:00');
    if (!isNaN(d2.getTime())) return formatTurkishDate_(d2);
  }
  return s || String(fallbackIso || '');
}

function formatTurkishDate_(d) {
  var months = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  var day = parseInt(Utilities.formatDate(d, 'Europe/Istanbul', 'd'), 10);
  var mon = parseInt(Utilities.formatDate(d, 'Europe/Istanbul', 'M'), 10) - 1;
  var yr = Utilities.formatDate(d, 'Europe/Istanbul', 'yyyy');
  return day + ' ' + (months[mon] || '') + ' ' + yr;
}
