import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { handleUpdate, STAGE1_STEPS } from "../src/bot.js";
import { MemoryUserStore } from "../src/storage.js";
import { CONTENT, CONTENT_DIR } from "../src/content.js";
import { parseBirthDate } from "../src/scoring.js";
import { VIDEO_META } from "../src/bot.js";

// 1. Check zero \u0451/\u0401 in all content/*.json files
for (const file of fs.readdirSync(CONTENT_DIR)) {
  if (!file.endsWith(".json")) continue;
  const raw = fs.readFileSync(path.join(CONTENT_DIR, file), "utf8");
  assert.equal(/[\u0451\u0401]/.test(raw), false, "Найдена буква е с точками в " + file);
}
console.log("✓ Проверка контента: 0 букв е с точками во всех JSON-файлах");

// Verify branch order and full betray count
assert.equal(CONTENT.stage2.branches[0].id, "manifest", "Первой веткой должна быть Проявленность");
assert.equal(CONTENT.stage2.branches[0].name, "Проявленность");
assert.equal(CONTENT.betray.questions.length, 24, "Круг тени и опоры должен содержать все 24 вопроса (48 проявлений)");
console.log("✓ Проверка структуры: Проявленность первая, Круг тени и опоры полный (24 вопроса / 48 проявлений)");

// Mock Telegram API capturing all messages & edits
class MockTelegramApi {
  constructor() {
    this.nextId = 1;
    this.log = [];
    this.lastInline = null;
    this.lastMsgId = null;
    this.lastPoll = null;
    this.editCount = 0;
    this.pollCount = 0;
    this.deletedIds = [];
  }
  _record(kind, text, extra = {}) {
    const id = this.nextId++;
    const msg = { id, kind, text: String(text || ""), extra };
    this.log.push(msg);
    if (extra && extra.reply_markup && extra.reply_markup.inline_keyboard) {
      this.lastInline = extra.reply_markup.inline_keyboard;
      this.lastMsgId = id;
    }
    return { message_id: id };
  }
  async sendMessage(chatId, text, extra) { return this._record("send", text, extra); }
  async sendPoll(chatId, question, options, extra = {}) {
    const q = String(question || "");
    const opts = (options || []).map((o) => (typeof o === "string" ? o : String(o.text || "")));
    assert.ok(q.length >= 1 && q.length <= 300, "Длина вопроса опроса вне 1..300 (" + q.length + "): " + q.slice(0, 80));
    assert.ok(opts.length >= 2 && opts.length <= 10, "Число вариантов опроса вне 2..10 (" + opts.length + "): " + q.slice(0, 60));
    assert.equal(extra.is_anonymous ?? false, false, "Опрос должен быть неанонимным (is_anonymous: false)");
    assert.equal(/[\u0451\u0401]/.test(q), false, "Буква е с точками в вопросе опроса: " + q.slice(0, 80));
    assert.equal(/\{[^{}|]*\|[^{}]*\}/.test(q), false, "Нераскрытая гендерная заготовка в вопросе опроса: " + q.slice(0, 80));
    assert.equal(q.includes("[object Object]"), false, "[object Object] в вопросе опроса");
    const seen = new Set();
    for (const o of opts) {
      assert.ok(o.length >= 1 && o.length <= 100, "Длина варианта опроса вне 1..100 (" + o.length + "): " + o);
      assert.equal(/[\u0451\u0401]/.test(o), false, "Буква е с точками в варианте опроса: " + o);
      assert.equal(/\{[^{}|]*\|[^{}]*\}/.test(o), false, "Нераскрытая гендерная заготовка в варианте опроса: " + o);
      assert.equal(o.includes("[object Object]"), false, "[object Object] в варианте опроса");
      assert.equal(seen.has(o), false, "Дублирующийся вариант опроса: " + o);
      seen.add(o);
    }
    const id = this.nextId++;
    const pollId = "poll_" + id;
    this.pollCount++;
    this.lastPoll = { pollId, messageId: id, question: q, options: opts, extra };
    this.log.push({ id, kind: "poll", text: q + "\n" + opts.join("\n"), pollId, question: q, options: opts, extra });
    return { message_id: id, poll: { id: pollId } };
  }
  async deleteMessage(chatId, messageId) {
    this.deletedIds.push(messageId);
    return true;
  }
  async editMessageText(chatId, messageId, text, extra) {
    this.editCount++;
    const msg = { id: messageId, kind: "edit", text: String(text || ""), extra };
    this.log.push(msg);
    if (extra && extra.reply_markup && extra.reply_markup.inline_keyboard) {
      this.lastInline = extra.reply_markup.inline_keyboard;
      this.lastMsgId = messageId;
    }
    return { message_id: messageId };
  }
  async answerCallbackQuery() { return true; }
  async sendDocument(chatId, filePath, caption, extra) {
    assert.ok(fs.existsSync(filePath), "Не найден файл документа: " + filePath);
    const r = this._record("document", caption, extra);
    this.log[this.log.length - 1].file = filePath;
    return r;
  }
  async sendPhoto(chatId, filePath, caption, extra) {
    assert.ok(fs.existsSync(filePath), "Не найден файл фото: " + filePath);
    const r = this._record("photo", caption, extra);
    this.log[this.log.length - 1].file = filePath;
    return r;
  }
  async editMessageCaption(chatId, messageId, caption, replyMarkup) {
    this.editCount++;
    const msg = { id: messageId, kind: "edit_caption", text: String(caption || ""), extra: replyMarkup ? { reply_markup: replyMarkup } : {} };
    this.log.push(msg);
    if (replyMarkup && replyMarkup.inline_keyboard) this.lastInline = replyMarkup.inline_keyboard;
    return { message_id: messageId };
  }
  async editMessageMedia(chatId, messageId, filePath, caption, replyMarkup) {
    assert.ok(fs.existsSync(filePath), "Не найден файл фото: " + filePath);
    this.editCount++;
    const msg = { id: messageId, kind: "edit_media", text: String(caption || ""), extra: replyMarkup ? { reply_markup: replyMarkup } : {}, file: filePath };
    this.log.push(msg);
    return { message_id: messageId };
  }
  async sendMediaGroup(chatId, items) {
    const list = (items || []).filter((it) => it && it.filePath);
    for (const it of list) assert.ok(fs.existsSync(it.filePath), "Не найден файл альбома: " + it.filePath);
    const r = this._record("media_group", list.map((it) => it.caption || "").join(" | "));
    this.log[this.log.length - 1].items = list.map((it) => ({ file: it.filePath, caption: it.caption || "" }));
    return list.map(() => ({ message_id: r.message_id }));
  }
  async sendAudio(chatId, filePath, caption, extra) {
    assert.ok(fs.existsSync(filePath), "Не найден файл аудио: " + filePath);
    return this._record("audio", caption, extra);
  }
  async sendVideo(chatId, filePath, caption, extra) {
    assert.ok(fs.existsSync(filePath), "Не найден файл видео: " + filePath);
    const r = this._record("video", caption, extra);
    this.log[this.log.length - 1].file = filePath;
    return r;
  }
  async sendVideoNote(chatId, filePath, extra) {
    assert.ok(fs.existsSync(filePath), "Не найден файл кружочка: " + filePath);
    const r = this._record("video_note", "", extra);
    this.log[this.log.length - 1].file = filePath;
    return r;
  }
}

const api = new MockTelegramApi();
const store = new MemoryUserStore();
const UID = 777001;

async function sendText(text) {
  await handleUpdate({ message: { from: { id: UID }, chat: { id: UID }, text } }, api, store);
}
async function click(cbData) {
  await handleUpdate({
    callback_query: { id: "cq_" + Math.random(), from: { id: UID }, message: { message_id: api.lastMsgId || 1, chat: { id: UID } }, data: cbData }
  }, api, store);
}
async function clickFirst() {
  assert.ok(api.lastInline && api.lastInline[0] && api.lastInline[0][0], "Нет inline-кнопки");
  await click(api.lastInline[0][0].callback_data);
}
async function answerPoll(optIdx = 0) {
  assert.ok(api.lastPoll && api.lastPoll.pollId, "Нет активного опроса sendPoll");
  const pollId = api.lastPoll.pollId;
  await handleUpdate({
    poll_answer: { poll_id: pollId, user: { id: UID }, option_ids: [optIdx] }
  }, api, store);
}


async function answerBenefit() {
  const inl = api.lastInline || [];
  const last = [...api.log].reverse().find((m) => m.kind !== "delete" && m.kind !== "edit" || m.kind === "edit");
  const cur = ((last && last.extra && last.extra.reply_markup && last.extra.reply_markup.inline_keyboard) || []).flat();
  const b = cur.find((x) => String(x.callback_data || "").startsWith("bf:a:"));
  if (b) return click(b.callback_data);
  return answerPoll(0);
}


async function answerPollOrBtn(optIdx, apiX = api, clickX = click, storeX = store, uid = UID) {
  { const lastS = [...apiX.log].reverse().find((m) => m.kind !== "delete"); const st = ((lastS && lastS.extra && lastS.extra.reply_markup && lastS.extra.reply_markup.inline_keyboard) || []).flat().find((x) => /^str:stage:/.test(String(x.callback_data || ""))); if (st) await clickX(st.callback_data); }
  const last = [...apiX.log].reverse().find((m) => m.kind !== "delete");
  const cur = ((last && last.extra && last.extra.reply_markup && last.extra.reply_markup.inline_keyboard) || []).flat()
    .filter((x) => /^(str|km):\d+:/.test(String(x.callback_data || "")));
  if (cur.length) return clickX(cur[Math.min(optIdx, cur.length - 1)].callback_data);
  const pollId = apiX.lastPoll.pollId;
  return handleUpdate({ poll_answer: { poll_id: pollId, user: { id: uid }, option_ids: [optIdx] } }, apiX, storeX);
}

// --- STAGE 1 FULL WALKTHROUGH ---
await sendText("/start");
await click("st:go_init");
await sendText("Майя");
await sendText("10.02.1979");
await click("init:g:f");
await click("st:next"); // elder
assert.equal(api.lastInline[0][0].text, "Персонаж создан", "На видео Старца должна быть кнопка «Персонаж создан» как в elder.html");
await click("st:done_elder"); // hero
await click("st:done_hero"); // cards intro (Твой путь начинается)
await click("card:open"); // 5 roads album + full Дар/Трудность + clean poll
await click("card:pick:2"); // Горный перевал
await click("st:next"); // strategy: Туман (1-3) -> Мост (4-7) -> Костер (8-10) -> Заставка Старца -> Итог
for (let i = 0; i < 3; i++) await answerPollOrBtn(i % 4);
for (let i = 3; i < 7; i++) await answerPollOrBtn(i % 4);
for (let i = 7; i < 10; i++) await answerPollOrBtn(i % 4);
await click("str:result"); // после видео Старца у костра
await click("st:next"); // childhood intro
await click("km:start");
for (let i = 0; i < 8; i++) await answerPollOrBtn(i % 6);
await click("st:next"); // breath
await click("st:done_breath"); // cutscene
await click("st:done_cutscene"); // wheel_init intro
await click("wi:start");
for (let i = 0; i < 8; i++) await click("wi:" + i + ":" + ((i % 5) + 4));
await click("st:next"); // wheel_real intro
await click("wr:start");
for (let s = 0; s < 8; s++) {
  for (let q = 0; q < 3; q++) await answerPoll(2);
  await click(s < 3 ? "wr:imp:yes" : "wr:imp:no");
  if (s < 3) await click("wr:term:month");
}
await click("st:next"); // dialog intro
await click("dl:start");
for (let i = 0; i < 16; i++) await click("dl:p:" + i + ":" + ["no", "mid", "yes"][i % 3]);
await click("st:next"); // bg16 intro
await click("bg:start");
for (let i = 0; i < 21; i++) await answerPoll(i % 8); // 21 situations
for (let i = 0; i < 3; i++) await answerPoll(0);      // 3 echo
for (let i = 0; i < 5; i++) await answerPoll(0);      // 5 style
for (let i = 0; i < 9; i++) await answerPoll(0);      // 9 deep
await click("st:next"); // betray intro
await click("bt:start");
assert.equal(api.log.at(-1).kind, "poll", "Круг тени и опоры должен быть белым опросом Telegram");
assert.equal(api.lastPoll.options.length, 4, "Круг тени и опоры: два варианта, «Бывает по-разному» и «Ни один не подходит»");
assert.deepEqual(api.lastPoll.options.slice(2), ["Бывает по-разному", "Ни один не подходит"]);
for (let i = 0; i < 24; i++) {
  assert.equal(api.log.at(-1).kind, "poll", "Круг тени и опоры, ситуация " + (i + 1) + ": белый опрос");
  await answerPoll(i % 4);
}
await click("st:next"); // values intro (фото-заставка)
await click("vl:start");
assert.deepEqual(api.lastInline.flat().map((b) => b.callback_data), CONTENT.values.spheres.map((s, i) => "vl:sp:" + i), "В Системе ценностей доступны все 12 сфер");
await click("vl:sp:0");
await click("vl:gl:0");
for (let i = 0; i < 12; i++) await click("vl:d:" + i + ":0");
for (let i = 0; i < 3; i++) await answerPoll(0);
await click("st:next"); // benefit intro (фото-заставка)
await click("bf:start");
assert.deepEqual(api.lastInline.flat().map((b) => b.callback_data), CONTENT.benefit.spheres.map((s, i) => "bf:sp:" + i), "Во Вторичных выгодах доступны все 11 сфер");
await click("bf:sp:0");
await click("bf:gl:0");
await click("bf:need:freedom");
await click("bf:need:safety");
await click("bf:need_go");
assert.ok(api.lastInline.every((row) => row.length === 1), "Вторичные выгоды: потребности должны идти по 1 кнопке в ряд без обрезки");
assert.ok(api.lastInline[0][0].text.startsWith("⚪ "), "Невыбранные потребности отмечены белым кружочком");
await click("bf:nd:freedom");
assert.ok(api.lastInline.some((r) => r[0].text.startsWith("🟢 ")), "Выбранные потребности отмечаются зеленым кружочком");
await click("bf:nd:safety");
await click("bf:nd_go");
// 2 primary needs * 2 branch Qs + 3 cross Qs = 7 native polls
for (let i = 0; i < 9; i++) await answerBenefit();
await click("st:next"); // point_a_summary
await click("st:done_pa"); // point_b_intro
await click("st:done_pbi"); // wish
await click("ws:ch:0");
await click("ws:ch:1");
await click("ws:custom");
await sendText("Выпустить авторский продукт в своем ритме");
await click("ws:to_quantum");
await sendText("Жить в ясности, изобилии и свободном творчестве");
for (let w = 0; w < 3; w++) {
  for (let q = 0; q < 3; q++) await click("ws:cq:" + w + ":" + q + ":1");
  await click("ws:dec:" + w + ":track");
}
await click("ws:confirm");
await click("st:next"); // after_sky (5 layers)
for (let i = 0; i < 4; i++) await click("as:next");
await click("as:ch:step");
await click("as:done"); // stage1_done (synthesis)

let user = await store.get(UID);
assert.equal(user.completedSteps.length, STAGE1_STEPS.length - 1, "Пройдены все шаги Этапа 1 до перехода в Этап 2");
assert.ok(Object.keys(user.results).length >= 10, "Собрана накопительная таблица результатов");
for (const id of ["strategy", "childhood", "wheel_init", "wheel_real", "dialog", "bg16", "betray", "values", "benefit"]) {
  assert.ok(user.results[id] && user.results[id].responses, "Не сохранены ответы игрока для " + id);
}
assert.equal(user.results.dialog.responses.answers.length, CONTENT.dialog.cards.length, "Сохраняются ответы по всем 16 карточкам диалога");
assert.equal(user.results.strategy.responses.answers.length, CONTENT.strategy.questions.length, "Сохраняются ответы по всем вопросам стратегии");
assert.equal(user.results.values.responses.tags.length, CONTENT.values.domains.length, "Сохраняются точные ответы по всем 12 контекстным вопросам ценностей");
assert.ok(user.results.values.responses.tags.every((a) => a), "Каждый ответ ценностей сохраняет свой семантический тег");
assert.equal(user.wishes.goals.length, 3, "Сохранены 3 цели");
assert.ok(user.wishes.quantum.includes("изобилии"), "Сохранено квантовое желание");
assert.ok(api.pollCount >= 81, "Текстовые тесты должны идти нативными опросами Telegram (" + api.pollCount + ")");
assert.ok(api.deletedIds.length >= 85, "Отвеченные опросы автоматически удаляются (" + api.deletedIds.length + ")");
assert.ok(api.editCount >= 30, "Кнопочные экраны обновляют сообщения на месте (" + api.editCount + ")");
console.log("✓ Этап 1 пройден целиком: " + Object.keys(user.results).length + " блоков в таблице, " + api.pollCount + " нативных опросов, " + api.deletedIds.length + " автоудалений, " + api.editCount + " обновлений на месте");

// Check Table + Personal Synthesis + Menu buttons
await sendText("Моя таблица результатов");
assert.ok(api.log.at(-1).text.includes("ТВОЙ ДНЕВНИК"));
{
  const nBefore = api.log.length;
  await click("tbl:bg16");
  const joined = api.log.slice(nBefore - 1).map((m) => m.text).join("\n");
  assert.ok(joined.includes("РЕЗУЛЬТАТ ТЕСТА · ВЕДУЩЕЕ ФОНОВОЕ СОСТОЯНИЕ"));
}
await click("tbl:back");
await click("tbl:synth");
assert.ok(api.log.at(-1).text.includes("ЛИЧНАЯ КАРТА ПУТИ"));
await sendText("Мое желание и цели");
assert.ok(api.log.at(-1).text.includes("Квантовое желание"));
await sendText("Поддержи");
assert.ok(api.log.at(-1).text.includes("ПОДДЕРЖКА"));
await sendText("Сдвинь меня");
assert.ok(api.log.at(-1).text.includes("Сдвиг"));
await sendText("Прогресс");
assert.ok(api.log.at(-1).text.includes("ТВОЙ ЛИЧНЫЙ ПРОГРЕСС"));
console.log("✓ Меню, накопительная таблица, полная расшифровка и персональный разбор работают");

// --- STAGE 2: 12 WEEKS OF ALCHEMIST ---
await click("s2:intro");
await click("s2:br:manifest"); // Проявленность

// 3 steps -> triggers Quantum Wish Impulse!
await click("s2:pick:min");
await click("s2:done:min");
await click("s2:next_day");
await click("s2:pick:calm");
await click("s2:done:calm");
await click("s2:next_day");
await click("s2:pick:bold");
await click("s2:done:bold");
const impulseMsg = api.log.at(-1).text;
assert.ok(impulseMsg.includes("Импульс квантового желания"), "После 3-го шага должен сработать импульс квантового желания");
assert.ok(impulseMsg.includes("изобилии"), "Импульс должен подставлять реальное квантовое желание игрока");

// Remaining days of week 1 + weekend gratitude + sunday checkin
await click("s2:next_day");
await click("s2:skip"); // neutral skip
await click("s2:next_day");
await click("s2:pick:min");
await click("s2:done:min");
await click("s2:next_day"); // Saturday
await sendText("Благодарю себя за бережный ритм на этой неделе!");
// Now Sunday
await sendText("Сделала 4 шага, заметила больше спокойствия.");

user = await store.get(UID);
assert.equal(user.stage2.week, 2, "Переход на 2-ю неделю");
assert.equal(user.stage2.totalStepsDone, 4);
assert.equal(user.stage2.gratitudes.length, 1);
assert.equal(user.stage2.weeklyCheckins.length, 1);

// Fast-forward to end of week 4 to verify 4-week Retest Wheel + Было и стало
user.stage2.week = 4;
user.stage2.dayIndex = 6;
await store.save(UID, user);
await sendText("Продолжить путь");
await click("s2:wk_sun"); // triggers retest wheel
for (let i = 0; i < 8; i++) await click("rt:" + i + ":8");
assert.ok(api.log.at(-1).text.includes("БЫЛО И СТАЛО"), "После 4 недель открывается сравнение Было и стало");
user = await store.get(UID);
assert.equal(user.stage2.cycle, 2, "Переход к Циклу 2 из 3");
assert.ok(user.results.retest_1, "Замер цикла 1 сохранен в таблице результатов");
console.log("✓ Этап 2 пройден: ветка Проявленность, 3 уровня, импульс после 3-го шага, выходные, чек-ин и повторное Колесо");

// Final global quality checks over ALL generated messages
for (const entry of api.log) {
  assert.equal(/[\u0451\u0401]/.test(entry.text), false, "Найдена буква е с точками в сообщении бота: " + entry.text.slice(0, 120));
  assert.equal(/\{[^{}|]*\|[^{}]*\}/.test(entry.text), false, "Нераскрытая гендерная заготовка в сообщении: " + entry.text.slice(0, 120));
}
console.log("✓ Проверка всех " + api.log.length + " сообщений бота: 0 букв е с точками, 0 нераскрытых гендерных заготовок");

// GB-32: парсер даты рождения без обязательных точек
const birthOk = [
  ["15051990", "15.05.1990"],
  ["10021979", "10.02.1979"],
  ["150590", "15.05.1990"],
  ["100279", "10.02.1979"],
  ["010100", "01.01.2000"],
  ["010120", "01.01.2020"],
  ["15 05 1990", "15.05.1990"],
  ["15-05-1990", "15.05.1990"],
  ["15/05/1990", "15.05.1990"],
  ["15,05,1990", "15.05.1990"],
  ["15, 05, 1990", "15.05.1990"],
  ["15.05.1990", "15.05.1990"],
  ["15.05.90", "15.05.1990"],
  ["5 2 1990", "05.02.1990"],
  ["5.2.1990", "05.02.1990"],
  ["  15 05 1990  ", "15.05.1990"],
  ["10 февраля 1979", "10.02.1979"],
  ["15 мая 1990", "15.05.1990"],
  ["1 Январь 2000", "01.01.2000"],
  ["10 февраля 1979 года", "10.02.1979"],
  ["10 февраля 1979 г.", "10.02.1979"]
];
const monthWords = [
  ["январь", "января", "01"], ["февраль", "февраля", "02"], ["март", "марта", "03"],
  ["апрель", "апреля", "04"], ["май", "мая", "05"], ["июнь", "июня", "06"],
  ["июль", "июля", "07"], ["август", "августа", "08"], ["сентябрь", "сентября", "09"],
  ["октябрь", "октября", "10"], ["ноябрь", "ноября", "11"], ["декабрь", "декабря", "12"]
];
for (const [nom, gen, mm] of monthWords) {
  birthOk.push(["7 " + nom + " 1985", "07." + mm + ".1985"]);
  birthOk.push(["7 " + gen + " 1985", "07." + mm + ".1985"]);
}
for (const [input, expected] of birthOk) {
  const p = parseBirthDate(input);
  assert.ok(p, "Дата не распознана: " + input);
  assert.equal(p.formatted, expected, "Неверная нормализация для " + input + ": " + p.formatted);
}
const birthBad = ["", "abc", "31.02.1990", "31021990", "29.02.1999", "32 01 1990", "15 13 1990", "15.05.2021", "15052021", "15.05.1919", "00.05.1990", "15 00 1990", "15 маяя 1990", "1990", "15.05"];
for (const input of birthBad) {
  assert.equal(parseBirthDate(input), null, "Ненастоящая дата принята: " + input);
}
assert.equal(parseBirthDate("29.02.2000").formatted, "29.02.2000", "Високосный день должен приниматься");
console.log("✓ Парсер даты рождения: " + birthOk.length + " записей без обязательных точек, " + birthBad.length + " ненастоящих дат отклонено");

// GB-32: ввод даты слитно в самой инициации сохраняется как ДД.ММ.ГГГГ
{
  const api2 = new MockTelegramApi();
  const store2 = new MemoryUserStore();
  const U2 = 777002;
  const t2 = (text) => handleUpdate({ message: { from: { id: U2 }, chat: { id: U2 }, text } }, api2, store2);
  const c2 = (data) => handleUpdate({ callback_query: { id: "cq2", from: { id: U2 }, message: { message_id: api2.lastMsgId || 1, chat: { id: U2 } }, data } }, api2, store2);
  await t2("/start");
  await c2("st:go_init");
  await t2("Тест");
  const prompt = api2.log[api2.log.length - 1].text;
  assert.ok(prompt.includes("Напиши свою дату рождения — в любом удобном виде (например, 15.05.1990 или 15051990)."), "Подсказка даты не в новой формулировке: " + prompt);
  assert.ok(prompt.includes("Твои данные никуда не передаются: дата нужна только внутри игры для личного расчета."), "Нет приписки о конфиденциальности даты: " + prompt);
  await t2("31021990");
  assert.equal((await store2.get(U2)).birth, "", "Ненастоящая дата не должна сохраняться");
  await t2("10021979");
  assert.equal((await store2.get(U2)).birth, "10.02.1979", "Дата слитно должна сохраняться как 10.02.1979");
  for (const entry of api2.log) assert.equal(/[\u0451\u0401]/.test(entry.text), false, "Буква е с точками в подсказке даты");
  console.log("✓ Инициация: дата 10021979 принята и сохранена как 10.02.1979, новая подсказка даты с припиской о конфиденциальности");
}

// GB-32: кнопка «Исправить дату» на карточке «Персонаж создан»
{
  const api4 = new MockTelegramApi();
  const store4 = new MemoryUserStore();
  const U4 = 777004;
  const t4 = (text) => handleUpdate({ message: { from: { id: U4 }, chat: { id: U4 }, text } }, api4, store4);
  const c4 = (data) => handleUpdate({ callback_query: { id: "cq4", from: { id: U4 }, message: { message_id: api4.lastMsgId || 1, chat: { id: U4 } }, data } }, api4, store4);
  const last4 = () => api4.log[api4.log.length - 1];
  const rows4 = () => JSON.stringify(((last4().extra || {}).reply_markup || {}).inline_keyboard || null);
  const wantRows = JSON.stringify([[{ text: "Рождение героя →", callback_data: "st:next" }], [{ text: "Исправить дату", callback_data: "init:fix_birth" }]]);
  await t4("/start");
  await c4("st:go_init");
  await t4("Тест");
  await t4("10021979");
  await c4("init:g:f");
  assert.equal(last4().text, "<b>✦ ПЕРСОНАЖ СОЗДАН</b>", "Нет карточки «Персонаж создан»: " + last4().text);
  assert.equal(rows4(), wantRows, "На карточке «Персонаж создан» нет кнопок «Начать путь» и «Исправить дату»: " + rows4());
  await c4("init:fix_birth");
  assert.equal((await store4.get(U4)).awaitingInput.type, "init_birth_fix", "«Исправить дату» не включает ожидание новой даты");
  assert.ok(last4().text.startsWith("Напиши новую дату рождения — в любом удобном виде"), "Нет запроса новой даты: " + last4().text);
  await t4("/book");
  await c4("overlay:close");
  assert.equal((await store4.get(U4)).awaitingInput && (await store4.get(U4)).awaitingInput.type, "init_birth_fix", "Закрытие книги во время исправления даты не должно сбивать ввод");
  await t4("31021990");
  assert.equal((await store4.get(U4)).birth, "10.02.1979", "Ненастоящая дата не должна заменять прежнюю");
  assert.equal((await store4.get(U4)).awaitingInput.type, "init_birth_fix", "После ненастоящей даты бот должен снова ждать новую дату");
  await t4("15.05.1990");
  const u4 = await store4.get(U4);
  assert.equal(u4.birth, "15.05.1990", "Новая дата не сохранена");
  assert.equal(u4.awaitingInput, null, "После исправления даты ожидание ввода должно сброситься");
  assert.equal(last4().text, "<b>✦ ПЕРСОНАЖ СОЗДАН</b>", "Карточка после исправления неверная: " + last4().text);
  assert.equal(rows4(), wantRows, "После исправления нет тех же двух кнопок: " + rows4());
  await c4("st:next");
  assert.ok(api4.log.some((m) => m.kind === "video" && m.file.endsWith("elder_voice_ty.mp4")), "«Начать путь» после исправления даты не ведет к Старцу");
  for (const entry of api4.log) assert.equal(/[\u0451\u0401]/.test(entry.text), false, "Буква е с точками при исправлении даты");
  console.log("✓ «Исправить дату»: карточка «Персонаж создан» с двумя кнопками, ненастоящая дата отклонена, новая дата сохранена, возврат из книги учтен");
}

const cbsV = (m) => ((((m || {}).extra || {}).reply_markup || {}).inline_keyboard || []).flat().map((b) => b.callback_data);
// GB-32: 3 видео-сцены (Старец, стратегия, «Право выбора») уходят обычным видео sendVideo с подсказкой про смахивание
{
  const kinds = api.log.map((m) => m.kind);
  assert.equal(kinds.includes("audio"), false, "Бот все еще отправляет отдельную аудио-плашку (sendAudio)");
  const notes = api.log.filter((m) => m.kind === "video_note").map((m) => m.file);
  assert.equal(notes.length, 0, "Видео-сцены все еще уходят кружочками: " + notes.join(", "));
  const vids = api.log.filter((m) => m.kind === "video");
  const files = vids.map((m) => m.file);
  for (const f of ["elder_voice_ty.mp4", "pravo.mp4"]) {
    assert.ok(files.some((v) => v && v.endsWith("/" + f)), "Не отправлено видео " + f);
  }
  assert.ok(files.some((v) => v && /\/elder_strategy_[mf]\.mp4$/.test(v)), "Не отправлено видео стратегии Старца");
  for (const m of vids) {
    assert.ok(m.file.endsWith(".mp4") && fs.existsSync(m.file), "Нет файла видео: " + m.file);
    const after = api.log[api.log.indexOf(m) + 1];
    if (/\/elder_strategy_[mf]\.mp4$/.test(m.file)) assert.equal(m.text, "", "Видео Старца у костра должно быть без подписи");
    else assert.ok(m.text === "" && after && /^<b>[^\n]+<\/b>/.test(after.text), "Видео без подписи, жирный заголовок в тексте под ним: " + m.text);
    assert.equal(cbsV(m).length, 0, "Под видео не должно быть кнопок: " + m.file);
    assert.ok(after && after.kind === "send" && after.text.includes("смахни видео вниз"), "После видео нет отдельного текста с подсказкой: " + m.file);
    assert.ok(m.text.length <= 1000, "Подпись видео длиннее 1000 символов: " + m.file);
    assert.ok(m.extra && m.extra.width > 0 && m.extra.height > 0 && m.extra.duration > 0, "У видео нет размеров или длительности: " + m.file);
  }
  const elder = vids.find((m) => m.file.endsWith("/elder_voice_ty.mp4"));
  const elderAfter = api.log[api.log.indexOf(elder) + 1];
  assert.ok(elderAfter.text.includes(CONTENT.intro.elder.text.split("\n")[0].slice(0, 20)), "В тексте после видео Старца нет текста сцены");
  const elderBtns = cbsV(elderAfter);
  assert.ok(elderBtns.includes("st:done_elder"), "Под видео Старца нет кнопки «Познакомиться с Героем»");
  const pravo = vids.find((m) => m.file.endsWith("/pravo.mp4"));
  const pravoAfter = api.log[api.log.indexOf(pravo) + 1];
  assert.ok(pravoAfter.text.startsWith("<b>" + CONTENT.intro.cutscene.title.toUpperCase() + " — НИКТО НЕ ОТМЕНЯЛ</b>"), "Нет заголовка «Право выбора» в тексте после видео");
  const pravoBtns = cbsV(pravoAfter);
  assert.ok(pravoBtns.includes("st:done_cutscene"), "Под видео «Право выбора» нет кнопки «Перейти в Точку А»");
  const strat = vids.find((m) => /\/elder_strategy_[mf]\.mp4$/.test(m.file));
  const stratAfter = api.log[api.log.indexOf(strat) + 1];
  assert.equal(strat.text, "", "Видео Старца у костра должно идти отдельно и без подписи");
  assert.ok(stratAfter && stratAfter.kind === "send" && stratAfter.text.includes("через туман"), "После видео Старца у костра должен идти отдельный текст");
  const stratBtns = cbsV(stratAfter);
  assert.equal(cbsV(stratAfter).join("|"), "str:result");
  assert.equal(((((stratAfter || {}).extra || {}).reply_markup || {}).inline_keyboard || []).flat().map((b) => b.text).join("|"), "Открыть полный результат →", "Под текстом Старца у костра должна быть кнопка «Открыть полный результат →»");
  assert.ok(stratBtns.includes("str:result"), "Под видео Старца в стратегии нет кнопки «Открыть результат»");
  const stratNext = api.log[api.log.indexOf(strat) + 3];
  assert.ok(stratNext && stratNext.text.includes("РЕЗУЛЬТАТ ТЕСТА · ТВОЯ СТРАТЕГИЯ ВЫБОРА"), "После видео Старца и кнопки str:result должен открываться итог стратегии");
  for (const m of api.log) assert.equal(/весь экран/.test(m.text), false, "Осталась подсказка про весь экран");
  for (const name of Object.keys(VIDEO_META)) {
    const fp = path.join(CONTENT_DIR, "..", "media", name + ".mp4");
    assert.ok(fs.existsSync(fp), "Нет видео " + name);
  }
  console.log("✓ Видео: Старец, стратегия и «Право выбора» уходят обычным sendVideo с подсказкой «смахни видео вниз» и кнопками в подписи");
}

// Все медиафайлы, на которые ссылается код бота, существуют
{
  const srcDir = path.join(CONTENT_DIR, "..", "src");
  const refs = new Set();
  for (const f of fs.readdirSync(srcDir)) {
    const code = fs.readFileSync(path.join(srcDir, f), "utf8");
    for (const mm of code.matchAll(/mediaPath\(\s*["'`]([^"'`]+)["'`]\s*\)/g)) refs.add(mm[1]);
    for (const mm of code.matchAll(/["'`]([A-Za-z0-9_]+\.(?:jpg|png|mp3|mp4|webp))["'`]/g)) refs.add(mm[1]);
  }
  for (const v of ["elder_strategy_m.mp4", "elder_strategy_f.mp4"]) refs.add(v);
  for (const ref of refs) assert.ok(fs.existsSync(path.join(CONTENT_DIR, "..", "media", ref)), "Нет медиафайла: " + ref);
  let yoFiles = 0;
  for (const dir of [srcDir, CONTENT_DIR]) {
    for (const f of fs.readdirSync(dir)) {
      if (!/\.(js|mjs|json)$/.test(f)) continue;
      // Строки, которые саму букву е с точками заменяют или ищут, не считаются текстом
      const body = fs.readFileSync(path.join(dir, f), "utf8").split("\n").filter((l) => !l.includes("replace(/") && !l.includes("/[")).join("\n");
      assert.equal(/[\u0451\u0401]/.test(body), false, "Буква е с точками в файле " + f);
      yoFiles++;
    }
  }
  console.log("✓ 0 букв е с точками в " + yoFiles + " файлах src и content");
  console.log("✓ Все " + refs.size + " медиафайлов, на которые ссылается бот, существуют");
}

// Книга «Архитектура личности»: оглавление, листание главы, PDF и возврат на текущий шаг игры
{
  const api3 = new MockTelegramApi();
  const store3 = new MemoryUserStore();
  const U3 = 777003;
  const t3 = (text) => handleUpdate({ message: { from: { id: U3 }, chat: { id: U3 }, text } }, api3, store3);
  const c3 = (data) => handleUpdate({ callback_query: { id: "cq3", from: { id: U3 }, message: { message_id: api3.lastMsgId || 1, chat: { id: U3 } }, data } }, api3, store3);
  const last3 = () => api3.log[api3.log.length - 1];
  const cbs3 = () => (api3.lastInline || []).flat().map((b) => b.callback_data);
  assert.ok(Array.isArray(CONTENT.book.chapters) && CONTENT.book.chapters.length === 12, "В книге должно быть 12 глав");
  for (const ch of CONTENT.book.chapters) {
    for (const pg of ch.pages) {
      const len = pg.map((p) => (typeof p === "string" ? p : p.h)).join("\n\n").length;
      assert.ok(len <= 3400, "Страница книги длиннее 3400 символов: " + ch.title + " (" + len + ")");
      for (const p of pg) assert.equal((typeof p === "string" ? p : p.h).startsWith("#"), false, "Служебный # в книге: " + ch.title);
    }
  }
  await t3("/start");
  await c3("st:go_init");
  await t3("Тест");
  await t3("10021979");
  const before = JSON.stringify(await store3.get(U3));
  await t3("/book");
  assert.equal(last3().kind, "send", "/book должен открыть оглавление новым сообщением");
  assert.ok(last3().text.includes("Архитектура личности") && last3().text.includes("Майя Явь"), "В оглавлении нет названия книги и автора");
  assert.ok(cbs3().includes("book:ch:0:0") && cbs3().includes("book:pdf") && cbs3().includes("overlay:close"), "В оглавлении нет кнопок глав, PDF или возврата");
  assert.ok(cbs3().some((c) => c && c.startsWith("book:toc:")), "12 глав — оглавление должно листаться (book:toc:N)");
  await c3("book:toc:1");
  assert.equal(last3().kind, "edit", "Листание оглавления должно идти в том же сообщении");
  assert.ok(cbs3().includes("book:ch:8:0"), "Вторая часть оглавления не показывает главу 9");
  await c3("book:ch:0:0");
  assert.equal(last3().kind, "edit", "Глава должна открываться в том же сообщении");
  assert.ok(last3().text.startsWith("📖 Глава 1 из 12 · стр. 1/"), "Нет заголовка страницы главы: " + last3().text.slice(0, 60));
  assert.ok(cbs3().includes("book:ch:0:1") && cbs3().includes("book:toc"), "Нет кнопки «Дальше» или «К списку глав» в главе");
  await c3("book:ch:0:1");
  assert.ok(last3().text.startsWith("📖 Глава 1 из 12 · стр. 2/"), "Листание страницы главы не сработало");
  assert.ok(!last3().text.includes("#"), "На странице остался служебный #");
  const pages0 = CONTENT.book.chapters[0].pages.length;
  await c3("book:ch:0:" + (pages0 - 1));
  assert.ok(cbs3().includes("book:ch:1:0"), "С последней страницы главы «Дальше» не ведет в следующую главу");
  await c3("book:ch:1:0");
  assert.ok(cbs3().includes("book:ch:0:" + (pages0 - 1)), "«Назад» с первой страницы главы не ведет в предыдущую главу");
  for (const m of api3.log) assert.ok(m.text.length <= 4096, "Сообщение книги длиннее лимита Telegram");
  await c3("book:pdf");
  assert.equal(last3().kind, "document", "book:pdf должен отправлять PDF через sendDocument");
  assert.ok(last3().file.endsWith("arhitektura_lichnosti.pdf"), "Отправлен не тот PDF");
  assert.equal(last3().text, "📖 Архитектура личности · Майя Явь (54 стр.)", "Неверная подпись PDF");
  assert.ok(cbs3().includes("overlay:close"), "У PDF нет кнопки возврата в игру");
  const idxBefore = (await store3.get(U3)).stepIndex;
  await c3("overlay:close");
  assert.equal((await store3.get(U3)).stepIndex, idxBefore, "Возврат из книги не должен сбрасывать шаг игры");
  const strip3 = (u) => JSON.stringify({ ...u, updatedAt: 0, screenMsgIds: undefined, overlayMsgIds: undefined });
  assert.equal(strip3(await store3.get(U3)), strip3(JSON.parse(before)), "Книга не должна менять состояние игры");
  assert.equal(((await store3.get(U3)).overlayMsgIds || []).length, 0, "Закрытие книги убирает меню, экран игры остается");
  for (const entry of api3.log) assert.equal(/[\u0451\u0401]/.test(entry.text), false, "Буква е с точками в книге");
  const cmds = fs.readFileSync(path.join(CONTENT_DIR, "..", "src", "index.js"), "utf8");
  const order = ["start", "continue", "back", "diary", "book", "wishes", "progress", "support", "nudge"].map((c) => cmds.indexOf('command: "' + c + '"'));
  assert.ok(order.every((v, i) => v > 0 && (i === 0 || v > order[i - 1])), "Пункты выпадающего меню не в нужном порядке");
  assert.ok(cmds.includes("Книга · Архитектура личности") && cmds.includes("Где я сейчас · прогресс"), "Нет подписей меню «Книга» или «Где я сейчас»");
  console.log("✓ Книга: /book открывает оглавление, глава листается в одном сообщении, PDF уходит через sendDocument, возврат ведет на текущий шаг без сброса");
}

// Выбор тропы: карусель из одной карточки
{
  const api5 = new MockTelegramApi();
  const store5 = new MemoryUserStore();
  const U5 = 777005;
  const t5 = (text) => handleUpdate({ message: { from: { id: U5 }, chat: { id: U5 }, text } }, api5, store5);
  const c5 = (data) => handleUpdate({ callback_query: { id: "cq5", from: { id: U5 }, message: { message_id: 5, chat: { id: U5 } }, data } }, api5, store5);
  const last5 = () => api5.log[api5.log.length - 1];
  const kb5 = (m) => ((m.extra || {}).reply_markup || {}).inline_keyboard || [];
  const cards = CONTENT.intro.cards;
  const ICONS = ["⚡", "🌫️", "⛰️", "🌊", "🎲"];
  let maxLen = 0;
  await t5("/start");
  await c5("st:go_init");
  await t5("Тест");
  await t5("10021979");
  await c5("init:g:f");
  await c5("st:next");
  await c5("st:done_elder");
  await c5("st:done_hero");
  assert.ok(api5.log.at(-2).kind === "photo" && api5.log.at(-2).file.endsWith("/roads_intro.jpg") && last5().kind === "send", "Перед пятью дорогами должна быть заставка: картинка, затем текст");
  let n0 = api5.log.length;
  await c5("card:open");
  let fresh = api5.log.slice(n0);
  assert.equal(fresh.length, 1, "card:open должен прислать одну карточку");
  assert.equal(fresh[0].kind, "photo");
  assert.ok(fresh[0].file.endsWith("/card_s_wide.jpg"));
  assert.ok(fresh[0].text.startsWith("<b>КАРТА 1 ИЗ 5 · ⚡ ТРОПА МОЛНИЙ</b>"));
  assert.ok(!fresh.some((m) => m.kind === "poll" || m.kind === "media_group"), "Не должно быть альбома и опроса");
  let kb = kb5(last5());
  assert.deepEqual(kb[0].map((b) => b.callback_data), ["card:slide:4", "card:noop", "card:slide:1"]);
  assert.equal(kb[0][1].text, "1 / 5");
  assert.equal(kb[1][0].callback_data, "card:pick:0");
  assert.equal(kb[1][0].text, "✦ Выбрать эту тропу ✦");
  for (let i = 0; i < 5; i++) {
    if (i) await c5("card:slide:" + i);
    const m = last5();
    if (i) assert.equal(m.kind, "edit_media", "Листание должно менять ту же карточку");
    assert.ok(m.text.startsWith("<b>КАРТА " + (i + 1) + " ИЗ 5 · " + ICONS[i] + " " + cards[i].n.toUpperCase() + "</b>"), m.text.slice(0, 40));
    assert.ok(m.text.includes("<b>✦ ДАР</b>\n" + cards[i].p) && m.text.includes("<b>✦ ТРУДНОСТЬ</b>\n" + cards[i].m.replace("{сам не выбирал|сама не выбирала}", "сама не выбирала")));
    assert.ok(m.text.length <= 1024);
    maxLen = Math.max(maxLen, m.text.length);
    assert.equal(kb5(m)[0][1].text, (i + 1) + " / 5");
  }
  await c5("card:slide:0");
  assert.ok(last5().text.startsWith("<b>КАРТА 1 ИЗ 5"), "После 5-й карты вперед должна быть 1-я");
  await c5("card:slide:4");
  assert.ok(last5().text.startsWith("<b>КАРТА 5 ИЗ 5 · 🎲 ПУСТЬ ВЫБЕРЕТ СУДЬБА</b>"));
  n0 = api5.log.length;
  await c5("card:noop");
  assert.equal(api5.log.length, n0, "card:noop ничего не шлет");

  await c5("card:slide:2");
  await c5("card:pick:2");
  let u5 = await store5.get(U5);
  assert.equal(u5.card, "str");
  assert.equal(last5().kind, "send");
  assert.ok(last5().text.includes("Твой путь определен"));
  assert.deepEqual(kb5(last5()).map((r) => r[0].callback_data), ["st:done_cards"]);
  assert.equal(kb5(last5()).length, 1, "После выбора карты должна остаться одна кнопка");
  assert.equal(kb5(last5())[0][0].text, "Дальше по пути →");
  await c5("card:slide:2");
  assert.ok(last5().text.startsWith("<b>КАРТА 3 ИЗ 5"));

  // Судьба
  await c5("card:pick:4");
  const fp5 = (optIdx) => handleUpdate({ poll_answer: { poll_id: api5.lastPoll.pollId, user: { id: U5 }, option_ids: [optIdx] } }, api5, store5);
  assert.equal(last5().kind, "poll", "Пятая карта должна запустить 3 вопроса судьбы");
  assert.ok(last5().text.includes("Почему ты не выбрала сама?"));
  assert.deepEqual(last5().options, ["Боюсь ошибиться", "Все пути кажутся интересными", "Пусть решит кто-то другой", "Хочу проверить, что выпадет, а потом решу свое"]);
  u5 = await store5.get(U5);
  assert.equal(u5.activeTest && u5.activeTest.id, "fate");
  await fp5(0);
  assert.ok(last5().kind === "poll" && last5().text.includes("Если выпадет трудная карта, что сделаешь?"));
  await fp5(1);
  assert.ok(last5().kind === "poll" && last5().text.includes("Как ты чаще принимаешь решения в жизни?"));
  await fp5(3);
  u5 = await store5.get(U5);
  assert.equal(u5.activeTest, null);
  assert.ok(u5.mapStyle, "Должен сохраниться тип, к которому ближе ответы");
  assert.ok(["s", "n", "str", "z"].includes(u5.card), "Судьба должна выбрать одну из 4 дорог");
  assert.ok(last5().text.startsWith("🎲 <b>СУДЬБА ВЫБРАЛА ДОРОГУ</b>"));
  assert.deepEqual(kb5(last5()).map((r) => r[0].callback_data), ["st:done_cards"]);

  await c5("st:done_cards");
  assert.ok(api5.log.at(-2).kind === "photo" && api5.log.at(-2).file.endsWith("/scene_fog.jpg") && ((((last5() || {}).extra || {}).reply_markup || {}).inline_keyboard || []).flat().some((b) => b.callback_data === "str:stage:fog"), "После выбора карты должна начаться сцена Туман с кнопкой начала вопросов");
  await t5("/back");
  assert.ok(last5().text.includes("Твой путь определен"), "/back с первого вопроса стратегии возвращает к подтверждению выбранной карты, а не перезапускает шаг: " + last5().text.slice(0, 60));
  await t5("/back");
  u5 = await store5.get(U5);
  assert.ok(u5.stepIndex <= STAGE1_STEPS.findIndex((st) => st.id === "strategy"), "Повторный /back ведет дальше назад к выбору карты");
  for (const entry of api5.log) assert.equal(/[\u0451\u0401]/.test(entry.text), false, "Буква е с точками на шаге выбора тропы");
  console.log("✓ Выбор тропы: карусель из одной карточки, листание вперед/назад по кругу, выбор, судьба; самая длинная подпись " + maxLen + " символов");
}

// Заставки этапов: фото-карточка с кнопкой старта; картинка Колеса баланса после wheel_init, wheel_real и повторного Колеса;
// /back и возврат из книги не ломают навигацию
{
  const { renderWheelPng } = await import("../src/wheelChart.js");
  const labels = CONTENT.wheel.spheres.map((s) => s.name);
  const pngs = [];
  for (const series of [
    [{ name: "По ощущениям", color: "#f6c768", values: [7, 4, 8, 0, 9, 5, 10, 3] }],
    [{ name: "По ощущениям", color: "#f6c768", values: [7, 4, 8, 6, 9, 5, 7, 3] }, { name: "После вопросов", color: "#8ab8ff", values: [5.3, 6, 7.5, 4, 8, 6.7, 5, 4] }]
  ]) {
    const t0 = Date.now();
    const f = await renderWheelPng({ chatId: "test", title: series.length > 1 ? "Колесо баланса · ощущения и ответы" : "Колесо жизненного баланса · по ощущениям", labels, series });
    const buf = fs.readFileSync(f);
    assert.ok(buf.length > 10 * 1024, "PNG Колеса меньше 10 КБ");
    assert.equal(buf.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", "Файл Колеса не PNG");
    assert.equal(buf.readUInt32BE(16), 1080, "Ширина Колеса не 1080");
    assert.equal(buf.readUInt32BE(20), 1080, "Высота Колеса не 1080");
    pngs.push(Date.now() - t0);
    fs.unlinkSync(f);
  }

  const kb = (m) => (((m || {}).extra || {}).reply_markup || {}).inline_keyboard || [];
  const cbs = (m) => kb(m).flat().map((b) => b.callback_data);
  const photos = api.log.filter((m) => m.kind === "photo");
  const covers = {
    cards_intro: ["roads_intro.jpg", "card:open", CONTENT.intro.cardsIntro.title],
    strategy_fog: ["scene_fog.jpg", "str:stage:fog", "ТУМАН"],
    strategy_bridge: ["scene_bridge.jpg", "str:stage:bridge", "МОСТ НАД ПРОПАСТЬЮ"],
    strategy_fire: ["fire_camp.jpg", "str:stage:fire", "КОСТЕР"],
    breath: ["start_bg.jpg", "st:done_breath", CONTENT.intro.breath.title],
    wheel_init: ["scene_architect3.jpg", "wi:start", CONTENT.intro.architectIntro.title],
    wheel_real: ["scene_architect3.jpg", "wr:start", CONTENT.intro.architectReality.title],
    dialog: ["scene_fire.jpg", "dl:start", CONTENT.intro.dialogElder.title],
    values: ["values_intro.jpg", "vl:start", CONTENT.values.introTitle],
    benefit: ["benefit_intro.jpg", "bf:start", CONTENT.benefit.title],
    childhood: ["fire_camp.jpg", "km:start", CONTENT.childhood.title],
    bg16: ["mirror_hall.jpg", "bg:start", CONTENT.bg16.title],
    betray: ["betray_intro.jpg", "bt:start", CONTENT.betray.title]
  };
  for (const [stage, [img, cb, title]] of Object.entries(covers)) {
    assert.ok(fs.existsSync(path.join(CONTENT_DIR, "..", "media", img)), "Нет картинки заставки " + stage + ": " + img);
    const afterCard = (m) => api.log[api.log.indexOf(m) + 1];
    const card = photos.find((m) => m.file.endsWith("/" + img) && (stage.startsWith("strategy_") ? cbs(m).length === 0 : (cbs(m).length === 0 && afterCard(m) && cbs(afterCard(m)).includes(cb))));
    assert.ok(card, "Нет фото-заставки этапа " + stage + " с кнопкой " + cb + " в следующем сообщении");
    if (stage.startsWith("strategy_")) assert.ok(afterCard(card) && afterCard(card).text.toUpperCase().includes(title.toUpperCase()), "На заставке " + stage + " нет названия этапа");
    else {
      assert.ok(card.text === "" && afterCard(card) && /^<b>[^\n]+<\/b>/.test(afterCard(card).text.split("\n")[0]), "Картинка заставки " + stage + " без подписи, жирный заголовок в тексте под ней: " + card.text);
      assert.ok(afterCard(card).text.toUpperCase().includes(title.toUpperCase()), "В тексте после заставки " + stage + " нет названия этапа");
    }
    assert.ok(card.text.length <= 1000, "Подпись заставки " + stage + " длиннее 1000 символов");
    assert.equal(/[\u0451\u0401]/.test(card.text), false, "Буква е с точками на заставке " + stage);
  }
  const strat = api.log.find((m) => m.kind === "video" && /\/elder_strategy_[mf]\.mp4$/.test(m.file));
  assert.ok(strat && cbs(api.log[api.log.indexOf(strat) + 1]).includes("str:result"), "После 10 вопросов стратегии должно идти видео Старца с кнопкой str:result");

  const wheels = photos.filter((m) => /\/wheel_[^/]+\.png$/.test(m.file));
  assert.ok(wheels.length >= 3, "Картинка Колеса баланса должна уходить после wheel_init, wheel_real и повторного Колеса (" + wheels.length + ")");
  for (const w of wheels) assert.equal(fs.existsSync(w.file), false, "Временный PNG Колеса не удален: " + w.file);
  const wInit = wheels.map((w) => api.log[api.log.indexOf(w) + 1]).find((w) => w && w.text.includes("КОЛЕСО ПО ОЩУЩЕНИЯМ СОБРАНО"));
  assert.ok(wInit && cbs(wInit).includes("st:next"), "После оценки 8 сфер нет картинки Колеса с кнопкой «Узнать, как на самом деле»");
  assert.ok(wheels.some((w) => (api.log[api.log.indexOf(w) + 1] || { text: "" }).text.includes("Итог: Колесо")), "После Колеса «как на самом деле» нет картинки сравнения");
  assert.ok(wheels.some((w) => (api.log[api.log.indexOf(w) + 1] || { text: "" }).text.includes("БЫЛО И СТАЛО")), "После повторного Колеса нет картинки сравнения");
  console.log("  колесо: " + wheels.map((w) => w.text.split("\n")[0] + " [" + w.text.length + "]").join(" | "));

  // Отдельный проход: старт по кнопке, повторное нажатие, /back и возврат из книги
  const api6 = new MockTelegramApi();
  const store6 = new MemoryUserStore();
  const U6 = 777006;
  const t6 = (text) => handleUpdate({ message: { from: { id: U6 }, chat: { id: U6 }, text } }, api6, store6);
  const c6 = (data) => handleUpdate({ callback_query: { id: "cq6", from: { id: U6 }, message: { message_id: api6.lastMsgId || 1, chat: { id: U6 } }, data } }, api6, store6);
  const p6 = async (optIdx = 0) => {
  { const lastS = [...api6.log].reverse().find((m) => m.kind !== "delete"); const st = ((lastS && lastS.extra && lastS.extra.reply_markup && lastS.extra.reply_markup.inline_keyboard) || []).flat().find((x) => /^str:stage:/.test(String(x.callback_data || ""))); if (st) await c6(st.callback_data); }
    const last = [...api6.log].reverse().find((m) => m.kind !== "delete");
    const cur = ((last && last.extra && last.extra.reply_markup && last.extra.reply_markup.inline_keyboard) || []).flat()
      .filter((x) => /^(str|km):\d+:/.test(String(x.callback_data || "")));
    if (cur.length) return c6(cur[Math.min(optIdx, cur.length - 1)].callback_data);
    return handleUpdate({ poll_answer: { poll_id: api6.lastPoll.pollId, user: { id: U6 }, option_ids: [optIdx] } }, api6, store6);
  };
  const last6 = () => api6.log[api6.log.length - 1];
  const stepOf = async (id) => (await store6.get(U6)).stepIndex === STAGE1_STEPS.findIndex((st) => st.id === id);
  await t6("/start");
  await c6("st:go_init");
  await t6("Тест");
  await t6("10.02.1979");
  await c6("init:g:m");
  await c6("st:next");
  await c6("st:done_elder");
  await c6("st:done_hero");
  await c6("card:open");
  await c6("card:pick:0");
  await c6("st:next");
  assert.ok(api6.log.at(-2).kind === "photo" && api6.log.at(-2).file.endsWith("/scene_fog.jpg"), "Стратегия должна начинаться со сцены Туман");
  assert.ok(cbs(last6()).includes("str:stage:fog"), "У сцены Туман кнопка начала вопросов");
  await c6("str:stage:fog");
  assert.ok(last6().kind === "poll" || cbs(last6()).some((c) => /^str:\d+:/.test(c)), "После кнопки сцены Туман приходит первый вопрос");
  assert.ok(api6.log.at(-3).file.endsWith("/scene_fog.jpg"));
  await t6("/book");
  let nB = api6.log.length;
  await c6("overlay:close");
  assert.equal(((await store6.get(U6)).overlayMsgIds || []).length, 0, "Закрытие книги убирает меню");
  await p6(1);
  await t6("/book");
  let n = api6.log.length;
  await c6("overlay:close");
  assert.equal(((await store6.get(U6)).overlayMsgIds || []).length, 0, "Закрытие книги убирает меню");
  await p6(2);
  await p6(3);
  assert.ok(api6.log.at(-2).kind === "photo" && api6.log.at(-2).file.endsWith("/scene_bridge.jpg"), "Перед вопросом 4 должна показаться сцена Мост над пропастью");
  assert.ok(cbs(last6()).includes("str:stage:bridge"));
  await c6("str:stage:bridge");
  assert.ok((last6().kind === "poll" || cbs(last6()).some((c) => /^str:\d+:/.test(c))) && last6().text.includes("1 из 4"), "После кнопки сцены Моста вопрос 1 этапа: " + last6().text.slice(0, 80));
  for (let i = 3; i < 7; i++) await p6(i % 4);
  assert.ok(api6.log.at(-2).kind === "photo" && api6.log.at(-2).file.endsWith("/fire_camp.jpg"), "Перед вопросом 8 должна показаться сцена Костер со Старцем");
  assert.ok(cbs(last6()).includes("str:stage:fire"));
  await c6("str:stage:fire");
  assert.ok((last6().kind === "poll" || cbs(last6()).some((c) => /^str:\d+:/.test(c))) && /1 из 3/.test(last6().text), "После кнопки сцены Костра вопрос 1 этапа: " + last6().text.slice(0, 80));
  for (let i = 7; i < 10; i++) await p6(i % 4);
  assert.ok(last6().kind === "send" && api6.log.at(-2).kind === "video" && cbs(last6()).includes("str:result"), "После 10 вопроса стратегии должно уйти видео Старца с кнопкой str:result");
  await c6("str:result");
  await c6("st:next"); // childhood
  await c6("km:start");
  for (let i = 0; i < 8; i++) await p6(i % 6);
  await c6("st:next"); // breath
  await c6("st:done_breath");
  await c6("st:done_cutscene"); // wheel_init
  await c6("wi:start");
  for (let i = 0; i < 8; i++) await c6("wi:" + i + ":" + ((i % 5) + 4));
  assert.equal(api6.log.at(-2).kind, "photo", "После оценки 8 сфер должна прийти картинка Колеса");
  await c6("st:next"); // wheel_real intro
  assert.ok(api6.log.at(-2).kind === "photo" && api6.log.at(-2).file.endsWith("/scene_architect3.jpg") && last6().kind === "send" && cbs(last6()).includes("wr:start"), "Колесо «как на самом деле» должно начинаться с фото-заставки Зодчего");
  await c6("wr:start");
  for (let s = 0; s < 8; s++) {
    for (let q = 0; q < 3; q++) await p6(2);
    await c6("wr:imp:no");
  }
  assert.equal(api6.log.at(-2).kind, "photo", "После Колеса «как на самом деле» должна прийти картинка сравнения");
  await c6("st:next"); // dialog intro
  assert.ok(api6.log.at(-2).kind === "photo" && api6.log.at(-2).file.endsWith("/scene_fire.jpg") && last6().kind === "send" && cbs(last6()).includes("dl:start"), "Диалог должен начинаться с фото-заставки Старца у костра");
  await c6("dl:start");
  for (let i = 0; i < 16; i++) await c6("dl:p:" + i + ":" + ["no", "mid", "yes"][i % 3]);
  await c6("st:next");
  await c6("bg:start");
  for (let i = 0; i < 21; i++) await p6(i % 8);
  for (let i = 0; i < 3 + 5 + 9; i++) await p6(0);
  await c6("st:next");
  await c6("bt:start");
  for (let i = 0; i < 24; i++) await p6(i % 4);
  await c6("st:next"); // values intro
  assert.ok(api6.log.at(-2).kind === "photo" && api6.log.at(-2).file.endsWith("/values_intro.jpg") && last6().kind === "send" && cbs(last6()).includes("vl:start"), "Ценности должны начинаться с фото-заставки");
  await t6("/book");
  await c6("overlay:close");
  assert.ok(cbs(last6()).includes("vl:start") || ((await store6.get(U6)).overlayMsgIds || []).length === 0, "Закрытие книги до старта Ценностей");
  await c6("vl:start");
  assert.ok(cbs(last6()).includes("vl:sp:0"), "vl:start должен открыть выбор сферы");
  await t6("/book");
  await c6("overlay:close");
  assert.equal(((await store6.get(U6)).overlayMsgIds || []).length, 0, "Закрытие книги убирает меню");
  await c6("vl:start");
  await c6("vl:sp:0");
  await c6("vl:gl:0");
  for (let i = 0; i < 12; i++) await c6("vl:d:" + i + ":0"); for (let i = 0; i < 3; i++) await p6(0);
  await c6("st:next"); // benefit intro
  assert.ok(api6.log.at(-2).kind === "photo" && api6.log.at(-2).file.endsWith("/benefit_intro.jpg") && last6().kind === "send" && cbs(last6()).includes("bf:start"), "Вторичные выгоды должны начинаться с фото-заставки");
  await t6("/back");
  assert.ok((await store6.get(U6)).navResult === "values" || await stepOf("values"), "/back с заставки Вторичных выгод должен вернуть на результат Ценностей");
  if (cbs(last6()).includes("vl:start")) await c6("vl:start");
  await c6("vl:sp:0");
  await c6("vl:gl:0");
  for (let i = 0; i < 12; i++) await c6("vl:d:" + i + ":0"); for (let i = 0; i < 3; i++) await p6(0);
  await c6("st:next");
  await c6("bf:start");
  assert.ok(cbs(last6()).includes("bf:sp:0"), "bf:start должен открыть выбор сферы");
  await t6("/book");
  await c6("overlay:close");
  assert.equal(((await store6.get(U6)).overlayMsgIds || []).length, 0, "Закрытие книги убирает меню");
  await c6("bf:sp:0");
  await c6("bf:gl:0");
  await c6("bf:need:freedom");
  await c6("bf:need_go");
  await c6("bf:nd:freedom");
  await c6("bf:nd_go");
  for (let i = 0; i < 20 && (await store6.get(U6)).activeTest; i++) {
    const last6m = [...api6.log].reverse().find((m) => m.kind !== "delete");
    const bb = ((last6m && last6m.extra && last6m.extra.reply_markup && last6m.extra.reply_markup.inline_keyboard) || []).flat().find((x) => String(x.callback_data || "").startsWith("bf:a:"));
    if (bb) await c6(bb.callback_data); else await p6(0);
  }
  assert.ok((await store6.get(U6)).results.benefit, "Вторичные выгоды не завершились");
  n = api6.log.length;
  await c6("bf:start");
  await c6("vl:start");
  await c6("str:start");
  assert.equal(api6.log.length, n, "Старые кнопки старта после прохождения этапа не должны ничего присылать");
  for (const m of api6.log) assert.equal(/[\u0451\u0401]/.test(m.text), false, "Буква е с точками в проходе заставок");
  console.log("✓ Заставки этапов, кнопки старта str:start/vl:start/bf:start, Колесо баланса картинкой, /back и возврат из книги; PNG Колеса " + pngs.join("/") + " мс");
}


console.log("\nВСЕ АВТОТЕСТЫ ПРОЙДЕНЫ УСПЕШНО!");

// Полный Паспорт героя: все 9 граней A..I, лимиты Telegram, без буквы е с точками
{
  const { calculatePassport, buildPassportMessages, buildFullPassportText, buildHeroCaption, PASSPORT } = await import("../src/passport.js");
  assert.deepEqual(PASSPORT.positions.map((p) => p.id), ["A", "B", "C", "D", "E", "F", "G", "H", "I"]);
  assert.equal(PASSPORT.arcana.length, 22);
  for (const [birth, gender] of [["10.02.1979", "f"], ["10.02.1979", "m"], ["23.11.1985", "f"]]) {
    const ps = calculatePassport(birth);
    assert.equal(Object.keys(ps.positions).length, 9);
    const msgs = buildPassportMessages(birth, gender);
    const all = msgs.join("\n");
    for (const p of PASSPORT.positions) assert.ok(all.includes("Грань " + p.id + " · " + p.name), birth + " " + gender + ": нет грани " + p.id);
    assert.ok(all.includes("ТВОЯ ПРИРОДА") && all.includes("Дополнительные особенности") && all.includes("Принятие решений"));
    for (const m of msgs) assert.ok(m.length <= 3800, "Сообщение паспорта длиннее 3800: " + m.length);
    const cap = buildHeroCaption({ name: "Майя", birth }, gender);
    assert.ok(cap.length <= 1000, "Подпись портрета длиннее 1000");
    assert.equal(/[\u0451\u0401]/.test(all + cap + buildFullPassportText(birth, gender)), false, "Буква е с точками в паспорте");
  }
  const storeP = new MemoryUserStore();
  const apiP = new MockTelegramApi();
  const UP = 909090;
  let pid = 1;
  const send = (u) => handleUpdate(u, apiP, storeP);
  const clickP = (data) => send({ update_id: pid++, callback_query: { id: "p" + pid, data, from: { id: UP }, message: { message_id: pid, chat: { id: UP } } } });
  const textP = (text) => send({ update_id: pid++, message: { message_id: pid, chat: { id: UP }, from: { id: UP }, text } });
  await send({ update_id: pid++, message: { message_id: pid, chat: { id: UP }, from: { id: UP }, text: "/start" } });
  await clickP("st:go_init");
  await textP("Майя");
  await textP("10.02.1979");
  await clickP("init:g:f");
  await clickP("st:next");
  const n0 = apiP.log.length;
  await clickP("st:done_elder");
  const heroMsgs = apiP.log.slice(n0);
  const portrait = heroMsgs.find((m) => m.kind === "photo" && /hero_f_portrait\.jpg$/.test(m.file || ""));
  assert.ok(portrait, "Нет портрета героя");
  assert.ok(portrait.text.length <= 1000, "Подпись портрета длиннее 1000");
  const passportMsgs = heroMsgs.filter((m) => m.kind !== "photo");
  assert.equal(passportMsgs.length, 2, "Сразу после портрета должен прийти PDF Паспорта");
  assert.equal(passportMsgs[1].kind, "document");
  assert.equal((((portrait.extra || {}).reply_markup || {}).inline_keyboard || []).flat().length, 0, "На портрете не должно быть кнопок-посредников");
  const docKb = (((passportMsgs[1].extra || {}).reply_markup || {}).inline_keyboard || []).flat();
  assert.equal(docKb.length, 1);
  assert.equal(docKb[0].callback_data, "st:done_hero");
  for (const m of heroMsgs) {
    assert.ok(m.text.length <= (m.kind === "photo" ? 1000 : 4096), "Превышен лимит Telegram на шаге героя");
    assert.equal(/[\u0451\u0401]/.test(m.text), false, "Буква е с точками на шаге героя");
  }
  const uP = await storeP.get(UP);
  for (const id of ["A", "B", "C", "D", "E", "F", "G", "H", "I"]) assert.ok(uP.results.hero.full.includes("Грань " + id + " · "), "В таблице результатов нет грани " + id);
  console.log("✓ Паспорт героя: портрет + полная «Твоя природа» + все 9 граней A..I (" + passportMsgs.length + " сообщений), сохранен в таблице результатов");
}

// PDF-буклет Паспорта героя
{
  const { renderPassportPdf, cleanupPdf, buildPassportHtml } = await import("../src/passportPdf.js");
  const t0 = Date.now();
  const res = await renderPassportPdf({ birth: "10.02.1979", name: "Майя" }, "f");
  const ms = Date.now() - t0;
  const buf = fs.readFileSync(res.pdfPath);
  assert.ok(buf.length > 10000, "PDF пустой");
  assert.equal(buf.subarray(0, 5).toString(), "%PDF-", "Файл не PDF");
  const pages = parseInt((await import("node:child_process")).execFileSync("pdfinfo", [res.pdfPath]).toString().match(/Pages:\s+(\d+)/)[1], 10);
  assert.ok(pages >= 3, "PDF должен быть многостраничным: " + pages);
  assert.ok(ms < 15000, "PDF собирается слишком долго: " + ms);
  assert.equal(/[\u0451\u0401]/.test(res.html), false, "Буква е с точками в PDF");
  for (const id of ["A", "B", "C", "D", "E", "F", "G", "H", "I"]) assert.ok(!res.html.includes("· Грань " + id + "<"), "На старте грани еще не открыты");
  assert.ok(res.html.includes("Твой исходный профиль") && res.html.includes("Что можно заметить"));
  assert.ok(buildPassportHtml({ birth: "10.02.1979", name: "Майя" }, "f", { includeAllFacets: true }).includes("· Грань I<"));
  assert.ok(buildPassportHtml({ birth: "10.02.1979", name: "Майя" }, "m").includes("hero_m_portrait"));
  cleanupPdf(res);
  assert.equal(fs.existsSync(res.dir), false, "Временная папка PDF не удалена");

  const storeM = new MemoryUserStore();
  const apiM = new MockTelegramApi();
  const UM = 808080;
  let mid = 1;
  const sendM = (u) => handleUpdate(u, apiM, storeM);
  const clickM = (data) => sendM({ callback_query: { id: "m" + mid++, data, from: { id: UM }, message: { message_id: 5, chat: { id: UM } } } });
  const textM = (text) => sendM({ message: { message_id: mid++, chat: { id: UM }, from: { id: UM }, text } });
  const lastM = () => apiM.log.at(-1);
  const kbM = () => (((lastM().extra || {}).reply_markup || {}).inline_keyboard || []).flat();
  await textM("/start");
  await clickM("st:go_init");
  await textM("Майя");
  await textM("10.02.1979");
  await clickM("init:g:f");
  await clickM("st:next");
  await clickM("st:done_elder");
  assert.equal(lastM().kind, "document", "PDF Паспорта должен приходить сразу под портретом");
  assert.equal(kbM().length, 1);
  assert.equal(kbM()[0].callback_data, "st:done_hero");
  await clickM("pass:pdf");
  assert.equal(lastM().kind, "document", "старый pass:pdf должен прислать PDF");
  assert.ok(path.basename(lastM().file) === "Паспорт_героя_Майя.pdf", "Имя файла: " + lastM().file);
  assert.ok(lastM().text.startsWith("✦ Паспорт героя · Майя (10.02.1979)"));
  assert.ok(kbM().some((b) => b.callback_data === "st:done_hero" && b.text === "Продолжить путь →"));
  assert.equal(fs.existsSync(lastM().file), false, "Временный PDF должен удаляться после отправки");
  await clickM("st:done_hero");
  let uM = await storeM.get(UM);
  assert.ok(uM.completedSteps.includes("hero"));
  await textM("Моя таблица результатов");
  await clickM("tbl:hero");
  assert.equal(lastM().kind, "document", "Из таблицы должен приходить PDF Паспорта");
  assert.ok(kbM().some((b) => b.callback_data === "tbl:back" && b.text === "← Назад в Дневник"));
  for (const m of apiM.log) assert.equal(/[\u0451\u0401]/.test(m.text), false, "Буква е с точками: " + m.text.slice(0, 80));
  console.log("✓ PDF-буклет Паспорта героя (старт: природа + главный аркан): " + pages + " стр., " + ms + " мс; PDF сразу под портретом, старый pass:pdf и таблица результатов");
}

// Листание длинных итогов слайдами на месте
{
  const { splitResultSlides } = await import("../src/bot.js");
  const apiP = new MockTelegramApi();
  const storeP = new MemoryUserStore();
  const UP = 777009;
  const clickP = (data) => handleUpdate({ callback_query: { id: "cqp", from: { id: UP }, message: { message_id: 9, chat: { id: UP } }, data } }, apiP, storeP);
  const lastP = () => apiP.log.at(-1);
  const kbP = () => (lastP().extra && lastP().extra.reply_markup && lastP().extra.reply_markup.inline_keyboard) || [];
  let u = await storeP.get(UP);
  u.results = u.results || {};
  u.results.cards = { title: "Выбор карты", point: "Точка 0", full: "Короткий итог.\n\nВсе помещается на один экран." };
  const longParas = [];
  for (let i = 1; i <= 6; i++) longParas.push("РАЗДЕЛ " + i + "\nАбзац номер " + i + ". " + "Здесь идет текст итога, который читается с телефона и должен попасть на свой слайд целиком. ".repeat(3));
  u.results.values = { title: "Система ценностей", point: "Точка А", full: longParas.join("\n\n") };
  await storeP.save(UP, u);

  await clickP("tbl:cards");
  assert.equal(apiP.log.at(-2).kind, "photo", "Итог приходит фото-шапкой");
  assert.ok(apiP.log.at(-2).file.endsWith("/res_banner_default.jpg"));
  assert.equal(lastP().kind, "send", "Текст итога широким сообщением");
  assert.ok(lastP().text.startsWith("<b>✦ РЕЗУЛЬТАТ ТЕСТА · ВЫБОР КАРТЫ</b>"));
  assert.ok(!kbP().flat().some((b) => String(b.callback_data).startsWith("res:")), "Короткий итог без кнопок листания");
  assert.ok(kbP().flat().some((b) => b.callback_data === "tbl:back"));

  await clickP("tbl:values");
  u = await storeP.get(UP);
  assert.ok(u.resultPager && u.resultPager.pages.length >= 2, "Длинный итог должен делиться на слайды");
  const pages = u.resultPager.pages;
  assert.equal(apiP.log.at(-2).kind, "photo");
  assert.ok(apiP.log.at(-2).file.endsWith("/res_banner_values.jpg"), "Шапка ценностей");
  assert.equal(lastP().kind, "send", "Текст итога широким сообщением");
  assert.equal(u.resultPager.pages.join("\n\n").replace(/<\/?b>/g, "").replace(/✦ РЕЗУЛЬТАТ ТЕСТА · СИСТЕМА ЦЕННОСТЕЙ/g, "").replace(/\s+/g, " ").trim(), (u.results.values.full).replace(/\s+/g, " ").trim(), "Слайды вместе дают весь текст итога");
  for (const p of pages) {
    assert.equal((p.match(/<b>/g) || []).length, (p.match(/<\/b>/g) || []).length, "Жирные теги закрыты на каждом слайде");
    assert.ok(p.length <= 900, "Слайд помещается на экран телефона");
  }
  for (const p of pages) assert.ok(p.startsWith("<b>✦ РЕЗУЛЬТАТ ТЕСТА · СИСТЕМА ЦЕННОСТЕЙ</b>"), "Каждый слайд начинается с жирного заголовка капсом");
  for (const p of pages) assert.ok(p.replace(/<\/?b>/g, "").length <= 1024, "Подпись фото не длиннее 1024");
  assert.ok(pages.some((p) => p.includes("<b>РАЗДЕЛ 3</b>")), "Заголовки разделов остаются жирными");
  assert.deepEqual(kbP()[0].map((b) => b.callback_data), ["res:slide:" + (pages.length - 1), "res:noop", "res:slide:1"]);
  assert.equal(kbP()[0][1].text, "1 / " + pages.length);
  assert.equal(kbP()[1][0].callback_data, "tbl:back", "Кнопка продолжения остается под слайдами");

  const nBefore = apiP.log.length;
  await clickP("res:slide:1");
  assert.equal(apiP.log.length, nBefore + 1);
  assert.equal(lastP().kind, "edit", "Листание меняет текст на месте");
  assert.equal(lastP().text, pages[1]);
  assert.equal(kbP()[0][1].text, "2 / " + pages.length);
  assert.equal(kbP()[1][0].callback_data, "tbl:back");
  await clickP("res:slide:0");
  assert.equal(lastP().text, pages[0]);
  await clickP("res:noop");
  u = await storeP.get(UP);
  assert.equal(u.resultPager.idx, 0);
  assert.deepEqual(splitResultSlides("Коротко."), ["Коротко."]);
  for (const m of apiP.log) assert.equal(/[\u0451\u0401]/.test(m.text), false, "Буква е с точками в листании итогов");
  console.log("✓ Длинные итоги листаются слайдами на месте (◀️ 1 / N ▶️), короткие остаются одним сообщением");
}

// Квадратное видео Старца у костра 1080x1080; итоги с плоской шапкой; результаты сохраняются и перезаписываются при перепрохождении
{
  const { execFileSync } = await import("node:child_process");
  for (const g of ["f", "m"]) {
    const fp = path.join(CONTENT_DIR, "..", "media", "elder_strategy_" + g + ".mp4");
    const dims = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", fp]).toString().trim();
    assert.equal(dims, "1080,1080", "Видео elder_strategy_" + g + " должно быть квадратным 1080x1080");
    assert.deepEqual([VIDEO_META["elder_strategy_" + g].width, VIDEO_META["elder_strategy_" + g].height], [1080, 1080]);
  }

  const apiR = new MockTelegramApi();
  const storeR = new MemoryUserStore();
  const UR = 777011;
  const tR = (text) => handleUpdate({ message: { from: { id: UR }, chat: { id: UR }, text } }, apiR, storeR);
  const cR = (data) => handleUpdate({ callback_query: { id: "cqr", from: { id: UR }, message: { message_id: apiR.lastMsgId || 1, chat: { id: UR } }, data } }, apiR, storeR);
  const pR = async (optIdx = 0) => {
  { const lastS = [...apiR.log].reverse().find((m) => m.kind !== "delete"); const st = ((lastS && lastS.extra && lastS.extra.reply_markup && lastS.extra.reply_markup.inline_keyboard) || []).flat().find((x) => /^str:stage:/.test(String(x.callback_data || ""))); if (st) await cR(st.callback_data); }
    const last = [...apiR.log].reverse().find((m) => m.kind !== "delete");
    const cur = ((last && last.extra && last.extra.reply_markup && last.extra.reply_markup.inline_keyboard) || []).flat()
      .filter((x) => /^(str|km):\d+:/.test(String(x.callback_data || "")));
    if (cur.length) return cR(cur[Math.min(optIdx, cur.length - 1)].callback_data);
    return handleUpdate({ poll_answer: { poll_id: apiR.lastPoll.pollId, user: { id: UR }, option_ids: [optIdx] } }, apiR, storeR);
  };
  const lastR = () => apiR.log.at(-1);
  await tR("/start");
  await cR("st:go_init");
  await tR("Тест");
  await tR("10021979");
  await cR("init:g:f");
  await cR("st:next");
  await cR("st:done_elder");
  await cR("st:done_hero");
  await cR("card:open");
  await cR("card:pick:1");
  await cR("st:next");
  for (let i = 0; i < 10; i++) await pR(0);
  await cR("str:result");
  let u = await storeR.get(UR);
  assert.ok(u.results.strategy && u.results.strategy.full, "Итог стратегии сохраняется в таблицу результатов");
  assert.equal(apiR.log.at(-2).kind, "photo", "Итог стратегии приходит с плоской шапкой");
  assert.ok(apiR.log.at(-2).file.endsWith("/res_banner_strategy.jpg"));
  assert.equal(lastR().kind, "send", "Текст итога широким сообщением");
  assert.ok(lastR().text.startsWith("<b>✦ РЕЗУЛЬТАТ ТЕСТА · ТВОЯ СТРАТЕГИЯ ВЫБОРА</b>"));
  const firstFull = u.results.strategy.full;
  const firstLead = u.results.strategy.lead;
  const keysBefore = Object.keys(u.results).sort().join(",");

  // Назад и перепройти стратегию с другими ответами
  for (let i = 0; i < 14 && !((await storeR.get(UR)).activeTest && (await storeR.get(UR)).activeTest.id === "strategy"); i++) await tR("/back");
  u = await storeR.get(UR);
  if (!(u.activeTest && u.activeTest.id === "strategy")) {
    // если /back вернул на заставку шага, открыть стратегию заново через текущий шаг
    await tR("Продолжить путь");
  }
  u = await storeR.get(UR);
  if (u.activeTest && u.activeTest.elderShown) {
    // /back с итога ведет к видео Старца, еще один /back — к последнему вопросу
    await tR("/back");
    u = await storeR.get(UR);
  }
  assert.equal(u.activeTest && u.activeTest.id, "strategy", "/back возвращает к вопросам стратегии");
  for (let i = 0; i < 10; i++) await pR(3);
  await cR("str:result");
  u = await storeR.get(UR);
  assert.equal(Object.keys(u.results).sort().join(","), keysBefore, "Перепрохождение не создает дублей в таблице результатов");
  assert.ok(u.results.strategy.full !== firstFull || u.results.strategy.lead !== firstLead, "После перепрохождения итог стратегии должен стать новым: " + firstLead + " / " + u.results.strategy.lead);
  await tR("Моя таблица результатов");
  const tableText = lastR().text;
  assert.equal((tableText.match(/ТВОЯ СТРАТЕГИЯ ВЫБОРА/g) || []).length, 1, "В таблице стратегия указана один раз");
  assert.ok(tableText.includes(u.results.strategy.lead), "В таблице показан последний итог стратегии");

  // Все пройденные тесты попадают в таблицу результатов
  for (const id of ["hero", "cards", "strategy"]) assert.ok(u.results[id], "Нет результата " + id + " в таблице");
  console.log("✓ Видео Старца у костра 1080x1080; итоги с плоской шапкой и заголовком капсом; перепрохождение перезаписывает результат без дублей (" + firstLead + " -> " + u.results.strategy.lead + ")");
}
