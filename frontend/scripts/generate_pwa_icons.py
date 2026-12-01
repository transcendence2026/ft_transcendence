#!/usr/bin/env python3
"""
Utility script for ft_transcendence (TasteSync)
-----------------------------------------------
Generates the official icons required by the PWA (Progressive Web App) specification
from the base brand image 'burger.png'.

Generated sizes in public/:
- pwa-192x192.png: Used on mobile screens and in app menus.
- pwa-512x512.png: Used on splash screens and desktop shortcuts.

Run from the frontend directory:
python3 scripts/generate_pwa_icons.py

"""

import sys
from pathlib import Path
import shutil

def main():
    # Locate the frontend root relative to the script's location
    root_dir = Path(__file__).resolve().parent.parent
    source_img = root_dir / "public" / "images" / "burger.png"
    public_dir = root_dir / "public"

    if not source_img.exists():
        print(f"Error: Base image not found at: {source_img}", file=sys.stderr)
        sys.exit(1)

    icon_192 = public_dir / "pwa-192x192.png"
    icon_512 = public_dir / "pwa-512x512.png"

    try:
        from PIL import Image
        img = Image.open(source_img)
        img.resize((192, 192), Image.Resampling.LANCZOS).save(icon_192)
        img.resize((512, 512), Image.Resampling.LANCZOS).save(icon_512)
        print("PWA icons resized successfully with Pillow (192x192 and 512x512).")
    except ImportError:
        # Fall back if the Pillow library is not installed in the environment
        shutil.copy(source_img, icon_192)
        shutil.copy(source_img, icon_512)
        print("Warning: Pillow is not installed. Copied burger.png directly as a fallback.")

    print(f"Files ready in: {public_dir}")

if __name__ == "__main__":
    main()