#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
OnlinePDR KPSS Tercih Robotu — Evrensel ÖSYM Kılavuz PDF -> JSON Dönüştürücü

Desteklenen ÖSYM kılavuz formatları:
  1) Standart Merkezi Yerleştirme (10 PDF: Tablo 1/2/3 + ayrı mezuniyet PDF'leri +
     ayrı nitelik PDF'leri + ayrı özel koşullar PDF'i; örn. KPSS 2026/2, KPSS 2027/1)
  2) Kurum Bazlı / Sağlık Bakanlığı Yerleştirmesi (4-5 PDF: Tablo 1/2/3 + birleşik
     nitelikler PDF'i + genel-bilgiler PDF'i; mezuniyet/özel koşullar eksikse mevcut
     en güncel dönemdeki resmî ÖSYM kataloglarından otomatik tamamlanır; örn. KPSS 2026/3)

Kullanım:
  python scripts/build_kpss_data.py --input "C:\\Users\\Abdullah\\Desktop\\2026-3" --period-id 2026-3 --label "KPSS 2026/3 (Sağlık Bakanlığı)"
"""

from __future__ import annotations

import argparse
import bisect
import collections
import datetime
import hashlib
import json
import os
import re
import sys
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Set, Tuple

try:
    import pymupdf  # PyMuPDF >= 1.24
except ImportError:
    import fitz as pymupdf  # type: ignore


LEVEL_META = {
    "ortaogretim": {
        "name": "Ortaöğretim",
        "genelKod": "2001",
        "genelAciklama": "Ortaöğretim Kurumlarının herhangi bir alanından mezun olmak.",
        "nitPrefix": "2",
        "osymPrefix": "1",
    },
    "onlisans": {
        "name": "Ön Lisans",
        "genelKod": "3001",
        "genelAciklama": "Herhangi bir önlisans programından mezun olmak.",
        "nitPrefix": "3",
        "osymPrefix": "2",
    },
    "lisans": {
        "name": "Lisans",
        "genelKod": "4001",
        "genelAciklama": "Herhangi bir lisans programından mezun olmak.",
        "nitPrefix": "4",
        "osymPrefix": "3",
    },
}

TR_UPPER_TO_ASCII = str.maketrans(
    "İIıŞşĞğÜüÖöÇçÂâÎîÛû",
    "iiissgguuooccaaiiuu",
)


def norm_tr(text: str) -> str:
    if not text:
        return ""
    s = str(text).translate(TR_UPPER_TO_ASCII).lower()
    return re.sub(r"\s+", " ", s).strip()


def clean_cell(text: Optional[str]) -> str:
    if not text:
        return ""
    s = str(text).replace("\r", " ").replace("\n", " ")
    s = re.sub(r"\s+", " ", s).strip()
    # PDF satır sonu tirelemesi (örn. "Ek- 1" -> "Ek-1", "Elektrik- Elektronik" -> "Elektrik-Elektronik")
    s = re.sub(r"(Ek)-\s+(\d)", r"\1-\2", s)
    s = re.sub(r"([A-Za-zÇĞİÖŞÜçğıöşü])-\s+([A-Za-zÇĞİÖŞÜçğıöşü])", r"\1-\2", s)
    return s


def file_sha256_short(paths: List[Path]) -> str:
    h = hashlib.sha256()
    for p in sorted(paths, key=lambda x: x.name.lower()):
        h.update(p.name.encode("utf-8"))
        with p.open("rb") as f:
            while True:
                chunk = f.read(65536)
                if not chunk:
                    break
                h.update(chunk)
    return h.hexdigest()[:16]


def classify_ozel_category(code: str, aciklama: str) -> str:
    n = norm_tr(aciklama)
    if code in ("1101", "1103") or "cinsiyeti erkek" in n or "cinsiyeti kadin" in n:
        return "cinsiyet"
    if "surucu belgesi" in n or "ehliyet" in n or (code.startswith("65") and code != "6551"):
        return "ehliyet"
    if "yds" in n or "yabanci dil" in n or "kpds" in n or "toefl" in n or (6900 <= int(code) <= 7199 and "dil" in n):
        return "dil"
    if (
        "bakiniz:" in n
        or "basvurma ozel sart" in n
        or "pozisyonlarina," in n
        or "yuksek lisans" in n
        or "doktora" in n
        or "esdeger oldugunu gosterir" in n
    ):
        return "kilavuz"
    if (
        "sertifika" in n
        or "belgesi" in n
        or "kimlik karti" in n
        or "belgeye sahip" in n
        or "meb onayli" in n
        or "ehliyetname" in n
    ):
        return "belge"
    if (
        "vardiya" in n
        or "saglik" in n
        or "tehlikeli" in n
        or "arazi" in n
        or "seyahat" in n
        or "gece" in n
        or "iklim" in n
        or "boy" in n
        or "kilo" in n
    ):
        return "calisma"
    return "diger"


# =============================================================================
# PDF Discovery
# =============================================================================

def discover_pdfs(input_dir: Path) -> Dict[str, Path]:
    """Klasördeki ÖSYM PDF dosyalarını dosya adı ve ilk sayfa başlığına göre tanır."""
    pdfs = sorted(input_dir.glob("*.pdf"), key=lambda p: p.name.lower())
    found: Dict[str, Path] = {}

    for p in pdfs:
        nl = norm_tr(p.stem)
        # 1. Tablolar
        if re.search(r"tablo[-_\s]*1\b", nl):
            found["tablo_1"] = p
            continue
        if re.search(r"tablo[-_\s]*2\b", nl):
            found["tablo_2"] = p
            continue
        if re.search(r"tablo[-_\s]*3\b", nl):
            found["tablo_3"] = p
            continue

        # 2. Genel bilgiler
        if "genel" in nl and "bilgi" in nl:
            found["genel_bilgiler"] = p
            continue

        # 3. Özel koşullar
        if "ozel" in nl and "kosul" in nl:
            found["ozel_kosullar"] = p
            continue

        # 4. Mezuniyet kodları (ayrı PDF'ler)
        if "mezun" in nl and "nitelik" not in nl:
            if "ortaogretim" in nl or "alan" in nl:
                found["mezun_ortaogretim"] = p
            elif "on-lisans" in nl or "onlisans" in nl or "on lisans" in nl:
                found["mezun_onlisans"] = p
            elif "lisans" in nl:
                found["mezun_lisans"] = p
            continue

        # 5. Nitelik kodları (ayrı veya tek birleşik PDF)
        if "nitelik" in nl:
            if "ortaogretim" in nl:
                found["nitelik_ortaogretim"] = p
            elif "on-lisans" in nl or "onlisans" in nl or "on lisans" in nl:
                found["nitelik_onlisans"] = p
            elif "lisans" in nl:
                found["nitelik_lisans"] = p
            else:
                found["nitelik_birlesik"] = p
            continue

    # Dosya adından yakalanamayan PDF varsa ilk sayfa başlığına bak
    unmatched = [p for p in pdfs if p not in found.values()]
    for p in unmatched:
        try:
            doc = pymupdf.open(p)
            head = norm_tr(doc[0].get_text("text")[:1000]) if len(doc) else ""
            doc.close()
        except Exception:
            continue
        if "tablo 1" in head or "tablo-1" in head:
            found.setdefault("tablo_1", p)
        elif "tablo 2" in head or "tablo-2" in head:
            found.setdefault("tablo_2", p)
        elif "tablo 3" in head or "tablo-3" in head:
            found.setdefault("tablo_3", p)
        elif "ozel kosul" in head:
            found.setdefault("ozel_kosullar", p)
        elif "nitelik kodu" in head:
            found.setdefault("nitelik_birlesik", p)
        elif "tercih kilavuzu" in head and "genel bilgiler" in head:
            found.setdefault("genel_bilgiler", p)

    return found


TR_MONTHS = {
    "ocak": 1,
    "subat": 2,
    "mart": 3,
    "nisan": 4,
    "mayis": 5,
    "haziran": 6,
    "temmuz": 7,
    "agustos": 8,
    "eylul": 9,
    "ekim": 10,
    "kasim": 11,
    "aralik": 12,
}


def parse_tr_date_to_iso(day_str: str, month_str: str, year_str: str, end_of_day: bool = False) -> Optional[str]:
    m_num = TR_MONTHS.get(norm_tr(month_str))
    if not m_num:
        return None
    try:
        d = datetime.date(int(year_str), m_num, int(day_str))
    except ValueError:
        return None
    suffix = "T23:59:59+03:00" if end_of_day else "T00:00:00+03:00"
    return f"{d.isoformat()}{suffix}"


def detect_period_info_from_genel_bilgiler(pdf_path: Optional[Path]) -> Dict[str, Any]:
    info: Dict[str, Any] = {
        "kpssCode": None,
        "agency": None,
        "isSaglikBakanligi": False,
        "tercihTarihleri": None,
        "tercihBaslangic": None,
        "tercihBitis": None,
    }
    if not pdf_path or not pdf_path.exists():
        return info
    doc = pymupdf.open(pdf_path)
    text_first = "\n".join(doc[i].get_text("text") for i in range(min(3, len(doc))))
    doc.close()

    m_code = re.search(r"KPSS[-\s]*(20\d{2})\s*/\s*(\d+)", text_first, re.IGNORECASE)
    if m_code:
        info["kpssCode"] = f"{m_code.group(1)}/{m_code.group(2)}"

    n_first = norm_tr(text_first)
    if "saglik bakanligi" in n_first:
        info["agency"] = "Sağlık Bakanlığı"
        info["isSaglikBakanligi"] = True

    m_dates = re.search(
        r"(\d{1,2})\s+([A-ZÇĞİÖŞÜa-zçğıöşü]+)\s+(20\d{2})\s*[-–]\s*(\d{1,2})\s+([A-ZÇĞİÖŞÜa-zçğıöşü]+)\s+(20\d{2})",
        text_first,
    )
    if m_dates:
        d1, m1, y1, d2, m2, y2 = m_dates.groups()
        info["tercihTarihleri"] = clean_cell(f"{d1} {m1} {y1} - {d2} {m2} {y2}")
        info["tercihBaslangic"] = parse_tr_date_to_iso(d1, m1, y1, end_of_day=False)
        info["tercihBitis"] = parse_tr_date_to_iso(d2, m2, y2, end_of_day=True)
    return info


# =============================================================================
# Fast Vector-Grid PDF Table Extractor (with find_tables fallback)
# =============================================================================

def _merge_sorted(vals: List[float], tol: float) -> List[float]:
    out: List[float] = []
    for v in sorted(set(vals)):
        if not out or v - out[-1] > tol:
            out.append(v)
    return out


def extract_grid_rows_fast(pdf_path: Path) -> List[Tuple[int, List[str]]]:
    """
    Vektör tablo çizgilerini (get_drawings) ve kelime koordinatlarını kullanarak
    yüzlerce sayfalık ÖSYM tablolarını saniyeler içinde ve sıfır satır kaybıyla çıkarır.
    """
    doc = pymupdf.open(pdf_path)
    all_rows: List[Tuple[int, List[str]]] = []

    for pi, page in enumerate(doc):
        drawings = page.get_drawings()
        vx: List[float] = []
        hy: List[float] = []
        for d in drawings:
            r = d["rect"]
            if r.height > 10 and r.width < 3:
                vx.append(round((r.x0 + r.x1) / 2.0, 1))
            if r.width > 50 and r.height < 3:
                hy.append(round((r.y0 + r.y1) / 2.0, 1))
            if r.width > 5 and r.height > 5:
                vx.extend([round(r.x0, 1), round(r.x1, 1)])
                hy.extend([round(r.y0, 1), round(r.y1, 1)])

        xs = _merge_sorted(vx, 2.5)
        ys = _merge_sorted(hy, 2.0)

        if len(xs) >= 4 and len(ys) >= 2:
            grid: Dict[Tuple[int, int], List[Tuple[float, float, str]]] = collections.defaultdict(list)
            for w in page.get_text("words"):
                cx = (w[0] + w[2]) / 2.0
                cy = (w[1] + w[3]) / 2.0
                ri = bisect.bisect_right(ys, cy) - 1
                ci = bisect.bisect_right(xs, cx) - 1
                if 0 <= ri < len(ys) - 1 and 0 <= ci < len(xs) - 1:
                    grid[(ri, ci)].append((w[1], w[0], w[4]))

            num_cols = len(xs) - 1
            for ri in range(len(ys) - 1):
                row: List[str] = []
                has_any = False
                for ci in range(num_cols):
                    cw = grid.get((ri, ci))
                    if cw:
                        has_any = True
                        cw.sort(key=lambda t: (round(t[0] / 3.0), t[1]))
                        row.append(clean_cell(" ".join(t[2] for t in cw)))
                    else:
                        row.append("")
                if has_any:
                    all_rows.append((pi + 1, row))
        else:
            # Çizgisiz/standart dışı sayfada PyMuPDF find_tables yedeği
            tabs = page.find_tables()
            for t in tabs.tables:
                for raw_r in t.extract():
                    row = [clean_cell(c) for c in raw_r]
                    if any(row):
                        all_rows.append((pi + 1, row))

    doc.close()
    return all_rows


def extract_tables_exact(pdf_path: Path) -> List[Tuple[int, str, List[List[str]]]]:
    """Küçük referans PDF'leri (nitelikler, özel koşullar, mezuniyet) için PyMuPDF find_tables."""
    doc = pymupdf.open(pdf_path)
    out: List[Tuple[int, str, List[List[str]]]] = []
    for pi, page in enumerate(doc):
        page_text = page.get_text("text")
        tabs = page.find_tables()
        for t in tabs.tables:
            rows = [[clean_cell(c) for c in r] for r in t.extract()]
            if rows:
                out.append((pi + 1, page_text, rows))
    doc.close()
    return out


# =============================================================================
# Fallback Catalog Loader (Önceki Dönemden Resmî Mezuniyet / Özel Koşul Yedeği)
# =============================================================================

def load_fallback_catalog(data_dir: Path, exclude_period_id: str) -> Dict[str, Any]:
    """
    ÖSYM yeni kılavuzda mezuniyet PDF'lerini yayımlamadığında (örn. Sağlık Bakanlığı KPSS 2026/3),
    mevcut en güncel dönemdeki resmî ÖSYM mezuniyet ve özel koşul kataloglarını yedek olarak yükler.
    """
    fallback: Dict[str, Any] = {
        "sourcePeriod": None,
        "mezuniyet": {"ortaogretim": [], "onlisans": [], "lisans": []},
        "ozel": {},
    }
    periods_path = data_dir / "periods.json"
    candidate_ids: List[str] = []
    if periods_path.exists():
        try:
            pj = json.loads(periods_path.read_text(encoding="utf-8"))
            for p in pj.get("periods", []):
                pid = p.get("id")
                if pid and pid != exclude_period_id:
                    candidate_ids.append(pid)
        except Exception:
            pass
    for sub in sorted(data_dir.iterdir(), reverse=True):
        if sub.is_dir() and sub.name != exclude_period_id and sub.name not in candidate_ids:
            candidate_ids.append(sub.name)

    for pid in candidate_ids:
        pdir = data_dir / pid
        if all((pdir / f"{lvl}.json").exists() for lvl in ("lisans", "onlisans", "ortaogretim")):
            fallback["sourcePeriod"] = pid
            for lvl in ("ortaogretim", "onlisans", "lisans"):
                d = json.loads((pdir / f"{lvl}.json").read_text(encoding="utf-8"))
                fallback["mezuniyet"][lvl] = d.get("mezuniyet", [])
            oz_path = pdir / "ozel-kosullar.json"
            if oz_path.exists():
                fallback["ozel"] = json.loads(oz_path.read_text(encoding="utf-8"))
            break

    return fallback


# =============================================================================
# Parsing Mezuniyet PDFs (Standart Merkezi Yerleştirme)
# =============================================================================

def parse_mezuniyet_lisans_or_onlisans(pdf_path: Path) -> List[Dict[str, str]]:
    items: Dict[str, str] = {}
    for _pno, _ptxt, rows in extract_tables_exact(pdf_path):
        for r in rows:
            # 2 sütunlu veya yan yana çift sütunlu tabloları destekle
            i = 0
            while i + 1 < len(r):
                kod, ad = r[i], r[i + 1]
                if re.match(r"^\d{3,5}$", kod) and ad and "PROGRAM" not in norm_tr(ad):
                    items[kod] = ad
                    i += 2
                else:
                    i += 1
    return [{"kod": k, "ad": v} for k, v in sorted(items.items(), key=lambda kv: (norm_tr(kv[1]), kv[0]))]


def parse_mezuniyet_ortaogretim(pdf_path: Path) -> List[Dict[str, str]]:
    items: Dict[str, Dict[str, str]] = {}
    for _pno, _ptxt, rows in extract_tables_exact(pdf_path):
        for r in rows:
            if len(r) < 4:
                continue
            alan_kod = r[0]
            if not re.match(r"^\d{3,5}$", alan_kod):
                continue
            alan_ad = r[1]
            dal_kod = r[2] if r[2] else "-"
            dal_ad = r[3] if r[3] else "DALI YOK"
            rec_id = f"{alan_kod}|{dal_kod}"
            items[rec_id] = {
                "id": rec_id,
                "alanKod": alan_kod,
                "alanAd": alan_ad,
                "dalKod": dal_kod,
                "dalAd": dal_ad,
            }
    return sorted(items.values(), key=lambda x: (norm_tr(x["alanAd"]), norm_tr(x["dalAd"]), x["id"]))


# =============================================================================
# Parsing Nitelik Kodları & Özel Koşullar PDFs (Hem Birleşik Hem Ayrı Destekli)
# =============================================================================

def parse_nitelikler_and_embedded_ozel(
    pdfs: Dict[str, Path]
) -> Tuple[Dict[str, Dict[str, Dict[str, Any]]], Dict[str, Dict[str, Any]]]:
    """
    Hem birleşik nitelikler PDF'ini (2026/3 gibi) hem de ayrı düzey nitelik PDF'lerini
    (2026/2 gibi) okuyarak:
      - nitelikler_by_level[level][kod]
      - embedded_ozel[kod] (1xxx / 6xxx / 7xxx)
    yapılarını döndürür.
    """
    nitelikler: Dict[str, Dict[str, Dict[str, Any]]] = {
        "ortaogretim": {},
        "onlisans": {},
        "lisans": {},
    }
    embedded_ozel: Dict[str, Dict[str, Any]] = {}

    sources: List[Tuple[Optional[str], Path]] = []
    if "nitelik_birlesik" in pdfs:
        sources.append((None, pdfs["nitelik_birlesik"]))
    for lvl in ("ortaogretim", "onlisans", "lisans"):
        key = f"nitelik_{lvl}"
        if key in pdfs:
            sources.append((lvl, pdfs[key]))

    for forced_lvl, pdf_path in sources:
        for _pno, page_text, rows in extract_tables_exact(pdf_path):
            page_norm = norm_tr(page_text)
            for r in rows:
                if not r:
                    continue
                code = r[0]
                if not re.match(r"^\d{4}$", code):
                    continue
                aciklama = r[1] if len(r) > 1 else ""

                # Özel koşul kodu (1xxx, 6xxx, 7xxx) nitelikler PDF'i içine gömülmüşse:
                if code[0] in ("1", "6", "7"):
                    embedded_ozel[code] = {
                        "kod": code,
                        "aciklama": aciklama,
                        "kategori": classify_ozel_category(code, aciklama),
                        "kadroSayisi": 0,
                        "kontenjan": 0,
                    }
                    continue

                # Öğrenim düzeyini koda göre belirle (2xxx/3xxx/4xxx)
                if code.startswith("2"):
                    lvl = "ortaogretim"
                elif code.startswith("3"):
                    lvl = "onlisans"
                elif code.startswith("4"):
                    lvl = "lisans"
                elif forced_lvl:
                    lvl = forced_lvl
                elif "ortaogretim" in page_norm:
                    lvl = "ortaogretim"
                elif "on lisans" in page_norm or "onlisans" in page_norm:
                    lvl = "onlisans"
                else:
                    lvl = "lisans"

                is_genel = code == LEVEL_META[lvl]["genelKod"]

                if lvl == "ortaogretim":
                    entry = nitelikler["ortaogretim"].setdefault(
                        code,
                        {
                            "kod": code,
                            "aciklama": aciklama,
                            "kurallar": [],
                            "genel": is_genel,
                            "kadroSayisi": 0,
                            "kontenjan": 0,
                        },
                    )
                    if aciklama and len(aciklama) > len(entry["aciklama"]):
                        entry["aciklama"] = aciklama
                    if not is_genel and len(r) >= 4:
                        alan_kod = r[2]
                        dal_kod = r[3] or "*"
                        ad = r[4] if len(r) > 4 else ""
                        if re.match(r"^\d{3,5}$", alan_kod):
                            rule = {"alanKod": alan_kod, "dalKod": dal_kod, "ad": ad}
                            if rule not in entry["kurallar"]:
                                entry["kurallar"].append(rule)
                else:
                    entry = nitelikler[lvl].setdefault(
                        code,
                        {
                            "kod": code,
                            "aciklama": aciklama,
                            "mezunKodlari": [],
                            "genel": is_genel,
                            "kadroSayisi": 0,
                            "kontenjan": 0,
                        },
                    )
                    if aciklama and len(aciklama) > len(entry["aciklama"]):
                        entry["aciklama"] = aciklama
                    if not is_genel:
                        for cell in r[2:]:
                            # Tek hücrede birden fazla kod olabilir (virgül/boşlukla ayrılmış)
                            for mc in re.findall(r"\b\d{4}\b", cell):
                                if mc not in entry["mezunKodlari"]:
                                    entry["mezunKodlari"].append(mc)

    return nitelikler, embedded_ozel


def parse_ozel_kosullar_pdf(pdf_path: Path) -> Dict[str, Dict[str, Any]]:
    ozel: Dict[str, Dict[str, Any]] = {}
    for _pno, _ptxt, rows in extract_tables_exact(pdf_path):
        for r in rows:
            if len(r) < 2:
                continue
            code = r[0]
            if not re.match(r"^\d{4}$", code):
                continue
            aciklama = " ".join(c for c in r[1:] if c).strip()
            if code in ozel:
                if aciklama and aciklama not in ozel[code]["aciklama"]:
                    ozel[code]["aciklama"] = (ozel[code]["aciklama"] + " " + aciklama).strip()
            else:
                ozel[code] = {
                    "kod": code,
                    "aciklama": aciklama,
                    "kategori": classify_ozel_category(code, aciklama),
                    "kadroSayisi": 0,
                    "kontenjan": 0,
                }
    return ozel


# =============================================================================
# Parsing Tablo 1 / Tablo 2 / Tablo 3 (Dinamik Sütun Algılama)
# =============================================================================

SAGLIK_4B_TASRA_UNVANLAR = {
    "buro personeli",
    "teknisyen",
    "tekniker",
    "mimar",
    "muhendis",
}


def infer_saglik_istihdam(unvan: str, teskilat: str) -> str:
    """
    Sağlık Bakanlığı kılavuzundaki (Açıklamalar ve Uyarılar Madde 1-2) resmi ayrım:
    - Taşra Büro Personeli, Teknisyen, Tekniker, Mimar, Mühendis ve tüm Merkez pozisyonları: 657/4-B
    - Taşra Sağlık Hizmetleri ve Yardımcı Sağlık Hizmetleri sınıfı: 663/45-A Sözleşmeli Sağlık Personeli
    """
    nt = norm_tr(teskilat)
    nu = norm_tr(unvan)
    if nt == "merkez" or nu in SAGLIK_4B_TASRA_UNVANLAR:
        return "SÖZLEŞMELİ PERSONEL (657/4-B)"
    return "SÖZLEŞMELİ SAĞLIK PERSONELİ (663/45-A)"


def detect_table_column_map(rows: List[Tuple[int, List[str]]]) -> Dict[str, Any]:
    """İlk başlık satırlarından sütun haritasını dinamik çıkarır."""
    col_map: Dict[str, Any] = {
        "kod": 0,
        "sbb": 1,
        "kurum": 2,
        "istihdam": None,
        "unvan": None,
        "il": None,
        "ilce": None,
        "birim": None,
        "teskilat": None,
        "sinif": None,
        "derece": None,
        "adet": None,
        "aciklama": None,
        "nit_cols": [],
    }

    header_row: Optional[List[str]] = None
    for _pno, r in rows[:15]:
        joined = norm_tr(" ".join(r))
        if "osym kodu" in joined and ("kurum" in joined or "unvan" in joined):
            header_row = r
            break

    if not header_row:
        return col_map

    for idx, cell in enumerate(header_row):
        nc = norm_tr(cell)
        if not nc:
            continue
        if "osym" in nc and "kod" in nc:
            col_map["kod"] = idx
        elif "sbb" in nc or "sb kod" in nc or "kayit" in nc:
            col_map["sbb"] = idx
        elif "kurum" in nc:
            col_map["kurum"] = idx
        elif "istihdam" in nc:
            col_map["istihdam"] = idx
        elif "unvan" in nc:
            col_map["unvan"] = idx
        elif nc in ("il", "il adi", "ili"):
            col_map["il"] = idx
        elif "ilce" in nc:
            col_map["ilce"] = idx
        elif "birim" in nc:
            col_map["birim"] = idx
        elif "teskilat" in nc:
            col_map["teskilat"] = idx
        elif "sinif" in nc:
            col_map["sinif"] = idx
        elif "derece" in nc:
            col_map["derece"] = idx
        elif "adet" in nc or "sayisi" in nc or "kontenjan" in nc:
            col_map["adet"] = idx
        elif "aciklama" in nc:
            col_map["aciklama"] = idx
        elif re.match(r"^(nit|nitelik)?\s*\d+$", nc) or "aranan nitelik" in nc:
            col_map["nit_cols"].append(idx)

    # Başlıkta nitelik sütunları yakalanmadıysa adet ile açıklama arasını nitelik say
    if not col_map["nit_cols"] and col_map["adet"] is not None:
        end_idx = col_map["aciklama"] if col_map["aciklama"] is not None else len(header_row)
        col_map["nit_cols"] = list(range(col_map["adet"] + 1, end_idx))

    return col_map


def parse_tablo_pdf(
    pdf_path: Path,
    level: str,
    is_saglik: bool,
) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
    meta = LEVEL_META[level]
    nit_prefix = meta["nitPrefix"]
    genel_kod = meta["genelKod"]
    osym_prefix = meta["osymPrefix"]

    raw_rows = extract_grid_rows_fast(pdf_path)
    col_map = detect_table_column_map(raw_rows)

    def get_col(row: List[str], key: str) -> str:
        idx = col_map.get(key)
        if idx is None or idx >= len(row):
            return ""
        return row[idx]

    kadrolar: List[Dict[str, Any]] = []
    seen_codes: Set[str] = set()

    for _pno, r in raw_rows:
        kod = get_col(r, "kod")
        if not re.match(r"^\d{9}$", kod):
            continue
        if kod in seen_codes:
            continue
        seen_codes.add(kod)

        kurum = get_col(r, "kurum")
        unvan = get_col(r, "unvan")
        il = get_col(r, "il")
        ilce = get_col(r, "ilce")
        birim = get_col(r, "birim")
        teskilat = get_col(r, "teskilat")
        sinif = get_col(r, "sinif")
        derece = get_col(r, "derece")
        sbb = get_col(r, "sbb")
        aciklama = get_col(r, "aciklama")

        adet_str = re.sub(r"[^\d]", "", get_col(r, "adet"))
        adet = int(adet_str) if adet_str else 1

        istihdam = get_col(r, "istihdam")
        if not istihdam:
            istihdam = infer_saglik_istihdam(unvan, teskilat) if is_saglik else "SÖZLEŞMELİ PERSONEL"

        # Nitelik kodlarını ayır (öğrenim vs özel koşul)
        ogrenim: List[str] = []
        ozel: List[str] = []
        for ci in col_map["nit_cols"]:
            if ci >= len(r):
                continue
            for code in re.findall(r"\b\d{4}\b", r[ci]):
                if code.startswith(nit_prefix):
                    if code not in ogrenim:
                        ogrenim.append(code)
                else:
                    if code not in ozel:
                        ozel.append(code)

        rec: Dict[str, Any] = {
            "kod": kod,
            "sbb": sbb,
            "kurum": kurum,
            "istihdam": istihdam,
            "unvan": unvan,
            "il": il,
            "ilce": ilce,
            "birim": birim,
            "teskilat": teskilat,
            "sinif": sinif,
            "derece": derece,
            "adet": adet,
            "ogrenim": ogrenim,
            "ozel": ozel,
            "genelMi": genel_kod in ogrenim,
        }
        if aciklama:
            rec["aciklama"] = aciklama

        kadrolar.append(rec)

    # Sıfır satır kaybı doğrulaması: ham PDF metnindeki tüm 9 haneli ÖSYM kodlarıyla karşılaştır
    doc = pymupdf.open(pdf_path)
    text_codes: Set[str] = set()
    # ÖSYM kodları düzey ön eki ile başlar (1xxxxxxxx, 2xxxxxxxx, 3xxxxxxxx)
    # Kurum/SB kodları 5-7 haneli olduğu için 9 haneli kod eşleşmesi kesin sonuç verir
    code_re = re.compile(rf"\b{osym_prefix}\d{{8}}\b")
    for p in doc:
        for m in code_re.findall(p.get_text("text")):
            text_codes.add(m)
    doc.close()

    missed_codes = sorted(text_codes - seen_codes)
    verify_info = {
        "extractedRows": len(kadrolar),
        "rawTextCodes": len(text_codes),
        "missedOsymCodes": missed_codes,
    }
    return kadrolar, verify_info


# =============================================================================
# Mapping Mezuniyet -> Nitelik & Counting
# =============================================================================

def build_level_dataset(
    level: str,
    kadrolar: List[Dict[str, Any]],
    nitelikler: Dict[str, Dict[str, Any]],
    mezuniyet: List[Dict[str, Any]],
    mezuniyet_from_fallback: bool,
) -> Tuple[Dict[str, Any], Dict[str, Any]]:
    meta = LEVEL_META[level]
    genel_kod = meta["genelKod"]

    # Genel nitelik kodu (4001/3001/2001) sözlükte yoksa 0 kadrolu olarak ekle
    if genel_kod not in nitelikler:
        if level == "ortaogretim":
            nitelikler[genel_kod] = {
                "kod": genel_kod,
                "aciklama": meta["genelAciklama"],
                "kurallar": [],
                "genel": True,
                "kadroSayisi": 0,
                "kontenjan": 0,
            }
        else:
            nitelikler[genel_kod] = {
                "kod": genel_kod,
                "aciklama": meta["genelAciklama"],
                "mezunKodlari": [],
                "genel": True,
                "kadroSayisi": 0,
                "kontenjan": 0,
            }

    # Kadrolardaki öğrenim nitelik sayaçlarını ve eksik kodları hesapla
    for nit in nitelikler.values():
        nit["kadroSayisi"] = 0
        nit["kontenjan"] = 0

    eksik_nitelikler: Dict[str, int] = {}
    for k in kadrolar:
        for c in k["ogrenim"]:
            if c in nitelikler:
                nitelikler[c]["kadroSayisi"] += 1
                nitelikler[c]["kontenjan"] += k["adet"]
            else:
                eksik_nitelikler[c] = eksik_nitelikler.get(c, 0) + 1

    has_general_openings = nitelikler[genel_kod]["kadroSayisi"] > 0

    # Mezuniyet kataloğunda olmayan yeni bir mezuniyet kodu referansı varsa sentezle
    eslesmeyen_ref = 0
    if level == "ortaogretim":
        mezun_by_id = {m["id"]: m for m in mezuniyet}
        alan_ids: Dict[str, List[str]] = collections.defaultdict(list)
        for m in mezuniyet:
            alan_ids[m["alanKod"]].append(m["id"])

        mezun_to_nit: Dict[str, List[str]] = {m["id"]: [] for m in mezuniyet}
        for nit_code, nit in sorted(nitelikler.items()):
            if nit.get("genel"):
                continue
            for rule in nit.get("kurallar", []):
                ak = rule["alanKod"]
                dk = rule["dalKod"]
                if dk == "*":
                    matched = alan_ids.get(ak, [])
                    if not matched:
                        eslesmeyen_ref += 1
                    for mid in matched:
                        if nit_code not in mezun_to_nit[mid]:
                            mezun_to_nit[mid].append(nit_code)
                else:
                    mid = f"{ak}|{dk}"
                    if mid not in mezun_by_id:
                        eslesmeyen_ref += 1
                        ad_parts = rule.get("ad", "").split(" - ", 1)
                        new_m = {
                            "id": mid,
                            "alanKod": ak,
                            "alanAd": ad_parts[0].replace(" ALANI", "").strip() if ad_parts else ak,
                            "dalKod": dk,
                            "dalAd": ad_parts[1].replace(" DALI", "").strip() if len(ad_parts) > 1 else dk,
                        }
                        mezuniyet.append(new_m)
                        mezun_by_id[mid] = new_m
                        alan_ids[ak].append(mid)
                        mezun_to_nit[mid] = []
                    if nit_code not in mezun_to_nit[mid]:
                        mezun_to_nit[mid].append(nit_code)
    else:
        mezun_by_kod = {m["kod"]: m for m in mezuniyet}
        mezun_to_nit = {m["kod"]: [] for m in mezuniyet}
        for nit_code, nit in sorted(nitelikler.items()):
            if nit.get("genel"):
                continue
            for mc in nit.get("mezunKodlari", []):
                if mc not in mezun_by_kod:
                    eslesmeyen_ref += 1
                    new_m = {"kod": mc, "ad": f"Program {mc} ({nit_code})"}
                    mezuniyet.append(new_m)
                    mezun_by_kod[mc] = new_m
                    mezun_to_nit[mc] = []
                if nit_code not in mezun_to_nit[mc]:
                    mezun_to_nit[mc].append(nit_code)

    # Sadece bu dönemde genel kadro (4001/3001/2001) açılmışsa her mezuniyete genel kodu ekle
    if has_general_openings:
        for mid, lst in mezun_to_nit.items():
            if genel_kod not in lst:
                lst.append(genel_kod)

    # Özet istatistikleri hesapla
    ozet = {
        "kadroSayisi": len(kadrolar),
        "toplamKontenjan": sum(k["adet"] for k in kadrolar),
        "ilSayisi": len({k["il"] for k in kadrolar if k["il"]}),
        "kurumSayisi": len({k["kurum"] for k in kadrolar if k["kurum"]}),
        "unvanSayisi": len({k["unvan"] for k in kadrolar if k["unvan"]}),
        "istihdamTurleri": sorted({k["istihdam"] for k in kadrolar if k["istihdam"]}),
    }

    sorted_nitelikler = {k: nitelikler[k] for k in sorted(nitelikler.keys())}

    dataset = {
        "duzey": level,
        "genelKod": genel_kod,
        "ozet": ozet,
        "mezuniyet": mezuniyet,
        "nitelikler": sorted_nitelikler,
        "mezunToNitelik": mezun_to_nit,
        "kadrolar": kadrolar,
    }
    if mezuniyet_from_fallback:
        dataset["mezuniyetKaynakNotu"] = "ÖSYM bu kılavuzda ayrı mezuniyet PDF'i yayımlamadığı için resmî ÖSYM mezuniyet kod kataloğu kullanılmıştır."

    validation = {
        "eksikNitelikKodlari": eksik_nitelikler,
        "eslesmeyenMezunReferansSayisi": eslesmeyen_ref,
    }
    return dataset, validation


# =============================================================================
# Main Pipeline
# =============================================================================

def main() -> int:
    parser = argparse.ArgumentParser(
        description="ÖSYM KPSS Tercih Kılavuzu PDF dosyalarını OnlinePDR Tercih Robotu JSON formatına dönüştürür."
    )
    parser.add_argument("--input", "-i", required=True, help="ÖSYM PDF dosyalarının bulunduğu klasör yolu")
    parser.add_argument("--period-id", "-p", help="Dönem kimliği (örn. 2026-3, 2027-1). Boş bırakılırsa klasör adından alınır.")
    parser.add_argument("--label", "-l", help="Görünen dönem adı (örn. 'KPSS 2026/3 (Sağlık Bakanlığı)'). Boş bırakılırsa PDF'ten otomatik algılanır.")
    parser.add_argument("--data-dir", default=None, help="Çıktı data/ klasörü (varsayılan: kpss-tercih-robotu/data)")
    parser.add_argument("--tercih-bitis", default=None, help="Tercih son günü ISO tarihi (örn. 2027-01-07T23:59:59+03:00)")
    parser.add_argument("--replace-archive", action="store_true", help="Eski dönemleri periods.json'dan kaldır (varsayılan: arşiv olarak korur)")
    args = parser.parse_args()

    t0 = time.time()
    input_dir = Path(args.input).resolve()
    if not input_dir.is_dir():
        print(f"HATA: Girdi klasörü bulunamadı: {input_dir}", file=sys.stderr)
        return 1

    script_dir = Path(__file__).resolve().parent
    robot_dir = script_dir.parent
    data_dir = Path(args.data_dir).resolve() if args.data_dir else (robot_dir / "data")
    data_dir.mkdir(parents=True, exist_ok=True)

    pdfs = discover_pdfs(input_dir)
    if not any(k in pdfs for k in ("tablo_1", "tablo_2", "tablo_3")):
        print("HATA: Klasörde Tablo-1 / Tablo-2 / Tablo-3 PDF dosyası bulunamadı!", file=sys.stderr)
        return 1

    genel_info = detect_period_info_from_genel_bilgiler(pdfs.get("genel_bilgiler"))
    if args.tercih_bitis:
        genel_info["tercihBitis"] = args.tercih_bitis.strip()

    period_id = (args.period_id or "").strip()
    if not period_id:
        if genel_info["kpssCode"]:
            period_id = genel_info["kpssCode"].replace("/", "-")
        else:
            period_id = re.sub(r"[^a-zA-Z0-9_-]+", "-", input_dir.name).strip("-")

    label = (args.label or "").strip()
    if not label:
        code_lbl = genel_info["kpssCode"] or period_id.replace("-", "/")
        label = f"KPSS {code_lbl}"
        if genel_info["agency"]:
            label += f" ({genel_info['agency']})"

    print("=" * 72)
    print(f"OnlinePDR KPSS Veri Dönüştürücü")
    print(f"  Girdi klasörü : {input_dir}")
    print(f"  Dönem ID      : {period_id}")
    print(f"  Dönem Etiketi : {label}")
    if genel_info.get("tercihTarihleri"):
        print(f"  Tercih Tarihi : {genel_info['tercihTarihleri']}")
    print(f"  Bulunan PDF   : {len(pdfs)} adet")
    for k, v in sorted(pdfs.items()):
        print(f"    - {k:20s}: {v.name}")
    print("=" * 72)

    fallback = load_fallback_catalog(data_dir, exclude_period_id=period_id)
    if fallback["sourcePeriod"]:
        print(f"  Yedek katalog : data/{fallback['sourcePeriod']} (eksik mezuniyet/özel koşul için hazır)")

    # 1. Nitelik kodları ve içine gömülü özel koşullar
    nitelikler_by_level, embedded_ozel = parse_nitelikler_and_embedded_ozel(pdfs)

    # 2. Özel koşullar PDF'i (varsa)
    ozel_kosullar: Dict[str, Dict[str, Any]] = {}
    if "ozel_kosullar" in pdfs:
        ozel_kosullar.update(parse_ozel_kosullar_pdf(pdfs["ozel_kosullar"]))
    # Birleşik nitelikler PDF'inden gelen 7xxx/6xxx/1xxx kodları önceliklidir (daha detaylı metin içerebilir)
    ozel_kosullar.update(embedded_ozel)

    # 3. Tablo 1, 2, 3 ayrıştırma
    tablo_map = {
        "ortaogretim": pdfs.get("tablo_1"),
        "onlisans": pdfs.get("tablo_2"),
        "lisans": pdfs.get("tablo_3"),
    }
    kadrolar_by_level: Dict[str, List[Dict[str, Any]]] = {}
    tablo_verify: Dict[str, Any] = {}

    for lvl in ("lisans", "onlisans", "ortaogretim"):
        tpdf = tablo_map[lvl]
        if tpdf and tpdf.exists():
            print(f"[Ayrıştırılıyor] {lvl:12s} <- {tpdf.name} ...")
            kads, vinfo = parse_tablo_pdf(tpdf, lvl, is_saglik=genel_info["isSaglikBakanligi"])
            kadrolar_by_level[lvl] = kads
            tablo_verify[lvl] = vinfo
            print(
                f"   -> {len(kads)} kadro satırı, {sum(k['adet'] for k in kads)} kontenjan "
                f"(eksik 9-haneli kod: {len(vinfo['missedOsymCodes'])})"
            )
            if vinfo["missedOsymCodes"]:
                print(f"   !! UYARI: Atlanan kodlar: {vinfo['missedOsymCodes'][:10]}")
        else:
            kadrolar_by_level[lvl] = []
            tablo_verify[lvl] = {"extractedRows": 0, "rawTextCodes": 0, "missedOsymCodes": []}
            print(f"[Atlandı]        {lvl:12s} (tablo PDF bulunamadı — boş kadro seti üretilecek)")

    # 4. Özel koşul kullanım sayaçlarını güncelle & eksik özel kod varsa yedek katalogdan tamamla
    for o in ozel_kosullar.values():
        o["kadroSayisi"] = 0
        o["kontenjan"] = 0

    missing_ozel_codes: Dict[str, int] = {}
    for lvl, kads in kadrolar_by_level.items():
        for k in kads:
            for oc in k["ozel"]:
                if oc not in ozel_kosullar:
                    if oc in fallback["ozel"]:
                        fb = dict(fallback["ozel"][oc])
                        fb["kadroSayisi"] = 0
                        fb["kontenjan"] = 0
                        ozel_kosullar[oc] = fb
                    else:
                        missing_ozel_codes[oc] = missing_ozel_codes.get(oc, 0) + 1
                        ozel_kosullar[oc] = {
                            "kod": oc,
                            "aciklama": f"Özel Koşul {oc} (Resmî kılavuzdan kontrol ediniz)",
                            "kategori": "kilavuz",
                            "kadroSayisi": 0,
                            "kontenjan": 0,
                        }
                ozel_kosullar[oc]["kadroSayisi"] += 1
                ozel_kosullar[oc]["kontenjan"] += k["adet"]

    sorted_ozel = {k: ozel_kosullar[k] for k in sorted(ozel_kosullar.keys())}

    # 5. Mezuniyet listeleri + Düzey JSON'ları
    out_period_dir = data_dir / period_id
    out_period_dir.mkdir(parents=True, exist_ok=True)

    duzeyler_meta: Dict[str, Any] = {}
    dogrulama_meta: Dict[str, Any] = {}

    for lvl in ("lisans", "onlisans", "ortaogretim"):
        mpdf = pdfs.get(f"mezun_{lvl}")
        if mpdf and mpdf.exists():
            if lvl == "ortaogretim":
                mezun_list = parse_mezuniyet_ortaogretim(mpdf)
            else:
                mezun_list = parse_mezuniyet_lisans_or_onlisans(mpdf)
            from_fb = False
        else:
            mezun_list = [dict(x) for x in fallback["mezuniyet"].get(lvl, [])]
            from_fb = True

        dataset, val = build_level_dataset(
            level=lvl,
            kadrolar=kadrolar_by_level[lvl],
            nitelikler=nitelikler_by_level[lvl],
            mezuniyet=mezun_list,
            mezuniyet_from_fallback=from_fb,
        )
        val["eksikOzelKodlar"] = missing_ozel_codes
        val["atlananOsymKodSayisi"] = len(tablo_verify[lvl]["missedOsymCodes"])
        dogrulama_meta[lvl] = val

        # Compact JSON (hızlı web yüklemesi için)
        out_file = out_period_dir / f"{lvl}.json"
        out_file.write_text(json.dumps(dataset, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

        duzeyler_meta[lvl] = {
            "kadroSayisi": dataset["ozet"]["kadroSayisi"],
            "toplamKontenjan": dataset["ozet"]["toplamKontenjan"],
            "mezuniyetSayisi": len(dataset["mezuniyet"]),
            "nitelikSayisi": len(dataset["nitelikler"]),
            "ilSayisi": dataset["ozet"]["ilSayisi"],
            "kurumSayisi": dataset["ozet"]["kurumSayisi"],
        }

    # Özel koşullar JSON
    (out_period_dir / "ozel-kosullar.json").write_text(
        json.dumps(sorted_ozel, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    now_str = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
    toplam_kadro = sum(d["kadroSayisi"] for d in duzeyler_meta.values())
    toplam_kont = sum(d["toplamKontenjan"] for d in duzeyler_meta.values())

    meta_obj = {
        "id": period_id,
        "label": label,
        "updatedAt": now_str,
        "fingerprint": file_sha256_short(list(pdfs.values())),
        "toplamKadro": toplam_kadro,
        "toplamKontenjan": toplam_kont,
        "ozelKosulSayisi": len(sorted_ozel),
        "tercihTarihleri": genel_info.get("tercihTarihleri"),
        "tercihBaslangic": genel_info.get("tercihBaslangic"),
        "tercihBitis": genel_info.get("tercihBitis"),
        "duzeyler": duzeyler_meta,
        "kaynakPdfler": {k: v.name for k, v in sorted(pdfs.items())},
        "dogrulama": dogrulama_meta,
    }
    (out_period_dir / "meta.json").write_text(
        json.dumps(meta_obj, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    # 6. periods.json güncelle (arşiv koruma destekli)
    periods_path = data_dir / "periods.json"
    existing_periods: List[Dict[str, Any]] = []
    if periods_path.exists() and not args.replace_archive:
        try:
            old_data = json.loads(periods_path.read_text(encoding="utf-8"))
            existing_periods = [p for p in old_data.get("periods", []) if p.get("id") != period_id]
        except Exception:
            existing_periods = []

    new_period_entry = {
        "id": period_id,
        "label": label,
        "updatedAt": now_str,
        "toplamKadro": toplam_kadro,
        "toplamKontenjan": toplam_kont,
        "duzeyler": duzeyler_meta,
    }
    if genel_info.get("tercihTarihleri"):
        new_period_entry["tercihTarihleri"] = genel_info["tercihTarihleri"]
    if genel_info.get("tercihBaslangic"):
        new_period_entry["tercihBaslangic"] = genel_info["tercihBaslangic"]
    if genel_info.get("tercihBitis"):
        new_period_entry["tercihBitis"] = genel_info["tercihBitis"]

    periods_index = {
        "generatedAt": now_str,
        "defaultPeriod": period_id,
        "periods": [new_period_entry] + existing_periods,
    }
    periods_path.write_text(
        json.dumps(periods_index, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    dt = time.time() - t0
    print("=" * 72)
    print(f"TAMAMLANDI ({dt:.2f} sn)")
    print(f"  Toplam Kadro     : {toplam_kadro:,}".replace(",", "."))
    print(f"  Toplam Kontenjan : {toplam_kont:,}".replace(",", "."))
    print(f"  Özel Koşullar    : {len(sorted_ozel)} kod")
    print(f"  Çıktı Klasörü    : {out_period_dir}")
    print(f"  Arşiv Dönemleri  : {[p['id'] for p in periods_index['periods']]}")
    # Doğrulama özeti
    has_err = False
    for lvl, v in dogrulama_meta.items():
        if v["eksikNitelikKodlari"] or v["eslesmeyenMezunReferansSayisi"] or v["atlananOsymKodSayisi"]:
            has_err = True
            print(f"  !! DOĞRULAMA UYARISI ({lvl}): {v}")
    if not has_err:
        print("  DOĞRULAMA        : 0 eksik nitelik kodu, 0 eşleşmeyen mezuniyet, 0 atlanan ÖSYM kodu!")
    print("=" * 72)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
