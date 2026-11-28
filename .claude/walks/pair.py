# One pair for p-endurance.mjs when ImageMagick is not on the machine: the reference left, ours
# right, both resized to 600 high, a labelled strip over each half, appended and saved as a jpg.
import sys
from PIL import Image, ImageDraw, ImageFont

ref, ours, out, left, right = sys.argv[1:6]
FONTS = ['/System/Library/Fonts/Supplemental/Arial.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']


def font():
    for f in FONTS:
        try:
            return ImageFont.truetype(f, 20)
        except OSError:
            continue
    return ImageFont.load_default()


def half(path, label):
    im = Image.open(path).convert('RGB')
    im = im.resize((round(im.width * 600 / im.height), 600), Image.LANCZOS)
    strip = Image.new('RGB', (im.width, 34), '#151515')
    ImageDraw.Draw(strip).text((im.width // 2, 17), label, fill='white', font=font(), anchor='mm')
    out_im = Image.new('RGB', (im.width, 634))
    out_im.paste(strip, (0, 0))
    out_im.paste(im, (0, 34))
    return out_im


a, b = half(ref, left), half(ours, right)
pair = Image.new('RGB', (a.width + b.width, 634), '#151515')
pair.paste(a, (0, 0))
pair.paste(b, (a.width, 0))
pair.save(out, quality=85)
