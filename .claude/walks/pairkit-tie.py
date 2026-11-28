# The pairs' pictures, with Pillow (no ImageMagick on this machine).
#   pairkit.py pair <reference> <ours> <out.jpg> <left label> <right label> [font]
#   pairkit.py center <file>         prints the middle of what is not the sky, as fractions of the width and height
#   pairkit.py green <file>          prints the share of the picture that is the bolts' bright green
import sys
from PIL import Image, ImageDraw, ImageFont

def half(path, text, font):
    im = Image.open(path).convert('RGB')
    h = 600
    im = im.resize((round(im.width * h / im.height), h), Image.LANCZOS)
    out = Image.new('RGB', (im.width, h + 40), (17, 17, 17))
    out.paste(im, (0, 40))
    d = ImageDraw.Draw(out)
    f = ImageFont.truetype(font, 22) if font else ImageFont.load_default()
    d.text((out.width // 2, 8), text, fill=(242, 242, 242), font=f, anchor='ma')
    return out

if sys.argv[1] == 'pair':
    ref, ours, out, lt, rt = sys.argv[2:7]
    font = sys.argv[7] if len(sys.argv) > 7 else None
    a, b = half(ref, lt, font), half(ours, rt, font)
    both = Image.new('RGB', (a.width + b.width, a.height), (17, 17, 17))
    both.paste(a, (0, 0))
    both.paste(b, (a.width, 0))
    both.save(out, quality=88)
elif sys.argv[1] == 'center':
    # the middle of what is not the sky: the box round every pixel unlike the corner's, stars median-filtered away
    from PIL import ImageFilter, ImageChops
    im = Image.open(sys.argv[2]).convert('RGB').filter(ImageFilter.MedianFilter(5))
    bg = Image.new('RGB', im.size, im.getpixel((2, 2)))
    diff = ImageChops.difference(im, bg).convert('L').point(lambda v: 255 if v > 40 else 0)
    box = diff.getbbox()
    print('none' if not box else f'{(box[0] + box[2]) / 2 / im.width} {(box[1] + box[3]) / 2 / im.height}')
else:
    im = Image.open(sys.argv[2]).convert('RGB')
    im = im.resize((im.width // 2, im.height // 2))
    px = list(im.getdata())
    n = sum(1 for r, g, b in px if g > 153 and r < 140 and b < 140)
    print(n / len(px))
