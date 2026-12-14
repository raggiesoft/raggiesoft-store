#!/usr/bin/env python3
"""
@license MIT
================================================================================
READ-ALONG TEACHING OVERVIEW: subdomains/store/scripts/generate-preview-mockups.py
Property: https://store.raggiesoft.com (RaggieSoft Multi-Boutique Storefront)
================================================================================
WHAT THIS FILE IS:
  A 100% deterministic, zero-AI-token Python + Pillow (`PIL`) graphics compositor
  that prepares two visual asset suites inside `raggiesoft-assets/raggiesoft-store/`:

    1. `images/boutique-logos/<slug>.png` (17 transparent header emblems):
       Extracts clean transparent foreground emblems for all 8 Engine Room Records
       bands, Engine Room Records itself, The Silver Gauntlet of Aethel, Ocean View
       Archives, Story Crossroads, Cedar Run, Project: KNOX, Runebreaker,
       StoreTrainer, and RaggieSoft so each sub-store header looks like an
       authentic standalone boutique website!

    2. `images/preview-mockups/<slug>-{tee,mousepad,case,sticker}.jpg` (68 cards):
       Composites realistic `1200x1200` studio-lit Print-on-Demand preview cards
       (Comfort Colors 1717 Crew Tee, Stitched Widescreen Desk Mousepad, Clear
       Hardware Shell iPhone Case, and Die-Cut Vinyl Sticker) using real artwork
       from `raggiesoft-assets/` so `?preview=1` showcases the full physical +
       digital catalog before we push real items to Fourthwall's Open API!
================================================================================
"""

from __future__ import annotations

from collections import deque
import math
import os
from pathlib import Path
from typing import Any

from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageFont

SCRIPT_DIR = Path(__file__).resolve().parent
STORE_ROOT = SCRIPT_DIR.parent
SERVERS_ROOT = STORE_ROOT.parent.parent.parent
ASSETS_ROOT = SERVERS_ROOT / "raggiesoft-assets"
OUT_LOGOS_DIR = ASSETS_ROOT / "raggiesoft-store" / "images" / "boutique-logos"
OUT_MOCKUPS_DIR = ASSETS_ROOT / "raggiesoft-store" / "images" / "preview-mockups"

_FONT_CACHE: dict[tuple[int, int], ImageFont.FreeTypeFont] = {}


def load_font(size: int, weight: int = 700) -> ImageFont.FreeTypeFont:
    """Loads a crisp system sans-serif font across macOS, Windows 11, and Linux."""
    key = (size, weight)
    if key in _FONT_CACHE:
        return _FONT_CACHE[key]

    mac_sf = Path("/System/Library/Fonts/SFNS.ttf")
    if mac_sf.exists():
        font = ImageFont.truetype(str(mac_sf), size)
        try:
            opt = max(17, min(96, size))
            font.set_variation_by_axes([100, opt, 400, weight])
        except Exception:
            pass
        _FONT_CACHE[key] = font
        return font

    win_fonts = Path(os.environ.get("WINDIR", r"C:\Windows")) / "Fonts"
    for cand in (
        win_fonts / ("segoeuib.ttf" if weight >= 650 else "segoeui.ttf"),
        Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
    ):
        if cand.exists():
            font = ImageFont.truetype(str(cand), size)
            _FONT_CACHE[key] = font
            return font

    fallback = ImageFont.load_default(size=size)
    _FONT_CACHE[key] = fallback  # type: ignore[assignment]
    return fallback  # type: ignore[return-value]


def crop_to_alpha(im: Image.Image, pad: int = 12) -> Image.Image:
    """Trims transparent borders and centers the foreground with uniform padding."""
    alpha_mask = im.getchannel("A").point(lambda a: 255 if a > 18 else 0)
    bbox = alpha_mask.getbbox()
    if not bbox:
        return im
    cropped = im.crop(bbox)
    w, h = cropped.size
    out = Image.new("RGBA", (w + pad * 2, h + pad * 2), (0, 0, 0, 0))
    out.alpha_composite(cropped, (pad, pad))
    return out


def load_keyed_emblem(logo_path: Path, threshold: int = 38) -> Image.Image:
    """
    Loads a logo PNG/JPG and strips solid dark/white outer rectangular backgrounds
    via perimeter Breadth-First Search (BFS) flood-fill while preserving interior art.
    """
    im = Image.open(logo_path).convert("RGBA")
    alpha_min, _ = im.getchannel("A").getextrema()
    if alpha_min < 16:
        return crop_to_alpha(im, pad=10)

    # Resize down to max 640px along longest edge for fast, crisp flood-fill keying
    max_dim = 640
    scale = min(1.0, max_dim / max(im.width, im.height))
    nw = max(64, int(round(im.width * scale)))
    nh = max(64, int(round(im.height * scale)))
    work = im.resize((nw, nh), Image.Resampling.LANCZOS)
    px = work.load()

    corners = [px[0, 0], px[nw - 1, 0], px[0, nh - 1], px[nw - 1, nh - 1]]
    bg_r = sum(c[0] for c in corners) / 4.0
    bg_g = sum(c[1] for c in corners) / 4.0
    bg_b = sum(c[2] for c in corners) / 4.0
    is_light_bg = (bg_r + bg_g + bg_b) / 3.0 > 225
    is_dark_bg = max(bg_r, bg_g, bg_b) <= 68

    if not (is_light_bg or is_dark_bg):
        # Rich photographic tile — round its corners into a sleek crest seal!
        side = min(nw, nh)
        sq = smart_cover(work, side, side)
        mask = Image.new("L", (side, side), 0)
        ImageDraw.Draw(mask).rounded_rectangle((4, 4, side - 5, side - 5), radius=side // 5, fill=255)
        sq.putalpha(mask)
        return sq

    def matches_bg(x: int, y: int) -> bool:
        r, g, b, _ = px[x, y]
        dist = math.sqrt((r - bg_r) ** 2 + (g - bg_g) ** 2 + (b - bg_b) ** 2)
        if is_dark_bg:
            return dist <= threshold and max(r, g, b) <= 72
        return dist <= threshold and min(r, g, b) >= 210

    visited = bytearray(nw * nh)
    fg_mask = Image.new("L", (nw, nh), 255)
    mpx = fg_mask.load()
    q: deque[tuple[int, int]] = deque()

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

    smooth = fg_mask.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(radius=1.0))
    work.putalpha(smooth)
    return crop_to_alpha(work, pad=10)


def synthesize_crest_badge(
    monogram: str,
    accent: tuple[int, int, int],
    cover_path: Path | None = None,
) -> Image.Image:
    """Builds a high-contrast transparent emblem crest for worlds without a standalone PNG logo."""
    size = 420
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(out)

    # Outer glowing shield ring
    draw.rounded_rectangle(
        (16, 16, size - 17, size - 17),
        radius=88,
        fill=(11, 17, 32, 245),
        outline=(*accent, 235),
        width=8,
    )

    if cover_path and cover_path.is_file():
        art = smart_cover(Image.open(cover_path).convert("RGBA"), size - 56, size - 56)
        art = ImageEnhance.Brightness(art).enhance(0.52)
        mask = Image.new("L", (size - 56, size - 56), 0)
        ImageDraw.Draw(mask).rounded_rectangle(
            (0, 0, size - 57, size - 57), radius=70, fill=230
        )
        art.putalpha(mask)
        out.alpha_composite(art, (28, 28))

    # Inner accent rim + bold monogram
    draw.rounded_rectangle(
        (32, 32, size - 33, size - 33),
        radius=72,
        outline=(*accent, 170),
        width=3,
    )
    f_big = load_font(124 if len(monogram) <= 3 else 96, 850)
    bbox = draw.textbbox((0, 0), monogram, font=f_big)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    tx = (size - tw) // 2 - bbox[0]
    ty = (size - th) // 2 - bbox[1]
    # Soft dark text shadow for legibility over cover art
    draw.text((tx + 3, ty + 4), monogram, font=f_big, fill=(0, 0, 0, 210))
    draw.text((tx, ty), monogram, font=f_big, fill=(255, 255, 255, 255))
    return crop_to_alpha(out, pad=6)


def smart_cover(im: Image.Image, target_w: int, target_h: int) -> Image.Image:
    """Uniform `object-fit: cover` resize + center crop."""
    sw, sh = im.size
    scale = max(target_w / sw, target_h / sh)
    nw = max(target_w, int(round(sw * scale)))
    nh = max(target_h, int(round(sh * scale)))
    resized = im.resize((nw, nh), Image.Resampling.LANCZOS)
    left = (nw - target_w) // 2
    top = int(round((nh - target_h) * 0.22))
    return resized.crop((left, top, left + target_w, top + target_h))


def fit_inside(im: Image.Image, max_w: int, max_h: int) -> Image.Image:
    """Uniform `object-fit: contain` resize preserving aspect ratio."""
    sw, sh = im.size
    scale = min(max_w / max(1, sw), max_h / max(1, sh))
    nw = max(1, int(round(sw * scale)))
    nh = max(1, int(round(sh * scale)))
    return im.resize((nw, nh), Image.Resampling.LANCZOS)


def make_studio_backdrop(accent: tuple[int, int, int], size: int = 1200) -> Image.Image:
    """Renders a dark studio photography backdrop with a subtle colored key-light halo."""
    bg = Image.new("RGBA", (size, size), (9, 13, 24, 255))
    glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    gdraw = ImageDraw.Draw(glow)
    gdraw.ellipse((180, 140, size - 180, size - 180), fill=(*accent, 64))
    glow = glow.filter(ImageFilter.GaussianBlur(radius=135))
    bg.alpha_composite(glow)

    # Subtle floor horizon shadow
    floor = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(floor).ellipse((200, 960, size - 200, 1110), fill=(0, 0, 0, 130))
    floor = floor.filter(ImageFilter.GaussianBlur(radius=32))
    bg.alpha_composite(floor)
    return bg


def stamp_mockup_corner_label(
    canvas: Image.Image,
    category_tag: str,
    boutique_name: str,
    accent: tuple[int, int, int],
) -> None:
    """Adds a clean studio catalog pill in the bottom-left corner of each preview mockup."""
    draw = ImageDraw.Draw(canvas)
    f_small = load_font(22, 750)
    label = f"{boutique_name.upper()}  •  {category_tag.upper()}"
    bbox = draw.textbbox((0, 0), label, font=f_small)
    tw = min(1080, bbox[2] - bbox[0])
    pill_w = tw + 44
    px0, py0 = 44, 1112
    draw.rounded_rectangle(
        (px0, py0, px0 + pill_w, py0 + 48),
        radius=24,
        fill=(7, 11, 20, 218),
        outline=(*accent, 165),
        width=2,
    )
    draw.text((px0 + 22, py0 + 11), label[:62], font=f_small, fill=(241, 245, 249, 245))


def render_tee_mockup(
    emblem: Image.Image,
    boutique_name: str,
    accent: tuple[int, int, int],
) -> Image.Image:
    """Renders a garment-dyed dark charcoal Comfort Colors 1717 Crew Tee studio mockup."""
    canvas = make_studio_backdrop(accent)

    # T-shirt silhouette polygon (shoulders, short sleeves, relaxed torso)
    tee_layer = Image.new("RGBA", (1200, 1200), (0, 0, 0, 0))
    tdraw = ImageDraw.Draw(tee_layer)
    body_pts = [
        (435, 195),  # left collar outer
        (260, 248),  # left shoulder
        (135, 435),  # left sleeve top outer
        (248, 515),  # left sleeve cuff bottom
        (318, 428),  # left armpit
        (312, 1020), # left hem
        (888, 1020), # right hem
        (882, 428),  # right armpit
        (952, 515),  # right sleeve cuff bottom
        (1065, 435), # right sleeve top outer
        (940, 248),  # right shoulder
        (765, 195),  # right collar outer
    ]

    # Drop shadow behind garment
    shadow = Image.new("RGBA", (1200, 1200), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).polygon([(x, y + 22) for x, y in body_pts], fill=(0, 0, 0, 175))
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=28))
    canvas.alpha_composite(shadow)

    # Garment-dyed charcoal cotton fill (`#1c2029`) + subtle stitched outline
    tdraw.polygon(body_pts, fill=(26, 30, 39, 255), outline=(58, 66, 82, 255))

    # Crew-neck ribbed collar cutout + inner neck tape + woven tag
    tdraw.pieslice((435, 145, 765, 285), start=0, end=180, fill=(16, 19, 26, 255), outline=(48, 56, 72, 255), width=10)
    tdraw.rounded_rectangle((566, 206, 634, 242), radius=5, fill=(13, 17, 27, 255), outline=(*accent, 180), width=2)

    # Soft studio highlight across upper chest
    highlight = Image.new("RGBA", (1200, 1200), (0, 0, 0, 0))
    ImageDraw.Draw(highlight).ellipse((360, 270, 840, 740), fill=(255, 255, 255, 16))
    highlight = highlight.filter(ImageFilter.GaussianBlur(radius=45))
    tee_layer = Image.alpha_composite(tee_layer, highlight)
    canvas.alpha_composite(tee_layer)

    # Screen-printed graphic centered across chest
    chest_art = fit_inside(emblem, 370, 350)
    ax = (1200 - chest_art.width) // 2
    ay = 375 + (340 - chest_art.height) // 2
    canvas.alpha_composite(chest_art, (ax, ay))

    stamp_mockup_corner_label(canvas, "Comfort Colors Crew Tee", boutique_name, accent)
    return canvas.convert("RGB")


def render_mousepad_mockup(
    hero_path: Path,
    emblem: Image.Image,
    boutique_name: str,
    accent: tuple[int, int, int],
) -> Image.Image:
    """Renders an extended stitched-edge neoprene desk mousepad with full-bleed artwork."""
    canvas = make_studio_backdrop(accent)

    pad_w, pad_h = 980, 540
    px0 = (1200 - pad_w) // 2
    py0 = (1200 - pad_h) // 2 - 15

    # Studio shadow beneath desk mat
    shadow = Image.new("RGBA", (1200, 1200), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle(
        (px0 + 8, py0 + 26, px0 + pad_w + 8, py0 + pad_h + 26),
        radius=44,
        fill=(0, 0, 0, 195),
    )
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=28))
    canvas.alpha_composite(shadow)

    # Full-bleed hero artwork inside rounded mat mask
    hero_im = Image.open(hero_path).convert("RGBA") if hero_path.is_file() else make_studio_backdrop(accent)
    art = smart_cover(hero_im, pad_w, pad_h)
    # Slight bottom-right vignette so corner emblem badge pops cleanly
    vig = Image.new("RGBA", (pad_w, pad_h), (0, 0, 0, 0))
    ImageDraw.Draw(vig).ellipse((pad_w - 340, pad_h - 260, pad_w + 120, pad_h + 120), fill=(5, 8, 15, 165))
    vig = vig.filter(ImageFilter.GaussianBlur(radius=30))
    art.alpha_composite(vig)

    corner_logo = fit_inside(emblem, 155, 110)
    art.alpha_composite(corner_logo, (pad_w - corner_logo.width - 28, pad_h - corner_logo.height - 24))

    mask = Image.new("L", (pad_w, pad_h), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, pad_w - 1, pad_h - 1), radius=42, fill=255)

    mat_layer = Image.new("RGBA", (pad_w, pad_h), (0, 0, 0, 0))
    mat_layer.paste(art, (0, 0), mask)

    # Overlock stitched border rim
    mdraw = ImageDraw.Draw(mat_layer)
    mdraw.rounded_rectangle((2, 2, pad_w - 3, pad_h - 3), radius=42, outline=(22, 27, 38, 255), width=10)
    mdraw.rounded_rectangle((8, 8, pad_w - 9, pad_h - 9), radius=37, outline=(*accent, 145), width=2)

    canvas.alpha_composite(mat_layer, (px0, py0))
    stamp_mockup_corner_label(canvas, "Stitched Desk Mousepad", boutique_name, accent)
    return canvas.convert("RGB")


def render_phone_case_mockup(
    emblem: Image.Image,
    hero_path: Path,
    boutique_name: str,
    accent: tuple[int, int, int],
) -> Image.Image:
    """Renders a sleek polycarbonate Clear Hardware Shell iPhone Case mockup."""
    canvas = make_studio_backdrop(accent)

    cw, ch = 430, 865
    cx0 = (1200 - cw) // 2
    cy0 = (1200 - ch) // 2 - 18

    # Drop shadow
    shadow = Image.new("RGBA", (1200, 1200), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle(
        (cx0 + 10, cy0 + 24, cx0 + cw + 10, cy0 + ch + 24),
        radius=74,
        fill=(0, 0, 0, 200),
    )
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=28))
    canvas.alpha_composite(shadow)

    # Subtle dark metallic device backplate visible through clear polycarbonate shell
    case_im = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    cdraw = ImageDraw.Draw(case_im)
    cdraw.rounded_rectangle(
        (0, 0, cw - 1, ch - 1),
        radius=74,
        fill=(19, 24, 36, 255),
        outline=(180, 198, 224, 175),
        width=7,
    )

    if hero_path.is_file():
        bg_art = smart_cover(Image.open(hero_path).convert("RGBA"), cw - 24, ch - 24)
        bg_art = ImageEnhance.Brightness(bg_art).enhance(0.36)
        bg_art = bg_art.filter(ImageFilter.GaussianBlur(radius=6))
        bmask = Image.new("L", (cw - 24, ch - 24), 0)
        ImageDraw.Draw(bmask).rounded_rectangle((0, 0, cw - 25, ch - 25), radius=64, fill=200)
        bg_art.putalpha(bmask)
        case_im.alpha_composite(bg_art, (12, 12))

    # Inner clear TPU bumper rim highlight
    cdraw.rounded_rectangle(
        (10, 10, cw - 11, ch - 11),
        radius=65,
        outline=(*accent, 140),
        width=2,
    )

    # Triple-camera island cutout (top-left of backplate)
    cdraw.rounded_rectangle(
        (34, 34, 198, 202),
        radius=36,
        fill=(10, 13, 21, 255),
        outline=(140, 158, 185, 180),
        width=4,
    )
    for lx, ly in ((52, 50), (52, 124), (124, 87)):
        cdraw.ellipse((lx, ly, lx + 56, ly + 56), fill=(6, 9, 15, 255), outline=(75, 92, 122, 230), width=4)
        cdraw.ellipse((lx + 18, ly + 18, lx + 38, ly + 38), fill=(24, 42, 74, 255))

    # Centered printed emblem on lower/mid backplate
    back_logo = fit_inside(emblem, 285, 285)
    lx0 = (cw - back_logo.width) // 2
    ly0 = 265 + (470 - back_logo.height) // 2
    case_im.alpha_composite(back_logo, (lx0, ly0))

    canvas.alpha_composite(case_im, (cx0, cy0))
    stamp_mockup_corner_label(canvas, "Clear iPhone Hardware Shell", boutique_name, accent)
    return canvas.convert("RGB")


def render_sticker_mockup(
    emblem: Image.Image,
    boutique_name: str,
    accent: tuple[int, int, int],
) -> Image.Image:
    """Renders a glossy contour die-cut vinyl sticker with white peel border & drop shadow."""
    canvas = make_studio_backdrop(accent)

    art = fit_inside(emblem, 640, 640)
    pad = 90
    sw, sh = art.width + pad * 2, art.height + pad * 2
    layer = Image.new("RGBA", (sw, sh), (0, 0, 0, 0))
    layer.alpha_composite(art, (pad, pad))

    # Expand alpha mask outward via MaxFilter to create a true contour-following white vinyl border!
    alpha = layer.getchannel("A").point(lambda a: 255 if a > 22 else 0)
    contour = alpha
    for _ in range(7):
        contour = contour.filter(ImageFilter.MaxFilter(9))
    contour = contour.filter(ImageFilter.GaussianBlur(radius=1.6)).point(
        lambda a: 255 if a > 90 else int(a * 2.5)
    )

    # Drop shadow under die-cut sticker
    shadow_mask = contour.filter(ImageFilter.GaussianBlur(radius=18))
    shadow_rgba = Image.new("RGBA", (sw, sh), (0, 0, 0, 0))
    shadow_rgba.putalpha(ImageChops.multiply(shadow_mask, Image.new("L", (sw, sh), 195)))

    # Pure white glossy die-cut vinyl backing
    white_vinyl = Image.new("RGBA", (sw, sh), (248, 250, 252, 255))
    white_vinyl.putalpha(contour)

    sx0 = (1200 - sw) // 2
    sy0 = (1200 - sh) // 2 - 16
    canvas.alpha_composite(shadow_rgba, (sx0 + 8, sy0 + 18))
    canvas.alpha_composite(white_vinyl, (sx0, sy0))
    canvas.alpha_composite(layer, (sx0, sy0))

    stamp_mockup_corner_label(canvas, "Die-Cut Vinyl Sticker", boutique_name, accent)
    return canvas.convert("RGB")


BOUTIQUE_SPECS: list[dict[str, Any]] = [
    # --- Music & Bands (Engine Room Records) ---
    {
        "slug": "the-stardust-engine",
        "name": "The Stardust Engine",
        "accent": (129, 140, 248),
        "logo": "engine-room-records/artists/the-stardust-engine/band-logo.png",
        "hero": "engine-room-records/artists/the-stardust-engine/social-preview.jpg",
    },
    {
        "slug": "crimson-node",
        "name": "Crimson Node",
        "accent": (244, 63, 94),
        "logo": "engine-room-records/artists/crimson-node/band-icon.png",
        "hero": "engine-room-records/artists/crimson-node/social-preview.jpg",
    },
    {
        "slug": "the-paper-wall",
        "name": "The Paper Wall",
        "accent": (245, 158, 11),
        "logo": "engine-room-records/artists/the-paper-wall/band-logo.png",
        "hero": "engine-room-records/artists/the-paper-wall/social-preview.jpg",
    },
    {
        "slug": "fractured-prisms",
        "name": "Fractured Prisms",
        "accent": (167, 139, 250),
        "logo": "engine-room-records/artists/fractured-prisms/band-logo.png",
        "hero": "engine-room-records/artists/fractured-prisms/social-preview.jpg",
    },
    {
        "slug": "mana-canvas",
        "name": "Mana Canvas",
        "accent": (56, 189, 248),
        "logo": "engine-room-records/artists/mana-canvas/band-logo.png",
        "hero": "engine-room-records/artists/mana-canvas/social-preview.jpg",
    },
    {
        "slug": "firelight",
        "name": "Firelight",
        "accent": (192, 132, 252),
        "logo": "engine-room-records/artists/firelight/band-logo.png",
        "hero": "engine-room-records/artists/firelight/social-preview.jpg",
    },
    {
        "slug": "the-arctic-symphony-project",
        "name": "The Arctic Symphony Project",
        "accent": (52, 211, 153),
        "logo": "engine-room-records/artists/the-arctic-symphony-project/band-logo.png",
        "hero": "engine-room-records/artists/the-arctic-symphony-project/social-preview.jpg",
    },
    {
        "slug": "the-hoshizora-ensemble",
        "name": "The Hoshizora Ensemble",
        "accent": (251, 191, 36),
        "logo": "engine-room-records/artists/the-hoshizora-ensemble/band-logo.jpg",
        "hero": "engine-room-records/artists/the-hoshizora-ensemble/social-preview.jpg",
    },
    {
        "slug": "engine-room-records",
        "name": "Engine Room Records",
        "accent": (239, 68, 68),
        "logo": "engine-room-records/images/logos/engine-room-records-logo-white.png",
        "hero": "engine-room-records/playlists/cosmic-tidal-lock-sound/social-preview.jpg",
    },
    # --- Books & Literary Worlds ---
    {
        "slug": "silver-gauntlet-of-aethel",
        "name": "The Silver Gauntlet of Aethel",
        "accent": (234, 179, 8),
        "logo": "raggiesoft-books/aethel/images/logos/silver-gauntlet-of-aethel-logo.png",
        "hero": "raggiesoft-books/aethel/images/aethel-hero.jpg",
    },
    {
        "slug": "ocean-view-archives",
        "name": "Ocean View Archives",
        "accent": (59, 130, 246),
        "logo": "raggiesoft-books/images/logos/book-reader-app-icon.png",
        "hero": "raggiesoft-books/images/library-hero/contemporary.jpg",
    },
    {
        "slug": "story-crossroads",
        "name": "RaggieSoft Story Crossroads",
        "accent": (16, 185, 129),
        "logo": "raggiesoft-books/images/logos/story-crossroads-logo.png",
        "hero": "raggiesoft-updates/images/og/og-entry-story-crossroads-and-cedar-run-launch.jpg",
    },
    {
        "slug": "cedar-run",
        "name": "Cedar Run",
        "accent": (34, 197, 94),
        "monogram": "CR",
        "cover": "raggiesoft-books/images/covers/2x3/cedar-run.jpg",
        "hero": "raggiesoft-books/images/scenes/cedar-run/e001/jun_2000_cedar_run_milky_way_starry_sky.jpg",
    },
    {
        "slug": "project-knox",
        "name": "Project: KNOX",
        "accent": (6, 182, 212),
        "monogram": "KNOX",
        "cover": "raggiesoft-books/images/covers/2x3/quantum-directive-1-jessica.jpg",
        "hero": "raggiesoft-books/images/library-hero/quantum-jessica.jpg",
    },
    # --- Games, Apps & RaggieSoft ---
    {
        "slug": "runebreaker",
        "name": "Runebreaker",
        "accent": (249, 115, 22),
        "monogram": "RB",
        "cover": "raggiesoft-books/images/covers/2x3/runebreaker.jpg",
        "hero": "raggiesoft-books/images/scenes/runebreaker/e001-c002-p004-runebreaker-gauntlet.jpg",
    },
    {
        "slug": "storetrainer",
        "name": "RaggieSoft StoreTrainer",
        "accent": (20, 184, 166),
        "monogram": "ST98",
        "cover": "storetrainer/screenshots/storetrainer-v2-compact-1998.png",
        "hero": "storetrainer/screenshots/storetrainer-v2-library-dark.png",
    },
    {
        "slug": "raggiesoft",
        "name": "RaggieSoft Official",
        "accent": (59, 130, 246),
        "logo": "raggiesoft-corporate/images/logos/raggiesoft-logo.png",
        "hero": "raggiesoft-store/images/og/og-store-home.jpg",
    },
]


def main() -> int:
    OUT_LOGOS_DIR.mkdir(parents=True, exist_ok=True)
    OUT_MOCKUPS_DIR.mkdir(parents=True, exist_ok=True)

    logo_count = 0
    mockup_count = 0

    for spec in BOUTIQUE_SPECS:
        slug = spec["slug"]
        name = spec["name"]
        accent = spec["accent"]
        hero_path = ASSETS_ROOT / spec["hero"]

        if "logo" in spec and (ASSETS_ROOT / spec["logo"]).is_file():
            emblem = load_keyed_emblem(ASSETS_ROOT / spec["logo"])
        else:
            cov = ASSETS_ROOT / spec["cover"] if "cover" in spec else None
            emblem = synthesize_crest_badge(spec.get("monogram", slug[:2].upper()), accent, cov)

        # Save clean transparent header emblem (`max 320px` height)
        header_emblem = fit_inside(emblem, 420, 240)
        header_emblem.save(OUT_LOGOS_DIR / f"{slug}.png", format="PNG", optimize=True)
        logo_count += 1

        # Render all 4 physical POD studio mockups (`1200x1200` JPEG)
        tee = render_tee_mockup(emblem, name, accent)
        tee.save(OUT_MOCKUPS_DIR / f"{slug}-tee.jpg", format="JPEG", quality=89, optimize=True)

        pad = render_mousepad_mockup(hero_path, emblem, name, accent)
        pad.save(OUT_MOCKUPS_DIR / f"{slug}-mousepad.jpg", format="JPEG", quality=89, optimize=True)

        case = render_phone_case_mockup(emblem, hero_path, name, accent)
        case.save(OUT_MOCKUPS_DIR / f"{slug}-case.jpg", format="JPEG", quality=89, optimize=True)

        sticker = render_sticker_mockup(emblem, name, accent)
        sticker.save(OUT_MOCKUPS_DIR / f"{slug}-sticker.jpg", format="JPEG", quality=89, optimize=True)
        mockup_count += 4

    print(
        f"✅ [store.raggiesoft.com] Generated {logo_count} transparent boutique header logos & "
        f"{mockup_count} studio POD preview mockups (0 AI tokens used)."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
