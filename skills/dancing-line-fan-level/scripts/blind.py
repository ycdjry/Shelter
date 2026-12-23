#!/usr/bin/env python3
"""Pictures for a reviewer who must not know which is which: shuffled, marked only A, B, C ...; the key goes into a file of its own.
  python3 blind.py out.jpg old/a_32.jpg new/a_32.jpg            old against new
  python3 blind.py out.jpg ours.jpg film.jpg other1.jpg ...      does ours belong with the work it comes from? (private folder!)
The key is out.key.txt. Ask first, open the key afterwards."""
import os, random, sys
from PIL import Image, ImageDraw, ImageFont
if len(sys.argv) < 4: sys.exit(__doc__)
out, files = sys.argv[1], sys.argv[2:]; random.SystemRandom().shuffle(files); W = 960 if len(files) < 5 else 640
ims = [Image.open(f).convert('RGB') for f in files]; H = min(round(W * max(i.height / i.width for i in ims)), W * 2); cols = 2 if len(ims) != 3 else 3; rows = -(-len(ims) // cols)
sheet = Image.new('RGB', (cols * (W + 8) - 8, rows * (H + 8) - 8), (24, 24, 28)); d = ImageDraw.Draw(sheet); font = ImageFont.load_default(40)
for n, i in enumerate(ims):
    i.thumbnail((W, H)); x, y = n % cols * (W + 8), n // cols * (H + 8); sheet.paste(i, (x + (W - i.width) // 2, y + (H - i.height) // 2)); d.rectangle([x, y, x + 52, y + 52], fill=(24, 24, 28)); d.text((x + 12, y + 2), chr(65 + n), font=font, fill=(255, 255, 255))
sheet.save(out, quality=88); key = os.path.splitext(out)[0] + '.key.txt'; open(key, 'w').write('\n'.join(f'{chr(65 + n)} {f}' for n, f in enumerate(files)) + '\n'); print(out, sheet.size, 'key in', key)
