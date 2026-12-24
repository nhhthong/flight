#!/usr/bin/env python3
"""Fetch the photographs listed in photos.src.json from Wikimedia Commons and write web-sized copies.

For each photo: download once (cached), crop to the wanted aspect ratio, then save up to four widths
as AVIF and WebP under public/photos/<site>/ and a manifest per site under src/shared/photos/.
The manifest carries size, a placeholder colour and the credit line each licence asks for.

    python3 scripts/photos.py [--cache DIR] [--only SITE]

Needs a Pillow build that can write AVIF.
"""
import argparse, glob, hashlib, io, json, os, sys, time, urllib.error, urllib.parse, urllib.request
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WIDTHS = (480, 800, 1200, 1600)
PAUSE = 20  # seconds between downloads; closer together, Commons answers 429
# Per width: AVIF quality to try first, lowest quality allowed, byte budget per pixel.
# Smooth pictures keep the first quality; gravel and leaves step down until they fit the budget.
AVIF = {480: (52, 42, 0.16), 800: (48, 38, 0.11), 1200: (46, 34, 0.07), 1600: (46, 36, 0.075)}
UA = 'photo-fetch/1.0 (static site build; fetches each listed file once)'


def commons_url(name, width):
    f = name.replace(' ', '_')
    h = hashlib.md5(f.encode()).hexdigest()
    q = urllib.parse.quote(f)
    return f'https://upload.wikimedia.org/wikipedia/commons/thumb/{h[0]}/{h[:2]}/{q}/{width}px-{q}'


def fetch(name, cache):
    dst = os.path.join(cache, name.replace('/', '_'))
    if os.path.exists(dst):
        return dst
    widths, limited = [1920, 1280], 0  # Commons serves only its standard thumbnail steps
    while widths:
        try:
            req = urllib.request.Request(commons_url(name, widths[0]), headers={'User-Agent': UA})
            data = urllib.request.urlopen(req, timeout=90).read()
            with open(dst, 'wb') as fh:
                fh.write(data)
            time.sleep(PAUSE)
            return dst
        except urllib.error.HTTPError as e:
            print(f'  {widths[0]}px failed for {name}: {e}', file=sys.stderr)
            if e.code == 429:
                limited += 1
                if limited > 3:
                    break
                wait = e.headers.get('Retry-After') or ''
                time.sleep(int(wait) + 5 if wait.isdigit() else 300)
            else:
                widths.pop(0)
                time.sleep(PAUSE)
    raise SystemExit(f'could not fetch {name}')


def encode(im, fmt, first, lowest, budget):
    """Save at the first quality, then step down until the file fits the budget or reaches the lowest."""
    opts = {'speed': 2} if fmt == 'AVIF' else {'method': 6}
    for q in range(first, lowest - 1, -2):
        buf = io.BytesIO()
        im.save(buf, fmt, quality=q, **opts)
        if buf.tell() <= budget:
            break
    return buf.getvalue()


def crop(im, ar, focus):
    if not ar:
        return im
    a, b = (float(x) for x in ar.split(':'))
    want = a / b
    w, h = im.size
    fx, fy = focus
    if w / h > want:  # too wide
        nw = round(h * want)
        x = min(max(round(w * fx - nw / 2), 0), w - nw)
        return im.crop((x, 0, x + nw, h))
    nh = round(w / want)
    y = min(max(round(h * fy - nh / 2), 0), h - nh)
    return im.crop((0, y, w, y + nh))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cache', default=os.path.join(ROOT, '.cache', 'photos'))
    ap.add_argument('--only')
    args = ap.parse_args()
    os.makedirs(args.cache, exist_ok=True)
    src = json.load(open(os.path.join(ROOT, 'scripts', 'photos.src.json'), encoding='utf8'))
    total = 0
    for site, photos in src.items():
        if args.only and site != args.only:
            continue
        out = os.path.join(ROOT, 'public', 'photos', site)
        os.makedirs(out, exist_ok=True)
        manifest = {}
        for name, p in photos.items():
            im = Image.open(fetch(p['file'], args.cache)).convert('RGB')
            if im.width > p.get('width', im.width):  # Commons enlarges small originals to the asked size
                im = im.resize((p['width'], round(im.height * p['width'] / im.width)), Image.LANCZOS)
            fx, fy = p.get('focus', [0.5, 0.5])
            im = crop(im, p.get('ar'), (fx, fy))
            for old in glob.glob(os.path.join(out, f'{name}-*')):
                os.remove(old)
            # A source narrower than the widest step ends at its own full width, in place of a step close below it.
            portrait = p.get('ar') and im.width < im.height  # these sit in columns; the uncropped hero fills the page
            top = min(im.width, 1080 if portrait else WIDTHS[-1])
            widths = [w for w in WIDTHS if w * 1.2 < top] + [top]
            webp = sorted({w for w in widths if w <= 800} - {480} | {top})  # the fallback needs fewer steps
            for w in widths:
                r = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
                first, lowest, bpp = AVIF[next(k for k in WIDTHS if k >= w)]
                budget = bpp * r.width * r.height
                files = {'avif': encode(r, 'AVIF', first, lowest, budget)}
                total += len(files['avif'])
                if w in webp:
                    files['webp'] = encode(r, 'WEBP', first + 22, lowest + 18, budget * 1.6)
                for ext, data in files.items():
                    with open(os.path.join(out, f'{name}-{w}.{ext}'), 'wb') as fh:
                        fh.write(data)
            c = im.resize((1, 1), Image.BOX).getpixel((0, 0))
            manifest[name] = {
                'dir': site,
                'w': top,
                'h': round(im.height * top / im.width),
                'widths': widths,
                'webp': webp,
                'color': '#%02x%02x%02x' % c,
                'title': os.path.splitext(p['file'])[0],
                'author': p['author'],
                'license': p['license'],
                'page': 'https://commons.wikimedia.org/wiki/File:' + urllib.parse.quote(p['file'].replace(' ', '_')),
            }
            if p.get('pos'):
                manifest[name]['pos'] = p['pos']  # CSS object-position for cover crops
            print(f'{site}/{name}: {widths}', flush=True)
        for old in glob.glob(os.path.join(out, '*')):  # photos no longer in the list
            if os.path.basename(old).rsplit('-', 1)[0] not in manifest:
                os.remove(old)
        os.makedirs(os.path.join(ROOT, 'src', 'shared', 'photos'), exist_ok=True)
        with open(os.path.join(ROOT, 'src', 'shared', 'photos', f'{site}.json'), 'w', encoding='utf8') as fh:
            json.dump(manifest, fh, ensure_ascii=False, indent=1)
            fh.write('\n')
    print(f'AVIF total: {total / 1024:.0f} kB')


if __name__ == '__main__':
    main()
