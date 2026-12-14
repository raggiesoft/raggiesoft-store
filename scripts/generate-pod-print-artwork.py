#!/usr/bin/env python3
"""
@license MIT
================================================================================
READ-ALONG TEACHING OVERVIEW: subdomains/store/scripts/generate-pod-print-artwork.py
Property: https://store.raggiesoft.com (Fourthwall POD Print-Ready Art Generator)
================================================================================
WHAT THIS FILE IS:
  A 100% deterministic, zero-AI-token Python + Pillow (`PIL`) print-production
  compositor that generates high-resolution, print-ready PNG files inside
  `~/Developer/ai-staging/fourthwall-print-art/` (never committed to Git) for
  Fourthwall's Platform Open API (`POST /open-api/v1.0/products` `type: "design"`).

WHY PRINT-READY ARTWORK DIFFERS FROM WEBSITE PREVIEW CARDS:
  - Website preview mockups (`preview-mockups/*.jpg`) show a photo of a T-shirt
    or mug on a dark studio background.
  - Fourthwall's Print-on-Demand factory & backend 3D mockup renderer need ONLY
    the raw print layer itself at exact physical print dimensions and DPI:
      1. Comfort Colors 1717 Heavyweight T-Shirt (`pro_8be1acca2fe7403f89`,
         region `front_large`): `2250 x 2700` px RGBA transparent PNG (15" x 18"
         @ 150 DPI). Transparent pixels let the garment-dyed cotton (`Pepper`,
         `Black`, `True Navy`) show through cleanly!
      2. Extended Studio Desk Mat 15.5" x 31.5" (`pro_a0e4db25108747b496`,
         region `default`): `4960 x 2598` px RGB full-bleed PNG matching the
         exact `9921:5196` (`1.90935:1`) sublimation aspect ratio with stitched-
         edge safe margins.
      3. Black Glossy Ceramic Mug (`pro_dWMJDO04TgWcXKGQohVnHw`, region `default`):
         `2250 x 925` px RGBA transparent PNG wrap (7.5" x 3.083" @ 300 DPI)
         placing balanced emblems on both the left and right faces of the mug.
      4. Contour Die-Cut Vinyl Stickers (`pro_Lb6UCK4GSZG78aY5iN4cFQ`, region
         `front`): `1200 x 1200` px RGBA transparent PNG (2x supersampled over
         the 600x600 minimum for razor-sharp contour die-cutting).
================================================================================
"""

from __future__ import annotations

from collections import deque
import importlib.util
import math
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

# ------------------------------------------------------------------------------
# 1. WORKSPACE PATHS & SHARED BOUTIQUE SPECIFICATIONS
# ------------------------------------------------------------------------------
# Resolve workspace directories relative to this script's location so the script
# works identically regardless of the current working directory.
SCRIPT_DIR = Path(__file__).resolve().parent
STORE_ROOT = SCRIPT_DIR.parent
SERVERS_ROOT = STORE_ROOT.parent.parent.parent
DEVELOPER_ROOT = SERVERS_ROOT.parent
ASSETS_ROOT = SERVERS_ROOT / "raggiesoft-assets"
OUT_PRINT_DIR = DEVELOPER_ROOT / "ai-staging" / "fourthwall-print-art"

# Dynamically load `BOUTIQUE_SPECS` and font/cover helpers from our sibling
# `generate-preview-mockups.py` module so there is a single source of truth for
# every brand's official logo path, hero artwork path, and accent color.
_MOCKUP_SPEC = importlib.util.spec_from_file_location(
    "generate_preview_mockups", SCRIPT_DIR / "generate-preview-mockups.py"
)
assert _MOCKUP_SPEC and _MOCKUP_SPEC.loader
_GPM = importlib.util.module_from_spec(_MOCKUP_SPEC)
_MOCKUP_SPEC.loader.exec_module(_GPM)

BOUTIQUE_SPECS: list[dict[str, Any]] = _GPM.BOUTIQUE_SPECS
load_font = _GPM.load_font
smart_cover = _GPM.smart_cover
fit_inside = _GPM.fit_inside
crop_to_alpha = _GPM.crop_to_alpha


# ------------------------------------------------------------------------------
# 2. HIGH-RESOLUTION FOREGROUND EMBLEM EXTRACTION (UP TO 2048 PX)
# ------------------------------------------------------------------------------
def load_highres_keyed_emblem(logo_path: Path, threshold: int = 38, force_dark_key: bool = False) -> Image.Image:
    """
    Loads a boutique logo at up to `1600px` native resolution and removes any
    opaque outer rectangular black/white background via perimeter flood-fill
    (Breadth-First Search from all 4 outer edges) while preserving interior art.
    """
    im = Image.open(logo_path).convert("RGBA")
    alpha_min, _ = im.getchannel("A").getextrema()
    if alpha_min < 16 and not force_dark_key:
        # Already has a real alpha channel — simply trim empty outer margins!
        return crop_to_alpha(im, pad=16)

    max_dim = 1400
    scale = min(1.0, max_dim / max(im.width, im.height))
    nw = max(128, int(round(im.width * scale)))
    nh = max(128, int(round(im.height * scale)))
    work = im.resize((nw, nh), Image.Resampling.LANCZOS)
    px = work.load()

    if force_dark_key:
        # Remove residual dark navy vignette arc touching top edge on hybrid-alpha logos
        orig_alpha = work.getchannel("A")
        apx = orig_alpha.load()
        visited = bytearray(nw * nh)
        q: deque[tuple[int, int]] = deque()

        def is_dark_navy(x: int, y: int) -> bool:
            r, g, b, a = px[x, y]
            if a < 20:
                return True
            # Dark slate-navy background (`r<=82, g<=102, b<=128`) while preserving warm gold/teal/book
            return r <= 82 and g <= 102 and b <= 128 and (b >= g >= r)

        for x in range(nw):
            for y in (0, nh - 1):
                idx = y * nw + x
                if not visited[idx] and is_dark_navy(x, y):
                    visited[idx] = 1
                    q.append((x, y))
        for y in range(nh):
            for x in (0, nw - 1):
                idx = y * nw + x
                if not visited[idx] and is_dark_navy(x, y):
                    visited[idx] = 1
                    q.append((x, y))

        while q:
            cx, cy = q.popleft()
            apx[cx, cy] = 0
            for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                if 0 <= nx < nw and 0 <= ny < nh:
                    nidx = ny * nw + nx
                    if not visited[nidx] and is_dark_navy(nx, ny):
                        visited[nidx] = 1
                        q.append((nx, ny))

        smooth = orig_alpha.filter(ImageFilter.MinFilter(3)).filter(
            ImageFilter.GaussianBlur(radius=1.1)
        )
        work.putalpha(smooth)
        return crop_to_alpha(work, pad=16)

    # Sample the 4 corners to measure the outer backdrop color
    corners = [px[0, 0], px[nw - 1, 0], px[0, nh - 1], px[nw - 1, nh - 1]]
    bg_r = sum(c[0] for c in corners) / 4.0
    bg_g = sum(c[1] for c in corners) / 4.0
    bg_b = sum(c[2] for c in corners) / 4.0
    is_light_bg = (bg_r + bg_g + bg_b) / 3.0 > 225
    is_dark_bg = max(bg_r, bg_g, bg_b) <= 68

    if not (is_light_bg or is_dark_bg):
        # Full-bleed illustrated tile — frame cleanly inside a rounded shield!
        side = min(nw, nh)
        sq = smart_cover(work, side, side)
        mask = Image.new("L", (side, side), 0)
        ImageDraw.Draw(mask).rounded_rectangle(
            (8, 8, side - 9, side - 9), radius=side // 5, fill=255
        )
        sq.putalpha(mask)
        return sq

    def matches_bg(x: int, y: int) -> bool:
        r, g, b, _ = px[x, y]
        dist = math.sqrt((r - bg_r) ** 2 + (g - bg_g) ** 2 + (b - bg_b) ** 2)
        if is_dark_bg:
            return dist <= threshold and max(r, g, b) <= 74
        return dist <= threshold and min(r, g, b) >= 208

    visited = bytearray(nw * nh)
    fg_mask = Image.new("L", (nw, nh), 255)
    mpx = fg_mask.load()
    q: deque[tuple[int, int]] = deque()

    # Seed the BFS queue along all 4 outer borders of the image
    for x in range(nw):
        for y in (0, nh - 1):
            idx = y * nw + x
            if not visited[idx] and matches_bg(x, y):
                visited[idx] = 1
                q.append((x, y))
    for y in range(nh):
        for x in (0, nw - 1):
            idx = y * nw + x
            if not visited[idx] and matches_bg(x, y):
                visited[idx] = 1
                q.append((x, y))

    while q:
        cx, cy = q.popleft()
        mpx[cx, cy] = 0
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < nw and 0 <= ny < nh:
                nidx = ny * nw + nx
                if not visited[nidx] and matches_bg(nx, ny):
                    visited[nidx] = 1
                    q.append((nx, ny))

    # Feather the keyed edge by 1.2px so DTG garment printing has zero jagged steps
    smooth = fg_mask.filter(ImageFilter.MinFilter(3)).filter(
        ImageFilter.GaussianBlur(radius=1.2)
    )
    work.putalpha(smooth)
    return crop_to_alpha(work, pad=16)


def synthesize_highres_crest(
    monogram: str,
    boutique_name: str,
    accent: tuple[int, int, int],
    cover_path: Path | None = None,
) -> Image.Image:
    """
    Synthesizes a razor-sharp `1400 x 1400` vector-clean crest emblem for worlds
    that use book cover art + official monogram (`Cedar Run`, `Project: KNOX`,
    `Runebreaker`, `StoreTrainer`).
    """
    size = 1400
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(out)

    # Outer metallic/accent shield border
    draw.rounded_rectangle(
        (48, 48, size - 49, size - 49),
        radius=280,
        fill=(11, 17, 32, 255),
        outline=(*accent, 255),
        width=26,
    )

    if cover_path and cover_path.is_file():
        inner = size - 176
        art = smart_cover(Image.open(cover_path).convert("RGBA"), inner, inner)
        art = ImageEnhance.Brightness(art).enhance(0.58)
        art = ImageEnhance.Contrast(art).enhance(1.12)
        mask = Image.new("L", (inner, inner), 0)
        ImageDraw.Draw(mask).rounded_rectangle(
            (0, 0, inner - 1, inner - 1), radius=225, fill=242
        )
        art.putalpha(mask)
        out.alpha_composite(art, (88, 88))

    # Inner hairline accent ring
    draw.rounded_rectangle(
        (104, 104, size - 105, size - 105),
        radius=215,
        outline=(*accent, 190),
        width=9,
    )

    # Crisp centered monogram + subtle property ribbon underneath
    f_big = load_font(390 if len(monogram) <= 3 else 300, 850)
    bbox = draw.textbbox((0, 0), monogram, font=f_big)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    tx = (size - tw) // 2 - bbox[0]
    ty = (size - th) // 2 - bbox[1] - 45
    draw.text((tx + 10, ty + 12), monogram, font=f_big, fill=(0, 0, 0, 225))
    draw.text((tx, ty), monogram, font=f_big, fill=(255, 255, 255, 255))

    short_label = boutique_name.upper().replace("RAGGIESOFT ", "")[:24]
    f_sub = load_font(62, 800)
    sb = draw.textbbox((0, 0), short_label, font=f_sub)
    sw = sb[2] - sb[0]
    sx = (size - sw) // 2 - sb[0]
    sy = ty + th + 68
    draw.text((sx + 4, sy + 5), short_label, font=f_sub, fill=(0, 0, 0, 225))
    draw.text((sx, sy), short_label, font=f_sub, fill=(*accent, 255))

    return crop_to_alpha(out, pad=16)


# ------------------------------------------------------------------------------
# 3. FOUR PRINT-READY ARTWORK COMPOSITORS (EXACT FOURTHWALL PIXEL TEMPLATES)
# ------------------------------------------------------------------------------
def build_tee_front_png(
    emblem: Image.Image,
    boutique_name: str,
    accent: tuple[int, int, int],
) -> Image.Image:
    """
    Renders a `2250 x 2700` RGBA transparent DTG front print (`15" x 18"` @ 150 DPI)
    for Comfort Colors 1717 (`pro_8be1acca2fe7403f89`, region `front_large`).
    Places the graphic cleanly in the upper-chest visual center (`y = 210..1860`)
    so it never droops toward the waist.
    """
    w, h = 2250, 2700
    canvas = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)

    # Scale emblem cleanly to max `1580 x 1360` inside upper chest
    scaled = fit_inside(emblem, 1580, 1360)
    ex = (w - scaled.width) // 2
    ey = 210
    canvas.alpha_composite(scaled, (ex, ey))

    # Render crisp vector nameplate + accent rule below the emblem for dark tees
    title_upper = boutique_name.upper()
    font_size = 112 if len(title_upper) <= 18 else (90 if len(title_upper) <= 24 else 74)
    f_title = load_font(font_size, 850)
    tb = draw.textbbox((0, 0), title_upper, font=f_title)
    tw, th = tb[2] - tb[0], tb[3] - tb[1]
    tx = (w - tw) // 2 - tb[0]
    ty = ey + scaled.height + 95

    # Subtle accent divider bar above title
    bar_w = min(680, max(320, tw // 2))
    draw.rounded_rectangle(
        ((w - bar_w) // 2, ty - 42, (w + bar_w) // 2, ty - 28),
        radius=7,
        fill=(*accent, 255),
    )

    draw.text((tx + 5, ty + 6), title_upper, font=f_title, fill=(0, 0, 0, 200))
    draw.text((tx, ty), title_upper, font=f_title, fill=(248, 250, 252, 255))

    sub_text = "OFFICIAL RAGGIESOFT EDITION"
    f_sub = load_font(44, 750)
    sb = draw.textbbox((0, 0), sub_text, font=f_sub)
    sw = sb[2] - sb[0]
    sx = (w - sw) // 2 - sb[0]
    sy = ty + th + 36
    draw.text((sx, sy), sub_text, font=f_sub, fill=(*accent, 245))

    return canvas


def build_desk_mat_png(
    hero_path: Path,
    emblem: Image.Image,
    boutique_name: str,
    accent: tuple[int, int, int],
) -> Image.Image:
    """
    Renders a `4960 x 2598` RGB full-bleed panoramic sublimation print matching
    Fourthwall's `Desk Mat 15.5" x 31.5"` (`pro_a0e4db25108747b496`, `9921 x 5196`
    aspect ratio = `1.90916:1`) with generous `180px` stitched-edge safe inset.
    """
    w, h = 4960, 2598
    hero = Image.open(hero_path).convert("RGBA")
    bg = smart_cover(hero, w, h)
    bg = ImageEnhance.Contrast(bg).enhance(1.06)

    # Subtle corner vignette in bottom-right so the official crest badge reads crisply
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    odraw = ImageDraw.Draw(overlay)
    odraw.rounded_rectangle(
        (w - 1640, h - 470, w - 210, h - 195),
        radius=64,
        fill=(8, 13, 25, 212),
        outline=(*accent, 215),
        width=6,
    )
    bg.alpha_composite(overlay)

    # Place crisp emblem + boutique nameplate inside the bottom-right stitched safe zone
    mini = fit_inside(emblem, 210, 195)
    mx = w - 1595
    my = h - 430 + (195 - mini.height) // 2
    bg.alpha_composite(mini, (mx, my))

    draw = ImageDraw.Draw(bg)
    title_str = boutique_name.upper()
    t_size = 54 if len(title_str) <= 22 else 44
    f_title = load_font(t_size, 850)
    f_kicker = load_font(30, 750)

    tx = mx + mini.width + 36
    ty = h - 402
    draw.text((tx, ty), "OFFICIAL STUDIO DESK EDITION", font=f_kicker, fill=(*accent, 255))
    draw.text((tx, ty + 46), title_str[:30], font=f_title, fill=(248, 250, 252, 255))

    return bg.convert("RGB")


def build_ceramic_mug_png(
    emblem: Image.Image,
    boutique_name: str,
    accent: tuple[int, int, int],
) -> Image.Image:
    """
    Renders a `2250 x 925` RGBA transparent sublimation wrap (`7.5" x 3.083"`
    @ 300 DPI) for Fourthwall's `Black Glossy Mug` (`pro_dWMJDO04TgWcXKGQohVnHw`).
    Places matching high-contrast emblem + nameplate lockups on both the left
    (`x ~ 540`) and right (`x ~ 1710`) halves so the mug displays beautifully
    for both left- and right-handed drinkers.
    """
    w, h = 2250, 925
    canvas = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)

    em_scaled = fit_inside(emblem, 520, 520)
    title_upper = boutique_name.upper()
    f_size = 52 if len(title_upper) <= 20 else 40
    f_title = load_font(f_size, 850)
    f_sub = load_font(26, 750)

    tb = draw.textbbox((0, 0), title_upper, font=f_title)
    tw, th = tb[2] - tb[0], tb[3] - tb[1]
    sub_str = "OFFICIAL RAGGIESOFT EDITION"
    sb = draw.textbbox((0, 0), sub_str, font=f_sub)
    sw = sb[2] - sb[0]

    for center_x in (545, w - 545):
        ex = center_x - em_scaled.width // 2
        ey = 95
        canvas.alpha_composite(em_scaled, (ex, ey))

        tx = center_x - tw // 2 - tb[0]
        ty = ey + em_scaled.height + 42
        draw.text((tx, ty), title_upper, font=f_title, fill=(248, 250, 252, 255))

        sx = center_x - sw // 2 - sb[0]
        sy = ty + th + 18
        draw.text((sx, sy), sub_str, font=f_sub, fill=(*accent, 255))

    return canvas


def build_diecut_sticker_png(emblem: Image.Image) -> Image.Image:
    """
    Renders a `1200 x 1200` RGBA transparent contour-ready emblem (`2x` Fourthwall's
    `600 x 600` spec for `Die-Cut Stickers` `pro_Lb6UCK4GSZG78aY5iN4cFQ`, region `front`)
    with generous `96px` outer die-cut bleed padding so Fourthwall's contour cutter
    never clips edge details.
    """
    side = 1200
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    scaled = fit_inside(emblem, side - 192, side - 192)
    ox = (side - scaled.width) // 2
    oy = (side - scaled.height) // 2
    canvas.alpha_composite(scaled, (ox, oy))
    return canvas


def main() -> int:
    OUT_PRINT_DIR.mkdir(parents=True, exist_ok=True)
    generated = 0

    for spec in BOUTIQUE_SPECS:
        slug = spec["slug"]
        name = spec["name"]
        accent = spec["accent"]
        hero_path = ASSETS_ROOT / spec["hero"]

        if "logo" in spec and (ASSETS_ROOT / spec["logo"]).is_file():
            emblem = load_highres_keyed_emblem(
                ASSETS_ROOT / spec["logo"],
                force_dark_key=(slug == "story-crossroads"),
            )
        else:
            cov = ASSETS_ROOT / spec["cover"] if "cover" in spec else None
            emblem = synthesize_highres_crest(
                spec.get("monogram", slug[:2].upper()), name, accent, cov
            )

        tee_png = build_tee_front_png(emblem, name, accent)
        tee_png.save(OUT_PRINT_DIR / f"{slug}-tee-front.png", format="PNG", compress_level=4)

        mat_png = build_desk_mat_png(hero_path, emblem, name, accent)
        mat_png.save(OUT_PRINT_DIR / f"{slug}-desk-mat.png", format="PNG", compress_level=4)

        mug_png = build_ceramic_mug_png(emblem, name, accent)
        mug_png.save(OUT_PRINT_DIR / f"{slug}-mug-wrap.png", format="PNG", compress_level=4)

        sticker_png = build_diecut_sticker_png(emblem)
        sticker_png.save(OUT_PRINT_DIR / f"{slug}-sticker.png", format="PNG", compress_level=4)

        generated += 4

    print(
        f"✅ [store.raggiesoft.com] Generated {generated} print-ready POD PNGs across all 17 boutiques in {OUT_PRINT_DIR}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
