/**
 * ============================================================================
 * BİLSEM Zeka Akademisi (onlinepdr.com) — ÜCRETSİZ Google E-Tablolar Backend
 * ============================================================================
 * Bu kodu Google E-Tablolar -> Uzantılar -> Apps Script içine yapıştırıp
 * "Web uygulaması" olarak dağıtın (Erişim: Herkes).
 *
 * Otomatik olarak 2 sekme oluşturur:
 *   1) Ogrenciler  -> Her öğrencinin özet başarısı + tam JSON yedeği
 *   2) Gunluk_Log  -> Günlük veli/öğretmen takip kayıtları (Tarih + Öğrenci)
 * ============================================================================
 */

const SHEET_USERS = 'Ogrenciler';
const SHEET_DAILY = 'Gunluk_Log';

function getOrCreateSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  let uSheet = ss.getSheetByName(SHEET_USERS);
  if (!uSheet) {
    uSheet = ss.insertSheet(SHEET_USERS);
    uSheet.appendRow([
      'KullaniciAdi',
      'PinHash',
      'AdSoyad',
      'Sinif',
      'ToplamSoru',
      'DogruSayisi',
      'BasariYuzde',
      'Yildiz',
      'GunlukSeri',
      'RozetSayisi',
      'OnerilenAlanlar',
      'SonGuncelleme',
      'StateJSON',
    ]);
    uSheet.setFrozenRows(1);
  }

  let dSheet = ss.getSheetByName(SHEET_DAILY);
  if (!dSheet) {
    dSheet = ss.insertSheet(SHEET_DAILY);
    dSheet.appendRow([
      'Tarih',
      'KullaniciAdi',
      'AdSoyad',
      'Sinif',
      'GunlukSoru',
      'GunlukDogru',
      'GunlukBasariYuzde',
      'KayitZamani',
    ]);
    dSheet.setFrozenRows(1);
  }

  return { uSheet, dSheet };
}

function hashPin(username, pin) {
  const raw = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(username) + '::bilsem_onlinepdr::' + String(pin)
  );
  return raw.map((b) => ('0' + ((b + 256) % 256).toString(16)).slice(-2)).join('');
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return jsonOut({ ok: true, service: 'BİLSEM Zeka Akademisi — onlinepdr.com', status: 'ready' });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const action = body.action || '';

    if (action === 'ping') {
      getOrCreateSheets();
      return jsonOut({ ok: true, message: 'Google E-Tablolar bağlantısı aktif!' });
    }

    const username = String(body.username || '').trim().toLowerCase();
    const pin = String(body.pin || '').trim();
    if (!username || !pin) {
      return jsonOut({ ok: false, error: 'Kullanıcı adı ve 4 haneli şifre gereklidir.' });
    }

    const pinHash = hashPin(username, pin);
    const { uSheet, dSheet } = getOrCreateSheets();
    const rows = uSheet.getDataRange().getValues();
    let rowIdx = -1;
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]).toLowerCase() === username) {
        rowIdx = i + 1; // 1-indexed sheet row
        break;
      }
    }

    if (action === 'register') {
      if (rowIdx !== -1) {
        return jsonOut({ ok: false, error: 'Bu kullanıcı adı zaten kayıtlı! Giriş Yap sekmesini kullanın.' });
      }
      const st = body.state || {};
      const nowStr = new Date().toLocaleString('tr-TR');
      uSheet.appendRow([
        username,
        pinHash,
        (st.profile && st.profile.name) || username,
        (st.profile && st.profile.grade) || 1,
        (st.stats && st.stats.totalAnswered) || 0,
        (st.stats && st.stats.totalCorrect) || 0,
        0,
        (st.stats && st.stats.totalStars) || 0,
        (st.stats && st.stats.streak) || 0,
        (st.badges && st.badges.length) || 0,
        '',
        nowStr,
        JSON.stringify(st),
      ]);
      return jsonOut({ ok: true, state: st });
    }

    if (action === 'login') {
      if (rowIdx === -1) {
        return jsonOut({ ok: false, error: 'Bu kullanıcı adı bulunamadı. Önce yeni öğrenci kaydı oluşturun.' });
      }
      const existingHash = String(rows[rowIdx - 1][1]);
      if (existingHash !== pinHash) {
        return jsonOut({ ok: false, error: '4 haneli şifre hatalı!' });
      }
      const savedJson = rows[rowIdx - 1][12] || '{}';
      return jsonOut({ ok: true, state: JSON.parse(savedJson) });
    }

    if (action === 'sync') {
      const st = body.state || {};
      const sum = body.summary || {};
      const nowStr = new Date().toLocaleString('tr-TR');

      if (rowIdx === -1) {
        // Auto-create row if first cloud sync
        uSheet.appendRow([
          username,
          pinHash,
          sum.name || username,
          sum.grade || 1,
          sum.totalAnswered || 0,
          sum.totalCorrect || 0,
          sum.accuracy || 0,
          sum.stars || 0,
          sum.streak || 0,
          sum.badgesCount || 0,
          sum.weakest || '',
          nowStr,
          JSON.stringify(st),
        ]);
      } else {
        const existingHash = String(rows[rowIdx - 1][1]);
        if (existingHash !== pinHash) {
          return jsonOut({ ok: false, error: 'Şifre doğrulaması başarısız.' });
        }
        // Protect against accidentally overwriting richer remote data with empty data
        const prevAnswered = Number(rows[rowIdx - 1][4]) || 0;
        const nextAnswered = Number(sum.totalAnswered) || 0;
        if (nextAnswered >= prevAnswered || prevAnswered === 0) {
          uSheet.getRange(rowIdx, 3, 1, 11).setValues([[
            sum.name || username,
            sum.grade || 1,
            nextAnswered,
            sum.totalCorrect || 0,
            sum.accuracy || 0,
            sum.stars || 0,
            sum.streak || 0,
            sum.badgesCount || 0,
            sum.weakest || '',
            nowStr,
            JSON.stringify(st),
          ]]);
        } else {
          // Return richer remote state back to client to merge!
          return jsonOut({ ok: true, state: JSON.parse(rows[rowIdx - 1][12] || '{}') });
        }
      }

      // Upsert today's row in Gunluk_Log for easy parent/teacher tracking
      if (sum.todayDate && Number(sum.todaySolved) > 0) {
        const dRows = dSheet.getDataRange().getValues();
        let dRowIdx = -1;
        for (let j = 1; j < dRows.length; j++) {
          if (String(dRows[j][0]) === String(sum.todayDate) && String(dRows[j][1]).toLowerCase() === username) {
            dRowIdx = j + 1;
            break;
          }
        }
        const dayAcc = Math.round((Number(sum.todayCorrect || 0) / Math.max(1, Number(sum.todaySolved))) * 100);
        const logValues = [
          sum.todayDate,
          username,
          sum.name || username,
          sum.grade || 1,
          Number(sum.todaySolved),
          Number(sum.todayCorrect || 0),
          dayAcc,
          nowStr,
        ];
        if (dRowIdx === -1) {
          dSheet.appendRow(logValues);
        } else {
          dSheet.getRange(dRowIdx, 1, 1, 8).setValues([logValues]);
        }
      }

      return jsonOut({ ok: true, syncedAt: nowStr });
    }

    return jsonOut({ ok: false, error: 'Geçersiz istek türü.' });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    lock.releaseLock();
  }
}
