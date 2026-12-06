"""MeepleBoard brand (direction C evolved): SVG masters and PNG exports.

Symbol: brick tile, white meeple standing on three board spaces in the person colours. Wordmark: «meepleboard» in Bricolage
Grotesque ExtraBold (opsz 96), outlined so it needs no font. Writes assets/brand/meepleboard (vector masters, app icons, splash, favicon, notification icon).
Needs: pip install fonttools uharfbuzz resvg-py
Run from the app folder: python3 tools/brand/generate.py tools/brand/fonts/BricolageGrotesque-Variable.ttf assets/brand/meepleboard
The font is under the SIL Open Font License (tools/brand/fonts/OFL-BricolageGrotesque.txt).
"""
import os, sys
import uharfbuzz as hb
import resvg_py
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

FONT, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)

BRICK, BRICK_DARK = "#C8461A", "#FF7A45"
INK, INK_DARK, PAPER, NIGHT = "#16171A", "#F2F2EE", "#F3F3F0", "#111215"
PIECES = ["#6FA3FF", "#4CC68B", "#C79BF0"]  # Azul, Verde, Ameixa (person colours, dark tints read best on brick)

# The meeple: the classic board-game piece (round head, broad arms, wide stance), symmetric on the 100 grid.
MEEPLE = ("M50 7C59.4 7 67 14.6 67 24C67 28.6 65.2 32.8 62.2 35.8L85.6 43.4C91 45.2 92.6 51.9 88.6 55.9C87.1 57.4 85 58.2 82.9 58"
          "L68.4 56.6L79.4 86C80.6 89.2 78.2 92.6 74.8 92.6H59.4C57.4 92.6 55.7 91.3 55.1 89.4L50 73L44.9 89.4C44.3 91.3 42.6 92.6 40.6 92.6"
          "H25.2C21.8 92.6 19.4 89.2 20.6 86L31.6 56.6L17.1 58C15 58.2 12.9 57.4 11.4 55.9C7.4 51.9 9 45.2 14.4 43.4L37.8 35.8"
          "C34.8 32.8 33 28.6 33 24C33 14.6 40.6 7 50 7Z")
# Meeple on the board: the piece stands on a track of three spaces in the person colours (left to right).
M_TOP, M_H = 13.0, 53.0                 # meeple from y 13 to 66 (path spans y 7..92.6)
S = M_H / 85.6
TX, TY = 50 - 50 * S, M_TOP - 7 * S
SQ, SGAP, SY, SRX = 15.5, 4.5, 72.0, 4.0  # three spaces, 6 units below the feet


def mark(fg, pieces):
    x0 = 50 - (3 * SQ + 2 * SGAP) / 2
    spaces = "".join(f'<rect x="{x0 + i * (SQ + SGAP):.2f}" y="{SY}" width="{SQ}" height="{SQ}" rx="{SRX}" fill="{c}"/>' for i, c in enumerate(pieces))
    return f'<path transform="translate({TX:.3f} {TY:.3f}) scale({S:.5f})" d="{MEEPLE}" fill="{fg}"/>{spaces}'


def svg(view, body, w=None, h=None, label=None):
    size = f' width="{w}" height="{h}"' if w else ""
    a11y = f' role="img" aria-label="{label}"' if label else ' aria-hidden="true"'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view}"{size}{a11y}>{body}</svg>\n'


def tile(bg=BRICK, fg="#FFFFFF", pieces=PIECES, rx=24):
    return f'<rect width="100" height="100" rx="{rx}" fill="{bg}"/>{mark(fg, pieces)}'


# Wordmark outlines, shaped by HarfBuzz (kerning) with a light -0.015 em tracking (tighter merges letters at this weight).
font = TTFont(FONT)
upem = font["head"].unitsPerEm
glyphs = font.getGlyphSet()
blob = hb.Blob.from_file_path(FONT)
hbfont = hb.Font(hb.Face(blob))
buf = hb.Buffer(); buf.add_str("meepleboard"); buf.guess_segment_properties()
hb.shape(hbfont, buf, {"kern": True, "liga": True})
order = font.getGlyphOrder()
pen = SVGPathPen(glyphs); bounds = BoundsPen(glyphs)
x = 0
track = -0.015 * upem
for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
    name = order[info.codepoint]
    for target in (pen, bounds):
        glyphs[name].draw(TransformPen(target, (1, 0, 0, -1, x + pos.x_offset, -pos.y_offset)))
    x += pos.x_advance + track
xmin, ymin, xmax, ymax = bounds.bounds          # y is flipped: ymin = ascender top (negative)
WORD = pen.getCommands()
ascender_top = -ymin                             # top of l/b/d above the baseline, font units
word_w = xmax - xmin


def wordmark(fill):
    return svg(f"{xmin:.0f} {ymin:.0f} {word_w:.0f} {ymax - ymin:.0f}", f'<path d="{WORD}" fill="{fill}"/>', label="MeepleBoard")


def lockup(ink, stacked=False):
    """Symbol + wordmark. Wordmark size 0.47 × tile; the ascender-to-baseline band is centred on the tile."""
    T = 100
    k = 0.47 * T / upem  # font size 0.47 × tile, as in the prototype (64 / 30)
    band = ascender_top * k
    if not stacked:
        gap = 0.24 * T
        ox = T + gap - xmin * k
        oy = T / 2 + band / 2
        W = T + gap + word_w * k
        body = f'<g>{tile()}</g><path transform="translate({ox:.2f} {oy:.2f}) scale({k:.5f})" d="{WORD}" fill="{ink}"/>'
        return svg(f"0 0 {W:.1f} {T}", body, label="MeepleBoard")
    gap = 0.18 * T
    W = max(T, word_w * k)
    tx = (W - T) / 2
    ox = (W - word_w * k) / 2 - xmin * k
    oy = T + gap + band
    H = oy + (ymax * k)
    body = f'<g transform="translate({tx:.2f} 0)">{tile()}</g><path transform="translate({ox:.2f} {oy:.2f}) scale({k:.5f})" d="{WORD}" fill="{ink}"/>'
    return svg(f"0 0 {W:.1f} {H:.1f}", body, label="MeepleBoard")


files = {
    "symbol.svg": svg("0 0 100 100", tile(), label="MeepleBoard"),
    "wordmark-light.svg": wordmark(INK),
    "wordmark-dark.svg": wordmark(INK_DARK),
    "logo-light.svg": lockup(INK),
    "logo-dark.svg": lockup(INK_DARK),
    "logo-stacked-light.svg": lockup(INK, stacked=True),
    "logo-stacked-dark.svg": lockup(INK_DARK, stacked=True),
    # App icons: full bleed (the system masks the corners).
    "icon-ios-light.svg": svg("0 0 100 100", f'<rect width="100" height="100" fill="{BRICK}"/>{mark("#FFFFFF", PIECES)}'),
    "icon-ios-dark.svg": svg("0 0 100 100", f'<rect width="100" height="100" fill="{NIGHT}"/>{mark(BRICK_DARK, PIECES)}'),
    "icon-ios-tinted.svg": svg("0 0 100 100", f'<rect width="100" height="100" fill="#000000"/>{mark("#FFFFFF", ["#BDBDBD"] * 3)}'),
    # Android adaptive: 108 dp canvas, everything inside the 66 dp safe circle.
    "android-foreground.svg": svg("0 0 108 108", f'<g transform="translate(19 19) scale(0.70)">{mark("#FFFFFF", PIECES)}</g>'),
    "android-monochrome.svg": svg("0 0 108 108", f'<g transform="translate(19 19) scale(0.70)">{mark("#FFFFFF", ["#FFFFFF"] * 3)}</g>'),
    # Splash: the symbol alone (Android 12+ shows only an icon), on paper or night.
    "splash-symbol.svg": svg("0 0 100 100", tile()),
}
for name, text in files.items():
    open(os.path.join(OUT, name), "w").write(text)

png = {
    "icon-ios-light.png": ("icon-ios-light.svg", 1024), "icon-ios-dark.png": ("icon-ios-dark.svg", 1024),
    "icon-ios-tinted.png": ("icon-ios-tinted.svg", 1024), "android-foreground.png": ("android-foreground.svg", 1024),
    "android-monochrome.png": ("android-monochrome.svg", 1024), "splash-symbol.png": ("splash-symbol.svg", 1024),
    "favicon.png": ("symbol.svg", 48), "symbol-1024.png": ("symbol.svg", 1024),
    "notification-icon.png": ("android-monochrome.svg", 96),
}
for name, (src, size) in png.items():
    data = resvg_py.svg_to_bytes(svg_path=os.path.join(OUT, src), width=size, height=size)
    open(os.path.join(OUT, name), "wb").write(bytes(data))
print("wordmark em:", round(word_w / upem, 3), "ascender:", round(ascender_top / upem, 3), "files:", len(files) + len(png))
