#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
1) OnlinePDR Kamu Atama 1200x630 Yüksek Dikkat Çekici OG Bağlantı Görseli (kamu-atama-og.jpg)
2) OnlinePDR Kamu Atama 1080x1920 (9:16) Sesli Tanıtım Reels Videosu (kamu-atama-tanitim-reels.mp4)
"""

from __future__ import annotations

import asyncio
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import Any, List, Optional, Tuple

import edge_tts
from PIL import Image, ImageDraw, ImageFilter, ImageFont

REPO_ROOT = Path(__file__).resolve().parents[2]
WORKSPACE_ROOT = REPO_ROOT.parent
OG_OUT_PATH = REPO_ROOT / "assets" / "img" / "kamu-atama-og.jpg"
PROMO_MP4_REPO_PATH = REPO_ROOT / "kamu-atama" / "videos" / "kamu-atama-tanitim-reels.mp4"
SOSYAL_MEDYA_DIR = WORKSPACE_ROOT / "sosyal-medya"


def find_ffmpeg_binary() -> str:
    sys_ffmpeg = shutil.which("ffmpeg")
    if sys_ffmpeg:
        return sys_ffmpeg
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def load_font(size: int, bold: bool = False) -> Any:
    bold_candidates = [
        "C:/Windows/Fonts/segoeuib.ttf",
        "C:/Windows/Fonts/arialbd.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ]
    reg_candidates = [
        "C:/Windows/Fonts/segoeui.ttf",
        "C:/Windows/Fonts/arial.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ]
    cands = bold_candidates if bold else reg_candidates
    for p in cands:
        if os.path.exists(p):
            return ImageFont.truetype(p, size=size)
    return ImageFont.load_default()


def wrap_lines(draw: ImageDraw.ImageDraw, text: str, font: Any, max_width: int) -> List[str]:
    words = str(text or "").split()
    if not words:
        return []
    lines: List[str] = []
    cur = words[0]
    for w in words[1:]:
        trial = f"{cur} {w}"
        bb = draw.textbbox((0, 0), trial, font=font)
        if (bb[2] - bb[0]) <= max_width:
            cur = trial
        else:
            lines.append(cur)
            cur = w
    lines.append(cur)
    return lines


def draw_diagonal_bg(
    w: int, h: int, c1: Tuple[int, int, int], c2: Tuple[int, int, int], glow_rgb: Tuple[int, int, int]
) -> Image.Image:
    base = Image.new("RGB", (w, h), c2)
    draw = ImageDraw.Draw(base)
    for y in range(h):
        t = y / max(1, h - 1)
        r = int(c1[0] * (1 - t) + c2[0] * t)
        g = int(c1[1] * (1 - t) + c2[1] * t)
        b = int(c1[2] * (1 - t) + c2[2] * t)
        draw.line([(0, y), (w, y)], fill=(r, g, b))

    # Yumuşak ışık vurgu katmanı
    glow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    gdraw = ImageDraw.Draw(glow)
    gdraw.ellipse([-int(w * 0.15), -int(h * 0.2), int(w * 0.55), int(h * 0.55)], fill=(*glow_rgb, 88))
    gdraw.ellipse([int(w * 0.55), int(h * 0.45), int(w * 1.2), int(h * 1.15)], fill=(249, 115, 22, 72))
    glow = glow.filter(ImageFilter.GaussianBlur(radius=90))

    combined = Image.alpha_composite(base.convert("RGBA"), glow)
    return combined.convert("RGB")


# ---------------------------------------------------------------------------
# 1. YÜKSEK TIKLANMA ORANLI (CTR) 1200x630 OG BAĞLANTI GÖRSELİ (2x Supersampled)
# ---------------------------------------------------------------------------

def render_og_banner() -> None:
    S = 2  # 2400x1260 çizip LANCZOS ile 1200x630 küçültme -> jilet keskinliğinde tipografi
    W, H = 1200 * S, 630 * S
    img = draw_diagonal_bg(W, H, (14, 25, 47), (9, 15, 30), (220, 38, 38))
    d = ImageDraw.Draw(img)

    # Üst sol canlı rozet
    f_pill = load_font(22 * S, bold=True)
    pill_txt = "CANLI TAKİP  •  GÜNLÜK İŞKUR & KAMU İLANLARI"
    pbb = d.textbbox((0, 0), pill_txt, font=f_pill)
    pw = (pbb[2] - pbb[0]) + 78 * S
    d.rounded_rectangle([58 * S, 46 * S, 58 * S + pw, 96 * S], radius=25 * S, fill=(220, 38, 38))
    d.ellipse([78 * S, 63 * S, 94 * S, 79 * S], fill=(255, 255, 255))
    d.text((106 * S, 56 * S), pill_txt, font=f_pill, fill=(255, 255, 255))

    # Sol Ana Başlık
    f_h1 = load_font(62 * S, bold=True)
    f_h2 = load_font(46 * S, bold=True)
    d.text((58 * S, 122 * S), "KAMU ATAMA", font=f_h1, fill=(255, 255, 255))
    d.text((58 * S, 196 * S), "& İŞKUR ALIM RAPORU", font=f_h2, fill=(253, 224, 71))

    # Sol Alt Açıklama
    f_desc = load_font(24 * S, bold=False)
    desc_lines = [
        "En çok kişiyi ilgilendiren memur, sözleşmeli",
        "personel ve KPSS şartsız işçi alımları her sabah",
        "10 üzerinden önem sırasıyla tek ekranda!",
    ]
    dy = 268 * S
    for ln in desc_lines:
        d.text((58 * S, dy), ln, font=f_desc, fill=(203, 213, 225))
        dy += 34 * S

    # Sol Özellik Etiketleri (2x2)
    chips = [
        ("KPSS Şartsız İlanlar", (16, 185, 129)),
        ("Lise • Önlisans • Lisans", (56, 189, 248)),
        ("Sesli Özet Videolar", (249, 115, 22)),
        ("Resmî Başvuru Ekranı", (168, 85, 247)),
    ]
    f_chip = load_font(20 * S, bold=True)
    positions = [(58 * S, 392 * S), (336 * S, 392 * S), (58 * S, 448 * S), (336 * S, 448 * S)]
    for (label, col), (cx, cy) in zip(chips, positions):
        d.rounded_rectangle([cx, cy, cx + 264 * S, cy + 44 * S], radius=12 * S, fill=(22, 38, 66), outline=col, width=2 * S)
        d.ellipse([cx + 14 * S, cy + 15 * S, cx + 28 * S, cy + 29 * S], fill=col)
        d.text((cx + 38 * S, cy + 9 * S), label, font=f_chip, fill=(248, 250, 252))

    # Sol Alt CTA URL Kutusu
    d.rounded_rectangle([58 * S, 524 * S, 600 * S, 588 * S], radius=16 * S, fill=(249, 115, 22))
    d.text((84 * S, 538 * S), "onlinepdr.com/kamu-atama", font=load_font(29 * S, bold=True), fill=(255, 255, 255))

    # Sağ Sütun: Gerçekçi Önem Dereceli İlan Vitrin Kartları (Dikkat çekici görsel odak!)
    rx0, rx1 = 648 * S, 1148 * S
    d.rounded_rectangle([rx0, 44 * S, rx1, 588 * S], radius=26 * S, fill=(17, 30, 54), outline=(51, 78, 118), width=2 * S)
    d.text((rx0 + 26 * S, 64 * S), "ÖNEM SIRASINA GÖRE GÜNCEL ALIMLAR", font=load_font(20 * S, bold=True), fill=(148, 163, 184))

    sample_cards = [
        ("ÖNEM: 10/10 • KRİTİK", (220, 38, 38), "Kamu Kurumu & Bakanlık İşçi Alımı", "Binlerce Kadro  •  KPSS Şartsız Kura"),
        ("ÖNEM: 9/10 • KRİTİK", (234, 88, 12), "ÖSYM KPSS Merkezi Memur Ataması", "81 İl  •  Lise / Önlisans / Lisans"),
        ("ÖNEM: 8/10 • YÜKSEK", (217, 119, 6), "Kariyer Kapısı Sözleşmeli Personel", "Mülakatsız Puan Sıralaması  •  e-Devlet"),
        ("ÖNEM: 7/10 • YÜKSEK", (2, 132, 199), "Üniversite & Belediye Kadro İlanları", "Büro • Güvenlik • Destek • Sağlık"),
    ]
    cy = 108 * S
    for badge_txt, bcol, ctitle, csub in sample_cards:
        d.rounded_rectangle([rx0 + 22 * S, cy, rx1 - 22 * S, cy + 106 * S], radius=16 * S, fill=(25, 43, 74))
        d.rounded_rectangle([rx0 + 22 * S, cy, rx0 + 32 * S, cy + 106 * S], radius=5 * S, fill=bcol)

        f_sb = load_font(15 * S, bold=True)
        bbb = d.textbbox((0, 0), badge_txt, font=f_sb)
        bw = (bbb[2] - bbb[0]) + 22 * S
        d.rounded_rectangle([rx0 + 46 * S, cy + 12 * S, rx0 + 46 * S + bw, cy + 36 * S], radius=12 * S, fill=bcol)
        d.text((rx0 + 57 * S, cy + 15 * S), badge_txt, font=f_sb, fill=(255, 255, 255))

        d.text((rx0 + 46 * S, cy + 43 * S), ctitle, font=load_font(20 * S, bold=True), fill=(255, 255, 255))
        d.text((rx0 + 46 * S, cy + 72 * S), csub, font=load_font(17 * S, bold=False), fill=(74, 222, 128))
        cy += 117 * S

    final_og = img.resize((1200, 630), Image.Resampling.LANCZOS)
    OG_OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    final_og.save(OG_OUT_PATH, format="JPEG", quality=94, optimize=True)

    SOSYAL_MEDYA_DIR.mkdir(parents=True, exist_ok=True)
    shutil.copy2(OG_OUT_PATH, SOSYAL_MEDYA_DIR / "kamu-atama-baglanti-kapagi-1200x630.jpg")
    print(f"[OG Kapak] Oluşturuldu -> {OG_OUT_PATH}")


# ---------------------------------------------------------------------------
# 2. TANITIM REELS VİDEOSU (6 Sahneli 1080x1920 Sesli MP4)
# ---------------------------------------------------------------------------

PROMO_VOICEOVER = (
    "Kamu ve İşkur ilanları arasında kaybolmaya son! "
    "Yeni yayına giren Online P D R Kamu Atama sayfası; İşkur, Ö S Y M, Kariyer Kapısı ve tüm bakanlık alımlarını her sabah tarayıp, "
    "hitap ettiği kişi sayısına göre on üzerinden önem sırasıyla tek ekranda sunuyor! "
    "K P S S şartsız işçi alımlarını, lise, önlisans ve lisans kadrolarını tek tıkla filtreleyebilir; "
    "kritik alımların sesli özet videolarını izleyip doğrudan resmi başvuru ekranına ulaşabilirsiniz. "
    "Tek bir alımı bile kaçırmamak için hemen sayfamızı takip edin ve Online P D R nokta com kamu atama adresini ziyaret edin!"
)


def draw_reel_frame_shell(
    step_idx: int, total_steps: int, badge_text: str, badge_rgb: Tuple[int, int, int], top_rgb: Tuple[int, int, int]
) -> Tuple[Image.Image, ImageDraw.ImageDraw]:
    W, H = 1080, 1920
    im = draw_diagonal_bg(W, H, top_rgb, (10, 17, 32), badge_rgb)
    d = ImageDraw.Draw(im)

    # Üst 6'lı hikaye barı
    gap = 10
    bw = (W - 120 - gap * (total_steps - 1)) // total_steps
    for i in range(total_steps):
        x0 = 60 + i * (bw + gap)
        col = (249, 115, 22) if i <= step_idx else (55, 72, 98)
        d.rounded_rectangle([x0, 54, x0 + bw, 66], radius=6, fill=col)

    # Üst marka barı
    d.rounded_rectangle([60, 94, W - 60, 186], radius=24, fill=(15, 27, 46))
    d.text((92, 110), "ONLINEPDR • KAMU ATAMA", font=load_font(34, bold=True), fill=(255, 255, 255))
    d.text((92, 148), "Günlük İŞKUR & Kamu Personel Alım Merkezi", font=load_font(25, bold=False), fill=(148, 163, 184))

    # Sahne rozeti
    f_b = load_font(29, bold=True)
    bb = d.textbbox((0, 0), badge_text, font=f_b)
    pw = (bb[2] - bb[0]) + 56
    d.rounded_rectangle([60, 220, 60 + pw, 288], radius=34, fill=badge_rgb)
    d.text((88, 236), badge_text, font=f_b, fill=(255, 255, 255))

    # Alt sabit bar
    d.rounded_rectangle([60, H - 182, W - 60, H - 76], radius=26, fill=(15, 27, 46))
    d.text((94, H - 158), "onlinepdr.com/kamu-atama", font=load_font(33, bold=True), fill=(253, 224, 71))
    d.text((94, H - 114), "Facebook: Kamu Atama  |  Instagram: @kamu_atama", font=load_font(25, bold=False), fill=(226, 232, 240))
    return im, d


def render_promo_slides(out_dir: Path) -> List[Path]:
    W = 1080
    slides: List[Path] = []

    # SAHNE 1: KANCA (HOOK)
    im1, d1 = draw_reel_frame_shell(0, 6, "YENİ PLATFORM YAYINDA!", (220, 38, 38), (52, 14, 24))
    f_big = load_font(66, bold=True)
    y = 340
    for ln in wrap_lines(d1, "YÜZLERCE KAMU VE İŞKUR İLANI ARASINDA KAYBOLMA!", f_big, W - 130):
        d1.text((65, y), ln, font=f_big, fill=(255, 255, 255))
        y += 84

    questions = [
        ("Hangi kurum kaç bin personel alıyor?", (249, 115, 22)),
        ("KPSS şartsız İŞKUR kura ilanları hangileri?", (16, 185, 129)),
        ("Başvuruda bugün son gün olan alım var mı?", (56, 189, 248)),
    ]
    cy = 830
    for qtxt, acc in questions:
        d1.rounded_rectangle([60, cy, W - 60, cy + 175], radius=26, fill=(22, 38, 65))
        d1.rounded_rectangle([60, cy, 78, cy + 175], radius=9, fill=acc)
        ly = cy + 44
        for ln in wrap_lines(d1, qtxt, load_font(36, bold=True), W - 200):
            d1.text((106, ly), ln, font=load_font(36, bold=True), fill=(248, 250, 252))
            ly += 46
        cy += 205
    p1 = out_dir / "promo_1.png"
    im1.save(p1)
    slides.append(p1)

    # SAHNE 2: ÖNEM DERECESİ SİSTEMİ
    im2, d2 = draw_reel_frame_shell(1, 6, "10 ÜZERİNDEN ÖNEM PUANI", (234, 88, 12), (24, 40, 72))
    y = 335
    for ln in wrap_lines(d2, "EN ÇOK KİŞİYİ İLGİLENDİREN ALIM EN ÜSTTE!", load_font(60, bold=True), W - 130):
        d2.text((65, y), ln, font=load_font(60, bold=True), fill=(253, 224, 71))
        y += 76

    tiers = [
        ("10/10 • KRİTİK ÖNEM", (220, 38, 38), "81 İl Dev Bakanlık & İŞKUR İşçi Alımları", "Binlerce kontenjan + geniş mezuniyet kitlesi"),
        ("8/10 • YÜKSEK ÖNEM", (234, 88, 12), "ÖSYM Merkezi Atama & Kariyer Kapısı", "Mülakatsız memur ve sözleşmeli kadrolar"),
        ("6/10 • ORTA ÖNEM", (2, 132, 199), "Üniversite, Belediye & Kurum İlanları", "Bölgesel memur, güvenlik, büro ve sağlık"),
    ]
    cy = 670
    for badge, col, ttl, sub in tiers:
        d2.rounded_rectangle([60, cy, W - 60, cy + 285], radius=28, fill=(22, 38, 65), outline=col, width=3)
        fb = load_font(27, bold=True)
        bb = d2.textbbox((0, 0), badge, font=fb)
        d2.rounded_rectangle([92, cy + 28, 92 + (bb[2] - bb[0]) + 40, cy + 78], radius=22, fill=col)
        d2.text((112, cy + 37), badge, font=fb, fill=(255, 255, 255))
        d2.text((92, cy + 105), ttl, font=load_font(36, bold=True), fill=(255, 255, 255))
        d2.text((92, cy + 162), sub, font=load_font(30, bold=False), fill=(148, 163, 184))
        d2.rounded_rectangle([92, cy + 225, W - 120, cy + 245], radius=10, fill=(38, 58, 90))
        fill_w = int((W - 212) * (1.0 if "10/10" in badge else (0.8 if "8/10" in badge else 0.6)))
        d2.rounded_rectangle([92, cy + 225, 92 + fill_w, cy + 245], radius=10, fill=col)
        cy += 320
    p2 = out_dir / "promo_2.png"
    im2.save(p2)
    slides.append(p2)

    # SAHNE 3: TÜM RESMİ KAYNAKLAR TEK SAYFADA
    im3, d3 = draw_reel_frame_shell(2, 6, "HER SABAH OTOMATİK TARAMA", (2, 132, 199), (16, 36, 68))
    y = 335
    for ln in wrap_lines(d3, "TÜM RESMİ İLAN KAYNAKLARI TEK EKRANDA!", load_font(58, bold=True), W - 130):
        d3.text((65, y), ln, font=load_font(58, bold=True), fill=(255, 255, 255))
        y += 74

    sources = [
        ("İŞKUR e-Şube", "Sürekli İşçi • Kura • TYP / İUP", (16, 185, 129)),
        ("ÖSYM Merkezi Atama", "KPSS Lisans • Önlisans • Lise", (239, 68, 68)),
        ("Kariyer Kapısı", "Cumhurbaşkanlığı Kamu İşe Alım", (56, 189, 248)),
        ("SBB Kamu İlan & Resmî Gazete", "Bakanlık • Üniversite • Belediye", (249, 115, 22)),
    ]
    cy = 620
    for stitle, sdesc, scol in sources:
        d3.rounded_rectangle([60, cy, W - 60, cy + 225], radius=28, fill=(23, 40, 68))
        d3.rounded_rectangle([60, cy, 80, cy + 225], radius=10, fill=scol)
        d3.text((112, cy + 44), stitle, font=load_font(42, bold=True), fill=(255, 255, 255))
        d3.text((112, cy + 114), sdesc, font=load_font(33, bold=False), fill=(74, 222, 128))
        cy += 255
    p3 = out_dir / "promo_3.png"
    im3.save(p3)
    slides.append(p3)

    # SAHNE 4: AKILLI FİLTRELEME & HİKAYE MODU
    im4, d4 = draw_reel_frame_shell(3, 6, "AKILLI FİLTRE & VİDEO ÖZET", (16, 185, 129), (14, 44, 56))
    y = 335
    for ln in wrap_lines(d4, "SANA UYGUN KADROYU SANİYELER İÇİNDE BUL!", load_font(58, bold=True), W - 130):
        d4.text((65, y), ln, font=load_font(58, bold=True), fill=(255, 255, 255))
        y += 74

    features = [
        ("KPSS Şartsız Filtresi", "Sadece kura ve İŞKUR işçi alımlarını tek tıkla süz"),
        ("Öğrenim Düzeyi Seçimi", "Lise, Önlisans ve Lisans ilanlarını anında ayır"),
        ("WhatsApp Tarzı Hikaye Modu", "Günün tüm ilanlarını tam ekran kartlarla hızlı geç"),
        ("Sesli Reels Özet Videolar", "Kritik alımların şartlarını 30 saniyede dinle"),
    ]
    cy = 620
    for ftitle, fsub in features:
        d4.rounded_rectangle([60, cy, W - 60, cy + 225], radius=26, fill=(21, 39, 64), outline=(16, 185, 129), width=2)
        d4.text((100, cy + 40), ftitle, font=load_font(40, bold=True), fill=(253, 224, 71))
        ly = cy + 104
        for ln in wrap_lines(d4, fsub, load_font(31, bold=False), W - 200):
            d4.text((100, ly), ln, font=load_font(31, bold=False), fill=(226, 232, 240))
            ly += 42
        cy += 255
    p4 = out_dir / "promo_4.png"
    im4.save(p4)
    slides.append(p4)

    # SAHNE 5: ÜCRETSİZ KPSS TERCİH ROBOTU DESTEĞİ
    im5, d5 = draw_reel_frame_shell(4, 6, "%100 ÜCRETSİZ KARİYER MERKEZİ", (139, 92, 246), (28, 22, 66))
    y = 340
    for ln in wrap_lines(d5, "KPSS TERCİH ROBOTU VE TABAN PUANLAR BİR ARADA!", load_font(58, bold=True), W - 130):
        d5.text((65, y), ln, font=load_font(58, bold=True), fill=(255, 255, 255))
        y += 74

    d5.rounded_rectangle([60, 680, W - 60, 1520], radius=34, fill=(23, 38, 68), outline=(167, 139, 250), width=3)
    perks = [
        "• Doğrudan Resmî Başvuru Ekranı Bağlantısı",
        "• Yanıltıcı Tık Tuzağı Yok, Net Kadro Özeti",
        "• 2001 / 3001 / 4001 KPSS Tercih Robotu",
        "• 2022–2025 Geçmiş Yıllar Taban Puanları",
        "• Üyelik Yok, Ücret Yok, Her Sabah Güncel!",
    ]
    py = 755
    for pk in perks:
        for ln in wrap_lines(d5, pk, load_font(38, bold=True), W - 190):
            d5.text((100, py), ln, font=load_font(38, bold=True), fill=(241, 245, 249))
            py += 54
        py += 44
    p5 = out_dir / "promo_5.png"
    im5.save(p5)
    slides.append(p5)

    # SAHNE 6: GÜÇLÜ ÇAĞRI (CTA)
    im6, d6 = draw_reel_frame_shell(5, 6, "HEMEN TAKİP ET • İLAN KAÇIRMA!", (249, 115, 22), (48, 16, 28))
    d6.rounded_rectangle([60, 360, W - 60, 1580], radius=38, fill=(20, 36, 63), outline=(249, 115, 22), width=4)
    d6.text((105, 440), "GÜNLÜK KAMU & İŞKUR", font=load_font(50, bold=True), fill=(255, 255, 255))
    d6.text((105, 508), "ALIMLARINI KAÇIRMAMAK İÇİN:", font=load_font(42, bold=True), fill=(253, 224, 71))

    # Turuncu Web Adresi Kutusu
    d6.rounded_rectangle([96, 630, W - 96, 800], radius=28, fill=(249, 115, 22))
    d6.text((126, 650), "Web Sitemiz:", font=load_font(28, bold=False), fill=(255, 237, 213))
    d6.text((126, 694), "onlinepdr.com/kamu-atama", font=load_font(49, bold=True), fill=(255, 255, 255))

    # Mavi Facebook Kutusu
    d6.rounded_rectangle([96, 850, W - 96, 1020], radius=28, fill=(24, 119, 242))
    d6.text((126, 870), "Facebook Sayfamız:", font=load_font(28, bold=False), fill=(219, 234, 254))
    d6.text((126, 914), "facebook.com/kamuatama", font=load_font(46, bold=True), fill=(255, 255, 255))

    # Mor/Pembe Instagram Kutusu
    d6.rounded_rectangle([96, 1070, W - 96, 1240], radius=28, fill=(193, 53, 132))
    d6.text((126, 1090), "Instagram Hesabımız:", font=load_font(28, bold=False), fill=(252, 231, 243))
    d6.text((126, 1134), "@kamu_atama", font=load_font(52, bold=True), fill=(255, 255, 255))

    ny = 1320
    for ln in wrap_lines(
        d6,
        "Sayfamızı takip edin, kaydetmeyi ve iş arayan arkadaşlarınızla paylaşmayı unutmayın!",
        load_font(34, bold=True),
        W - 210,
    ):
        d6.text((105, ny), ln, font=load_font(34, bold=True), fill=(226, 232, 240))
        ny += 48

    p6 = out_dir / "promo_6.png"
    im6.save(p6)
    slides.append(p6)

    return slides


async def make_tts(text: str, out_mp3: Path) -> None:
    comm = edge_tts.Communicate(text=text, voice="tr-TR-AhmetNeural", rate="+5%")
    await comm.save(str(out_mp3))


def get_audio_dur(ffmpeg_bin: str, mp3_path: Path) -> float:
    proc = subprocess.run(
        [ffmpeg_bin, "-i", str(mp3_path)],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    m = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", proc.stderr or "")
    if not m:
        return 30.0
    return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))


def render_promo_reel_mp4() -> None:
    ffmpeg_bin = find_ffmpeg_binary()
    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        voice_mp3 = tmp_dir / "promo_voice.mp3"
        asyncio.run(make_tts(PROMO_VOICEOVER, voice_mp3))
        audio_dur = get_audio_dur(ffmpeg_bin, voice_mp3)
        total_dur = audio_dur + 1.0

        slides = render_promo_slides(tmp_dir)
        weights = [0.15, 0.21, 0.17, 0.19, 0.12, 0.16]
        durs = [round(total_dur * w, 2) for w in weights]

        concat_txt = tmp_dir / "concat.txt"
        lines: List[str] = []
        for sp, dur in zip(slides, durs):
            lines.append(f"file '{sp.resolve().as_posix()}'")
            lines.append(f"duration {dur:.2f}")
        lines.append(f"file '{slides[-1].resolve().as_posix()}'")
        concat_txt.write_text("\n".join(lines) + "\n", encoding="utf-8")

        PROMO_MP4_REPO_PATH.parent.mkdir(parents=True, exist_ok=True)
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
            "22",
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
            str(PROMO_MP4_REPO_PATH),
        ]
        proc = subprocess.run(
            cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace"
        )
        if proc.returncode != 0:
            raise RuntimeError(f"FFmpeg hatası:\n{proc.stderr[-1200:]}")

    SOSYAL_MEDYA_DIR.mkdir(parents=True, exist_ok=True)
    shutil.copy2(PROMO_MP4_REPO_PATH, SOSYAL_MEDYA_DIR / "kamu-atama-tanitim-reels.mp4")
    print(f"[Tanıtım Reels] Oluşturuldu -> {PROMO_MP4_REPO_PATH} ({PROMO_MP4_REPO_PATH.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    render_og_banner()
    render_promo_reel_mp4()
