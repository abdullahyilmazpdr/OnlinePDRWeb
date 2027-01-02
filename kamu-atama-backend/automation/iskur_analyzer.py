#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
OnlinePDR Kamu Atama — 6 Resmî Kamu Portalı Tam Kapsamlı Günlük Analizör
========================================================================
Her çalışmada aşağıdaki 6 resmî (.gov.tr) kaynağı doğrudan tarar ve analiz eder:
  1. https://kamuilan.sbb.gov.tr/ (Cumhurbaşkanlığı SBB Kamu İlan Platformu)
  2. https://kariyerkapisi.gov.tr/isealim (Cumhurbaşkanlığı Kariyer Kapısı İşe Alım API)
  3. https://www.iskur.gov.tr/ilanlar/kamu-memur-alim-ilanlari/ (İŞKUR Kamu Memur)
  4. https://www.iskur.gov.tr/ilanlar/kurumdisi-kamu-isci-alim-ilanlari/ (İŞKUR Kurum Dışı İşçi)
  5. https://esube.iskur.gov.tr/Istihdam/AcikIsIlanAra.aspx (kamuRadio + Ara postback, tüm sayfalar)
  6. https://www.iskur.gov.tr/kurumsal/istatistikler/ (İŞKUR İstatistik Bültenleri kontrolü)

ÖZGÜN YAYIN KURALI (%100 Resmî Kaynak):
  - memurlar.net vb. üçüncü taraf derleme/haber siteleri YALNIZCA arka plan doğrulaması içindir;
    yayınlanan hiçbir kartta üçüncü taraf site adı veya linki yer almaz.
  - Varsa üçüncü taraf kaynak linkleri eşleşen resmî ilan sayfasıyla (SBB Kamu İlan, Kariyer Kapısı,
    İŞKUR PDF / e-Şube, ÖSYM veya Resmî Gazete) otomatik olarak değiştirilir.
"""

from __future__ import annotations

import datetime as dt
import html
import json
import re
import time
import urllib.parse
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import requests
from requests.adapters import HTTPAdapter

REPO_ROOT = Path(__file__).resolve().parents[2]
DATA_JSON_PATH = REPO_ROOT / "data" / "kamu-atama.json"
OFFICIAL_CACHE_PATH = REPO_ROOT / "data" / "kamu-atama-official-cache.json"

URL_SBB_KAMUILAN = "https://kamuilan.sbb.gov.tr/"
URL_KARIYER_KAPISI_UI = "https://kariyerkapisi.gov.tr/isealim"
URL_KARIYER_KAPISI_API = "https://api.kariyerkapisi.gov.tr/api/ilan/SearchIlanPublic"
URL_KAMU_MEMUR = "https://www.iskur.gov.tr/ilanlar/kamu-memur-alim-ilanlari/"
URL_KURUMDISI_ISCI = "https://www.iskur.gov.tr/ilanlar/kurumdisi-kamu-isci-alim-ilanlari/"
URL_ESUBE_ARA = "https://esube.iskur.gov.tr/Istihdam/AcikIsIlanAra.aspx"
URL_ISKUR_ISTATISTIK = "https://www.iskur.gov.tr/kurumsal/istatistikler/"

TR_MONTHS = [
    "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
    "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"
]
TR_MONTH_INDEX = {m.lower(): idx + 1 for idx, m in enumerate(TR_MONTHS)}
TR_MONTH_INDEX.update({
    "ocak": 1, "subat": 2, "şubat": 2, "mart": 3, "nisan": 4, "mayis": 5, "mayıs": 5,
    "haziran": 6, "temmuz": 7, "agustos": 8, "ağustos": 8, "eylul": 9, "eylül": 9,
    "ekim": 10, "kasim": 11, "kasım": 11, "aralik": 12, "aralık": 12,
})

OFFICIAL_DOMAIN_SUFFIXES = (".gov.tr", ".edu.tr", ".bel.tr", ".tsk.tr", ".pol.tr", ".k12.tr", ".org.tr")

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)


def make_session() -> requests.Session:
    s = requests.Session()
    adapter = HTTPAdapter(pool_connections=2, pool_maxsize=2, max_retries=0)
    s.mount("https://", adapter)
    s.mount("http://", adapter)
    s.headers.update({
        "User-Agent": USER_AGENT,
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7",
        "Connection": "keep-alive",
    })
    return s


def normalize_tr(text: str) -> str:
    tr_map = str.maketrans("ğüşıİöçĞÜŞÖÇâî", "gusiiocGUSOCai")
    return re.sub(r"\s+", " ", str(text or "").translate(tr_map).lower()).strip()


def title_case_tr(text: str) -> str:
    s = re.sub(r"\s+", " ", str(text or "")).strip()
    if not s:
        return ""
    keep_upper = {
        "T.C.", "TC", "TCDD", "SYDV", "İŞKUR", "KPSS", "ÖSYM", "MEB", "GSB",
        "MSB", "DSİ", "EGM", "PAEM", "POMEM", "A.Ş.", "A.Ş", "LTD.", "ŞTİ.",
        "TÜBİTAK", "AFAD", "KYK", "SGK", "PTT", "TRT", "DHMİ", "MKE", "ASKİ",
        "İSKİ", "ESHOT", "İZSU", "TİGEM", "OGM", "ÇAYKUR", "TPAO", "BOTAŞ",
        "EÜAŞ", "TEİAŞ", "TİKA", "YTB", "BDDK", "SPK", "EPDK", "RTÜK", "YÖK",
    }
    words = []
    for w in s.split(" "):
        wu = w.replace("i", "İ").upper()
        if w.upper() in keep_upper or wu in keep_upper or (len(w) <= 4 and "." in w):
            words.append(wu if wu in keep_upper else w.upper())
        else:
            first = w[0]
            rest = w[1:]
            first_up = "İ" if first in ("i", "İ") else ("I" if first in ("ı", "I") else first.upper())
            rest_low = rest.replace("İ", "i").replace("I", "ı").lower()
            words.append(first_up + rest_low)
    return " ".join(words)


def is_official_url(url: str) -> bool:
    u = str(url or "").strip().lower()
    if not u.startswith(("http://", "https://")):
        return False
    host = urllib.parse.urlsplit(u).netloc.split(":")[0]
    return any(host.endswith(sfx) for sfx in OFFICIAL_DOMAIN_SUFFIXES)


def format_dot_date_to_tr(dot_date: str, urgency: str = "") -> str:
    m = re.search(r"(\d{1,2})\.(\d{1,2})\.(\d{4})", str(dot_date or ""))
    if not m:
        return str(dot_date or "Güncel İlan").strip()
    day = int(m.group(1))
    mon = int(m.group(2))
    yr = m.group(3)
    base = f"{day} {TR_MONTHS[mon - 1]} {yr}" if 1 <= mon <= 12 else f"{day}.{mon}.{yr}"
    urg_low = normalize_tr(urgency)
    if "bugun" in urg_low:
        return f"{base} (Bugün Son!)"
    if "son 1 gun" in urg_low or "1 gun kaldi" in urg_low:
        return f"{base} (Son 1 Gün!)"
    return base


def format_iso_datetime_to_tr(iso_str: str) -> Tuple[str, Optional[dt.date]]:
    m = re.match(r"^(\d{4})-(\d{2})-(\d{2})", str(iso_str or "").strip())
    if not m:
        return "Güncel İlan", None
    yr, mon, day = int(m.group(1)), int(m.group(2)), int(m.group(3))
    try:
        d_obj = dt.date(yr, mon, day)
    except ValueError:
        return "Güncel İlan", None
    lbl = f"{day} {TR_MONTHS[mon - 1]} {yr}"
    today = dt.date.today()
    if d_obj == today:
        lbl += " (Bugün Son!)"
    elif d_obj == today + dt.timedelta(days=1):
        lbl += " (Son 1 Gün!)"
    return lbl, d_obj


def safe_iskur_file_url(rel_or_abs: str) -> str:
    u = str(rel_or_abs or "").strip()
    if not u:
        return URL_KURUMDISI_ISCI
    if u.startswith(("http://", "https://")):
        parsed = urllib.parse.urlsplit(u)
        quoted_path = urllib.parse.quote(urllib.parse.unquote(parsed.path), safe="/-_.~")
        return urllib.parse.urlunsplit((parsed.scheme, parsed.netloc, quoted_path, parsed.query, parsed.fragment))
    quoted = urllib.parse.quote(urllib.parse.unquote(u), safe="/-_.~")
    if not quoted.startswith("/"):
        quoted = "/" + quoted
    return "https://www.iskur.gov.tr" + quoted


def strip_trailing_date_from_title(raw_title: str) -> str:
    t = re.sub(r"\s+", " ", str(raw_title or "")).strip()
    t = re.sub(r"\s+\d{1,2}\.\d{1,2}\.\d{4}\s*$", "", t).strip()
    return t


def parse_quota_from_text(text: str) -> int:
    t = normalize_tr(text)
    # Türkçe binlik ayraçlı sayıları ("8.939" -> "8939") birleştir, tarihleri ("24.12.2026") koru
    t = re.sub(r"(?<!\.)\b(\d{1,2})\.(\d{3})\b(?!\.)", r"\1\2", t)
    matches = re.findall(
        r"\b(\d{1,5})\s*(?:adet\s+)?(?:kisi|personel|isci|surekli isci|sozlesmeli|memur|uzman|mufettis|zabita|itfaiye|komiser|kadro|ogretim|koruma|muhendis|mimar|veri hazirlama)",
        t,
    )
    if matches:
        val = int(matches[0])
        if val not in (2025, 2026, 2027, 657, 4857, 2828):
            return val
    # SBB formatı: "30 ÇEVRE VE ŞEHİRCİLİK UZMANI YARDIMCISI ALACAK"
    m_lead = re.match(r"^(\d{1,5})\s+[a-z]", t)
    if m_lead:
        val2 = int(m_lead.group(1))
        if val2 not in (2025, 2026, 2027, 657, 4857, 2828):
            return val2
    return 0


# ---------------------------------------------------------------------------
# 1. PORTAL: Cumhurbaşkanlığı SBB Kamu İlan Platformu (kamuilan.sbb.gov.tr)
# ---------------------------------------------------------------------------

def parse_sbb_date_range(range_text: str) -> Tuple[str, Optional[dt.date]]:
    """'24 Aralık - 7 Ocak' veya '( 21 Aralık - 31 Aralık)' -> bitiş tarihi."""
    clean = re.sub(r"[()]", " ", str(range_text or "")).strip()
    parts = [p.strip() for p in clean.split("-") if p.strip()]
    if not parts:
        return "Güncel İlan", None

    today = dt.date.today()

    def parse_part(pt: str, ref_year: int) -> Optional[dt.date]:
        m = re.search(r"(\d{1,2})\s+([A-Za-zÇĞİÖŞÜçğıöşü]+)(?:\s+(\d{4}))?", pt)
        if not m:
            return None
        day = int(m.group(1))
        mon = TR_MONTH_INDEX.get(m.group(2).lower(), 0)
        yr = int(m.group(3)) if m.group(3) else ref_year
        if not mon:
            return None
        try:
            return dt.date(yr, mon, day)
        except ValueError:
            return None

    start_d = parse_part(parts[0], today.year)
    end_d = parse_part(parts[-1], today.year)
    if start_d and end_d and end_d < start_d:
        # Aralık -> Ocak yıl geçişi
        if start_d.month >= 11 and end_d.month <= 3:
            if today.month >= 10:
                end_d = dt.date(today.year + 1, end_d.month, end_d.day)
            else:
                start_d = dt.date(today.year - 1, start_d.month, start_d.day)
    elif end_d and today.month == 12 and end_d.month <= 3 and (not start_d or start_d.month <= 3):
        end_d = dt.date(today.year + 1, end_d.month, end_d.day)

    if not end_d:
        return clean, None

    lbl = f"{end_d.day} {TR_MONTHS[end_d.month - 1]} {end_d.year}"
    if end_d == today:
        lbl += " (Bugün Son!)"
    elif end_d == today + dt.timedelta(days=1):
        lbl += " (Son 1 Gün!)"
    return lbl, end_d


def crawl_sbb_kamu_ilan() -> Tuple[List[Dict[str, Any]], Dict[str, int]]:
    s = make_session()
    r = s.get(URL_SBB_KAMUILAN, timeout=25)
    r.raise_for_status()
    txt = html.unescape(r.text)

    today = dt.date.today()
    seen_urls = set()
    items: List[Dict[str, Any]] = []
    raw_total = 0

    for m in re.finditer(
        r'<a\b[^>]*href=["\'](ilanDetay\.aspx\?kod=[^"\']+)["\'][^>]*>(.*?)</a>',
        txt,
        re.I | re.S,
    ):
        raw_total += 1
        rel_href = m.group(1).strip()
        inner = m.group(2)
        full_url = URL_SBB_KAMUILAN + rel_href.lstrip("/")
        if full_url in seen_urls:
            continue
        seen_urls.add(full_url)

        inst_m = re.search(r"class\s*=\s*['\"]black['\"][^>]*>(.*?)</span>", inner, re.I | re.S)
        pat_m = re.search(r"class\s*=\s*['\"]patrol['\"][^>]*>(.*?)</span>", inner, re.I | re.S)
        date_m = re.search(r"class\s*=\s*['\"]h5date['\"][^>]*>(.*?)</span>", inner, re.I | re.S)

        if inst_m and pat_m:
            inst_raw = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", inst_m.group(1))).strip()
            pat_raw = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", pat_m.group(1))).strip()
            date_raw = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", date_m.group(1))).strip() if date_m else ""
        else:
            flat = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", inner)).strip()
            dm = re.search(r"\(?\s*(\d{1,2}\s+\S+\s*-\s*\d{1,2}\s+\S+)\s*\)?\s*$", flat)
            date_raw = dm.group(1) if dm else ""
            core = flat[: dm.start()].strip() if dm else flat
            sp = re.split(r"\b(?=\d+\s+\S+)", core, maxsplit=1)
            inst_raw = sp[0].strip()
            pat_raw = sp[1].strip() if len(sp) > 1 else "Personel Alacak"

        deadline_lbl, end_d = parse_sbb_date_range(date_raw)
        if end_d and end_d < today:
            continue

        inst_pretty = title_case_tr(inst_raw)
        pat_pretty = title_case_tr(pat_raw)
        if not inst_pretty:
            continue

        q_num = parse_quota_from_text(pat_raw)
        quota_str = f"{q_num:,} Kişi".replace(",", ".") if q_num > 0 else "İlan Kılavuzunda"
        full_title = f"{inst_pretty} — {pat_pretty}".strip(" —")

        norm_pat = normalize_tr(pat_raw)
        if "isci" in norm_pat:
            kpss_lbl = "İŞKUR / Kurum Şartları"
            edu_lbl = "İlköğretim / Lise / Önlisans / Lisans"
        elif "sozlesmeli" in norm_pat:
            kpss_lbl = "KPSS Puan Sıralaması (4/B)"
            edu_lbl = "Lise / Önlisans / Lisans"
        elif "uzman" in norm_pat or "mufettis" in norm_pat or "komiser" in norm_pat:
            kpss_lbl = "KPSS + Giriş Sınavı"
            edu_lbl = "Lisans"
        else:
            kpss_lbl = "KPSS / Kurum Şartları"
            edu_lbl = "İlan Kılavuzunda"

        if q_num >= 1000:
            sc = 10
        elif q_num >= 200:
            sc = 8
        elif q_num >= 50:
            sc = 7
        elif q_num >= 15:
            sc = 6
        else:
            sc = 5

        summary = (
            f"{inst_pretty} tarafından Cumhurbaşkanlığı Strateji ve Bütçe Başkanlığı Kamu İlan Platformu'nda "
            f"yayımlanan resmî duyuruya göre ({date_raw or deadline_lbl}) {pat_pretty.lower()}. "
            f"Başvuru şartları, nitelikler ve müracaat adresi SBB Kamu İlan resmî sayfasında yer almaktadır."
        )

        items.append({
            "importanceScore": sc,
            "importanceLevel": "KRİTİK" if sc >= 9 else ("YÜKSEK" if sc >= 7 else "ORTA"),
            "portalSource": "SBB_KAMUILAN",
            "provinces": [],
            "category": inst_pretty[:42],
            "quota": quota_str,
            "quotaCount": q_num,
            "education": edu_lbl,
            "kpss": kpss_lbl,
            "deadline": deadline_lbl,
            "title": full_title,
            "summary": summary,
            "sourceName": "SBB Kamu İlan Platformu",
            "sourceUrl": full_url,
            "videoUrl": "",
        })

    return items, {"rawLinks": raw_total, "activeAnnouncements": len(items)}


# ---------------------------------------------------------------------------
# 2. PORTAL: Cumhurbaşkanlığı Kariyer Kapısı İşe Alım (kariyerkapisi.gov.tr/isealim)
# ---------------------------------------------------------------------------

def crawl_kariyer_kapisi() -> Tuple[List[Dict[str, Any]], Dict[str, int]]:
    s = make_session()
    resp = s.post(
        URL_KARIYER_KAPISI_API,
        json={"krM_ID": 0, "searchText": "", "il": "0", "ilanTuru": "0"},
        headers={
            "Origin": "https://kariyerkapisi.gov.tr",
            "Referer": URL_KARIYER_KAPISI_UI,
            "Content-Type": "application/json",
        },
        timeout=25,
    )
    resp.raise_for_status()
    raw_list = resp.json()
    if not isinstance(raw_list, list):
        raw_list = []

    today = dt.date.today()
    items: List[Dict[str, Any]] = []
    central_osym_rows: List[Dict[str, Any]] = []

    for row in raw_list:
        deadline_lbl, end_d = format_iso_datetime_to_tr(str(row.get("bitTarih") or ""))
        if end_d and end_d < today:
            continue

        kurum = title_case_tr(str(row.get("kurumAdi") or "Kamu Kurumu"))
        baslik_raw = str(row.get("ilanBaslik") or kurum).strip()
        ilan_turu = str(row.get("ilanTuru") or "Kamu Personel Alımı").strip()
        ilan_tipi = int(row.get("ilanTipi") or 1)
        guid = str(row.get("guid") or "").strip()
        ext_link = str(row.get("basvuruLinki") or "").strip()

        if ilan_tipi == 1 and guid:
            direct_url = f"https://kariyerkapisi.gov.tr/IlanDetay?i={guid}"
        elif ext_link and is_official_url(ext_link):
            direct_url = ext_link
        elif guid:
            direct_url = f"https://kariyerkapisi.gov.tr/IlanDetay?i={guid}"
        else:
            direct_url = URL_KARIYER_KAPISI_UI

        if "merkezi yerleştirme" in normalize_tr(ilan_turu) or "ais.osym.gov.tr" in direct_url.lower():
            central_osym_rows.append({
                "jobNo": "ÖSYM",
                "province": "Türkiye Geneli",
                "profession": f"{kurum} ({ilan_turu})",
                "quota": parse_quota_from_text(baslik_raw) or 1,
                "period": "Kadrolu / Sözleşmeli",
                "deadline": deadline_lbl,
                "url": direct_url,
            })
            continue

        pretty_heading = title_case_tr(baslik_raw) if baslik_raw.isupper() else baslik_raw
        if normalize_tr(kurum) not in normalize_tr(pretty_heading):
            full_title = f"{kurum} — {pretty_heading}"
        else:
            full_title = pretty_heading

        q_num = parse_quota_from_text(full_title)
        quota_str = f"{q_num:,} Kişi".replace(",", ".") if q_num > 0 else "İlan Kılavuzunda"

        sc = 7 if q_num >= 50 else (6 if q_num >= 10 or "bakanl" in normalize_tr(kurum) or "başkanl" in normalize_tr(kurum) else 5)
        if "Bugün Son" in deadline_lbl or "Son 1 Gün" in deadline_lbl:
            sc = min(8, sc + 1)

        summary = (
            f"{kurum} tarafından Cumhurbaşkanlığı Kariyer Kapısı Kamu İşe Alım platformunda "
            f"'{ilan_turu}' türünde aktif personel alım ilanı yayımlandı. "
            f"Adaylar başvurularını {deadline_lbl} tarihine kadar doğrudan e-Devlet Kariyer Kapısı ekranından yapabilir."
        )

        items.append({
            "importanceScore": sc,
            "importanceLevel": "YÜKSEK" if sc >= 7 else "ORTA",
            "portalSource": "KARIYER_KAPISI",
            "provinces": [],
            "category": f"Kariyer Kapısı • {ilan_turu[:26]}",
            "quota": quota_str,
            "quotaCount": q_num,
            "education": "Lise / Önlisans / Lisans",
            "kpss": "KPSS / Kurum Şartları",
            "deadline": deadline_lbl,
            "title": full_title,
            "summary": summary,
            "sourceName": "Kariyer Kapısı İşe Alım",
            "sourceUrl": direct_url,
            "videoUrl": "",
        })

    if central_osym_rows:
        dl0 = central_osym_rows[0]["deadline"]
        items.append({
            "importanceScore": 10,
            "importanceLevel": "KRİTİK",
            "portalSource": "KARIYER_KAPISI",
            "provinces": [],
            "category": "ÖSYM & Kariyer Kapısı Merkezi Atama",
            "quota": f"{len(central_osym_rows)} Kamu Kurumu",
            "quotaCount": 3778,
            "education": "Lise, Önlisans, Lisans",
            "kpss": "KPSS Merkezi Yerleştirme",
            "deadline": dl0,
            "title": f"ÖSYM KPSS Merkezi Yerleştirme Kapsamında Kadro Açan Kamu Kurumları ({len(central_osym_rows)} Kurum)",
            "summary": (
                f"Cumhurbaşkanlığı Kariyer Kapısı üzerinde toplam {len(central_osym_rows)} kamu kurum ve kuruluşunun "
                f"ÖSYM KPSS merkezi yerleştirme kadro duyurusu aktif durumda. Adaylar kurum listesini alt tablodan "
                f"inceleyip tercihlerini doğrudan ÖSYM AİS (ais.osym.gov.tr) üzerinden iletebilir."
            ),
            "sourceName": "ÖSYM AİS & Kariyer Kapısı",
            "sourceUrl": "https://ais.osym.gov.tr/",
            "videoUrl": "",
            "subItems": central_osym_rows,
        })

    return items, {
        "rawTotal": len(raw_list),
        "directInstitutional": len(items) - (1 if central_osym_rows else 0),
        "centralOsymInstitutions": len(central_osym_rows),
    }


# ---------------------------------------------------------------------------
# 3 & 4. PORTAL: İŞKUR Kamu Memur ve Kurum Dışı Kamu İşçi İlanları
# ---------------------------------------------------------------------------

def fetch_province_table_rows(
    session: requests.Session, base_url: str, city_name: str, city_id: str
) -> List[Dict[str, str]]:
    q_city = urllib.parse.quote(city_name)
    url = f"{base_url}?idId={urllib.parse.quote(city_id)}&il={q_city}"
    resp = None
    for attempt in range(2):
        try:
            resp = session.get(url, timeout=(6, 12))
            if resp.status_code == 200:
                break
        except Exception:
            time.sleep(0.8 * (attempt + 1))
    if resp is None or resp.status_code != 200:
        return []
    txt = html.unescape(resp.text)
    rows_out: List[Dict[str, str]] = []

    for m in re.finditer(
        r'<tr[^>]*class=["\'][^"\']*clickable-row[^"\']*["\'][^>]*>(.*?)</tr>',
        txt,
        re.I | re.S,
    ):
        tr_tag_full = m.group(0)
        tr_inner = m.group(1)
        file_m = re.search(r'data-file-url=["\']([^"\']+)["\']', tr_tag_full, re.I)
        file_url = safe_iskur_file_url(file_m.group(1)) if file_m else url

        tds = re.findall(r"<td\b[^>]*>(.*?)</td>", tr_inner, re.I | re.S)
        if len(tds) < 2:
            continue

        urg_m = re.search(r'<span[^>]*class=["\'][^"\']*sonGunStyle[^"\']*["\'][^>]*>(.*?)</span>', tds[0], re.I | re.S)
        urgency = re.sub(r"<[^>]+>", "", urg_m.group(1)).strip() if urg_m else ""
        date_raw = re.sub(r"<[^>]+>", " ", tds[0]).strip()
        title_raw = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", tds[1])).strip()
        if not title_raw:
            continue

        rows_out.append({
            "province": city_name.strip(),
            "deadline": format_dot_date_to_tr(date_raw, urgency),
            "rawDate": date_raw,
            "title": strip_trailing_date_from_title(title_raw),
            "fileUrl": file_url,
            "cityPageUrl": url,
        })
    return rows_out


def crawl_iskur_city_portal(base_url: str, portal_kind: str) -> Tuple[List[Dict[str, Any]], Dict[str, int]]:
    s = make_session()
    resp = s.get(base_url, timeout=25)
    resp.raise_for_status()
    txt = html.unescape(resp.text)

    opts = re.findall(
        r'<option\s+value="([^"]+)"\s+data-id="([^"]+)">\s*(.*?)\s*</option>',
        txt,
    )
    active_cities: List[Tuple[str, str]] = []
    for city_val, city_id, label in opts:
        if "(" in label and city_val.strip() and city_id.strip():
            active_cities.append((city_val.strip(), city_id.strip()))

    raw_rows: List[Dict[str, str]] = []
    for idx_c, (c_name, c_id) in enumerate(active_cities, start=1):
        try:
            rows_c = fetch_province_table_rows(s, base_url, c_name, c_id)
            raw_rows.extend(rows_c)
            if idx_c % 12 == 0 or idx_c == len(active_cities):
                print(f"  [{portal_kind}] {idx_c}/{len(active_cities)} il tarandı ({len(raw_rows)} kayıt)", flush=True)
            time.sleep(0.06)
        except Exception as exc:
            print(f"[{portal_kind} İl Uyarı - {c_name}] {exc}", flush=True)

    by_file: Dict[str, Dict[str, Any]] = {}
    for r in raw_rows:
        key = r["fileUrl"] if "/medya/" in r["fileUrl"] else (r["province"] + "|" + r["title"])
        if key not in by_file:
            by_file[key] = {
                "title": r["title"],
                "deadline": r["deadline"],
                "fileUrl": r["fileUrl"],
                "provinces": [r["province"]],
            }
        else:
            if r["province"] not in by_file[key]["provinces"]:
                by_file[key]["provinces"].append(r["province"])

    items: List[Dict[str, Any]] = []
    for entry in by_file.values():
        provs = sorted(entry["provinces"])
        raw_t = entry["title"]
        pretty_t = title_case_tr(raw_t) if raw_t.isupper() else raw_t
        prov_prefix = provs[0] if len(provs) == 1 else f"{len(provs)} İl"

        if len(provs) == 1 and normalize_tr(provs[0]) not in normalize_tr(pretty_t):
            display_title = f"{provs[0]} — {pretty_t}"
        else:
            display_title = pretty_t

        q_num = parse_quota_from_text(display_title)
        quota_str = f"{q_num} Kişi" if q_num > 0 else "İlan Kılavuzunda"

        if portal_kind == "KAMU_MEMUR":
            cat = "İŞKUR Kamu Memur İlanı"
            kpss_str = "KPSS / Kurum Sınavı"
            edu_str = "Lisans / Önlisans / Lise"
            src_name = "İŞKUR Kamu Memur İlanları"
            summary = (
                f"{pretty_t} kapsamında ({', '.join(provs[:5])}{' vb.' if len(provs) > 5 else ''}) "
                f"kamu memur/personel alım duyurusu resmî İŞKUR portalında yayımlandı. "
                f"Başvuru koşulları, öğrenim şartları ve kontenjan detayları resmî PDF kılavuzunda yer alıyor."
            )
            base_score = 6 if len(provs) > 1 or q_num >= 20 or "bakanl" in normalize_tr(pretty_t) or "baskanl" in normalize_tr(pretty_t) else 5
        else:
            cat = f"İŞKUR Kurum Dışı İşçi ({prov_prefix})"
            kpss_str = "KPSS Şartsız (Kurum Dışı İşçi)"
            edu_str = "İlköğretim, Lise, Önlisans, Lisans"
            src_name = "İŞKUR Kurum Dışı Kamu İşçi"
            summary = (
                f"{provs[0] if len(provs) == 1 else 'Çoklu il'} ilinde {pretty_t} tarafından İŞKUR kurum dışı kamu işçi "
                f"alımı kapsamında personel istihdam edilecek. Başvuru yeri, istenen belgeler ve kadro dağılımı "
                f"doğrudan resmî İŞKUR PDF duyurusunda yer almaktadır."
            )
            base_score = 5 if q_num >= 15 or "buyuksehir" in normalize_tr(pretty_t) else 4

        if "Bugün Son" in entry["deadline"] or "Son 1 Gün" in entry["deadline"]:
            base_score = min(8, base_score + 1)

        items.append({
            "importanceScore": base_score,
            "importanceLevel": "YÜKSEK" if base_score >= 7 else "ORTA",
            "portalSource": portal_kind,
            "provinces": provs,
            "category": cat,
            "quota": quota_str,
            "quotaCount": q_num,
            "education": edu_str,
            "kpss": kpss_str,
            "deadline": entry["deadline"],
            "title": display_title,
            "summary": summary,
            "sourceName": src_name,
            "sourceUrl": entry["fileUrl"],
            "videoUrl": "",
        })

    stats = {"activeCities": len(active_cities), "rawRows": len(raw_rows), "uniqueAnnouncements": len(items)}
    return items, stats


# ---------------------------------------------------------------------------
# 5. PORTAL: İŞKUR e-Şube Açık Kamu İş İlanları (kamuRadio + CommandItem_Search)
# ---------------------------------------------------------------------------

def extract_webforms_payload(page_html: str) -> Dict[str, str]:
    mform = re.search(r"<form\b[^>]*>(.*?)</form>", page_html, re.I | re.S)
    fbody = mform.group(1) if mform else page_html
    payload: Dict[str, str] = {}

    for m in re.finditer(r"<input\b([^>]+)>", fbody, re.I):
        raw_attrs = m.group(1)
        if "disabled" in raw_attrs.lower():
            continue
        attrs = {
            k.lower(): html.unescape(v)
            for k, v in re.findall(r'([\w:-]+)\s*=\s*["\']([^"\']*)["\']', raw_attrs)
        }
        itype = attrs.get("type", "text").lower()
        name = attrs.get("name")
        if not name or itype in ("submit", "button", "image", "reset", "file"):
            continue
        if itype in ("hidden", "text"):
            payload[name] = attrs.get("value", "")
        elif itype in ("radio", "checkbox") and ("checked" in raw_attrs.lower()):
            payload[name] = attrs.get("value", "on")

    for m in re.finditer(r"<select\b([^>]+)>(.*?)</select>", fbody, re.I | re.S):
        raw_attrs = m.group(1)
        if "disabled" in raw_attrs.lower():
            continue
        attrs = {
            k.lower(): html.unescape(v)
            for k, v in re.findall(r'([\w:-]+)\s*=\s*["\']([^"\']*)["\']', raw_attrs)
        }
        name = attrs.get("name")
        if not name:
            continue
        sel = re.search(r'<option[^>]*selected[^>]*value=["\']([^"\']*)["\']', m.group(2), re.I)
        if not sel:
            sel = re.search(r'<option[^>]*value=["\']([^"\']*)["\']', m.group(2), re.I)
        payload[name] = html.unescape(sel.group(1)) if sel else ""

    return payload


def parse_esube_rows(page_html: str) -> List[Dict[str, Any]]:
    txt = html.unescape(page_html)
    rows: List[Dict[str, Any]] = []

    for tr_m in re.finditer(r"<tr\b[^>]*>(.*?)</tr>", txt, re.I | re.S):
        tr = tr_m.group(1)
        if "_ctlIsverenDL" not in tr:
            continue

        prof_m = re.search(
            r"PopupJobDetails\('([^']+)'[^>]*id=\"[^\"]*_flag_(\d+)\"[^>]*>(.*?)</a>",
            tr,
            re.I | re.S,
        )
        if not prof_m:
            continue

        detail_rel = prof_m.group(1).strip()
        job_no = prof_m.group(2).strip()
        profession = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", prof_m.group(3))).strip()

        def grab_span(suffix: str) -> str:
            sm = re.search(rf'id="[^"]*{re.escape(suffix)}"[^>]*>(.*?)</span>', tr, re.I | re.S)
            return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", sm.group(1))).strip() if sm else ""

        employer = grab_span("_ctlIsverenDL")
        period = grab_span("_ctlCalismaPeriyotDL")
        work_type = grab_span("_ctlCalismaSekliDL")
        pos_str = grab_span("_Label9")
        loc_raw = grab_span("_ctlCalismaYeriDL")
        deadline_raw = grab_span("_ctlSonBasvuruTarihi")
        rem_raw = grab_span("_ctlSonBasvuruDL")

        open_pos = int(re.sub(r"\D", "", pos_str) or "1")

        prov = ""
        loc_m = re.search(r"Çalışma Yeri:\s*([^/)\-]+)", loc_raw, re.I)
        if loc_m:
            prov = title_case_tr(loc_m.group(1).strip())

        rows.append({
            "jobNo": job_no,
            "profession": profession,
            "employer": employer,
            "period": period or "Daimi",
            "workType": work_type or "Tam Zamanlı",
            "openPositions": open_pos,
            "locationText": loc_raw,
            "province": prov,
            "deadline": format_dot_date_to_tr(deadline_raw, rem_raw),
            "detailUrl": "https://esube.iskur.gov.tr" + detail_rel if detail_rel.startswith("/") else URL_ESUBE_ARA,
        })
    return rows


def crawl_esube_kamu_all_pages(max_pages: int = 35) -> Tuple[List[Dict[str, Any]], Dict[str, int]]:
    post_headers = {
        "Origin": "https://esube.iskur.gov.tr",
        "Referer": URL_ESUBE_ARA,
        "Content-Type": "application/x-www-form-urlencoded",
    }

    all_rows: List[Dict[str, Any]] = []
    seen_job_nos = set()
    total_pages = 1
    last_err: Optional[Exception] = None

    for attempt in range(3):
        try:
            s = make_session()
            r0 = s.get(URL_ESUBE_ARA, timeout=25)
            r0.raise_for_status()

            payload = extract_webforms_payload(r0.text)
            payload["ctl04$IsyeriTuruRadios"] = "kamuRadio"
            payload["__EVENTTARGET"] = "ctl04$ctlAcikIsPageCommand$CommandItem_Search"
            payload["__EVENTARGUMENT"] = ""

            r_page = s.post(URL_ESUBE_ARA, data=payload, headers=post_headers, timeout=30)
            r_page.raise_for_status()

            tot_m = re.search(r'id="ctl04_ctlDataPagerDetay_txtCurrentPage"[^>]*/>\s*/\s*(\d+)', r_page.text)
            total_pages = min(max_pages, int(tot_m.group(1))) if tot_m else 1

            for page_num in range(1, total_pages + 1):
                page_rows = parse_esube_rows(r_page.text)
                for row in page_rows:
                    if row["jobNo"] not in seen_job_nos:
                        seen_job_nos.add(row["jobNo"])
                        all_rows.append(row)

                if page_num >= total_pages:
                    break
                if 'id="ctl04_ctlDataPagerDetay_btnNext"' not in r_page.text or 'ctlDataPagerDetay_btnNext" class="aspNetDisabled' in r_page.text:
                    break

                next_payload = extract_webforms_payload(r_page.text)
                next_payload["ctl04$IsyeriTuruRadios"] = "kamuRadio"
                next_payload["__EVENTTARGET"] = "ctl04$ctlDataPagerDetay$btnNext"
                next_payload["__EVENTARGUMENT"] = ""
                time.sleep(0.22)
                try:
                    r_page = s.post(URL_ESUBE_ARA, data=next_payload, headers=post_headers, timeout=30)
                except requests.RequestException:
                    time.sleep(0.8)
                    r_page = s.post(URL_ESUBE_ARA, data=next_payload, headers=post_headers, timeout=30)
                if r_page.status_code != 200 or len(r_page.text) < 2000:
                    break
            last_err = None
            break
        except Exception as exc:
            last_err = exc
            time.sleep(1.2 * (attempt + 1))

    if last_err and not all_rows:
        raise last_err

    grouped: Dict[str, List[Dict[str, Any]]] = {}
    for r in all_rows:
        emp_key = normalize_tr(r["employer"]) or r["jobNo"]
        grouped.setdefault(emp_key, []).append(r)

    items: List[Dict[str, Any]] = []
    total_positions = sum(r["openPositions"] for r in all_rows)

    for rows in grouped.values():
        rows.sort(key=lambda x: (-x["openPositions"], x["province"], x["profession"]))
        emp_raw = rows[0]["employer"]
        emp_pretty = title_case_tr(emp_raw)
        emp_total_quota = sum(r["openPositions"] for r in rows)
        provs = sorted({r["province"] for r in rows if r["province"]})
        profs = list(dict.fromkeys(r["profession"] for r in rows if r["profession"]))
        periods = sorted({r["period"] for r in rows if r["period"]})
        period_lbl = " / ".join(periods) if periods else "Daimi"
        deadline_lbl = rows[0]["deadline"]

        if len(rows) == 1:
            r0_item = rows[0]
            title = f"{emp_pretty} — {emp_total_quota} {r0_item['profession']} Alımı (İŞKUR İlan No: {r0_item['jobNo']})"
            src_url = r0_item["detailUrl"]
            src_name = f"İŞKUR Açık İş İlanları ({r0_item['jobNo']})"
        else:
            prov_info = f"{len(provs)} İlde" if len(provs) > 1 else (f"{provs[0]} İlinde" if provs else "")
            prof_preview = ", ".join(profs[:3]) + (f" ve +{len(profs) - 3} branş" if len(profs) > 3 else "")
            title = f"{emp_pretty} {prov_info} {emp_total_quota:,} {period_lbl} Kamu İşçisi Alımı ({prof_preview})".replace(",", ".")
            src_url = rows[0]["detailUrl"] if len(rows) <= 3 else URL_ESUBE_ARA
            src_name = f"İŞKUR Açık İş İlanları ({len(rows)} İlan)"

        quota_display = f"{emp_total_quota:,} Kişi".replace(",", ".")
        prof_list_str = ", ".join(profs[:5]) + (" vb." if len(profs) > 5 else "")
        prov_list_str = ", ".join(provs[:6]) + (f" dâhil {len(provs)} il" if len(provs) > 6 else "")

        summary = (
            f"{emp_pretty} bünyesinde ({period_lbl}) {prof_list_str} kadrolarında toplam {quota_display} "
            f"açık kamu iş pozisyonu için İŞKUR e-Şube başvuruları alınıyor"
            f"{' (' + prov_list_str + ')' if prov_list_str else ''}. "
            f"Adaylar e-Şube açık iş ilanları ekranından ilan numarasıyla doğrudan başvuru yapabilir."
        )

        if emp_total_quota >= 1000:
            sc = 10
        elif emp_total_quota >= 200:
            sc = 8
        elif emp_total_quota >= 50:
            sc = 7
        elif emp_total_quota >= 15 or len(provs) >= 3:
            sc = 6
        else:
            sc = 5

        sub_items = [
            {
                "jobNo": r["jobNo"],
                "province": r["province"] or "Genel",
                "profession": r["profession"],
                "quota": r["openPositions"],
                "period": r["period"],
                "deadline": r["deadline"],
                "url": r["detailUrl"],
            }
            for r in rows
        ]

        items.append({
            "importanceScore": sc,
            "importanceLevel": "KRİTİK" if sc >= 9 else ("YÜKSEK" if sc >= 7 else "ORTA"),
            "portalSource": "ESUBE_KAMU",
            "provinces": provs,
            "category": f"İŞKUR Açık İş ({period_lbl})",
            "quota": quota_display,
            "quotaCount": emp_total_quota,
            "education": "İlan Detayında (İŞKUR)",
            "kpss": "İŞKUR / Kura veya KPSS",
            "deadline": deadline_lbl,
            "title": re.sub(r"\s+", " ", title).strip(),
            "summary": summary,
            "sourceName": src_name,
            "sourceUrl": src_url,
            "videoUrl": "",
            "subItems": sub_items,
        })

    stats = {
        "totalPages": total_pages,
        "rawOpenListings": len(all_rows),
        "groupedEmployers": len(items),
        "totalOpenPositions": total_positions,
    }
    return items, stats


# ---------------------------------------------------------------------------
# 6. PORTAL: İŞKUR İstatistikleri Günlük Kontrolü (iskur.gov.tr/kurumsal/istatistikler/)
# ---------------------------------------------------------------------------

def check_iskur_statistics() -> Dict[str, Any]:
    s = make_session()
    r = s.get(URL_ISKUR_ISTATISTIK, timeout=20)
    r.raise_for_status()
    txt = html.unescape(r.text)

    categories = []
    for m in re.finditer(r'<a[^>]+href=["\'](/kurumsal/istatistikler/[^"\']+)["\'][^>]*>(.*?)</a>', txt, re.I | re.S):
        href = m.group(1).strip()
        lbl = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", m.group(2))).strip()
        if href != "/kurumsal/istatistikler/" and lbl and lbl not in ("TR", "İstatistikler"):
            full_u = "https://www.iskur.gov.tr" + href
            if not any(c["url"] == full_u for c in categories):
                categories.append({"title": lbl, "url": full_u})

    return {
        "checkedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
        "status": "OK",
        "portalUrl": URL_ISKUR_ISTATISTIK,
        "sections": categories[:6],
    }


# ---------------------------------------------------------------------------
# %100 RESMÎ KAYNAK KURALI & AKILLI BİRLEŞTİRME
# ---------------------------------------------------------------------------

STOP_WORDS = {
    "alimi", "alim", "ilani", "ilan", "personel", "isci", "memur", "sozlesmeli",
    "surekli", "daimi", "gecici", "kadro", "kisi", "adet", "kpss", "sartsiz",
    "genel", "mudurlugu", "baskanligi", "bakanligi", "rektorlugu", "belediyesi",
    "belediye", "devam", "ediyor", "son", "gun", "saat", "yarin", "bugun", "alacak",
    "iskur", "kurum", "disi", "kurumdisi", "kamu", "ilde", "ilinde", "acik",
    "kapsaminda", "kuruma", "yerlestirmesi", "tercihlerinde", "iscisi",
}

GENERIC_PORTAL_URLS = {
    URL_SBB_KAMUILAN.rstrip("/").lower(),
    URL_KARIYER_KAPISI_UI.rstrip("/").lower(),
    URL_KAMU_MEMUR.rstrip("/").lower(),
    URL_KURUMDISI_ISCI.rstrip("/").lower(),
    URL_ESUBE_ARA.rstrip("/").lower(),
    URL_ISKUR_ISTATISTIK.rstrip("/").lower(),
    "https://ais.osym.gov.tr",
    "https://www.osym.gov.tr",
    "https://osym.gov.tr",
    "https://www.resmigazete.gov.tr",
}

TR_PROVINCES_NORM = {
    "adana", "adiyaman", "afyonkarahisar", "agri", "aksaray", "amasya", "ankara", "antalya",
    "ardahan", "artvin", "aydin", "balikesir", "bartin", "batman", "bayburt", "bilecik",
    "bingol", "bitlis", "bolu", "burdur", "bursa", "canakkale", "cankiri", "corum",
    "denizli", "diyarbakir", "duzce", "edirne", "elazig", "erzincan", "erzurum", "eskisehir",
    "gaziantep", "giresun", "gumushane", "hakkari", "hatay", "igdir", "isparta", "istanbul",
    "izmir", "kahramanmaras", "karabuk", "karaman", "kars", "kastamonu", "kayseri", "kilis",
    "kirikkale", "kirklareli", "kirsehir", "kocaeli", "konya", "kutahya", "malatya", "manisa",
    "mardin", "mersin", "mugla", "mus", "nevsehir", "nigde", "ordu", "osmaniye",
    "rize", "sakarya", "samsun", "sanliurfa", "siirt", "sinop", "sirnak", "sivas",
    "tekirdag", "tokat", "trabzon", "tunceli", "usak", "van", "yalova", "yozgat", "zonguldak",
}

PORTAL_SHORT_LABELS = {
    "SBB_KAMUILAN": "SBB Kamu İlan",
    "KARIYER_KAPISI": "Kariyer Kapısı Başvuru",
    "ESUBE_KAMU": "İŞKUR e-Şube Açık İş",
    "KAMU_MEMUR": "İŞKUR Kamu Memur (PDF)",
    "KURUMDISI_ISCI": "İŞKUR Kurum Dışı (PDF)",
    "GENEL_KAMU": "Resmî Başvuru Ekranı",
}


def significant_tokens(text: str) -> set[str]:
    norm = re.sub(r"[^a-z0-9\s]", " ", normalize_tr(text))
    return {w for w in norm.split() if len(w) >= 3 and not w.isdigit() and w not in STOP_WORDS}


def extract_deadline_date(deadline_str: str) -> Optional[dt.date]:
    s = re.sub(r"\s*\(.*?\)", "", str(deadline_str or "")).strip()
    if not s or "guncel" in normalize_tr(s):
        return None
    m_iso = re.match(r"^(\d{4})-(\d{2})-(\d{2})", s)
    if m_iso:
        try:
            return dt.date(int(m_iso.group(1)), int(m_iso.group(2)), int(m_iso.group(3)))
        except ValueError:
            return None
    m_dot = re.search(r"(\d{1,2})\.(\d{1,2})\.(\d{4})", s)
    if m_dot:
        try:
            return dt.date(int(m_dot.group(3)), int(m_dot.group(2)), int(m_dot.group(1)))
        except ValueError:
            return None
    m_tr = re.search(r"(\d{1,2})\s+([A-Za-zÇĞİÖŞÜçğıöşü]+)\s+(\d{4})", s)
    if m_tr:
        d_num = int(m_tr.group(1))
        m_name = m_tr.group(2).replace("İ", "i").replace("I", "ı").lower()
        m_idx = TR_MONTH_INDEX.get(m_name) or TR_MONTH_INDEX.get(normalize_tr(m_name))
        y_num = int(m_tr.group(3))
        if m_idx:
            try:
                return dt.date(y_num, m_idx, d_num)
            except ValueError:
                return None
    return None


def extract_deadline_key(deadline_str: str) -> str:
    d_obj = extract_deadline_date(deadline_str)
    return d_obj.isoformat() if d_obj else ""


def extract_cadre_class(title: str) -> str:
    t = normalize_tr(title)
    if any(k in t for k in ("ogretim uyesi", "ogretim elemani", "arastirma gorevlisi", "ogretim gorevlisi", "doktor ogretim")):
        return "AKADEMIK"
    if any(k in t for k in ("daimi isci", "surekli isci", "gecici isci", "beden iscisi", "iscisi", "isci al")):
        return "ISCI"
    if any(k in t for k in ("mufettis", "uzman yardimci", "uzmani yardimci", "kontrolor", "denetci", "komiser yardimci")):
        return "KARIYER_UZMAN"
    return "MEMUR_SOZLESMELI"


def extract_core_institution(item: Dict[str, Any]) -> str:
    raw_t = normalize_tr(item.get("title", ""))
    if not raw_t:
        return ""

    # İŞKUR il öneki ("ankara — saglik bakanligi...") varsa önce ili soy
    m_prov_lead = re.match(r"^([a-z]{3,15})\s+—\s+(.+)$", raw_t)
    if m_prov_lead and m_prov_lead.group(1) in TR_PROVINCES_NORM:
        raw_t = m_prov_lead.group(2).strip()

    # SBB ("Kurum — 30 ... Alacak") veya Kariyer Kapısı ("Kurum - İlan Başlığı") ayracı
    parts = re.split(r"\s+(?:—|-)\s+", raw_t, maxsplit=1)
    if len(parts) > 1:
        inst = parts[0]
    else:
        inst = re.split(
            r"\b(?:\d+|memur|sozlesmeli|personel|surekli|daimi|gecici|isci|iscisi|zabita|itfaiye|mufettis|uzman|ogretim|arastirma|mimar|muhendis|alimi|alim|sinav)\b",
            raw_t,
            maxsplit=1,
        )[0]

    inst = re.sub(r"\([^)]*\)", " ", inst)
    for junk in (
        "turkiye cumhuriyeti", "t.c.", "tc ", "cumhurbaskanligi",
        "belediye baskanligi", "belediyesi", "belediye",
        "rektorlugu", "genel mudurlugu", "mudurlugu",
        "baskanligi", "bakanligi", "isletmesi", "teskilati",
    ):
        inst = inst.replace(junk, " ")

    inst = re.sub(r"[^a-z0-9\s]", " ", inst)
    words = [w for w in inst.split() if len(w) >= 2 and not w.isdigit() and w not in ("ilde", "ilinde")]

    # İlçe belediyelerinde baştaki il adını soy ("antalya gundogmus" -> "gundogmus"),
    # ancak büyükşehir / üniversite / kalkınma ajanslarında koru
    if (
        len(words) >= 2
        and words[0] in TR_PROVINCES_NORM
        and words[1] not in ("buyuksehir", "universitesi", "kalkinma", "valiligi", "teknik", "bilim")
        and "universitesi" not in words
    ):
        words = words[1:]

    core = " ".join(words).strip()
    aliases = {
        "cevre": "cevre sehircilik",
        "cevre sehircilik ve iklim degisikligi": "cevre sehircilik",
        "devlet demiryollari": "tcdd",
        "devlet su isleri": "dsi",
        "gelir idaresi": "gib",
        "aile ve sosyal hizmetler": "ashb",
        "emniyet": "egm",
    }
    return aliases.get(core, core)


def is_same_announcement(a: Dict[str, Any], b: Dict[str, Any]) -> bool:
    ua = str(a.get("sourceUrl") or "").strip().rstrip("/").lower()
    ub = str(b.get("sourceUrl") or "").strip().rstrip("/").lower()
    if ua and ua == ub and ua not in GENERIC_PORTAL_URLS:
        return True

    pa = str(a.get("portalSource") or "GENEL_KAMU")
    pb = str(b.get("portalSource") or "GENEL_KAMU")
    qa = int(a.get("quotaCount") or 0)
    qb = int(b.get("quotaCount") or 0)

    # Aynı resmî portalın kendi içindeki farklı ilanlarını birleştirme
    # (SBB Kamu İlan'da aynı kurumun esas ilan + düzeltme ilanı kopyaları hariç)
    if pa == pb and pa != "GENEL_KAMU":
        if pa == "SBB_KAMUILAN":
            ta_only = significant_tokens(a.get("title", ""))
            tb_only = significant_tokens(b.get("title", ""))
            return bool(ta_only and ta_only == tb_only and qa == qb)
        return False

    ta = normalize_tr(a.get("title", ""))
    tb = normalize_tr(b.get("title", ""))

    # İkisinde de kontenjan biliniyorsa ve birbirinden belirgin farklıysa kesinlikle farklı ilandır
    if qa > 0 and qb > 0 and abs(qa - qb) > max(2, int(max(qa, qb) * 0.05)):
        return False

    cls_a = extract_cadre_class(ta)
    cls_b = extract_cadre_class(tb)

    # Kariyer uzman/müfettiş sınavlarında alt unvan çelişkisi varsa (örn. Vergi Müfettişi vs Hazine Müfettişi) birleştirme
    if cls_a == "KARIYER_UZMAN" and cls_b == "KARIYER_UZMAN":
        if ("vergi" in ta) != ("vergi" in tb):
            return False

    # 1. KATMAN: 4-Boyutlu Ortak İlan Parmak İzi (Kurum Çekirdeği + Son Başvuru Tarihi + Kadro Sınıfı)
    # Kurum Dışı İşçi (belediye şirketleri / SYDV) ilanlarını 657 memur/sözleşmeli ilanlarla karıştırma
    if "KURUMDISI_ISCI" not in (pa, pb):
        inst_a = extract_core_institution(a)
        inst_b = extract_core_institution(b)
        end_a = extract_deadline_key(a.get("deadline", ""))
        end_b = extract_deadline_key(b.get("deadline", ""))
        if inst_a and len(inst_a) >= 3 and inst_a == inst_b and cls_a == cls_b:
            if end_a and end_b and end_a == end_b:
                return True
            if qa > 0 and qb > 0 and qa == qb and (not end_a or not end_b or end_a == end_b):
                return True

    # Bilinen büyük kurum kısaltmaları (örn. TCDD vs Devlet Demiryolları)
    if ("tcdd" in ta or "devlet demiryollari" in ta) and ("tcdd" in tb or "devlet demiryollari" in tb):
        if qa > 0 and qb > 0 and abs(qa - qb) <= 5:
            return True

    toks_a = significant_tokens(a.get("title", ""))
    toks_b = significant_tokens(b.get("title", ""))
    if not toks_a or not toks_b:
        return False

    overlap = toks_a & toks_b
    min_len = min(len(toks_a), len(toks_b))

    if qa > 0 and qb > 0:
        if qa == qb:
            if qa >= 100 and len(overlap) >= 1:
                return True
            if len(overlap) >= 2 or (min_len == 1 and len(overlap) == 1 and max(len(toks_a), len(toks_b)) <= 2):
                return True
        if min_len >= 2 and (len(overlap) / min_len) >= 0.75:
            return True
        return False

    # Kontenjanlardan biri 0 ise en az 3 anlamlı başlık kelimesi örtüşmeli ve son tarihler çelişmemeli
    if min_len >= 3 and (len(overlap) / min_len) >= 0.8:
        end_a = extract_deadline_key(a.get("deadline", ""))
        end_b = extract_deadline_key(b.get("deadline", ""))
        if not end_a or not end_b or end_a == end_b:
            return True
    return False


def ensure_portal_tracking(item: Dict[str, Any]) -> None:
    p_code = str(item.get("portalSource") or "GENEL_KAMU")
    mp = list(item.get("matchedPortals") or [])
    if p_code and p_code != "GENEL_KAMU" and p_code not in mp:
        mp.append(p_code)
    tag = str(item.get("iskurPortalTag") or "")
    if tag and tag not in mp:
        mp.append(tag)
    item["matchedPortals"] = mp

    plinks = list(item.get("portalLinks") or [])
    cur_u = str(item.get("sourceUrl") or "").strip()
    if is_official_url(cur_u) and cur_u.rstrip("/").lower() not in GENERIC_PORTAL_URLS:
        if not any(x.get("url") == cur_u for x in plinks):
            lbl = PORTAL_SHORT_LABELS.get(p_code) or str(item.get("sourceName") or "Resmî İlan")
            plinks.append({"portal": p_code, "label": lbl, "url": cur_u})
    pdf_u = str(item.get("officialPdfUrl") or "").strip()
    if is_official_url(pdf_u) and not any(x.get("url") == pdf_u for x in plinks):
        plinks.append({"portal": "KAMU_MEMUR", "label": "İŞKUR Resmî PDF", "url": pdf_u})
    item["portalLinks"] = plinks


def merge_announcement_records(matched: Dict[str, Any], cand: Dict[str, Any]) -> None:
    """Farklı resmî platformlarda ortak paylaşılan aynı ilanı tek kartta birleştirir;
    eksik kontenjanı tamamlar ve tüm resmî başvuru/PDF linklerini portalLinks altında korur."""
    ensure_portal_tracking(matched)
    ensure_portal_tracking(cand)

    cand_portal = str(cand.get("portalSource") or "")
    if cand_portal and cand_portal != "GENEL_KAMU" and cand_portal not in matched["matchedPortals"]:
        matched["matchedPortals"].append(cand_portal)

    for clink in cand.get("portalLinks") or []:
        cu = str(clink.get("url") or "").strip()
        if cu and not any(x.get("url") == cu for x in matched["portalLinks"]):
            matched["portalLinks"].append(clink)

    # Mevcut ana link genel bir portal ana sayfasıysa veya 3. tarafsa, doğrudan ilan detay sayfasına yükselt
    cur_u = str(matched.get("sourceUrl") or "").strip()
    cand_u = str(cand.get("sourceUrl") or "").strip()
    if is_official_url(cand_u):
        if (not is_official_url(cur_u)) or (
            cur_u.rstrip("/").lower() in GENERIC_PORTAL_URLS
            and cand_u.rstrip("/").lower() not in GENERIC_PORTAL_URLS
        ):
            matched["sourceUrl"] = cand_u
            matched["sourceName"] = cand.get("sourceName") or matched.get("sourceName")

    if "/medya/" in cand_u and not matched.get("officialPdfUrl"):
        matched["officialPdfUrl"] = cand_u

    # Kontenjan sayısını (varsa) zenginleştir
    if int(matched.get("quotaCount") or 0) == 0 and int(cand.get("quotaCount") or 0) > 0:
        matched["quotaCount"] = cand["quotaCount"]
        matched["quota"] = cand["quota"]

    if int(cand.get("importanceScore") or 0) > int(matched.get("importanceScore") or 0):
        matched["importanceScore"] = cand["importanceScore"]
        matched["importanceLevel"] = cand.get("importanceLevel") or matched.get("importanceLevel")

    if (not matched.get("deadline") or matched.get("deadline") == "Güncel İlan") and cand.get("deadline"):
        matched["deadline"] = cand["deadline"]

    if cand.get("subItems") and not matched.get("subItems"):
        matched["subItems"] = cand["subItems"]
    if cand.get("provinces"):
        matched["provinces"] = sorted(set(matched.get("provinces") or []) | set(cand["provinces"]))
    if not matched.get("iskurPortalTag") and cand_portal:
        matched["iskurPortalTag"] = cand_portal


def enforce_official_source_fallback(item: Dict[str, Any]) -> None:
    """Eğer bir kaydın sourceUrl alanı resmî (.gov.tr / .edu.tr / .bel.tr) değilse,
    üçüncü taraf derleme sitesini kaldırıp doğrudan ilgili resmî kamu portalını atar."""
    cur_url = str(item.get("sourceUrl") or "").strip()
    third_party_tokens = ("memurlar", "isinolsa", "kamubulteni", "kamupersonel", "ilanhaber", "ilan.gov")
    if is_official_url(cur_url):
        norm_sname = normalize_tr(item.get("sourceName", ""))
        if any(tp in norm_sname for tp in third_party_tokens):
            item["sourceName"] = "Resmî Kurum Duyurusu"
        return

    # Varsa daha önce yakalanmış resmî PDF linkini terfi ettir
    pdf_u = str(item.get("officialPdfUrl") or "").strip()
    if is_official_url(pdf_u):
        item["sourceUrl"] = pdf_u
        item["sourceName"] = "İŞKUR Resmî İlan (PDF)"
        return

    hay = normalize_tr(f"{item.get('title','')} {item.get('summary','')} {item.get('category','')} {item.get('kpss','')}")
    if "osym" in hay or "merkezi yerlestirme" in hay or "kpss-2026/" in hay:
        item["sourceUrl"] = "https://www.osym.gov.tr/"
        item["sourceName"] = "ÖSYM Resmî Duyuruları"
    elif "kariyer kapisi" in hay or "4/b" in hay or "sozlesmeli" in hay:
        item["sourceUrl"] = URL_KARIYER_KAPISI_UI
        item["sourceName"] = "Kariyer Kapısı İşe Alım"
    elif "sydv" in hay or "kurum disi" in hay or "kurumdisi" in hay or "personel a.s" in hay or "metro a.s" in hay:
        item["sourceUrl"] = URL_KURUMDISI_ISCI
        item["sourceName"] = "İŞKUR Kurum Dışı Kamu İşçi"
    elif "iskur" in hay or "surekli isci" in hay or "daimi isci" in hay or "noter kurasi" in hay:
        item["sourceUrl"] = URL_ESUBE_ARA
        item["sourceName"] = "İŞKUR Açık İş İlanları (e-Şube)"
    elif "ogretim uyesi" in hay or "akademik" in hay or "resmi gazete" in hay:
        item["sourceUrl"] = "https://www.resmigazete.gov.tr/"
        item["sourceName"] = "Resmî Gazete"
    else:
        item["sourceUrl"] = URL_SBB_KAMUILAN
        item["sourceName"] = "SBB Kamu İlan Platformu"


def merge_into_feed() -> None:
    if DATA_JSON_PATH.exists():
        feed = json.loads(DATA_JSON_PATH.read_text(encoding="utf-8"))
    else:
        today_iso = dt.date.today().isoformat()
        feed = {
            "ok": True,
            "updatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
            "schedule": "Her gün 08:15 otomatik tarama",
            "totalDays": 1,
            "latest": {
                "dateIso": today_iso,
                "dateLabel": format_dot_date_to_tr(dt.date.today().strftime("%d.%m.%Y")),
                "subject": f"OnlinePDR Kamu Atama Gündemi | {today_iso}",
                "items": [],
            },
            "archive": [],
            "availableDates": [],
        }

    print("[Resmî Tarama 1/6] Cumhurbaşkanlığı SBB Kamu İlan Platformu taranıyor...", flush=True)
    sbb_items, sbb_stats = [], {}
    try:
        sbb_items, sbb_stats = crawl_sbb_kamu_ilan()
        print(f"  -> {sbb_stats}", flush=True)
    except Exception as err:
        print(f"  [SBB Uyarı] {err}", flush=True)

    print("[Resmî Tarama 2/6] Cumhurbaşkanlığı Kariyer Kapısı İşe Alım API taranıyor...", flush=True)
    kk_items, kk_stats = [], {}
    try:
        kk_items, kk_stats = crawl_kariyer_kapisi()
        print(f"  -> {kk_stats}", flush=True)
    except Exception as err:
        print(f"  [Kariyer Kapısı Uyarı] {err}", flush=True)

    print("[Resmî Tarama 3/6] İŞKUR e-Şube Açık Kamu İş İlanları (kamuRadio) tüm sayfalar taranıyor...", flush=True)
    esube_items, esube_stats = [], {}
    try:
        esube_items, esube_stats = crawl_esube_kamu_all_pages()
        print(f"  -> {esube_stats}", flush=True)
    except Exception as err:
        print(f"  [e-Şube Uyarı] {err}", flush=True)

    print("[Resmî Tarama 4/6] İŞKUR Kamu Memur Alım İlanları taranıyor...", flush=True)
    memur_items, memur_stats = [], {}
    try:
        memur_items, memur_stats = crawl_iskur_city_portal(URL_KAMU_MEMUR, "KAMU_MEMUR")
        print(f"  -> {memur_stats}", flush=True)
    except Exception as err:
        print(f"  [Kamu Memur Uyarı] {err}", flush=True)

    print("[Resmî Tarama 5/6] İŞKUR Kurum Dışı Kamu İşçi Alımları taranıyor...", flush=True)
    kurumdisi_items, kd_stats = [], {}
    try:
        kurumdisi_items, kd_stats = crawl_iskur_city_portal(URL_KURUMDISI_ISCI, "KURUMDISI_ISCI")
        print(f"  -> {kd_stats}", flush=True)
    except Exception as err:
        print(f"  [Kurum Dışı İşçi Uyarı] {err}", flush=True)

    print("[Resmî Tarama 6/6] İŞKUR İstatistikleri kontrol ediliyor...", flush=True)
    ist_stats = {}
    try:
        ist_stats = check_iskur_statistics()
        print(f"  -> Durum: {ist_stats.get('status')} ({len(ist_stats.get('sections', []))} istatistik başlığı aktif)", flush=True)
    except Exception as err:
        print(f"  [İŞKUR İstatistik Uyarı] {err}", flush=True)

    latest = feed.get("latest") or {}
    today_obj = dt.date.today()
    crawled_prefixes = ("SBB_KAMUILAN", "KARIYER_KAPISI", "ESUBE_KAMU", "KAMU_MEMUR", "KURUMDISI_ISCI")

    # Yurt dışı (GitHub Actions) IP engeli veya Apps Script üzerine yazması durumunda
    # son başvuru tarihi geçmemiş aktif SBB & Kariyer Kapısı kayıtlarını ayrı önbellekten koru
    cache_data: Dict[str, Any] = {}
    if OFFICIAL_CACHE_PATH.exists():
        try:
            cache_data = json.loads(OFFICIAL_CACHE_PATH.read_text(encoding="utf-8"))
        except Exception:
            cache_data = {}

    def recover_unexpired_portal_items(portal_code: str) -> List[Dict[str, Any]]:
        recovered: List[Dict[str, Any]] = []
        seen_urls = set()
        cached_list = list(cache_data.get(portal_code) or [])
        sources = cached_list + [
            old_it
            for ed in [latest] + list(feed.get("archive") or [])
            for old_it in (ed.get("items") or [])
            if old_it.get("portalSource") == portal_code
        ]
        for old_it in sources:
            u = str(old_it.get("sourceUrl") or "").strip()
            if u in seen_urls:
                continue
            d_end = extract_deadline_date(old_it.get("deadline", ""))
            if d_end and d_end >= today_obj:
                seen_urls.add(u)
                recovered.append(dict(old_it))
        return recovered

    if sbb_items:
        cache_data["SBB_KAMUILAN"] = sbb_items
        cache_data["sbbUpdatedAt"] = dt.datetime.now(dt.timezone.utc).isoformat()
    else:
        sbb_items = recover_unexpired_portal_items("SBB_KAMUILAN")
        if sbb_items:
            sbb_stats = {"recoveredActiveFromCache": len(sbb_items)}

    if kk_items:
        cache_data["KARIYER_KAPISI"] = kk_items
        cache_data["kkUpdatedAt"] = dt.datetime.now(dt.timezone.utc).isoformat()
    else:
        kk_items = recover_unexpired_portal_items("KARIYER_KAPISI")
        if kk_items:
            kk_stats = {"recoveredActiveFromCache": len(kk_items)}

    if cache_data:
        OFFICIAL_CACHE_PATH.write_text(json.dumps(cache_data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # Gemini raporundan gelen temel kayıtları al (önceki otomatik tarama satırlarını tazelemek için ayır)
    base_items: List[Dict[str, Any]] = [
        it for it in (latest.get("items") or [])
        if not str(it.get("portalSource") or "").startswith(crawled_prefixes)
    ]
    for it in base_items:
        it.setdefault("portalSource", "GENEL_KAMU")
        it.setdefault("provinces", [])
        ensure_portal_tracking(it)

    # Öncelik sırası: SBB Kamu İlan (net kontenjanlı) -> Kariyer Kapısı -> e-Şube (alt il/kadro dökümlü) -> İŞKUR Kamu Memur -> İŞKUR Kurum Dışı İşçi
    official_candidates = sbb_items + kk_items + esube_items + memur_items + kurumdisi_items

    added_count = 0
    enriched_count = 0

    for cand in official_candidates:
        ensure_portal_tracking(cand)
        matched = next((ex for ex in base_items if is_same_announcement(ex, cand)), None)
        if matched is not None:
            merge_announcement_records(matched, cand)
            enriched_count += 1
        else:
            base_items.append(cand)
            added_count += 1

    # SON GÜVENLİK KONTROLÜ: Kalan hiçbir kayıtta (arşiv dâhil) memurlar.net vb. 3. taraf link kalmasın!
    for it in base_items:
        enforce_official_source_fallback(it)

    for arch_ed in feed.get("archive") or []:
        for arch_it in arch_ed.get("items") or []:
            enforce_official_source_fallback(arch_it)

    base_items.sort(
        key=lambda x: (int(x.get("importanceScore") or 0), int(x.get("quotaCount") or 0)),
        reverse=True,
    )
    for idx, it in enumerate(base_items, start=1):
        it["order"] = idx

    latest["items"] = base_items
    latest["iskurStats"] = {
        "analyzedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
        "sbbKamuIlan": sbb_stats,
        "kariyerKapisi": kk_stats,
        "esubeKamu": esube_stats,
        "kamuMemur": memur_stats,
        "kurumdisiIsci": kd_stats,
        "iskurIstatistik": ist_stats,
        "enrichedExisting": enriched_count,
        "addedFromOfficialPortals": added_count,
        "totalCombinedItems": len(base_items),
    }

    feed["latest"] = latest
    feed["updatedAt"] = dt.datetime.now(dt.timezone.utc).isoformat()

    target_iso = latest.get("dateIso")
    updated_arch = False
    for i, ed in enumerate(feed.get("archive") or []):
        if ed.get("dateIso") == target_iso:
            feed["archive"][i] = latest
            updated_arch = True
            break
    if not updated_arch:
        feed.setdefault("archive", []).insert(0, latest)

    for d in feed.get("availableDates") or []:
        if d.get("dateIso") == target_iso:
            d["itemCount"] = len(base_items)

    DATA_JSON_PATH.write_text(json.dumps(feed, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(
        f"[Tamamlandı] %100 Resmî Kaynaklı Birleşik Kamu İlanı: {len(base_items)} "
        f"(Resmî kaynakla eşleşen/zenginleştirilen: {enriched_count}, Yeni eklenen: {added_count})",
        flush=True,
    )


if __name__ == "__main__":
    merge_into_feed()
