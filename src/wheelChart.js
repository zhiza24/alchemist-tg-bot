// Колесо жизненного баланса: картинка 1080x1080 для чата Telegram (SVG + resvg, без Python).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import * as fontkit from "fontkit";

const FONT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "assets", "fonts");
const FONT_FILES = {
  semibold: path.join(FONT_DIR, "Manrope-SemiBold.ttf"),
  bold: path.join(FONT_DIR, "Manrope-Bold.ttf"),
  extrabold: path.join(FONT_DIR, "Manrope-ExtraBold.ttf")
};
const fontCache = {};
function font(weight) {
  if (!fontCache[weight]) fontCache[weight] = fontkit.openSync(FONT_FILES[weight]);
  return fontCache[weight];
}
function textWidth(text, size, weight) {
  const f = font(weight);
  return (f.layout(String(text)).advanceWidth / f.unitsPerEm) * size;
}

function safe(s) {
  return String(s ?? "").replace(/\u0451/g, "е").replace(/\u0401/g, "Е");
}
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]));
}
const n2 = (v) => Math.round(v * 100) / 100;

// Текст: y — верх строки (как в Pillow с якорем по умолчанию).
function text(x, y, str, size, weight, fill, anchor = "start") {
  const fw = weight === "extrabold" ? 800 : weight === "semibold" ? 600 : 700;
  return '<text x="' + n2(x) + '" y="' + n2(y) + '" font-family="Manrope" font-weight="' + fw + '" font-size="' + size +
    '" fill="' + fill + '" text-anchor="' + anchor + '" dominant-baseline="text-before-edge">' + esc(str) + "</text>";
}
function rrect(x, y, w, h, r, fill, stroke, sw) {
  return '<rect x="' + n2(x) + '" y="' + n2(y) + '" width="' + n2(w) + '" height="' + n2(h) + '" rx="' + r + '" fill="' + fill + '"' +
    (stroke ? ' stroke="' + stroke + '" stroke-width="' + sw + '"' : "") + "/>";
}

export function buildWheelSvg({ title, labels, series }) {
  const W = 1080;
  const GOLD = "#f6c768";
  const CREAM = "#ffecc4";
  const o = [];
  o.push('<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + W + '" viewBox="0 0 ' + W + " " + W + '">');
  o.push('<defs><radialGradient id="bg" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#2c1c10"/><stop offset="1" stop-color="#120c08"/></radialGradient></defs>');
  o.push('<rect width="' + W + '" height="' + W + '" fill="url(#bg)"/>');

  const compare = series.length > 1;
  let tSize = 54;
  let tw = textWidth(title, tSize, "extrabold");
  if (tw > W - 80) { tSize = 44; tw = textWidth(title, tSize, "extrabold"); }
  o.push(text(W / 2, 44, title, tSize, "extrabold", GOLD, "middle"));

  const cx = W / 2;
  const cy = compare ? 566 : 580;
  const R = compare ? 282 : 296;
  const n = labels.length;
  const ang = (i) => -Math.PI / 2 + (2 * Math.PI * i) / n;
  const pt = (i, v) => {
    const a = ang(i);
    const rr = (R * Math.max(0, Math.min(10, Number(v)))) / 10;
    return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)];
  };

  for (let i = 0; i < n; i++) {
    const a0 = ang(i) - Math.PI / n, a1 = ang(i) + Math.PI / n;
    const x0 = cx + R * Math.cos(a0), y0 = cy + R * Math.sin(a0);
    const x1 = cx + R * Math.cos(a1), y1 = cy + R * Math.sin(a1);
    o.push('<path d="M' + n2(cx) + " " + n2(cy) + " L" + n2(x0) + " " + n2(y0) + " A" + R + " " + R + " 0 0 1 " + n2(x1) + " " + n2(y1) + ' Z" fill="' + (i % 2 === 0 ? "#241910" : "#1d140d") + '"/>');
  }
  for (const v of [2, 4, 6, 8, 10]) {
    const rr = (R * v) / 10;
    o.push('<circle cx="' + n2(cx) + '" cy="' + n2(cy) + '" r="' + n2(rr) + '" fill="none" stroke="' + (v === 10 ? "#a07838" : "#644b26") + '" stroke-width="' + (v === 10 ? 4 : 2) + '"/>');
  }
  for (let i = 0; i < n; i++) {
    const a = ang(i);
    o.push('<line x1="' + n2(cx) + '" y1="' + n2(cy) + '" x2="' + n2(cx + R * Math.cos(a)) + '" y2="' + n2(cy + R * Math.sin(a)) + '" stroke="#70542a" stroke-width="2"/>');
  }

  const styles = [];
  series.forEach((s, si) => {
    const pts = s.values.map((v, i) => pt(i, v));
    const alpha = (si === 0 ? (compare ? 62 : 80) : 50) / 255;
    o.push('<polygon points="' + pts.map((p) => n2(p[0]) + "," + n2(p[1])).join(" ") + '" fill="' + s.color + '" fill-opacity="' + alpha.toFixed(3) + '"/>');
    styles.push([s.color, pts]);
  });
  styles.forEach(([col, pts]) => {
    o.push('<polygon points="' + pts.map((p) => n2(p[0]) + "," + n2(p[1])).join(" ") + '" fill="none" stroke="' + col + '" stroke-width="7" stroke-linejoin="round"/>');
    for (const [x, y] of pts) o.push('<circle cx="' + n2(x) + '" cy="' + n2(y) + '" r="11" fill="' + col + '" stroke="#140e09" stroke-width="3"/>');
  });

  const ra = -Math.PI / 2 - Math.PI / n;
  for (const v of [2, 4, 6, 8, 10]) {
    const rr = (R * v) / 10;
    const lab = String(v);
    const lw = textWidth(lab, 24, "semibold");
    const lx = cx + rr * Math.cos(ra), ly = cy + rr * Math.sin(ra);
    o.push(rrect(lx - lw / 2 - 7, ly - 16, lw + 14, 32, 8, "#140e09"));
    o.push(text(lx - lw / 2, ly - 17, lab, 24, "semibold", "#d6ac60"));
  }

  const fmt = (v) => {
    v = Number(v);
    return Number.isInteger(v) ? String(v) : v.toFixed(1).replace(".", ",");
  };
  const badgeW = (t) => textWidth(t, 34, "extrabold") + 18;
  const badge = (cxi, cyi, txt, col, textcol) => {
    const w = badgeW(txt);
    o.push(rrect(cxi - w / 2, cyi - 24, w, 48, 12, "#0e0a07", col, 3));
    o.push(text(cxi, cyi - 23, txt, 34, "extrabold", textcol, "middle"));
  };

  for (let i = 0; i < n; i++) {
    const a = ang(i);
    const ca = Math.cos(a), sa = Math.sin(a);
    if (!compare) {
      const v = Number(series[0].values[i]);
      const col = series[0].color;
      const [x, y] = pt(i, Math.max(v, 0.9));
      badge(x + 36 * ca, y + 36 * sa, fmt(v), col, CREAM);
    } else {
      const vals = series.map((s) => Number(s.values[i]));
      const vmax = Math.max(...vals);
      const base = (R * Math.max(vmax, 0.9)) / 10 + 44;
      const bx = cx + base * ca, by = cy + base * sa;
      const perp = [-sa, ca];
      const texts = vals.map(fmt);
      const widths = texts.map(badgeW);
      const gap = 8;
      const total = widths.reduce((a, b) => a + b, 0) + gap * (texts.length - 1);
      let cur = -total / 2;
      texts.forEach((t, k) => {
        const col = series[k].color;
        const cxi = bx + perp[0] * (cur + widths[k] / 2);
        const cyi = by + perp[1] * (cur + widths[k] / 2);
        badge(cxi, cyi, t, col, k === 0 ? CREAM : col);
        cur += widths[k] + gap;
      });
    }
  }

  const wrap = (t, maxw) => {
    const words = String(t).replace(/\//g, "/ ").split(/\s+/).filter(Boolean);
    const lines = [];
    let cur = "";
    for (let w of words) {
      w = w.replace("/ ", "/");
      const cand = (cur + " " + w).trim();
      if (textWidth(cand, 40, "bold") <= maxw || !cur) cur = cand;
      else { lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    return lines;
  };

  labels.forEach((lab, i) => {
    const a = ang(i);
    const ca = Math.cos(a), sa = Math.sin(a);
    const lines = wrap(lab, 250);
    const lh = 46;
    const blockH = lh * lines.length;
    const dist = R + 92;
    const lx = cx + dist * ca, ly = cy + dist * sa;
    let top;
    if (sa < -0.3) top = ly - blockH + 14;
    else if (sa > 0.3) top = ly - 10;
    else top = ly - blockH / 2;
    lines.forEach((line, j) => {
      const lw = textWidth(line, 40, "bold");
      let x;
      if (Math.abs(ca) < 0.3) x = lx - lw / 2;
      else if (ca > 0) x = lx;
      else x = lx - lw;
      x = Math.max(14, Math.min(W - 14 - lw, x));
      o.push(text(x, top + j * lh, line, 40, "bold", CREAM));
    });
  });

  if (compare) {
    const y = 1008;
    const parts = series.map((s) => [s.name, s.color]);
    const widths = parts.map((p) => textWidth(p[0], 38, "bold") + 66);
    const total = widths.reduce((a, b) => a + b, 0) + 60 * (parts.length - 1);
    let x = (W - total) / 2;
    parts.forEach(([name, col], k) => {
      o.push(rrect(x, y - 8, 42, 40, 8, col));
      o.push(text(x + 58, y - 16, name, 38, "bold", CREAM));
      x += widths[k] + 60;
    });
  }
  o.push("</svg>");
  return o.join("\n");
}

export function svgToPng(svg, width) {
  const r = new Resvg(svg, {
    fitTo: width ? { mode: "width", value: width } : { mode: "original" },
    font: { fontFiles: Object.values(FONT_FILES).concat([path.join(FONT_DIR, "Manrope-Regular.ttf")]), loadSystemFonts: false, defaultFontFamily: "Manrope" }
  });
  return r.render().asPng();
}

export async function renderWheelPng({ chatId = "x", title, labels, series }) {
  const id = String(chatId).replace(/[^0-9A-Za-z_-]/g, "");
  const out = path.join(os.tmpdir(), "wheel_" + id + "_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7) + ".png");
  const svg = buildWheelSvg({
    title: safe(title),
    labels: labels.map(safe),
    series: series.map((s) => ({
      name: safe(s.name),
      color: s.color,
      values: s.values.map((v) => (Number.isFinite(Number(v)) ? Number(v) : 0))
    }))
  });
  fs.writeFileSync(out, svgToPng(svg, 1080));
  return out;
}

// Кольцо прогресса теста (Точка А) 420x420 (раньше src/betray_progress.py).
export function buildBetrayProgressSvg(answers, total) {
  const size = 420;
  const cx = size / 2, cy = size / 2, r = 150;
  const o = ['<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + " " + size + '">'];
  o.push('<rect width="' + size + '" height="' + size + '" fill="#1c140c"/>');
  o.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + (r + 6) + '" fill="none" stroke="#5a4628" stroke-width="4"/>');
  const rr = r - 8;
  for (let i = 0; i < total; i++) {
    const a1 = ((-90 + (360 / total) * i) * Math.PI) / 180;
    const a2 = ((-90 + (360 / total) * i + 360 / total - 1.5) * Math.PI) / 180;
    let color = "#2d2014";
    if (i < answers.length) {
      const side = answers[i];
      color = side === "sp" ? "#d4a848" : side === "sh" ? "#8c919b" : "#645a46";
    }
    const x1 = cx + rr * Math.cos(a1), y1 = cy + rr * Math.sin(a1);
    const x2 = cx + rr * Math.cos(a2), y2 = cy + rr * Math.sin(a2);
    o.push('<path d="M' + n2(cx) + " " + n2(cy) + " L" + n2(x1) + " " + n2(y1) + " A" + rr + " " + rr + " 0 0 1 " + n2(x2) + " " + n2(y2) + ' Z" fill="' + color + '"/>');
  }
  // Pillow рисует счетчик стандартным мелким шрифтом около центра.
  o.push('<text x="' + (cx - 28) + '" y="' + (cy - 12) + '" font-family="Manrope" font-size="11" fill="#ffe6b4" dominant-baseline="text-before-edge">' + answers.length + "/" + total + "</text>");
  o.push("</svg>");
  return o.join("\n");
}

export async function renderBetrayProgressPng(chatId, answers, total) {
  const out = path.join(os.tmpdir(), "betray_" + chatId + "_" + Date.now() + ".png");
  fs.writeFileSync(out, svgToPng(buildBetrayProgressSvg(answers || [], total), 420));
  return out;
}
