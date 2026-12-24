#!/usr/bin/env python3
"""Cut the home page previews and the social cards out of docs/screenshots/<site>-hero.jpg.

    python3 scripts/previews.py

Writes public/previews/<site>-{480,960,1440}.{avif,webp} and public/og/<site>.jpg. Needs Pillow with AVIF support.
"""
import glob, os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def out(*parts):
    path = os.path.join(ROOT, 'public', *parts)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    return path


for src in sorted(glob.glob(os.path.join(ROOT, 'docs', 'screenshots', '*-hero.jpg'))):
    site = os.path.basename(src)[: -len('-hero.jpg')]
    im = Image.open(src).convert('RGB')
    w = im.width
    # Both crops start at the top, which also leaves out the floating site switcher at the bottom.
    im.crop((0, 0, w, round(w * 630 / 1200))).resize((1200, 630), Image.LANCZOS).save(out('og', f'{site}.jpg'), quality=82, optimize=True)
    if site == 'hub':
        continue
    wide = im.crop((0, 0, w, round(w * 9 / 16)))
    for size in (480, 960, 1440):
        r = wide.resize((size, size * 9 // 16), Image.LANCZOS)
        r.save(out('previews', f'{site}-{size}.avif'), quality=55, speed=2)
        r.save(out('previews', f'{site}-{size}.webp'), quality=76, method=6)
    print(site)
