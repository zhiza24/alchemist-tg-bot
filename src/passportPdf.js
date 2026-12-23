import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFile } from "node:child_process";
import { pathToFileURL } from "node:url";
import { MEDIA_DIR, genderize, noYo } from "./content.js";
import { PASSPORT, calculatePassport, arcanaTitle } from "./passport.js";
const FONT_DIR = "/usr/share/fonts/truetype/sand-box/google";
let MANROPE = path.join(FONT_DIR, "Manrope", "Manrope-VariableFont_wght.ttf");
let CORMORANT = path.join(FONT_DIR, "Cormorant Garamond", "CormorantGaramond-VariableFont_wght.ttf");
let CORMORANT_IT = path.join(FONT_DIR, "Cormorant Garamond", "CormorantGaramond-Italic-VariableFont_wght.ttf");
if (!fs.existsSync(MANROPE)) MANROPE = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
if (!fs.existsSync(CORMORANT)) CORMORANT = "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf";
if (!fs.existsSync(CORMORANT_IT)) CORMORANT_IT = "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Italic.ttf";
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

export async function renderPassportPdf(user, gender = "f", opts = {}) {
  const html = buildPassportHtml(user, gender, opts);
  if (!html) return null;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "passport_"));
  const htmlPath = path.join(dir, "passport.html");
  const pdfPath = path.join(dir, "passport.pdf");
  fs.writeFileSync(htmlPath, html, "utf8");
  try {
    await new Promise((resolve, reject) => {
      execFile("python3", ["-m", "weasyprint", htmlPath, pdfPath], { timeout: 60000 }, (err) =>
        fs.existsSync(pdfPath) ? resolve() : reject(err || new Error("PDF не создан"))
      );
    });
    return { pdfPath, dir, html };
  } catch (err) {
    fs.rmSync(dir, { recursive: true, force: true });
    throw err;
  }
}

export function cleanupPdf(res) {
  if (res && res.dir) try { fs.rmSync(res.dir, { recursive: true, force: true }); } catch {}
}
