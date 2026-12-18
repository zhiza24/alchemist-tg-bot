import json, sys, math
from PIL import Image, ImageDraw, ImageFont

cfg = json.load(sys.stdin)
S = 2
W = 1080 * S
FONT = "/usr/share/fonts/truetype/sand-box/google/Manrope/Manrope-VariableFont_wght.ttf"

def font(size, weight="Bold"):
    f = ImageFont.truetype(FONT, int(size * S))
    try:
        f.set_variation_by_name(weight)
    except Exception:
        pass
    return f

def hexrgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))

GOLD = hexrgb("#f6c768")
GOLD_DEEP = hexrgb("#d98a2b")
CREAM = (255, 236, 196)

img = Image.new("RGB", (W, W), (18, 12, 8))
d = ImageDraw.Draw(img)
cx0 = W / 2
for r in range(W // 2, 0, -6 * S):
    k = 1 - r / (W / 2)
    col = (int(18 + 26 * k), int(12 + 16 * k), int(8 + 8 * k))
    d.ellipse([cx0 - r, cx0 - r, cx0 + r, cx0 + r], fill=col)

series = cfg["series"]
compare = len(series) > 1

tf = font(54, "ExtraBold")
title = cfg["title"]
tw = d.textlength(title, font=tf)
if tw > W - 80 * S:
    tf = font(44, "ExtraBold")
    tw = d.textlength(title, font=tf)
d.text(((W - tw) / 2, 44 * S), title, font=tf, fill=GOLD)

cx = W / 2
cy = (580 if not compare else 566) * S
R = (296 if not compare else 282) * S
labels = cfg["labels"]
n = len(labels)

def ang(i):
    return -math.pi / 2 + 2 * math.pi * i / n

def pt(i, v):
    a = ang(i)
    rr = R * max(0.0, min(10.0, float(v))) / 10.0
    return (cx + rr * math.cos(a), cy + rr * math.sin(a))

for i in range(n):
    a0 = ang(i) - math.pi / n
    a1 = ang(i) + math.pi / n
    shade = (36, 25, 16) if i % 2 == 0 else (29, 20, 13)
    d.pieslice([cx - R, cy - R, cx + R, cy + R], math.degrees(a0), math.degrees(a1), fill=shade)

ringf = font(24, "SemiBold")
for v in (2, 4, 6, 8, 10):
    rr = R * v / 10.0
    col = (160, 120, 56) if v == 10 else (100, 75, 38)
    d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], outline=col, width=(4 if v == 10 else 2) * S)

for i in range(n):
    a = ang(i)
    d.line([(cx, cy), (cx + R * math.cos(a), cy + R * math.sin(a))], fill=(112, 84, 42), width=2 * S)

overlay = Image.new("RGBA", (W, W), (0, 0, 0, 0))
od = ImageDraw.Draw(overlay)
styles = []
for si, s in enumerate(series):
    col = hexrgb(s["color"])
    pts = [pt(i, v) for i, v in enumerate(s["values"])]
    od.polygon(pts, fill=col + ((80 if not compare else 62) if si == 0 else 50,))
    styles.append((col, pts))
img = Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB")
d = ImageDraw.Draw(img)
for si, (col, pts) in enumerate(styles):
    d.line(pts + [pts[0]], fill=col, width=7 * S, joint="curve")
    for (x, y) in pts:
        r = 11 * S
        d.ellipse([x - r, y - r, x + r, y + r], fill=col, outline=(20, 14, 9), width=3 * S)

# кольцевые числа поверх многоугольников, между верхней и верхней-левой спицами
ra = -math.pi / 2 - math.pi / n
for v in (2, 4, 6, 8, 10):
    rr = R * v / 10.0
    lab = str(v)
    lw = d.textlength(lab, font=ringf)
    lx = cx + rr * math.cos(ra)
    ly = cy + rr * math.sin(ra)
    d.rounded_rectangle([lx - lw / 2 - 7 * S, ly - 16 * S, lx + lw / 2 + 7 * S, ly + 16 * S], radius=8 * S, fill=(20, 14, 9))
    d.text((lx - lw / 2, ly - 17 * S), lab, font=ringf, fill=(214, 172, 96))

def fmt(v):
    v = float(v)
    return str(int(v)) if v == int(v) else ("%.1f" % v).replace(".", ",")

numf = font(34, "ExtraBold")

def badge(cxi, cyi, txt, col, textcol):
    tw = d.textlength(txt, font=numf)
    w = tw + 18 * S
    d.rounded_rectangle([cxi - w / 2, cyi - 24 * S, cxi + w / 2, cyi + 24 * S], radius=12 * S, fill=(14, 10, 7), outline=col, width=3 * S)
    d.text((cxi - tw / 2, cyi - 23 * S), txt, font=numf, fill=textcol)

for i in range(n):
    a = ang(i)
    ca, sa = math.cos(a), math.sin(a)
    if not compare:
        v = float(series[0]["values"][i])
        col = hexrgb(series[0]["color"])
        x, y = pt(i, max(v, 0.9))
        off = 36 * S
        badge(x + off * ca, y + off * sa, fmt(v), col, CREAM)
    else:
        vals = [float(s["values"][i]) for s in series]
        vmax = max(vals)
        base = R * max(vmax, 0.9) / 10.0 + 44 * S
        bx = cx + base * ca
        by = cy + base * sa
        perp = (-sa, ca)
        texts = [fmt(v) for v in vals]
        widths = [d.textlength(t, font=numf) + 18 * S for t in texts]
        gap = 8 * S
        total = sum(widths) + gap * (len(texts) - 1)
        cur = -total / 2
        # у верхней и нижней спицы числа ставим рядом по горизонтали, у боковых — друг над другом
        for k, t in enumerate(texts):
            col = hexrgb(series[k]["color"])
            cxi = bx + perp[0] * (cur + widths[k] / 2)
            cyi = by + perp[1] * (cur + widths[k] / 2)
            badge(cxi, cyi, t, col, CREAM if k == 0 else col)
            cur += widths[k] + gap

lf = font(40, "Bold")
def wrap(text, maxw):
    words = text.replace("/", "/ ").split()
    lines, cur = [], ""
    for w in words:
        w = w.replace("/ ", "/")
        cand = (cur + " " + w).strip()
        if d.textlength(cand, font=lf) <= maxw or not cur:
            cur = cand
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines

for i, lab in enumerate(labels):
    a = ang(i)
    ca, sa = math.cos(a), math.sin(a)
    lines = wrap(lab, 250 * S)
    lh = 46 * S
    block_h = lh * len(lines)
    dist = R + 92 * S
    lx = cx + dist * ca
    ly = cy + dist * sa
    if sa < -0.3:
        top = ly - block_h + 14 * S
    elif sa > 0.3:
        top = ly - 10 * S
    else:
        top = ly - block_h / 2
    for j, line in enumerate(lines):
        lw = d.textlength(line, font=lf)
        if abs(ca) < 0.3:
            x = lx - lw / 2
        elif ca > 0:
            x = lx
        else:
            x = lx - lw
        x = max(14 * S, min(W - 14 * S - lw, x))
        d.text((x, top + j * lh), line, font=lf, fill=CREAM)

if compare:
    legf = font(38, "Bold")
    y = 1008 * S
    parts = [(s["name"], hexrgb(s["color"])) for s in series]
    widths = [d.textlength(p[0], font=legf) + 66 * S for p in parts]
    total = sum(widths) + 60 * S * (len(parts) - 1)
    x = (W - total) / 2
    for (name, col), w in zip(parts, widths):
        d.rounded_rectangle([x, y - 8 * S, x + 42 * S, y + 32 * S], radius=8 * S, fill=col)
        d.text((x + 58 * S, y - 16 * S), name, font=legf, fill=CREAM)
        x += w + 60 * S

img = img.resize((1080, 1080), Image.LANCZOS)
img.save(cfg["out"], "PNG")
