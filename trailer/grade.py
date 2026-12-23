# Lifts the shadows of a still picture, lights stay as they are.   python3 grade.py in.jpg out.jpg 1.55
import sys
from PIL import Image, ImageFilter, ImageEnhance
src, dst, lift = sys.argv[1], sys.argv[2], float(sys.argv[3])
im = Image.open(src).convert('RGB')
# shadows up, lights kept: gamma curve weighted by how dark the surroundings are
def curve(v):
    x = v / 255
    y = x ** (1 / lift)
    return int(round(255 * (y * (1 - x) ** 1.2 + x * (1 - (1 - x) ** 1.2))))
up = im.point([curve(v) for v in range(256)] * 3)
small = im.convert('L').resize((im.width // 8, im.height // 8), Image.BILINEAR).filter(ImageFilter.GaussianBlur(10))
mask = small.point([max(0, min(255, int(255 * (1 - v / 150)))) for v in range(256)]).resize(im.size, Image.BILINEAR)
out = Image.composite(up, im, mask)
out = ImageEnhance.Color(out).enhance(1.10)
out.save(dst, quality=95, subsampling=0)
