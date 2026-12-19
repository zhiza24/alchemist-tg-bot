import sys, json
from PIL import Image, ImageDraw
data = json.loads(sys.stdin.read())
out = data["out"]
filled = data.get("filled", 0)
total = data.get("total", 24)
size = 400
img = Image.new("RGB", (size, size), (30, 20, 10))
draw = ImageDraw.Draw(img)
cx, cy, r = size//2, size//2, 140
# background circle
draw.ellipse([cx-r, cy-r, cx+r, cy+r], outline=(80,60,40), width=8)
# filled segments
import math
for i in range(total):
    a1 = -90 + (360/total)*i
    a2 = a1 + (360/total) - 2
    color = (196, 140, 70) if i < filled else (50, 35, 20)
    draw.pieslice([cx-r+10, cy-r+10, cx+r-10, cy+r-10], a1, a2, fill=color)
draw.text((cx-30, cy-10), f"{filled}/{total}", fill=(255,230,180))
img.save(out)
