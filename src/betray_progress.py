import sys, json, math
from PIL import Image, ImageDraw
data = json.loads(sys.stdin.read())
out = data["out"]
answers = data.get("answers", [])  # list of "sp", "sh", "mid"
total = data.get("total", 24)
size = 420
img = Image.new("RGB", (size, size), (28, 20, 12))
draw = ImageDraw.Draw(img)
cx, cy, r = size//2, size//2, 150
# outer ring
draw.ellipse([cx-r-6, cy-r-6, cx+r+6, cy+r+6], outline=(90,70,40), width=4)
# segments
for i in range(total):
    a1 = -90 + (360.0/total)*i
    a2 = a1 + (360.0/total) - 1.5
    if i < len(answers):
        side = answers[i]
        if side == "sp":
            color = (212, 168, 72)   # gold
        elif side == "sh":
            color = (140, 145, 155)  # silver
        else:
            color = (100, 90, 70)    # mid / muted
    else:
        color = (45, 32, 20)         # empty
    draw.pieslice([cx-r+8, cy-r+8, cx+r-8, cy+r-8], a1, a2, fill=color)
# center text
draw.text((cx-28, cy-12), f"{len(answers)}/{total}", fill=(255, 230, 180))
img.save(out)
