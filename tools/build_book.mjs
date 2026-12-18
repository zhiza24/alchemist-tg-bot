import fs from "node:fs";
const SRC = "/workspace/ws-wt/game_v5/tochka-book.js";
const OUT = "/workspace/alchemist_tg_bot/content/book.json";
const ny = (s) => String(s).replace(/ё/g, "е").replace(/Ё/g, "Е");
const src = fs.readFileSync(SRC, "utf8");
const book = eval(src.slice(src.indexOf("[")));

const TARGET = 1500, MAX = 1700, HARD = 3200;
const chapters = book.map((c, i) => {
  const paras = c.p.map((raw) => {
    let t = ny(raw).trim();
    let head = false;
    if (t.startsWith("#")) { head = true; t = t.slice(1).trim(); }
    return head ? { h: t } : t;
  }).filter((p) => (typeof p === "string" ? p : p.h).length > 0);
  const len = (p) => (typeof p === "string" ? p.length : p.h.length + 2);
  const pages = [];
  let cur = [], curLen = 0;
  for (const p of paras) {
    const add = len(p) + (cur.length ? 2 : 0);
    if (cur.length && curLen + add > MAX && curLen >= 1000) { pages.push(cur); cur = []; curLen = 0; }
    else if (cur.length && curLen + add > HARD) { pages.push(cur); cur = []; curLen = 0; }
    cur.push(p); curLen += len(p) + (cur.length > 1 ? 2 : 0);
  }
  if (cur.length) pages.push(cur);
  // Не оставлять подзаголовок последней строкой страницы — переносим его на следующую
  for (let k = 0; k < pages.length - 1; k++) {
    const pg = pages[k];
    if (pg.length > 1 && typeof pg[pg.length - 1] !== "string") pages[k + 1].unshift(pg.pop());
  }
  // Слишком короткую последнюю страницу склеиваем с предыдущей, если влезает
  if (pages.length > 1) {
    const last = pages[pages.length - 1], prev = pages[pages.length - 2];
    const L = (pg) => pg.reduce((a, p) => a + len(p) + 2, 0);
    if (L(last) < 500 && L(last) + L(prev) <= HARD) { prev.push(...last); pages.pop(); }
  }
  return { n: i + 1, title: ny(c.t), subtitle: ny(c.s || ""), pages };
});
const out = { title: "Архитектура личности", author: "Майя Явь", pdf: "arhitektura_lichnosti.pdf", pdfPages: 54, chapters };
const json = JSON.stringify(out, null, 1);
if (/[ёЁ]/.test(json) || json.includes('"#')) throw new Error("bad chars");
fs.writeFileSync(OUT, json);
for (const ch of chapters) console.log(ch.n, ch.title, "|", ch.pages.length, "стр.", ch.pages.map((p) => p.reduce((a, x) => a + (typeof x === "string" ? x.length : x.h.length), 0)).join(","));
