
p='src/passport.js'
s=open(p).read()
s += r'''
// ---------- Интерактивный Паспорт: разделы под кнопками ----------
export const PASSPORT_SECTIONS = ["nature", "A", "B", "C", "D", "E", "F", "G", "H", "I"];
const SECTION_PAGE_LIMIT = 3700;

function splitSectionPages(text, limit = SECTION_PAGE_LIMIT) {
  if (text.length <= limit) return [text];
  const pages = [];
  let cur = "";
  for (const para of text.split("\n\n")) {
    const parts = [];
    if (para.length <= limit) parts.push(para);
    else {
      let c = "";
      for (const line of para.split("\n")) {
        if (!c) c = line;
        else if ((c + "\n" + line).length <= limit) c += "\n" + line;
        else { parts.push(c); c = line; }
      }
      if (c) parts.push(c);
    }
    for (const ch of parts) {
      if (!cur) cur = ch;
      else if ((cur + "\n\n" + ch).length <= limit) cur += "\n\n" + ch;
      else { pages.push(cur); cur = ch; }
    }
  }
  if (cur) pages.push(cur);
  return pages;
}

// Полный текст одного раздела: "nature" или грань A..I.
export function buildPassportSectionText(birth, gender, key) {
  const ps = calculatePassport(birth);
  if (!ps) return "";
  if (key === "nature") return buildNatureBlock(ps, gender);
  const b = buildPositionBlocks(ps, gender).find((x) => x.id === key);
  return b ? b.text : "";
}

export function buildPassportSectionPages(birth, gender, key) {
  return splitSectionPages(buildPassportSectionText(birth, gender, key));
}

function sectionButtonLabel(ps, gender, key, opened) {
  const mark = opened.includes(key) ? "✓ " : "";
  if (key === "nature") return mark + "✨ Твоя природа";
  const idx = PASSPORT.positions.findIndex((p) => p.id === key);
  const p = PASSPORT.positions[idx];
  const n = ps.positions[key];
  const base = mark + (idx + 1) + ". " + p.name;
  const withArc = base + " · " + arcanaTitle(n, gender);
  // На телефоне длинная подпись обрезается, поэтому аркан добавляем только если влезает.
  return withArc.length <= 45 ? withArc : base;
}

export function buildPassportMenu(user, gender = "f", fromResults = false) {
  const ps = calculatePassport(user.birth);
  if (!ps) return null;
  const opened = Array.isArray(user.passportOpened) ? user.passportOpened : [];
  const n = ps.positions.A;
  const suffix = fromResults ? ":res" : "";
  const text = noYo([
    "✦ Паспорт героя · выбери раздел, чтобы открыть расшифровку",
    "",
    "Твой основной ресурс: " + n + " · " + arcanaTitle(n, gender),
    "Твоя природа: " + natureName(ps.nature.primary, gender),
    "",
    "Каждый раздел открывается в этом же сообщении. Прочитанное отмечается ✓."
  ].join("\n"));
  const rows = PASSPORT_SECTIONS.map((key) => [{
    text: noYo(sectionButtonLabel(ps, gender, key, opened)),
    callback_data: (key === "nature" ? "pass:nature" : "pass:facet:" + key) + suffix
  }]);
  rows.push([{ text: fromResults ? "← К таблице результатов" : "Продолжить путь →", callback_data: fromResults ? "tbl:back" : "st:done_hero" }]);
  return { text, reply_markup: { inline_keyboard: rows } };
}

export function buildPassportSectionView(user, gender = "f", key = "nature", page = 0, fromResults = false) {
  const idx = PASSPORT_SECTIONS.indexOf(key);
  if (idx < 0) return null;
  const pages = buildPassportSectionPages(user.birth, gender, key);
  if (!pages.length) return null;
  const pg = Math.max(0, Math.min(page, pages.length - 1));
  const suffix = fromResults ? ":res" : "";
  let text = pages[pg];
  if (pages.length > 1) text += "\n\n· часть " + (pg + 1) + " из " + pages.length + " ·";
  const isFirst = idx === 0 && pg === 0;
  const isLast = idx === PASSPORT_SECTIONS.length - 1 && pg === pages.length - 1;
  const nav = [];
  if (!isFirst) nav.push({ text: "← Назад", callback_data: "pass:prev:" + key + ":" + pg + suffix });
  if (!isLast) nav.push({ text: "Далее →", callback_data: "pass:next:" + key + ":" + pg + suffix });
  const rows = [];
  if (nav.length) rows.push(nav);
  rows.push([{ text: "☰ Все разделы Паспорта", callback_data: "pass:menu" + suffix }]);
  rows.push([{ text: fromResults ? "← К таблице результатов" : "Продолжить путь →", callback_data: fromResults ? "tbl:back" : "st:done_hero" }]);
  return { text: noYo(text), reply_markup: { inline_keyboard: rows }, pages: pages.length, page: pg };
}

// Соседний раздел/страница для «← Назад» и «Далее →».
export function passportNeighbor(birth, gender, key, page, dir) {
  const idx = PASSPORT_SECTIONS.indexOf(key);
  const pages = buildPassportSectionPages(birth, gender, key).length || 1;
  if (dir > 0) {
    if (page + 1 < pages) return { key, page: page + 1 };
    if (idx + 1 < PASSPORT_SECTIONS.length) return { key: PASSPORT_SECTIONS[idx + 1], page: 0 };
    return { key, page };
  }
  if (page > 0) return { key, page: page - 1 };
  if (idx > 0) {
    const pk = PASSPORT_SECTIONS[idx - 1];
    const pp = buildPassportSectionPages(birth, gender, pk).length || 1;
    return { key: pk, page: pp - 1 };
  }
  return { key, page };
}
'''
open(p,'w').write(s)
print('ok')
