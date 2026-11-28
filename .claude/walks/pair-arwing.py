# One pair for p-arwing.mjs (the machine has no ImageMagick): the reference left, ours right, both
# resized to 600 high, each under a caption that wraps to its width, appended and saved as a jpg.
import sys
from PIL import Image, ImageDraw, ImageFont

ref, ours, out, left, right = sys.argv[1:6]
FONTS = ['/System/Library/Fonts/Supplemental/Arial Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf']
H, BG, FG, SIZE = 600, '#111111', '#F2F2F2', 18


def font():
    for f in FONTS:
        try:
            return ImageFont.truetype(f, SIZE)
        except OSError:
            continue
    return ImageFont.load_default()


FONT = font()


def wrap(draw, text, width):
    lines, line = [], ''
    for word in text.split():
        trial = (line + ' ' + word).strip()
        if draw.textlength(trial, font=FONT) <= width or not line:
            line = trial
        else:
            lines.append(line)
            line = word
    lines.append(line)
    return lines


def half(path, label, strip):
    im = Image.open(path).convert('RGB')
    im = im.resize((round(im.width * H / im.height), H), Image.LANCZOS)
    cap = Image.new('RGB', (im.width, strip), BG)
    d = ImageDraw.Draw(cap)
    for i, line in enumerate(wrap(d, label, im.width - 16)):
        d.text((im.width // 2, 6 + i * (SIZE + 4)), line, fill=FG, font=FONT, anchor='ma')
    out_im = Image.new('RGB', (im.width, strip + H), BG)
    out_im.paste(cap, (0, 0))
    out_im.paste(im, (0, strip))
    return out_im


probe = ImageDraw.Draw(Image.new('RGB', (10, 10)))
widths = [round(Image.open(p).width * H / Image.open(p).height) for p in (ref, ours)]
lines = max(len(wrap(probe, t, w - 16)) for t, w in zip((left, right), widths))
strip = 12 + lines * (SIZE + 4)
a, b = half(ref, left, strip), half(ours, right, strip)
pair = Image.new('RGB', (a.width + b.width, strip + H), BG)
pair.paste(a, (0, 0))
pair.paste(b, (a.width, 0))
pair.save(out, quality=88)
