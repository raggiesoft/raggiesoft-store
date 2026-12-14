#!/usr/bin/env python3
"""
@license MIT
================================================================================
READ-ALONG TEACHING OVERVIEW: subdomains/store/scripts/generate-digital-bundle-art.py
Property: https://store.raggiesoft.com (Digital Download Bundle Card Compositor)
================================================================================
WHAT THIS FILE IS:
  A deterministic Python + Pillow (`PIL`) graphics compositor that builds our
  4 square (`1400 x 1400`) Multi-Album Digital Bundle product images so every
  shopper can tell at a single glance—even at mobile thumbnail size—that they
  are purchasing an **INSTANT DIGITAL DOWNLOAD** (electronic lossless audio
  files, digital booklets, and digital cover art), and **NEVER** a physical CD,
  vinyl record, or shipped cardboard box set!

HOW IT MAKES "DIGITAL DOWNLOAD" 100% UNMISTAKABLE VISUALLY:
  1. Zero Physical Media Cues: Never depicts compact discs, vinyl records,
     cardboard slipcases, hardcover books, or wooden tabletops.
  2. Top Card-Badge Safe Zone (`y = 0..184`):
     Leaves the top strip text-free with a subtle decorative digital spectrum
     aura so HTML card overlay pills (`.product-tag` on top-left and
     `.product-deal-badge` on top-right) never collide with artwork typography.
  3. Glassmorphic Digital Vault Window (`y = 186..896`):
     Frames 100% unoccluded canonical `album-art.jpg` squares inside clean
     digital file cards with an attached bottom `.FLAC` file bar (never covering
     any band logo or title on the cover art!) plus a lossless stereo waveform.
  4. Center-Stage Download Clarity Banner (`y = 914..1058`):
     Displays a bold vector download-arrow-into-tray icon alongside
     `INSTANT DIGITAL DOWNLOAD` and `DIGITAL AUDIO FILES ONLY • NO PHYSICAL CD OR VINYL`.
  5. Bottom Identity & Digital Payload Card (`y = 1076..1364`):
     Pairs the official band emblem and bundle title with explicit payload chips:
     `LOSSLESS FLAC FILES` • `DIGITAL LYRIC BOOKLETS` • `4K DIGITAL COVER ART`.
================================================================================
"""

from __future__ import annotations

import argparse
import importlib.util
import math
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

SCRIPT_DIR = Path(__file__).resolve().parent
STORE_ROOT = SCRIPT_DIR.parent
SERVERS_ROOT = STORE_ROOT.parent.parent.parent
ASSETS_ROOT = SERVERS_ROOT / "raggiesoft-assets"
ERR_ARTISTS_ROOT = ASSETS_ROOT / "engine-room-records" / "artists"
LOGOS_DIR = ASSETS_ROOT / "raggiesoft-store" / "images" / "boutique-logos"
DEFAULT_OUT_DIR = ASSETS_ROOT / "raggiesoft-store" / "images" / "bundles"

# Reuse cross-platform font & resize helpers from `generate-preview-mockups.py`
_SPEC = importlib.util.spec_from_file_location(
    "generate_preview_mockups", SCRIPT_DIR / "generate-preview-mockups.py"
)
assert _SPEC and _SPEC.loader
_GPM = importlib.util.module_from_spec(_SPEC)
_SPEC.loader.exec_module(_GPM)

load_font = _GPM.load_font
smart_cover = _GPM.smart_cover
fit_inside = _GPM.fit_inside


BUNDLE_VISUAL_SPECS: list[dict[str, Any]] = [
    {
        "slug": "the-freedom-era-collection",
        "artifact_name": "digital-bundle-1-the-freedom-era-collection.jpg",
        "artist_slug": "the-stardust-engine",
        "artist_label": "THE STARDUST ENGINE",
        "title_line": 'THE "FREEDOM ERA" COLLECTION',
        "subtitle_line": "5-ALBUM LOSSLESS DIGITAL ARCHIVE  •  58 TRACKS",
        "accent": (99, 102, 241),       # Indigo-cobalt
        "accent_bright": (165, 180, 252),
        "badge_accent": (16, 185, 129), # Emerald download signal
        "albums": [
            ("1995-the-warehouse-tapes", "Warehouse Tapes"),
            ("1996-ad-astra-single", "Ad Astra"),
            ("1997-hard-reset", "Hard Reset"),
            ("1997-forger-nation-war-chest", "Forger War Chest"),
            ("2001-midnight-drivers", "Midnight Drivers"),
        ],
    },
    {
        "slug": "the-apex-cold-war-collection",
        "artifact_name": "digital-bundle-2-the-apex-cold-war-collection.jpg",
        "artist_slug": "the-stardust-engine",
        "artist_label": "THE STARDUST ENGINE",
        "title_line": 'THE APEX "COLD WAR" COLLECTION',
        "subtitle_line": "3-ALBUM LOSSLESS DIGITAL ARCHIVE  •  32 TRACKS",
        "accent": (6, 182, 212),        # Neon synth cyan
        "accent_bright": (244, 114, 182), # 1980s synth magenta highlight
        "badge_accent": (6, 182, 212),
        "albums": [
            ("1987-electric-color", "Electric Color (1987)"),
            ("1989-neon-hearts", "Neon Hearts (1989)"),
            ("1990-live-in-chicago", "Live in Chicago (1990)"),
        ],
    },
    {
        "slug": "static-and-silence-complete-opera-bundle",
        "artifact_name": "digital-bundle-3-static-and-silence-opera.jpg",
        "artist_slug": "the-paper-wall",
        "artist_label": "THE PAPER WALL",
        "title_line": "STATIC & SILENCE — COMPLETE OPERA",
        "subtitle_line": "2-ALBUM LOSSLESS DIGITAL ARCHIVE  •  31 TRACKS",
        "accent": (245, 158, 11),       # Warm golden amber
        "accent_bright": (253, 224, 71),
        "badge_accent": (245, 158, 11),
        "albums": [
            ("2001-static-and-silence-book-1", "Book 1: The Long Road West"),
            ("2001-static-and-silence-book-2", "Book 2: The Journey Home"),
        ],
    },
    {
        "slug": "eleventh-child-complete-opera-bundle",
        "artifact_name": "digital-bundle-4-the-eleventh-child-opera.jpg",
        "artist_slug": "the-paper-wall",
        "artist_label": "THE PAPER WALL",
        "title_line": "THE ELEVENTH CHILD — COMPLETE OPERA",
        "subtitle_line": "2-ALBUM LOSSLESS DIGITAL ARCHIVE  •  32 TRACKS",
        "accent": (20, 184, 166),       # System.Restore emerald-teal
        "accent_bright": (110, 231, 183),
        "badge_accent": (16, 185, 129),
        "albums": [
            ("2003-eleventh-child-book-1", "Book 1: System.Crash"),
            ("2003-eleventh-child-book-2", "Book 2: System.Restore"),
        ],
    },
]


def draw_download_icon(
    draw: ImageDraw.ImageDraw,
    cx: int,
    cy: int,
    radius: int,
    fg: tuple[int, int, int, int],
) -> None:
    """Draws a crisp vector download-arrow-into-tray icon centered at `(cx, cy)`."""
    stroke = max(4, radius // 4)
    # Vertical shaft
    top_y = cy - int(radius * 0.62)
    tip_y = cy + int(radius * 0.22)
    draw.line([(cx, top_y), (cx, tip_y - 4)], fill=fg, width=stroke)
    # Arrowhead wings
    wing = int(radius * 0.44)
    draw.line([(cx - wing, tip_y - wing), (cx, tip_y)], fill=fg, width=stroke)
    draw.line([(cx + wing, tip_y - wing), (cx, tip_y)], fill=fg, width=stroke)
    # Bottom digital tray bracket (`|___|`)
    tray_y = cy + int(radius * 0.58)
    tray_w = int(radius * 0.68)
    tray_up = cy + int(radius * 0.24)
    draw.line(
        [
            (cx - tray_w, tray_up),
            (cx - tray_w, tray_y),
            (cx + tray_w, tray_y),
            (cx + tray_w, tray_up),
        ],
        fill=fg,
        width=stroke,
        joint="curve",
    )


def draw_waveform_bars(
    draw: ImageDraw.ImageDraw,
    x0: int,
    x1: int,
    cy: int,
    max_half_h: int,
    color_a: tuple[int, int, int],
    color_b: tuple[int, int, int],
) -> None:
    """Draws a crisp digital lossless equalizer waveform strip inside the player frame."""
    span = x1 - x0
    step = 14
    bar_w = 7
    count = max(1, span // step)
    for i in range(count):
        t = i / max(1, count - 1)
        envelope = math.sin(t * math.pi) ** 0.75
        harmonic = (
            0.52
            + 0.28 * abs(math.sin(i * 0.63))
            + 0.20 * abs(math.cos(i * 1.37))
        )
        hh = max(5, int(round(max_half_h * envelope * harmonic)))
        r = int(round(color_a[0] * (1 - t) + color_b[0] * t))
        g = int(round(color_a[1] * (1 - t) + color_b[1] * t))
        b = int(round(color_a[2] * (1 - t) + color_b[2] * t))
        bx = x0 + i * step
        draw.rounded_rectangle(
            (bx, cy - hh, bx + bar_w, cy + hh),
            radius=3,
            fill=(r, g, b, 225),
        )


def paste_digital_album_tile(
    canvas: Image.Image,
    cover_path: Path,
    caption: str,
    x: int,
    y: int,
    tile_size: int,
    footer_h: int,
    accent: tuple[int, int, int],
) -> None:
    """
    Renders a single flat digital album file card:
      - 100% unoccluded canonical square album cover (`tile_size x tile_size`) on top
      - Attached dark-slate digital file strip (`tile_size x footer_h`) directly below
        displaying a crisp `FLAC` pill + album caption, so zero pixels of any band
        wordmark or title on the album cover are ever covered up!
    """
    card_w = tile_size
    card_h = tile_size + footer_h
    radius = 20

    # Soft floating UI drop shadow behind the entire digital file card
    shadow = Image.new("RGBA", (card_w + 36, card_h + 36), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle(
        (14, 18, card_w + 22, card_h + 26),
        radius=radius + 4,
        fill=(0, 0, 0, 175),
    )
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=10))
    canvas.alpha_composite(shadow, (x - 18, y - 14))

    # Build the self-contained digital file card (`card_w x card_h`)
    card = Image.new("RGBA", (card_w, card_h), (8, 13, 26, 248))
    art = smart_cover(Image.open(cover_path).convert("RGBA"), tile_size, tile_size)
    card.paste(art, (0, 0))

    cdraw = ImageDraw.Draw(card)
    # Subtle divider line between square cover art and digital file metadata bar
    cdraw.line([(0, tile_size), (card_w, tile_size)], fill=(*accent, 195), width=2)

    # Left `FLAC` digital format badge inside the attached footer bar
    compact = tile_size < 270
    pill_w = 58 if compact else 72
    pill_h = 24 if compact else 28
    px0 = 10 if compact else 14
    py0 = tile_size + (footer_h - pill_h) // 2
    cdraw.rounded_rectangle(
        (px0, py0, px0 + pill_w, py0 + pill_h),
        radius=7,
        fill=(*accent, 235),
    )
    f_flac = load_font(15 if compact else 17, 850)
    fb = cdraw.textbbox((0, 0), "FLAC", font=f_flac)
    fw, fh = fb[2] - fb[0], fb[3] - fb[1]
    cdraw.text(
        (px0 + (pill_w - fw) // 2 - fb[0], py0 + (pill_h - fh) // 2 - fb[1]),
        "FLAC",
        font=f_flac,
        fill=(6, 11, 22, 255),
    )

    # Album caption to the right of the `FLAC` pill inside the digital file bar
    if caption:
        f_cap = load_font(16 if compact else (19 if tile_size < 380 else 21), 750)
        cb = cdraw.textbbox((0, 0), caption, font=f_cap)
        ch = cb[3] - cb[1]
        tx = px0 + pill_w + (8 if compact else 12)
        ty = tile_size + (footer_h - ch) // 2 - cb[1]
        cdraw.text((tx, ty), caption, font=f_cap, fill=(236, 242, 250, 255))

    # Apply rounded-corner mask across the unified digital file card
    mask = Image.new("L", (card_w, card_h), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        (0, 0, card_w - 1, card_h - 1), radius=radius, fill=255
    )
    card.putalpha(mask)
    canvas.alpha_composite(card, (x, y))

    # Crisp glowing hairline digital card border
    draw = ImageDraw.Draw(canvas)
    draw.rounded_rectangle(
        (x, y, x + card_w - 1, y + card_h - 1),
        radius=radius,
        outline=(*accent, 225),
        width=3,
    )


def compose_one_bundle(spec: dict[str, Any], bg_path: Path | None) -> Image.Image:
    """Composites a complete `1400 x 1400` Digital Download Bundle showcase image."""
    size = 1400
    accent = spec["accent"]
    accent_bright = spec["accent_bright"]
    badge_accent = spec["badge_accent"]

    # 1. Base Digital Audio Atmosphere Backdrop (AI waveform plate or fallback gradient)
    if bg_path and bg_path.is_file():
        bg = smart_cover(Image.open(bg_path).convert("RGBA"), size, size)
        bg = ImageEnhance.Brightness(bg).enhance(0.58)
    else:
        bg = Image.new("RGBA", (size, size), (8, 13, 26, 255))
        glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        gdraw = ImageDraw.Draw(glow)
        gdraw.ellipse((120, 180, size - 120, size - 160), fill=(*accent, 75))
        glow = glow.filter(ImageFilter.GaussianBlur(radius=150))
        bg.alpha_composite(glow)

    scrim = Image.new("RGBA", (size, size), (5, 9, 19, 102))
    bg.alpha_composite(scrim)

    ui = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(ui)

    # 2. TOP CARD-BADGE SAFE ZONE (`y = 0..176`)
    # Kept 100% text-free so HTML overlay pills (`.product-tag` top-left and
    # `.product-deal-badge` top-right) on storefront cards never collide with text,
    # while a subtle decorative stereo spectrum aura frames standalone modal views.
    draw_waveform_bars(
        draw,
        140,
        size - 140,
        94,
        28,
        (*accent[:3],),
        (*accent_bright[:3],),
    )
    # Dim the top decorative aura so HTML badges remain high-contrast over it
    draw.rectangle((0, 0, size, 176), fill=(6, 10, 21, 155))

    # 3. GLASSMORPHIC DIGITAL DOWNLOAD VAULT WINDOW (`y = 180..896`)
    win_x0, win_y0, win_x1, win_y1 = 56, 180, size - 56, 896
    draw.rounded_rectangle(
        (win_x0, win_y0, win_x1, win_y1),
        radius=32,
        fill=(11, 18, 35, 206),
        outline=(148, 163, 184, 105),
        width=2,
    )
    # Window top chrome bar (`y = 180..238`)
    draw.line(
        [(win_x0 + 24, win_y0 + 58), (win_x1 - 24, win_y0 + 58)],
        fill=(148, 163, 184, 68),
        width=2,
    )
    for di, dcol in enumerate(((99, 102, 241), (56, 189, 248), (16, 185, 129))):
        dx = win_x0 + 36 + di * 24
        dy = win_y0 + 29
        draw.ellipse((dx - 7, dy - 7, dx + 7, dy + 7), fill=(*dcol, 235))

    f_bar = load_font(20, 750)
    draw.text(
        (win_x0 + 116, win_y0 + 17),
        "ENGINE ROOM RECORDS  •  DIGITAL VAULT ARCHIVE",
        font=f_bar,
        fill=(203, 213, 225, 240),
    )
    status_txt = "CLOUD DOWNLOAD READY"
    stb = draw.textbbox((0, 0), status_txt, font=f_bar)
    draw.text(
        (win_x1 - (stb[2] - stb[0]) - 34, win_y0 + 17),
        status_txt,
        font=f_bar,
        fill=(110, 231, 183, 245),
    )

    # Digital waveform spectrum bar along the bottom of the glass vault window
    draw_waveform_bars(
        draw,
        win_x0 + 48,
        win_x1 - 48,
        win_y1 - 32,
        18,
        accent,
        accent_bright,
    )

    bg.alpha_composite(ui)

    # 4. 100% UNOCCLUDED CANONICAL ALBUM DIGITAL FILE CARDS INSIDE THE WINDOW
    albums = spec["albums"]
    artist_slug = spec["artist_slug"]
    n_albums = len(albums)

    if n_albums == 5:
        # 2-row digital file grid: 3 cards on top row, 2 cards centered on bottom row
        tile = 236
        footer_h = 38
        card_h = tile + footer_h  # 274px
        gap_x = 58
        gap_y = 20
        top_total_w = 3 * tile + 2 * gap_x
        top_start_x = (size - top_total_w) // 2
        top_y = win_y0 + 74
        for i in range(3):
            a_slug, cap = albums[i]
            cov = ERR_ARTISTS_ROOT / artist_slug / a_slug / "album-art.jpg"
            paste_digital_album_tile(
                bg,
                cov,
                cap,
                top_start_x + i * (tile + gap_x),
                top_y,
                tile,
                footer_h,
                accent,
            )

        bot_total_w = 2 * tile + gap_x
        bot_start_x = (size - bot_total_w) // 2
        bot_y = top_y + card_h + gap_y
        for j in range(2):
            a_slug, cap = albums[3 + j]
            cov = ERR_ARTISTS_ROOT / artist_slug / a_slug / "album-art.jpg"
            paste_digital_album_tile(
                bg,
                cov,
                cap,
                bot_start_x + j * (tile + gap_x),
                bot_y,
                tile,
                footer_h,
                accent,
            )

    elif n_albums == 3:
        tile = 344
        footer_h = 48
        gap_x = 42
        row_w = 3 * tile + 2 * gap_x
        start_x = (size - row_w) // 2
        ty = win_y0 + 132
        for i, (a_slug, cap) in enumerate(albums):
            cov = ERR_ARTISTS_ROOT / artist_slug / a_slug / "album-art.jpg"
            paste_digital_album_tile(
                bg,
                cov,
                cap,
                start_x + i * (tile + gap_x),
                ty,
                tile,
                footer_h,
                accent,
            )

    else:
        # 2-album complete rock opera layout
        tile = 438
        footer_h = 52
        gap_x = 72
        row_w = 2 * tile + gap_x
        start_x = (size - row_w) // 2
        ty = win_y0 + 88
        for i, (a_slug, cap) in enumerate(albums):
            cov = ERR_ARTISTS_ROOT / artist_slug / a_slug / "album-art.jpg"
            paste_digital_album_tile(
                bg,
                cov,
                cap,
                start_x + i * (tile + gap_x),
                ty,
                tile,
                footer_h,
                accent,
            )

    # 5. CENTER-STAGE HIGH-CONTRAST "INSTANT DIGITAL DOWNLOAD" BANNER (`y = 914..1054`)
    lower_layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ldraw = ImageDraw.Draw(lower_layer)

    hdr_x0, hdr_y0, hdr_x1, hdr_y1 = 56, 914, size - 56, 1054
    ldraw.rounded_rectangle(
        (hdr_x0, hdr_y0, hdr_x1, hdr_y1),
        radius=28,
        fill=(7, 13, 27, 244),
        outline=(*badge_accent, 250),
        width=4,
    )

    icon_cx, icon_cy = hdr_x0 + 74, (hdr_y0 + hdr_y1) // 2
    ldraw.ellipse(
        (icon_cx - 44, icon_cy - 44, icon_cx + 44, icon_cy + 44),
        fill=(*badge_accent, 52),
        outline=(*badge_accent, 255),
        width=3,
    )
    draw_download_icon(ldraw, icon_cx, icon_cy, 28, (255, 255, 255, 255))

    f_hdr_main = load_font(44, 850)
    f_hdr_sub = load_font(23, 800)
    ldraw.text(
        (hdr_x0 + 140, hdr_y0 + 22),
        "INSTANT DIGITAL DOWNLOAD",
        font=f_hdr_main,
        fill=(255, 255, 255, 255),
    )
    ldraw.text(
        (hdr_x0 + 142, hdr_y0 + 86),
        "DIGITAL AUDIO FILES ONLY  •  NO PHYSICAL CD OR VINYL",
        font=f_hdr_sub,
        fill=(110, 231, 183, 255) if badge_accent[1] > 160 else (*accent_bright, 255),
    )

    pill_x0, pill_y0, pill_x1, pill_y1 = hdr_x1 - 244, hdr_y0 + 34, hdr_x1 - 28, hdr_y1 - 34
    ldraw.rounded_rectangle(
        (pill_x0, pill_y0, pill_x1, pill_y1),
        radius=18,
        fill=(*badge_accent, 240),
    )
    f_pill = load_font(25, 850)
    ptxt = "FLAC VAULT"
    pb = ldraw.textbbox((0, 0), ptxt, font=f_pill)
    pw, ph = pb[2] - pb[0], pb[3] - pb[1]
    ldraw.text(
        (
            pill_x0 + (pill_x1 - pill_x0 - pw) // 2 - pb[0],
            pill_y0 + (pill_y1 - pill_y0 - ph) // 2 - pb[1],
        ),
        ptxt,
        font=f_pill,
        fill=(6, 12, 24, 255),
    )

    # 6. LOWER BAND EMBLEM, BUNDLE TITLE & 3 DIGITAL PAYLOAD CHIPS (`y = 1072..1366`)
    ldraw.rounded_rectangle(
        (56, 1072, size - 56, 1366),
        radius=30,
        fill=(7, 12, 24, 234),
        outline=(*accent, 185),
        width=3,
    )
    bg.alpha_composite(lower_layer)
    draw2 = ImageDraw.Draw(bg)

    # Band logo emblem + artist kicker row
    logo_file = LOGOS_DIR / f"{artist_slug}.png"
    kicker_y = 1092
    if logo_file.is_file():
        em = fit_inside(Image.open(logo_file).convert("RGBA"), 70, 56)
        f_artist = load_font(28, 850)
        ab = draw2.textbbox((0, 0), spec["artist_label"], font=f_artist)
        aw, ah = ab[2] - ab[0], ab[3] - ab[1]
        lock_w = em.width + 16 + aw
        lx = (size - lock_w) // 2
        bg.alpha_composite(em, (lx, kicker_y))
        draw2 = ImageDraw.Draw(bg)
        draw2.text(
            (lx + em.width + 16, kicker_y + (em.height - ah) // 2 - ab[1]),
            spec["artist_label"],
            font=f_artist,
            fill=(*accent_bright, 255),
        )
        title_y = kicker_y + em.height + 12
    else:
        title_y = 1118

    # Main bundle title
    t_str = spec["title_line"]
    t_font_sz = 50 if len(t_str) <= 30 else 45
    f_title = load_font(t_font_sz, 850)
    tb = draw2.textbbox((0, 0), t_str, font=f_title)
    tw, th = tb[2] - tb[0], tb[3] - tb[1]
    draw2.text(
        ((size - tw) // 2 - tb[0], title_y - tb[1]),
        t_str,
        font=f_title,
        fill=(255, 255, 255, 255),
    )

    # Subtitle (`N-ALBUM LOSSLESS DIGITAL ARCHIVE • M TRACKS`)
    sub_str = spec["subtitle_line"]
    f_sub = load_font(25, 750)
    sb = draw2.textbbox((0, 0), sub_str, font=f_sub)
    sw, sh = sb[2] - sb[0], sb[3] - sb[1]
    sub_y = title_y + th + 14
    draw2.text(
        ((size - sw) // 2 - sb[0], sub_y - sb[1]),
        sub_str,
        font=f_sub,
        fill=(203, 213, 225, 245),
    )

    # Bottom 3 Digital File Payload Chips (`y = 1288..1340`)
    chips = [
        "LOSSLESS FLAC FILES",
        "DIGITAL LYRIC BOOKLETS",
        "4K DIGITAL COVER ART",
    ]
    f_chip = load_font(22, 800)
    chip_h = 50
    chip_gap = 20
    chip_widths = []
    for ch in chips:
        cb = draw2.textbbox((0, 0), ch, font=f_chip)
        chip_widths.append((cb[2] - cb[0]) + 50)
    total_chips_w = sum(chip_widths) + chip_gap * (len(chips) - 1)
    cx_cursor = (size - total_chips_w) // 2
    cy0 = 1290

    for ch, cw in zip(chips, chip_widths):
        draw2.rounded_rectangle(
            (cx_cursor, cy0, cx_cursor + cw, cy0 + chip_h),
            radius=15,
            fill=(15, 23, 42, 245),
            outline=(*accent, 215),
            width=2,
        )
        cb = draw2.textbbox((0, 0), ch, font=f_chip)
        tw_c, th_c = cb[2] - cb[0], cb[3] - cb[1]
        draw2.text(
            (cx_cursor + (cw - tw_c) // 2 - cb[0], cy0 + (chip_h - th_c) // 2 - cb[1]),
            ch,
            font=f_chip,
            fill=(241, 245, 249, 255),
        )
        cx_cursor += cw + chip_gap

    return bg.convert("RGB")


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate clear Digital Download Bundle cards.")
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR)
    parser.add_argument("--artifact-dir", type=Path, default=None)
    parser.add_argument("--bg-freedom", type=Path, default=None)
    parser.add_argument("--bg-coldwar", type=Path, default=None)
    parser.add_argument("--bg-static", type=Path, default=None)
    parser.add_argument("--bg-eleventh", type=Path, default=None)
    args = parser.parse_args()

    bg_map = {
        "the-freedom-era-collection": args.bg_freedom,
        "the-apex-cold-war-collection": args.bg_coldwar,
        "static-and-silence-complete-opera-bundle": args.bg_static,
        "eleventh-child-complete-opera-bundle": args.bg_eleventh,
    }

    if args.out_dir:
        args.out_dir.mkdir(parents=True, exist_ok=True)
    if args.artifact_dir:
        args.artifact_dir.mkdir(parents=True, exist_ok=True)

    for spec in BUNDLE_VISUAL_SPECS:
        slug = spec["slug"]
        img = compose_one_bundle(spec, bg_map.get(slug))
        if args.out_dir:
            img.save(args.out_dir / f"{slug}.jpg", format="JPEG", quality=92, optimize=True)
        if args.artifact_dir:
            img.save(
                args.artifact_dir / spec["artifact_name"],
                format="JPEG",
                quality=92,
                optimize=True,
            )
        print(f"✅ Rendered Digital Download Bundle card: {slug}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
