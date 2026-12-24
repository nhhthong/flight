#!/usr/bin/env python3
"""Cut each company's headline typeface down to the letters of its own name, for the home page.

    python3 scripts/wordmarks.py

Reads the installed Fontsource packages and writes src/pages/hub/fonts/<site>.woff2, about 1 to 2 kB each.
Needs fonttools and brotli.
"""
import glob, os
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MARKS = {  # site: (wordmark, file inside node_modules, axis values)
    'nortiq': ('Nortiq', '@fontsource-variable/radio-canada-big/files/*-latin-wght-normal.woff2', {'wght': 700}),
    'orvo': ('orvo', '@fontsource-variable/mona-sans/files/*-latin-wdth-normal.woff2', {'wght': 300, 'wdth': 125}),
    'gravon': ('GRAVON', '@fontsource/chakra-petch/files/*-latin-600-normal.woff2', {}),
    'hinoma': ('Hinoma', '@fontsource-variable/fraunces/files/*-latin-full-normal.woff2', {'wght': 300, 'opsz': 144, 'SOFT': 0, 'WONK': 0}),
    'sootfox': ('Sootfox', '@fontsource/bowlby-one-sc/files/*-latin-400-normal.woff2', {}),
    'corsara': ('CORSARA', '@fontsource-variable/archivo/files/*-latin-wdth-normal.woff2', {'wght': 800, 'wdth': 125}),
    'shiosai': ('Shiosai', '@fontsource-variable/cormorant/files/*-latin-wght-normal.woff2', {'wght': 400}),
    'sekitei': ('sekitei', '@fontsource-variable/schibsted-grotesk/files/*-latin-wght-normal.woff2', {'wght': 400}),
    'zenkai': ('zenkai', '@fontsource-variable/red-hat-display/files/*-latin-wght-normal.woff2', {'wght': 900}),
}
out = os.path.join(ROOT, 'src', 'pages', 'hub', 'fonts')
os.makedirs(out, exist_ok=True)
for site, (text, pattern, axes) in MARKS.items():
    font = TTFont(glob.glob(os.path.join(ROOT, 'node_modules', pattern))[0])
    if axes:
        font = instancer.instantiateVariableFont(font, axes)
    sub = subset.Subsetter(subset.Options(layout_features=['kern', 'liga']))
    sub.populate(text=text)
    sub.subset(font)
    font.flavor = 'woff2'
    path = os.path.join(out, f'{site}.woff2')
    font.save(path)
    print(site, os.path.getsize(path), 'bytes')
