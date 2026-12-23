#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
OnlinePDR Kamu Atama — 3 Resmî İŞKUR Portalı Tam Kapsamlı İlan Analizörü
========================================================================
Her çalışmada aşağıdaki 3 resmî İŞKUR kaynağındaki TÜM aktif kamu ilanlarını tarar:
  1. https://www.iskur.gov.tr/ilanlar/kamu-memur-alim-ilanlari/
     (Aktif il seçeneklerinin tamamını paralel tarar, resmî PDF ve son tarihleri çıkarır)
  2. https://www.iskur.gov.tr/ilanlar/kurumdisi-kamu-isci-alim-ilanlari/
     (Belediye iştirakleri, SYDV, üniversite, kalkınma ajansı vb. tüm illerdeki ilanları tarar)
  3. https://esube.iskur.gov.tr/Istihdam/AcikIsIlanAra.aspx
     (ctl04_kamuRadio seçili iken ctl04_ctlAcikIsPageCommand_CommandItem_Search postback'i
      gönderir ve 1..N tüm sayfaları dolaşarak açık kamu iş ilanlarının tamamını çeker;
      aynı kurumun çoklu il/branş ilanlarını tek kartta toplayıp alt döküm olarak bağlar)

Çıktıyı data/kamu-atama.json içindeki mevcut (Gemini / ÖSYM / Kariyer Kapısı) ilanlarla
mükerrerlik oluşturmadan birleştirir ve arka plan yayın önem puanına göre sıralar.
"""

from __future__ import annotations

import concurrent.futures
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
from urllib3.util.retry import Retry

REPO_ROOT = Path(__file__).resolve().parents[2]
DATA_JSON_PATH = REPO_ROOT / "data" / "kamu-atama.json"

URL_KAMU_MEMUR = "https://www.iskur.gov.tr/ilanlar/kamu-memur-alim-ilanlari/"
URL_KURUMDISI_ISCI = "https://www.iskur.gov.tr/ilanlar/kurumdisi-kamu-isci-alim-ilanlari/"
URL_ESUBE_ARA = "https://esube.iskur.gov.tr/Istihdam/AcikIsIlanAra.aspx"

TR_MONTHS = [
    "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
    "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"
]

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
    """BÜYÜK HARFLİ kurum adlarını okunaklı Türkçe başlık biçimine çevirir."""
    s = re.sub(r"\s+", " ", str(text or "")).strip()
    if not s:
        return ""
    keep_upper = {
        "T.C.", "TC", "TCDD", "SYDV", "İŞKUR", "KPSS", "ÖSYM", "MEB", "GSB",
        "MSB", "DSİ", "EGM", "PAEM", "POMEM", "A.Ş.", "A.Ş", "LTD.", "ŞTİ.",
        "TÜBİTAK", "AFAD", "KYK", "SGK", "PTT", "TRT", "DHMİ", "MKE", "ASKİ",
        "İSKİ", "ESHOT", "İZSU", " TİGEM", "OGM", "ÇAYKUR", "TPAO", "BOTAŞ",
    }
    words = []
    for w in s.split(" "):
        wu = w.upper()
        if wu in keep_upper or (len(w) <= 4 and "." in w):
            words.append(wu)
        else:
            first = w[0]
            rest = w[1:]
            first_up = "İ" if first == "i" else ("I" if first == "ı" else first.upper())
            rest_low = (
                rest.replace("İ", "i")
                .replace("I", "ı")
                .lower()
            )
            words.append(first_up + rest_low)
    return " ".join(words)


def format_dot_date_to_tr(dot_date: str, urgency: str = "") -> str:
    """'28.12.2026 17:30' veya '28.12.2026' -> '28 Aralık 2026'"""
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


def safe_iskur_file_url(rel_or_abs: str) -> str:
    u = str(rel_or_abs or "").strip()
    if not u:
        return URL_KURUMDISI_ISCI
    if u.startswith("http://") or u.startswith("https://"):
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
    """Başlık içinde '18 Personel', '75 İşçi' gibi açık sayı varsa yakalar (tarih/yıl hariç)."""
    t = normalize_tr(text)
    matches = re.findall(r"\b(\d{1,5})\s*(?:kisi|personel|isci|memur|uzman|mufettis|zabita|itfaiye|kadro|sozlesmeli)", t)
    if matches:
        val = int(matches[0])
        if val not in (2025, 2026, 2027, 657, 4857):
            return val
    return 0


# ---------------------------------------------------------------------------
# 1 & 2. PORTAL TARAYICI: Kamu Memur ve Kurumdışı Kamu İşçi İlanları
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
    """
    portal_kind: 'KAMU_MEMUR' | 'KURUMDISI_ISCI'
    """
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
            if idx_c % 10 == 0 or idx_c == len(active_cities):
                print(f"  [{portal_kind}] {idx_c}/{len(active_cities)} il tarandı ({len(raw_rows)} kayıt)", flush=True)
            time.sleep(0.08)
        except Exception as exc:
            print(f"[{portal_kind} İl Uyarı - {c_name}] {exc}", flush=True)

    # Aynı PDF linki birden fazla ilde yayımlandıysa illeri birleştir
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
            cat = "İŞKUR / Kamu Memur"
            kpss_str = "KPSS / Kurum Sınavı"
            edu_str = "Lisans / Önlisans / Lise"
            src_name = "İŞKUR Kamu Memur İlanı (PDF)"
            summary = (
                f"{pretty_t} kapsamında ({', '.join(provs[:5])}{' vb.' if len(provs) > 5 else ''}) "
                f"kamu personel/memur alım duyurusu İŞKUR üzerinden yayımlandı. "
                f"Başvuru koşulları, öğrenim şartları ve kontenjan detayları resmî ilan PDF kılavuzunda yer alıyor."
            )
            base_score = 6 if len(provs) > 1 or q_num >= 20 or "bakanl" in normalize_tr(pretty_t) or "başkanl" in normalize_tr(pretty_t) else 5
        else:
            cat = f"İŞKUR Kurumdışı İşçi ({prov_prefix})"
            kpss_str = "KPSS Şartsız (Kurumdışı İşçi)"
            edu_str = "İlköğretim, Lise, Önlisans, Lisans"
            src_name = "İŞKUR Kurumdışı İlan (PDF)"
            summary = (
                f"{provs[0] if len(provs) == 1 else 'Çoklu il'} ilinde {pretty_t} tarafından İŞKUR kurumdışı kamu işçi "
                f"alımı kapsamında personel istihdam edilecek. Başvuru adresi, istenen belgeler ve kadro dağılımı "
                f"resmî İŞKUR PDF duyurusunda belirtiliyor."
            )
            base_score = 5 if q_num >= 15 or "büyükşehir" in normalize_tr(pretty_t) else 4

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
# 3. PORTAL TARAYICI: e-Şube Açık Kamu İş İlanları (kamuRadio + Tüm Sayfalar)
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
        period = grab_span("_ctlCalismaPeriyotDL")  # Daimi / Geçici
        work_type = grab_span("_ctlCalismaSekliDL")
        pos_str = grab_span("_Label9")
        loc_raw = grab_span("_ctlCalismaYeriDL")
        deadline_raw = grab_span("_ctlSonBasvuruTarihi")
        rem_raw = grab_span("_ctlSonBasvuruDL")

        open_pos = int(re.sub(r"\D", "", pos_str) or "1")

        # Çalışma Yeri: ADANA / ADANA MERKEZ -> İl: Adana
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
    s = make_session()
    r0 = s.get(URL_ESUBE_ARA, timeout=25)
    r0.raise_for_status()

    payload = extract_webforms_payload(r0.text)
    payload["ctl04$IsyeriTuruRadios"] = "kamuRadio"
    payload["__EVENTTARGET"] = "ctl04$ctlAcikIsPageCommand$CommandItem_Search"
    payload["__EVENTARGUMENT"] = ""

    post_headers = {
        "Origin": "https://esube.iskur.gov.tr",
        "Referer": URL_ESUBE_ARA,
        "Content-Type": "application/x-www-form-urlencoded",
    }

    r_page = s.post(URL_ESUBE_ARA, data=payload, headers=post_headers, timeout=30)
    r_page.raise_for_status()

    tot_m = re.search(r'id="ctl04_ctlDataPagerDetay_txtCurrentPage"[^>]*/>\s*/\s*(\d+)', r_page.text)
    total_pages = min(max_pages, int(tot_m.group(1))) if tot_m else 1

    all_rows: List[Dict[str, Any]] = []
    seen_job_nos = set()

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
        time.sleep(0.2)
        r_page = s.post(URL_ESUBE_ARA, data=next_payload, headers=post_headers, timeout=30)
        if r_page.status_code != 200 or len(r_page.text) < 2000:
            break

    # Kurum (İşveren) bazında grupla ve alt kadro/il dökümünü koru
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
            src_name = f"İŞKUR e-Şube ({r0_item['jobNo']})"
        else:
            prov_info = f"{len(provs)} İlde" if len(provs) > 1 else (f"{provs[0]} İlinde" if provs else "")
            prof_preview = ", ".join(profs[:3]) + (f" ve +{len(profs) - 3} branş" if len(profs) > 3 else "")
            title = f"{emp_pretty} {prov_info} {emp_total_quota:,} {period_lbl} Kamu İşçisi Alımı ({prof_preview})".replace(",", ".")
            src_url = rows[0]["detailUrl"] if len(rows) <= 3 else URL_ESUBE_ARA
            src_name = f"İŞKUR e-Şube ({len(rows)} Açık İlan)"

        quota_display = f"{emp_total_quota:,} Kişi".replace(",", ".")
        prof_list_str = ", ".join(profs[:5]) + (" vb." if len(profs) > 5 else "")
        prov_list_str = ", ".join(provs[:6]) + (f" dâhil {len(provs)} il" if len(provs) > 6 else "")

        summary = (
            f"{emp_pretty} bünyesinde ({period_lbl}) {prof_list_str} kadrolarında toplam {quota_display} "
            f"açık kamu iş pozisyonu için İŞKUR e-Şube başvuruları alınıyor"
            f"{' (' + prov_list_str + ')' if prov_list_str else ''}. "
            f"Adaylar e-Şube açık iş ilanları ekranından ilan numarasıyla doğrudan başvuru yapabilir."
        )

        # Arka plan önem puanı (kontenjan + il yayılımı)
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
            "category": f"İŞKUR Açık Kamu İlanı ({period_lbl})",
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
# 4. AKILLI BİRLEŞTİRME & MÜKERRER ENGELLEME (Gemini + 3 İŞKUR Portalı)
# ---------------------------------------------------------------------------

def is_same_announcement(existing_it: Dict[str, Any], new_it: Dict[str, Any]) -> bool:
    t1 = normalize_tr(existing_it.get("title", "") + " " + existing_it.get("category", ""))
    t2 = normalize_tr(new_it.get("title", "") + " " + new_it.get("category", ""))
    q1 = int(existing_it.get("quotaCount") or 0)
    q2 = int(new_it.get("quotaCount") or 0)

    # Büyük eşleşmeler (örn. Sağlık Bakanlığı 8939, TCDD 77, Kıyı Emniyeti 12, Vakıflar 8, Besni SYDV 18)
    for kw in ("saglik bakanligi", "tcdd", "kiyi emniyeti", "vakiflar genel mudurlugu", "besni", "sarioglan", "izmir metro", "ula belediyesi"):
        if kw in t1 and kw in t2:
            if q1 == 0 or q2 == 0 or abs(q1 - q2) <= max(5, int(max(q1, q2) * 0.15)):
                return True
    if existing_it.get("sourceUrl") and existing_it.get("sourceUrl") == new_it.get("sourceUrl"):
        return True
    return False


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

    print("[İŞKUR Analiz 1/3] e-Şube Açık Kamu İş İlanları (kamuRadio) tüm sayfalar taranıyor...", flush=True)
    esube_items, esube_stats = [], {}
    try:
        esube_items, esube_stats = crawl_esube_kamu_all_pages()
        print(f"  -> {esube_stats}", flush=True)
    except Exception as e_err:
        print(f"  [e-Şube Uyarı] {e_err}", flush=True)

    print("[İŞKUR Analiz 2/3] Kamu Memur Alım İlanları taranıyor...", flush=True)
    memur_items, memur_stats = [], {}
    try:
        memur_items, memur_stats = crawl_iskur_city_portal(URL_KAMU_MEMUR, "KAMU_MEMUR")
        print(f"  -> {memur_stats}", flush=True)
    except Exception as m_err:
        print(f"  [Kamu Memur Uyarı] {m_err}", flush=True)

    print("[İŞKUR Analiz 3/3] Kurumdışı Kamu İşçi Alım İlanları taranıyor...", flush=True)
    kurumdisi_items, kd_stats = [], {}
    try:
        kurumdisi_items, kd_stats = crawl_iskur_city_portal(URL_KURUMDISI_ISCI, "KURUMDISI_ISCI")
        print(f"  -> {kd_stats}", flush=True)
    except Exception as k_err:
        print(f"  [Kurumdışı İşçi Uyarı] {k_err}", flush=True)

    latest = feed.get("latest") or {}
    # Önceki çalışmadan eklenmiş otomatik İŞKUR satırlarını yenileriyle tazelemek için yalnız temel (Gemini/ÖSYM) kayıtları koru
    base_items: List[Dict[str, Any]] = [
        it for it in (latest.get("items") or [])
        if not str(it.get("portalSource") or "").startswith(("KAMU_MEMUR", "KURUMDISI_ISCI", "ESUBE_KAMU"))
    ]

    for it in base_items:
        it.setdefault("portalSource", "GENEL_KAMU")
        it.setdefault("provinces", [])

    all_iskur_candidates = esube_items + memur_items + kurumdisi_items

    added_count = 0
    enriched_count = 0
    for cand in all_iskur_candidates:
        matched_existing = next((ex for ex in base_items if is_same_announcement(ex, cand)), None)
        if matched_existing is not None:
            # Mevcut ilanı resmî İŞKUR alt dökümü, il listesi ve doğrudan PDF/e-Şube linkiyle zenginleştir
            if cand.get("subItems") and not matched_existing.get("subItems"):
                matched_existing["subItems"] = cand["subItems"]
            if cand.get("provinces"):
                merged_provs = sorted(set(matched_existing.get("provinces") or []) | set(cand["provinces"]))
                matched_existing["provinces"] = merged_provs
            if "/medya/" in str(cand.get("sourceUrl", "")) and "memurlar.net" in str(matched_existing.get("sourceUrl", "")):
                matched_existing["officialPdfUrl"] = cand["sourceUrl"]
            matched_existing["iskurPortalTag"] = cand["portalSource"]
            enriched_count += 1
        else:
            base_items.append(cand)
            added_count += 1

    # Arka plan önem politikasına göre sırala (önem puanı -> kontenjan)
    base_items.sort(
        key=lambda x: (int(x.get("importanceScore") or 0), int(x.get("quotaCount") or 0)),
        reverse=True,
    )
    for idx, it in enumerate(base_items, start=1):
        it["order"] = idx

    latest["items"] = base_items
    latest["iskurStats"] = {
        "analyzedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
        "kamuMemur": memur_stats,
        "kurumdisiIsci": kd_stats,
        "esubeKamu": esube_stats,
        "enrichedExisting": enriched_count,
        "addedFromIskur": added_count,
        "totalCombinedItems": len(base_items),
    }

    feed["latest"] = latest
    feed["updatedAt"] = dt.datetime.now(dt.timezone.utc).isoformat()

    # Archive içindeki aynı günü de eşitle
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
        f"[Tamamlandı] Toplam birleşik aktif kamu ilanı: {len(base_items)} "
        f"(Zenginleştirilen: {enriched_count}, İŞKUR'dan yeni eklenen: {added_count})"
    )


if __name__ == "__main__":
    merge_into_feed()
