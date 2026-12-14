#!/usr/bin/env python3
"""
================================================================================
READ-ALONG TEACHING OVERVIEW: subdomains/store/scripts/generate-og-cards.py
================================================================================
WHAT THIS FILE IS:
  Zero-token deterministic `1200x630` OpenGraph / social-preview image generator
  for `https://store.raggiesoft.com` (RaggieSoft & Engine Room Records Official
  Storefront). Uses pure Python + Pillow (`PIL`) pixel math so every link shared
  from `store.raggiesoft.com` renders a crisp widescreen card in iMessage,
  Discord, Slack, Bluesky, and social feeds without spending AI credits!

OUTPUTS:
  Writes `og-store-home.jpg` and `og-store-support.jpg` into
  `raggiesoft-servers/raggiesoft-assets/raggiesoft-store/images/og/`.
================================================================================
"""

from __future__ import annotations

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

CARD_W = 1200
CARD_H = 630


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


def render_card(out_path: Path, eyebrow: str, title_line1: str, title_line2: str, subtitle: str) -> None:
    """Render a crisp 1200x630 dark-navy & gold RaggieSoft Storefront OpenGraph card."""
    if out_path.exists() and out_path.stat().st_size > 15_000:
        return

    img = Image.new("RGB", (CARD_W, CARD_H), (10, 15, 30))
    draw = ImageDraw.Draw(img)

    # Vertical deep-slate cosmic gradient with subtle amber/sky accent bands
    for y in range(CARD_H):
        t = y / max(1, CARD_H - 1)
        r = int(10 + 12 * (1 - t))
        g = int(16 + 22 * (1 - t))
        b = int(34 + 38 * (1 - t))
        draw.line([(0, y), (CARD_W, y)], fill=(r, g, b))

    # Top accent bar (amber gold -> sky blue)
    draw.rectangle([0, 0, CARD_W, 8], fill=(245, 158, 11))
    # Inner framed card border
    draw.rounded_rectangle([44, 44, CARD_W - 44, CARD_H - 44], radius=24, outline=(51, 65, 85), width=2)

    f_eyebrow = load_font(22, 700)
    f_title = load_font(58, 800)
    f_sub = load_font(27, 500)
    f_footer = load_font(21, 600)

    draw.text((92, 108), eyebrow.upper(), font=f_eyebrow, fill=(251, 191, 36))
    draw.text((92, 168), title_line1, font=f_title, fill=(248, 250, 252))
    draw.text((92, 240), title_line2, font=f_title, fill=(125, 211, 252))
    draw.text((92, 344), subtitle, font=f_sub, fill=(203, 213, 225))

    draw.line([(92, 500), (CARD_W - 92, 500)], fill=(30, 41, 59), width=2)
    draw.text(
        (92, 526),
        "STORE.RAGGIESOFT.COM  •  ENGINE ROOM RECORDS & RAGGIESOFT ARCHIVES",
        font=f_footer,
        fill=(148, 163, 184),
    )

    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(str(out_path), format="JPEG", quality=90, optimize=True)


def main() -> None:
    script_dir = Path(__file__).resolve().parent
    assets_og_dir = (
        script_dir.parent.parent.parent.parent
        / "raggiesoft-assets"
        / "raggiesoft-store"
        / "images"
        / "og"
    )
    render_card(
        assets_og_dir / "og-store-home.jpg",
        "RaggieSoft & Engine Room Records",
        "Official Merchandise &",
        "Studio Master Storefront",
        "Lossless WAV/FLAC Vault Releases & Apparel • Powered by Fourthwall",
    )
    render_card(
        assets_og_dir / "og-store-support.jpg",
        "Order Support & Returns FAQ",
        "RaggieSoft Storefront",
        "Customer Care & Policies",
        "Fulfilled & Supported by Fourthwall Inc. as Merchant of Record",
    )


if __name__ == "__main__":
    main()
