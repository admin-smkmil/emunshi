"""Generate the desktop icon set from the official, unmodified school crest.

The crest artwork is never redrawn or recoloured. It is placed on a neutral
ivory tile over the e-Munshi navy brand colour so Windows icon masks and dark
taskbars retain contrast. Run from the repository root:

    python scripts/generate-icons.py
    npx tauri icon assets/branding/app-icon.png
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter


ROOT = Path(__file__).resolve().parents[1]
CREST = ROOT / "assets" / "branding" / "smkmil-crest.png"
OUTPUT = ROOT / "assets" / "branding" / "app-icon.png"
PUBLIC_SMALL = ROOT / "public" / "branding" / "app-icon-64.png"
SIZE = 1024


def vertical_gradient(top: tuple[int, int, int], bottom: tuple[int, int, int]) -> Image.Image:
    y = np.linspace(0, 1, SIZE, dtype=np.float32)[:, None, None]
    top_rgb = np.array(top, dtype=np.float32)[None, None, :]
    bottom_rgb = np.array(bottom, dtype=np.float32)[None, None, :]
    pixels = (top_rgb * (1 - y) + bottom_rgb * y).astype(np.uint8)
    pixels = np.repeat(pixels, SIZE, axis=1)
    return Image.fromarray(pixels, "RGB").convert("RGBA")


def rounded_mask(size: int, radius: int) -> Image.Image:
    mask = Image.new("L", (SIZE, SIZE), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        (0, 0, SIZE - 1, SIZE - 1), radius=radius, fill=255
    )
    return mask.resize((size, size), Image.Resampling.LANCZOS)


def main() -> None:
    icon = vertical_gradient((13, 52, 95), (5, 24, 49))

    # Fine inset line and central ivory tile.
    draw = ImageDraw.Draw(icon)
    draw.rounded_rectangle(
        (34, 34, SIZE - 35, SIZE - 35),
        radius=210,
        outline=(240, 165, 0, 150),
        width=5,
    )
    draw.rounded_rectangle(
        (144, 132, SIZE - 145, SIZE - 133),
        radius=150,
        fill="#fbf7ee",
        outline=(240, 165, 0, 255),
        width=8,
    )

    crest = Image.open(CREST).convert("RGBA")
    crest.thumbnail((580, 650), Image.Resampling.LANCZOS)
    crest_x = (SIZE - crest.width) // 2
    crest_y = (SIZE - crest.height) // 2 + 4
    icon.alpha_composite(crest, (crest_x, crest_y))

    # Apply the rounded-square mask and a subtle drop shadow for taskbar depth.
    mask = rounded_mask(SIZE, 226)
    shadow = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    shadow.paste((0, 0, 0, 75), mask=mask)
    shadow = shadow.filter(ImageFilter.GaussianBlur(16))
    canvas = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    canvas.alpha_composite(shadow, (0, 8))
    icon.putalpha(mask)
    canvas.alpha_composite(icon)
    canvas.save(OUTPUT, format="PNG", optimize=True)

    PUBLIC_SMALL.parent.mkdir(parents=True, exist_ok=True)
    canvas.resize((64, 64), Image.Resampling.LANCZOS).save(
        PUBLIC_SMALL, format="PNG", optimize=True
    )
    print(f"Wrote {OUTPUT} and {PUBLIC_SMALL}")


if __name__ == "__main__":
    main()
