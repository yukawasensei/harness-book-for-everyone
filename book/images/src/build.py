"""Build the book's static SVG diagrams. See README.md for dependencies."""
import argparse
from html import escape
from importlib import import_module
import json
import os
from pathlib import Path
from shutil import which
from subprocess import CalledProcessError, check_output, run
from tempfile import TemporaryDirectory

SRC = Path(__file__).resolve().parent
P, K, M, L, W = '#F5F5F5', '#1C1C1C', '#5C5C5C', '#BDBDBD', '#FFFFFF'
BLUE, YEL, RED, PUR = '#2F66C8', '#F0B12E', '#CF3F2C', '#7B4FA3'


def box(x, y, w, h, fill=W, stroke=None, dash='', r=14, sw=4):
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" '
            f'stroke="{stroke or fill}" stroke-width="{sw}" stroke-dasharray="{dash}"/>')


def t(x, y, s, size=36, fill=K, w=500, a='middle'):
    if size < 30:
        raise ValueError(f'Type smaller than 30 px: {s}')
    return (f'<text x="{x}" y="{y}" font-size="{size}" fill="{fill}" '
            f'font-weight="{w}" text-anchor="{a}">{escape(s)}</text>')


def line(d, stroke=L, sw=3, dash=''):
    return f'<path d="{d}" fill="none" stroke="{stroke}" stroke-width="{sw}" stroke-dasharray="{dash}"/>'


def arr(d):
    return f'<path d="{d}" fill="none" stroke="{K}" stroke-width="5" marker-end="url(#k)"/>'


def node(x, y, w, h, label, fill=W, size=38, sub=32):
    """A label may have a second line, separated with a newline."""
    title, _, note = label.partition('\n')
    ink = W if fill in (BLUE, RED, PUR) else K
    cx, cy = x + w / 2, y + h / 2
    gap = (size + sub) / 2 + 14 if note else 0
    body = box(x, y, w, h, fill, K if fill == W else fill)
    body += t(cx, cy - gap/2 + size*.35, title, size, ink, 700)
    if note:
        body += t(cx, cy + gap/2 + sub*.35, note, sub, M if fill == W else ink)
    return body


def svg(body):
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"
      viewBox="0 0 1600 900" font-family="F">
      <defs><marker id="k" viewBox="0 0 10 10" refX="8" refY="5"
        markerWidth="5" markerHeight="5" orient="auto">
        <path d="M0 0L10 5L0 10z" fill="{K}"/></marker></defs>
      <rect width="1600" height="900" fill="{P}"/>{''.join(body)}</svg>"""


def render(source, dest, font, compiler):
    # Same local SVG -> PNG -> WebP pipeline as the approved reference plates.
    with TemporaryDirectory(dir=dest.parent) as tmp:
        html, png = Path(tmp)/'plate.html', Path(tmp)/'plate.png'
        html.write_text(f"""<!doctype html><meta charset="utf-8"><style>
          @font-face{{font-family:F;src:url("{font.as_uri()}");font-weight:100 900}}
          body{{margin:0}}svg{{display:block}}</style>{source}""", encoding='utf-8')
        run([compiler, '--disable-background-networking', '--allow-file-access-from-files',
             '--hide-scrollbars', '--window-size=1600,900', '--virtual-time-budget=3000',
             f'--user-data-dir={tmp}/profile', f'--screenshot={png}', html.as_uri()],
            check=True, stdout=-1, stderr=-1)
        run(['convert', png, '-quality', '88', dest], check=True)


def cover(dest):
    # Always start from the unrecoloured original, never re-encode the result.
    run(['convert', SRC/'cover-original.webp', '(', '-clone', '0', '-colorspace', 'Gray',
         '-colorspace', 'sRGB', '-level', '22%,95%', '+level-colors', f'{K},{P}', ')',
         '(', '-clone', '0', '-fx', '(u.r-u.g)>0.08?1:0', '-blur', '0x0.6', ')',
         '(', '-clone', '1', '-clone', '0', '-clone', '2', '-composite', ')',
         '-delete', '0-2', '-quality', '90', dest], check=True)


def build():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('chapters', nargs='*', help='e.g. ch01 ch05 cover')
    parser.add_argument('--lang', default='zh', choices=['zh', 'en'])
    parser.add_argument('--out', type=Path, default=SRC.parent)
    parser.add_argument('--svg', action='store_true', help='Also keep SVG sources for proofing')
    args = parser.parse_args()
    out = args.out.resolve()
    out.mkdir(parents=True, exist_ok=True)
    labels = json.loads((SRC/f'{args.lang}.json').read_text(encoding='utf-8'))
    chapters = args.chapters or [*labels, 'cover']
    compiler = os.getenv('CHROME') or which('chrome-headless-shell') or which('chromium')
    font = Path(os.getenv('BOOK_FONT', SRC/'NotoSansSC-VF.ttf')).resolve()
    with TemporaryDirectory(dir=out) as tmp:
        for ch in chapters:
            if ch == 'cover':
                cover(Path(tmp)/'cover.webp')
                continue
            if ch not in labels:
                parser.error(f'Unknown chapter {ch}')
            if not compiler or not font.is_file():
                parser.error('Specify CHROME and BOOK_FONT. See README.md.')
            for name, body in import_module(ch).figures(labels[ch]).items():
                stem = f'{ch}-{name}-{args.lang}'
                source = svg(body)
                if args.svg:
                    (Path(tmp)/f'{stem}.svg').write_text(source, encoding='utf-8')
                render(source, Path(tmp)/f'{stem}.webp', font, compiler)
        for path in Path(tmp).glob('*.webp'):
            dims = check_output(['identify', '-format', '%wx%h', path])
            if dims != b'1600x900' or path.stat().st_size > 110_000:
                raise ValueError(f'{path.name}: {dims}, {path.stat().st_size} bytes')
            print(path.name, path.stat().st_size)
        for path in Path(tmp).iterdir():
            target = out/path.name
            if not target.exists() or target.read_bytes() != path.read_bytes():
                path.replace(target)


if __name__ == '__main__':
    try:
        build()
    except CalledProcessError as exc:
        if exc.stderr:
            print(exc.stderr.decode(errors='replace'))
        raise
