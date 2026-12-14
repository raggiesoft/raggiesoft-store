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
  2. High-Contrast Top Download Banner (`y = 40..182`):
     Displays a bold vector download-arrow-into-tray icon alongside
     `INSTANT DIGITAL DOWNLOAD` and `ELECTRONIC AUDIO FILES ONLY • NO PHYSICAL CD OR VINYL`.
  3. Glassmorphic Digital Download Window (`y = 206..952`):
     Frames the bundle's actual canonical `album-art.jpg` tiles inside a clean
     dark-glass digital library / download card with a glowing digital audio
     waveform and `FLAC DIGITAL MASTER` file badges on every album tile.
  4. Bottom Digital Payload Chips (`y = 1244..1344`):
     Explicitly lists the downloadable digital contents:
     `Lossless FLAC Files` • `Digital Lyric Booklets` • `4K Digital Cover Art`.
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
            ("1995-the-warehouse-tapes", "The Warehouse Tapes (1995)"),
            ("1996-ad-astra-single", "Escape Velocity: Ad Astra (1996)"),
            ("1997-hard-reset", "Hard Reset (1997)"),
            ("1997-forger-nation-war-chest", "Forger Nation War Chest (1997)"),
            ("2001-midnight-drivers", "Midnight Drivers (2001)"),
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
    accent: tuple[int, int, int],
) -> None:
    """
    Renders a single flat digital album artwork tile (like an Apple Music / Listening Room
    digital UI card) with a crisp `FLAC` digital-file badge in the top-right corner.
    """
    # Soft floating UI drop shadow
    shadow = Image.new("RGBA", (tile_size + 36, tile_size + 36), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle(
        (14, 18, tile_size + 22, tile_size + 26),
        radius=26,
        fill=(0, 0, 0, 165),
    )
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=10))
    canvas.alpha_composite(shadow, (x - 18, y - 14))

    # Album cover cropped cleanly into a rounded digital UI card
    art = smart_cover(Image.open(cover_path).convert("RGBA"), tile_size, tile_size)
    mask = Image.new("L", (tile_size, tile_size), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        (0, 0, tile_size - 1, tile_size - 1), radius=22, fill=255
    )
    art.putalpha(mask)
    canvas.alpha_composite(art, (x, y))

    draw = ImageDraw.Draw(canvas)
    # Glowing hairline digital card border
    draw.rounded_rectangle(
        (x, y, x + tile_size - 1, y + tile_size - 1),
        radius=22,
        outline=(*accent, 220),
        width=3,
    )

    # Top-right `FLAC` digital file format badge on every album tile
    badge_w, badge_h = 82, 34
    bx0 = x + tile_size - badge_w - 12
    by0 = y + 12
    draw.rounded_rectangle(
        (bx0, by0, bx0 + badge_w, by0 + badge_h),
        radius=10,
        fill=(7, 12, 24, 232),
        outline=(*accent, 235),
        width=2,
    )
    f_flac = load_font(19, 850)
    fb = draw.textbbox((0, 0), "FLAC", font=f_flac)
    fw, fh = fb[2] - fb[0], fb[3] - fb[1]
    draw.text(
        (bx0 + (badge_w - fw) // 2 - fb[0], by0 + (badge_h - fh) // 2 - fb[1]),
        "FLAC",
        font=f_flac,
        fill=(248, 250, 252, 255),
    )

    # Optional clean digital caption below tile when space permits (`<= 3` tiles)
    if caption:
        f_cap = load_font(22, 750)
        cb = draw.textbbox((0, 0), caption, font=f_cap)
        cw = cb[2] - cb[0]
        cx = x + (tile_size - cw) // 2 - cb[0]
        cy = y + tile_size + 12
        draw.text((cx + 1, cy + 2), caption, font=f_cap, fill=(0, 0, 0, 210))
        draw.text((cx, cy), caption, font=f_cap, fill=(226, 232, 240, 250))


def compose_one_bundle(spec: dict[str, Any], bg_path: Path | None) -> Image.Image:
    """Composites a complete `1400 x 1400` Digital Download Bundle showcase image."""
    size = 1400
    accent = spec["accent"]
    accent_bright = spec["accent_bright"]
    badge_accent = spec["badge_accent"]

    # 1. Base Digital Audio Atmosphere Backdrop (AI waveform plate or fallback gradient)
    if bg_path and bg_path.is_file():
        bg = smart_cover(Image.open(bg_path).convert("RGBA"), size, size)
        # Slightly darken so foreground digital UI cards & text pass high-contrast AA+
        bg = ImageEnhance.Brightness(bg).enhance(0.56)
    else:
        bg = Image.new("RGBA", (size, size), (8, 13, 26, 255))
        glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        gdraw = ImageDraw.Draw(glow)
        gdraw.ellipse((120, 180, size - 120, size - 160), fill=(*accent, 75))
        glow = glow.filter(ImageFilter.GaussianBlur(radius=150))
        bg.alpha_composite(glow)

    # Subtle radial vignette around outer edges for crisp typography readability
    scrim = Image.new("RGBA", (size, size), (5, 9, 19, 108))
    bg.alpha_composite(scrim)

    # 2. TOP HIGH-CONTRAST "INSTANT DIGITAL DOWNLOAD" CLARITY HEADER (`y = 38..178`)
    ui = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(ui)

    hdr_x0, hdr_y0, hdr_x1, hdr_y1 = 56, 38, size - 56, 178
    draw.rounded_rectangle(
        (hdr_x0, hdr_y0, hdr_x1, hdr_y1),
        radius=30,
        fill=(7, 13, 27, 238),
        outline=(*badge_accent, 245),
        width=4,
    )

    # Left circular download-arrow badge inside header
    icon_cx, icon_cy = hdr_x0 + 74, (hdr_y0 + hdr_y1) // 2
    draw.ellipse(
        (icon_cx - 44, icon_cy - 44, icon_cx + 44, icon_cy + 44),
        fill=(*badge_accent, 48),
        outline=(*badge_accent, 255),
        width=3,
    )
    draw_download_icon(draw, icon_cx, icon_cy, 28, (255, 255, 255, 255))

    f_hdr_main = load_font(44, 850)
    f_hdr_sub = load_font(23, 800)
    draw.text(
        (hdr_x0 + 140, hdr_y0 + 22),
        "INSTANT DIGITAL DOWNLOAD",
        font=f_hdr_main,
        fill=(255, 255, 255, 255),
    )
    draw.text(
        (hdr_x0 + 142, hdr_y0 + 86),
        "DIGITAL AUDIO FILES ONLY  •  NO PHYSICAL CD OR VINYL",
        font=f_hdr_sub,
        fill=(110, 231, 183, 255) if badge_accent[1] > 160 else (*accent_bright, 255),
    )

    # Right pill in header (`".FLACVAULT"`)
    pill_x0, pill_y0, pill_x1, pill_y1 = hdr_x1 - 246, hdr_y0 + 34, hdr_x1 - 28, hdr_y1 - 34
    draw.rounded_rectangle(
        (pill_x0, pill_y0, pill_x1, pill_y1),
        radius=20,
        fill=(*badge_accent, 235),
    )
    f_pill = load_font(26, 850)
    ptxt = "LOSSLESS"
    pb = draw.textbbox((0, 0), ptxt, font=f_pill)
    pw, ph = pb[2] - pb[0], pb[3] - pb[1]
    draw.text(
        (pill_x0 + (pill_x1 - pill_x0 - pw) // 2 - pb[0], pill_y0 + (pill_y1 - pill_y0 - ph) // 2 - pb[1]),
        ptxt,
        font=f_pill,
        fill=(6, 12, 24, 255),
    )

    # 3. GLASSMORPHIC DIGITAL DOWNLOAD MANAGER WINDOW (`y = 204..962`)
    win_x0, win_y0, win_x1, win_y1 = 56, 204, size - 56, 962
    draw.rounded_rectangle(
        (win_x0, win_y0, win_x1, win_y1),
        radius=34,
        fill=(11, 18, 35, 196),
        outline=(148, 163, 184, 92),
        width=2,
    )
    # Window top chrome bar (`y = 204..266`)
    draw.line([(win_x0 + 24, win_y0 + 62), (win_x1 - 24, win_y0 + 62)], fill=(148, 163, 184, 64), width=2)
    for di, dcol in enumerate(((99, 102, 241), (56, 189, 248), (16, 185, 129))):
        dx = win_x0 + 36 + di * 24
        dy = win_y0 + 31
        draw.ellipse((dx - 7, dy - 7, dx + 7, dy + 7), fill=(*dcol, 230))

    f_bar = load_font(21, 750)
    draw.text(
        (win_x0 + 118, win_y0 + 18),
        "ENGINE ROOM RECORDS  •  DIGITAL VAULT ARCHIVE",
        font=f_bar,
        fill=(203, 213, 225, 235),
    )
    status_txt = "CLOUD DOWNLOAD READY"
    stb = draw.textbbox((0, 0), status_txt, font=f_bar)
    draw.text(
        (win_x1 - (stb[2] - stb[0]) - 36, win_y0 + 18),
        status_txt,
        font=f_bar,
        fill=(110, 231, 183, 245),
    )

    # Digital waveform spectrum bar along the bottom of the glass player window
    draw_waveform_bars(
        draw,
        win_x0 + 48,
        win_x1 - 48,
        win_y1 - 44,
        24,
        accent,
        accent_bright,
    )

    bg.alpha_composite(ui)

    # 4. ACTUAL CANONICAL ALBUM COVER TILES INSIDE THE DIGITAL WINDOW
    albums = spec["albums"]
    artist_slug = spec["artist_slug"]
    n_albums = len(albums)

    if n_albums == 5:
        # Clean 2-row digital grid: 3 tiles on top row, 2 tiles centered on bottom row
        tile = 278
        gap_x = 48
        top_total_w = 3 * tile + 2 * gap_x
        top_start_x = (size - top_total_w) // 2
        top_y = win_y0 + 84
        for i in range(3):
            a_slug, _ = albums[i]
            cov = ERR_ARTISTS_ROOT / artist_slug / a_slug / "album-art.jpg"
            paste_digital_album_tile(
                bg, cov, "", top_start_x + i * (tile + gap_x), top_y, tile, accent
            )

        bot_total_w = 2 * tile + gap_x
        bot_start_x = (size - bot_total_w) // 2
        bot_y = top_y + tile + 30
        for j in range(2):
            a_slug, _ = albums[3 + j]
            cov = ERR_ARTISTS_ROOT / artist_slug / a_slug / "album-art.jpg"
            paste_digital_album_tile(
                bg, cov, "", bot_start_x + j * (tile + gap_x), bot_y, tile, accent
            )

    elif n_albums == 3:
        tile = 356
        gap_x = 40
        row_w = 3 * tile + 2 * gap_x
        start_x = (size - row_w) // 2
        ty = win_y0 + 148
        for i, (a_slug, cap) in enumerate(albums):
            cov = ERR_ARTISTS_ROOT / artist_slug / a_slug / "album-art.jpg"
            paste_digital_album_tile(
                bg, cov, cap, start_x + i * (tile + gap_x), ty, tile, accent
            )

    else:
        # 2-album complete rock opera layout
        tile = 452
        gap_x = 68
        row_w = 2 * tile + gap_x
        start_x = (size - row_w) // 2
        ty = win_y0 + 104
        for i, (a_slug, cap) in enumerate(albums):
            cov = ERR_ARTISTS_ROOT / artist_slug / a_slug / "album-art.jpg"
            paste_digital_album_tile(
                bg, cov, cap, start_x + i * (tile + gap_x), ty, tile, accent
            )

    # 5. LOWER BAND EMBLEM, BUNDLE TITLE & 3 DIGITAL FILE PAYLOAD CHIPS (`y = 984..1362`)
    footer_layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    fdraw = ImageDraw.Draw(footer_layer)

    fdraw.rounded_rectangle(
        (56, 986, size - 56, 1362),
        radius=32,
        fill=(7, 12, 24, 228),
        outline=(*accent, 175),
        width=3,
    )
    bg.alpha_composite(footer_layer)
    draw2 = ImageDraw.Draw(bg)

    # Band logo emblem + artist kicker row
    logo_file = LOGOS_DIR / f"{artist_slug}.png"
    kicker_y = 1012
    if logo_file.is_file():
        em = fit_inside(Image.open(logo_file).convert("RGBA"), 78, 62)
        f_artist = load_font(30, 850)
        ab = draw2.textbbox((0, 0), spec["artist_label"], font=f_artist)
        aw, ah = ab[2] - ab[0], ab[3] - ab[1]
        lock_w = em.width + 18 + aw
        lx = (size - lock_w) // 2
        bg.alpha_composite(em, (lx, kicker_y))
        draw2 = ImageDraw.Draw(bg)
        draw2.text(
            (lx + em.width + 18, kicker_y + (em.height - ah) // 2 - ab[1]),
            spec["artist_label"],
            font=f_artist,
            fill=(*accent_bright, 255),
        )
        title_y = kicker_y + em.height + 16
    else:
        title_y = 1040

    # Main bundle title
    t_str = spec["title_line"]
    t_font_sz = 52 if len(t_str) <= 30 else 46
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
    f_sub = load_font(26, 750)
    sb = draw2.textbbox((0, 0), sub_str, font=f_sub)
    sw, sh = sb[2] - sb[0], sb[3] - sb[1]
    sub_y = title_y + th + 16
    draw2.text(
        ((size - sw) // 2 - sb[0], sub_y - sb[1]),
        sub_str,
        font=f_sub,
        fill=(203, 213, 225, 245),
    )

    # Bottom 3 Digital File Payload Chips
    chips = [
        "LOSSLESS FLAC FILES",
        "DIGITAL LYRIC BOOKLETS",
        "4K DIGITAL COVER ART",
    ]
    f_chip = load_font(22, 800)
    chip_h = 54
    chip_gap = 20
    chip_widths = []
    for ch in chips:
        cb = draw2.textbbox((0, 0), ch, font=f_chip)
        chip_widths.append((cb[2] - cb[0]) + 52)
    total_chips_w = sum(chip_widths) + chip_gap * (len(chips) - 1)
    cx_cursor = (size - total_chips_w) // 2
    cy0 = 1278

    for ch, cw in zip(chips, chip_widths):
        draw2.rounded_rectangle(
            (cx_cursor, cy0, cx_cursor + cw, cy0 + chip_h),
            radius=16,
            fill=(15, 23, 42, 245),
            outline=(*accent, 210),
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
