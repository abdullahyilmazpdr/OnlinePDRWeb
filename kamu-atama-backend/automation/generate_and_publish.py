#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
OnlinePDR Kamu Atama & İŞKUR Otomatik 9:16 MP4 Video + 4:5 Kart Üretici
ve Eş Zamanlı Facebook ("Kamu Atama") + Instagram Paylaşıcı
=======================================================================
Aşamalar (--stage render | publish | all):
  1. render:
     - Önem puanı >= 7/10 olan alımlar için Edge-TTS Türkçe spiker sesli
       1080x1920 (9:16 Reels / Shorts) .mp4 videolar üretir.
     - Instagram akış gönderisi için günün en önemli 5 ilanını özetleyen
       1080x1350 (4:5 portre) .jpg infografik kart üretir.
     - data/kamu-atama.json içindeki videoUrl bağlantılarını günceller ve
       14 günden eski medya dosyalarını otomatik temizler.
  2. publish:
     - Facebook Graph API üzerinden MP4 videoları ve günlük haber özetini
       "Kamu Atama" Facebook sayfasında paylaşır.
     - Sayfaya bağlı Instagram Profesyonel Hesabını otomatik algılayarak
       (veya IG_USER_ID ile) aynı MP4 videoları Instagram Reels olarak,
       4:5 özet kartını ise Instagram Gönderisi olarak eş zamanlı paylaşır!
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
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import edge_tts
import requests
from PIL import Image, ImageDraw, ImageFont

REPO_ROOT = Path(__file__).resolve().parents[2]
DATA_JSON_PATH = REPO_ROOT / "data" / "kamu-atama.json"
STATE_JSON_PATH = REPO_ROOT / "data" / "kamu-atama-automation-state.json"
VIDEOS_DIR = REPO_ROOT / "kamu-atama" / "videos"

WIDTH = 1080
HEIGHT = 1920
IG_CARD_WIDTH = 1080
IG_CARD_HEIGHT = 1350

GITHUB_REPO_SLUG = os.environ.get("GITHUB_REPOSITORY", "abdullahyilmazpdr/OnlinePDRWeb")
DEFAULT_TTS_VOICE = os.environ.get("KAMU_TTS_VOICE", "tr-TR-AhmetNeural")
MIN_VIDEO_IMPORTANCE = int(os.environ.get("KAMU_MIN_VIDEO_IMPORTANCE", "7"))
MAX_VIDEOS_PER_DAY = int(os.environ.get("KAMU_MAX_VIDEOS_PER_DAY", "2"))
VIDEO_RETENTION_DAYS = int(os.environ.get("KAMU_VIDEO_RETENTION_DAYS", "14"))
FB_GRAPH_VERSION = "v21.0"


# ---------------------------------------------------------------------------
# FFmpeg & Türkçe Font Çözücü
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
# Görsel Çizim Yardımcıları (Pillow)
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
    category_label: str,
    accent_rgb: Tuple[int, int, int],
    step_idx: int,
    total_steps: int = 4,
) -> ImageDraw.ImageDraw:
    draw = ImageDraw.Draw(img)
    f_brand = load_font(33, bold=True)
    f_sub = load_font(24, bold=False)
    f_badge = load_font(29, bold=True)

    bar_gap = 14
    bar_w = (WIDTH - 120 - bar_gap * (total_steps - 1)) // total_steps
    for i in range(total_steps):
        x0 = 60 + i * (bar_w + bar_gap)
        fill = (249, 115, 22) if i <= step_idx else (65, 85, 110)
        draw.rounded_rectangle([x0, 56, x0 + bar_w, 68], radius=6, fill=fill)

    draw.rounded_rectangle([60, 96, WIDTH - 60, 194], radius=24, fill=(15, 27, 45))
    draw.text((92, 112), f"ONLINEPDR • KAMU ATAMA  |  {date_label}", font=f_brand, fill=(255, 255, 255))
    draw.text((92, 152), "Bütün Kamu Personel Atamalarını Takip Edebilirsiniz", font=f_sub, fill=(253, 224, 71))

    cat_upper = (category_label or "KAMU PERSONEL ALIMI").upper()[:36]
    bb = draw.textbbox((0, 0), cat_upper, font=f_badge)
    pill_w = (bb[2] - bb[0]) + 60
    draw.rounded_rectangle([60, 224, 60 + pill_w, 292], radius=34, fill=accent_rgb)
    draw.text((90, 240), cat_upper, font=f_badge, fill=(255, 255, 255))

    draw.rounded_rectangle([60, HEIGHT - 180, WIDTH - 60, HEIGHT - 76], radius=26, fill=(15, 27, 45))
    draw.text(
        (96, HEIGHT - 156),
        "Başvuru & Detaylar: onlinepdr.com/kamu-atama",
        font=load_font(31, bold=True),
        fill=(56, 189, 248),
    )
    draw.text(
        (96, HEIGHT - 114),
        "Facebook & Instagram: Kamu Atama (@kamu_atama)",
        font=load_font(25, bold=False),
        fill=(226, 232, 240),
    )
    return draw


def render_four_slides(
    item: Dict[str, Any], pkg: Dict[str, Any], date_label: str, out_dir: Path
) -> List[Path]:
    score = max(1, min(10, int(item.get("importanceScore") or 8)))
    category_label = str(item.get("category") or "KAMU PERSONEL ALIMI")
    accent_rgb = (2, 132, 199) if score < 9 else (234, 88, 12)
    top_color = (22, 42, 74)
    bot_color = (12, 21, 38)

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

    # SAHNE 1
    im1 = Image.new("RGB", (WIDTH, HEIGHT), bot_color)
    draw_vertical_gradient(im1, top_color, bot_color)
    d1 = draw_header_and_footer(im1, date_label, category_label, accent_rgb, step_idx=0)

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

    # SAHNE 2
    im2 = Image.new("RGB", (WIDTH, HEIGHT), bot_color)
    draw_vertical_gradient(im2, (20, 38, 68), bot_color)
    d2 = draw_header_and_footer(im2, date_label, category_label, accent_rgb, step_idx=1)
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

    # SAHNE 3
    im3 = Image.new("RGB", (WIDTH, HEIGHT), bot_color)
    draw_vertical_gradient(im3, top_color, bot_color)
    d3 = draw_header_and_footer(im3, date_label, category_label, accent_rgb, step_idx=2)
    d3.text((70, 340), "İLAN DETAYLARI", font=load_font(48, bold=True), fill=(253, 224, 71))
    d3.rounded_rectangle([60, 430, WIDTH - 60, 1210], radius=32, fill=(22, 37, 60))

    f_sum = load_font(38, bold=False)
    sy = 485
    for ln in wrap_lines(d3, str(item.get("summary") or ""), f_sum, WIDTH - 200)[:12]:
        d3.text((100, sy), ln, font=f_sum, fill=(241, 245, 249))
        sy += 56

    d3.rounded_rectangle([60, 1260, WIDTH - 60, 1520], radius=30, fill=(153, 27, 27))
    d3.text((100, 1300), "SON BAŞVURU TARİHİ / KAYNAK", font=load_font(30, bold=True), fill=(254, 202, 202))
    d3.text((100, 1355), str(deadline), font=load_font(54, bold=True), fill=(255, 255, 255))
    d3.text((100, 1435), f"Resmî Başvuru Kanalı: {source_name}", font=load_font(32, bold=False), fill=(254, 240, 138))

    p3 = out_dir / "slide_3.png"
    im3.save(p3)
    slides.append(p3)

    # SAHNE 4
    im4 = Image.new("RGB", (WIDTH, HEIGHT), bot_color)
    draw_vertical_gradient(im4, (15, 42, 74), (9, 16, 30))
    d4 = draw_header_and_footer(im4, date_label, category_label, accent_rgb, step_idx=3)

    d4.rounded_rectangle([60, 420, WIDTH - 60, 1500], radius=38, fill=(22, 40, 68), outline=(56, 189, 248), width=4)
    d4.text((110, 500), "RESMİ BAŞVURU EKRANI", font=load_font(46, bold=True), fill=(255, 255, 255))
    d4.text((110, 565), "VE TÜM GÜNCEL İLANLAR İÇİN:", font=load_font(40, bold=True), fill=(148, 163, 184))

    d4.rounded_rectangle([100, 680, WIDTH - 100, 835], radius=28, fill=(249, 115, 22))
    d4.text((135, 730), "onlinepdr.com/kamu-atama", font=load_font(50, bold=True), fill=(255, 255, 255))

    d4.rounded_rectangle([100, 900, WIDTH - 100, 1055], radius=28, fill=(24, 119, 242))
    d4.text((135, 932), "Facebook & Instagram:", font=load_font(30, bold=False), fill=(219, 234, 254))
    d4.text((135, 976), "Kamu Atama (@kamu_atama)", font=load_font(44, bold=True), fill=(255, 255, 255))

    f_note = load_font(33, bold=False)
    ny = 1140
    cta_note = "Bütün kamu personel atamalarını takip edebilirsiniz: İŞKUR, ÖSYM, Kariyer Kapısı ve bakanlık ilanları her sabah güncellenir."
    for ln in wrap_lines(d4, cta_note, f_note, WIDTH - 220):
        d4.text((110, ny), ln, font=f_note, fill=(226, 232, 240))
        ny += 48

    p4 = out_dir / "slide_4.png"
    im4.save(p4)
    slides.append(p4)

    return slides


def render_daily_instagram_summary_jpg(latest: Dict[str, Any], out_jpg: Path) -> None:
    """Instagram akış gönderisi için 1080x1350 (4:5) JPEG özet infografik kartı üretir."""
    im = Image.new("RGB", (IG_CARD_WIDTH, IG_CARD_HEIGHT), (13, 23, 42))
    draw_vertical_gradient(im, (24, 42, 74), (11, 19, 35))
    draw = ImageDraw.Draw(im)

    date_label = str(latest.get("dateLabel") or latest.get("dateIso") or "")
    draw.rounded_rectangle([48, 42, IG_CARD_WIDTH - 48, 180], radius=26, fill=(15, 27, 45), outline=(249, 115, 22), width=3)
    draw.text((80, 62), "GÜNÜN KAMU ATAMA & İŞKUR RAPORU", font=load_font(36, bold=True), fill=(255, 255, 255))
    draw.text((80, 116), f"{date_label}  •  Bütün Kamu Personel Atamalarını Takip Edin", font=load_font(25, bold=False), fill=(253, 224, 71))

    items = sorted(
        list(latest.get("items") or []),
        key=lambda x: (int(x.get("importanceScore") or 0), int(x.get("quotaCount") or 0)),
        reverse=True,
    )[:5]

    y = 206
    card_h = 188
    f_badge = load_font(22, bold=True)
    f_title = load_font(27, bold=True)
    f_meta = load_font(22, bold=False)

    palette = [(234, 88, 12), (37, 99, 235), (16, 185, 129), (14, 165, 233), (139, 92, 246)]

    for idx_card, it in enumerate(items):
        accent = palette[idx_card % len(palette)]

        draw.rounded_rectangle([48, y, IG_CARD_WIDTH - 48, y + card_h], radius=22, fill=(22, 38, 63))
        draw.rounded_rectangle([48, y, 64, y + card_h], radius=8, fill=accent)

        badge_text = str(it.get("category") or "KAMU İLANI").upper()[:30]
        bb = draw.textbbox((0, 0), badge_text, font=f_badge)
        pill_right = 84 + (bb[2] - bb[0]) + 34
        draw.rounded_rectangle([84, y + 16, pill_right, y + 52], radius=18, fill=accent)
        draw.text((101, y + 22), badge_text, font=f_badge, fill=(255, 255, 255))

        src_txt = str(it.get("sourceName") or "Resmî Duyuru")
        draw.text((pill_right + 18, y + 22), src_txt[:40], font=f_meta, fill=(148, 163, 184))

        t_lines = wrap_lines(draw, str(it.get("title") or ""), f_title, IG_CARD_WIDTH - 170)[:2]
        ty = y + 64
        for tl in t_lines:
            draw.text((84, ty), tl, font=f_title, fill=(248, 250, 252))
            ty += 34

        quota = it.get("quota") or "Çoklu Kadro"
        kpss = it.get("kpss") or "Kurum Şartları"
        deadline = it.get("deadline") or "Güncel"
        meta_line = f"Kontenjan: {quota}   |   {kpss}   |   Son: {deadline}"
        while len(meta_line) > 30 and (draw.textbbox((0, 0), meta_line, font=f_meta)[2] > IG_CARD_WIDTH - 140):
            meta_line = meta_line[:-2].rstrip() + "…"
        draw.text((84, y + 144), meta_line, font=f_meta, fill=(74, 222, 128))
        y += card_h + 16

    draw.rounded_rectangle([48, IG_CARD_HEIGHT - 118, IG_CARD_WIDTH - 48, IG_CARD_HEIGHT - 36], radius=22, fill=(249, 115, 22))
    draw.text(
        (82, IG_CARD_HEIGHT - 96),
        "Başvuru Linkleri: onlinepdr.com/kamu-atama",
        font=load_font(33, bold=True),
        fill=(255, 255, 255),
    )

    out_jpg.parent.mkdir(parents=True, exist_ok=True)
    im.save(out_jpg, format="JPEG", quality=93, optimize=True)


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
# Facebook Graph API ("Kamu Atama" Sayfası)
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
# Instagram Graph API (Eş Zamanlı Reels + 4:5 Özet Gönderisi)
# ---------------------------------------------------------------------------

def discover_instagram_account(page_id: str, token: str) -> Tuple[str, str]:
    """Facebook sayfasına bağlı Instagram Profesyonel Hesap ID'sini otomatik bulur."""
    explicit_ig = os.environ.get("IG_USER_ID", "").strip()
    if explicit_ig:
        return explicit_ig, "env:IG_USER_ID"
    if not page_id or not token:
        return "", ""
    url = f"https://graph.facebook.com/{FB_GRAPH_VERSION}/{page_id}"
    resp = requests.get(
        url,
        params={
            "fields": "instagram_business_account{id,username},connected_instagram_account{id,username}",
            "access_token": token,
        },
        timeout=30,
    )
    data = resp.json() if resp.content else {}
    ig_obj = data.get("instagram_business_account") or data.get("connected_instagram_account") or {}
    return str(ig_obj.get("id") or ""), str(ig_obj.get("username") or "")


def build_public_raw_url(rel_repo_path: str, commit_sha: str) -> str:
    ref = commit_sha.strip() if commit_sha and commit_sha.strip() else "main"
    clean_rel = rel_repo_path.lstrip("/")
    return f"https://raw.githubusercontent.com/{GITHUB_REPO_SLUG}/{ref}/{clean_rel}"


def wait_for_public_url(url: str, max_attempts: int = 8) -> bool:
    for attempt in range(1, max_attempts + 1):
        try:
            r = requests.head(url, allow_redirects=True, timeout=15)
            if r.status_code == 200:
                return True
        except Exception:
            pass
        time.sleep(3 * attempt)
    return False


def wait_and_publish_ig_container(ig_user_id: str, token: str, creation_id: str) -> str:
    status_url = f"https://graph.facebook.com/{FB_GRAPH_VERSION}/{creation_id}"
    for _ in range(36):
        r = requests.get(
            status_url,
            params={"fields": "status_code,status", "access_token": token},
            timeout=30,
        )
        sdata = r.json() if r.content else {}
        code = str(sdata.get("status_code") or "").upper()
        if code == "FINISHED":
            break
        if code in ("ERROR", "EXPIRED"):
            raise RuntimeError(f"Instagram medya işleme hatası: {sdata}")
        time.sleep(5)
    else:
        raise RuntimeError(f"Instagram medya işleme zaman aşımı (container={creation_id})")

    pub_url = f"https://graph.facebook.com/{FB_GRAPH_VERSION}/{ig_user_id}/media_publish"
    pr = requests.post(
        pub_url,
        data={"creation_id": creation_id, "access_token": token},
        timeout=60,
    )
    pdata = pr.json() if pr.content else {}
    if pr.status_code >= 300 or "error" in pdata:
        raise RuntimeError(f"Instagram media_publish hatası (HTTP {pr.status_code}): {pdata}")
    return str(pdata.get("id") or "ok")


def publish_reel_to_instagram(
    ig_user_id: str, token: str, public_mp4_url: str, caption: str
) -> str:
    if not wait_for_public_url(public_mp4_url):
        raise RuntimeError(f"Instagram için genel MP4 URL erişilebilir değil: {public_mp4_url}")

    ig_caption = adapt_caption_for_instagram(caption)
    create_url = f"https://graph.facebook.com/{FB_GRAPH_VERSION}/{ig_user_id}/media"
    r = requests.post(
        create_url,
        data={
            "media_type": "REELS",
            "video_url": public_mp4_url,
            "caption": ig_caption[:2150],
            "share_to_feed": "true",
            "access_token": token,
        },
        timeout=60,
    )
    cdata = r.json() if r.content else {}
    if r.status_code >= 300 or "error" in cdata or not cdata.get("id"):
        raise RuntimeError(f"Instagram Reels container hatası (HTTP {r.status_code}): {cdata}")
    return wait_and_publish_ig_container(ig_user_id, token, str(cdata["id"]))


def publish_photo_to_instagram(
    ig_user_id: str, token: str, public_jpg_url: str, caption: str
) -> str:
    if not wait_for_public_url(public_jpg_url):
        raise RuntimeError(f"Instagram için genel JPG URL erişilebilir değil: {public_jpg_url}")

    ig_caption = adapt_caption_for_instagram(caption)
    create_url = f"https://graph.facebook.com/{FB_GRAPH_VERSION}/{ig_user_id}/media"
    r = requests.post(
        create_url,
        data={
            "image_url": public_jpg_url,
            "caption": ig_caption[:2150],
            "access_token": token,
        },
        timeout=60,
    )
    cdata = r.json() if r.content else {}
    if r.status_code >= 300 or "error" in cdata or not cdata.get("id"):
        raise RuntimeError(f"Instagram Fotoğraf container hatası (HTTP {r.status_code}): {cdata}")
    return wait_and_publish_ig_container(ig_user_id, token, str(cdata["id"]))


def sanitize_social_caption(raw_text: str) -> str:
    txt = str(raw_text or "").strip()
    txt = re.sub(r"\s*<https?://(?:www\.)?google\.com/url\?[^>]+>", "", txt)
    txt = re.sub(r"^\s*[🔴🟠🟡⚪]\s*(?:Kritik|Yüksek|Orta|Yerel)\s*\|\s*", "📌 ", txt, flags=re.MULTILINE | re.IGNORECASE)
    return txt.strip()


def adapt_caption_for_instagram(fb_text: str) -> str:
    txt = sanitize_social_caption(fb_text)
    if "profildeki" not in txt.lower():
        txt += "\n\n🔗 Doğrudan başvuru ekranları profildeki bağlantıda: onlinepdr.com/kamu-atama"
    return txt


# ---------------------------------------------------------------------------
# Depo Temizliği & Yardımcılar
# ---------------------------------------------------------------------------

def prune_old_videos(feed: Dict[str, Any], retention_days: int = VIDEO_RETENTION_DAYS) -> None:
    if not VIDEOS_DIR.exists():
        return
    cutoff = dt.date.today() - dt.timedelta(days=retention_days)
    removed_names = set()

    for media_file in list(VIDEOS_DIR.glob("*.mp4")) + list(VIDEOS_DIR.glob("*.jpg")):
        m = re.match(r"^(\d{4}-\d{2}-\d{2})-", media_file.name)
        if not m:
            continue
        try:
            file_date = dt.date.fromisoformat(m.group(1))
        except ValueError:
            continue
        if file_date < cutoff:
            media_file.unlink(missing_ok=True)
            removed_names.add(f"kamu-atama/videos/{media_file.name}")

    if removed_names:
        for ed in feed.get("archive") or []:
            for it in ed.get("items") or []:
                if it.get("videoUrl") in removed_names:
                    it["videoUrl"] = ""


def load_state() -> Dict[str, Any]:
    if STATE_JSON_PATH.exists():
        try:
            st = json.loads(STATE_JSON_PATH.read_text(encoding="utf-8"))
            st.setdefault("renderedVideos", {})
            st.setdefault("fbPostedVideos", {})
            st.setdefault("fbPostedDailyDigest", {})
            st.setdefault("igPostedReels", {})
            st.setdefault("igPostedDailyDigest", {})
            return st
        except Exception:
            pass
    return {
        "renderedVideos": {},
        "fbPostedVideos": {},
        "fbPostedDailyDigest": {},
        "igPostedReels": {},
        "igPostedDailyDigest": {},
    }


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
            f"Detaylar ve resmi başvuru bağlantısı için Online P D R nokta com kamu atama sayfasını ziyaret edebilirsiniz."
        ),
        "fbVideoCaption": (
            f"📢 KAMU PERSONEL ALIMI | {title}\n\n"
            f"👥 Kontenjan: {quota}\n"
            f"🎓 Öğrenim: {edu}\n"
            f"📋 KPSS: {kpss}\n"
            f"⏰ Son Başvuru: {deadline}\n\n"
            f"👉 Bütün kamu personel atamalarını takip etmek ve başvurmak için:\nhttps://onlinepdr.com/kamu-atama/\n\n"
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


PROMO_REEL_REL_PATH = "kamu-atama/videos/kamu-atama-tanitim-reels.mp4"
PROMO_REEL_TITLE = "OnlinePDR Kamu Atama & İŞKUR Günlük Takip Merkezi Yayında!"
PROMO_REEL_CAPTION = (
    "🚀 BÜTÜN KAMU PERSONEL ATAMALARINI TEK YERDEN TAKİP EDEBİLİRSİNİZ!\n\n"
    "Yeni yayına giren OnlinePDR Kamu Atama & İŞKUR Günlük Alım Merkezi ile her sabah:\n"
    "🏛️ İŞKUR, ÖSYM, Kariyer Kapısı, SBB Kamu İlan, Resmî Gazete, bakanlık, belediye ve üniversite alımları tek ekranda\n"
    "🔓 KPSS Şartsız İŞKUR işçi ve kura ilanlarını tek tıkla filtreleme\n"
    "🎓 Lise, Önlisans ve Lisans mezuniyetine göre anında süzme\n"
    "🎬 Öne çıkan alımlar için 30 saniyelik Türkçe sesli özet videolar\n"
    "🔗 Doğrudan resmî başvuru ekranı bağlantıları!\n\n"
    "👉 Hemen incelemek için:\n"
    "https://onlinepdr.com/kamu-atama/\n\n"
    "📌 Tek bir alımı bile kaçırmamak için sayfamızı takip etmeyi, gönderiyi kaydetmeyi ve iş arayan arkadaşlarınızla paylaşmayı unutmayın!\n\n"
    "#KamuAtama #İŞKUR #KamuPersoneliAlımı #KPSS #MemurAlımı #İşçiAlımı #KPSSŞartsız #KariyerKapısı #İşİlanları"
)


def main() -> None:
    parser = argparse.ArgumentParser(description="Kamu Atama MP4 Video + Facebook & Instagram Otomasyonu")
    parser.add_argument("--stage", choices=["render", "publish", "all"], default="all")
    parser.add_argument("--commit-sha", default="", help="Instagram raw GitHub URL için commit SHA")
    parser.add_argument("--force-video", action="store_true", help="Mevcut MP4/JPG olsa bile yeniden üret")
    parser.add_argument("--skip-facebook", action="store_true", help="Sosyal medya paylaşımını atla")
    parser.add_argument("--publish-promo", action="store_true", help="Tanıtım Reels videosunu FB ve IG'de paylaş")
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
    targets = select_video_targets(latest)
    ig_card_name = f"{date_iso}-gunluk-ozet.jpg"
    ig_card_path = VIDEOS_DIR / ig_card_name
    ig_card_rel = f"kamu-atama/videos/{ig_card_name}"

    rendered_entries: List[Tuple[str, Path, str, Dict[str, Any], Dict[str, Any]]] = []

    # -----------------------------------------------------------------------
    # AŞAMA 1: RENDER (9:16 MP4 Videolar + 4:5 Instagram Özet Kartı)
    # -----------------------------------------------------------------------
    if args.stage in ("render", "all"):
        ffmpeg_bin = find_ffmpeg_binary()
        print(f"[Render] Tarih: {date_iso} ({date_label}) | Hedef video: {len(targets)} adet")
        prune_old_videos(feed)

        for idx, (item, pkg) in enumerate(targets, start=1):
            ord_num = int(item.get("order") or idx)
            vid_key = f"{date_iso}:order-{ord_num}"
            mp4_name = f"{date_iso}-ilan-{ord_num}.mp4"
            mp4_path = VIDEOS_DIR / mp4_name
            rel_url = f"kamu-atama/videos/{mp4_name}"

            if not mp4_path.exists() or args.force_video:
                print(f"[Video {idx}] Üretiliyor -> {mp4_name}")
                with tempfile.TemporaryDirectory() as tmp:
                    tmp_dir = Path(tmp)
                    voice_mp3 = tmp_dir / "voiceover.mp3"
                    voice_text = str(pkg.get("voiceover") or "").strip()
                    if not voice_text:
                        voice_text = build_default_pkg_from_item(item, idx)["voiceover"]
                    synthesize_voiceover(voice_text, voice_mp3)
                    slides = render_four_slides(item, pkg, date_label, tmp_dir)
                    compose_mp4_video(ffmpeg_bin, slides, voice_mp3, mp4_path)

                state["renderedVideos"][vid_key] = {
                    "file": rel_url,
                    "renderedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
                }
                print(f"[Video {idx}] Tamamlandı -> {mp4_name} ({mp4_path.stat().st_size // 1024} KB)")
            else:
                print(f"[Video {idx}] Zaten mevcut -> {mp4_name}")

            attach_video_url_to_feed(feed, date_iso, ord_num, rel_url)
            rendered_entries.append((vid_key, mp4_path, rel_url, item, pkg))

        if not ig_card_path.exists() or args.force_video:
            render_daily_instagram_summary_jpg(latest, ig_card_path)
            print(f"[IG Kart] Günlük 4:5 özet kartı üretildi -> {ig_card_name}")

        DATA_JSON_PATH.write_text(json.dumps(feed, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        save_state(state)
    else:
        for idx, (item, pkg) in enumerate(targets, start=1):
            ord_num = int(item.get("order") or idx)
            vid_key = f"{date_iso}:order-{ord_num}"
            mp4_name = f"{date_iso}-ilan-{ord_num}.mp4"
            mp4_path = VIDEOS_DIR / mp4_name
            rel_url = f"kamu-atama/videos/{mp4_name}"
            if mp4_path.exists():
                rendered_entries.append((vid_key, mp4_path, rel_url, item, pkg))

    if args.stage == "render":
        print("[Render Tamamlandı]")
        return

    # -----------------------------------------------------------------------
    # AŞAMA 2: PUBLISH (Facebook "Kamu Atama" + Eş Zamanlı Instagram)
    # -----------------------------------------------------------------------
    if args.skip_facebook:
        print("[Paylaşım] --skip-facebook nedeniyle sosyal medya paylaşımı atlandı.")
        return

    fb_page_id = os.environ.get("FB_PAGE_ID", "").strip()
    fb_page_token = os.environ.get("FB_PAGE_ACCESS_TOKEN", "").strip()
    ig_token = os.environ.get("IG_ACCESS_TOKEN", "").strip() or fb_page_token

    if not fb_page_id or not fb_page_token:
        print("[Paylaşım] FB_PAGE_ID veya FB_PAGE_ACCESS_TOKEN tanımlı değil; paylaşım atlandı.")
        return

    daily_msg = sanitize_social_caption(str(latest.get("facebookDailyPost") or ""))

    # --- A) FACEBOOK "KAMU ATAMA" SAYFASI ---
    try:
        for vid_key, mp4_path, _rel_url, item, pkg in rendered_entries:
            if vid_key in state["fbPostedVideos"]:
                print(f"[Facebook] Video zaten paylaşılmış: {vid_key}")
                continue
            caption = sanitize_social_caption(str(pkg.get("fbVideoCaption") or "") or build_default_pkg_from_item(item, 1)["fbVideoCaption"])
            v_title = str(pkg.get("shortTitle") or item.get("title") or "Kamu Personel Alımı")
            print(f"[Facebook] Video yükleniyor: {v_title}")
            fb_vid_id = upload_video_to_facebook_page(fb_page_id, fb_page_token, mp4_path, v_title, caption)
            state["fbPostedVideos"][vid_key] = {
                "fbVideoId": fb_vid_id,
                "postedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
            }
            save_state(state)
            print(f"[Facebook] Video yayınlandı! ID: {fb_vid_id}")

        if date_iso not in state["fbPostedDailyDigest"] and daily_msg:
            print(f"[Facebook] Günlük Kamu Atama haber raporu paylaşılıyor ({date_iso})...")
            fresh_link = f"https://onlinepdr.com/kamu-atama/?r={date_iso}"
            fb_post_id = post_daily_summary_to_facebook_page(fb_page_id, fb_page_token, daily_msg, link=fresh_link)
            state["fbPostedDailyDigest"][date_iso] = {
                "fbPostId": fb_post_id,
                "postedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
            }
            save_state(state)
            print(f"[Facebook] Günlük haber raporu yayınlandı! ID: {fb_post_id}")
        else:
            print(f"[Facebook] {date_iso} günlük haber raporu zaten paylaşılmış.")
    except Exception as fb_err:
        print(f"[Facebook Uyarı] {fb_err}")

    # --- B) INSTAGRAM EŞ ZAMANLI PAYLAŞIM (Reels + 4:5 Günlük Özet Kartı) ---
    try:
        ig_user_id, ig_username = discover_instagram_account(fb_page_id, ig_token)
        if not ig_user_id:
            print(
                "[Instagram] Facebook sayfasına bağlı bir Instagram Profesyonel Hesabı henüz algılanmadı "
                "(veya token'da instagram_basic / instagram_content_publish izni yok). "
                "Hesabı bağladığınızda otomatik eş zamanlı paylaşım başlayacaktır."
            )
        else:
            print(f"[Instagram] Bağlı hesap algılandı: @{ig_username or ig_user_id}")

            for vid_key, _mp4_path, rel_url, item, pkg in rendered_entries:
                if vid_key in state["igPostedReels"]:
                    print(f"[Instagram] Reels zaten paylaşılmış: {vid_key}")
                    continue
                caption = str(pkg.get("fbVideoCaption") or "").strip() or build_default_pkg_from_item(item, 1)["fbVideoCaption"]
                public_mp4 = build_public_raw_url(rel_url, args.commit_sha)
                print(f"[Instagram] Reels yayınlanıyor -> {public_mp4}")
                ig_media_id = publish_reel_to_instagram(ig_user_id, ig_token, public_mp4, caption)
                state["igPostedReels"][vid_key] = {
                    "igMediaId": ig_media_id,
                    "postedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
                }
                save_state(state)
                print(f"[Instagram] Reels yayınlandı! ID: {ig_media_id}")

            if date_iso not in state["igPostedDailyDigest"] and ig_card_path.exists() and daily_msg:
                public_jpg = build_public_raw_url(ig_card_rel, args.commit_sha)
                print(f"[Instagram] Günlük 4:5 özet gönderisi yayınlanıyor -> {public_jpg}")
                ig_post_id = publish_photo_to_instagram(ig_user_id, ig_token, public_jpg, daily_msg)
                state["igPostedDailyDigest"][date_iso] = {
                    "igMediaId": ig_post_id,
                    "postedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
                }
                save_state(state)
                print(f"[Instagram] Günlük özet gönderisi yayınlandı! ID: {ig_post_id}")
            else:
                print(f"[Instagram] {date_iso} günlük özet gönderisi zaten paylaşılmış.")
    except Exception as ig_err:
        print(f"[Instagram Uyarı] {ig_err}")

    # --- C) İSTEĞE BAĞLI: TANITIM REELS VİDEOSUNU FB + IG'DE PAYLAŞ ---
    if args.publish_promo:
        promo_mp4_path = REPO_ROOT / PROMO_REEL_REL_PATH
        if promo_mp4_path.exists():
            try:
                if "promo_v1" not in state.setdefault("fbPostedVideos", {}):
                    print("[Tanıtım Reels] Facebook Kamu Atama sayfasına yükleniyor...")
                    fb_pid = upload_video_to_facebook_page(
                        fb_page_id, fb_page_token, promo_mp4_path, PROMO_REEL_TITLE, PROMO_REEL_CAPTION
                    )
                    state["fbPostedVideos"]["promo_v1"] = {
                        "fbVideoId": fb_pid,
                        "postedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
                    }
                    save_state(state)
                    print(f"[Tanıtım Reels] Facebook'ta yayınlandı! ID: {fb_pid}")
            except Exception as p_fb_err:
                print(f"[Tanıtım Reels FB Uyarı] {p_fb_err}")

            try:
                ig_uid, ig_uname = discover_instagram_account(fb_page_id, ig_token)
                if ig_uid and "promo_v1" not in state.setdefault("igPostedReels", {}):
                    promo_pub_url = build_public_raw_url(PROMO_REEL_REL_PATH, args.commit_sha)
                    print(f"[Tanıtım Reels] Instagram @{ig_uname or ig_uid} hesabına yükleniyor...")
                    ig_pid = publish_reel_to_instagram(ig_uid, ig_token, promo_pub_url, PROMO_REEL_CAPTION)
                    state["igPostedReels"]["promo_v1"] = {
                        "igMediaId": ig_pid,
                        "postedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
                    }
                    save_state(state)
                    print(f"[Tanıtım Reels] Instagram'da yayınlandı! ID: {ig_pid}")
            except Exception as p_ig_err:
                print(f"[Tanıtım Reels IG Uyarı] {p_ig_err}")

    save_state(state)
    print("[Tamamlandı] Eş zamanlı sosyal medya paylaşım adımı tamamlandı.")


if __name__ == "__main__":
    main()
