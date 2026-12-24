import { CONTENT, genderize, mediaPath, noYo } from "./content.js";
import {
  parseBirthDate,
  calculateHeroProfile,
  scoreStrategy,
  scoreChildhood,
  scoreRealityWheel,
  scoreDialog,
  scoreTriangle,
  scoreBg16,
  scoreBetray,
  betrayShortText,
  scoreValues,
  scoreBenefit,
  buildPersonalSynthesis
} from "./scoring.js";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { renderPassportPdf, cleanupPdf, safeFileName } from "./passportPdf.js";
import { buildHeroCaption, buildFullPassportText, buildPassportMenu, buildPassportSectionView, passportNeighbor } from "./passport.js";
import { renderWheelPng, renderBetrayProgressPng } from "./wheelChart.js";

async function renderBetrayProgress(chatId, answers, total) {
  return renderBetrayProgressPng(chatId, answers, total);
}

export const MAIN_MENU = { remove_keyboard: true };

const BIRTH_FIX_PROMPT = "Напиши новую дату рождения — в любом удобном виде (например, 15.05.1990 или 15051990):";
function characterCreatedRows() {
  return [[btn("Рождение героя →", "st:next")], [btn("Исправить дату", "init:fix_birth")]];
}

// Видео-сцены уходят обычным видео Telegram (sendVideo): скорость всегда 1x и нет склейки в очередь кружочков.
// Подпись с текстом сцены, подсказкой и кнопкой идет прямо под видео.
export const VIDEO_SWIPE_HINT = "После просмотра смахни видео вниз или нажми назад.";
export const VIDEO_META = {
  elder_voice_ty: { width: 720, height: 1280, duration: 35 },
  elder_strategy_m: { width: 1080, height: 1080, duration: 18 },
  elder_strategy_f: { width: 1080, height: 1080, duration: 19 },
  pravo: { width: 720, height: 1080, duration: 74 }
};

// Кружочки оставлены только для команды сравнения /compare.
export const CIRCLE_META = {
  entry_circle: { length: 480, duration: 4 },
  elder_circle: { length: 480, duration: 10 },
  elder_strategy_m_circle: { length: 480, duration: 18 },
  elder_strategy_f_circle: { length: 480, duration: 19 },
  pravo_circle: { length: 480, duration: 49 }
};

export const STAGE1_STEPS = [
  { id: "welcome", point: "Точка 0", title: "Вход в игру" },
  { id: "init", point: "Точка 0", title: "Инициация: имя, дата рождения, пол" },
  { id: "elder", point: "Точка 0", title: "Заставка: Старец" },
  { id: "hero", point: "Точка 0", title: "Герой и аркан" },
  { id: "cards", point: "Точка 0", title: "Выбор карты" },
  { id: "strategy", point: "Точка 0", title: "Твоя стратегия выбора" },
  { id: "childhood", point: "Точка 0", title: "Истории одного детства" },
  { id: "breath", point: "Точка 0", title: "Пауза · Дыхание" },
  { id: "cutscene", point: "Точка 0", title: "Заставка: Право выбора" },
  { id: "wheel_init", point: "Точка А", title: "Колесо жизненного баланса" },
  { id: "wheel_real", point: "Точка А", title: "Колесо: как на самом деле" },
  { id: "dialog", point: "Точка А", title: "Кто сейчас выбирает" },
  { id: "bg16", point: "Точка А", title: "Ведущее фоновое состояние" },
  { id: "betray", point: "Точка А", title: "Круг тени и опоры" },
  { id: "values", point: "Точка А", title: "Система ценностей" },
  { id: "benefit", point: "Точка А", title: "Вторичные выгоды" },
  { id: "point_a_summary", point: "Точка А", title: "Карта исходного положения" },
  { id: "point_b_intro", point: "Точка Б", title: "Вход в Точку Б" },
  { id: "wish", point: "Точка Б", title: "Небо желаний" },
  { id: "after_sky", point: "Точка Б", title: "Твоя карта пути" },
  { id: "stage1_done", point: "Точка Б", title: "Персональный разбор и переход к 12 неделям" }
];

const MANDATORY_RESULT_IDS = ["childhood", "wheel_init", "wheel_real", "dialog", "bg16", "betray", "values", "benefit"];

// Выбор карты пути: полные описания «Дар» и «Трудность» из игры и чистый опрос с кружочками
const cardImg = (c) => mediaPath(c.img.replace(".jpg", "_wide" + ".jpg"));
const CARD_ICON = { s: "⚡", n: "🌫️", str: "⛰️", z: "🌊", f: "🎲" };

function cardRoadsDescription(g) {
  const lines = [
    "Точка 0 · Пять дорог",
    "",
    "Рассмотри карты выше и прочитай дар и трудность каждой дороги:",
    ""
  ];
  CONTENT.intro.cards.forEach((c, idx) => {
    if (idx) lines.push("");
    lines.push((idx + 1) + ". " + CARD_ICON[c.k] + " " + c.n);
    lines.push("Дар: " + genderize(c.p, g));
    lines.push("Трудность: " + genderize(c.m, g));
  });
  lines.push("", "Выбери карту в опросе ниже — не ищи правильный ответ, доверься своему выбору.");
  return lines.join("\n");
}

function cardPollOptions() {
  return CONTENT.intro.cards.map((c, idx) => (idx + 1) + ". " + CARD_ICON[c.k] + " " + c.n);
}

function escHtml(t) {
  return String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// После выбора дороги: только плашка о пройденной части пути, без повтора описания карты.
function chosenCardCaption(c, g, byFate) {
  return noYo(
    (byFate ? "🎲 <b>СУДЬБА ВЫБРАЛА ДОРОГУ</b>\n\n" : "") +
    "<b>Твой путь определен.</b> Первая отметка появилась в Дневнике.\nВпереди — новые открытия."
  );
}

// Жирные заголовки и подписи разделов в итогах тестов (слова не меняются).
function emphasizeResults(text) {
  const src = String(text || "");
  if (src.includes("<b>")) return src;
  return escHtml(src).split("\n").map((line, i) => {
    const t = line.trim();
    if (!t) return line;
    const letters = t.replace(/[^A-Za-zА-Яа-я]/g, "");
    const isCaps = letters.length >= 3 && letters === letters.toUpperCase() && t.length <= 80;
    const isTitle = i === 0 && /^✦ /.test(t);
    const isLabel = /^[А-Я][^:]{2,45}:$/.test(t);
    return isCaps || isTitle || isLabel ? "<b>" + line + "</b>" : line;
  }).join("\n");
}

// «Пусть выберет судьба»: 3 дополнительных вопроса из choose.html (fate).
const FATE_QUESTIONS = [
  {
    q: "{Почему ты не выбрал сам?|Почему ты не выбрала сама?}",
    a: [["Боюсь ошибиться", "n"], ["Все пути кажутся интересными", "s"], ["Пусть решит кто-то другой", "z"], ["Хочу проверить, что выпадет, а потом решу свое", "str"]]
  },
  {
    q: "Если выпадет трудная карта, что сделаешь?",
    a: [["Пойду сразу, разберусь по дороге", "s"], ["Сначала изучу ее", "n"], ["Перестрою под себя", "str"], ["Найду, кто поможет", "z"]]
  },
  {
    q: "Как ты чаще принимаешь решения в жизни?",
    a: [["Быстро, на импульсе", "s"], ["Долго взвешиваю", "n"], ["Делаю по-своему", "str"], ["Советуюсь с близкими", "z"]]
  }
];

async function sendFateQuestion(api, chatId, user, g, store) {
  const t = user.activeTest;
  const f = FATE_QUESTIONS[t.idx];
  const res = await sendTestPoll(
    api,
    chatId,
    user,
    "Пусть выберет судьба · Вопрос " + (t.idx + 1) + " из 3\n\n" + genderize(f.q, g),
    f.a.map((x) => x[0]),
    { testId: "fate", idx: t.idx, codes: f.a.map((x) => x[1]) }
  );
  if (store) await store.save(chatId, user);
  return res;
}

// Карусель из одной карточки: листается на месте кнопками.
function cardSlideView(idx, g) {
  const cards = CONTENT.intro.cards;
  const c = cards[idx];
  const caption = noYo("<b>КАРТА " + (idx + 1) + " ИЗ " + cards.length + " · " + CARD_ICON[c.k] + " " + escHtml(c.n.toUpperCase()) + "</b>\n\n<b>✦ ДАР</b>\n" + escHtml(genderize(c.p, g)) + "\n\n<b>✦ ТРУДНОСТЬ</b>\n" + escHtml(genderize(c.m, g)));
  const prev = (idx + cards.length - 1) % cards.length;
  const next = (idx + 1) % cards.length;
  const kb = ikb([
    [btn("◀️", "card:slide:" + prev), btn((idx + 1) + " / " + cards.length, "card:noop"), btn("▶️", "card:slide:" + next)],
    [btn("✦ Выбрать эту тропу ✦", "card:pick:" + idx)]
  ]);
  return { file: cardImg(c), caption, kb };
}

async function sendCardsDeck(api, chatId, user, g) {
  user.navView = "cards_deck";
  const v = cardSlideView(0, g);
  return api.sendPhoto(chatId, v.file, v.caption, { reply_markup: v.kb });
}

async function editCardMedia(api, chatId, msgId, file, caption, kb) {
  if (msgId && typeof api.editMessageMedia === "function") {
    try {
      return await api.editMessageMedia(chatId, msgId, file, caption, kb);
    } catch (err) {
      console.error("Карточка не перелистнулась:", err.message || err);
    }
  }
  return api.sendPhoto(chatId, file, caption, { reply_markup: kb });
}

async function applyCardChoice(api, chatId, user, idx, g) {
  const c = CONTENT.intro.cards[idx] || CONTENT.intro.cards[0];
  user.card = c.k;
  saveResult(user, "cards", {
    point: "Точка 0",
    title: "Выбор карты",
    lead: c.n,
    strong: genderize(c.p, g),
    attention: genderize(c.m, g),
    full: c.n + "\n\nДар: " + genderize(c.p, g) + "\n\nТрудность: " + genderize(c.m, g)
  });
  markStepDone(user, "cards");
  user.navView = "card_done";
  return sendPhotoThenText(
    api,
    chatId,
    mediaPath("roads_intro.jpg"),
    chosenCardCaption(c, g, false),
    ikb([[btn("Продолжить путь →", "st:next")], [btn("← Выбрать другую дорогу", "card:back")]]),
    "Твоя карта: " + c.n
  );
}

const STRATEGY_STAGE_META = {
  fog: { img: "scene_fog.jpg", btn: "Войти в туман →" },
  bridge: { img: "scene_bridge.jpg", btn: "К мосту →" },
  fire: { img: "fire_camp.jpg", btn: "К костру →" }
};

function htmlToPlain(html) {
  return String(html || "")
    .replace(/<\/p>\s*<p>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .trim();
}

async function sendStrategyStageIntro(api, chatId, stageKey, g) {
  const st = CONTENT.strategy.stages && CONTENT.strategy.stages[stageKey];
  const meta = STRATEGY_STAGE_META[stageKey] || STRATEGY_STAGE_META.fog;
  const title = st ? st.title + (st.sub ? " · " + st.sub : "") : "Твоя стратегия выбора";
  const body = st ? genderize(htmlToPlain(st.html), g) : "";
  return sendPhotoThenText(
    api,
    chatId,
    mediaPath(meta.img),
    "<b>" + escHtml(noYo(title).toUpperCase()) + "</b>" + (body ? "\n\n" + escHtml(body) : ""),
    null,
    title
  );
}

// Сцена стратегии отдельно: заставка + кнопка. Вопросы появляются только после нажатия.
async function sendStrategyStageWithQuestion(api, chatId, user, stageKey, g) {
  const st = CONTENT.strategy.stages && CONTENT.strategy.stages[stageKey];
  const meta = STRATEGY_STAGE_META[stageKey] || STRATEGY_STAGE_META.fog;
  const title = st ? st.title + (st.sub ? " · " + st.sub : "") : "Твоя стратегия выбора";
  const body = st ? genderize(htmlToPlain(st.html), g) : "";
  const t = user.activeTest;
  if (t && t.id === "strategy") {
    t.started = true;
    t.shownStages = t.shownStages || {};
    t.shownStages[stageKey] = true;
    t.pendingStage = stageKey;
  }
  const btnText = meta.btn || "Начать вопросы →";
  return sendPhotoThenText(
    api,
    chatId,
    mediaPath(meta.img),
    "<b>" + escHtml(noYo(title).toUpperCase()) + "</b>" + (body ? "\n\n" + escHtml(body) : ""),
    ikb([[btn(btnText, "str:stage:" + stageKey)]]),
    title
  );
}

function ikb(rows) {
  return { inline_keyboard: rows };
}

function btn(text, cb, style) {
  // Текст кнопки целиком: длинные варианты ответов из живой игры не обрезаются.
  const b = { text: noYo(text), callback_data: cb };
  if (style) b.style = style;
  return b;
}

// Убирает технические подсчеты баллов из уже сохраненных итогов (старые прохождения).
function cleanScores(text) {
  if (!text) return text;
  let s = String(text);
  s = s.replace(/\n*Распределение ответов:\n(?:[^\n]+: \d+ из \d+\n?)+/g, "\n");
  s = s.replace(/\n*Все реакции:\n(?:[^\n]+: \d+ из \d+\n?)+/g, "\n");
  s = s.replace(/Выбрана \d+ из \d+\.\s*/g, "");
  s = s.replace(/(Спокойная, безопасная реакция )?выбрана \d+ из \d+\.\s*/gi, "");
  s = s.replace(/^Защитник: \d+ · Самость: \d+$/m, "Защитник и Самость в твоих ответах");
  s = s.replace(/В \d+ из \d+ ситуаций уже/g, "В твоих ответах уже");
  s = s.replace(/включается \d+ раз\(а\) из \d+/g, "включается");
  s = s.replace(/ — \d+%/g, "");
  s = s.replace(/^Опора на себя: \d+ из \d+ · Привычная тень: \d+ из \d+( · Иногда: \d+)?$/m, "Опора на себя и привычная тень в твоих ответах");
  return s.replace(/\n{3,}/g, "\n\n").trim();
}

function saveResult(user, id, block) {
  // Keep the exact player's completed test state alongside its interpretation.
  // This preserves answer order and context for later re-analysis without asking
  // the player to repeat a completed test.
  const responses = user.activeTest && user.activeTest.id === id
    ? structuredClone(user.activeTest)
    : null;
  user.results[id] = {
    id,
    point: block.point,
    title: block.title,
    lead: cleanScores(noYo(block.lead || "")),
    strong: cleanScores(noYo(block.strong || "")),
    attention: cleanScores(noYo(block.attention || "")),
    full: cleanScores(noYo(block.full || "")),
    raw: block.raw || null,
    responses,
    at: Date.now()
  };
}

function markStepDone(user, stepId) {
  if (!user.completedSteps.includes(stepId)) user.completedSteps.push(stepId);
  const idx = STAGE1_STEPS.findIndex((s) => s.id === stepId);
  if (idx >= 0 && user.stepIndex <= idx) {
    user.stepIndex = idx + 1;
  }
}

// Фото-сцена одним сообщением: картинка + текст в подписи + кнопка под ней.
// Если подпись длиннее лимита Telegram (1024), откат на два сообщения: фото и текст с кнопкой.
const PHOTO_CAPTION_LIMIT = 1000;
// Заставка этапа: сначала само видео или картинка крупно (только короткий жирный заголовок),
// следующим сообщением — полный текст и кнопка. Иначе Telegram открывает длинную подпись снизу и картинку не видно.
function sceneHeader(title) {
  return "<b>" + escHtml(noYo(String(title || "")).toUpperCase()) + "</b>";
}

async function sendSceneSplit(api, chatId, kind, filePath, title, text, replyMarkup, videoMeta = {}) {
  // Картинка или видео идут чистой шапкой без подписи: заголовок один раз, в тексте под ними.
  if (kind === "video") await api.sendVideo(chatId, filePath, "", { ...videoMeta });
  else await api.sendPhoto(chatId, filePath, "");
  return api.sendMessage(chatId, text, replyMarkup ? { reply_markup: replyMarkup } : {});
}

async function sendPhotoThenText(api, chatId, filePath, caption, replyMarkup) {
  await api.sendPhoto(chatId, filePath, "");
  return api.sendMessage(chatId, caption, replyMarkup ? { reply_markup: replyMarkup } : {});
}

async function sendPhotoCard(api, chatId, filePath, caption, replyMarkup, fallbackCaption = "") {
  const extra = replyMarkup ? { reply_markup: replyMarkup } : {};
  if (caption.length <= PHOTO_CAPTION_LIMIT) {
    return api.sendPhoto(chatId, filePath, caption, extra);
  }
  await api.sendPhoto(chatId, filePath, fallbackCaption);
  return api.sendMessage(chatId, caption, extra);
}


// Длинный итог: делим по абзацам на сообщения <= 3800 символов, кнопка — на последнем.
function splitLongText(text, limit = 3800) {
  const src = String(text || "");
  if (src.length <= limit) return [src];
  const out = [];
  let cur = "";
  for (const para of src.split("\n\n")) {
    const chunks = [];
    if (para.length <= limit) chunks.push(para);
    else {
      let c = "";
      for (const line of para.split("\n")) {
        if (!c) c = line;
        else if ((c + "\n" + line).length <= limit) c += "\n" + line;
        else { chunks.push(c); c = line; }
      }
      if (c) chunks.push(c);
    }
    for (const ch of chunks) {
      if (!cur) cur = ch;
      else if ((cur + "\n\n" + ch).length <= limit) cur += "\n\n" + ch;
      else { out.push(cur); cur = ch; }
    }
  }
  if (cur) out.push(cur);
  return out;
}

// Листание длинных итогов на месте слайдами, как карусель карт.
const RESULT_SHORT_CHARS = 750;
const RESULT_SHORT_LINES = 12;
const RESULT_SLIDE_TARGET = 650;

function visibleLen(html) {
  return String(html || "").replace(/<\/?b>/g, "").length;
}

function splitBoldLine(line, limit) {
  const bold = line.startsWith("<b>") && line.endsWith("</b>");
  const inner = bold ? line.slice(3, -4) : line;
  const sentences = inner.split(/(?<=[.!?…])\s+/);
  const out = [];
  let cur = "";
  const push = (x) => out.push(bold ? "<b>" + x + "</b>" : x);
  for (let s of sentences) {
    while (visibleLen(s) > limit) {
      // очень длинное предложение без точек: режем по словам
      const words = s.split(" ");
      let part = "";
      let i = 0;
      for (; i < words.length; i++) {
        if (part && (part + " " + words[i]).length > limit) break;
        part = part ? part + " " + words[i] : words[i];
      }
      if (cur) { push(cur); cur = ""; }
      push(part);
      s = words.slice(i).join(" ");
      if (!s) break;
    }
    if (!s) continue;
    if (!cur) cur = s;
    else if ((cur + " " + s).length <= limit) cur += " " + s;
    else { push(cur); cur = s; }
  }
  if (cur) push(cur);
  return out;
}

export function splitResultSlides(html) {
  const src = String(html || "");
  const lines = src.split("\n").length;
  if (visibleLen(src) <= RESULT_SHORT_CHARS && lines <= RESULT_SHORT_LINES) return [src];
  // Атомы: абзацы, при необходимости строки, при необходимости предложения.
  const atoms = [];
  for (const para of src.split(/\n\n+/)) {
    if (!para.trim()) continue;
    if (visibleLen(para) <= RESULT_SLIDE_TARGET) { atoms.push({ t: para, sep: "\n\n" }); continue; }
    let first = true;
    for (const line of para.split("\n")) {
      const pieces = visibleLen(line) <= RESULT_SLIDE_TARGET ? [line] : splitBoldLine(line, RESULT_SLIDE_TARGET);
      for (const pc of pieces) {
        atoms.push({ t: pc, sep: first ? "\n\n" : "\n" });
        first = false;
      }
    }
  }
  const join = (list) => list.map((a, i) => (i === 0 ? "" : a.sep) + a.t).join("").replace(/^\n+/, "");
  const total = visibleLen(join(atoms));
  const n = Math.max(2, Math.ceil(total / RESULT_SLIDE_TARGET));
  const target = Math.ceil(total / n) + 40;
  const slides = [];
  let cur = [];
  for (const a of atoms) {
    if (cur.length && visibleLen(join(cur.concat([a]))) > target && slides.length < n - 1 + 1) {
      slides.push(join(cur));
      cur = [a];
    } else {
      cur.push(a);
    }
  }
  if (cur.length) slides.push(join(cur));
  return tidyResultSlides(slides.length > 1 ? slides : [src]);
}

function isResultHeading(line) {
  const t = String(line || "").replace(/<\/?b>/g, "").trim();
  if (!t || t.length > 70) return false;
  const letters = t.replace(/[^A-Za-zА-Яа-я]/g, "");
  const caps = letters.length >= 3 && letters === letters.toUpperCase();
  return caps || /:$/.test(t) || /^\d\d\s*·/.test(t);
}

// Заголовок не остается внизу слайда без своего текста; короткий хвост не висит отдельным слайдом.
function tidyResultSlides(slides) {
  const out = slides.slice();
  for (let i = 0; i < out.length - 1; i++) {
    const lines = out[i].split("\n");
    const moved = [];
    while (lines.length > 1 && (!lines[lines.length - 1].trim() || isResultHeading(lines[lines.length - 1]))) {
      const l = lines.pop();
      if (l.trim()) moved.unshift(l);
    }
    if (moved.length) {
      out[i] = lines.join("\n").replace(/\n+$/, "");
      out[i + 1] = moved.join("\n") + "\n\n" + out[i + 1];
    }
  }
  for (let i = out.length - 1; i >= 0 && out.length > 1; i--) {
    if (visibleLen(out[i]) >= 160) continue;
    if (i > 0 && visibleLen(out[i - 1]) + visibleLen(out[i]) <= 820) {
      out[i - 1] = out[i - 1] + "\n\n" + out[i];
      out.splice(i, 1);
    } else if (i === 0 && visibleLen(out[1]) + visibleLen(out[0]) <= 820) {
      out[1] = out[0] + "\n\n" + out[1];
      out.splice(0, 1);
    }
  }
  return out.filter((x) => x.trim());
}

function resultPagerKeyboard(pager) {
  const n = pager.pages.length;
  const idx = pager.idx;
  const prev = (idx + n - 1) % n;
  const next = (idx + 1) % n;
  const rows = [[btn("◀️", "res:slide:" + prev), btn((idx + 1) + " / " + n, "res:noop"), btn("▶️", "res:slide:" + next)]];
  const orig = pager.replyMarkup && pager.replyMarkup.inline_keyboard;
  if (Array.isArray(orig)) rows.push(...orig);
  return ikb(rows);
}

// Плоская шапка-баннер и крупный заголовок капсом для итогов.
const RESULT_BANNER_KEYS = [
  [/стратеги/i, "strategy"],
  [/детств/i, "childhood"],
  [/кто сейчас выбирает/i, "dialog"],
  [/фоновое состояние/i, "bg"],
  [/тени и опоры/i, "betray"],
  [/ценност/i, "values"],
  [/выгод/i, "benefit"],
  [/персональный разбор|личная карта пути/i, "summary"]
];

function resultBannerKey(title) {
  for (const [re, key] of RESULT_BANNER_KEYS) if (re.test(title)) return key;
  return "default";
}

function resultBannerPath(key) {
  const p = mediaPath("res_banner_" + key + ".jpg");
  return fs.existsSync(p) ? p : mediaPath("res_banner_default.jpg");
}

// Готовит слайды итога: первая строка «✦ Итог: …» становится жирным заголовком капсом на каждом слайде.
function buildResultPages(text) {
  const html = emphasizeResults(text);
  const lines = html.split("\n");
  const first = lines[0].replace(/<\/?b>/g, "").trim();
  let title = "";
  let body = html;
  let m;
  if ((m = first.match(/^✦\s*Итог:\s*(.+)$/))) {
    title = m[1].trim();
    body = lines.slice(1).join("\n").replace(/^\n+/, "");
  } else if ((m = first.match(/^✦\s*(.+?)(?:\s*\((Точка[^)]*)\))?$/)) && !/ПЕРСОНАЛЬНЫЙ РАЗБОР/i.test(first)) {
    title = m[1].trim();
    body = lines.slice(1).join("\n").replace(/^\n+/, "");
  } else if (/ПЕРСОНАЛЬНЫЙ РАЗБОР/i.test(first)) {
    title = "Личная карта пути";
    body = lines.slice(1).join("\n").replace(/^\n+/, "");
  }
  if (!title) return { key: null, pages: splitResultSlides(html) };
  const key = resultBannerKey(title);
  const head = key === "summary"
    ? "<b>✦ ИТОГ · " + escHtml(title.toUpperCase()) + "</b>"
    : "<b>✦ РЕЗУЛЬТАТ ТЕСТА · " + escHtml(title.toUpperCase()) + "</b>";
  const slides = splitResultSlides(emphasizeResults(body));
  return { key, pages: slides.map((s) => head + "\n\n" + s) };
}

function resultCaptionKeyboard(pager) {
  if (pager.pages.length > 1) return resultPagerKeyboard(pager);
  return pager.replyMarkup || undefined;
}

async function sendLongResult(api, chatId, msgId, text, replyMarkup, user, bannerKey) {
  const built = buildResultPages(text);
  const key = bannerKey || built.key;
  const pages = built.pages;
  if (!key) {
    // Не итог теста (нет заголовка итога): как раньше, текстом.
    if (pages.length === 1) {
      if (user) user.resultPager = null;
      return editOrSend(api, chatId, msgId, pages[0], replyMarkup);
    }
    const pager = { pages, idx: 0, replyMarkup: replyMarkup || null, banner: null };
    if (user) user.resultPager = pager;
    return editOrSend(api, chatId, msgId, pages[0], resultPagerKeyboard(pager));
  }
  const pager = { pages, idx: 0, replyMarkup: replyMarkup || null, banner: key };
  if (user) user.resultPager = pages.length > 1 ? pager : null;
  const kb = resultCaptionKeyboard(pager);
  // Баннер отдельной картинкой без подписи, текст итога широким сообщением под ним.
  await api.sendPhoto(chatId, resultBannerPath(key), "");
  return api.sendMessage(chatId, pages[0], kb ? { reply_markup: kb } : {});
}


// Персональный PDF-буклет Паспорта героя.
async function sendPassportPdf(api, chatId, user, fromResults) {
  const g = user.gender || "f";
  if (!user.birth) return;
  if (typeof api.sendChatAction === "function") await api.sendChatAction(chatId, "upload_document");
  let res = null;
  try {
    res = await renderPassportPdf(user, g);
    if (!res) return;
    const bd = parseBirthDate(user.birth);
    const birth = bd ? bd.formatted : String(user.birth);
    const name = user.name || (g === "m" ? "Герой" : "Героиня");
    const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), "passport_send_"));
    const named = path.join(dir2, "Паспорт_героя_" + safeFileName(name) + ".pdf");
    fs.copyFileSync(res.pdfPath, named);
    const caption = fromResults === "diary"
      ? "✦ Твой Дневник · PDF. Листай в свое удовольствие."
      : fromResults
      ? "✦ Паспорт героя · " + name + " (" + birth + ") — листай в свое удовольствие."
      : "✦ Паспорт героя · " + name + " (" + birth + ") — открой файл, полистай в своем темпе, а потом жми «Продолжить путь →».";
    const kb = fromResults === "diary"
      ? ikb([[btn("← Назад в Дневник", "tbl:back")], [btn("✕ Закрыть", "overlay:close")]])
      : fromResults
      ? ikb([[btn("← Назад в Дневник", "tbl:back")], [btn("✕ Закрыть", "overlay:close")]])
      : ikb([[btn("Продолжить путь →", "st:done_hero")]]);
    try {
      await api.sendDocument(chatId, named, caption, { reply_markup: kb });
    } finally {
      fs.rmSync(dir2, { recursive: true, force: true });
    }
  } catch (err) {
    console.error("passport pdf:", err && err.message);
    await api.sendMessage(chatId, "Не получилось собрать PDF Паспорта. Попробуй еще раз чуть позже.");
  } finally {
    cleanupPdf(res);
  }
}

// Интерактивный Паспорт героя: одно сообщение, разделы открываются на месте.
async function handlePassportCallback(api, chatId, user, msgId, data) {
  const g = user.gender || "f";
  const parts = data.split(":");
  const fromResults = parts[parts.length - 1] === "res";
  if (fromResults) parts.pop();
  const action = parts[1];
  if (action === "pdf") {
    await sendPassportPdf(api, chatId, user, fromResults);
    return;
  }
  if (action === "menu") {
    const menu = buildPassportMenu(user, g, fromResults);
    if (menu) await editOrSend(api, chatId, msgId, menu.text, menu.reply_markup);
    return;
  }
  let key = null;
  let page = 0;
  if (action === "nature") key = "nature";
  else if (action === "facet") key = parts[2];
  else if (action === "prev" || action === "next") {
    const nb = passportNeighbor(user.birth, g, parts[2], parseInt(parts[3], 10) || 0, action === "next" ? 1 : -1);
    key = nb.key;
    page = nb.page;
  } else if (action === "pg") {
    key = parts[2];
    page = parseInt(parts[3], 10) || 0;
  }
  if (!key) return;
  const view = buildPassportSectionView(user, g, key, page, fromResults);
  if (!view) return;
  if (!Array.isArray(user.passportOpened)) user.passportOpened = [];
  if (!user.passportOpened.includes(key)) user.passportOpened.push(key);
  await editOrSend(api, chatId, msgId, view.text, view.reply_markup);
}

async function editOrSend(api, chatId, messageId, text, replyMarkup) {
  const extra = replyMarkup ? { reply_markup: replyMarkup } : {};
  if (messageId) {
    return api.editMessageText(chatId, messageId, text, extra);
  }
  return api.sendMessage(chatId, text, extra);
}

async function clearActivePoll(api, chatId, user) {
  if (user && user.activePoll && typeof api.deleteMessage === "function") {
    if (user.activePoll.msgId) await api.deleteMessage(chatId, user.activePoll.msgId);
    if (user.activePoll.fullOptionsMsgId) await api.deleteMessage(chatId, user.activePoll.fullOptionsMsgId);
  }
  if (user) { user.activePoll = null; user.lastPoll = null; }
}

async function sendTestPoll(api, chatId, user, question, options, meta, extra = {}) {
  await clearActivePoll(api, chatId, user);
  const fullOptions = (options || []).map((option) => String(option ?? "").trim());

  // Telegram poll option limit is 100 characters.
  // Prefer native poll (radio buttons right next to full text) whenever possible.
  const pollOptions = fullOptions.map((opt) => opt.length > 100 ? opt.slice(0, 97) + "..." : opt);
  const canUsePoll = pollOptions.every((opt) => opt.length <= 100) && String(question || "").length <= 300;

  if (canUsePoll) {
    const res = await api.sendPoll(chatId, question, pollOptions, extra);
    if (res && res.poll && res.poll.id) {
      user.activePoll = {
        pollId: String(res.poll.id),
        msgId: res.message_id,
        ...meta
      };
      user.lastPoll = { ...user.activePoll };
    }
    return res;
  }

  // Fallback only if something still does not fit
  const parts = [String(question || ""), "", ...fullOptions.map((opt, i) => (i + 1) + ". " + opt)];
  const buttons = fullOptions.map((_, i) => [btn(String(i + 1), "pollopt:" + i)]);
  const res = await api.sendMessage(chatId, parts.join("\n"), { reply_markup: ikb(buttons) });
  if (res && res.message_id) {
    user.activePoll = { msgId: res.message_id, isButtonPoll: true, options: fullOptions, ...meta };
    user.lastPoll = { ...user.activePoll };
  }
  return res;
}


// Картинка Колеса баланса: отправка одним фото с подписью и кнопкой; временный PNG удаляется сразу после отправки.
// Если подпись длиннее 1000 символов — фото с коротким заголовком, затем полный текст с кнопкой отдельным сообщением.
async function sendWheelChart(api, chatId, chart, caption, replyMarkup, shortCaption) {
  let file = null;
  try {
    file = await renderWheelPng({ chatId, ...chart });
  } catch (err) {
    console.error("Колесо баланса: картинка не построена:", err.message || err);
    return editOrSend(api, chatId, null, emphasizeResults(caption), replyMarkup);
  }
  try {
    const extra = replyMarkup ? { reply_markup: replyMarkup } : {};
    caption = emphasizeResults(caption);
    // Картинка колеса без подписи, текст широким сообщением под ней.
    await api.sendPhoto(chatId, file, "");
    return await api.sendMessage(chatId, caption, extra);
  } finally {
    if (file) fs.promises.unlink(file).catch(() => {});
  }
}

function wheelLabels() {
  return CONTENT.wheel.spheres.map((s) => s.name);
}

// ---------- STAGE 1 RENDERERS ----------

async function resumeActiveTest(api, chatId, user) {
  const t = user.activeTest;
  switch (t.id) {
    case "fate": return sendFateQuestion(api, chatId, user, user.gender || "f");
    case "strategy": t.started = true; return renderStrategyQuestion(api, chatId, user, null);
    case "childhood": return renderChildhoodQuestion(api, chatId, user, null);
    case "wheel_init": return renderWheelInit(api, chatId, user, null);
    case "wheel_real": return renderWheelReality(api, chatId, user, null);
    case "dialog": return renderDialogTurn(api, chatId, user, null);
    case "bg16": return renderBg16(api, chatId, user, null);
    case "betray": return renderBetrayQuestion(api, chatId, user, null);
    case "values": return renderValuesStep(api, chatId, user, null);
    case "benefit": return renderBenefitStep(api, chatId, user, null);
    case "wish": return renderWishGoals(api, chatId, user, null);
    case "after_sky": return renderAfterSky(api, chatId, user, null);
  }
  return showCurrentStep(api, chatId, user, null);
}

async function showCurrentStep(api, chatId, user, editMsgId = null) {
  if (user.stage2.active) {
    return showStage2Current(api, chatId, user, editMsgId);
  }
  user.navView = null;
  // Показан старт шага, а не итог предыдущего теста: иначе следующий экран записывался как итог.
  user.navResult = null;
  const step = STAGE1_STEPS[user.stepIndex];
  if (!step) {
    return showStage2BranchPick(api, chatId, user, editMsgId);
  }
  const g = user.gender || "f";

  switch (step.id) {
    case "welcome": {
      const w = CONTENT.intro.welcome;
      // Вступление: спокойная широкая обложка игры одним аккуратным экраном
      return sendPhotoThenText(api, chatId, mediaPath("start_bg.jpg"), "<b>" + escHtml(noYo(w.title).toUpperCase()) + "</b>\n" + escHtml(w.author) + "\n\n" + escHtml(w.text), ikb([[btn("✦ " + w.btn, "st:go_init")]]));
    }

    case "init": {
      user.awaitingInput = { type: "init_name" };
      return api.sendMessage(chatId, "Точка 0 · Инициация алхимика\n\nНапиши, как к тебе обращаться (твое имя):", {
        reply_markup: { remove_keyboard: true }
      });
    }

    case "elder": {
      const e = CONTENT.intro.elder;
      // Старец: обычное видео (всегда 1x, без склейки в очередь кружочков), текст сцены и кнопка «Персонаж создан» из elder.html
      const caption = "<b>" + escHtml(noYo(e.title).toUpperCase()) + "</b>\n\n" + genderize(e.text, g) + "\n\n" + VIDEO_SWIPE_HINT;
      return sendSceneSplit(api, chatId, "video", mediaPath("elder_voice_ty.mp4"), e.title, caption, ikb([[btn(e.btn, "st:done_elder")]]), VIDEO_META.elder_voice_ty);
    }

    case "hero": {
      const prof = calculateHeroProfile(user.birth, g);
      const portrait = g === "m" ? "hero_m_portrait.jpg" : "hero_f_portrait.jpg";
      const txt = buildHeroCaption(user, g) || "Твой персонаж · профиль открыт";
      const passportText = buildFullPassportText(user.birth, g);
      saveResult(user, "hero", {
        point: "Точка 0",
        title: "Герой и аркан",
        lead: prof ? "Аркан " + prof.arcanaId + " (" + prof.arcanaName + "), механика — " + prof.mechName : "",
        strong: prof ? prof.light : "",
        attention: prof ? prof.pattern : "",
        full: passportText || txt,
        raw: prof
      });
      await sendPhotoThenText(api, chatId, mediaPath(portrait), txt, null);
      return sendPassportPdf(api, chatId, user, false);
      return;
    }

    case "cards": {
      // Заставка про пять дорог (карта пути, без повтора Старца с ребенком) перед выбором карты
      const ci = CONTENT.intro.cardsIntro;
      return sendSceneSplit(api, chatId, "photo", mediaPath("roads_intro.jpg"), ci.title, "<b>" + escHtml(ci.title.toUpperCase()) + "</b>\n\n" + escHtml(genderize(ci.text, g)), ikb([[btn(ci.btn + " →", "card:open")]]));
    }

    case "strategy": {
      // Как в bridge.html: Туман (1-3) -> Мост (4-7) -> Костер со Старцем (8-10) -> Заставка Старца -> Итог
      user.activeTest = { id: "strategy", idx: 0, answers: [], started: false, shownStages: { fog: true }, elderShown: false };
      return sendStrategyStageWithQuestion(api, chatId, user, "fog", g);
    }

    case "childhood": {
      user.activeTest = { id: "childhood", idx: 0, answers: [] };
      const caption = "<b>" + escHtml(CONTENT.childhood.title.toUpperCase()) + "</b>\n\n" + escHtml(genderize(CONTENT.childhood.intro, g));
      const kb = ikb([[btn("Начать →", "km:start")]]);
      const topS = mediaPath("elder_split_top.webp");
      const botS = mediaPath("elder_split_bottom.webp");
      if (fs.existsSync(topS) && fs.existsSync(botS)) {
        await api.sendSticker(chatId, topS);
        const msg = await api.sendMessage(chatId, caption, { parse_mode: "HTML", reply_markup: kb });
        await api.sendSticker(chatId, botS);
        return msg;
      }
      return sendSceneSplit(api, chatId, "photo", mediaPath("fire_camp.jpg"), CONTENT.childhood.title, caption, kb);
    }

    case "breath": {
      const b = CONTENT.intro.breath;
      return sendSceneSplit(api, chatId, "photo", mediaPath("start_bg.jpg"), b.title, "<b>" + escHtml(b.title.toUpperCase()) + "</b>\n\n" + escHtml(genderize(b.text, g)), ikb([[btn("Далее →", "st:done_breath")]]));
    }

    case "cutscene": {
      const c = CONTENT.intro.cutscene;
      const caption = "<b>" + escHtml(noYo(c.title).toUpperCase()) + " — НИКТО НЕ ОТМЕНЯЛ</b>\n\n" + genderize(c.text, g) + "\n\n" + VIDEO_SWIPE_HINT;
      return sendSceneSplit(api, chatId, "video", mediaPath("pravo.mp4"), c.title, caption, ikb([[btn("Далее →", "st:done_cutscene")]]), VIDEO_META.pravo);
    }

    case "wheel_init": {
      user.activeTest = { id: "wheel_init", idx: 0, scores: [] };
      const ai = CONTENT.intro.architectIntro;
      return sendSceneSplit(api, chatId, "photo", mediaPath("scene_architect3.jpg"), ai.title, "<b>" + escHtml(ai.title.toUpperCase()) + "</b>\n\n" + escHtml(genderize(ai.text, g)), ikb([[btn((ai.btn || "Колесо жизненного баланса") + " →", "wi:start")]]));
    }

    case "wheel_real": {
      user.activeTest = { id: "wheel_real", sIdx: 0, qIdx: 0, phase: "q", curRatings: [], spheres: [] };
      const ar = CONTENT.intro.architectReality;
      return sendSceneSplit(api, chatId, "photo", mediaPath("scene_architect3.jpg"), ar.title, "<b>" + escHtml(ar.title.toUpperCase()) + "</b>\n\n" + escHtml(genderize(ar.text, g)), ikb([[btn((ar.btn || "Дальше") + " →", "wr:start")]]));
    }

    case "dialog": {
      user.activeTest = { id: "dialog", v: 7, idx: 0, answers: [] };
      const de = CONTENT.intro.dialogElder;
      return sendSceneSplit(api, chatId, "photo", mediaPath("scene_fire.jpg"), de.title, "<b>" + escHtml(de.title.toUpperCase()) + "</b>\n\n" + escHtml(genderize(de.text, g)), ikb([[btn((de.btn || "Начать") + " →", "dl:start")]]));
    }

    case "bg16": {
      user.activeTest = { id: "bg16", phase: "q", idx: 0, answers: [], echo: {}, echoKeys: [], style: {}, deep: [] };
      return sendSceneSplit(api, chatId, "photo", mediaPath("mirror_hall.jpg"), "Точка А · " + CONTENT.bg16.title, "<b>" + escHtml(("Точка А · " + CONTENT.bg16.title).toUpperCase()) + "</b>\n\n" + escHtml(genderize(CONTENT.bg16.introLive || CONTENT.bg16.intro, g)), ikb([[btn("Начать исследование →", "bg:start")]]));
    }

    case "betray": {
      user.activeTest = { id: "betray", idx: 0, answers: [] };
      return sendSceneSplit(api, chatId, "photo", mediaPath("betray_intro.jpg"), "Точка А · " + CONTENT.betray.title, "<b>" + escHtml(("Точка А · " + CONTENT.betray.title).toUpperCase()) + "</b>\n\n" + escHtml(genderize(CONTENT.betray.intro, g)), ikb([[btn("Начать →", "bt:start")]]));
    }

    case "values": {
      user.activeTest = { id: "values", phase: "sphere", sphereIdx: 0, goal: "", dIdx: 0, tags: [], eIdx: 0, evidence: {}, started: false };
      return sendSceneSplit(api, chatId, "photo", mediaPath("values_intro.jpg"), "Точка А · " + CONTENT.values.title, "<b>" + escHtml(CONTENT.values.introTitle.toUpperCase()) + "</b>\n\n" + escHtml(genderize(CONTENT.values.introFull, g)), ikb([[btn("Начать исследование →", "vl:start")]]));
    }

    case "benefit": {
      user.activeTest = { id: "benefit", phase: "sphere", sphereIdx: 0, goal: "", needs: [], primary: [], qQueue: [], qIdx: 0, answers: [], started: false };
      return sendSceneSplit(api, chatId, "photo", mediaPath("benefit_intro.jpg"), "Точка А · " + CONTENT.benefit.title, "<b>" + escHtml(("Точка А · " + CONTENT.benefit.title).toUpperCase()) + "</b>\n\n" + escHtml(genderize(CONTENT.benefit.introLive || CONTENT.benefit.intro, g)), ikb([[btn("Перейти к исследованию →", "bf:start")]]));
    }

    case "point_a_summary": {
      const rv = user.results.values;
      const rb = user.results.benefit;
      const rbg = user.results.bg16;
      const pa = CONTENT.intro.pointAResult;
      const txt = [
        pa.title,
        "",
        genderize(pa.text, g),
        "",
        rbg ? "• Фоновое состояние: " + cleanScores(rbg.lead) : "",
        rv ? "• Ценности: " + cleanScores(rv.lead) : "",
        rb ? "• Вторичные выгоды: " + cleanScores(rb.lead) : ""
      ].filter(Boolean).join("\n");
      return editOrSend(api, chatId, editMsgId, txt, ikb([[btn((pa.btn || "Перейти к Точке Б") + " →", "st:done_pa")]]));
    }

    case "point_b_intro": {
      const pb = CONTENT.intro.pointBIntro;
      return sendSceneSplit(api, chatId, "photo", mediaPath("scene_point_b.jpg"), pb.title, "<b>" + escHtml(pb.title.toUpperCase()) + "</b>\n\n" + escHtml(genderize(pb.text, g)), ikb([[btn((pb.btn || "Начать исследование желаний") + " →", "st:done_pbi")]]));
    }

    case "wish": {
      user.activeTest = { id: "wish", phase: "goals", selected: [] };
      return renderWishGoals(api, chatId, user, editMsgId);
    }

    case "after_sky": {
      user.activeTest = { id: "after_sky", idx: 0 };
      return renderAfterSky(api, chatId, user, editMsgId);
    }

    case "stage1_done": {
      const synth = cleanScores(buildPersonalSynthesis(user));
      saveResult(user, "synthesis", {
        point: "Точка Б",
        title: "Персональный разбор",
        lead: "Сводная карта этапа 1",
        strong: "Все обязательные исследования пройдены.",
        attention: "Ориентир на 12 недель: маленькие шаги по формуле «Выбираю — Делаю — Сделано».",
        full: synth
      });
      return sendLongResult(api, chatId, editMsgId, synth, ikb([[btn("✦ Перейти к Этапу 2 · 12 недель →", "s2:intro")]]), user);
    }
  }
}

// ---------- STRATEGY (10 Q) ----------
async function renderStrategyQuestion(api, chatId, user, msgId) {
  const t = user.activeTest;
  const g = user.gender || "f";
  const qs = CONTENT.strategy.questions;
  if (t.idx >= qs.length) {
    // Сразу Старец у костра (без промежуточного ориентира)
    if (!t.elderShown) {
      t.elderShown = true;
      const se = CONTENT.intro.strategyElder;
      const video = g === "m" ? "elder_strategy_m" : "elder_strategy_f";
      const caption = "<b>" + escHtml(se.title.toUpperCase()) + "</b>\n\n" + genderize(se.text, g) + "\n\n" + VIDEO_SWIPE_HINT;
      return sendSceneSplit(api, chatId, "video", mediaPath(video + ".mp4"), "", caption, ikb([[btn("Открыть полный результат →", "str:result")]]), VIDEO_META[video]);
    }
    // Полный итог
    const res = scoreStrategy(t.answers, g);
    saveResult(user, "strategy", {
      point: "Точка 0",
      title: "Твоя стратегия выбора",
      lead: res.name,
      strong: res.strong,
      attention: res.attention,
      full: cleanScores(res.full),
      raw: res
    });
    markStepDone(user, "strategy");
    user.navResult = "strategy";
    user.activeTest = null;
    const txt = "✦ Итог: Твоя стратегия выбора\n\n" + cleanScores(res.full) + "\n\nСохранено в твоем Дневнике.";
    return sendLongResult(api, chatId, msgId, txt, ikb([[btn("Дальше по пути →", "st:next")]]), user)
  }
  const q = qs[t.idx];
  t.shownStages = t.shownStages || {};
  if (q.st && !t.shownStages[q.st]) {
    t.shownStages[q.st] = true;
    return sendStrategyStageWithQuestion(api, chatId, user, q.st, g);
  }
  const keys = ["act", "obs", "cre", "sup"];
  const rawOpts = q.a || q.o || [];
  const order = Array.isArray(q.perm) && q.perm.length === rawOpts.length ? q.perm : rawOpts.map((_, i) => i);
  const stageName = (CONTENT.strategy.stages && CONTENT.strategy.stages[q.st] && CONTENT.strategy.stages[q.st].title) || "";
  const stageQs = qs.filter(x => x.st === q.st);
  const stageIdx = Math.max(0, stageQs.findIndex(x => x === q));
  const stageTotal = stageQs.length || 1;
  const qText = (stageName || "Твоя стратегия выбора") + " · " + (stageIdx + 1) + " из " + stageTotal + "\n\n" + genderize(q.q || "", g);
  const opts = order.map((origIdx) => genderize(rawOpts[origIdx], g));
  const codes = order.map((origIdx) => keys[origIdx]);
  if (opts.some((o) => o.length > 100) || qText.length > 300) {
    // Дословный вариант из игры длиннее 100 знаков — предел опроса Telegram; показываем кнопки с полным текстом.
    await clearActivePoll(api, chatId, user);
    return editOrSend(api, chatId, null, qText, ikb(opts.map((o, k) => [btn(o, "str:" + t.idx + ":" + codes[k])])));
  }
  return sendTestPoll(api, chatId, user, qText, opts, { testId: "strategy", idx: t.idx, codes });
}

// ---------- CHILDHOOD (8 STORIES) ----------
async function renderChildhoodQuestion(api, chatId, user, msgId) {
  const t = user.activeTest;
  const g = user.gender || "f";
  const stories = CONTENT.childhood.stories;
  if (t.idx >= stories.length) {
    const res = scoreChildhood(t.answers, g);
    saveResult(user, "childhood", {
      point: "Точка 0",
      title: "Истории одного детства",
      lead: res.lead,
      strong: res.strong,
      attention: res.attention,
      full: cleanScores(res.full),
      raw: res
    });
    markStepDone(user, "childhood");
    user.navResult = "childhood";
    user.activeTest = null;
    const txt = "✦ Итог: Истории одного детства\n\n" + cleanScores(res.full) + "\n\nСохранено в твоем Дневнике.";
    return sendLongResult(api, chatId, msgId, txt, ikb([[btn("Дальше по пути →", "st:next")]]), user)
  }
  const s = stories[t.idx];
  const qText = "Истории одного детства · " + (t.idx + 1) + " из " + stories.length + "\n\n" + genderize(s.text, g) + "\n" + genderize(s.question, g);
  const opts = s.options.map((o) => genderize(o.text, g));
  const codes = s.options.map((o) => o.code);
  if (opts.some((o) => o.length > 100) || qText.length > 300) {
    await clearActivePoll(api, chatId, user);
    return editOrSend(api, chatId, null, qText, ikb(opts.map((o, k) => [btn(o, "km:" + t.idx + ":" + codes[k])])));
  }
  return sendTestPoll(api, chatId, user, qText, opts, { testId: "childhood", idx: t.idx, codes });
}

// ---------- WHEEL INIT (8 SPHERES, 0-10) ----------
async function renderWheelInit(api, chatId, user, msgId) {
  const t = user.activeTest;
  const spheres = CONTENT.wheel.spheres;
  if (t.idx >= spheres.length) {
    const lines = spheres.map((s, i) => "• " + s.name + ": " + t.scores[i] + "/10");
    saveResult(user, "wheel_init", {
      point: "Точка А",
      title: "Колесо жизненного баланса",
      lead: "Интуитивная оценка 8 сфер сохранена",
      strong: "Высокие оценки: " + spheres.map((s, i) => ({ n: s.name, v: t.scores[i] })).sort((a, b) => b.v - a.v).slice(0, 3).map((x) => x.n + " (" + x.v + ")").join(", "),
      attention: "Сравним эти ощущения с подробными вопросами на следующем шаге.",
      full: lines.join("\n"),
      raw: t.scores
    });
    markStepDone(user, "wheel_init");
    user.navResult = "wheel_init";
    user.activeTest = null;
    return sendWheelChart(api, chatId,
      { title: "Колесо жизненного баланса · по ощущениям", labels: wheelLabels(), series: [{ name: "По ощущениям", color: "#f6c768", values: t.scores.slice() }] },
      "<b>✦ КОЛЕСО ПО ОЩУЩЕНИЯМ СОБРАНО</b>\n\n" + lines.join("\n") + "\n\nСохранено в твоем Дневнике.",
      ikb([[btn("Узнать, как на самом деле →", "st:next")]]), "Колесо жизненного баланса · по ощущениям");
  }
  const s = spheres[t.idx];
  const r1 = [0, 1, 2, 3, 4, 5].map((n) => btn(String(n), "wi:" + t.idx + ":" + n));
  const r2 = [6, 7, 8, 9, 10].map((n) => btn(String(n), "wi:" + t.idx + ":" + n));
  const txt = "Колесо баланса · Сфера " + (t.idx + 1) + " из " + spheres.length + "\n\n" + s.name + "\nНасколько она наполнена сейчас по ощущениям (0–10)?";
  return editOrSend(api, chatId, msgId, txt, ikb([r1, r2]));
}

// ---------- WHEEL REALITY (24 Q + IMPROVE + TERM) ----------
async function renderWheelReality(api, chatId, user, msgId) {
  const t = user.activeTest;
  const g = user.gender || "f";
  const spheres = CONTENT.wheel.spheres;
  if (t.sIdx >= spheres.length) {
    const initScores = (user.results.wheel_init && user.results.wheel_init.raw) || [];
    const res = scoreRealityWheel(initScores, t.spheres, g);
    saveResult(user, "wheel_real", {
      point: "Точка А",
      title: "Колесо: как на самом деле",
      lead: res.lead,
      strong: res.strong,
      attention: res.attention,
      full: cleanScores(res.full),
      raw: { spheres: t.spheres, monthIds: res.month.map((x) => x.id) }
    });
    markStepDone(user, "wheel_real");
    user.navResult = "wheel_real";
    user.activeTest = null;
    const txt = [
      "✦ Итог: Колесо «как на самом деле»",
      "",
      cleanScores(res.full),
      "",
      res.strong,
      res.lead,
      "",
      "Сохранено в твоем Дневнике."
    ].join("\n");
    return sendWheelChart(api, chatId, {
      title: "Колесо баланса · ощущения и ответы",
      labels: wheelLabels(),
      series: [
        { name: "По ощущениям", color: "#f6c768", values: spheres.map((_, i) => (initScores[i] != null ? initScores[i] : 0)) },
        { name: "После вопросов", color: "#8ab8ff", values: spheres.map((sp2, i) => (t.spheres[i] && t.spheres[i].avg != null ? t.spheres[i].avg : 0)) }
      ]
    }, txt, ikb([[btn("Дальше по пути →", "st:next")]]), "Колесо баланса · ощущения и ответы");
  }

  const sp = spheres[t.sIdx];
  if (t.phase === "q") {
    const q = sp.questions[t.qIdx];
    const num = t.sIdx * 3 + t.qIdx + 1;
    const qText = "Колесо: как на самом деле · Вопрос " + num + " из 24\nСфера: " + sp.name + "\n\n" + genderize(q.text, g);
    const opts = q.options.map((o) => genderize(o.text, g));
    const scores = q.options.map((o, i) => o.score ?? (i + 1) * 2);
    return sendTestPoll(api, chatId, user, qText, opts, { testId: "wheel_real", sIdx: t.sIdx, qIdx: t.qIdx, scores });
  }
  if (t.phase === "improve") {
    const avg = Math.round((t.curRatings.reduce((a, b) => a + b, 0) / t.curRatings.length) * 10) / 10;
    const txt = "Сфера «" + sp.name + "» · оценка по ответам: " + avg + "/10.\n\nХочешь улучшить эту сферу?";
    return editOrSend(api, chatId, msgId, txt, ikb([[btn("Хочу улучшить", "wr:imp:yes")], [btn("Пока устраивает", "wr:imp:no")]]));
  }
  if (t.phase === "term") {
    const txt = "Сфера «" + sp.name + "» · В какой срок хочешь заметить перемены?";
    const rows = CONTENT.wheel.terms.map((tm) => [btn(tm.label, "wr:term:" + tm.id)]);
    return editOrSend(api, chatId, msgId, txt, ikb(rows));
  }
}

// ---------- DIALOG: «Кто сейчас выбирает» — 16 утверждений из triangle.js живой игры ----------
const TRI_PICKS = [["Не про меня", "no"], ["Иногда", "mid"], ["Про меня", "yes"]];
function triKeyboard(idx) {
  return ikb([TRI_PICKS.map(([label, pick]) => btn(label, "dl:p:" + idx + ":" + pick))]);
}
function triQuestionText(idx, g) {
  const cards = CONTENT.triangle.cards;
  return "Это про тебя?   " + (idx + 1) + " / " + cards.length + "\n\n" + genderize(cards[idx].t, g);
}
async function renderDialogTurn(api, chatId, user, msgId) {
  const t = user.activeTest;
  const g = user.gender || "f";
  // Старый незаконченный диалог (5 реплик) начинается заново уже новым тестом.
  if (!t || t.id !== "dialog" || t.v !== 7 || !Array.isArray(t.answers)) {
    user.activeTest = { id: "dialog", v: 7, idx: 0, answers: [] };
    return renderDialogTurn(api, chatId, user, null);
  }
  const cards = CONTENT.triangle.cards;
  if (t.idx >= cards.length) {
    const res = scoreTriangle(t.answers, g);
    saveResult(user, "dialog", {
      point: "Точка А",
      title: "Кто сейчас выбирает",
      lead: res.lead,
      strong: res.strong,
      attention: res.attention,
      full: res.full,
      raw: { ...res, answers: t.answers.slice() }
    });
    markStepDone(user, "dialog");
    user.navResult = "dialog";
    user.activeTest = null;
    return sendLongResult(api, chatId, msgId, "✦ Итог: Кто сейчас выбирает\n\n" + res.full + "\n\nСохранено в твоем Дневнике.", ikb([[btn("Дальше по пути →", "st:next")]]), user);
  }
  if (msgId && t.idx > 0) {
    return editOrSend(api, chatId, msgId, triQuestionText(t.idx, g), triKeyboard(t.idx));
  }
  await api.sendPhoto(chatId, mediaPath(g === "m" ? "triangle_m.jpg" : "triangle_f.jpg"), "");
  return api.sendMessage(chatId, triQuestionText(t.idx, g), { reply_markup: triKeyboard(t.idx) });
}

// ---------- BG16 (21 Q + ECHO + 5 STYLE + 9 DEEP) ----------
async function renderBg16(api, chatId, user, msgId) {
  const t = user.activeTest;
  const g = user.gender || "f";
  const B = CONTENT.bg16;

  if (t.phase === "q") {
    if (t.idx >= B.questions.length) {
      // pick top 3 candidate lead codes for echo check
      const leadCodes = ["NT", "RZ", "ZH", "SR", "ZS", "TI"];
      const cnt = {};
      for (const c of leadCodes) cnt[c] = 0;
      for (const a of t.answers) if (cnt[a] !== undefined) cnt[a]++;
      t.echoKeys = leadCodes.sort((a, b) => cnt[b] - cnt[a]).slice(0, 3);
      t.phase = "echo";
      t.idx = 0;
      return renderBg16(api, chatId, user, msgId);
    }
    const q = B.questions[t.idx];
    const qText = genderize("Ситуация " + (t.idx + 1) + " из " + B.questions.length + "\n" + q.sphere + (q.short ? "\n" + q.short : "") + "\n\n" + q.text + "\n\nОтвечай быстро: первый отклик честнее обдуманного.", g);
    const opts = q.options.map((o) => genderize(o.text, g)).concat(["Ни один не подходит"]);
    const codes = q.options.map((o) => o.code).concat(["SKIP"]);
    return sendTestPoll(api, chatId, user, qText, opts, { testId: "bg16", phase: "q", idx: t.idx, codes });
  }

  if (t.phase === "echo") {
    if (t.idx >= t.echoKeys.length) {
      t.phase = "style";
      t.idx = 0;
      return renderBg16(api, chatId, user, msgId);
    }
    const code = t.echoKeys[t.idx];
    const echoText = genderize(B.profiles[code].echo, g);
    const qText = "Небольшая сверка · " + (t.idx + 1) + " из " + t.echoKeys.length + "\n\n" + echoText;
    return sendTestPoll(api, chatId, user, qText, B.echoOpts, { testId: "bg16", phase: "echo", idx: t.idx, code });
  }

  if (t.phase === "style") {
    if (t.idx >= B.styleQuestions.length) {
      // Как в основной игре (background-state-16.js: deepStart(){followup()}): пропускаем 9 старых негативных вопросов deep и сразу показываем итог.
      t.phase = "deep";
      t.idx = B.deepQuestions.length;
      return renderBg16(api, chatId, user, msgId);
    }
    const sq = B.styleQuestions[t.idx];
    const qText = "Как ты восстанавливаешь силы · " + (t.idx + 1) + " из " + B.styleQuestions.length + "\n\n" + genderize(sq.text, g);
    const opts = sq.options.map((o) => genderize(o.text, g));
    const codes = sq.options.map((o) => o.code);
    return sendTestPoll(api, chatId, user, qText, opts, { testId: "bg16", phase: "style", idx: t.idx, sqId: sq.id, codes });
  }

  if (t.phase === "deep") {
    // Старый блок deep пропущен (1-в-1 с основной веб-игрой); если игрок уже был внутри него, сразу завершаем.
    if (true) {
      const res = scoreBg16(t, g);
      saveResult(user, "bg16", {
        point: "Точка А",
        title: "Ведущее фоновое состояние",
        lead: res.lead,
        strong: res.strong,
        attention: res.attention,
        full: cleanScores(res.full),
        raw: res
      });
      markStepDone(user, "bg16");
      user.navResult = "bg16";
      user.activeTest = null;
      const txt = "✦ Итог: Ведущее фоновое состояние\n\n" + cleanScores(res.full) + "\n\nСохранено в твоем Дневнике.";
      return sendLongResult(api, chatId, msgId, txt, ikb([[btn("Дальше по пути →", "st:next")]]), user)
    }
    const dq = B.deepQuestions[t.idx];
    const qText = "Разбор состояния · " + (t.idx + 1) + " из " + B.deepQuestions.length + "\n\n" + genderize(dq.text, g);
    const opts = dq.options.map((o) => genderize(o.text, g));
    const codes = dq.options.map((o) => o.code);
    return sendTestPoll(api, chatId, user, qText, opts, { testId: "bg16", phase: "deep", idx: t.idx, codes });
  }
}

// ---------- BETRAY (ALL 24 QUESTIONS / 48 MANIFESTATIONS) ----------
async function renderBetrayQuestion(api, chatId, user, msgId) {
  const t = user.activeTest;
  const g = user.gender || "f";
  const qs = CONTENT.betray.questions;
  if (t.idx >= qs.length) {
    const res = scoreBetray(t.answers, g);
    saveResult(user, "betray", {
      point: "Точка А",
      title: "Круг тени и опоры",
      lead: res.lead,
      strong: res.strong,
      attention: res.attention,
      full: cleanScores(res.full),
      raw: res
    });
    markStepDone(user, "betray");
    user.navResult = "betray";
    user.activeTest = null;
    const txt = "✦ Итог: Круг тени и опоры\n\n" + cleanScores(betrayShortText(res)) + "\n\nПодробный разбор по каждой ситуации сохранен в твоем Дневнике.";
    return sendLongResult(api, chatId, msgId, txt, ikb([[btn("Дальше по пути →", "st:next")]]), user)
  }
  const q = qs[t.idx];
  // Как в живой игре (betray.html): два варианта ситуации, «Бывает по-разному» и «Ни один не подходит».
  // Порядок двух вариантов чередуется, чтобы одна сторона не всегда была первой.
  const flip = t.idx % 2 === 1;
  const opt1 = flip ? { side: "sp", text: q.supportOption } : { side: "sh", text: q.shadowOption };
  const opt2 = flip ? { side: "sh", text: q.shadowOption } : { side: "sp", text: q.supportOption };
  const qText = "Круг тени и опоры · " + (t.idx + 1) + " из " + qs.length + "\n\n" + genderize(q.prompt, g);
  const opts = [genderize(opt1.text, g), genderize(opt2.text, g), "Бывает по-разному", "Ни один не подходит"];
  const codes = [opt1.side, opt2.side, "mid", "none"];
  return sendTestPoll(api, chatId, user, qText, opts, { testId: "betray", idx: t.idx, codes });
}

// ---------- VALUES ----------
async function renderValuesStep(api, chatId, user, msgId) {
  const t = user.activeTest;
  const g = user.gender || "f";
  const V = CONTENT.values;

  if (t.phase === "sphere") {
    const rows = V.spheres.map((s, i) => [btn(s.name, "vl:sp:" + i)]);
    return editOrSend(api, chatId, msgId, "<b>С ЧЕГО НАЧНЕМ?</b>\n\n" + V.sphereIntro, ikb(rows));
  }
  if (t.phase === "goal") {
    const goals = V.goals[t.sphereIdx] || V.goals[0] || ["Увеличить ясность и результат"];
    const rows = goals.map((gl, i) => [btn(gl, "vl:gl:" + i)]);
    return editOrSend(api, chatId, msgId, "<b>КАКОГО РЕЗУЛЬТАТА ТЫ ХОЧЕШЬ?</b>\n\n" + V.goalIntro, ikb(rows));
  }
  if (t.phase === "domains") {
    if (t.dIdx >= V.domains.length) {
      t.phase = "evidence";
      t.eIdx = 0;
      return renderValuesStep(api, chatId, user, msgId);
    }
    const sp = Math.min(t.sphereIdx || 0, V.spheres.length - 1);
    const sphereName = V.spheres[sp].name.toLowerCase();
    const tags = V.choiceTags[t.dIdx];
    const target = V.sphereOptionTexts[sp] || V.sphereOptionTexts[0];
    const qText = "Жизненные выборы · " + (t.dIdx + 1) + " из " + V.domains.length + "\n\n" + V.questionFrames[t.dIdx].replace("{sphere}", sphereName) + "\n\nВыбери вариант, который ближе твоему реальному укладу жизни именно в этой сфере.";
    // В живой игре два варианта могут совпадать по тексту — кнопки, а не опрос (опрос не допускает одинаковых вариантов).
    await clearActivePoll(api, chatId, user);
    const rows = tags.map((tag, k) => [btn(genderize(target[tag], g), "vl:d:" + t.dIdx + ":" + k)]);
    return editOrSend(api, chatId, msgId, qText, ikb(rows));
  }
  if (t.phase === "evidence") {
    if (t.eIdx >= V.evidence.length) {
      const res = scoreValues(t, g);
      saveResult(user, "values", {
        point: "Точка А",
        title: "Система ценностей",
        lead: res.lead,
        strong: res.strong,
        attention: res.attention,
        full: cleanScores(res.full),
        raw: res
      });
      markStepDone(user, "values");
      user.navResult = "values";
      user.activeTest = null;
      return sendLongResult(api, chatId, msgId, "✦ Итог: Система ценностей\n\n" + cleanScores(res.full) + "\n\nСохранено в твоем Дневнике.", ikb([[btn("Дальше по пути →", "st:next")]]), user);
    }
    const ev = V.evidence[t.eIdx];
    const spName = (V.spheres[Math.min(t.sphereIdx || 0, V.spheres.length - 1)] || {}).name || "";
    const qText = ev.title + " · " + (t.eIdx + 1) + " из " + V.evidence.length + "\n\n" + genderize(ev.question.replace("{sphere}", spName.toLowerCase()), g) + (ev.sub ? "\n\n" + ev.sub : "");
    const opts = ev.choices.map((c) => genderize(c.label, g));
    const codes = ev.choices.map((c) => c.code);
    return sendTestPoll(api, chatId, user, qText, opts, { testId: "values", phase: "evidence", eIdx: t.eIdx, codes });
  }
}

// ---------- SECONDARY BENEFITS ----------
async function renderBenefitStep(api, chatId, user, msgId) {
  const t = user.activeTest;
  const g = user.gender || "f";
  const B = CONTENT.benefit;

  if (t.phase === "sphere") {
    const rows = B.spheres.map((s, i) => [btn(s.name + (s.desc ? " — " + s.desc : ""), "bf:sp:" + i)]);
    return editOrSend(api, chatId, msgId, "ШАГ 1 · ВЫБОР СФЕРЫ\n\n<b>Какого результата ты хочешь достичь?</b>\n\nСначала выбери одну конкретную сферу. Жилье и деньги здесь разделены: это разные запросы.", ikb(rows));
  }
  if (t.phase === "goal") {
    const sp = B.spheres[t.sphereIdx] || B.spheres[0];
    const rows = sp.goals.map((gl, i) => [btn(gl, "bf:gl:" + i)]);
    rows.push([btn("✍️ Сформулировать свой результат", "bf:gl_custom")]);
    return editOrSend(api, chatId, msgId, "ШАГ 2 · КОНКРЕТНЫЙ РЕЗУЛЬТАТ\n\n<b>Что именно ты хочешь?</b>\n\nНе объясняй пока причины. Назови сам результат.\n\nВыбери один конкретный результат или сформулируй свой.", ikb(rows));
  }
  if (t.phase === "needs") {
    const sel = t.needs || [];
    const rows = B.needs.map((n) => [btn((sel.includes(n.id) ? "🟢 " : "⚪ ") + n.name + " — " + n.desc, "bf:need:" + n.id)]);
    if (sel.length >= 1) rows.push([btn("Продолжить →", "bf:need_go")]);
    const txt = "ШАГ 3 · СМЫСЛ ЖЕЛАНИЯ\n\n<b>Что даст тебе этот результат?</b>\n\nОдно желание может закрывать сразу несколько важных запросов. Выбирай только свои.\n\nПредставь, что желаемое уже стало реальностью. Что изменилось бы для тебя благодаря этому? Выбери все пункты, которые действительно имеют значение." + (sel.length ? "\n\nОтмечено: " + sel.length : "");
    return editOrSend(api, chatId, msgId, txt, ikb(rows));
  }
  if (t.phase === "primary") {
    const selected = t.primary || [];
    const rows = B.needs.filter((n) => !(t.needs && t.needs.length) || t.needs.includes(n.id)).map((n) => {
      const on = selected.includes(n.id);
      return [btn((on ? "🟢 " : "⚪ ") + n.name, "bf:nd:" + n.id)];
    });
    if (selected.length >= 1) {
      rows.push([btn("Продолжить (" + selected.length + "/3) →", "bf:nd_go")]);
    }
    const txt = "ШАГ 4 · ВАЖНЫЕ СОСТАВЛЯЮЩИЕ\n\n<b>Какие составляющие для тебя важнее всего?</b>\n\nМожно отметить до трех. Одно желание может объединять несколько важных запросов.\n\nКакие из выбранных запросов для тебя наиболее важны? Отметь не больше трех. Они могут быть одинаково значимыми.\n\nВыбрано: " + selected.length + " из 3";
    return editOrSend(api, chatId, msgId, txt, ikb(rows));
  }
  if (t.phase === "questions") {
    if (t.qIdx >= t.qQueue.length) {
      const res = scoreBenefit(t, g);
      saveResult(user, "benefit", {
        point: "Точка А",
        title: "Вторичные выгоды",
        lead: res.lead,
        strong: res.strong,
        attention: res.attention,
        full: cleanScores(res.full),
        raw: res
      });
      markStepDone(user, "benefit");
      user.navResult = "benefit";
      user.activeTest = null;
      return sendLongResult(api, chatId, msgId, "✦ Итог: Вторичные выгоды\n\n" + cleanScores(res.full) + "\n\nСохранено в твоем Дневнике.", ikb([[btn("Дальше по пути →", "st:next")]]), user);
    }
    const q = t.qQueue[t.qIdx];
    const qText = "Вторичные выгоды · Вопрос " + (t.qIdx + 1) + " из " + t.qQueue.length + "\n\n" + genderize(q.q, g);
    const opts = [genderize(q.a, g), genderize(q.b, g)];
    if (opts.some((o) => o.length > 100) || qText.length > 300) {
      // Длинные варианты не помещаются в опрос Telegram (до 100 знаков) — кнопки с полным текстом.
      await clearActivePoll(api, chatId, user);
      return editOrSend(api, chatId, msgId, qText, ikb(opts.map((o, k) => [btn(o, "bf:a:" + t.qIdx + ":" + (k === 0 ? "a" : "b"))])));
    }
    return sendTestPoll(api, chatId, user, qText, opts, { testId: "benefit", phase: "questions", qIdx: t.qIdx, sides: ["a", "b"] });
  }
}

// ---------- WISH SKY ----------
async function renderWishGoals(api, chatId, user, msgId) {
  const t = user.activeTest;
  if (t && (t.phase === "check" || t.phase === "review")) return renderWishCheck(api, chatId, user, msgId);
  if (t && t.phase === "quantum") {
    user.awaitingInput = { type: "wish_quantum" };
    return editOrSend(api, chatId, msgId, "<b>ТОЧКА Б · ПОСЛЕДНЕЕ ЖЕЛАНИЕ</b>\n<b>Квантовое желание</b>\n\n" + genderize("Масштабное, самое заветное — то, о чем ты {мечтал|мечтала} давно. Напиши его.\n\nЯ хочу...", user.gender || "f"), null);
  }
  const g = user.gender || "f";
  const wr = (user.results.wheel_real && user.results.wheel_real.raw) || {};
  const monthIds = wr.monthIds || [];
  const chips = [];
  // Как в wish.js живой игры: для каждой сферы «улучшить в течение месяца» — два пункта с самыми низкими оценками.
  for (const sid of monthIds) {
    const sp = CONTENT.wish.spheres.find((x) => x.id === sid);
    const ks = (CONTENT.wish.criteria || {})[sid] || [];
    const data = (wr.spheres || []).find((x) => x && x.id === sid) || {};
    const ratings = Array.isArray(data.ratings) ? data.ratings : [];
    let crit = ratings.map((v, j) => ({ j, v: Number(v) })).filter((x) => ks[x.j]).sort((x, y) => x.v - y.v).slice(0, 2).map((x) => ks[x.j]);
    if (!crit.length && sp) crit = [sp.name];
    for (const c of crit) chips.push({ text: c, sphere: sp ? sp.name : sid });
  }
  t.chips = chips.slice(0, 6);
  const rows = t.chips.map((c, i) => {
    const on = t.selected.includes(c.text);
    return [btn((on ? "🟢 " : "⚪ ") + c.text, "ws:ch:" + i)];
  });
  rows.push([btn("Загадать другое желание", "ws:custom")]);
  if (t.selected.length >= 1) {
    rows.push([btn("Дальше: квантовое желание →", "ws:to_quantum")]);
  }
  const chosenTxt = t.selected.length ? "\n\nВыбрано (" + t.selected.length + "/3):\n" + t.selected.map((x, i) => (i + 1) + ". " + x).join("\n") : "";
  return editOrSend(api, chatId, msgId, "<b>СКОРО НАСТУПИТ НОЧЬ</b>\n\n" + CONTENT.wish.nightIntro + "\n\n" + genderize(t.chips.length ? CONTENT.wish.monthIntro : CONTENT.wish.noMonthIntro, g) + chosenTxt, ikb(rows));
}

// ---------- WISH CHECK (как в wish.js живой игры: проверка каждого желания после квантового) ----------
const WISH_CHECK_Q = [
  { k: "steps", t: "Что ты уже {сделал|сделала}, чтобы приблизиться к этому?", o: [["0", "Пока только думаю и мечтаю"], ["1", "{Узнавал|Узнавала}, {искал|искала} информацию"], ["2", "{Пробовал|Пробовала} один-два раза"], ["3", "Делаю шаги регулярно"]] },
  { k: "why", t: "Почему этого пока нет? Выбери главное", o: [["skill", "Нет навыка, не знаю как"], ["money", "Не хватает денег"], ["time", "Не хватает времени и сил"], ["env", "Окружение не поддерживает"], ["circ", "Обстоятельства не позволяют"], ["duty", "Сдерживают обязательства"], ["fear", "Страшно начать"], ["fail", "Делаю, но пока не получается"], ["start", "Ничего не мешает, просто еще не {начал|начала}"]] },
  { k: "give", t: "Что ты реально {готов|готова} отдать ради этого?", o: [["time", "Время и силы каждый день"], ["money", "Деньги"], ["comfort", "Привычный комфорт"], ["all", "Все это, если понадобится"], ["none", "Пока ничего, хочу, чтобы сложилось само"]] }
];
function wishStarState(a) {
  const st = Number(a.steps) || 0, ready = a.give && a.give !== "none";
  if (ready && st >= 1) return { k: "burn", n: "Звезда горит", t: "Ты уже {делал|делала} шаги и {готов|готова} вкладываться. Это желание может стать целью." };
  if (ready) return { k: "flick", n: "Звезда мерцает", t: "Готовность есть, а первых шагов еще не было. Трекер как раз для них." };
  if (st >= 1) return { k: "flick", n: "Звезда мерцает", t: "Шаги уже были, но отдавать ради этого сейчас ничего не хочется. Так тоже бывает." };
  return { k: "far", n: "Далекая звезда", t: "Пока это мечта: шагов еще не было, и вкладываться сейчас не хочется. Пусть светит издалека." };
}
function wishSupportPoint(user) {
  const bg = user.results && user.results.bg16 && user.results.bg16.raw;
  const id = bg && bg.topLeadCode;
  if (!id) return null;
  const map = { NT: "Со мной все в порядке", RZ: "Доверие к жизни", ZH: "Автор своей жизни", SR: "Безопасность", ZS: "Моя ценность не зависит от заслуг", TI: "Могу договариваться" };
  const position = map[id] || "Есть силы и опора";
  const line = position === "Автор своей жизни" ? "Ты можешь влиять на путь через собственные решения и посильные действия."
    : position === "Доверие к жизни" ? "Можно двигаться шаг за шагом, даже если пока не виден весь маршрут."
    : position === "Безопасность" ? "Сначала найди то, что возвращает тебе опору, и уже из нее выбирай следующий шаг."
    : position === "Могу договариваться" ? "Твои желания могут становиться предметом ясного разговора и взаимных решений."
    : position === "Моя ценность не зависит от заслуг" ? "Тебе не нужно заслуживать право хотеть и выбирать важное."
    : "Ты можешь опираться на себя и на то, что помогает тебе двигаться.";
  return { position, line };
}
async function renderWishCheck(api, chatId, user, msgId) {
  const t = user.activeTest;
  const g = user.gender || "f";
  const goals = user.wishes.goals || [];
  const c = t.check || (t.check = { i: 0, q: 0, ans: {} });
  if (t.phase === "review") {
    const lines = goals.map((x, i) => (i + 1) + ". " + x);
    const paused = goals.filter((_, i) => (c.ans[i] || {}).decision === "pause");
    const txt = "<b>ТОЧКА Б · ТВОЙ ВЫБОР</b>\n<b>Твое квантовое желание</b>\n\n" + lines.join("\n") + "\n\n✦ Квантовое желание\n" + (user.wishes.quantum || "") +
      (paused.length ? "\n\nНа паузе: " + paused.join(" · ") : "") +
      "\n\nПроверь три целевых желания и квантовое желание. Если нужно, измени формулировку карандашом.";
    const rows = goals.map((x, i) => [btn("✎ " + (i + 1) + ". " + x.slice(0, 50), "ws:ed:" + i)]);
    rows.push([btn("✎ Квантовое желание", "ws:ed:q")]);
    rows.push([btn("Подтвердить выбор →", "ws:confirm")]);
    return editOrSend(api, chatId, msgId, txt, ikb(rows));
  }
  const i = c.i;
  const a = c.ans[i] || (c.ans[i] = {});
  const head = "Проверка желания " + (i + 1) + " из " + goals.length + "\n«" + (goals[i] || "") + "»";
  if (c.q < WISH_CHECK_Q.length) {
    const Q = WISH_CHECK_Q[c.q];
    const rows = Q.o.map((o, k) => [btn(genderize(o[1], g), "ws:cq:" + i + ":" + c.q + ":" + k)]);
    return editOrSend(api, chatId, msgId, head + "\n\n" + genderize(Q.t, g), ikb(rows));
  }
  const S = wishStarState(a), ready = a.give && a.give !== "none";
  const sp = wishSupportPoint(user);
  const txt = head + "\n\n<b>" + S.n + "</b>\n" + genderize(S.t, g) +
    (sp ? "\n\nТвоя точка опоры — «" + sp.position + "». " + genderize(sp.line, g) : "") +
    "\n\n" + (ready ? "Если берешь его в трекер, каждый день будет одно маленькое целевое действие." : "Можно поставить его на паузу до лучших времен и вернуться к нему, когда захочется.");
  return editOrSend(api, chatId, msgId, txt, ikb([[btn("Беру в трекер", "ws:dec:" + i + ":track")], [btn("Пусть пока постоит на паузе", "ws:dec:" + i + ":pause")]]));
}
function finishWish(user) {
  const t = user.activeTest || {};
  const c = t.check || { ans: {} };
  const goals = user.wishes.goals || [];
  const check = goals.map((x, i) => { const a = c.ans[i] || {}; return { text: x, steps: a.steps, why: a.why, give: a.give, star: wishStarState(a).k, decision: a.decision || "track" }; });
  saveResult(user, "wish", {
    point: "Точка Б",
    title: "Небо желаний",
    lead: "Квантовое желание: «" + user.wishes.quantum + "»",
    strong: "Цели на месяц: " + goals.join(" · "),
    attention: "Эти 3 цели и квантовое желание переходят в твои 12 недель.",
    full: "Квантовое желание: «" + user.wishes.quantum + "»\n\nЦели на месяц:\n" + goals.map((x, i) => (i + 1) + ". " + x + (check[i].decision === "pause" ? " (на паузе)" : "")).join("\n"),
    raw: { check }
  });
  markStepDone(user, "wish");
  user.activeTest = null;
}

// ---------- AFTER SKY (5 LAYERS) ----------
async function renderAfterSky(api, chatId, user, msgId) {
  const t = user.activeTest;
  const g = user.gender || "f";
  const layers = CONTENT.intro.afterSkyLayers;
  const l = layers[t.idx];
  const isLast = t.idx >= layers.length - 1;
  const extra = [];
  if (t.idx === 0 && user.results.bg16) extra.push("Твой сигнал: " + cleanScores(user.results.bg16.lead));
  if (t.idx === 1 && user.results.betray) extra.push("Твой сигнал: " + cleanScores(user.results.betray.lead));
  if (t.idx === 2 && user.results.values) extra.push("Твой сигнал: " + cleanScores(user.results.values.lead));
  const txt = [
    "Твоя карта пути · Открытие " + (t.idx + 1) + " из " + layers.length,
    "",
    l.title,
    genderize(l.text, g),
    extra.length ? "\n" + extra.join("\n") : ""
  ].filter(Boolean).join("\n");
  return editOrSend(api, chatId, msgId, txt, ikb([[btn(isLast ? "Открыть персональный разбор →" : "Следующий слой →", isLast ? "as:done" : "as:next")]]));
}

// ---------- STAGE 2: 12 WEEKS OF ALCHEMIST ----------
async function showStage2BranchPick(api, chatId, user, msgId) {
  const g = user.gender || "f";
  const s2 = CONTENT.stage2;
  const lines = s2.branches.map((b, i) => (i + 1) + ". " + b.name + " — " + b.subtitle);
  const rows = s2.branches.map((b) => [btn("✦ " + b.name, "s2:br:" + b.id)]);
  return editOrSend(api, chatId, msgId, "<b>✦ " + escHtml(noYo(s2.title).toUpperCase()) + "</b>\n\n" + genderize(s2.intro, g) + "\n\n" + lines.join("\n"), ikb(rows));
}

async function showStage2Current(api, chatId, user, msgId) {
  const s2 = user.stage2;
  const g = user.gender || "f";
  if (!s2.branchId) return showStage2BranchPick(api, chatId, user, msgId);
  const branch = CONTENT.stage2.branches.find((b) => b.id === s2.branchId) || CONTENT.stage2.branches[0];

  if (user.activeTest && user.activeTest.id === "retest") {
    return renderRetestWheel(api, chatId, user, msgId);
  }

  // Weekend days: dayIndex 5 = Saturday, 6 = Sunday
  if (s2.dayIndex === 5) {
    const sat = CONTENT.stage2.weekend.saturday;
    user.awaitingInput = { type: "s2_gratitude" };
    return editOrSend(api, chatId, msgId,
      "Цикл " + s2.cycle + "/3 · Неделя " + s2.week + "/4 · Суббота\n\n" + sat.title + "\n\n" + genderize(sat.text, g) + "\n\nНапиши благодарность сообщением или нажми кнопку ниже:",
      ikb([[btn("Зафиксировать субботу →", "s2:wk_sat")]])
    );
  }
  if (s2.dayIndex === 6) {
    const sun = CONTENT.stage2.weekend.sunday;
    const weekDone = s2.completedDays.filter((d) => d.cycle === s2.cycle && d.week === s2.week).length;
    user.awaitingInput = { type: "s2_checkin" };
    return editOrSend(api, chatId, msgId,
      "Цикл " + s2.cycle + "/3 · Неделя " + s2.week + "/4 · Воскресенье\n\n" + sun.title +
      "\nНа этой неделе засчитано шагов: " + weekDone + " из 5 (без оценок — просто факт).\n\n" +
      genderize(sun.text, g),
      ikb([[btn("Завершить неделю " + s2.week + " →", "s2:wk_sun")]])
    );
  }

  const weekObj = branch.weeks[(s2.week - 1) % branch.weeks.length];
  const dayObj = weekObj.days[s2.dayIndex];
  const txt = [
    "<b>✦ 12 НЕДЕЛЬ АЛХИМИКА · ВЕТКА «" + escHtml(noYo(branch.name).toUpperCase()) + "»</b>",
    "Цикл " + s2.cycle + " из 3 · Неделя " + s2.week + " из 4 · День " + (s2.dayIndex + 1) + " из 5",
    "Тема недели: " + weekObj.theme,
    "",
    "Задание дня: «" + dayObj.title + "»",
    "Формула: Выбираю — Делаю — Сделано (любой уровень дает одинаковый зачет):",
    "",
    "1. Минимум: " + genderize(dayObj.min, g),
    "2. Спокойно: " + genderize(dayObj.calm, g),
    "3. Смело: " + genderize(dayObj.bold, g)
  ].join("\n");
  return editOrSend(api, chatId, msgId, txt, ikb([
    [btn("Выбираю: Минимум", "s2:pick:min"), btn("Выбираю: Спокойно", "s2:pick:calm")],
    [btn("Выбираю: Смело", "s2:pick:bold")],
    [btn("Не сегодня (пауза)", "s2:skip")]
  ]));
}

async function renderRetestWheel(api, chatId, user, msgId) {
  const t = user.activeTest;
  const spheres = CONTENT.wheel.spheres;
  if (t.idx >= spheres.length) {
    const init = (user.results.wheel_init && user.results.wheel_init.raw) || [];
    const lines = spheres.map((s, i) => {
      const before = init[i] != null ? init[i] : "—";
      const after = t.scores[i];
      return "• " + s.name + ": было " + before + "/10 → стало " + after + "/10";
    });
    const cycleNum = user.stage2.cycle;
    user.stage2.retestHistory.push({ cycle: cycleNum, wheel: t.scores, at: Date.now() });
    saveResult(user, "retest_" + cycleNum, {
      point: "Этап 2 · 12 недель",
      title: "Было и стало · Цикл " + cycleNum,
      lead: "Замер после 4 недель сохранен",
      strong: "Сравнение по 8 сферам без оценок — просто видимый сдвиг пути.",
      attention: "Выбери фокус на следующий 4-недельный цикл.",
      full: lines.join("\n"),
      raw: t.scores
    });
    user.activeTest = null;
    const retestChart = {
      title: "Было и стало · Цикл " + cycleNum,
      labels: wheelLabels(),
      series: [
        { name: "Точка А (в начале)", color: "#f6c768", values: spheres.map((_, i) => (init[i] != null ? init[i] : 0)) },
        { name: "Цикл " + cycleNum, color: "#8ab8ff", values: t.scores.slice() }
      ]
    };
    if (user.stage2.cycle < 3) {
      user.stage2.cycle += 1;
      user.stage2.week = 1;
      user.stage2.dayIndex = 0;
      return sendWheelChart(api, chatId, retestChart,
        "<b>✦ БЫЛО И СТАЛО · ЦИКЛ " + cycleNum + " ЗАВЕРШЕН!</b>\n\n" + lines.join("\n") + "\n\nВпереди Цикл " + user.stage2.cycle + " из 3. Можешь оставить ту же ветку или выбрать новую.",
        ikb([[btn("Начать цикл " + user.stage2.cycle + " →", "s2:next_day")], [btn("Сменить ветку", "s2:change_branch")]])
      );
    } else {
      user.stage2.cycle = 1;
      user.stage2.week = 1;
      user.stage2.dayIndex = 0;
      return sendWheelChart(api, chatId, retestChart,
        "<b>✦ ПОЗДРАВЛЯЮ! ВСЕ 12 НЕДЕЛЬ (3 ЦИКЛА) ПРОЙДЕНЫ!</b>\n\n" + lines.join("\n") + "\n\nТвоя личная карта сохранена в твоем Дневнике. Можешь начать новый цикл в любой момент.",
        ikb([[btn("Начать новый круг 12 недель →", "s2:change_branch")]])
      );
    }
  }
  const s = spheres[t.idx];
  const r1 = [0, 1, 2, 3, 4, 5].map((n) => btn(String(n), "rt:" + t.idx + ":" + n));
  const r2 = [6, 7, 8, 9, 10].map((n) => btn(String(n), "rt:" + t.idx + ":" + n));
  return editOrSend(api, chatId, msgId, "Повторное Колесо (4 недели) · Сфера " + (t.idx + 1) + " из 8\n\n" + s.name + "\nОцени сферу сейчас (0–10):", ikb([r1, r2]));
}

// ---------- КНИГА «АРХИТЕКТУРА ЛИЧНОСТИ» ----------

const BOOK_TOC_PER_PAGE = 8;

function bookData() {
  return CONTENT.book || { title: "Архитектура личности", author: "Майя Явь", chapters: [] };
}

function bookParaText(p) {
  if (typeof p === "string") return p;
  return p.h.startsWith("✦") ? p.h : "✦ " + p.h;
}

function bookBottomRow() {
  return [btn("📄 Полная книга (PDF)", "book:pdf"), btn("✕ Закрыть", "overlay:close")];
}

// Куда ведет «назад»/«дальше» с края главы: на соседнюю главу
function bookPrevTarget(chIdx, pgIdx) {
  const chs = bookData().chapters;
  if (pgIdx > 0) return "book:ch:" + chIdx + ":" + (pgIdx - 1);
  if (chIdx > 0) return "book:ch:" + (chIdx - 1) + ":" + (chs[chIdx - 1].pages.length - 1);
  return null;
}

function bookNextTarget(chIdx, pgIdx) {
  const chs = bookData().chapters;
  if (pgIdx < chs[chIdx].pages.length - 1) return "book:ch:" + chIdx + ":" + (pgIdx + 1);
  if (chIdx < chs.length - 1) return "book:ch:" + (chIdx + 1) + ":0";
  return null;
}

async function showBookToc(api, chatId, msgId, tocPage = 0) {
  const b = bookData();
  const chs = b.chapters;
  const totalPages = Math.max(1, Math.ceil(chs.length / BOOK_TOC_PER_PAGE));
  const tp = Math.min(Math.max(0, tocPage), totalPages - 1);
  const from = tp * BOOK_TOC_PER_PAGE;
  const slice = chs.slice(from, from + BOOK_TOC_PER_PAGE);
  const lines = tp === 0
    ? [
        "<b>📖 Книга «Архитектура личности»</b>",
        b.author,
        "",
        "Здесь собрана вся основа игры. Ты можешь читать ее целиком или по отдельным главам в любой момент, когда удобно, чтобы лучше понять, как все устроено.",
        "",
        "Выбери главу ниже:"
      ]
    : ["<b>📖 Книга «Архитектура личности»</b>", "", "Главы · часть " + (tp + 1) + " из " + totalPages + ". Выбери главу ниже:"];
  const rows = slice.map((ch, i) => [btn((from + i + 1) + ". " + ch.title, "book:ch:" + (from + i) + ":0")]);
  if (totalPages > 1) {
    const nav = [];
    if (tp > 0) nav.push(btn("← Предыдущие главы", "book:toc:" + (tp - 1)));
    if (tp < totalPages - 1) nav.push(btn("Следующие главы →", "book:toc:" + (tp + 1)));
    if (nav.length) rows.push(nav);
  }
  rows.push([btn("📄 Открыть полную книгу (PDF)", "book:pdf")]);
  rows.push([btn("✕ Закрыть", "overlay:close")]);
  return editOrSend(api, chatId, msgId, lines.join("\n").slice(0, 3900), ikb(rows));
}

async function showBookPage(api, chatId, msgId, chIdx, pgIdx) {
  const b = bookData();
  const chs = b.chapters;
  if (!chs.length) return showBookToc(api, chatId, msgId, 0);
  chIdx = Math.min(Math.max(0, chIdx), chs.length - 1);
  const ch = chs[chIdx];
  pgIdx = Math.min(Math.max(0, pgIdx), ch.pages.length - 1);
  const page = ch.pages[pgIdx] || [];
  const head = ["📖 Глава " + (chIdx + 1) + " из " + chs.length + " · стр. " + (pgIdx + 1) + "/" + ch.pages.length, ch.title];
  if (ch.subtitle && pgIdx === 0) head.push(ch.subtitle);
  const body = page.map(bookParaText).join("\n\n");
  const text = (head.join("\n") + "\n\n" + body).slice(0, 4000);
  const nav = [];
  const prev = bookPrevTarget(chIdx, pgIdx);
  const next = bookNextTarget(chIdx, pgIdx);
  nav.push(prev ? btn("← Назад", prev) : btn("· · ·", "book:noop"));
  nav.push(btn("К списку глав", "book:toc"));
  nav.push(next ? btn("Дальше →", next) : btn("· · ·", "book:noop"));
  return editOrSend(api, chatId, msgId, text, ikb([nav, bookBottomRow()]));
}

async function sendBookPdf(api, chatId) {
  const b = bookData();
  const caption = "📖 " + b.title + " · " + b.author + " (" + (b.pdfPages || 54) + " стр.)";
  const markup = ikb([[btn("✕ Закрыть", "overlay:close")]]);
  if (typeof api.sendDocument === "function") {
    return api.sendDocument(chatId, mediaPath("arhitektura_lichnosti.pdf"), caption, { reply_markup: markup });
  }
  return api.sendMessage(chatId, caption, { reply_markup: markup });
}

// Возврат из книги ровно туда, где игрок остановился: без перезапуска начатого теста или инициации
async function returnFromBook(api, chatId, user) {
  const g = user.gender || "f";
  if (user.awaitingInput && user.awaitingInput.type === "init_birth_fix") {
    return api.sendMessage(chatId, BIRTH_FIX_PROMPT);
  }
  if (!user.stage2.active) {
    const step = STAGE1_STEPS[user.stepIndex];
    const aw = user.awaitingInput;
    if (step && step.id === "init" && aw && aw.type === "init_birth") {
      return api.sendMessage(chatId, (user.name ? "Приятно познакомиться, " + user.name + "!\n" : "") + "Напиши свою дату рождения — в любом удобном виде (например, 15.05.1990 или 15051990).\n\nТвои данные никуда не передаются: дата нужна только внутри игры для личного расчета.");
    }
    if (step && step.id === "init" && aw && aw.type === "init_gender") {
      return api.sendMessage(chatId, "И последний штрих инициации — выбери обращение (М или Ж):", {
        reply_markup: ikb([[btn("М ♂", "init:g:m"), btn("Ж ♀", "init:g:f")]])
      });
    }
    const t = user.activeTest;
    if (step && t && (t.id === step.id || (t.id === "fate" && step.id === "cards"))) {
      const has = (a) => Array.isArray(a) && a.length > 0;
      switch (t.id) {
        case "fate":
          if (t.id === "fate") return sendFateQuestion(api, chatId, user, user.gender || "f", store);
          break;
        case "strategy":
          if (t.started || (t.idx || 0) > 0 || (user.activePoll && user.activePoll.testId === "strategy")) return renderStrategyQuestion(api, chatId, user, null);
          break;
        case "childhood":
          if ((t.idx || 0) > 0) return renderChildhoodQuestion(api, chatId, user, null);
          break;
        case "wheel_init":
          if ((t.idx || 0) > 0) return renderWheelInit(api, chatId, user, null);
          break;
        case "wheel_real":
          if ((t.sIdx || 0) > 0 || (t.qIdx || 0) > 0 || has(t.spheres) || has(t.curRatings) || (t.phase && t.phase !== "q"))
            return renderWheelReality(api, chatId, user, null);
          break;
        case "dialog":
          if ((t.idx || 0) > 0) return renderDialogTurn(api, chatId, user, null);
          break;
        case "bg16":
          if ((t.idx || 0) > 0 || (t.phase && t.phase !== "q")) return renderBg16(api, chatId, user, null);
          break;
        case "betray":
          if ((t.idx || 0) > 0) return renderBetrayQuestion(api, chatId, user, null);
          break;
        case "values":
          if (t.started || (t.sphereIdx || 0) > 0 || (t.phase && t.phase !== "sphere")) return renderValuesStep(api, chatId, user, null);
          break;
        case "benefit":
          if (t.started || (t.sphereIdx || 0) > 0 || (t.phase && t.phase !== "sphere")) return renderBenefitStep(api, chatId, user, null);
          break;
        case "wish":
          if (has(t.selected) || (t.phase && t.phase !== "goals") || (aw && aw.type === "wish_custom_goal"))
            return renderWishGoals(api, chatId, user, null);
          break;
        case "after_sky":
          if ((t.idx || 0) > 0) return renderAfterSky(api, chatId, user, null);
          break;
      }
    }
  }
  return showCurrentStep(api, chatId, user, null);
}

// ---------- MENU VIEWS ----------

// Дневник игрока: отметки пути человеческим языком + PDF.
async function showDiary(api, chatId, user) {
  const res = user.results || {};
  const lines = ["<b>✦ ТВОЙ ДНЕВНИК</b>", ""];
  const buttons = [];
  let n = 0;
  // 1. Имя и дата рождения, как только введены.
  if (user.name) {
    n++;
    lines.push(n + ". <b>ИМЯ</b> — " + escHtml(noYo(user.name)));
    if (user.birth) lines.push("    <b>ДАТА РОЖДЕНИЯ</b> — " + escHtml(user.birth));
  }
  // 2. Расшифровка по дате рождения и арканам, когда герой создан.
  if (res.hero) {
    n++;
    const lead = cleanScores(res.hero.lead || "");
    lines.push(n + ". <b>ТВОЙ ГЕРОЙ И АРКАНЫ</b>" + (lead ? " — " + escHtml(lead) : ""));
    buttons.push([btn("Открыть: расшифровка по дате и арканам", "diary:r:hero")]);
  }
  // 3. Выбранная дорога и дальше каждая отметка по порядку пути.
  const order = STAGE1_STEPS.map((st) => st.id).concat(Object.keys(res).filter((k) => !STAGE1_STEPS.some((st) => st.id === k)));
  for (const id of order) {
    if (id === "hero" || !res[id]) continue;
    const item = res[id];
    n++;
    const lead = cleanScores(item.lead || "");
    const title = id === "cards" ? "ВЫБРАННАЯ ДОРОГА" : noYo(item.title || id).toUpperCase();
    lines.push(n + ". <b>" + escHtml(title) + "</b>" + (lead ? " — " + escHtml(lead) : ""));
    buttons.push([btn("Открыть: " + (id === "cards" ? "выбранная дорога" : item.title || id), "diary:r:" + id)]);
  }
  if (!n) lines.push("Дневник пока пуст. Первая отметка появится, как только ты начнешь путь.");
  const doneCount = MANDATORY_RESULT_IDS.filter((id) => Boolean(res[id])).length;
  if (doneCount === MANDATORY_RESULT_IDS.length) buttons.push([btn("Твой персональный разбор", "diary:synth")]);
  if (user.birth) buttons.push([btn("📄 Скачать PDF Дневника", "diary:pdf")]);
  buttons.push([btn("✕ Закрыть", "overlay:close")]);
  return api.sendMessage(chatId, lines.join("\n").slice(0, 3900), { reply_markup: ikb(buttons) });
}

async function showResultsTable(api, chatId, user, msgId = null) {
  const entries = Object.values(user.results || {});
  if (!entries.length) {
    return editOrSend(api, chatId, msgId, "Моя таблица результатов\n\nЗдесь автоматически будут собираться расшифровки всех пройденных блоков по порядку пути. Начни игру, чтобы открыть первую запись.", ikb([[btn("Продолжить путь →", "st:next")]]));
  }
  const groups = ["Точка 0", "Точка А", "Точка Б", "Этап 2 · 12 недель"];
  const lines = ["<b>✦ МОЯ ТАБЛИЦА РЕЗУЛЬТАТОВ</b>", ""];
  const buttons = [];
  for (const grp of groups) {
    const list = entries.filter((e) => e.point === grp);
    if (!list.length) continue;
    lines.push("— " + grp + " —");
    for (const item of list) {
      lines.push("• " + item.title + ": " + cleanScores(item.lead));
      if (cleanScores(item.strong)) lines.push("  Сильные стороны: " + cleanScores(item.strong).slice(0, 130));
      if (cleanScores(item.attention)) lines.push("  Внимание: " + cleanScores(item.attention).slice(0, 130));
      buttons.push([btn("Полная расшифровка: " + item.title, "tbl:" + item.id)]);
    }
    lines.push("");
  }
  const doneCount = MANDATORY_RESULT_IDS.filter((id) => Boolean(user.results[id])).length;
  const open = doneCount === MANDATORY_RESULT_IDS.length;
  buttons.push([btn(open ? "🔓 Твой персональный разбор" : "🔒 Персональный разбор (" + doneCount + "/" + MANDATORY_RESULT_IDS.length + ")", open ? "tbl:synth" : "tbl:locked")]);
  return editOrSend(api, chatId, msgId, lines.join("\n").slice(0, 3900), ikb(buttons));
}

async function showWishesMenu(api, chatId, user) {
  const w = user.wishes || {};
  const lines = ["<b>✦ МОЕ ЖЕЛАНИЕ И ЦЕЛИ</b>", ""];
  lines.push("Квантовое желание: " + (w.quantum ? "«" + w.quantum + "»" : "откроется на шаге «Небо желаний»"));
  lines.push("");
  if (w.goals && w.goals.length) {
    lines.push("Цели ближайшего пути:");
    w.goals.forEach((g, i) => lines.push((i + 1) + ". " + g));
  } else {
    lines.push("Цели пока не выбраны — они появятся на шаге «Небо желаний».");
  }
  return api.sendMessage(chatId, lines.join("\n"), { reply_markup: ikb([[btn("✕ Закрыть", "overlay:close")]]) });
}

async function showProgressMenu(api, chatId, user) {
  const s1Done = Math.min(user.completedSteps.length, STAGE1_STEPS.length);
  const s2 = user.stage2;
  const branch = CONTENT.stage2.branches.find((b) => b.id === s2.branchId);
  const lines = [
    "<b>✦ ТВОЙ ЛИЧНЫЙ ПРОГРЕСС</b>",
    "",
    "Этап 1 (Путь современного Алхимика): " + s1Done + " из " + STAGE1_STEPS.length + " шагов",
    "Записей в таблице результатов: " + Object.keys(user.results || {}).length,
    ""
  ];
  if (s2.active) {
    lines.push("Этап 2 (12 недель Алхимика): активен");
    lines.push("• Ветка: " + (branch ? branch.name : "выбирается"));
    lines.push("• Цикл: " + s2.cycle + " из 3 · Неделя: " + s2.week + " из 4");
    lines.push("• Засчитано шагов: " + s2.totalStepsDone);
    lines.push("• Благодарностей: " + s2.gratitudes.length + " · Итогов недели: " + s2.weeklyCheckins.length);
  } else {
    lines.push("Этап 2 (12 недель Алхимика): откроется после прохождения Этапа 1.");
  }
  return api.sendMessage(chatId, lines.join("\n"), { reply_markup: ikb([[btn("✕ Закрыть", "overlay:close")]]) });
}

// ---------- MAIN UPDATE HANDLER ----------


// ---------- НАВИГАЦИЯ «ШАГ НАЗАД» ----------
// После каждого действия запоминаем экран, на котором оказался игрок.
// /back возвращает предыдущий экран из этой истории, а не перезапускает шаг с начала.
const NAV_LIMIT = 40;

function navSnapshot(user) {
  const step = STAGE1_STEPS[user.stepIndex];
  const t = user.activeTest;
  const snap = {
    stepIndex: user.stepIndex,
    activeTest: t ? structuredClone(t) : null,
    awaitingInput: user.awaitingInput ? structuredClone(user.awaitingInput) : null,
    view: user.navView || null,
    stage2: user.stage2 ? { active: !!user.stage2.active, day: user.stage2.day, week: user.stage2.week, dayIndex: user.stage2.dayIndex, cycle: user.stage2.cycle } : null,
    result: null,
    elder: false
  };
  if (!t && user.navResult && step && STAGE1_STEPS[user.stepIndex - 1] && STAGE1_STEPS[user.stepIndex - 1].id === user.navResult) {
    snap.result = user.navResult;
  }
  if (t && t.id === "strategy" && t.elderShown && (t.idx || 0) >= CONTENT.strategy.questions.length) snap.elder = true;
  return snap;
}

function navKey(s) {
  return JSON.stringify(s);
}

async function recordNav(userId, store) {
  const user = await store.get(userId);
  if (!user || !user.stepIndex && user.stepIndex !== 0) return;
  const snap = navSnapshot(user);
  const h = Array.isArray(user.navHistory) ? user.navHistory : [];
  if (h.length && navKey(h[h.length - 1]) === navKey(snap)) return;
  h.push(snap);
  while (h.length > NAV_LIMIT) h.shift();
  user.navHistory = h;
  await store.save(userId, user);
}

async function renderResultScreen(api, chatId, user, id) {
  const g = user.gender || "f";
  const r = (user.results || {})[id];
  if (!r) return false;
  const titles = {
    strategy: "Твоя стратегия выбора",
    childhood: "Истории одного детства",
    dialog: "Кто сейчас выбирает",
    bg16: "Ведущее фоновое состояние",
    betray: "Круг тени и опоры",
    values: "Система ценностей",
    benefit: "Вторичные выгоды"
  };
  if (titles[id]) {
    const txt = "✦ Итог: " + titles[id] + "\n\n" + cleanScores(id === "betray" ? betrayShortText(r) : r.full) + "\n\n" + (id === "betray" ? "Подробный разбор по каждой ситуации сохранен в твоем Дневнике." : "Сохранено в твоем Дневнике.");
    const nextText = id === "strategy" ? "Продолжить путь →" : "Дальше по пути →";
    await sendLongResult(api, chatId, null, txt, ikb([[btn(nextText, "st:next")]]), user);
    return true;
  }
  if (id === "wheel_init" && Array.isArray(r.raw)) {
    const lines = CONTENT.wheel.spheres.map((sp, i) => (i + 1) + ". " + sp.name + ": " + r.raw[i] + "/10");
    await sendWheelChart(api, chatId,
      { title: "Колесо жизненного баланса · по ощущениям", labels: wheelLabels(), series: [{ name: "По ощущениям", color: "#f6c768", values: r.raw.slice(0, 8) }] },
      "<b>✦ КОЛЕСО ПО ОЩУЩЕНИЯМ СОБРАНО</b>\n\n" + lines.join("\n") + "\n\nСохранено в твоем Дневнике.",
      ikb([[btn("Узнать, как на самом деле →", "st:next")]]), "Колесо жизненного баланса · по ощущениям");
    return true;
  }
  if (id === "wheel_real" && r.raw && Array.isArray(r.raw.spheres)) {
    const spheres = CONTENT.wheel.spheres;
    const initScores = Array.isArray((user.results.wheel_init || {}).raw) ? user.results.wheel_init.raw : [];
    const txt = [
      "✦ Итог: Колесо «как на самом деле»",
      "",
      cleanScores(r.full),
      "",
      r.strong,
      r.lead,
      "",
      "Сохранено в твоем Дневнике."
    ].join("\n");
    await sendWheelChart(api, chatId, {
      title: "Колесо баланса · ощущения и ответы",
      labels: wheelLabels(),
      series: [
        { name: "По ощущениям", color: "#f6c768", values: spheres.map((_, i) => (initScores[i] != null ? initScores[i] : 0)) },
        { name: "После вопросов", color: "#8ab8ff", values: spheres.map((sp2, i) => (r.raw.spheres[i] && r.raw.spheres[i].avg != null ? r.raw.spheres[i].avg : 0)) }
      ]
    }, txt, ikb([[btn("Дальше по пути →", "st:next")]]), "Колесо баланса · ощущения и ответы");
    return true;
  }
  return false;
}

async function restoreNav(api, chatId, user, snap) {
  user.stepIndex = snap.stepIndex;
  user.activeTest = snap.activeTest ? structuredClone(snap.activeTest) : null;
  user.awaitingInput = snap.awaitingInput ? structuredClone(snap.awaitingInput) : null;
  if (snap.stage2 && user.stage2) {
    user.stage2.active = snap.stage2.active;
    if (snap.stage2.day !== undefined) user.stage2.day = snap.stage2.day;
    if (snap.stage2.week !== undefined) user.stage2.week = snap.stage2.week;
    if (snap.stage2.dayIndex !== undefined) user.stage2.dayIndex = snap.stage2.dayIndex;
    if (snap.stage2.cycle !== undefined) user.stage2.cycle = snap.stage2.cycle;
  }
  user.navResult = snap.result || null;
  user.navView = snap.view || null;
  if (!snap.result && snap.view === "card_done" && user.card) {
    const g = user.gender || "f";
    const cards = CONTENT.intro.cards;
    const c = cards.find((x) => x.k === user.card) || cards[0];
    const byFate = !!(user.results.cards && String(user.results.cards.full || "").startsWith("Пусть выберет судьба"));
    await sendPhotoThenText(api, chatId, mediaPath("roads_intro.jpg"), chosenCardCaption(c, g, byFate), ikb([[btn("Дальше по пути →", "st:done_cards")]]));
    return;
  }
  if (!snap.result && snap.view === "cards_deck") {
    await sendCardsDeck(api, chatId, user, user.gender || "f");
    return;
  }
  if (snap.result) {
    if (await renderResultScreen(api, chatId, user, snap.result)) return;
  }
  if (snap.elder && user.activeTest) {
    user.activeTest.elderShown = false;
    return renderStrategyQuestion(api, chatId, user, null);
  }
  if (user.activeTest && user.activeTest.id) {
    const t = user.activeTest;
    switch (t.id) {
      case "strategy": t.started = true; return renderStrategyQuestion(api, chatId, user, null);
      case "childhood": return renderChildhoodQuestion(api, chatId, user, null);
      case "wheel_init": return renderWheelInit(api, chatId, user, null);
      case "wheel_real": return renderWheelReality(api, chatId, user, null);
      case "dialog": return renderDialogTurn(api, chatId, user, null);
      case "bg16": return renderBg16(api, chatId, user, null);
      case "betray": return renderBetrayQuestion(api, chatId, user, null);
      case "values": return renderValuesStep(api, chatId, user, null);
      case "benefit": return renderBenefitStep(api, chatId, user, null);
      case "wish": return renderWishGoals(api, chatId, user, null);
      case "after_sky": return renderAfterSky(api, chatId, user, null);
      case "fate": return sendFateQuestion(api, chatId, user, user.gender || "f");
    }
  }
  return showCurrentStep(api, chatId, user, null);
}

// Чистый чат как приложение: сообщения прошлого экрана удаляются при переходе на новый.
const SCREEN_SENDS = ["sendMessage", "sendPhoto", "sendVideo", "sendPoll", "sendDocument", "sendAudio", "sendVideoNote", "sendMediaGroup"];
function trackScreenApi(api, ids, docs = null) {
  const w = {};
  for (const k of Object.getOwnPropertyNames(Object.getPrototypeOf(api)).concat(Object.keys(api))) {
    if (typeof api[k] === "function") w[k] = api[k].bind(api);
    else w[k] = api[k];
  }
  for (const m of SCREEN_SENDS) {
    if (typeof api[m] !== "function") continue;
    w[m] = async (...args) => {
      const res = await api[m].apply(api, args);
      for (const r of Array.isArray(res) ? res : [res]) if (r && r.message_id) (m === "sendDocument" && docs ? docs : ids).push(r.message_id);
      return res;
    };
  }
  return w;
}
const OVERLAY_COMMANDS = /^\/(diary|results|book|wishes|progress|support|nudge)(@\w+)?(\s|$)|^(Дневник|Моя таблица результатов|Книга|Мое желание и цели|Прогресс|Поддержи|Сдвинь меня)$/;
function isOverlayUpdate(update) {
  if (update.message && typeof update.message.text === "string") return OVERLAY_COMMANDS.test(update.message.text.trim());
  const d = update.callback_query && update.callback_query.data;
  return typeof d === "string" && /^(overlay:close|book:|diary:|tbl:)/.test(d);
}
async function clearOverlayMessages(api, chatId, u) {
  for (const id of Array.isArray(u.overlayMsgIds) ? u.overlayMsgIds : []) {
    try { await api.deleteMessage(chatId, id); } catch (e) {}
  }
  u.overlayMsgIds = [];
  if (u.overlayInput) u.overlayInput = null;
}

function isInPlaceUpdate(update) {
  const d = update.callback_query && update.callback_query.data;
  return typeof d === "string" && (/^(res:slide:|res:noop|card:slide:|card:noop)/.test(d));
}

export async function handleUpdate(update, api, store) {
  const from0 = update.callback_query ? update.callback_query.from : update.poll_answer ? update.poll_answer.user : update.message && update.message.from;
  const newIds = [];
  const docIds = [];
  const inPlace = isInPlaceUpdate(update);
  const overlay = isOverlayUpdate(update);
  const chatId0 = (update.message && update.message.chat.id) || (update.callback_query && update.callback_query.message && update.callback_query.message.chat.id) || (from0 && from0.id);
  const cbData0 = (update.callback_query && update.callback_query.data) || "";
  // Внутри открытого меню (главы книги, PDF, подробности Дневника) прежние сообщения меню не стираем заранее:
  // глава правится на месте, а PDF добавляется рядом. Все они остаются в overlayMsgIds и закрываются вместе.
  const keepOverlay = /^(diary:pdf|book:pdf|book:noop|book:toc(:\d+)?|book:ch:\d+:\d+)$/.test(cbData0);
  const overlayBefore = [];
  if (from0 && from0.id && (overlay || !inPlace) && !keepOverlay) {
    // Новое меню заменяет прежнее; игровое действие или /start, /reset, /back закрывают открытое меню.
    try {
      const uo = await store.get(from0.id);
      if (uo && Array.isArray(uo.overlayMsgIds)) overlayBefore.push(...uo.overlayMsgIds);
      if (keepOverlay) {
        // ничего не удаляем
      } else if (uo && Array.isArray(uo.overlayMsgIds) && uo.overlayMsgIds.length) {
        await clearOverlayMessages(api, chatId0, uo);
        await store.save(from0.id, uo);
      }
    } catch (e) {}
  }
  if (overlay && update.callback_query && (cbData0 === "overlay:close" || cbData0 === "book:return")) {
    try { await api.answerCallbackQuery(update.callback_query.id); } catch (e) {}
    // Сообщение, на котором нажали «✕ Закрыть», удаляем всегда, даже если оно не записано в состоянии.
    const pressed = update.callback_query.message && update.callback_query.message.message_id;
    if (pressed && typeof api.deleteMessage === "function") { try { await api.deleteMessage(chatId0, pressed); } catch (e) {} }
    return;
  }
  // Сообщения игрока с именем и датой рождения: пробуем убрать из чата.
  if (update.message && update.message.text && from0 && from0.id && !/^\//.test(update.message.text.trim())) {
    try {
      const ub = await store.get(from0.id);
      const aw = ub && ub.awaitingInput && ub.awaitingInput.type;
      if ((aw === "init_name" || aw === "init_birth" || aw === "init_birth_fix") && typeof api.deleteMessage === "function") {
        try { await api.deleteMessage(update.message.chat.id, update.message.message_id); } catch (e) {}
      }
    } catch (e) {}
  }
  const rawApi = api;
  api = trackScreenApi(api, newIds, null);
  // Постоянная шапка игры сверху: не входит в screenMsgIds и не удаляется при смене экранов.
  if (update.message && /^\/start(@\w+)?(\s|$)/.test((update.message.text || "").trim()) && from0 && from0.id) {
    try {
      const uh = await store.get(from0.id);
      const raw = rawApi;
      if (uh && uh.headerMsgId && typeof raw.deleteMessage === "function") { try { await raw.deleteMessage(update.message.chat.id, uh.headerMsgId); } catch (e) {} }
      const hm = await raw.sendMessage(update.message.chat.id, "<b>✦ ПУТЬ СОВРЕМЕННОГО АЛХИМИКА ✦</b>");
      if (uh && hm && hm.message_id) { uh.headerMsgId = hm.message_id; await store.save(from0.id, uh); }
    } catch (e) { console.error("header error:", e.message || e); }
  }
  try {
    await handleUpdateInner(update, api, store);
  } finally {
    if (from0 && from0.id) {
      try {
        const u1 = await store.get(from0.id);
        if (u1) {
          if (overlay) {
            // Меню — отдельный слой: экран игры не трогаем, PDF остается у игрока.
            const ov = keepOverlay ? overlayBefore.slice() : [];
            const pressedId = update.callback_query && update.callback_query.message && update.callback_query.message.message_id;
            if (keepOverlay && pressedId && !ov.includes(pressedId)) ov.push(pressedId);
            if (update.message && update.message.message_id) ov.push(update.message.message_id);
            u1.overlayMsgIds = [...new Set(ov.concat(newIds, docIds))];
            await store.save(from0.id, u1);
            return;
          }
          const cur = Array.isArray(u1.screenMsgIds) ? u1.screenMsgIds : [];
          if (inPlace || !newIds.length) {
            // Правка на месте: экран тот же, новые сообщения (если есть) добавляются.
            u1.screenMsgIds = inPlace ? cur.concat(newIds) : cur;
          } else {
            // Новый экран отправлен: убираем сообщения прошлого экрана.
            const chatId = (update.callback_query && update.callback_query.message && update.callback_query.message.chat.id) || from0.id;
            if (typeof api.deleteMessage === "function") {
              for (const id of cur) if (!newIds.includes(id)) { try { await api.deleteMessage(chatId, id); } catch (e) {} }
              // Также удаляем сообщение, на котором нажали кнопку, если оно не входит в новый экран
              const clicked = update.callback_query && update.callback_query.message && update.callback_query.message.message_id;
              if (clicked && !newIds.includes(clicked) && !cur.includes(clicked)) {
                try { await api.deleteMessage(chatId, clicked); } catch (e) {}
              }
            }
            u1.screenMsgIds = newIds;
          }
          await store.save(from0.id, u1);
        }
      } catch (e) {}
    }
  }
}

async function handleUpdateInner(update, api, store) {
  const isBack = !!(update.message && typeof update.message.text === "string" && /^\/back(@\w+)?$/.test(update.message.text.trim()));
  await handleUpdateCore(update, api, store);
  if (isBack) return;
  const from = update.callback_query ? update.callback_query.from : update.poll_answer ? update.poll_answer.user : update.message && update.message.from;
  if (from && from.id) {
    try { await recordNav(from.id, store); } catch (err) { console.error("nav record error:", err); }
  }
}

async function handleUpdateCore(update, api, store) {
  if (update.poll_answer) {
    const pa = update.poll_answer;
    const pollId = pa.poll_id;
    const userId = pa.user && pa.user.id;
    const optionIds = pa.option_ids;
    if (!userId || !Array.isArray(optionIds) || optionIds.length === 0) return;
    const user = await store.get(userId);
    let ap = user.activePoll;
    if (ap && String(ap.pollId) !== String(pollId)) return;
    if (!ap) {
      // Запись об опросе пропала, а сам последний опрос еще на экране: отвечаем по нему.
      const lp = user.lastPoll;
      if (!lp || String(lp.pollId) !== String(pollId)) return;
      ap = lp;
    }
    const g = user.gender || "f";
    try {
      const oldMsgId = ap.msgId;
      user.activePoll = null;
      user.lastPoll = null;
      if (typeof api.deleteMessage === "function") {
        if (oldMsgId) await api.deleteMessage(userId, oldMsgId);
        if (ap.fullOptionsMsgId) await api.deleteMessage(userId, ap.fullOptionsMsgId);
      }
      const chosen = optionIds[0];
      const t = user.activeTest;
      if (ap.testId === "strategy" && t && t.id === "strategy" && t.idx === ap.idx) {
        const code = ap.codes && ap.codes[chosen];
        if (code) {
          t.answers.push(code);
          t.idx += 1;
          await renderStrategyQuestion(api, userId, user, null);
        }
      } else if (ap.testId === "betray" && t && t.id === "betray" && t.idx === ap.idx) {
        const code = ap.codes && ap.codes[chosen];
        if (code) {
          t.answers.push(code);
          t.idx += 1;
          // Visual progress circle
          try {
            const img = await renderBetrayProgress(userId, t.answers.slice(), CONTENT.betray.questions.length);
            await api.sendPhoto(userId, img, "");
            fs.promises.unlink(img).catch(() => {});
          } catch (e) {}
          await renderBetrayQuestion(api, userId, user, null);
        }
      } else if (ap.testId === "childhood" && t && t.id === "childhood" && t.idx === ap.idx) {
        const code = ap.codes && ap.codes[chosen];
        if (code) {
          t.answers.push(code);
          t.idx += 1;
          await renderChildhoodQuestion(api, userId, user, null);
        }
      } else if (ap.testId === "wheel_real" && t && t.id === "wheel_real" && t.phase === "q" && t.sIdx === ap.sIdx && t.qIdx === ap.qIdx) {
        const sc = ap.scores && ap.scores[chosen];
        if (sc !== undefined) {
          t.curRatings.push(Number(sc));
          t.qIdx += 1;
          if (t.qIdx >= CONTENT.wheel.spheres[t.sIdx].questions.length) {
            t.phase = "improve";
          }
          await renderWheelReality(api, userId, user, null);
        }
      } else if (ap.testId === "dialog" && t && t.id === "dialog") {
        // Старые опросы прежнего диалога больше не используются.
      } else if (ap.testId === "bg16" && t && t.id === "bg16") {
        if (ap.phase === "q" && t.phase === "q" && t.idx === ap.idx) {
          const code = ap.codes && ap.codes[chosen];
          if (code) {
            t.answers.push(code === "SKIP" ? null : code);
            t.idx += 1;
            await renderBg16(api, userId, user, null);
          }
        } else if (ap.phase === "echo" && t.phase === "echo" && t.idx === ap.idx) {
          const val = CONTENT.bg16.echoOpts[chosen];
          if (val !== undefined) {
            t.echo[ap.code] = val;
            t.idx += 1;
            await renderBg16(api, userId, user, null);
          }
        } else if (ap.phase === "style" && t.phase === "style" && t.idx === ap.idx) {
          const code = ap.codes && ap.codes[chosen];
          if (code) {
            t.style[ap.sqId] = code;
            t.idx += 1;
            await renderBg16(api, userId, user, null);
          }
        } else if (ap.phase === "deep" && t.phase === "deep" && t.idx === ap.idx) {
          const code = ap.codes && ap.codes[chosen];
          if (code) {
            t.deep.push(code);
            t.idx += 1;
            await renderBg16(api, userId, user, null);
          }
        }
      } else if (ap.testId === "values" && t && t.id === "values") {
        if (ap.phase === "domains" && t.phase === "domains" && t.dIdx === ap.dIdx) {
          const choice = ap.keys && ap.keys[chosen];
          if (choice) {
            if (ap.v2) {
              const sp = Math.min(t.sphereIdx || 0, CONTENT.values.spheres.length - 1);
              t.tags.push(choice);
              (t.texts = t.texts || []).push(CONTENT.values.sphereOptionTexts[sp][choice]);
            } else {
              const d = CONTENT.values.domains[t.dIdx];
              const tag = choice === "a" ? (d.va || d.n) : choice === "b" ? (d.vb || d.n) : (d.vc || d.n);
              t.tags.push(tag);
            }
            t.dIdx += 1;
            await renderValuesStep(api, userId, user, null);
          }
        } else if (ap.phase === "evidence" && t.phase === "evidence" && t.eIdx === ap.eIdx) {
          const code = ap.codes && ap.codes[chosen];
          if (code) {
            t.evidence[CONTENT.values.evidence[t.eIdx].id] = code;
            t.eIdx += 1;
            await renderValuesStep(api, userId, user, null);
          }
        }
            } else if (ap.testId === "fate" && t && t.id === "fate" && t.idx === ap.idx) {
        const code = (ap.codes || [])[chosen];
        if (code && t.sc[code] !== undefined) t.sc[code] += 1;
        if (!Array.isArray(t.picks)) t.picks = [];
        t.picks.push(code || null);
        t.idx += 1;
        if (t.idx < FATE_QUESTIONS.length) {
          await sendFateQuestion(api, userId, user, g, store);
        } else {
          const cards = CONTENT.intro.cards;
          const r = Math.floor(Math.random() * 4);
          const top = Object.keys(t.sc).sort((a, b) => t.sc[b] - t.sc[a])[0];
          const c = cards[r];
          const topCard = cards.find((x) => x.k === top) || c;
          user.card = c.k;
          user.mapStyle = top;
          user.activeTest = null;
          saveResult(user, "cards", {
            point: "Точка 0",
            title: "Выбор карты",
            lead: c.n,
            strong: genderize(c.p, g),
            attention: genderize(c.m, g),
            full: "Пусть выберет судьба\n\n" + c.n + "\n\nДар: " + genderize(c.p, g) + "\n\nТрудность: " + genderize(c.m, g) + "\n\nВыбор судьбы, ближе к типу: " + topCard.n
          });
          markStepDone(user, "cards");
          user.navView = "card_done";
          await sendPhotoThenText(api, userId, mediaPath("roads_intro.jpg"), chosenCardCaption(c, g, true), ikb([[btn("Дальше по пути →", "st:done_cards")]]));
        }
      } else if (ap.testId === "card") {
        const step = STAGE1_STEPS[user.stepIndex];
        if (!user.stage2.active && step && step.id === "cards" && chosen >= 0 && chosen < CONTENT.intro.cards.length) {
          await applyCardChoice(api, userId, user, chosen, g);
        }
      } else if (ap.testId === "benefit" && t && t.id === "benefit" && t.phase === "questions" && t.qIdx === ap.qIdx) {
        const ans = ap.sides && ap.sides[chosen];
        if (ans) {
          const curQ = t.qQueue[t.qIdx];
          t.answers.push(ans);
          if (curQ.br) {
            const f = ans === "a" ? curQ.br.fa : curQ.br.fb;
            if (f) t.qQueue.splice(t.qIdx + 1, 0, { id: curQ.id + "_2", q: f.q, a: f.a, b: f.b });
          }
          t.qIdx += 1;
          await renderBenefitStep(api, userId, user, null);
        }
      }
      await store.save(userId, user);
    } catch (err) {
      console.error("poll_answer error:", err);
    }
    return;
  }

  const isCallback = Boolean(update.callback_query);
  const from = isCallback ? update.callback_query.from : update.message && update.message.from;
  const chat = isCallback ? update.callback_query.message && update.callback_query.message.chat : update.message && update.message.chat;
  if (!from || !chat) return;

  const userId = from.id;
  const chatId = chat.id;
  const user = await store.get(userId);
  const g = user.gender || "f";

  try {
    if (isCallback) {
      const cq = update.callback_query;
      const data = cq.data || "";
      const msgId = cq.message ? cq.message.message_id : null;
      await api.answerCallbackQuery(cq.id);

      // Книга
      if (data === "book:noop") {
        return;
      } else if (data === "book:toc" || data.startsWith("book:toc:")) {
        const tp = data.startsWith("book:toc:") ? parseInt(data.slice(9), 10) || 0 : 0;
        await showBookToc(api, chatId, msgId, tp);
        return;
      } else if (data.startsWith("book:ch:")) {
        const parts = data.split(":");
        await showBookPage(api, chatId, msgId, parseInt(parts[2], 10) || 0, parseInt(parts[3], 10) || 0);
        return;
      } else if (data === "book:pdf") {
        await sendBookPdf(api, chatId);
        return;
      } else if (data === "book:return") {
        // Старая кнопка: просто закрывает меню, экран игры остается.
        return;
        await store.save(userId, user);
        return;
      }

      // Step transitions
      if (data.startsWith("pollopt:")) {
        const chosen = parseInt(data.slice("pollopt:".length), 10);
        const ap = user.activePoll;
        if (!ap || !ap.isButtonPoll) {
          await api.answerCallbackQuery(cq.id);
          return;
        }
        user.activePoll = null;
        user.lastPoll = null;
        if (typeof api.deleteMessage === "function" && ap.msgId) {
          await api.deleteMessage(chatId, ap.msgId);
        }
        const t = user.activeTest;
        if (ap.testId === "strategy" && t && t.id === "strategy" && t.idx === ap.idx) {
          const code = ap.codes && ap.codes[chosen];
          if (code) {
            t.answers.push(code);
            t.idx += 1;
            await renderStrategyQuestion(api, chatId, user, null);
          }
        } else if (ap.testId === "childhood" && t && t.id === "childhood" && t.idx === ap.idx) {
          const code = ap.codes && ap.codes[chosen];
          if (code) {
            t.answers.push(code);
            t.idx += 1;
            await renderChildhoodQuestion(api, chatId, user, null);
          }
        } else if (ap.testId === "wheel_real" && t && t.id === "wheel_real" && t.phase === "q" && t.sIdx === ap.sIdx && t.qIdx === ap.qIdx) {
          const sc = ap.scores && ap.scores[chosen];
          if (sc !== undefined) {
            t.curRatings.push(Number(sc));
            t.qIdx += 1;
            if (t.qIdx >= CONTENT.wheel.spheres[t.sIdx].questions.length) {
              t.phase = "improve";
            }
            await renderWheelReality(api, chatId, user, null);
          }
        }
        await store.save(userId, user);
        await api.answerCallbackQuery(cq.id);
        return;
      }
      if (data === "st:go_init") {
        console.log(new Date().toISOString(), "st:go_init from", userId);
        markStepDone(user, "welcome");
        await showCurrentStep(api, chatId, user, null);
        await store.save(userId, user);
        console.log(new Date().toISOString(), "st:go_init done, stepIndex=", user.stepIndex);
      } else if (data === "st:done_elder") {
        markStepDone(user, "elder");
        await showCurrentStep(api, chatId, user, null);
      } else if (data === "st:done_hero") {
        markStepDone(user, "hero");
        await showCurrentStep(api, chatId, user, null);
      } else if (data === "st:done_breath") {
        markStepDone(user, "breath");
        await showCurrentStep(api, chatId, user, null);
      } else if (data === "st:done_cutscene") {
        markStepDone(user, "cutscene");
        await showCurrentStep(api, chatId, user, null);
      } else if (data === "st:done_pa") {
        markStepDone(user, "point_a_summary");
        await showCurrentStep(api, chatId, user, null);
      } else if (data === "st:done_pbi") {
        markStepDone(user, "point_b_intro");
        await showCurrentStep(api, chatId, user, null);
      } else if (data === "st:next" || data === "st:done_cards") {
        await showCurrentStep(api, chatId, user, null);
      }

      // Исправить дату рождения на карточке «Персонаж создан»
      else if (data === "init:fix_birth") {
        user.awaitingInput = { type: "init_birth_fix" };
        await api.sendMessage(chatId, BIRTH_FIX_PROMPT);
      }

      // Gender selection during initiation
      else if (data === "init:g:m" || data === "init:g:f") {
        user.gender = data.endsWith(":m") ? "m" : "f";
        user.awaitingInput = null;
        markStepDone(user, "init");
        await editOrSend(api, chatId, msgId, "<b>✦ ПЕРСОНАЖ СОЗДАН</b>", ikb(characterCreatedRows()));
      }

      // Открыть пять дорог после заставки Старца
      else if (data === "card:open") {
        await clearActivePoll(api, chatId, user);
        const cardsIdx = STAGE1_STEPS.findIndex((st) => st.id === "cards");
        if (cardsIdx >= 0) user.stepIndex = cardsIdx;
        await sendCardsDeck(api, chatId, user, g);
      }

      // Вернуться к пяти дорогам и выбрать другую
      else if (data === "card:back") {
        await clearActivePoll(api, chatId, user);
        const cardsIdx = STAGE1_STEPS.findIndex((st) => st.id === "cards");
        if (cardsIdx >= 0) user.stepIndex = cardsIdx;
        await sendCardsDeck(api, chatId, user, g);
      }

      // Card selection
      else if (data === "res:noop") {
        // счетчик слайдов, ничего не делает
      }

      else if (data.startsWith("res:slide:")) {
        const pg = user.resultPager;
        if (pg && Array.isArray(pg.pages) && pg.pages.length > 1) {
          const n = pg.pages.length;
          pg.idx = ((Number(data.split(":")[2]) || 0) % n + n) % n;
          let edited = false;
          try {
            await api.editMessageText(chatId, msgId, pg.pages[pg.idx], { reply_markup: resultPagerKeyboard(pg) });
            edited = true;
          } catch (err) {
            // старый итог, где текст был подписью к баннеру
          }
          if (!edited && typeof api.editMessageCaption === "function") {
            await api.editMessageCaption(chatId, msgId, pg.pages[pg.idx], resultPagerKeyboard(pg));
          }
        }
      }

      else if (data === "card:noop") {
        // просто гасим индикатор кнопки
      }

      else if (data.startsWith("card:slide:")) {
        const n = CONTENT.intro.cards.length;
        const idx = ((Number(data.split(":")[2]) || 0) % n + n) % n;
        const v = cardSlideView(idx, g);
        await editCardMedia(api, chatId, msgId, v.file, v.caption, v.kb);
      }

      else if (data.startsWith("card:pick:")) {
        await clearActivePoll(api, chatId, user);
        const cards = CONTENT.intro.cards;
        let idx = Number(data.split(":")[2]);
        if (!Number.isInteger(idx) || idx < 0 || idx >= cards.length) idx = 0;
        if (cards[idx].k === "f") {
          user.activeTest = { id: "fate", idx: 0, sc: { s: 0, n: 0, str: 0, z: 0 }, picks: [] };
          await store.save(userId, user);
          return sendFateQuestion(api, chatId, user, g, store);
        }
        const byFate = false;
        const shownIdx = idx;
        const c = cards[idx];
        user.card = c.k;
        saveResult(user, "cards", {
          point: "Точка 0",
          title: "Выбор карты",
          lead: c.n,
          strong: genderize(c.p, g),
          attention: genderize(c.m, g),
          full: c.n + "\n\nДар: " + genderize(c.p, g) + "\n\nТрудность: " + genderize(c.m, g)
        });
        markStepDone(user, "cards");
        user.navView = "card_done";
        const caption = chosenCardCaption(c, g, byFate);
        const kb = ikb([[btn("Дальше по пути →", "st:done_cards")]]);
        await sendPhotoThenText(api, chatId, mediaPath("roads_intro.jpg"), caption, kb);
      }

      else if (data.startsWith("card:")) {
        // Старые кнопки выбора дороги (если остались в чате) работают так же, как ответ в опросе
        await clearActivePoll(api, chatId, user);
        const idx = Number(data.split(":")[1]);
        await applyCardChoice(api, chatId, user, Number.isInteger(idx) ? idx : 0, g);
      }

      // Strategy stage intros & Elder result reveal
      else if (data === "str:start" || data.startsWith("str:stage:")) {
        const step = STAGE1_STEPS[user.stepIndex];
        if (!user.stage2.active && step && step.id === "strategy") {
          if (!user.activeTest || user.activeTest.id !== "strategy") {
            user.activeTest = { id: "strategy", idx: 0, answers: [], started: true, shownStages: { fog: true }, elderShown: false };
          }
          user.activeTest.started = true;
          user.activeTest.shownStages = user.activeTest.shownStages || {};
          if (data.startsWith("str:stage:")) user.activeTest.shownStages[data.split(":")[2]] = true;
          else user.activeTest.shownStages.fog = true;
          await renderStrategyQuestion(api, chatId, user, null);
        }
      } else if (data.startsWith("str:stage:")) {
        const stageKey = data.slice("str:stage:".length);
        if (user.activeTest && user.activeTest.id === "strategy") {
          user.activeTest.pendingStage = null;
          await renderStrategyQuestion(api, chatId, user, null);
        }
      } else if (data === "str:elder") {
        if (user.activeTest && user.activeTest.id === "strategy") {
          await renderStrategyQuestion(api, chatId, user, msgId);
        }
      } else if (data === "str:result") {
        const step = STAGE1_STEPS[user.stepIndex];
        if (!user.stage2.active && step && step.id === "strategy" && user.activeTest && user.activeTest.id === "strategy") {
          user.activeTest.elderShown = true;
          await renderStrategyQuestion(api, chatId, user, null);
        }
      }
      // Strategy answers
      else if (data.startsWith("str:")) {
        const [, idxStr, code] = data.split(":");
        if (user.activeTest && user.activeTest.id === "strategy" && Number(idxStr) === user.activeTest.idx) {
          user.activeTest.answers.push(code);
          user.activeTest.idx += 1;
          await renderStrategyQuestion(api, chatId, user, msgId);
        }
      }

      // Childhood stories
      else if (data === "km:start") {
        if (!user.activeTest || user.activeTest.id !== "childhood") user.activeTest = { id: "childhood", idx: 0, answers: [] };
        await renderChildhoodQuestion(api, chatId, user, msgId);
      } else if (data.startsWith("km:")) {
        const [, idxStr, code] = data.split(":");
        if (user.activeTest && user.activeTest.id === "childhood" && Number(idxStr) === user.activeTest.idx) {
          user.activeTest.answers.push(code);
          user.activeTest.idx += 1;
          await renderChildhoodQuestion(api, chatId, user, msgId);
        }
      }

      // Wheel init
      else if (data === "wi:start") {
        if (!user.activeTest || user.activeTest.id !== "wheel_init") user.activeTest = { id: "wheel_init", idx: 0, scores: [] };
        await renderWheelInit(api, chatId, user, msgId);
      } else if (data.startsWith("wi:")) {
        const [, idxStr, scoreStr] = data.split(":");
        if (user.activeTest && user.activeTest.id === "wheel_init" && Number(idxStr) === user.activeTest.idx) {
          user.activeTest.scores.push(Number(scoreStr));
          user.activeTest.idx += 1;
          await renderWheelInit(api, chatId, user, msgId);
        }
      }

      // Wheel reality
      else if (data === "wr:start") {
        if (!user.activeTest || user.activeTest.id !== "wheel_real") user.activeTest = { id: "wheel_real", sIdx: 0, qIdx: 0, phase: "q", curRatings: [], spheres: [] };
        await renderWheelReality(api, chatId, user, msgId);
      } else if (data.startsWith("wr:q:")) {
        const [, , sStr, qStr, scStr] = data.split(":");
        const t = user.activeTest;
        if (t && t.id === "wheel_real" && Number(sStr) === t.sIdx && Number(qStr) === t.qIdx) {
          t.curRatings.push(Number(scStr));
          t.qIdx += 1;
          if (t.qIdx >= CONTENT.wheel.spheres[t.sIdx].questions.length) {
            t.phase = "improve";
          }
          await renderWheelReality(api, chatId, user, msgId);
        }
      } else if (data.startsWith("wr:imp:")) {
        const ans = data.split(":")[2];
        const t = user.activeTest;
        if (t && t.id === "wheel_real" && t.phase === "improve") {
          const sp = CONTENT.wheel.spheres[t.sIdx];
          const avg = Math.round((t.curRatings.reduce((a, b) => a + b, 0) / t.curRatings.length) * 10) / 10;
          if (ans === "yes") {
            t.curAvg = avg;
            t.phase = "term";
          } else {
            t.spheres.push({ id: sp.id, name: sp.name, avg, improve: false, term: null, ratings: (t.curRatings || []).slice() });
            t.sIdx += 1;
            t.qIdx = 0;
            t.curRatings = [];
            t.phase = "q";
          }
          await renderWheelReality(api, chatId, user, msgId);
        }
      } else if (data.startsWith("wr:term:")) {
        const term = data.split(":")[2];
        const t = user.activeTest;
        if (t && t.id === "wheel_real" && t.phase === "term") {
          const sp = CONTENT.wheel.spheres[t.sIdx];
          t.spheres.push({ id: sp.id, name: sp.name, avg: t.curAvg, improve: true, term, ratings: (t.curRatings || []).slice() });
          t.sIdx += 1;
          t.qIdx = 0;
          t.curRatings = [];
          t.phase = "q";
          await renderWheelReality(api, chatId, user, msgId);
        }
      }

      // Dialog
      else if (data === "dl:start") {
        await renderDialogTurn(api, chatId, user, msgId);
      } else if (data.startsWith("dl:pick:")) {
        // Кнопки прежней версии шага на GitHub (dl:pick) — отвечают в новом тесте.
        const [, , idxStr, pick] = data.split(":");
        const t = user.activeTest;
        if (t && t.id === "dialog" && t.v === 7 && Number(idxStr) === t.idx && ["no", "mid", "yes"].includes(pick)) {
          t.answers.push(pick);
          t.idx += 1;
          await renderDialogTurn(api, chatId, user, t.idx < CONTENT.triangle.cards.length ? msgId : null);
        } else {
          await renderDialogTurn(api, chatId, user, null);
        }
      } else if (data.startsWith("dl:p:")) {
        const [, , idxStr, pick] = data.split(":");
        const t = user.activeTest;
        if (t && t.id === "dialog" && t.v === 7 && Number(idxStr) === t.idx && ["no", "mid", "yes"].includes(pick)) {
          t.answers.push(pick);
          t.idx += 1;
          // Следующее утверждение — в том же сообщении, картинка героя остается сверху.
          await renderDialogTurn(api, chatId, user, t.idx < CONTENT.triangle.cards.length ? msgId : null);
        }
      } else if (data === "dl:next" || data.startsWith("dl:a:")) {
        await renderDialogTurn(api, chatId, user, null);
      }

      // BG16
      else if (data === "bg:start") {
        await renderBg16(api, chatId, user, msgId);
      } else if (data.startsWith("bg:q:")) {
        const [, , idxStr, code] = data.split(":");
        const t = user.activeTest;
        if (t && t.id === "bg16" && t.phase === "q" && Number(idxStr) === t.idx) {
          t.answers.push(code);
          t.idx += 1;
          await renderBg16(api, chatId, user, msgId);
        }
      } else if (data.startsWith("bg:ec:")) {
        const [, , code, optIdx] = data.split(":");
        const t = user.activeTest;
        if (t && t.id === "bg16" && t.phase === "echo") {
          t.echo[code] = CONTENT.bg16.echoOpts[Number(optIdx)];
          t.idx += 1;
          await renderBg16(api, chatId, user, msgId);
        }
      } else if (data.startsWith("bg:st:")) {
        const [, , sid, code] = data.split(":");
        const t = user.activeTest;
        if (t && t.id === "bg16" && t.phase === "style") {
          t.style[sid] = code;
          t.idx += 1;
          await renderBg16(api, chatId, user, msgId);
        }
      } else if (data.startsWith("bg:dp:")) {
        const [, , idxStr, code] = data.split(":");
        const t = user.activeTest;
        if (t && t.id === "bg16" && t.phase === "deep" && Number(idxStr) === t.idx) {
          t.deep.push(code);
          t.idx += 1;
          await renderBg16(api, chatId, user, msgId);
        }
      }

      // Betray (24 binary Qs)
      else if (data === "bt:start") {
        await renderBetrayQuestion(api, chatId, user, msgId);
      } else if (data.startsWith("bt:")) {
        const [, idxStr, side] = data.split(":");
        const t = user.activeTest;
        if (t && t.id === "betray" && Number(idxStr) === t.idx) {
          t.answers.push(side);
          t.idx += 1;
          await renderBetrayQuestion(api, chatId, user, msgId);
        }
      }

      // Values
      else if (data === "vl:start") {
        const step = STAGE1_STEPS[user.stepIndex];
        if (!user.stage2.active && step && step.id === "values") {
          if (!user.activeTest || user.activeTest.id !== "values") user.activeTest = { id: "values", phase: "sphere", sphereIdx: 0, goal: "", goalBranch: 0, dIdx: 0, tags: [], answers: [], optionOrders: [], eIdx: 0, evidence: {} };
          user.activeTest.started = true;
          await renderValuesStep(api, chatId, user, null);
        }
      } else if (data.startsWith("vl:d:")) {
        const [, , dIdxStr, kStr] = data.split(":");
        const t = user.activeTest;
        if (t && t.id === "values" && t.phase === "domains" && Number(dIdxStr) === t.dIdx) {
          const tag = (CONTENT.values.choiceTags[t.dIdx] || [])[Number(kStr)];
          if (tag) {
            const sp = Math.min(t.sphereIdx || 0, CONTENT.values.spheres.length - 1);
            t.tags.push(tag);
            (t.texts = t.texts || []).push(CONTENT.values.sphereOptionTexts[sp][tag]);
            t.dIdx += 1;
            await renderValuesStep(api, chatId, user, msgId);
          }
        }
      } else if (data.startsWith("vl:sp:")) {
        const t = user.activeTest;
        if (t && t.id === "values") {
          t.sphereIdx = Number(data.split(":")[2]);
          t.phase = "goal";
          await renderValuesStep(api, chatId, user, msgId);
        }
      } else if (data.startsWith("vl:gl:")) {
        const t = user.activeTest;
        if (t && t.id === "values") {
          const goals = CONTENT.values.goals[t.sphereIdx] || CONTENT.values.goals[0] || ["Цель"];
          t.goalBranch = Number(data.split(":")[2]);
          t.goal = goals[t.goalBranch] || goals[0];
          t.phase = "domains";
          t.dIdx = 0;
          await renderValuesStep(api, chatId, user, msgId);
        }
      } else if (data.startsWith("vl:dm:")) {
        const [, , dStr, choice] = data.split(":");
        const t = user.activeTest;
        if (t && t.id === "values" && t.phase === "domains" && Number(dStr) === t.dIdx) {
          const choiceIndex = ({ a: 0, b: 1, c: 2 })[choice];
          const d = CONTENT.values.domains[t.dIdx];
          const tags = CONTENT.values.choiceTags[t.dIdx] || CONTENT.values.choiceTags[0];
          const tag = tags[choiceIndex];
          const target = CONTENT.values.sphereOptionTexts[t.sphereIdx] || CONTENT.values.sphereOptionTexts[0];
          const answer = target[tag];
          if (tag && answer) {
            t.tags.push(tag);
            if (!Array.isArray(t.answers)) t.answers = [];
            t.answers[t.dIdx] = {
              sphere: CONTENT.values.spheres[t.sphereIdx].name,
              choice: choiceIndex,
              answer,
              value: d[["va", "vb", "vc"][choiceIndex]],
              tag
            };
            t.dIdx += 1;
            await renderValuesStep(api, chatId, user, msgId);
          }
        }
      } else if (data.startsWith("vl:ev:")) {
        const [, , eStr, code] = data.split(":");
        const t = user.activeTest;
        if (t && t.id === "values" && t.phase === "evidence" && Number(eStr) === t.eIdx) {
          t.evidence[CONTENT.values.evidence[t.eIdx].id] = code;
          t.eIdx += 1;
          await renderValuesStep(api, chatId, user, msgId);
        }
      }

      // Secondary Benefits
      else if (data === "bf:start") {
        const step = STAGE1_STEPS[user.stepIndex];
        if (!user.stage2.active && step && step.id === "benefit") {
          if (!user.activeTest || user.activeTest.id !== "benefit") user.activeTest = { id: "benefit", phase: "sphere", sphereIdx: 0, goal: "", needs: [], primary: [], qQueue: [], qIdx: 0, answers: [] };
          user.activeTest.started = true;
          await renderBenefitStep(api, chatId, user, null);
        }
      } else if (data.startsWith("bf:sp:")) {
        const t = user.activeTest;
        if (t && t.id === "benefit") {
          t.sphereIdx = Number(data.split(":")[2]);
          t.phase = "goal";
          await renderBenefitStep(api, chatId, user, msgId);
        }
      } else if (data.startsWith("bf:gl:")) {
        const t = user.activeTest;
        if (t && t.id === "benefit") {
          const sp = CONTENT.benefit.spheres[t.sphereIdx] || CONTENT.benefit.spheres[0];
          t.goal = sp.goals[Number(data.split(":")[2])] || sp.goals[0];
          t.needs = [];
          t.primary = [];
          t.phase = "needs";
          await renderBenefitStep(api, chatId, user, msgId);
        }
      } else if (data === "bf:gl_custom") {
        const t = user.activeTest;
        if (t && t.id === "benefit" && t.phase === "goal") {
          user.awaitingInput = { type: "benefit_custom_goal" };
          await api.sendMessage(chatId, "Мой конкретный результат\n\nНапиши, чего именно хочешь:");
        }
      } else if (data.startsWith("bf:need:")) {
        const nid = data.split(":")[2];
        const t = user.activeTest;
        if (t && t.id === "benefit" && t.phase === "needs") {
          t.needs = t.needs || [];
          if (t.needs.includes(nid)) t.needs = t.needs.filter((x) => x !== nid);
          else t.needs.push(nid);
          await renderBenefitStep(api, chatId, user, msgId);
        }
      } else if (data === "bf:need_go") {
        const t = user.activeTest;
        if (t && t.id === "benefit" && t.phase === "needs" && (t.needs || []).length >= 1) {
          t.primary = (t.primary || []).filter((x) => t.needs.includes(x));
          t.phase = "primary";
          await renderBenefitStep(api, chatId, user, msgId);
        }
      } else if (data.startsWith("bf:nd:")) {
        const nid = data.split(":")[2];
        const t = user.activeTest;
        if (t && t.id === "benefit" && t.phase === "primary") {
          if (Array.isArray(t.needs) && t.needs.length && !t.needs.includes(nid)) return;
          if (t.primary.includes(nid)) t.primary = t.primary.filter((x) => x !== nid);
          else if (t.primary.length < 3) t.primary.push(nid);
          await renderBenefitStep(api, chatId, user, msgId);
        }
      } else if (data.startsWith("bf:a:")) {
        const [, , qIdxStr, ans] = data.split(":");
        const t = user.activeTest;
        if (t && t.id === "benefit" && t.phase === "questions" && Number(qIdxStr) === t.qIdx && (ans === "a" || ans === "b")) {
          const curQ = t.qQueue[t.qIdx];
          t.answers.push(ans);
          if (curQ && curQ.br) {
            const f = ans === "a" ? curQ.br.fa : curQ.br.fb;
            if (f) t.qQueue.splice(t.qIdx + 1, 0, { id: curQ.id + "_2", q: f.q, a: f.a, b: f.b });
          }
          t.qIdx += 1;
          await renderBenefitStep(api, chatId, user, msgId);
        }
      } else if (data === "bf:nd_go") {
        const t = user.activeTest;
        if (t && t.id === "benefit" && t.primary.length >= 1) {
          const qQueue = [];
          for (const nid of t.primary) {
            const br = CONTENT.benefit.branches[nid];
            if (br) qQueue.push({ id: "need_" + nid + "_1", q: br.q, a: br.a, b: br.b, br });
          }
          const Bf = CONTENT.benefit;
          const needNames = t.primary.map((nid) => ((Bf.needs.find((n) => n.id === nid) || {}).name || nid).toLowerCase()).join(" и ");
          qQueue.push({ ...Bf.crossAlternative, q: Bf.crossAlternative.q.replace("{needs}", needNames) });
          qQueue.push({ ...Bf.crossCost });
          qQueue.push({ ...(Bf.behaviorBySphere[String(t.sphereIdx)] || Bf.behaviorBySphere["1"]) });
          t.qQueue = qQueue;
          t.qIdx = 0;
          t.phase = "questions";
          await renderBenefitStep(api, chatId, user, msgId);
        }
      } else if (data.startsWith("bf:qa:")) {
        const [, , qStr, ans] = data.split(":");
        const t = user.activeTest;
        if (t && t.id === "benefit" && t.phase === "questions" && Number(qStr) === t.qIdx) {
          const curQ = t.qQueue[t.qIdx];
          t.answers.push(ans);
          // Insert follow-up branch question if this was a need_X_1 question
          if (curQ.br) {
            const f = ans === "a" ? curQ.br.fa : curQ.br.fb;
            if (f) t.qQueue.splice(t.qIdx + 1, 0, { id: curQ.id + "_2", q: f.q, a: f.a, b: f.b });
          }
          t.qIdx += 1;
          await renderBenefitStep(api, chatId, user, msgId);
        }
      }

      // Wish sky
      else if (data.startsWith("ws:cq:")) {
        const [, , iS, qS, kS] = data.split(":");
        const t = user.activeTest;
        if (t && t.id === "wish" && t.phase === "check" && t.check && Number(iS) === t.check.i && Number(qS) === t.check.q) {
          const Q = WISH_CHECK_Q[t.check.q];
          const o = Q && Q.o[Number(kS)];
          if (o) {
            const a = t.check.ans[t.check.i] || (t.check.ans[t.check.i] = {});
            a[Q.k] = o[0];
            t.check.q += 1;
            await renderWishCheck(api, chatId, user, msgId);
          }
        }
      } else if (data.startsWith("ws:dec:")) {
        const [, , iS, v] = data.split(":");
        const t = user.activeTest;
        if (t && t.id === "wish" && t.phase === "check" && t.check && Number(iS) === t.check.i && t.check.q >= WISH_CHECK_Q.length && (v === "track" || v === "pause")) {
          (t.check.ans[t.check.i] || (t.check.ans[t.check.i] = {})).decision = v;
          t.check.i += 1;
          t.check.q = 0;
          if (t.check.i >= (user.wishes.goals || []).length) t.phase = "review";
          await renderWishCheck(api, chatId, user, msgId);
        }
      } else if (data.startsWith("ws:ed:")) {
        const t = user.activeTest;
        if (t && t.id === "wish" && t.phase === "review") {
          const which = data.slice(6);
          user.awaitingInput = { type: "wish_edit", which };
          await api.sendMessage(chatId, (which === "q" ? "Квантовое желание" : "Целевое желание") + "\nТвоя формулировка\n\nНапиши новую формулировку одним сообщением:");
        }
      } else if (data === "ws:confirm") {
        const t = user.activeTest;
        if (t && t.id === "wish" && t.phase === "review") {
          const goals = user.wishes.goals || [];
          finishWish(user);
          await api.sendMessage(chatId,
            "<b>ТОЧКА Б</b>\n<b>Выбор сохранен</b>\n\nКвантовое желание:\n«" + user.wishes.quantum + "»\n\nЦели на месяц:\n" + goals.map((x, i) => (i + 1) + ". " + x).join("\n") + "\n\nСохранено в твоем Дневнике.",
            { reply_markup: ikb([[btn("Открыть Твою карту пути →", "st:next")]]) }
          );
        }
      }

      else if (data.startsWith("ws:ch:")) {
        const t = user.activeTest;
        if (t && t.id === "wish" && t.chips) {
          const item = t.chips[Number(data.split(":")[2])];
          if (item) {
            if (t.selected.includes(item.text)) t.selected = t.selected.filter((x) => x !== item.text);
            else if (t.selected.length < 3) t.selected.push(item.text);
            await renderWishGoals(api, chatId, user, msgId);
          }
        }
      } else if (data === "ws:custom") {
        user.awaitingInput = { type: "wish_custom_goal" };
        await api.sendMessage(chatId, "Напиши свою цель на ближайший месяц одним сообщением:");
      } else if (data === "ws:to_quantum") {
        const t = user.activeTest;
        if (t && t.id === "wish" && t.selected.length >= 1) {
          user.wishes.goals = t.selected.slice(0, 3);
          t.phase = "quantum";
          user.awaitingInput = { type: "wish_quantum" };
          await editOrSend(api, chatId, msgId, "<b>ТОЧКА Б · ПОСЛЕДНЕЕ ЖЕЛАНИЕ</b>\n<b>Квантовое желание</b>\n\n" + user.wishes.goals.map((x, i) => (i + 1) + ". " + x).join("\n") + "\n\n" + genderize("Масштабное, самое заветное — то, о чем ты {мечтал|мечтала} давно. Напиши его.\n\nЯ хочу...", g), null);
        }
      }

      // After sky
      else if (data === "as:next") {
        if (user.activeTest && user.activeTest.id === "after_sky") {
          user.activeTest.idx += 1;
          await renderAfterSky(api, chatId, user, msgId);
        }
      } else if (data === "as:done") {
        markStepDone(user, "after_sky");
        user.navResult = "after_sky";
        user.activeTest = null;
        await showCurrentStep(api, chatId, user, msgId);
      }

      else if (data.startsWith("diary:r:")) {
        const item = (user.results || {})[data.slice(8)];
        if (item) await sendLongResult(api, chatId, null, "✦ " + item.title + " (" + item.point + ")\n\n" + cleanScores(item.full), ikb([[btn("← Назад в Дневник", "tbl:back")], [btn("✕ Закрыть", "overlay:close")]]), user);
      } else if (data === "diary:synth") {
        await sendLongResult(api, chatId, null, cleanScores(buildPersonalSynthesis(user)), ikb([[btn("← Назад в Дневник", "tbl:back")], [btn("✕ Закрыть", "overlay:close")]]), user);
      } else if (data === "diary:pdf") {
        if (!user.birth) await api.sendMessage(chatId, "PDF появится в Дневнике, когда будет создан твой герой.");
        else await sendPassportPdf(api, chatId, user, "diary");
      }

      // Table full details
      else if (data === "tbl:locked") {
        await api.sendMessage(chatId, "Персональный разбор откроется автоматически, как только ты пройдешь все обязательные исследования Точки 0 и Точки А.");
      } else if (data === "tbl:synth") {
        await sendLongResult(api, chatId, msgId, cleanScores(buildPersonalSynthesis(user)), ikb([[btn("← Назад в Дневник", "tbl:back")], [btn("✕ Закрыть", "overlay:close")]]), user);
      } else if (data === "tbl:back") {
        await showDiary(api, chatId, user);
      } else if (data.startsWith("pass:")) {
        await handlePassportCallback(api, chatId, user, msgId, data);
        await store.save(userId, user);
      } else if (data === "tbl:hero" && user.birth) {
        await sendPassportPdf(api, chatId, user, true);
      } else if (data.startsWith("tbl:")) {
        const id = data.slice(4);
        const item = user.results[id];
        if (item) {
          await sendLongResult(api, chatId, msgId, "✦ " + item.title + " (" + item.point + ")\n\n" + cleanScores(item.full), ikb([[btn("← Назад в Дневник", "tbl:back")], [btn("✕ Закрыть", "overlay:close")]]), user);
        }
      }

      // Stage 2 callbacks
      else if (data === "s2:intro") {
        markStepDone(user, "stage1_done");
        user.stage2.active = true;
        await showStage2BranchPick(api, chatId, user, msgId);
      } else if (data === "s2:change_branch") {
        await showStage2BranchPick(api, chatId, user, msgId);
      } else if (data.startsWith("s2:br:")) {
        const brId = data.split(":")[2];
        user.stage2.active = true;
        user.stage2.branchId = brId;
        await showStage2Current(api, chatId, user, msgId);
      } else if (data.startsWith("s2:pick:")) {
        const lvl = data.split(":")[2];
        const lvlLabel = lvl === "min" ? "Минимум" : lvl === "calm" ? "Спокойно" : "Смело";
        const branch = CONTENT.stage2.branches.find((b) => b.id === user.stage2.branchId) || CONTENT.stage2.branches[0];
        const weekObj = branch.weeks[(user.stage2.week - 1) % branch.weeks.length];
        const dayObj = weekObj.days[user.stage2.dayIndex];
        const taskText = genderize(dayObj[lvl], g);
        const txt = "✦ Выбрано: " + lvlLabel + "\n«" + dayObj.title + "»\n\n" + taskText + "\n\nКак сделаешь — нажми «Сделано» (зачет одинаковый для любого уровня).";
        await editOrSend(api, chatId, msgId, txt, ikb([[btn("✓ Сделано!", "s2:done:" + lvl)], [btn("← Выбрать другой уровень", "s2:next_day")]]));
      } else if (data.startsWith("s2:done:")) {
        const lvl = data.split(":")[2];
        const s2 = user.stage2;
        const branch = CONTENT.stage2.branches.find((b) => b.id === s2.branchId) || CONTENT.stage2.branches[0];
        const weekObj = branch.weeks[(s2.week - 1) % branch.weeks.length];
        const dayObj = weekObj.days[s2.dayIndex];
        s2.completedDays.push({ cycle: s2.cycle, week: s2.week, dayIndex: s2.dayIndex, level: lvl, title: dayObj.title, at: Date.now() });
        s2.totalStepsDone += 1;
        s2.dayIndex += 1;

        const fb = CONTENT.stage2.doneFeedback[(s2.totalStepsDone - 1) % CONTENT.stage2.doneFeedback.length];
        let txt = "✓ Засчитано! " + genderize(fb, g) + "\nВсего шагов в 12 неделях: " + s2.totalStepsDone;

        // Every 3rd step -> Quantum wish impulse!
        if (s2.totalStepsDone % 3 === 0) {
          const impRaw = CONTENT.stage2.quantumImpulses[s2.impulseIdx % CONTENT.stage2.quantumImpulses.length];
          s2.impulseIdx += 1;
          const wishText = user.wishes.quantum || "твое главное желание";
          txt += "\n\n" + genderize(impRaw.replace("{WISH}", wishText), g);
        }
        await editOrSend(api, chatId, msgId, txt, ikb([[btn("Следующий шаг →", "s2:next_day")]]));
      } else if (data === "s2:skip") {
        const s2 = user.stage2;
        const fb = CONTENT.stage2.skipFeedback[s2.dayIndex % CONTENT.stage2.skipFeedback.length];
        s2.dayIndex += 1;
        await editOrSend(api, chatId, msgId, genderize(fb, g), ikb([[btn("К следующему дню →", "s2:next_day")]]));
      } else if (data === "s2:wk_sat") {
        user.awaitingInput = null;
        user.stage2.dayIndex = 6;
        await showStage2Current(api, chatId, user, msgId);
      } else if (data === "s2:wk_sun") {
        user.awaitingInput = null;
        const s2 = user.stage2;
        s2.weeklyCheckins.push({ cycle: s2.cycle, week: s2.week, text: "Чек-ин завершен", at: Date.now() });
        if (s2.week >= 4) {
          user.activeTest = { id: "retest", idx: 0, scores: [] };
          await renderRetestWheel(api, chatId, user, msgId);
        } else {
          s2.week += 1;
          s2.dayIndex = 0;
          await showStage2Current(api, chatId, user, msgId);
        }
      } else if (data === "s2:next_day") {
        await showStage2Current(api, chatId, user, msgId);
      }

      // Retest wheel (end of 4-week cycle)
      else if (data.startsWith("rt:")) {
        const [, idxStr, scStr] = data.split(":");
        const t = user.activeTest;
        if (t && t.id === "retest" && Number(idxStr) === t.idx) {
          t.scores.push(Number(scStr));
          t.idx += 1;
          await renderRetestWheel(api, chatId, user, msgId);
        }
      }

      await store.save(userId, user);
      return;
    }

    // ---------- TEXT MESSAGES ----------
    const msg = update.message;
    const text = (msg && msg.text ? msg.text : "").trim();
    if (!text) return;

    // Commands & dropdown menu
    if (text === "/compare" || text.startsWith("/compare ")) {
      user.awaitingInput = null;
      await api.sendMessage(
        chatId,
        "Вариант 1 — кружочек прямо в чате. Нажми на него, чтобы увеличить и услышать звук:"
      );
      if (typeof api.sendVideoNote === "function") {
        await api.sendVideoNote(chatId, mediaPath("elder_circle.mp4"), { length: 480, duration: 10 });
      }
      const webAppBase = String(process.env.WEBAPP_BASE_URL || "").trim().replace(/\/+$/, "");
      if (webAppBase) {
        await api.sendMessage(
          chatId,
          "Вариант 2 — свой плеер внутри Telegram с золотым крестиком в верхнем углу, без повтора по кругу:",
          {
            reply_markup: {
              inline_keyboard: [
                [
                  {
                    text: "✦ Открыть видео Старца в плеере",
                    web_app: { url: webAppBase + "/player.html?v=elder_voice_ty" }
                  }
                ]
              ]
            }
          }
        );
      } else {
        await api.sendMessage(
          chatId,
          "Вариант 2 — свой плеер внутри Telegram сейчас не подключен (не задан WEBAPP_BASE_URL)."
        );
      }
      await store.save(userId, user);
      return;
    }
    if (text === "Продолжить путь" || text === "/continue" || text.startsWith("/continue ") || /^\/continue@\w+(\s|$)/.test(text)) {
      user.awaitingInput = null;
      if (!user.stage2.active && user.navView === "card_done" && user.card) {
        await restoreNav(api, chatId, user, { stepIndex: user.stepIndex, view: "card_done" });
      } else if (!user.stage2.active && user.activeTest && user.activeTest.id && ["fate", "strategy", "childhood", "wheel_init", "wheel_real", "dialog", "bg16", "betray", "values", "benefit", "wish", "after_sky"].includes(user.activeTest.id)) {
        // Начатый тест продолжается с текущего вопроса, а не начинается заново.
        await resumeActiveTest(api, chatId, user);
      } else {
        await showCurrentStep(api, chatId, user, null);
      }
      await store.save(userId, user);
      return;
    }
    if (text === "/start" || text.startsWith("/start ") || text === "/reset") {
      const prevScreenIds = Array.isArray(user.screenMsgIds) ? user.screenMsgIds.slice() : [];
      const prevOverlayIds = Array.isArray(user.overlayMsgIds) ? user.overlayMsgIds.slice() : [];
      const keepHeaderId = user.headerMsgId || null;
      await clearActivePoll(api, chatId, user);
      // Подчищаем прошлые сообщения сверху: сохраненные ID плюс недавнюю ленту до текущей команды (до 60 сообщений).
      if (typeof api.deleteMessage === "function") {
        const toDelete = new Set([...prevScreenIds, ...prevOverlayIds]);
        const curMsgId = update.message && Number(update.message.message_id);
        if (Number.isInteger(curMsgId) && curMsgId > 0) {
          toDelete.add(curMsgId);
          for (let mid = curMsgId - 1; mid >= Math.max(1, curMsgId - 60); mid--) {
            if (keepHeaderId && mid === keepHeaderId) continue;
            toDelete.add(mid);
          }
        }
        const ids = [...toDelete].sort((a, b) => b - a);
        for (let i = 0; i < ids.length; i += 10) {
          await Promise.all(ids.slice(i, i + 10).map((id) => Promise.resolve(api.deleteMessage(chatId, id)).catch(() => {})));
        }
      }
      const fresh = typeof store.reset === "function" ? await store.reset(userId) : null;
      const u = fresh || Object.assign(user, {
        name: "",
        birth: "",
        gender: "f",
        stepIndex: 0,
        completedSteps: [],
        results: {},
        card: null,
        navView: null,
        navHistory: [],
        activeTest: null,
        activePoll: null,
        awaitingInput: null,
        wishes: { goals: [], quantum: "" },
        passportOpened: [],
        screenMsgIds: [],
        overlayMsgIds: [],
        stage2: { active: false, branchId: null, cycle: 1, week: 1, dayIndex: 0, totalStepsDone: 0, completedDays: [], gratitudes: [], weeklyCheckins: [], supportIdx: 0, nudgeIdx: 0, impulseIdx: 0, retestHistory: [] }
      });
      u.headerMsgId = keepHeaderId;
      u.screenMsgIds = [];
      u.overlayMsgIds = [];
      await store.save(userId, u);
      await showCurrentStep(api, chatId, u, null);
      await store.save(userId, u);
      return;
    }
    if (text === "/back" || /^\/back@\w+$/.test(text)) {
      await clearActivePoll(api, chatId, user);
      user.awaitingInput = null;
      const h = Array.isArray(user.navHistory) ? user.navHistory : [];
      const curKey = navKey(navSnapshot(user));
      // Убираем текущий экран и все его повторы, берем предыдущий отличающийся.
      while (h.length && navKey(h[h.length - 1]) === curKey) h.pop();
      if (h.length) {
        // Предыдущий экран остается в истории, чтобы следующий /back тоже шел на шаг назад.
        const snap = h[h.length - 1];
        user.navHistory = h;
        await restoreNav(api, chatId, user, snap);
        await store.save(userId, user);
        return;
      }
      user.navHistory = h;
      // Истории еще нет (старое состояние): назад по порядку маршрута.
      if (user.stage2.active) {
        if (user.stage2.day > 1) {
          user.stage2.day -= 1;
        } else if (user.stage2.week > 1) {
          user.stage2.week -= 1;
          user.stage2.day = 7;
        } else {
          user.stage2.active = false;
          user.stepIndex = Math.max(0, STAGE1_STEPS.length - 1);
        }
      } else if (!user.activeTest && user.navResult && STAGE1_STEPS[user.stepIndex - 1] && STAGE1_STEPS[user.stepIndex - 1].id === user.navResult && ["strategy", "childhood", "dialog", "bg16", "betray", "values", "benefit", "wheel_init", "wheel_real"].includes(user.navResult)) {
        await renderResultScreen(api, chatId, user, user.navResult);
        await store.save(userId, user);
        return;
      } else if (user.activeTest && user.activeTest.id === "strategy" && user.activeTest.elderShown && (user.activeTest.idx || 0) >= CONTENT.strategy.questions.length) {
        user.activeTest.elderShown = false;
        user.activeTest.idx = CONTENT.strategy.questions.length - 1;
        await renderStrategyQuestion(api, chatId, user, null);
        await store.save(userId, user);
        return;
      } else if (!user.activeTest && user.completedSteps.includes(STAGE1_STEPS[user.stepIndex] && STAGE1_STEPS[user.stepIndex].id) && user.results[STAGE1_STEPS[user.stepIndex].id] && ["strategy", "childhood", "dialog", "bg16", "betray", "values", "benefit", "wheel_init", "wheel_real"].includes(STAGE1_STEPS[user.stepIndex].id)) {
        // Шаг уже пройден и сейчас показан его старт: назад к его итогу.
        user.stepIndex += 1;
        user.navResult = STAGE1_STEPS[user.stepIndex - 1].id;
        await renderResultScreen(api, chatId, user, user.navResult);
        await store.save(userId, user);
        return;
      } else if (user.activeTest && typeof user.activeTest.idx === "number" && user.activeTest.idx > 0) {
        user.activeTest.idx -= 1;
        if (Array.isArray(user.activeTest.answers)) user.activeTest.answers.pop();
        if (Array.isArray(user.activeTest.scores)) user.activeTest.scores.pop();
        if (user.activeTest.id === "fate" && Array.isArray(user.activeTest.picks)) {
          const prev = user.activeTest.picks.pop();
          if (prev && user.activeTest.sc && user.activeTest.sc[prev]) user.activeTest.sc[prev] -= 1;
        }
        // Показываем предыдущий вопрос самого теста: showCurrentStep перезапустил бы тест с начала.
        await restoreNav(api, chatId, user, { stepIndex: user.stepIndex, activeTest: user.activeTest, awaitingInput: user.awaitingInput });
        await store.save(userId, user);
        return;
      } else if (user.activeTest && user.activeTest.id === "strategy" && (user.activeTest.idx || 0) === 0 && user.card) {
        // Первый вопрос стратегии без истории: назад к подтверждению выбранной карты.
        const si = STAGE1_STEPS.findIndex((st) => st.id === "strategy");
        user.stepIndex = si;
        user.activeTest = null;
        user.navResult = null;
        user.navView = "card_done";
        await restoreNav(api, chatId, user, { stepIndex: si, view: "card_done" });
        await store.save(userId, user);
        return;
      } else if (!user.activeTest && STAGE1_STEPS[user.stepIndex - 1] && ["strategy", "childhood", "dialog", "bg16", "betray", "values", "benefit", "wheel_init", "wheel_real"].includes(STAGE1_STEPS[user.stepIndex - 1].id) && (user.completedSteps || []).includes(STAGE1_STEPS[user.stepIndex - 1].id) && user.results && user.results[STAGE1_STEPS[user.stepIndex - 1].id]) {
        // Старт следующего шага без истории: назад к итогу предыдущего теста, а не к его началу.
        user.navResult = STAGE1_STEPS[user.stepIndex - 1].id;
        await renderResultScreen(api, chatId, user, user.navResult);
        await store.save(userId, user);
        return;
      } else if (user.stepIndex > 0) {
        user.stepIndex -= 1;
        user.activeTest = null;
        user.navResult = null;
      }
      await showCurrentStep(api, chatId, user, null);
      await store.save(userId, user);
      return;
    }
    if (text === "/book" || text.startsWith("/book ") || text.startsWith("/book@") || text === "Книга") {
      await showBookToc(api, chatId, null, 0);
      await store.save(userId, user);
      return;
    }
    if (text === "/diary" || text.startsWith("/diary@") || text === "Дневник" || text === "/results" || text.startsWith("/results@") || text === "Моя таблица результатов") {
      await showDiary(api, chatId, user);
      await store.save(userId, user);
      return;
    }
    if (text === "/wishes" || text === "Мое желание и цели") {
      await showWishesMenu(api, chatId, user);
      await store.save(userId, user);
      return;
    }
    if (text === "/progress" || text === "Прогресс") {
      await showProgressMenu(api, chatId, user);
      await store.save(userId, user);
      return;
    }
    if (text === "/support" || text === "Поддержи") {
      const card = CONTENT.stage2.supportCards[user.stage2.supportIdx % CONTENT.stage2.supportCards.length];
      user.stage2.supportIdx += 1;
      await api.sendMessage(chatId, "<b>✦ ПОДДЕРЖКА</b>\n\n" + genderize(card, g), { reply_markup: ikb([[btn("✕ Закрыть", "overlay:close")]]) });
      await store.save(userId, user);
      return;
    }
    if (text === "/nudge" || text === "Сдвинь меня") {
      const card = CONTENT.stage2.nudgeCards[user.stage2.nudgeIdx % CONTENT.stage2.nudgeCards.length];
      user.stage2.nudgeIdx += 1;
      await api.sendMessage(chatId, "✦ Сдвиг\n\n" + genderize(card, g), { reply_markup: ikb([[btn("✕ Закрыть", "overlay:close")]]) });
      await store.save(userId, user);
      return;
    }

    // Free-text input states
    if (user.awaitingInput) {
      const aw = user.awaitingInput;
      if (aw.type === "init_name") {
        user.name = noYo(text).slice(0, 60);
        user.awaitingInput = { type: "init_birth" };
        await api.sendMessage(chatId, "Приятно познакомиться, " + user.name + "!\nНапиши свою дату рождения — в любом удобном виде (например, 15.05.1990 или 15051990).\n\nТвои данные никуда не передаются: дата нужна только внутри игры для личного расчета.");
      } else if (aw.type === "init_birth") {
        const parsedBirth = parseBirthDate(text);
        if (!parsedBirth) {
          await api.sendMessage(chatId, "Такой даты нет — проверь число и месяц и напиши дату рождения еще раз (можно без точек, например 15051990):");
        } else {
          user.birth = parsedBirth.formatted;
          user.awaitingInput = { type: "init_gender" };
          await api.sendMessage(chatId, "И последний штрих инициации — выбери обращение (М или Ж):", {
            reply_markup: ikb([[btn("М ♂", "init:g:m"), btn("Ж ♀", "init:g:f")]])
          });
        }
      } else if (aw.type === "init_birth_fix") {
        const parsedBirth = parseBirthDate(text);
        if (!parsedBirth) {
          await api.sendMessage(chatId, "Такой даты нет — проверь число и месяц и напиши дату рождения еще раз (можно без точек, например 15051990):");
        } else {
          user.birth = parsedBirth.formatted;
          user.awaitingInput = null;
          await api.sendMessage(chatId, "<b>✦ ПЕРСОНАЖ СОЗДАН</b>", {
            reply_markup: ikb(characterCreatedRows())
          });
        }
      } else if (aw.type === "benefit_custom_goal") {
        user.awaitingInput = null;
        const t = user.activeTest;
        if (t && t.id === "benefit" && t.phase === "goal") {
          t.goal = noYo(text).slice(0, 160);
          t.needs = [];
          t.primary = [];
          t.phase = "needs";
          await renderBenefitStep(api, chatId, user, null);
        }
      } else if (aw.type === "wish_custom_goal") {
        user.awaitingInput = null;
        if (user.activeTest && user.activeTest.id === "wish" && user.activeTest.selected.length < 3) {
          user.activeTest.selected.push(noYo(text).slice(0, 120));
        }
        await renderWishGoals(api, chatId, user, null);
      } else if (aw.type === "wish_quantum") {
        user.wishes.quantum = noYo(text).slice(0, 240);
        user.awaitingInput = null;
        if (!user.activeTest || user.activeTest.id !== "wish") user.activeTest = { id: "wish", phase: "check", selected: (user.wishes.goals || []).slice() };
        user.activeTest.phase = "check";
        user.activeTest.check = { i: 0, q: 0, ans: {} };
        await renderWishCheck(api, chatId, user, null);
      } else if (aw.type === "wish_edit") {
        user.awaitingInput = null;
        const t = user.activeTest;
        if (t && t.id === "wish" && t.phase === "review") {
          const v = noYo(text).slice(0, 240);
          if (aw.which === "q") user.wishes.quantum = v;
          else if (user.wishes.goals[Number(aw.which)] !== undefined) user.wishes.goals[Number(aw.which)] = v.slice(0, 160);
          await renderWishCheck(api, chatId, user, null);
        }
      } else if (aw.type === "s2_gratitude") {
        user.stage2.gratitudes.push({ text: noYo(text).slice(0, 500), at: Date.now() });
        user.awaitingInput = null;
        user.stage2.dayIndex = 6;
        await api.sendMessage(chatId, "✦ Благодарность сохранена. Переходим к мягкому итогу недели:");
        await showStage2Current(api, chatId, user, null);
      } else if (aw.type === "s2_checkin") {
        const s2 = user.stage2;
        s2.weeklyCheckins.push({ cycle: s2.cycle, week: s2.week, text: noYo(text).slice(0, 500), at: Date.now() });
        user.awaitingInput = null;
        if (s2.week >= 4) {
          user.activeTest = { id: "retest", idx: 0, scores: [] };
          await renderRetestWheel(api, chatId, user, null);
        } else {
          s2.week += 1;
          s2.dayIndex = 0;
          await api.sendMessage(chatId, "✦ Итог недели " + (s2.week - 1) + " сохранен! Открываем неделю " + s2.week + ".");
          await showStage2Current(api, chatId, user, null);
        }
      }
      await store.save(userId, user);
      return;
    }

    // Fallback: guide user back to current step
    await api.sendMessage(chatId, "Нажми «Продолжить путь» в меню внизу, чтобы вернуться на твой текущий шаг.", { reply_markup: MAIN_MENU });
    await store.save(userId, user);
  } catch (err) {
    console.error("handleUpdate error:", err);
    await api.sendMessage(chatId, "Произошла техническая пауза. Нажми «Продолжить путь», все твои ответы сохранены.", { reply_markup: MAIN_MENU });
  }
}

