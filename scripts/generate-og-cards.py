#!/usr/bin/env python3
"""
================================================================================
READ-ALONG TEACHING OVERVIEW: subdomains/store/scripts/generate-og-cards.py
================================================================================
WHAT THIS FILE IS:
  Zero-token deterministic `1200x630` OpenGraph / social-preview image generator
  for `https://store.raggiesoft.com` (RaggieSoft & Engine Room Records Official
  Storefront). Uses pure Python + Pillow (`PIL`) pixel compositing so EVERY
  route on `store.raggiesoft.com`—including Store Home, Order Support, and all
  17 Branded Artist & Universe Boutiques—renders a true `1200x630` widescreen
  JPEG card in iMessage, Discord, Slack, Facebook, LinkedIn, Bluesky, and X!

OUTPUTS (`raggiesoft-assets/raggiesoft-store/images/og/`):
  1. `og-store-home.jpg`          (Main Storefront Home & Localized `/<locale>` routes)
  2. `og-store-support.jpg`       (Order Support & Merchant-of-Record FAQ routes)
  3. `og-boutique-<slug>.jpg` x17 (Dedicated `1200x630` OG card per branded boutique!)
================================================================================
"""

from __future__ import annotations

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

CARD_W = 1200
CARD_H = 630
TEMPLATE_VERSION = "store-og-v2.0"

BOUTIQUE_SPECS = [
    (
        "the-stardust-engine",
        "The Stardust Engine",
        "Music & Bands • Official Store",
        "80s Synth-Rock & Independent Arena Prog • Albums, Bundles & Crew Gear",
        (129, 140, 248),
        "engine-room-records/artists/the-stardust-engine/social-preview.jpg",
    ),
    (
        "crimson-node",
        "Crimson Node",
        "Music & Bands • Official Store",
        "Albemarle Garage Synth-Prog & Arena Rock • Albums, Desk Mats & Apparel",
        (244, 63, 94),
        "engine-room-records/artists/crimson-node/social-preview.jpg",
    ),
    (
        "the-paper-wall",
        "The Paper Wall",
        "Music & Bands • Official Store",
        "The Literary Rock Storytellers • Multi-Act Concept Rock Operas & Merch",
        (245, 158, 11),
        "engine-room-records/artists/the-paper-wall/social-preview.jpg",
    ),
    (
        "fractured-prisms",
        "Fractured Prisms",
        "Music & Bands • Official Store",
        "Transatlantic Post-Punk & Progressive Pop • Albums & Official Apparel",
        (167, 139, 250),
        "engine-room-records/artists/fractured-prisms/social-preview.jpg",
    ),
    (
        "mana-canvas",
        "Mana Canvas",
        "Music & Bands • Official Store",
        "16-Bit Symphonic Chiptune & Fantasy Metal • Soundtracks & Studio Gear",
        (56, 189, 248),
        "engine-room-records/artists/mana-canvas/social-preview.jpg",
    ),
    (
        "firelight",
        "Firelight",
        "Music & Bands • Official Store",
        "Symphonic Fantasy Rock of the Twin Suns • Official Crest Apparel & Gear",
        (192, 132, 252),
        "engine-room-records/artists/firelight/social-preview.jpg",
    ),
    (
        "the-arctic-symphony-project",
        "The Arctic Symphony Project",
        "Music & Bands • Official Store",
        "Cinematic Winter Orchestral Rock • Studio Masters & Aurora Merchandise",
        (52, 211, 153),
        "engine-room-records/artists/the-arctic-symphony-project/social-preview.jpg",
    ),
    (
        "the-hoshizora-ensemble",
        "The Hoshizora Ensemble",
        "Music & Bands • Official Store",
        "1978 Seto Inland Sea Orchestral Pop • Maritime Suites & Studio Keepsakes",
        (251, 191, 36),
        "engine-room-records/artists/the-hoshizora-ensemble/social-preview.jpg",
    ),
    (
        "engine-room-records",
        "Engine Room Records",
        "Record Label • Official Store",
        "Independent Record Label & Lossless Audio Division • Studio Crew Gear",
        (239, 68, 68),
        "engine-room-records/playlists/cosmic-tidal-lock-sound/social-preview.jpg",
    ),
    (
        "silver-gauntlet-of-aethel",
        "The Silver Gauntlet of Aethel",
        "Books & Worlds • Official Store",
        "Epic Twin-Suns Fantasy Saga • Panoramic 31.5\" Desk Mats & Royal Crest Gear",
        (234, 179, 8),
        "raggiesoft-books/aethel/images/aethel-hero.jpg",
    ),
    (
        "ocean-view-archives",
        "Ocean View Archives",
        "Books & Worlds • Official Store",
        "Contemporary Literary Fiction & Illustrated Novels • Reading-Room Gear",
        (59, 130, 246),
        "raggiesoft-books/images/library-hero/contemporary.jpg",
    ),
    (
        "story-crossroads",
        "RaggieSoft Story Crossroads",
        "Books & Worlds • Official Store",
        "Interactive Branching Novels • Multi-Way Compass Apparel & Desk Gear",
        (16, 185, 129),
        "raggiesoft-updates/images/og/og-entry-story-crossroads-and-cedar-run-launch.jpg",
    ),
    (
        "cedar-run",
        "Cedar Run",
        "Books & Worlds • Official Store",
        "Pacific Northwest Wilderness World • Milky Way Desk Mats & Trail Apparel",
        (34, 197, 94),
        "raggiesoft-books/images/scenes/cedar-run/e001/jun_2000_cedar_run_milky_way_starry_sky.jpg",
    ),
    (
        "project-knox",
        "Project: KNOX",
        "Books & Worlds • Official Store",
        "The Quantum Directive Sci-Fi Thriller Trilogy • Tactical Field Gear",
        (6, 182, 212),
        "raggiesoft-books/images/library-hero/quantum-jessica.jpg",
    ),
    (
        "runebreaker",
        "Runebreaker",
        "Games & Studio • Official Store",
        "16-Bit Fantasy Action-RPG Universe • Battle-Art Desk Mats & Crew Tees",
        (249, 115, 22),
        "raggiesoft-books/images/scenes/runebreaker/e001-c002-p004-runebreaker-gauntlet.jpg",
    ),
    (
        "storetrainer",
        "RaggieSoft StoreTrainer",
        "Games & Studio • Official Store",
        "Quantum OS 98 Retro Save-Game Trainer • 1998 Desktop Nostalgia Gear",
        (20, 184, 166),
        "storetrainer/screenshots/storetrainer-v2-library-dark.png",
    ),
    (
        "raggiesoft",
        "RaggieSoft Official",
        "Games & Studio • Official Store",
        "Official RaggieSoft Ecosystem Apparel, Desk Mats, Cases & Stickers",
        (59, 130, 246),
        "",
    ),
]


def load_font(size: int, weight: int = 700) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    """Load macOS SF Pro, Windows Segoe UI, or Linux DejaVu Sans with clean fallback."""
    candidates = [
        Path("/System/Library/Fonts/SFNS.ttf"),
        Path("/System/Library/Fonts/Supplemental/Arial Bold.ttf"),
        Path("C:/Windows/Fonts/segoeuib.ttf"),
        Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
    ]
    for c in candidates:
        if c.exists():
            font = ImageFont.truetype(str(c), size)
            if c.name == "SFNS.ttf":
                try:
                    font.set_variation_by_axes([100, max(17, min(96, size)), 400, weight])
                except Exception:
                    pass
            return font
    return ImageFont.load_default()


def wrap_text(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.ImageFont, max_w: int) -> list[str]:
    """Word-wraps `text` cleanly into lines narrower than `max_w` pixels."""
    words = text.split()
    lines: list[str] = []
    cur = ""
    for w in words:
        cand = f"{cur} {w}".strip()
        bbox = draw.textbbox((0, 0), cand, font=font)
        if (bbox[2] - bbox[0]) <= max_w or not cur:
            cur = cand
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines[:2]


def paste_emblem_box(
    canvas: Image.Image,
    emblem_path: Path,
    box_xy: tuple[int, int],
    box_size: int,
    accent_rgb: tuple[int, int, int],
) -> None:
    """Draws a dark glass emblem badge with a crisp accent border and centers `emblem_path` inside."""
    overlay = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    odraw = ImageDraw.Draw(overlay)
    x0, y0 = box_xy
    x1, y1 = x0 + box_size, y0 + box_size
    odraw.rounded_rectangle(
        [x0, y0, x1, y1],
        radius=26,
        fill=(11, 17, 32, 228),
        outline=(*accent_rgb, 210),
        width=3,
    )
    canvas.alpha_composite(overlay)

    if emblem_path.exists():
        try:
            emb = Image.open(emblem_path).convert("RGBA")
            inner = box_size - 32
            emb.thumbnail((inner, inner), Image.Resampling.LANCZOS)
            ex = x0 + (box_size - emb.width) // 2
            ey = y0 + (box_size - emb.height) // 2
            canvas.alpha_composite(emb, (ex, ey))
        except Exception:
            pass


def render_master_card(
    out_path: Path,
    emblem_path: Path,
    eyebrow: str,
    title_line1: str,
    title_line2: str,
    subtitle: str,
    accent_rgb: tuple[int, int, int] = (245, 158, 11),
    bg_image_path: Path | None = None,
) -> None:
    """Renders a 1200x630 RGBA->JPEG OpenGraph card with backdrop art, emblem, and crisp typography."""
    base = Image.new("RGBA", (CARD_W, CARD_H), (9, 14, 28, 255))

    if bg_image_path and bg_image_path.exists():
        try:
            bg = Image.open(bg_image_path).convert("RGB")
            fitted = ImageOps.fit(bg, (CARD_W, CARD_H), method=Image.Resampling.LANCZOS, centering=(0.5, 0.25))
            base.paste(fitted, (0, 0))
        except Exception:
            pass

    # Scrim gradient (deep navy left -> translucent dark slate right so text always hits >= 10:1 contrast)
    scrim = Image.new("RGBA", (CARD_W, CARD_H), (0, 0, 0, 0))
    sdraw = ImageDraw.Draw(scrim)
    has_bg = bool(bg_image_path and bg_image_path.exists())
    for x in range(CARD_W):
        t = x / max(1, CARD_W - 1)
        alpha = int(246 - (58 * t)) if has_bg else int(255 - (18 * t))
        r = int(8 + 8 * (1 - t))
        g = int(13 + 14 * (1 - t))
        b = int(27 + 28 * (1 - t))
        sdraw.line([(x, 0), (x, CARD_H)], fill=(r, g, b, alpha))
    base.alpha_composite(scrim)

    draw = ImageDraw.Draw(base)
    # Top accent bar + inner frame
    draw.rectangle([0, 0, CARD_W, 9], fill=(*accent_rgb, 255))
    draw.rounded_rectangle([38, 38, CARD_W - 38, CARD_H - 38], radius=24, outline=(51, 65, 85, 220), width=2)

    # Right-side Emblem Showcase Box
    paste_emblem_box(base, emblem_path, (CARD_W - 266, 92), 184, accent_rgb)

    f_eyebrow = load_font(21, 800)
    f_title = load_font(52, 800)
    f_sub = load_font(26, 500)
    f_footer = load_font(20, 700)

    draw = ImageDraw.Draw(base)
    draw.text((86, 98), eyebrow.upper(), font=f_eyebrow, fill=(*accent_rgb, 255))
    draw.text((86, 154), title_line1, font=f_title, fill=(248, 250, 252, 255))
    if title_line2:
        draw.text((86, 220), title_line2, font=f_title, fill=(125, 211, 252, 255))
        sub_y = 312
    else:
        sub_y = 248

    for idx, line in enumerate(wrap_text(draw, subtitle, f_sub, 800)):
        draw.text((86, sub_y + idx * 38), line, font=f_sub, fill=(203, 213, 225, 255))

    draw.line([(86, 504), (CARD_W - 86, 504)], fill=(30, 41, 59, 255), width=2)
    draw.text(
        (86, 530),
        "STORE.RAGGIESOFT.COM  •  FULFILLED BY FOURTHWALL AS MERCHANT OF RECORD",
        font=f_footer,
        fill=(148, 163, 184, 255),
    )

    out_path.parent.mkdir(parents=True, exist_ok=True)
    base.convert("RGB").save(str(out_path), format="JPEG", quality=90, optimize=True)


def main() -> None:
    script_dir = Path(__file__).resolve().parent
    assets_root = script_dir.parent.parent.parent.parent / "raggiesoft-assets"
    store_images_dir = assets_root / "raggiesoft-store" / "images"
    assets_og_dir = store_images_dir / "og"
    logos_dir = store_images_dir / "boutique-logos"

    store_home_icon = store_images_dir / "store-home-icon.png"
    fallback_home_icon = logos_dir / "raggiesoft.png"
    active_home_icon = store_home_icon if store_home_icon.exists() else fallback_home_icon

    # 1. Storefront Home OG Card
    render_master_card(
        assets_og_dir / "og-store-home.jpg",
        active_home_icon,
        "RaggieSoft & Engine Room Records",
        "Official Merchandise &",
        "Studio Master Storefront",
        "17 Artist & World Boutiques • MP3 & Lossless WAV Albums, Bundles & Official Gear",
        accent_rgb=(245, 158, 11),
    )

    # 2. Order Support & FAQ OG Card
    render_master_card(
        assets_og_dir / "og-store-support.jpg",
        active_home_icon,
        "Order Support & Returns FAQ",
        "RaggieSoft Storefront",
        "Customer Care & Policies",
        "Digital Downloads, Shipping Tracking & Returns • Supported by Fourthwall Inc.",
        accent_rgb=(56, 189, 248),
    )

    # 3. All 17 Branded Boutique OG Cards (`og-boutique-<slug>.jpg`)
    for slug, name, eyebrow, subtitle, accent_rgb, rel_hero in BOUTIQUE_SPECS:
        logo_path = active_home_icon if slug == "raggiesoft" else (logos_dir / f"{slug}.png")
        bg_path = (assets_root / rel_hero) if rel_hero else None
        # Split very long boutique titles cleanly onto 2 lines if > 24 chars
        if len(name) > 24 and " " in name:
            words = name.split()
            mid = len(words) // 2
            line1 = " ".join(words[:mid])
            line2 = " ".join(words[mid:])
        else:
            line1 = name
            line2 = "Official Storefront"

        render_master_card(
            assets_og_dir / f"og-boutique-{slug}.jpg",
            logo_path,
            eyebrow,
            line1,
            line2,
            subtitle,
            accent_rgb=accent_rgb,
            bg_image_path=bg_path,
        )

    print(f"🖼️  [generate-og-cards.py] Rendered 19 1200x630 OpenGraph cards ({TEMPLATE_VERSION}).")


if __name__ == "__main__":
    main()
