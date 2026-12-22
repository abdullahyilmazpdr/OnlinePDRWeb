#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
OnlinePDR Kamu Atama & İŞKUR Otomatik 9:16 MP4 Video Üretici ve Facebook Paylaşıcı
==================================================================================
1. data/kamu-atama.json içindeki son yayını (latest) okur.
2. Önem derecesi yüksek (varsayılan: >= 7/10, günde en fazla 2 adet) alımlar için:
   - Microsoft Edge Neural TTS (tr-TR-AhmetNeural) ile doğal Türkçe spiker sesi üretir.
   - Pillow + FFmpeg ile 1080x1920 (9:16 Reels / Shorts / Facebook Video) MP4 üretir.
   - Üretilen MP4 dosyasını kamu-atama/videos/ klasörüne kaydedip JSON'daki videoUrl
     alanına bağlar (14 günden eski videoları otomatik temizler).
3. FB_PAGE_ID ve FB_PAGE_ACCESS_TOKEN ortam değişkenleri tanımlıysa:
   - Üretilen MP4 videoları doğrudan Facebook "Kamu Atama" sayfasına yükler.
   - Günün toplu Kamu Atama & İŞKUR bülten özetini linkli post olarak paylaşır.
   - data/kamu-atama-automation-state.json ile mükerrer paylaşımı %100 önler.
"""

from __future__ import annotations

import argparse
import asyncio
import datetime as dt
import json
import os
import re
import shutil
import subprocess
import tempfile
import textwrap
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import edge_tts
import requests
from PIL import Image, ImageDraw, ImageFont

# Dizin Yapılandırması (OnlinePDRWeb kök dizinine göre)
REPO_ROOT = Path(__file__).resolve().parents[2]
DATA_JSON_PATH = REPO_ROOT / "data" / "kamu-atama.json"
STATE_JSON_PATH = REPO_ROOT / "data" / "kamu-atama-automation-state.json"
VIDEOS_DIR = REPO_ROOT / "kamu-atama" / "videos"

WIDTH = 1080
HEIGHT = 1920

DEFAULT_TTS_VOICE = os.environ.get("KAMU_TTS_VOICE", "tr-TR-AhmetNeural")
MIN_VIDEO_IMPORTANCE = int(os.environ.get("KAMU_MIN_VIDEO_IMPORTANCE", "7"))
MAX_VIDEOS_PER_DAY = int(os.environ.get("KAMU_MAX_VIDEOS_PER_DAY", "2"))
VIDEO_RETENTION_DAYS = int(os.environ.get("KAMU_VIDEO_RETENTION_DAYS", "14"))
FB_GRAPH_VERSION = "v21.0"


# ---------------------------------------------------------------------------
# FFmpeg & Türkçe Font Çözücü (Hem Ubuntu GitHub Actions hem Windows uyumlu)
# ---------------------------------------------------------------------------

def find_ffmpeg_binary() -> str:
    sys_ffmpeg = shutil.which("ffmpeg")
    if sys_ffmpeg:
        return sys_ffmpeg
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception as exc:
        raise RuntimeError(
            "FFmpeg bulunamadı. 'pip install imageio-ffmpeg' veya sistem FFmpeg kurun."
        ) from exc


def find_font_paths() -> Tuple[Optional[str], Optional[str]]:
    bold_candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
        "C:/Windows/Fonts/segoeuib.ttf",
        "C:/Windows/Fonts/arialbd.ttf",
    ]
    reg_candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
        "C:/Windows/Fonts/segoeui.ttf",
        "C:/Windows/Fonts/arial.ttf",
    ]
    bold_path = next((p for p in bold_candidates if os.path.exists(p)), None)
    reg_path = next((p for p in reg_candidates if os.path.exists(p)), None)
    return bold_path, reg_path


def load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    bold_path, reg_path = find_font_paths()
    chosen = bold_path if bold else reg_path
    if not chosen:
        chosen = bold_path or reg_path
    if chosen:
        return ImageFont.truetype(chosen, size=size)
    return ImageFont.load_default()


# ---------------------------------------------------------------------------
# Ses Üretimi (Edge-TTS) ve Süre Ölçümü
# ---------------------------------------------------------------------------

def normalize_turkish_tts_text(text: str) -> str:
    """Kısaltmaları ve alan adını Türkçe spiker telaffuzuna uygun hale getirir."""
    out = str(text or "")
    replacements = [
        (r"(?i)onlinepdr\.com/kamu-atama/?", "Online P D R nokta com kamu atama sayfası"),
        (r"(?i)onlinepdr\s+nokta\s+com", "Online P D R nokta com"),
        (r"(?i)onlinepdr", "Online P D R"),
        (r"\bKPSS\b", "K P S S"),
        (r"\bÖSYM\b", "Ö S Y M"),
        (r"\bİŞKUR\b", "İşkur"),
        (r"\bTCDD\b", "T C D D"),
        (r"\bPAEM\b", "P A E M"),
        (r"\bPOMEM\b", "P O M E M"),
    ]
    for pat, rep in replacements:
        out = re.sub(pat, rep, out)
    return out


async def synthesize_voiceover_async(text: str, out_mp3: Path, voice: str) -> None:
    clean_text = normalize_turkish_tts_text(text)
    communicate = edge_tts.Communicate(text=clean_text, voice=voice, rate="+4%")
    await communicate.save(str(out_mp3))


def synthesize_voiceover(text: str, out_mp3: Path, voice: str = DEFAULT_TTS_VOICE) -> None:
    asyncio.run(synthesize_voiceover_async(text, out_mp3, voice))


def get_audio_duration_seconds(ffmpeg_bin: str, audio_path: Path) -> float:
    proc = subprocess.run(
        [ffmpeg_bin, "-i", str(audio_path)],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    m = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", proc.stderr or "")
    if not m:
        return 24.0
    hours, mins, secs = int(m.group(1)), int(m.group(2)), float(m.group(3))
    return max(12.0, hours * 3600 + mins * 60 + secs)


# ---------------------------------------------------------------------------
# 1080x1920 9:16 Haber Slaytları Tasarımı (Pillow)
# ---------------------------------------------------------------------------

def draw_vertical_gradient(
    img: Image.Image, top_rgb: Tuple[int, int, int], bot_rgb: Tuple[int, int, int]
) -> None:
    draw = ImageDraw.Draw(img)
    w, h = img.size
    for y in range(h):
        t = y / max(1, h - 1)
        r = int(top_rgb[0] * (1 - t) + bot_rgb[0] * t)
        g = int(top_rgb[1] * (1 - t) + bot_rgb[1] * t)
        b = int(top_rgb[2] * (1 - t) + bot_rgb[2] * t)
        draw.line([(0, y), (w, y)], fill=(r, g, b))


def wrap_lines(draw: ImageDraw.ImageDraw, text: str, font: Any, max_width: int) -> List[str]:
    words = str(text or "").split()
    if not words:
        return []
    lines: List[str] = []
    cur = words[0]
    for word in words[1:]:
        trial = f"{cur} {word}"
        bbox = draw.textbbox((0, 0), trial, font=font)
        if (bbox[2] - bbox[0]) <= max_width:
            cur = trial
        else:
            lines.append(cur)
            cur = word
    lines.append(cur)
    return lines


def draw_header_and_footer(
    img: Image.Image,
    date_label: str,
    score: int,
    level: str,
    step_idx: int,
    total_steps: int = 4,
) -> ImageDraw.ImageDraw:
    draw = ImageDraw.Draw(img)
    f_brand = load_font(34, bold=True)
    f_sub = load_font(26, bold=False)
    f_badge = load_font(30, bold=True)

    # Üst İlerleme Çubukları (Reels / Hikaye stili)
    bar_gap = 14
    bar_w = (WIDTH - 120 - bar_gap * (total_steps - 1)) // total_steps
    for i in range(total_steps):
        x0 = 60 + i * (bar_w + bar_gap)
        fill = (249, 115, 22) if i <= step_idx else (65, 85, 110)
        draw.rounded_rectangle([x0, 56, x0 + bar_w, 68], radius=6, fill=fill)

    # Üst Marka & Tarih Şeridi
    draw.rounded_rectangle([60, 96, WIDTH - 60, 192], radius=24, fill=(15, 27, 45))
    draw.text((92, 114), "ONLINEPDR • KAMU ATAMA", font=f_brand, fill=(255, 255, 255))
    draw.text((92, 152), f"Günlük İŞKUR & Kamu Alım Raporu  |  {date_label}", font=f_sub, fill=(148, 163, 184))

    # Önem Derecesi Rozeti
    badge_bg = (220, 38, 38) if score >= 9 else ((234, 88, 12) if score >= 7 else (2, 132, 199))
    draw.rounded_rectangle([60, 224, 540, 294], radius=35, fill=badge_bg)
    draw.text((90, 240), f"ÖNEM DERECESİ: {score}/10 • {level}", font=f_badge, fill=(255, 255, 255))

    # Alt Sabit Bant
    draw.rounded_rectangle([60, HEIGHT - 180, WIDTH - 60, HEIGHT - 76], radius=26, fill=(15, 27, 45))
    draw.text(
        (96, HEIGHT - 156),
        "Başvuru & Detaylar: onlinepdr.com/kamu-atama",
        font=load_font(31, bold=True),
        fill=(56, 189, 248),
    )
    draw.text(
        (96, HEIGHT - 114),
        "Facebook Sayfamız: Kamu Atama",
        font=load_font(26, bold=False),
        fill=(226, 232, 240),
    )
    return draw


def render_four_slides(
    item: Dict[str, Any], pkg: Dict[str, Any], date_label: str, out_dir: Path
) -> List[Path]:
    score = max(1, min(10, int(item.get("importanceScore") or 8)))
    level = str(item.get("importanceLevel") or ("KRİTİK" if score >= 9 else "YÜKSEK"))
    top_color = (58, 12, 20) if score >= 9 else (24, 38, 64)
    bot_color = (13, 23, 42)

    short_title = (pkg.get("shortTitle") or item.get("title") or "KAMU PERSONEL ALIMI").upper()
    subtitle = pkg.get("subtitle") or f"{item.get('category', 'Kamu İlanı')} • {item.get('kpss', '')}"
    quota = item.get("quota") or "Çoklu Kadro"
    education = item.get("education") or "İlan Kılavuzunda"
    kpss = item.get("kpss") or "Kurum Şartları"
    deadline = item.get("deadline") or "Güncel İlan"
    source_name = item.get("sourceName") or "Resmî İlan"

    card1 = pkg.get("card1") or f"Kontenjan: {quota} ({item.get('category', '')})"
    card2 = pkg.get("card2") or f"Öğrenim: {education} | {kpss}"
    card3 = pkg.get("card3") or f"Son Başvuru: {deadline} ({source_name})"

    slides: List[Path] = []

    # --- SAHNE 1: KAPAK & DEV KONTENJAN VURGUSU ---
    im1 = Image.new("RGB", (WIDTH, HEIGHT), bot_color)
    draw_vertical_gradient(im1, top_color, bot_color)
    d1 = draw_header_and_footer(im1, date_label, score, level, step_idx=0)

    f_hero = load_font(66, bold=True)
    y = 355
    for line in wrap_lines(d1, short_title, f_hero, WIDTH - 140)[:5]:
        d1.text((70, y), line, font=f_hero, fill=(255, 255, 255))
        y += 84

    y += 28
    f_sub = load_font(34, bold=False)
    for line in wrap_lines(d1, subtitle, f_sub, WIDTH - 140)[:2]:
        d1.text((70, y), line, font=f_sub, fill=(253, 224, 71))
        y += 48

    # Büyük Kontenjan & KPSS Kartı
    box_top = max(y + 45, 930)
    d1.rounded_rectangle([60, box_top, WIDTH - 60, box_top + 430], radius=34, fill=(24, 41, 66), outline=(249, 115, 22), width=4)
    d1.text((100, box_top + 42), "TOPLAM KONTENJAN / KADRO", font=load_font(28, bold=True), fill=(148, 163, 184))
    d1.text((100, box_top + 86), str(quota), font=load_font(68, bold=True), fill=(74, 222, 128))
    d1.text((100, box_top + 195), f"KPSS Durumu: {kpss}", font=load_font(34, bold=True), fill=(255, 255, 255))
    for idx_l, ln in enumerate(wrap_lines(d1, f"Öğrenim: {education}", load_font(30, bold=False), WIDTH - 200)[:2]):
        d1.text((100, box_top + 252 + idx_l * 40), ln, font=load_font(30, bold=False), fill=(203, 213, 225))
    d1.text((100, box_top + 350), f"Son Başvuru: {deadline}", font=load_font(32, bold=True), fill=(251, 146, 60))

    p1 = out_dir / "slide_1.png"
    im1.save(p1)
    slides.append(p1)

    # --- SAHNE 2: 3 ÖNEMLİ BİLGİ KARTI ---
    im2 = Image.new("RGB", (WIDTH, HEIGHT), bot_color)
    draw_vertical_gradient(im2, (20, 38, 68), bot_color)
    d2 = draw_header_and_footer(im2, date_label, score, level, step_idx=1)

    d2.text((70, 340), "BAŞVURU ÖZETİ VE ŞARTLAR", font=load_font(48, bold=True), fill=(255, 255, 255))

    cards = [
        ("1. KADRO VE KURUM", card1, (16, 185, 129)),
        ("2. KİMLER BAŞVURABİLİR?", card2, (56, 189, 248)),
        ("3. BAŞVURU YERİ VE TARİH", card3, (249, 115, 22)),
    ]
    cy = 440
    f_ctitle = load_font(29, bold=True)
    f_cbody = load_font(35, bold=False)
    for ctitle, cbody, accent in cards:
        d2.rounded_rectangle([60, cy, WIDTH - 60, cy + 330], radius=28, fill=(23, 39, 64))
        d2.rounded_rectangle([60, cy, 78, cy + 330], radius=9, fill=accent)
        d2.text((106, cy + 34), ctitle, font=f_ctitle, fill=accent)
        ly = cy + 90
        for ln in wrap_lines(d2, cbody, f_cbody, WIDTH - 210)[:4]:
            d2.text((106, ly), ln, font=f_cbody, fill=(248, 250, 252))
            ly += 48
        cy += 365

    p2 = out_dir / "slide_2.png"
    im2.save(p2)
    slides.append(p2)

    # --- SAHNE 3: İLAN DETAY ÖZETİ VE SON TARİH ---
    im3 = Image.new("RGB", (WIDTH, HEIGHT), bot_color)
    draw_vertical_gradient(im3, top_color, bot_color)
    d3 = draw_header_and_footer(im3, date_label, score, level, step_idx=2)

    d3.text((70, 340), "İLAN DETAYLARI", font=load_font(48, bold=True), fill=(253, 224, 71))
    d3.rounded_rectangle([60, 430, WIDTH - 60, 1210], radius=32, fill=(22, 37, 60))

    f_sum = load_font(38, bold=False)
    sy = 485
    summary_text = str(item.get("summary") or "")
    for ln in wrap_lines(d3, summary_text, f_sum, WIDTH - 200)[:12]:
        d3.text((100, sy), ln, font=f_sum, fill=(241, 245, 249))
        sy += 56

    # Kırmızı/Turuncu Son Başvuru Kutusu
    d3.rounded_rectangle([60, 1260, WIDTH - 60, 1520], radius=30, fill=(153, 27, 27))
    d3.text((100, 1300), "SON BAŞVURU TARİHİ / KAYNAK", font=load_font(30, bold=True), fill=(254, 202, 202))
    d3.text((100, 1355), str(deadline), font=load_font(54, bold=True), fill=(255, 255, 255))
    d3.text((100, 1435), f"Resmî Başvuru Kanalı: {source_name}", font=load_font(32, bold=False), fill=(254, 240, 138))

    p3 = out_dir / "slide_3.png"
    im3.save(p3)
    slides.append(p3)

    # --- SAHNE 4: ÇAĞRI / CTA EKRANI ---
    im4 = Image.new("RGB", (WIDTH, HEIGHT), bot_color)
    draw_vertical_gradient(im4, (15, 42, 74), (9, 16, 30))
    d4 = draw_header_and_footer(im4, date_label, score, level, step_idx=3)

    d4.rounded_rectangle([60, 420, WIDTH - 60, 1500], radius=38, fill=(22, 40, 68), outline=(56, 189, 248), width=4)
    d4.text((110, 500), "RESMİ BAŞVURU EKRANI", font=load_font(46, bold=True), fill=(255, 255, 255))
    d4.text((110, 565), "VE TÜM GÜNCEL İLANLAR İÇİN:", font=load_font(40, bold=True), fill=(148, 163, 184))

    d4.rounded_rectangle([100, 680, WIDTH - 100, 835], radius=28, fill=(249, 115, 22))
    d4.text((135, 730), "onlinepdr.com/kamu-atama", font=load_font(50, bold=True), fill=(255, 255, 255))

    d4.rounded_rectangle([100, 900, WIDTH - 100, 1055], radius=28, fill=(24, 119, 242))
    d4.text((135, 932), "Facebook'ta Takip Edin:", font=load_font(30, bold=False), fill=(219, 234, 254))
    d4.text((135, 976), "Kamu Atama", font=load_font(48, bold=True), fill=(255, 255, 255))

    f_note = load_font(33, bold=False)
    ny = 1140
    cta_note = "İŞKUR, ÖSYM, Kariyer Kapısı ve bakanlık alımları her sabah önem derecesine göre sıralanarak güncellenir."
    for ln in wrap_lines(d4, cta_note, f_note, WIDTH - 220):
        d4.text((110, ny), ln, font=f_note, fill=(226, 232, 240))
        ny += 48

    p4 = out_dir / "slide_4.png"
    im4.save(p4)
    slides.append(p4)

    return slides


def compose_mp4_video(
    ffmpeg_bin: str, slides: List[Path], voice_mp3: Path, out_mp4: Path
) -> None:
    audio_dur = get_audio_duration_seconds(ffmpeg_bin, voice_mp3)
    total_dur = audio_dur + 0.9
    weights = [0.24, 0.30, 0.28, 0.18]
    durations = [round(total_dur * w, 2) for w in weights]

    concat_txt = voice_mp3.parent / "slides_concat.txt"
    lines: List[str] = []
    for slide_path, dur in zip(slides, durations):
        posix_p = slide_path.resolve().as_posix()
        lines.append(f"file '{posix_p}'")
        lines.append(f"duration {dur:.2f}")
    lines.append(f"file '{slides[-1].resolve().as_posix()}'")
    concat_txt.write_text("\n".join(lines) + "\n", encoding="utf-8")

    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        ffmpeg_bin,
        "-y",
        "-f",
        "concat",
        "-safe",
        "0",
        "-i",
        str(concat_txt),
        "-i",
        str(voice_mp3),
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        "23",
        "-pix_fmt",
        "yuv420p",
        "-r",
        "24",
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        "-movflags",
        "+faststart",
        "-shortest",
        str(out_mp4),
    ]
    proc = subprocess.run(
        cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace"
    )
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg video birleştirme hatası:\n{proc.stderr[-1200:]}")


# ---------------------------------------------------------------------------
# Facebook Graph API "Kamu Atama" Sayfası Otomatik Paylaşım
# ---------------------------------------------------------------------------

def upload_video_to_facebook_page(
    page_id: str, page_token: str, mp4_path: Path, title: str, description: str
) -> str:
    url = f"https://graph-video.facebook.com/{FB_GRAPH_VERSION}/{page_id}/videos"
    with mp4_path.open("rb") as vf:
        resp = requests.post(
            url,
            data={
                "title": title[:240],
                "description": description,
                "access_token": page_token,
            },
            files={"source": (mp4_path.name, vf, "video/mp4")},
            timeout=180,
        )
    data = resp.json() if resp.content else {}
    if resp.status_code >= 300 or "error" in data:
        raise RuntimeError(f"Facebook video yükleme hatası (HTTP {resp.status_code}): {data}")
    return str(data.get("id") or "ok")


def post_daily_summary_to_facebook_page(
    page_id: str, page_token: str, message: str, link: str = "https://onlinepdr.com/kamu-atama/"
) -> str:
    url = f"https://graph.facebook.com/{FB_GRAPH_VERSION}/{page_id}/feed"
    resp = requests.post(
        url,
        data={
            "message": message,
            "link": link,
            "access_token": page_token,
        },
        timeout=60,
    )
    data = resp.json() if resp.content else {}
    if resp.status_code >= 300 or "error" in data:
        raise RuntimeError(f"Facebook haber paylaşım hatası (HTTP {resp.status_code}): {data}")
    return str(data.get("id") or "ok")


# ---------------------------------------------------------------------------
# Eski Videoları Temizleme (Depo Boyutunu Koruma)
# ---------------------------------------------------------------------------

def prune_old_videos(feed: Dict[str, Any], retention_days: int = VIDEO_RETENTION_DAYS) -> None:
    if not VIDEOS_DIR.exists():
        return
    cutoff = dt.date.today() - dt.timedelta(days=retention_days)
    removed_names = set()

    for mp4 in VIDEOS_DIR.glob("*.mp4"):
        m = re.match(r"^(\d{4}-\d{2}-\d{2})-", mp4.name)
        if not m:
            continue
        try:
            file_date = dt.date.fromisoformat(m.group(1))
        except ValueError:
            continue
        if file_date < cutoff:
            mp4.unlink(missing_ok=True)
            removed_names.add(f"kamu-atama/videos/{mp4.name}")

    if removed_names:
        for ed in feed.get("archive") or []:
            for it in ed.get("items") or []:
                if it.get("videoUrl") in removed_names:
                    it["videoUrl"] = ""


# ---------------------------------------------------------------------------
# Ana Orkestrasyon
# ---------------------------------------------------------------------------

def load_state() -> Dict[str, Any]:
    if STATE_JSON_PATH.exists():
        try:
            return json.loads(STATE_JSON_PATH.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {"renderedVideos": {}, "fbPostedVideos": {}, "fbPostedDailyDigest": {}}


def save_state(st: Dict[str, Any]) -> None:
    STATE_JSON_PATH.parent.mkdir(parents=True, exist_ok=True)
    STATE_JSON_PATH.write_text(json.dumps(st, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def build_default_pkg_from_item(item: Dict[str, Any], slot: int) -> Dict[str, Any]:
    title = str(item.get("title") or "Kamu Personel Alımı")
    quota = str(item.get("quota") or "Çoklu Kadro")
    edu = str(item.get("education") or "İlan Kılavuzunda")
    kpss = str(item.get("kpss") or "Kurum Şartları")
    deadline = str(item.get("deadline") or "Güncel İlan")
    score = int(item.get("importanceScore") or 8)
    return {
        "slot": slot,
        "itemOrder": int(item.get("order") or slot),
        "shortTitle": title[:50].upper(),
        "subtitle": f"{quota} • {kpss}",
        "card1": f"Kontenjan: {quota} ({item.get('category', 'Kamu')})",
        "card2": f"Öğrenim & Şart: {edu} | {kpss}",
        "card3": f"Son Başvuru: {deadline}",
        "voiceover": (
            f"Kamu adayları dikkat! {item.get('summary', title)} "
            f"Detaylar ve resmi başvuru bağlantısı için onlinepdr nokta com kamu atama sayfasını ziyaret edebilirsiniz."
        ),
        "fbVideoCaption": (
            f"🚨 ÖNEMLİ KAMU ALIMI (Önem: {score}/10) | {title}\n\n"
            f"👥 Kontenjan: {quota}\n"
            f"🎓 Öğrenim: {edu}\n"
            f"📋 KPSS: {kpss}\n"
            f"⏰ Son Başvuru: {deadline}\n\n"
            f"👉 Başvuru ekranı ve tüm detaylar:\nhttps://onlinepdr.com/kamu-atama/\n\n"
            f"#KamuAtama #İŞKUR #KamuPersoneliAlımı #KPSS #MemurAlımı"
        ),
    }


def select_video_targets(latest: Dict[str, Any]) -> List[Tuple[Dict[str, Any], Dict[str, Any]]]:
    items = list(latest.get("items") or [])
    items_by_order = {int(it.get("order") or idx + 1): it for idx, it in enumerate(items)}
    pkgs = list(latest.get("videoPackages") or [])

    selected: List[Tuple[Dict[str, Any], Dict[str, Any]]] = []
    used_orders = set()

    for pkg in pkgs:
        ord_num = int(pkg.get("itemOrder") or 0)
        it = items_by_order.get(ord_num)
        if it and int(it.get("importanceScore") or 0) >= MIN_VIDEO_IMPORTANCE:
            selected.append((it, pkg))
            used_orders.add(ord_num)
        if len(selected) >= MAX_VIDEOS_PER_DAY:
            return selected

    high_items = sorted(
        items,
        key=lambda x: (int(x.get("importanceScore") or 0), int(x.get("quotaCount") or 0)),
        reverse=True,
    )
    for it in high_items:
        if len(selected) >= MAX_VIDEOS_PER_DAY:
            break
        ord_num = int(it.get("order") or 0)
        if ord_num in used_orders:
            continue
        if int(it.get("importanceScore") or 0) >= MIN_VIDEO_IMPORTANCE:
            selected.append((it, build_default_pkg_from_item(it, len(selected) + 1)))
            used_orders.add(ord_num)

    return selected


def attach_video_url_to_feed(feed: Dict[str, Any], date_iso: str, item_order: int, rel_url: str) -> None:
    latest = feed.get("latest") or {}
    if latest.get("dateIso") == date_iso:
        for it in latest.get("items") or []:
            if int(it.get("order") or 0) == item_order:
                it["videoUrl"] = rel_url
    for ed in feed.get("archive") or []:
        if ed.get("dateIso") == date_iso:
            for it in ed.get("items") or []:
                if int(it.get("order") or 0) == item_order:
                    it["videoUrl"] = rel_url


def main() -> None:
    parser = argparse.ArgumentParser(description="Kamu Atama MP4 Video ve Facebook Otomasyonu")
    parser.add_argument("--force-video", action="store_true", help="Mevcut MP4 olsa bile yeniden üret")
    parser.add_argument("--skip-facebook", action="store_true", help="Sadece MP4 üret, Facebook paylaşımı yapma")
    args = parser.parse_args()

    if not DATA_JSON_PATH.exists():
        raise SystemExit(f"Veri dosyası bulunamadı: {DATA_JSON_PATH}")

    feed = json.loads(DATA_JSON_PATH.read_text(encoding="utf-8"))
    latest = feed.get("latest")
    if not latest or not latest.get("items"):
        print("İşlenecek kamu atama ilanı bulunamadı.")
        return

    date_iso = str(latest.get("dateIso") or dt.date.today().isoformat())
    date_label = str(latest.get("dateLabel") or date_iso)
    state = load_state()
    ffmpeg_bin = find_ffmpeg_binary()
    print(f"[Bilgi] Tarih: {date_iso} ({date_label}) | FFmpeg: {ffmpeg_bin}")

    prune_old_videos(feed)
    targets = select_video_targets(latest)
    print(f"[Bilgi] Önem puanı >= {MIN_VIDEO_IMPORTANCE} olan seçili video hedefi: {len(targets)} adet")

    rendered_entries: List[Tuple[str, Path, Dict[str, Any], Dict[str, Any]]] = []

    for idx, (item, pkg) in enumerate(targets, start=1):
        ord_num = int(item.get("order") or idx)
        vid_key = f"{date_iso}:order-{ord_num}"
        mp4_name = f"{date_iso}-ilan-{ord_num}.mp4"
        mp4_path = VIDEOS_DIR / mp4_name
        rel_url = f"kamu-atama/videos/{mp4_name}"

        if not mp4_path.exists() or args.force_video:
            print(f"[Video {idx}] Üretiliyor -> {mp4_name} ({item.get('title')})")
            with tempfile.TemporaryDirectory() as tmp:
                tmp_dir = Path(tmp)
                voice_mp3 = tmp_dir / "voiceover.mp3"
                voice_text = str(pkg.get("voiceover") or "").strip()
                if not voice_text:
                    voice_text = build_default_pkg_from_item(item, idx)["voiceover"]
                synthesize_voiceover(voice_text, voice_mp3)
                slides = render_four_slides(item, pkg, date_label, tmp_dir)
                compose_mp4_video(ffmpeg_bin, slides, voice_mp3, mp4_path)

            state.setdefault("renderedVideos", {})[vid_key] = {
                "file": rel_url,
                "renderedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
            }
            print(f"[Video {idx}] Tamamlandı -> {mp4_path} ({mp4_path.stat().st_size // 1024} KB)")
        else:
            print(f"[Video {idx}] Zaten mevcut -> {mp4_name}")

        attach_video_url_to_feed(feed, date_iso, ord_num, rel_url)
        rendered_entries.append((vid_key, mp4_path, item, pkg))

    # Facebook "Kamu Atama" Sayfası Paylaşımı
    fb_page_id = os.environ.get("FB_PAGE_ID", "").strip()
    fb_page_token = os.environ.get("FB_PAGE_ACCESS_TOKEN", "").strip()

    if args.skip_facebook:
        print("[Facebook] --skip-facebook bayrağı nedeniyle Facebook paylaşımı atlandı.")
    elif not fb_page_id or not fb_page_token:
        print(
            "[Facebook] FB_PAGE_ID veya FB_PAGE_ACCESS_TOKEN tanımlı değil; "
            "MP4 videolar üretildi ve siteye bağlandı, Facebook paylaşımı atlandı."
        )
    else:
        # 1) Önemli Alım Videolarını Yükle
        for vid_key, mp4_path, item, pkg in rendered_entries:
            if vid_key in state.get("fbPostedVideos", {}):
                print(f"[Facebook] Video zaten paylaşılmış, atlanıyor: {vid_key}")
                continue
            caption = str(pkg.get("fbVideoCaption") or "").strip()
            if not caption:
                caption = build_default_pkg_from_item(item, 1)["fbVideoCaption"]
            v_title = str(pkg.get("shortTitle") or item.get("title") or "Kamu Personel Alımı")
            print(f"[Facebook] Video yükleniyor: {v_title}")
            fb_vid_id = upload_video_to_facebook_page(fb_page_id, fb_page_token, mp4_path, v_title, caption)
            state.setdefault("fbPostedVideos", {})[vid_key] = {
                "fbVideoId": fb_vid_id,
                "postedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
            }
            print(f"[Facebook] Video yayınlandı! ID: {fb_vid_id}")

        # 2) Günlük Toplu Kamu Atama Haber Özetini Paylaş
        if date_iso not in state.get("fbPostedDailyDigest", {}):
            daily_msg = str(latest.get("facebookDailyPost") or "").strip()
            if daily_msg:
                print(f"[Facebook] Günlük Kamu Atama haber raporu paylaşılıyor ({date_iso})...")
                fb_post_id = post_daily_summary_to_facebook_page(fb_page_id, fb_page_token, daily_msg)
                state.setdefault("fbPostedDailyDigest", {})[date_iso] = {
                    "fbPostId": fb_post_id,
                    "postedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
                }
                print(f"[Facebook] Günlük haber raporu yayınlandı! ID: {fb_post_id}")
        else:
            print(f"[Facebook] {date_iso} günlük haber raporu zaten paylaşılmış.")

    # Güncellenmiş JSON ve durum defterini kaydet
    DATA_JSON_PATH.write_text(json.dumps(feed, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    save_state(state)
    print("[Tamamlandı] data/kamu-atama.json ve otomasyon durumu güncellendi.")


if __name__ == "__main__":
    main()
