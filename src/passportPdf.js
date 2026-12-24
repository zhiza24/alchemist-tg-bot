import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import PDFDocument from "pdfkit";
import { pathToFileURL } from "node:url";
import { MEDIA_DIR, genderize, noYo } from "./content.js";
import { PASSPORT, calculatePassport, arcanaTitle } from "./passport.js";
const ASSETS_FONTS = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "assets", "fonts");
const MANROPE = path.join(ASSETS_FONTS, "Manrope-VariableFont_wght.ttf");
const CORMORANT = path.join(ASSETS_FONTS, "CormorantGaramond-VariableFont_wght.ttf");
const CORMORANT_IT = path.join(ASSETS_FONTS, "CormorantGaramond-Italic-VariableFont_wght.ttf");
import { parseBirthDate } from "./scoring.js";

function isF(gender) { return gender === "f" || gender === "ж"; }
function natureName(k, gender) { const a = PASSPORT.nature.A[k]; return isF(gender) ? a.nameF : a.name; }
function say(text, gender) {
  const pair = PASSPORT.genderedTexts && PASSPORT.genderedTexts[text];
  const t = pair ? (isF(gender) ? pair.f : pair.m) : text;
  return genderize(t, gender);
}
function esc(s) { return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function furl(p) { return pathToFileURL(p).href; }

export function safeFileName(name) {
  const s = String(name || "Герой").replace(/[^\p{L}\p{N}_-]+/gu, "_").replace(/^_+|_+$/g, "").slice(0, 40);
  return s || "Герой";
}

function arcanaBlocks(id, position, gender) {
  const a = PASSPORT.arcana[id - 1];
  const h = [];
  h.push('<div class="sub"><div class="lbl">' + (position ? "Ресурс в этой области" : "Ресурс") + "</div><p>" + esc(say(a.resource, gender)) + "</p></div>");
  h.push('<div class="sub shadow"><div class="lbl">' + (position ? "Возможная тень в этой области" : "Возможная тень") + "</div><p>" + esc(say(a.shadow, gender)) + "</p></div>");
  h.push('<div class="sub"><div class="lbl">Внутреннее противоречие</div><p>' + esc(say(a.inner_conflict, gender)) + "</p></div>");
  h.push('<div class="sub last"><div class="lbl">Что можно заметить</div><ul>' + a.behavior.map((t) => "<li>" + esc(say(t, gender)) + "</li>").join("") + "</ul></div>");
  return h.join("\n");
}

const CSS = `
@font-face{font-family:Manrope;src:url("__MANROPE__");font-weight:400}
@font-face{font-family:"Cormorant Garamond";src:url("__CORM__");font-weight:600}
@font-face{font-family:"Cormorant Garamond";src:url("__CORMIT__");font-weight:600;font-style:italic}
@page{
  size:105mm 235mm;margin:8mm 7mm 8mm 7mm;background:#fbf7ef;
  @bottom-left{content:"Путь современного Алхимика · Майя Явь";font-family:Manrope;font-size:8.5pt;color:#6e5f4b;letter-spacing:.04em}
  @bottom-right{content:counter(page);font-family:Manrope;font-size:9pt;color:#b0731a}
}
@page:first{@bottom-left{content:""}@bottom-right{content:""}}
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#fbf7ef;color:#1e1915;font-family:Manrope,sans-serif;font-size:15.5pt;line-height:1.48;-webkit-print-color-adjust:exact;print-color-adjust:exact}
p{margin:0 0 2.6mm;orphans:2;widows:2}
.cover{page-break-after:always;text-align:center;padding-top:1mm}
.eyebrow{font-weight:700;font-size:9.5pt;letter-spacing:.2em;color:#b0731a;text-transform:uppercase}
.frame{margin:6mm auto 6mm;width:37mm;height:45mm;border-radius:6mm;padding:1.6mm;background:#fffdf8;border:1.5pt solid #c88a28;outline:0.6pt solid rgba(200,138,40,.55);outline-offset:1.2mm}
.frame{overflow:hidden}.frame img{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 18%;border-radius:5.8mm;border:.5mm solid #fbf7ef}
h1.big{font-family:"Cormorant Garamond",Georgia,serif;font-weight:700;font-size:28pt;line-height:1;margin:0 0 1mm;color:#9a6212}
.who{font-family:"Cormorant Garamond",Georgia,serif;font-weight:700;font-size:21pt;color:#1e1915;margin:0}
.bd{font-size:12pt;color:#6e5f4b;letter-spacing:.12em;margin-top:.5mm}
.orn{display:flex;align-items:center;justify-content:center;gap:3mm;margin:1.5mm auto;color:#c88a28;font-size:10pt}
.orn:before,.orn:after{content:"";display:block;width:26mm;height:.3mm}
.orn:before{background:linear-gradient(90deg,transparent,#c88a28)}
.orn:after{background:linear-gradient(90deg,#c88a28,transparent)}
.pill{display:inline-block;border:1px solid rgba(176,115,26,.35);border-radius:5mm;background:#fffdf8;padding:3mm 4mm;margin:1mm 0;max-width:84mm}
.pill .k{font-size:10pt;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#b0731a}
.pill .v{font-family:"Cormorant Garamond",Georgia,serif;font-weight:700;font-size:21pt;color:#9a6212;line-height:1.1;margin:.5mm 0 1mm}
.pill .e{font-size:13pt;color:#1e1915;line-height:1.45}
.badge{display:inline-block;white-space:nowrap;margin-top:2mm;padding:1.8mm 5mm;border-radius:999px;background:linear-gradient(135deg,#f6c768,#d98a2b);color:#2a1606;font-weight:800;font-size:13pt}
.sign{margin-top:2.5mm;font-size:9.5pt;letter-spacing:.12em;text-transform:uppercase;color:#6e5f4b}
.sec-head{margin:0 0 4mm;padding-bottom:2.5mm;border-bottom:.3mm solid rgba(176,115,26,.4);break-after:avoid}
.sec-head .k{font-size:10pt;font-weight:800;letter-spacing:.18em;text-transform:uppercase;color:#b0731a}
.sec-head h2{font-family:"Cormorant Garamond",Georgia,serif;font-weight:700;font-size:27pt;line-height:1.05;margin:1mm 0 0;color:#9a6212}
.sec-head .s{font-size:13pt;color:#6e5f4b;margin-top:1.5mm}
.hero-line{font-family:"Cormorant Garamond",Georgia,serif;font-weight:700;font-size:24pt;color:#1e1915;line-height:1.1;margin:0 0 2mm}
.lead{font-weight:700;font-size:16pt;color:#9a6212}
.card{background:#fffdf8;border:1px solid rgba(176,115,26,.28);border-radius:4.5mm;padding:4mm 4.5mm;margin:0 0 4mm}

h3{font-family:"Cormorant Garamond",Georgia,serif;font-weight:700;font-size:22pt;color:#9a6212;margin:5mm 0 2mm;break-after:avoid}
.lbl{font-size:13pt;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#b0731a;margin:0 0 1mm;break-after:avoid}
.sub{margin:0 0 2.6mm}
.sub.last{margin-bottom:0}
.sub p{margin:0}
.sub.shadow .lbl{color:#9a5a1a}
ul{margin:0;padding:0 0 0 5mm}
li{margin:0 0 1mm;padding-left:1mm}
li::marker{color:#b0731a}
.facet-feat{margin:0 0 2.5mm;padding:2.5mm 3.5mm;border-left:.8mm solid rgba(176,115,26,.6);background:rgba(200,138,40,.08);border-radius:0 3mm 3mm 0}
.facet-feat b{color:#9a6212}
.facet-feat .t{color:#6e5f4b;font-size:14pt}
.way{margin-top:1mm;padding:3mm 4mm;border-radius:3mm;background:rgba(200,138,40,.1);border:1px dashed rgba(176,115,26,.45);font-weight:600}
.fhead{margin:0 0 1.5mm;break-after:avoid}
.fno{display:inline-block;font-weight:800;font-size:11pt;letter-spacing:.16em;color:#2a1606;background:linear-gradient(135deg,#f6c768,#d98a2b);border-radius:999px;padding:.8mm 3mm}
.ftitle{font-family:"Cormorant Garamond",Georgia,serif;font-weight:700;font-size:22pt;color:#1e1915;line-height:1.1;break-after:avoid}
.farc{font-family:"Cormorant Garamond",Georgia,serif;font-weight:700;font-size:19pt;color:#9a6212;margin:0 0 2mm;break-after:avoid}
.ctx{font-style:italic;font-family:"Cormorant Garamond",Georgia,serif;font-size:16.5pt;color:#4a3d2e;margin:0 0 3.5mm}
.newpage{break-before:page}
.notice{margin-top:4mm;font-size:12pt;color:#6e5f4b;font-style:italic}
`;

export function buildPassportHtml(user, gender = "f", opts = {}) {
  const full = !!opts.includeAllFacets;
  const ps = calculatePassport(user.birth);
  if (!ps) return null;
  const female = isF(gender);
  const name = user.name || (female ? "Героиня" : "Герой");
  const bd = parseBirthDate(user.birth);
  const birth = bd ? bd.formatted : String(user.birth || "");
  const portrait = path.join(MEDIA_DIR, female ? "hero_f_portrait.jpg" : "hero_m_portrait.jpg");
  const A = ps.positions.A;
  const arc = PASSPORT.arcana[A - 1];
  const essence = say(String(arc.resource || ""), gender).split(/(?<=\.)\s/)[0];
  const N = PASSPORT.nature;
  const nat = N.A[ps.nature.primary];
  const natName = natureName(ps.nature.primary, gender);
  const css = CSS.replace("__MANROPE__", furl(MANROPE)).replace("__CORM__", furl(CORMORANT)).replace("__CORMIT__", furl(CORMORANT_IT));
  const out = [];
  out.push('<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Паспорт героя</title><style>' + css + "</style></head><body>");
  out.push('<section class="cover">');
  out.push('<div class="eyebrow">Путь современного Алхимика</div>');
  out.push('<div class="frame"><img src="' + furl(portrait) + '" alt=""></div>');
  out.push('<h1 class="big">Паспорт героя</h1>');
  out.push('<div class="who">' + esc(name) + "</div>");
  out.push('<div class="bd">' + esc(birth) + "</div>");
  out.push('<div class="orn">✦</div>');
  out.push('<div class="pill"><div class="k">Твой основной ресурс</div><div class="v">' + A + " · " + esc(arcanaTitle(A, gender)) + '</div><div class="e">' + esc(essence) + "</div></div><br>");
  out.push('<div class="badge">Твоя природа · ' + esc(natName) + "</div>");
  out.push('<div class="sign">Майя Явь · Персональная расшифровка</div>');
  out.push("</section>");
  out.push("<section>");
  out.push('<div class="sec-head"><div class="k">Паспорт героя · раздел 1</div><h2>Твоя природа</h2></div>');
  out.push('<div class="card">');
  out.push('<div class="lbl">Твой исходный профиль</div>');
  out.push('<div class="hero-line">' + esc(natName) + "</div>");
  out.push('<p class="lead">' + esc(genderize(nat.lead, gender)) + "</p>");
  if (!full) out.push("</div>");
  if (full) {
  for (const t of nat.text) out.push("<p>" + esc(genderize(t, gender)) + "</p>");
  out.push("<p style=\"margin:0\">" + esc(genderize(nat.tool, gender)) + "</p>");
  out.push("</div>");
  out.push('<div class="card keep"><div class="lbl">Как это проявляется</div><ul>' + nat.shows.map((t) => "<li>" + esc(genderize(t, gender)) + "</li>").join("") + "</ul></div>");
  out.push('<div class="card keep"><div class="sub"><div class="lbl">На что стоит обратить внимание</div><p>' + esc(genderize(nat.risk, gender)) + "</p></div>");
  out.push('<div class="sub last"><div class="lbl">Что поможет переключиться</div><p>' + esc(genderize(nat.turn, gender)) + "</p></div></div>");
  out.push('<div class="way" style="margin-bottom:5mm"><span class="lbl">Подходящая стратегия</span><br>' + esc(genderize(nat.way, gender)) + "</div>");
  out.push("<h3>Дополнительные особенности</h3>");
  out.push('<div class="card">');
  for (const [role, label] of N.FAC) {
    const k = ps.nature.facets[role];
    out.push('<div class="facet-feat"><b>' + esc(label) + "</b> — " + esc(natureName(k, gender)) + ' <span class="t">· ' + esc(N.A[k].mech.toLowerCase()) + "</span>");
    out.push("<div>" + esc(genderize((N.FACET_COPY[role] && N.FACET_COPY[role][k]) || "", gender)) + "</div>");
    out.push('<div class="t">Что поможет переключиться: ' + esc(genderize((N.FACET_TURN[role] && N.FACET_TURN[role][k]) || "", gender)) + "</div></div>");
  }
  const d = N.DT[ps.nature.facets.decision];
  out.push('<div class="facet-feat" style="margin:0"><b>Принятие решений</b> — ' + esc(genderize(d.name, gender)) + "<div>" + esc(genderize(d.text, gender)) + "</div></div>");
  out.push("</div>");
  }
  out.push('<div class="card">');
  out.push('<p class="ctx" style="margin-bottom:1mm">Твоя дата рождения хранит главный образ героя, в котором тебе легче всего раскрываться</p>');
  out.push('<div class="hero-line">' + A + " · " + esc(arcanaTitle(A, gender)) + "</div>");
  out.push(arcanaBlocks(A, null, gender));
  out.push("</div>");
  out.push("</section>");
  if (full) {
  out.push('<section>');
  out.push('<div class="sec-head"><div class="k">Паспорт героя · раздел 2</div><h2>Девять граней твоего Паспорта</h2><div class="s">Твоя дата рождения хранит несколько граней: в каждой сфере жизни ты проявляешься по-своему.</div></div>');
  PASSPORT.positions.forEach((p, i) => {
    const n = ps.positions[p.id];
    out.push('<div class="card facet">');
    out.push('<div class="fhead"><span class="fno">' + String(i + 1).padStart(2, "0") + " · Грань " + p.id + "</span></div>");
    out.push('<div class="ftitle">' + esc(p.name) + "</div>");
    out.push('<div class="farc">' + n + " · " + esc(arcanaTitle(n, gender)) + "</div>");
    out.push('<p class="ctx">О чем эта грань: ' + esc(genderize(p.context, gender)) + "</p>");
    out.push(arcanaBlocks(n, p.id, gender));
    out.push("</div>");
  });
  if (PASSPORT.notice) out.push('<p class="notice">' + esc(PASSPORT.notice) + "</p>");
  out.push("</section>");
  }
  out.push("</body></html>");
  return noYo(out.join("\n"));
}

// Запись операций рисования: фоны карточек попадают в нижний слой страницы, текст — в верхний.
const DRAW_METHODS = ["save", "restore", "rect", "roundedRect", "moveTo", "lineTo", "quadraticCurveTo", "bezierCurveTo", "clip", "fill", "stroke", "fillAndStroke", "lineWidth", "dash", "undash", "fillColor", "strokeColor", "fillOpacity", "strokeOpacity", "opacity", "text", "image", "circle", "translate", "scale"];
function recordDoc(doc) {
  const pages = [{ bg: [], fg: [] }];
  let cur = pages[0];
  let layer = "fg";
  const rec = { __pages: pages, setLayer(l) { layer = l; } };
  const names = new Set();
  for (let p = doc; p && p !== Object.prototype; p = Object.getPrototypeOf(p)) for (const k of Object.getOwnPropertyNames(p)) names.add(k);
  for (const k of names) {
    const v = doc[k];
    if (typeof v !== "function") { Object.defineProperty(rec, k, { get: () => doc[k], set: (x) => { doc[k] = x; } }); continue; }
    if (k === "font" || k === "fontSize") {
      rec[k] = (...args) => { const Lk = layer; v.apply(doc, args); cur[Lk].push(() => { v.apply(doc, args); }); return rec; };
    } else if (DRAW_METHODS.includes(k)) {
      rec[k] = (...args) => { const Lk = layer; cur[Lk].push(() => { doc[k](...args); }); return rec; };
    } else if (k === "addPage") {
      rec[k] = (...args) => { doc.addPage(...args); cur = { bg: [], fg: [] }; pages.push(cur); return rec; };
    } else {
      rec[k] = (...args) => { const r = v.apply(doc, args); return r === doc ? rec : r; };
    }
  }
  rec.flush = () => {
    const range = doc.bufferedPageRange();
    pages.forEach((p, i) => {
      doc.switchToPage(range.start + i);
      for (const f of p.bg) f();
      for (const f of p.fg) f();
    });
  };
  return rec;
}

// ---------- PDF-буклет на pdfkit (без Python/WeasyPrint) ----------
const MM = 72 / 25.4;
const PAGE_W = 105 * MM;
const PAGE_H = 235 * MM;
const M_TOP = 8 * MM;
const M_SIDE = 7 * MM;
const M_BOTTOM = 8 * MM;
const CONTENT_W = PAGE_W - 2 * M_SIDE;
const BOTTOM = PAGE_H - M_BOTTOM;
const BG = "#fbf7ef";
const CARD_BG = "#fffdf8";
const CARD_BORDER = "#ecdec6";
const GOLD = "#b0731a";
const GOLD_DEEP = "#9a6212";
const INK = "#1e1915";
const MUTED = "#6e5f4b";
const FONTS = {
  sans: path.join(ASSETS_FONTS, "Manrope-Regular.ttf"),
  sansBold: path.join(ASSETS_FONTS, "Manrope-Bold.ttf"),
  sansXBold: path.join(ASSETS_FONTS, "Manrope-ExtraBold.ttf"),
  sansSemi: path.join(ASSETS_FONTS, "Manrope-SemiBold.ttf"),
  serif: path.join(ASSETS_FONTS, "CormorantGaramond-Bold.ttf"),
  serifIt: path.join(ASSETS_FONTS, "CormorantGaramond-Italic.ttf")
};

// Стили текста (размеры и интервалы как в прежней HTML/CSS-верстке).
const ST = {
  body: { font: "sans", size: 15.5, lh: 1.48, color: INK },
  lead: { font: "sansBold", size: 16, lh: 1.48, color: GOLD_DEEP },
  lbl: { font: "sansXBold", size: 13, lh: 1.48, color: GOLD, upper: true, spacing: 0.08, after: 1 * MM },
  hero: { font: "serif", size: 24, lh: 1.1, color: INK, after: 2 * MM },
  ctx: { font: "serifIt", size: 16.5, lh: 1.48, color: "#4a3d2e" },
  ftitle: { font: "serif", size: 22, lh: 1.1, color: INK },
  farc: { font: "serif", size: 19, lh: 1.48, color: GOLD_DEEP, after: 2 * MM },
  h3: { font: "serif", size: 22, lh: 1.48, color: GOLD_DEEP, before: 5 * MM, after: 2 * MM },
  way: { font: "sansSemi", size: 15.5, lh: 1.48, color: INK },
  waylbl: { font: "sansXBold", size: 13, lh: 1.48, color: GOLD, upper: true, spacing: 0.08 },
  featb: { font: "sansBold", size: 15.5, lh: 1.48, color: GOLD_DEEP },
  featt: { font: "sans", size: 14, lh: 1.48, color: MUTED },
  notice: { font: "serifIt", size: 12, lh: 1.48, color: MUTED, before: 4 * MM }
};

function paintBackground(doc) {
  if (doc.setLayer) doc.setLayer("bg");
  doc.save().rect(0, 0, PAGE_W, PAGE_H).fill(BG).restore();
  if (doc.setLayer) doc.setLayer("fg");
}

class Layout {
  constructor(doc) {
    this.doc = doc;
    this.y = M_TOP;
    this.stack = []; // открытые карточки (внешняя + вложенные)
  }
  get card() { return this.stack.length ? this.stack[this.stack.length - 1] : null; }
  newPage() {
    this.doc.addPage({ size: [PAGE_W, PAGE_H], margin: 0 });
    paintBackground(this.doc);
    this.y = M_TOP;
  }
  ensure(h) {
    if (this.y + h > BOTTOM && this.y > M_TOP + 0.5) {
      const open = this.stack.slice();
      for (let i = open.length - 1; i >= 0; i--) this.closeCardSegment(open[i], false);
      this.newPage();
      for (const c of open) { c.top = M_TOP; }
      this.y = M_TOP;
      return true;
    }
    return false;
  }
  font(st) { this.doc.font(FONTS[st.font]).fontSize(st.size); }

  // Разбивка абзаца на строки; runs = [{ text, st, color? }]
  wrapRuns(runs, width) {
    const doc = this.doc;
    const tokens = [];
    for (const r of runs) {
      const parts = String(r.text ?? "").split(/(\s+)/);
      for (const p of parts) if (p) tokens.push({ text: p, r, space: /^\s+$/.test(p) });
    }
    const lines = [];
    let line = [], lw = 0;
    const widthOf = (t) => { this.font(t.r.st); return doc.widthOfString(t.text, { characterSpacing: t.r.st.spacing ? t.r.st.spacing * t.r.st.size : 0 }); };
    for (const t of tokens) {
      if (t.space) { if (line.length) { line.push(t); lw += widthOf(t); } continue; }
      const w = widthOf(t);
      if (line.length && lw + w > width + 0.5) {
        while (line.length && line[line.length - 1].space) { lw -= widthOf(line.pop()); }
        lines.push(line);
        line = []; lw = 0;
      }
      // очень длинное слово: режем по символам
      if (!line.length && w > width) {
        let cur = "";
        for (const ch of t.text) {
          this.font(t.r.st);
          if (cur && doc.widthOfString(cur + ch) > width) { lines.push([{ text: cur, r: t.r }]); cur = ch; }
          else cur += ch;
        }
        line.push({ text: cur, r: t.r }); lw = widthOf({ text: cur, r: t.r });
        continue;
      }
      line.push(t); lw += w;
    }
    while (line.length && line[line.length - 1].space) line.pop();
    if (line.length) lines.push(line);
    return lines;
  }
  lineWidth(line) {
    let w = 0;
    for (const t of line) { this.font(t.r.st); w += this.doc.widthOfString(t.text, { characterSpacing: t.r.st.spacing ? t.r.st.spacing * t.r.st.size : 0 }); }
    return w;
  }
  drawLine(line, x, y, width, align) {
    const doc = this.doc;
    let cx = x;
    if (align === "center") cx = x + (width - this.lineWidth(line)) / 2;
    for (const t of line) {
      const st = t.r.st;
      this.font(st);
      const opt = { lineBreak: false, characterSpacing: st.spacing ? st.spacing * st.size : 0 };
      doc.fillColor(t.r.color || st.color).text(t.text, cx, y, opt);
      cx += doc.widthOfString(t.text, { characterSpacing: opt.characterSpacing });
    }
  }

  // Абзац: st — стиль, opts: { align, indent, bullet, x, width, after, before, keepNext }
  paragraph(content, st, opts = {}) {
    const runs = (Array.isArray(content) ? content : [{ text: content, st }]).map((r) => ({ ...r, st: r.st || st, text: st.upper || (r.st && r.st.upper) ? String(r.text ?? "").toUpperCase() : r.text }));
    const baseX = opts.x ?? (this.card ? this.card.x + this.card.padX : M_SIDE);
    const baseW = opts.width ?? (this.card ? this.card.w - 2 * this.card.padX : CONTENT_W);
    const indent = opts.indent || 0;
    const x = baseX + indent, width = baseW - indent;
    if (opts.before ?? st.before) { if (this.y > M_TOP + 1) this.y += (opts.before ?? st.before); }
    const lines = this.wrapRuns(runs, width);
    const lh = st.size * st.lh;
    lines.forEach((line, i) => {
      this.ensure(lh + (opts.keepNext && i === 0 ? opts.keepNext : 0));
      if (opts.bullet && i === 0) {
        this.doc.font(FONTS.sans).fontSize(st.size).fillColor(GOLD).text("•", baseX, this.y, { lineBreak: false });
      }
      this.drawLine(line, x, this.y, width, opts.align);
      this.y += lh;
    });
    this.y += opts.after ?? st.after ?? 2.6 * MM;
  }

  startCard(opts = {}) {
    const c = {
      x: opts.x ?? M_SIDE, w: opts.w ?? CONTENT_W, top: this.y,
      padX: opts.padX ?? 4.5 * MM, padTop: opts.padTop ?? 4 * MM, padBottom: opts.padBottom ?? 4 * MM,
      bg: opts.bg === undefined ? CARD_BG : opts.bg, border: opts.border === undefined ? CARD_BORDER : opts.border,
      dashed: !!opts.dashed, bar: opts.bar || null, radius: opts.radius ?? 4.5 * MM
    };
    this.stack.push(c);
    this.y += c.padTop;
  }
  closeCardSegment(c, last) {
    const doc = this.doc;
    const bottom = Math.min(this.y + (last ? c.padBottom : 1.5 * MM), BOTTOM);
    doc.setLayer("bg");
    doc.save();
    if (c.bg) doc.roundedRect(c.x, c.top, c.w, bottom - c.top, c.radius).fill(c.bg);
    if (c.border) {
      doc.roundedRect(c.x, c.top, c.w, bottom - c.top, c.radius).lineWidth(0.75);
      if (c.dashed) doc.dash(3, { space: 2 });
      doc.stroke(c.border);
      doc.undash();
    }
    if (c.bar) doc.rect(c.x, c.top, 0.8 * MM, bottom - c.top).fill(c.bar);
    doc.restore();
    doc.setLayer("fg");
    if (last) { this.y = bottom; }
  }
  endCard(marginBottom = 4 * MM) {
    const c = this.stack.pop();
    this.closeCardSegment(c, true);
    this.y += marginBottom;
  }
}

function goldGradient(doc, x1, y1, x2, y2) {
  const g = doc.linearGradient(x1, y1, x2, y2);
  g.stop(0, "#f6c768").stop(1, "#d98a2b");
  return g;
}

function drawStar(doc, cx, cy, r, color) {
  // Четырехлучевая звезда вместо символа ✦ (которого нет во встроенных шрифтах).
  const k = r * 0.28;
  doc.save().fillColor(color).moveTo(cx, cy - r)
    .quadraticCurveTo(cx + k * 0.3, cy - k * 0.3, cx + r, cy)
    .quadraticCurveTo(cx + k * 0.3, cy + k * 0.3, cx, cy + r)
    .quadraticCurveTo(cx - k * 0.3, cy + k * 0.3, cx - r, cy)
    .quadraticCurveTo(cx - k * 0.3, cy - k * 0.3, cx, cy - r)
    .fill().restore();
}

function drawCover(doc, L, d) {
  const cx = PAGE_W / 2;
  let y = M_TOP + 1 * MM;
  const center = (txt, st, yy, opts = {}) => {
    doc.font(FONTS[st.font]).fontSize(st.size).fillColor(st.color);
    const cs = opts.spacing || 0;
    const t = opts.upper ? txt.toUpperCase() : txt;
    const w = doc.widthOfString(t, { characterSpacing: cs });
    doc.text(t, cx - w / 2, yy, { lineBreak: false, characterSpacing: cs });
    return w;
  };
  center("Путь современного Алхимика", { font: "sansBold", size: 9.5, color: GOLD }, y, { spacing: 0.2 * 9.5, upper: true });
  y += 9.5 * 1.48 + 6 * MM;

  // Портрет в золотой рамке
  const fw = 37 * MM, fh = 45 * MM, fx = cx - fw / 2;
  doc.save();
  doc.roundedRect(fx - 1.2 * MM, y - 1.2 * MM, fw + 2.4 * MM, fh + 2.4 * MM, 7 * MM).lineWidth(0.6).stroke("#e6cfa6");
  doc.roundedRect(fx, y, fw, fh, 6 * MM).lineWidth(1.5).fillAndStroke("#fffdf8", "#c88a28");
  const pad = 1.6 * MM, iw = fw - 2 * pad, ih = fh - 2 * pad;
  if (fs.existsSync(d.portrait)) {
    doc.save().roundedRect(fx + pad, y + pad, iw, ih, 4.2 * MM).clip();
    doc.image(d.portrait, fx + pad, y + pad, { cover: [iw, ih], align: "center", valign: "top" });
    doc.restore();
  }
  doc.restore();
  y += fh + 6 * MM;

  center("Паспорт героя", { font: "serif", size: 28, color: GOLD_DEEP }, y);
  y += 28 * 1.0 + 1 * MM;
  center(d.name, { font: "serif", size: 21, color: INK }, y);
  y += 21 * 1.2;
  center(d.birth, { font: "sans", size: 12, color: MUTED }, y + 0.5 * MM, { spacing: 0.12 * 12 });
  y += 12 * 1.48 + 0.5 * MM;

  // Орнамент: линии + звезда
  y += 1.5 * MM;
  const oy = y + 5;
  const lineLen = 26 * MM;
  let g = doc.linearGradient(cx - 4 * MM - lineLen, oy, cx - 4 * MM, oy); g.stop(0, BG).stop(1, "#c88a28");
  doc.save().moveTo(cx - 4 * MM - lineLen, oy).lineTo(cx - 4 * MM, oy).lineWidth(0.85).stroke(g);
  g = doc.linearGradient(cx + 4 * MM, oy, cx + 4 * MM + lineLen, oy); g.stop(0, "#c88a28").stop(1, BG);
  doc.moveTo(cx + 4 * MM, oy).lineTo(cx + 4 * MM + lineLen, oy).lineWidth(0.85).stroke(g).restore();
  drawStar(doc, cx, oy, 4.2, "#c88a28");
  y += 10 + 1.5 * MM + 1 * MM;

  // Плашка основного ресурса
  const pillW = Math.min(84 * MM, CONTENT_W);
  const innerW = pillW - 8 * MM;
  const eLines = L.wrapRuns([{ text: d.essence, st: { font: "sans", size: 13, color: INK } }], innerW);
  const pillTop = y;
  const pillH = 3 * MM + 10 * 1.48 + 0.5 * MM + 21 * 1.1 + 1 * MM + eLines.length * 13 * 1.45 + 3 * MM;
  doc.save().roundedRect(cx - pillW / 2, pillTop, pillW, pillH, 5 * MM).lineWidth(0.75).fillAndStroke("#fffdf8", "#e4d2b3").restore();
  let py = pillTop + 3 * MM;
  center("Твой основной ресурс", { font: "sansXBold", size: 10, color: GOLD }, py, { spacing: 0.16 * 10, upper: true });
  py += 10 * 1.48 + 0.5 * MM;
  center(d.arcTitle, { font: "serif", size: 21, color: GOLD_DEEP }, py);
  py += 21 * 1.1 + 1 * MM;
  for (const line of eLines) { L.drawLine(line, cx - innerW / 2, py, innerW, "center"); py += 13 * 1.45; }
  y = pillTop + pillH + 1 * MM + 1 * MM;

  // Золотая капсула «Твоя природа»
  const bt = "Твоя природа · " + d.natName;
  doc.font(FONTS.sansXBold).fontSize(13);
  const bw = doc.widthOfString(bt) + 10 * MM, bh = 13 * 1.48 + 3.6 * MM;
  doc.save().roundedRect(cx - bw / 2, y, bw, bh, bh / 2).fill(goldGradient(doc, cx - bw / 2, y, cx + bw / 2, y + bh)).restore();
  center(bt, { font: "sansXBold", size: 13, color: "#2a1606" }, y + 1.8 * MM);
  y += bh + 2.5 * MM;
  center("Майя Явь · Персональная расшифровка", { font: "sans", size: 9.5, color: MUTED }, y, { spacing: 0.12 * 9.5, upper: true });
}

function sectionHead(doc, L, k, h2, sub) {
  const x = M_SIDE;
  doc.font(FONTS.sansXBold).fontSize(10).fillColor(GOLD);
  doc.text(k.toUpperCase(), x, L.y, { lineBreak: false, characterSpacing: 0.18 * 10 });
  L.y += 10 * 1.48 + 1 * MM;
  L.paragraph(h2, { font: "serif", size: 27, lh: 1.05, color: GOLD_DEEP }, { x, width: CONTENT_W, after: 0 });
  if (sub) {
    L.y += 1.5 * MM;
    L.paragraph(sub, { font: "sans", size: 13, lh: 1.48, color: MUTED }, { after: 0, x, width: CONTENT_W });
  }
  L.y += 2.5 * MM;
  doc.save().moveTo(x, L.y).lineTo(x + CONTENT_W, L.y).lineWidth(0.85).stroke("#e3cfae").restore();
  L.y += 4 * MM;
}

function arcanaItems(L, id, position, gender) {
  const a = PASSPORT.arcana[id - 1];
  const blocks = [
    [position ? "Ресурс в этой области" : "Ресурс", say(a.resource, gender), GOLD],
    [position ? "Возможная тень в этой области" : "Возможная тень", say(a.shadow, gender), "#9a5a1a"],
    ["Внутреннее противоречие", say(a.inner_conflict, gender), GOLD]
  ];
  for (const [lbl, txt, col] of blocks) {
    L.paragraph(lbl, { ...ST.lbl, color: col }, { keepNext: ST.body.size * ST.body.lh });
    L.paragraph(txt, ST.body, { after: 2.6 * MM });
  }
  L.paragraph("Что можно заметить", ST.lbl, { keepNext: ST.body.size * ST.body.lh });
  a.behavior.forEach((t, i) => {
    L.paragraph(say(t, gender), ST.body, { bullet: true, indent: 5 * MM + 1 * MM, after: i === a.behavior.length - 1 ? 0 : 1 * MM });
  });
}

function drawFooters(doc) {
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    if (i === range.start) continue;
    doc.switchToPage(i);
    const fy = PAGE_H - 5.2 * MM;
    doc.font(FONTS.sans).fontSize(8.5).fillColor(MUTED);
    doc.text("Путь современного Алхимика · Майя Явь", M_SIDE, fy, { lineBreak: false, characterSpacing: 0.04 * 8.5 });
    doc.font(FONTS.sans).fontSize(9).fillColor(GOLD);
    const num = String(i + 1);
    doc.text(num, PAGE_W - M_SIDE - doc.widthOfString(num), fy, { lineBreak: false });
  }
}

function renderPassportDoc(user, gender, opts, pdfPath) {
  const full = !!opts.includeAllFacets;
  const ps = calculatePassport(user.birth);
  if (!ps) return Promise.resolve(false);
  const female = isF(gender);
  const name = noYo(user.name || (female ? "Героиня" : "Герой"));
  const bd = parseBirthDate(user.birth);
  const birth = bd ? bd.formatted : String(user.birth || "");
  const portrait = path.join(MEDIA_DIR, female ? "hero_f_portrait.jpg" : "hero_m_portrait.jpg");
  const A = ps.positions.A;
  const arc = PASSPORT.arcana[A - 1];
  const essence = noYo(say(String(arc.resource || ""), gender).split(/(?<=\.)\s/)[0]);
  const N = PASSPORT.nature;
  const nat = N.A[ps.nature.primary];
  const natName = natureName(ps.nature.primary, gender);

  let doc = new PDFDocument({ size: [PAGE_W, PAGE_H], margin: 0, bufferPages: true, info: { Title: "Паспорт героя" } });
  const stream = fs.createWriteStream(pdfPath);
  const done = new Promise((resolve, reject) => { stream.on("finish", resolve); stream.on("error", reject); doc.on("error", reject); });
  doc.pipe(stream);
  const raw = doc;
  doc = recordDoc(doc);
  paintBackground(doc);
  const L = new Layout(doc);
  const T = (s) => noYo(String(s ?? ""));

  drawCover(doc, L, { name, birth, portrait, essence, arcTitle: T(A + " · " + arcanaTitle(A, gender)), natName: T(natName) });

  // Раздел 1
  L.newPage();
  sectionHead(doc, L, "Паспорт героя · раздел 1", "Твоя природа");
  L.startCard();
  L.paragraph("Твой исходный профиль", ST.lbl, { keepNext: ST.hero.size * ST.hero.lh });
  L.paragraph(T(natName), ST.hero);
  L.paragraph(T(genderize(nat.lead, gender)), ST.lead);
  if (full) {
    for (const t of nat.text) L.paragraph(T(genderize(t, gender)), ST.body);
    L.paragraph(T(genderize(nat.tool, gender)), ST.body, { after: 0 });
  }
  L.endCard();
  if (full) {
    L.startCard();
    L.paragraph("Как это проявляется", ST.lbl, { keepNext: ST.body.size * ST.body.lh });
    nat.shows.forEach((t, i) => L.paragraph(T(genderize(t, gender)), ST.body, { bullet: true, indent: 6 * MM, after: i === nat.shows.length - 1 ? 0 : 1 * MM }));
    L.endCard();
    L.startCard();
    L.paragraph("На что стоит обратить внимание", ST.lbl, { keepNext: ST.body.size * ST.body.lh });
    L.paragraph(T(genderize(nat.risk, gender)), ST.body);
    L.paragraph("Что поможет переключиться", ST.lbl, { keepNext: ST.body.size * ST.body.lh });
    L.paragraph(T(genderize(nat.turn, gender)), ST.body, { after: 0 });
    L.endCard();
    L.startCard({ bg: "#f8efdf", border: "#dcb87a", dashed: true, radius: 3 * MM, padTop: 3 * MM, padBottom: 3 * MM, padX: 4 * MM });
    L.paragraph("Подходящая стратегия", ST.waylbl, { after: 0.5 * MM });
    L.paragraph(T(genderize(nat.way, gender)), ST.way, { after: 0 });
    L.endCard(5 * MM);

    L.paragraph("Дополнительные особенности", ST.h3, { x: M_SIDE, width: CONTENT_W, keepNext: 30 * MM });
    L.startCard();
    N.FAC.forEach(([role, label], idx) => {
      const k = ps.nature.facets[role];
      const last = idx === N.FAC.length - 1;
      L.startCard({ x: L.card.x + L.card.padX, w: L.card.w - 2 * L.card.padX, bg: "#fcf5e9", border: null, bar: "#dcb87a", radius: 2 * MM, padX: 3.5 * MM, padTop: 2.5 * MM, padBottom: 2.5 * MM });
      L.paragraph([
        { text: T(label) + " — " + T(natureName(k, gender)), st: ST.featb },
        { text: " · " + T(N.A[k].mech.toLowerCase()), st: ST.featt }
      ], ST.featb, { after: 0.6 * MM });
      L.paragraph(T(genderize((N.FACET_COPY[role] && N.FACET_COPY[role][k]) || "", gender)), ST.body, { after: 0.6 * MM });
      L.paragraph([
        { text: "Что поможет переключиться: ", st: ST.featt },
        { text: T(genderize((N.FACET_TURN[role] && N.FACET_TURN[role][k]) || "", gender)), st: { ...ST.body, size: 14 } }
      ], ST.body, { after: 0 });
      L.endCard(last ? 2.5 * MM : 2.5 * MM);
      void last;
    });
    {
      const dd = N.DT[ps.nature.facets.decision];
      L.startCard({ x: L.card.x + L.card.padX, w: L.card.w - 2 * L.card.padX, bg: "#fcf5e9", border: null, bar: "#dcb87a", radius: 2 * MM, padX: 3.5 * MM, padTop: 2.5 * MM, padBottom: 2.5 * MM });
      L.paragraph("Принятие решений — " + T(genderize(dd.name, gender)), ST.featb, { after: 0.6 * MM });
      L.paragraph(T(genderize(dd.text, gender)), ST.body, { after: 0 });
      L.endCard(0);
    }
    L.endCard();
  }
  L.startCard();
  L.paragraph("Твоя дата рождения хранит главный образ героя, в котором тебе легче всего раскрываться", ST.ctx, { after: 1 * MM });
  L.paragraph(T(A + " · " + arcanaTitle(A, gender)), ST.hero);
  arcanaItems(L, A, null, gender);
  L.endCard();

  if (full) {
    sectionHead(doc, L, "Паспорт героя · раздел 2", "Девять граней твоего Паспорта", "Твоя дата рождения хранит несколько граней: в каждой сфере жизни ты проявляешься по-своему.");
    PASSPORT.positions.forEach((p, i) => {
      const n = ps.positions[p.id];
      L.startCard();
      // Золотая капсула с номером грани
      const tag = String(i + 1).padStart(2, "0") + " · Грань " + p.id;
      doc.font(FONTS.sansXBold).fontSize(11);
      const tw = doc.widthOfString(tag, { characterSpacing: 0.16 * 11 }) + 6 * MM, th = 11 * 1.48 + 1.6 * MM;
      L.ensure(th + 1.5 * MM + ST.ftitle.size * ST.ftitle.lh);
      const bx = L.card.x + L.card.padX;
      doc.save().roundedRect(bx, L.y, tw, th, th / 2).fill(goldGradient(doc, bx, L.y, bx + tw, L.y + th)).restore();
      doc.font(FONTS.sansXBold).fontSize(11).fillColor("#2a1606").text(tag, bx + 3 * MM, L.y + 0.8 * MM, { lineBreak: false, characterSpacing: 0.16 * 11 });
      L.y += th + 1.5 * MM;
      L.paragraph(T(p.name), ST.ftitle, { after: 0 });
      L.paragraph(T(n + " · " + arcanaTitle(n, gender)), ST.farc);
      L.paragraph("О чем эта грань: " + T(genderize(p.context, gender)), ST.ctx, { after: 3.5 * MM });
      arcanaItems(L, n, p.id, gender);
      L.endCard();
    });
    if (PASSPORT.notice) L.paragraph(T(PASSPORT.notice), ST.notice, { x: M_SIDE, width: CONTENT_W, after: 0 });
  }

  doc.flush();
  drawFooters(raw);
  raw.end();
  return done.then(() => true);
}

export async function renderPassportPdf(user, gender = "f", opts = {}) {
  const html = buildPassportHtml(user, gender, opts);
  if (!html) return null;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "passport_"));
  const pdfPath = path.join(dir, "passport.pdf");
  try {
    await renderPassportDoc(user, gender, opts, pdfPath);
    if (!fs.existsSync(pdfPath)) throw new Error("PDF не создан");
    return { pdfPath, dir, html };
  } catch (err) {
    fs.rmSync(dir, { recursive: true, force: true });
    throw err;
  }
}

export function cleanupPdf(res) {
  if (res && res.dir) try { fs.rmSync(res.dir, { recursive: true, force: true }); } catch {}
}
