# Contact sheet of Worker renders (assessment only; images are the Worker's own output, unmodified apart from scaling).
# python3 scripts/contact-sheet.py OUT.jpg --height 1400 --cols 4 img1 img2 ... [--labels a,b,c]
import sys
from PIL import Image, ImageDraw
args = sys.argv[1:]; out = args.pop(0)
def opt(k, d):
    if k in args: i = args.index(k); v = args[i + 1]; del args[i:i + 2]; return v
    return d
H = int(opt('--height', '1600')); cols = int(opt('--cols', '4')); labels = opt('--labels', ''); crop = opt('--crop', '')
W = 300
imgs = []
for p in args:
    im = Image.open(p).convert('RGB'); im = im.resize((W, int(im.height * W / im.width)))
    if crop: im = im.crop((0, 0, W, min(im.height, int(crop))))
    imgs.append(im)
h = min(H, max(i.height for i in imgs))
rows = (len(imgs) + cols - 1) // cols
sheet = Image.new('RGB', (cols * (W + 12) + 12, rows * (h + 40) + 12), (240, 240, 240))
d = ImageDraw.Draw(sheet)
labs = labels.split(',') if labels else [p.split('/')[-1].rsplit('.', 1)[0] for p in args]
for k, im in enumerate(imgs):
    x = 12 + (k % cols) * (W + 12); y = 12 + (k // cols) * (h + 40)
    sheet.paste(im.crop((0, 0, W, min(h, im.height))), (x, y + 28)); d.text((x, y + 6), labs[k], fill=(20, 20, 20))
sheet.save(out, quality=82); print(out, sheet.size)
