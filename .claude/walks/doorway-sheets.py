# Contact sheets of a sweep: for each ship one picture, a row for each spot, the view with the
# doorway box and beside it the view without, with how much of the picture differs.
import sys, os, glob
from PIL import Image, ImageDraw, ImageChops, ImageStat

src, out = sys.argv[1], sys.argv[2]
only = sys.argv[3].split(',') if len(sys.argv) > 3 else None
os.makedirs(out, exist_ok=True)
W, H = int(os.environ.get("CELL_W", 512)), int(os.environ.get("CELL_H", 320))
names = sorted(glob.glob(os.path.join(src, '*.png')))
ships = {}
for path in names:
    base = os.path.basename(path)[:-4]
    if '-without-' in base:
        continue
    ship = base.split('-')[0]
    ships.setdefault(ship, []).append(base)
order = ['out-stand', 'out-1.5', 'out-0.35', 'in-0.3', 'in-1.2', 'in-2.5', 'in-boarding', 'past-near', 'past-far']
for ship, poses in ships.items():
    if only and ship not in only:
        continue
    poses.sort(key=lambda b: next((i for i, o in enumerate(order) if b.endswith(o)), 99))
    rows = []
    for base in poses:
        cells = [(base, os.path.join(src, base + '.png'))]
        for w in sorted(glob.glob(os.path.join(src, base + '-without-*.png'))):
            cells.append((os.path.basename(w)[len(base) + 1:-4], w))
        rows.append(cells)
    cols = max(len(r) for r in rows)
    sheet = Image.new('RGB', (W * cols, (H + 18) * len(rows)), (20, 20, 20))
    pen = ImageDraw.Draw(sheet)
    for j, cells in enumerate(rows):
        first = None
        for i, (label, path) in enumerate(cells):
            im = Image.open(path).convert('RGB')
            if first is None:
                first = im
                note = ''
            else:
                diff = ImageChops.difference(first, im).convert('L').point(lambda v: 255 if v > 24 else 0)
                note = '  differs %.1f%%' % (100.0 * ImageStat.Stat(diff).mean[0] / 255.0)
            sheet.paste(im.resize((W, H)), (i * W, j * (H + 18) + 18))
            pen.text((i * W + 4, j * (H + 18) + 3), label + note, fill=(255, 255, 255))
    sheet.save(os.path.join(out, ship + '.png'))
    print(ship, len(rows), 'rows')
