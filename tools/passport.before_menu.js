import fs from "node:fs";
import path from "node:path";
import { CONTENT_DIR, genderize, noYo } from "./content.js";
import { parseBirthDate } from "./scoring.js";

// Полный Паспорт героя из живой игры (passport-data.js + passport.js + passport-ui.js + nature.js).
export const PASSPORT = JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, "passport_data.json"), "utf8"));

function sum(n) {
  return String(Math.abs(n)).split("").reduce((s, c) => s + Number(c), 0);
}
function red(n) {
  while (n > 22) n = sum(n);
  return n;
}
function n22(n) {
  while (n > 22) n -= 22;
  while (n < 1) n += 22;
  return n;
}
function mech(n) {
  if ([1, 6, 11, 16, 21].includes(n)) return "initiator";
  if ([2, 7, 12, 17, 22].includes(n)) return "observer";
  if ([3, 8, 13, 18].includes(n)) return "creator";
  if ([4, 9, 14, 19].includes(n)) return "architect";
  return "researcher";
}
const DEC = ["instant", "emotion", "body", "speech", "will", "context"];

// Точная формула passport.js: все 9 позиций A..I.
export function calculatePassport(birth) {
  const p = parseBirthDate(birth);
  if (!p) return null;
  const A = red(p.day), C = p.month, E = red(sum(p.year)), G = red(A + C + E);
  const positions = { A, B: red(A + C), C, D: red(C + E), E, F: red(E + G), G, H: red(G + A), I: red(A + C + E + G) };
  // Точная формула nature.js
  const D = n22(p.day), M = n22(p.month), Y = n22(sum(String(p.year))), Pn = n22(sum(p.raw)), R = n22(D + M + Y + Pn);
  const cnt = {};
  for (const k of [D, M, Y, Pn, R].map(mech)) cnt[k] = (cnt[k] || 0) + 1;
  const max = Math.max(...Object.values(cnt));
  const tied = Object.keys(cnt).filter((k) => cnt[k] === max);
  const primary = tied.length === 1 ? tied[0] : mech(Pn);
  const nature = {
    primary,
    facets: { start: mech(D), resource: mech(M), rhythm: mech(Y), core: mech(Pn), decision: DEC[(R - 1) % 6] }
  };
  return { birth: p.formatted, positions, nature };
}

function isF(gender) {
  return gender === "f" || gender === "ж";
}
// GPassport.say: только явные согласованные формы М/Ж.
function say(text, gender) {
  const pair = PASSPORT.genderedTexts && PASSPORT.genderedTexts[text];
  const t = pair ? (isF(gender) ? pair.f : pair.m) : text;
  return genderize(t, gender);
}
export function arcanaTitle(id, gender) {
  return isF(gender) ? PASSPORT.femaleNames[id - 1] : PASSPORT.arcana[id - 1].name;
}
function natureName(k, gender) {
  const a = PASSPORT.nature.A[k];
  return isF(gender) ? a.nameF : a.name;
}

function arcanaCardLines(id, position, gender) {
  const a = PASSPORT.arcana[id - 1];
  const L = [];
  L.push((position ? "Ресурс в этой области" : "Ресурс") + ":");
  L.push(say(a.resource, gender));
  L.push("");
  L.push((position ? "Возможная тень в этой области" : "Возможная тень") + ":");
  L.push(say(a.shadow, gender));
  L.push("");
  L.push("Внутреннее противоречие:");
  L.push(say(a.inner_conflict, gender));
  L.push("");
  L.push("Что можно заметить:");
  for (const t of a.behavior) L.push("• " + say(t, gender));
  return L;
}

// Шапка героя + основной портрет (подпись к портрету, <= 1000 символов).
export function buildHeroCaption(user, gender = "f") {
  const ps = calculatePassport(user.birth);
  if (!ps) return null;
  const n = ps.positions.A;
  const a = PASSPORT.arcana[n - 1];
  const firstSentence = say(String(a.resource || ""), gender).split(/(?<=\.)\s/)[0];
  const am = PASSPORT.nature.A[ps.nature.primary];
  const mechText = am.mech + ". " + am.lead.replace("Твоя естественная механика — ", "Тебе естественно ").replace(/\.$/, "") + ".";
  return noYo([
    "Твой персонаж · профиль открыт",
    "✦ " + (user.name || (isF(gender) ? "Героиня" : "Герой")),
    "",
    "Твой основной ресурс: " + n + " · " + arcanaTitle(n, gender),
    firstSentence,
    "",
    "Твой исходный профиль: " + natureName(ps.nature.primary, gender),
    genderize(mechText, gender),
    "",
    "Ниже — полный Паспорт героя: «Твоя природа» и все 9 граней по дате рождения."
  ].join("\n"));
}

// «Твоя природа» — полный экран природы из nature.js + карточка основного аркана.
export function buildNatureBlock(ps, gender = "f") {
  const N = PASSPORT.nature;
  const a = N.A[ps.nature.primary];
  const n = ps.positions.A;
  const L = [];
  L.push("✦ ПАСПОРТ ГЕРОЯ · ТВОЯ ПРИРОДА");
  L.push("");
  L.push("Твой исходный профиль: " + natureName(ps.nature.primary, gender));
  L.push(genderize(a.lead, gender));
  L.push("");
  for (const t of a.text) { L.push(genderize(t, gender)); L.push(""); }
  L.push(genderize(a.tool, gender));
  L.push("");
  L.push("Как это проявляется:");
  for (const t of a.shows) L.push("• " + genderize(t, gender));
  L.push("");
  L.push("На что стоит обратить внимание: " + genderize(a.risk, gender));
  L.push("");
  L.push("Что поможет переключиться: " + genderize(a.turn, gender));
  L.push("");
  L.push("Подходящая стратегия: " + genderize(a.way, gender));
  L.push("");
  L.push("Дополнительные особенности:");
  for (const [role, label] of N.FAC) {
    const k = ps.nature.facets[role];
    L.push("• " + label + " — " + natureName(k, gender) + " · " + N.A[k].mech.toLowerCase());
    L.push("  " + genderize((N.FACET_COPY[role] && N.FACET_COPY[role][k]) || "", gender));
    L.push("  Что поможет переключиться: " + genderize((N.FACET_TURN[role] && N.FACET_TURN[role][k]) || "", gender));
  }
  const d = N.DT[ps.nature.facets.decision];
  L.push("• Принятие решений — " + genderize(d.name, gender));
  L.push("  " + genderize(d.text, gender));
  L.push("");
  L.push("Твоя дата рождения хранит главный образ героя, в котором тебе легче всего раскрываться");
  L.push(n + " · " + arcanaTitle(n, gender));
  L.push("");
  L.push(...arcanaCardLines(n, null, gender));
  return noYo(L.join("\n"));
}

// Все 9 граней A..I с полной карточкой аркана каждой грани.
export function buildPositionBlocks(ps, gender = "f") {
  return PASSPORT.positions.map((p) => {
    const n = ps.positions[p.id];
    const L = [];
    L.push("◆ Грань " + p.id + " · " + p.name);
    L.push(n + " · " + arcanaTitle(n, gender));
    L.push("");
    L.push("О чем эта грань: " + genderize(p.context, gender));
    L.push("");
    L.push(...arcanaCardLines(n, p.id, gender));
    return { id: p.id, arcana: n, text: noYo(L.join("\n")) };
  });
}

export const PASSPORT_POSITIONS_INTRO = "✦ ПАСПОРТ ГЕРОЯ · ТВОИ ГРАНИ\n\nТвоя дата рождения хранит несколько граней: в каждой сфере жизни ты проявляешься по-своему.";

// Полный текст паспорта (для «Моей таблицы результатов»).
export function buildFullPassportText(birth, gender = "f") {
  const ps = calculatePassport(birth);
  if (!ps) return "";
  return [buildNatureBlock(ps, gender), PASSPORT_POSITIONS_INTRO, ...buildPositionBlocks(ps, gender).map((b) => b.text), PASSPORT.notice].join("\n\n──────────\n\n");
}

// Сообщения для чата: блоки склеиваются, пока влезают в лимит.
export function buildPassportMessages(birth, gender = "f", limit = 3800) {
  const ps = calculatePassport(birth);
  if (!ps) return [];
  const pos = buildPositionBlocks(ps, gender);
  const blocks = [buildNatureBlock(ps, gender), PASSPORT_POSITIONS_INTRO + "\n\n" + pos[0].text];
  for (const b of pos.slice(1)) blocks.push(b.text);
  blocks.push(PASSPORT.notice);
  // Слишком большой блок делим по абзацам.
  const pieces = [];
  for (const b of blocks) {
    if (b.length <= limit) { pieces.push(b); continue; }
    let cur = "";
    for (const para of b.split("\n\n")) {
      if (!cur) cur = para;
      else if ((cur + "\n\n" + para).length <= limit) cur += "\n\n" + para;
      else { pieces.push(cur); cur = para; }
    }
    if (cur) pieces.push(cur);
  }
  const msgs = [];
  let cur = "";
  for (const b of pieces) {
    if (!cur) cur = b;
    else if ((cur + "\n\n──────────\n\n" + b).length <= limit) cur += "\n\n──────────\n\n" + b;
    else { msgs.push(cur); cur = b; }
  }
  if (cur) msgs.push(cur);
  return msgs.map(noYo);
}
