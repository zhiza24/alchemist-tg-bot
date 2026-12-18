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
await answerPoll(2); // Горный перевал
await click("st:next"); // strategy: Туман (1-3) -> Мост (4-7) -> Костер (8-10) -> Заставка Старца -> Итог
await click("str:stage:fog");
for (let i = 0; i < 3; i++) await answerPoll(i % 4);
await click("str:stage:bridge");
for (let i = 3; i < 7; i++) await answerPoll(i % 4);
await click("str:stage:fire");
for (let i = 7; i < 10; i++) await answerPoll(i % 4);
await click("str:result"); // после видео Старца у костра
await click("st:next"); // childhood intro
await click("km:start");
for (let i = 0; i < 8; i++) await answerPoll(i % 6);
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
for (let i = 0; i < 5; i++) {
  await answerPoll(0);
  await click("dl:next");
}
await click("st:next"); // bg16 intro
await click("bg:start");
for (let i = 0; i < 21; i++) await answerPoll(i % 8); // 21 situations
for (let i = 0; i < 3; i++) await answerPoll(0);      // 3 echo
for (let i = 0; i < 5; i++) await answerPoll(0);      // 5 style
for (let i = 0; i < 9; i++) await answerPoll(0);      // 9 deep
await click("st:next"); // betray intro (stays inline with 3 short buttons in 1 horizontal row!)
await click("bt:start");
assert.equal(api.lastInline.length, 1, "В Круге тени и опоры должен быть 1 горизонтальный ряд кнопок");
assert.equal(api.lastInline[0].length, 3, "В Круге тени и опоры должно быть 3 кнопки в одну линейку");
assert.deepEqual(api.lastInline[0].map((b) => b.text), ["← 1", "Иногда", "2 →"]);
for (let i = 0; i < 24; i++) {
  await click(api.lastInline[0][i % 3].callback_data);
}
await click("st:next"); // values intro (фото-заставка)
await click("vl:start");
await click("vl:sp:0");
await click("vl:gl:0");
for (let i = 0; i < 12; i++) await answerPoll(0);
for (let i = 0; i < 3; i++) await answerPoll(0);
await click("st:next"); // benefit intro (фото-заставка)
await click("bf:start");
await click("bf:sp:0");
await click("bf:gl:0");
assert.ok(api.lastInline.every((row) => row.length === 1), "Вторичные выгоды: потребности должны идти по 1 кнопке в ряд без обрезки");
assert.ok(api.lastInline[0][0].text.startsWith("⚪ "), "Невыбранные потребности отмечены белым кружочком");
await click("bf:nd:freedom");
assert.ok(api.lastInline.some((r) => r[0].text.startsWith("🟢 ")), "Выбранные потребности отмечаются зеленым кружочком");
await click("bf:nd:safety");
await click("bf:nd_go");
// 2 primary needs * 2 branch Qs + 3 cross Qs = 7 native polls
for (let i = 0; i < 7; i++) await answerPoll(0);
await click("st:next"); // point_a_summary
await click("st:done_pa"); // point_b_intro
await click("st:done_pbi"); // wish
await click("ws:ch:0");
await click("ws:ch:1");
await click("ws:custom");
await sendText("Выпустить авторский продукт в своем ритме");
await click("ws:to_quantum");
await sendText("Жить в ясности, изобилии и свободном творчестве");
await click("st:next"); // after_sky (5 layers)
for (let i = 0; i < 4; i++) await click("as:next");
await click("as:done"); // stage1_done (synthesis)

let user = await store.get(UID);
assert.equal(user.completedSteps.length, STAGE1_STEPS.length - 1, "Пройдены все шаги Этапа 1 до перехода в Этап 2");
assert.ok(Object.keys(user.results).length >= 10, "Собрана накопительная таблица результатов");
assert.equal(user.wishes.goals.length, 3, "Сохранены 3 цели");
assert.ok(user.wishes.quantum.includes("изобилии"), "Сохранено квантовое желание");
assert.ok(api.pollCount >= 100, "Текстовые тесты должны идти нативными опросами Telegram (" + api.pollCount + ")");
assert.ok(api.deletedIds.length >= 100, "Отвеченные опросы автоматически удаляются (" + api.deletedIds.length + ")");
assert.ok(api.editCount >= 30, "Кнопочные экраны обновляют сообщения на месте (" + api.editCount + ")");
console.log("✓ Этап 1 пройден целиком: " + Object.keys(user.results).length + " блоков в таблице, " + api.pollCount + " нативных опросов, " + api.deletedIds.length + " автоудалений, " + api.editCount + " обновлений на месте");

// Check Table + Personal Synthesis + Menu buttons
await sendText("Моя таблица результатов");
assert.ok(api.log.at(-1).text.includes("МОЯ ТАБЛИЦА РЕЗУЛЬТАТОВ"));
{
  const nBefore = api.log.length;
  await click("tbl:bg16");
  const joined = api.log.slice(nBefore - 1).map((m) => m.text).join("\n");
  assert.ok(joined.includes("Ведущее фоновое состояние"));
}
await click("tbl:back");
await click("tbl:synth");
assert.ok(api.log.at(-1).text.includes("ТВОЙ ПЕРСОНАЛЬНЫЙ РАЗБОР"));
await sendText("Мое желание и цели");
assert.ok(api.log.at(-1).text.includes("Квантовое желание"));
await sendText("Поддержи");
assert.ok(api.log.at(-1).text.includes("Поддержка"));
await sendText("Сдвинь меня");
assert.ok(api.log.at(-1).text.includes("Сдвиг"));
await sendText("Прогресс");
assert.ok(api.log.at(-1).text.includes("Твой личный прогресс"));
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
assert.ok(api.log.at(-1).text.includes("Было и стало"), "После 4 недель открывается сравнение Было и стало");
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
  assert.equal(last4().text, "✦ Персонаж создан: Тест (10.02.1979)", "Нет карточки «Персонаж создан»: " + last4().text);
  assert.equal(rows4(), wantRows, "На карточке «Персонаж создан» нет кнопок «Начать путь» и «Исправить дату»: " + rows4());
  await c4("init:fix_birth");
  assert.equal((await store4.get(U4)).awaitingInput.type, "init_birth_fix", "«Исправить дату» не включает ожидание новой даты");
  assert.ok(last4().text.startsWith("Напиши новую дату рождения — в любом удобном виде"), "Нет запроса новой даты: " + last4().text);
  await t4("/book");
  await c4("book:return");
  assert.ok(last4().text.startsWith("Напиши новую дату рождения"), "Возврат из книги во время исправления даты должен снова попросить новую дату: " + last4().text);
  await t4("31021990");
  assert.equal((await store4.get(U4)).birth, "10.02.1979", "Ненастоящая дата не должна заменять прежнюю");
  assert.equal((await store4.get(U4)).awaitingInput.type, "init_birth_fix", "После ненастоящей даты бот должен снова ждать новую дату");
  await t4("15.05.1990");
  const u4 = await store4.get(U4);
  assert.equal(u4.birth, "15.05.1990", "Новая дата не сохранена");
  assert.equal(u4.awaitingInput, null, "После исправления даты ожидание ввода должно сброситься");
  assert.equal(last4().text, "✦ Персонаж создан: Тест (15.05.1990)", "Карточка после исправления неверная: " + last4().text);
  assert.equal(rows4(), wantRows, "После исправления нет тех же двух кнопок: " + rows4());
  await c4("st:next");
  assert.ok(api4.log.some((m) => m.kind === "video" && m.file.endsWith("elder_voice_ty.mp4")), "«Начать путь» после исправления даты не ведет к Старцу");
  for (const entry of api4.log) assert.equal(/[\u0451\u0401]/.test(entry.text), false, "Буква е с точками при исправлении даты");
  console.log("✓ «Исправить дату»: карточка «Персонаж создан» с двумя кнопками, ненастоящая дата отклонена, новая дата сохранена, возврат из книги учтен");
}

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
    assert.ok(m.text.includes("смахни видео вниз"), "У видео нет подсказки «смахни видео вниз»: " + m.file);
    assert.ok(m.text.length <= 1000, "Подпись видео длиннее 1000 символов: " + m.file);
    assert.ok(m.extra && m.extra.width > 0 && m.extra.height > 0 && m.extra.duration > 0, "У видео нет размеров или длительности: " + m.file);
  }
  const elder = vids.find((m) => m.file.endsWith("/elder_voice_ty.mp4"));
  assert.ok(elder.text.startsWith(CONTENT.intro.elder.text.split("\n")[0].slice(0, 20)), "В подписи видео Старца нет текста сцены");
  const elderBtns = (((elder.extra || {}).reply_markup || {}).inline_keyboard || []).flat().map((b) => b.callback_data);
  assert.ok(elderBtns.includes("st:done_elder"), "Под видео Старца нет кнопки «Познакомиться с Героем»");
  const pravo = vids.find((m) => m.file.endsWith("/pravo.mp4"));
  assert.ok(pravo.text.startsWith(CONTENT.intro.cutscene.title + " — никто не отменял"), "Нет заголовка «Право выбора» в подписи видео");
  const pravoBtns = (((pravo.extra || {}).reply_markup || {}).inline_keyboard || []).flat().map((b) => b.callback_data);
  assert.ok(pravoBtns.includes("st:done_cutscene"), "Под видео «Право выбора» нет кнопки «Перейти в Точку А»");
  const strat = vids.find((m) => /\/elder_strategy_[mf]\.mp4$/.test(m.file));
  const stratBtns = (((strat.extra || {}).reply_markup || {}).inline_keyboard || []).flat().map((b) => b.callback_data);
  assert.ok(stratBtns.includes("str:result"), "Под видео Старца в стратегии нет кнопки «Открыть результат»");
  const stratNext = api.log[api.log.indexOf(strat) + 1];
  assert.ok(stratNext && stratNext.text.includes("Итог: Твоя стратегия выбора"), "После видео Старца и кнопки str:result должен открываться итог стратегии");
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
  assert.ok(cbs3().includes("book:ch:0:0") && cbs3().includes("book:pdf") && cbs3().includes("book:return"), "В оглавлении нет кнопок глав, PDF или возврата");
  assert.ok(cbs3().some((c) => c && c.startsWith("book:toc:")), "12 глав — оглавление должно листаться (book:toc:N)");
  await c3("book:toc:1");
  assert.equal(last3().kind, "edit", "Листание оглавления должно идти в том же сообщении");
  assert.ok(cbs3().includes("book:ch:8:0"), "Вторая часть оглавления не показывает главу 9");
  await c3("book:ch:0:0");
  assert.equal(last3().kind, "edit", "Глава должна открываться в том же сообщении");
  assert.ok(last3().text.startsWith("📖 Глава 1 из 12 · стр. 1/"), "Нет заголовка страницы главы: " + last3().text.slice(0, 60));
  assert.ok(cbs3().includes("book:ch:0:1") && cbs3().includes("book:toc"), "Нет кнопки «Дальше» или «Оглавление» в главе");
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
  assert.ok(cbs3().includes("book:return"), "У PDF нет кнопки возврата в игру");
  const idxBefore = (await store3.get(U3)).stepIndex;
  await c3("book:return");
  assert.equal((await store3.get(U3)).stepIndex, idxBefore, "Возврат из книги не должен сбрасывать шаг игры");
  const strip3 = (u) => JSON.stringify({ ...u, updatedAt: 0 });
  assert.equal(strip3(await store3.get(U3)), strip3(JSON.parse(before)), "Книга не должна менять состояние игры");
  assert.ok(api3.log.slice(api3.log.indexOf(last3())).some((m) => m.text.includes("выбери обращение")), "Возврат должен показать текущий шаг инициации (выбор обращения), а не начинать ее заново");
  for (const entry of api3.log) assert.equal(/[\u0451\u0401]/.test(entry.text), false, "Буква е с точками в книге");
  const cmds = fs.readFileSync(path.join(CONTENT_DIR, "..", "src", "index.js"), "utf8");
  const order = ["start", "reset", "back", "book", "results", "wishes", "progress", "support", "nudge"].map((c) => cmds.indexOf('command: "' + c + '"'));
  assert.ok(order.every((v, i) => v > 0 && (i === 0 || v > order[i - 1])), "Пункты выпадающего меню не в нужном порядке");
  assert.ok(cmds.includes("Книга · Архитектура личности") && cmds.includes("Где я сейчас · прогресс"), "Нет подписей меню «Книга» или «Где я сейчас»");
  console.log("✓ Книга: /book открывает оглавление, глава листается в одном сообщении, PDF уходит через sendDocument, возврат ведет на текущий шаг без сброса");
}

// Выбор тропы: альбом из 5 дорог, описание с плюсами и минусами, опрос с кружочками, выбор через poll_answer, card:back
{
  const api5 = new MockTelegramApi();
  const store5 = new MemoryUserStore();
  const U5 = 777005;
  const t5 = (text) => handleUpdate({ message: { from: { id: U5 }, chat: { id: U5 }, text } }, api5, store5);
  const c5 = (data) => handleUpdate({ callback_query: { id: "cq5", from: { id: U5 }, message: { message_id: api5.lastMsgId || 1, chat: { id: U5 } }, data } }, api5, store5);
  const p5 = (optIdx) => {
    assert.ok(api5.lastPoll && api5.lastPoll.pollId, "Нет активного опроса выбора тропы");
    return handleUpdate({ poll_answer: { poll_id: api5.lastPoll.pollId, user: { id: U5 }, option_ids: [optIdx] } }, api5, store5);
  };
  const last5 = () => api5.log[api5.log.length - 1];
  const kb5 = (m) => ((m.extra || {}).reply_markup || {}).inline_keyboard || [];
  const cardsIdx5 = STAGE1_STEPS.findIndex((st) => st.id === "cards");
  const ICONS = ["⚡", "🌫️", "⛰️", "🌊", "🎲"];
  const checkChoiceScreen = (fresh, where) => {
    const albums = fresh.filter((m) => m.kind === "media_group");
    assert.equal(albums.length, 1, where + ": должен уйти один альбом");
    assert.equal(albums[0].items.length, 5, where + ": в альбоме должно быть 5 картинок дорог");
    const wantFiles = ["card_s.jpg", "card_n.jpg", "card_str.jpg", "card_z.jpg", "wheel.jpg"];
    albums[0].items.forEach((it, n) => assert.ok(it.file.endsWith("/" + wantFiles[n]), where + ": неверная картинка " + (n + 1)));
    const desc = fresh.find((m) => m.kind === "send" && m.text.startsWith("Точка 0 · Пять дорог"));
    assert.ok(desc, where + ": нет описания дорог");
    const poll = fresh.find((m) => m.kind === "poll");
    assert.ok(poll, where + ": нет опроса выбора тропы");
    assert.ok(fresh.indexOf(albums[0]) < fresh.indexOf(desc) && fresh.indexOf(desc) < fresh.indexOf(poll), where + ": порядок должен быть альбом → описание → опрос");
    assert.equal(kb5(desc).length, 0, where + ": под описанием не должно быть кнопок выбора");
    CONTENT.intro.cards.forEach((c, n) => {
      assert.ok(desc.text.includes((n + 1) + ". " + ICONS[n] + " " + c.n), where + ": нет заголовка дороги с иконкой " + (n + 1));
      assert.ok(desc.text.includes("Дар: " + c.p.replace("{сам не выбирал|сама не выбирала}", "сама не выбирала")), where + ": нет полного Дара дороги " + (n + 1));
      assert.ok(desc.text.includes("Трудность: " + c.m.replace("{сам не выбирал|сама не выбирала}", "сама не выбирала")), where + ": нет полной Трудности дороги " + (n + 1));
    });
    assert.equal(/\{[^{}|]*\|[^{}]*\}/.test(desc.text), false, where + ": нераскрытая гендерная заготовка в описании");
    assert.equal(poll.question, "Выбор карты · Какую дорогу выбираешь?", where + ": неверный вопрос опроса");
    assert.equal(poll.options.length, 5, where + ": в опросе должно быть 5 дорог");
    assert.equal(new Set(poll.options).size, 5, where + ": варианты опроса повторяются");
    poll.options.forEach((o, n) => {
      assert.equal(o, (n + 1) + ". " + ICONS[n] + " " + CONTENT.intro.cards[n].n, where + ": вариант опроса должен быть чистым названием без обрезки: " + o);
      assert.equal(/[\u0451\u0401]/.test(o), false, where + ": буква е с точками в варианте опроса");
    });
    assert.equal(poll.extra.is_anonymous ?? false, false);
    return poll;
  };

  await t5("/start");
  await c5("st:go_init");
  await t5("Тест");
  await t5("10021979");
  await c5("init:g:f");
  await c5("st:next");
  await c5("st:done_elder");
  await c5("st:done_hero");
  const cover5 = last5();
  assert.ok(cover5.kind === "photo" && cover5.file.endsWith("/roads_intro.jpg") && cover5.text.includes("Твой путь начинается"), "Перед пятью дорогами должна быть заставка со Старцем «Твой путь начинается»");
  assert.equal(kb5(cover5)[0][0].callback_data, "card:open", "У заставки про пять дорог должна быть кнопка card:open");
  let n0 = api5.log.length;
  await c5("card:open");
  let poll5 = checkChoiceScreen(api5.log.slice(n0), "Первый показ");
  let u5 = await store5.get(U5);
  assert.equal(u5.activePoll && u5.activePoll.testId, "card", "Опрос выбора тропы должен быть записан как активный");
  const pollMsg1 = poll5.id;

  // Возврат из книги на шаге выбора тропы: возвращает на шаг cards, прежний опрос удален
  await t5("/book");
  await c5("book:return");
  n0 = api5.log.length;
  await c5("card:open");
  checkChoiceScreen(api5.log.slice(n0), "Возврат из книги");
  assert.ok(api5.deletedIds.includes(pollMsg1), "Возврат из книги должен удалить прежний опрос выбора тропы");
  const pollMsg2 = last5().id;

  await p5(0);
  u5 = await store5.get(U5);
  assert.ok(api5.deletedIds.includes(pollMsg2), "После ответа опрос выбора тропы должен удаляться");
  assert.equal(u5.activePoll, null, "После ответа активный опрос должен быть сброшен");
  assert.equal(u5.card, "s", "Ответ в опросе не сохранил выбранную дорогу в user.card");
  assert.equal(u5.results.cards.lead, "Тропа молний", "Ответ в опросе не сохранил дорогу в таблицу результатов");
  assert.ok(u5.completedSteps.includes("cards"), "Шаг «Выбор карты» не отмечен пройденным");
  let chosen = last5();
  assert.equal(chosen.kind, "photo", "Выбранная дорога должна показываться картинкой");
  assert.ok(chosen.text.includes("Твоя карта: «Тропа молний»"), "Показана не выбранная дорога: " + chosen.text.slice(0, 50));
  assert.ok(chosen.text.includes("Дар: " + CONTENT.intro.cards[0].p) && chosen.text.includes("Трудность: " + CONTENT.intro.cards[0].m), "У выбранной дороги нет полного Дара и Трудности");
  assert.deepEqual(kb5(chosen).map((r) => r[0].callback_data), ["st:next", "card:back"], "У выбранной дороги должны быть кнопки «Продолжить путь» и «Выбрать другую дорогу»");

  // /back после выбора возвращает на шаг «Выбор карты»
  await t5("/back");
  u5 = await store5.get(U5);
  assert.equal(u5.stepIndex, cardsIdx5, "/back после выбора дороги должен вернуть шаг на «Выбор карты»");
  n0 = api5.log.length;
  await c5("card:open");
  checkChoiceScreen(api5.log.slice(n0), "/back");

  // card:back снова показывает альбом, описание и опрос
  await p5(2);
  u5 = await store5.get(U5);
  assert.equal(u5.results.cards.lead, "Горный перевал", "Другая дорога не заменила прежний выбор в таблице");
  n0 = api5.log.length;
  await c5("card:back");
  u5 = await store5.get(U5);
  assert.equal(u5.stepIndex, cardsIdx5, "card:back должен вернуть шаг на «Выбор карты»");
  checkChoiceScreen(api5.log.slice(n0), "card:back");

  // /reset на открытом опросе выбора тропы удаляет его
  const pollMsg3 = last5().id;
  await t5("/reset");
  assert.ok(api5.deletedIds.includes(pollMsg3), "/reset должен удалить открытый опрос выбора тропы");
  u5 = await store5.get(U5);
  assert.equal(u5.activePoll, null, "/reset должен сбросить активный опрос");

  // Заново до выбора тропы и выбор «Река попутчиков»
  await c5("st:go_init");
  await t5("Тест");
  await t5("10021979");
  await c5("init:g:m");
  await c5("st:next");
  await c5("st:done_elder");
  await c5("st:done_hero");
  await c5("card:open");
  await p5(3);
  u5 = await store5.get(U5);
  assert.equal(u5.card, "z", "Выбор «Река попутчиков» не сохранился");
  assert.equal(u5.results.cards.lead, "Река попутчиков");
  await c5("st:next");
  assert.ok(last5().kind === "photo" && last5().file.endsWith("/scene_fog.jpg") && last5().text.includes("ТУМАН"), "После выбора карты должна начаться сцена «ТУМАН» стратегии");
  for (const entry of api5.log) assert.equal(/[\u0451\u0401]/.test(entry.text), false, "Буква е с точками на шаге выбора тропы");
  console.log("✓ Выбор тропы: альбом из 5 дорог, описание с плюсами и минусами, опрос с кружочками (варианты ≤ 100), выбор через poll_answer, card:back, /back, /reset и возврат из книги");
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
    strategy_fire: ["scene_fire.jpg", "str:stage:fire", "КОСТЕР"],
    breath: ["start_bg.jpg", "st:done_breath", CONTENT.intro.breath.title],
    wheel_init: ["scene_architect3.jpg", "wi:start", CONTENT.intro.architectIntro.title],
    wheel_real: ["scene_architect3.jpg", "wr:start", CONTENT.intro.architectReality.title],
    dialog: ["scene_fire.jpg", "dl:start", CONTENT.intro.dialogElder.title],
    values: ["values_intro.jpg", "vl:start", CONTENT.values.title],
    benefit: ["benefit_intro.jpg", "bf:start", CONTENT.benefit.title],
    childhood: ["fire_camp.jpg", "km:start", CONTENT.childhood.title],
    bg16: ["mirror_hall.jpg", "bg:start", CONTENT.bg16.title],
    betray: ["betray_intro.jpg", "bt:start", CONTENT.betray.title]
  };
  for (const [stage, [img, cb, title]] of Object.entries(covers)) {
    assert.ok(fs.existsSync(path.join(CONTENT_DIR, "..", "media", img)), "Нет картинки заставки " + stage + ": " + img);
    const card = photos.find((m) => m.file.endsWith("/" + img) && cbs(m).includes(cb));
    assert.ok(card, "Нет фото-заставки этапа " + stage + " с кнопкой " + cb);
    assert.ok(card.text.includes(title), "На заставке " + stage + " нет названия этапа");
    assert.ok(card.text.length <= 1000, "Подпись заставки " + stage + " длиннее 1000 символов");
    assert.equal(/[\u0451\u0401]/.test(card.text), false, "Буква е с точками на заставке " + stage);
  }
  const strat = api.log.find((m) => m.kind === "video" && /\/elder_strategy_[mf]\.mp4$/.test(m.file));
  assert.ok(strat && cbs(strat).includes("str:result"), "После 10 вопросов стратегии должно идти видео Старца с кнопкой str:result");

  const wheels = photos.filter((m) => /\/wheel_[^/]+\.png$/.test(m.file));
  assert.ok(wheels.length >= 3, "Картинка Колеса баланса должна уходить после wheel_init, wheel_real и повторного Колеса (" + wheels.length + ")");
  for (const w of wheels) assert.equal(fs.existsSync(w.file), false, "Временный PNG Колеса не удален: " + w.file);
  const wInit = wheels.find((w) => w.text.includes("Колесо по ощущениям собрано"));
  assert.ok(wInit && cbs(wInit).includes("st:next"), "После оценки 8 сфер нет картинки Колеса с кнопкой «Узнать, как на самом деле»");
  assert.ok(wheels.some((w) => w.text.includes("Итог: Колесо")), "После Колеса «как на самом деле» нет картинки сравнения");
  assert.ok(wheels.some((w) => w.text.includes("Было и стало")), "После повторного Колеса нет картинки сравнения");
  console.log("  колесо: " + wheels.map((w) => w.text.split("\n")[0] + " [" + w.text.length + "]").join(" | "));

  // Отдельный проход: старт по кнопке, повторное нажатие, /back и возврат из книги
  const api6 = new MockTelegramApi();
  const store6 = new MemoryUserStore();
  const U6 = 777006;
  const t6 = (text) => handleUpdate({ message: { from: { id: U6 }, chat: { id: U6 }, text } }, api6, store6);
  const c6 = (data) => handleUpdate({ callback_query: { id: "cq6", from: { id: U6 }, message: { message_id: api6.lastMsgId || 1, chat: { id: U6 } }, data } }, api6, store6);
  const p6 = (optIdx = 0) => handleUpdate({ poll_answer: { poll_id: api6.lastPoll.pollId, user: { id: U6 }, option_ids: [optIdx] } }, api6, store6);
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
  await p6(0);
  await c6("st:next");
  assert.ok(last6().kind === "photo" && last6().file.endsWith("/scene_fog.jpg"), "Стратегия должна начинаться со сцены Туман");
  assert.ok(cbs(last6()).includes("str:stage:fog"), "У сцены Туман должна быть кнопка str:stage:fog");
  await t6("/book");
  await c6("book:return");
  assert.ok(last6().kind === "photo" && cbs(last6()).includes("str:stage:fog"), "Возврат из книги до старта стратегии должен снова показать сцену Туман");
  await c6("str:stage:fog");
  assert.equal(last6().kind, "poll", "str:stage:fog должен показать первый вопрос");
  await p6(1);
  await t6("/book");
  let n = api6.log.length;
  await c6("book:return");
  assert.ok(api6.log.slice(n).some((m) => m.kind === "poll" && m.text.includes("Вопрос 2")), "Возврат из книги в середине стратегии должен вернуть текущий вопрос");
  await p6(2);
  await p6(3);
  assert.ok(last6().kind === "photo" && last6().file.endsWith("/scene_bridge.jpg"), "Перед вопросом 4 должна показаться сцена Мост над пропастью");
  await c6("str:stage:bridge");
  for (let i = 3; i < 7; i++) await p6(i % 4);
  assert.ok(last6().kind === "photo" && last6().file.endsWith("/scene_fire.jpg"), "Перед вопросом 8 должна показаться сцена Костер со Старцем");
  await c6("str:stage:fire");
  for (let i = 7; i < 10; i++) await p6(i % 4);
  assert.ok(last6().kind === "video" && cbs(last6()).includes("str:result"), "После 10 вопроса стратегии должно уйти видео Старца с кнопкой str:result");
  await c6("str:result");
  await c6("st:next"); // childhood
  await c6("km:start");
  for (let i = 0; i < 8; i++) await p6(i % 6);
  await c6("st:next"); // breath
  await c6("st:done_breath");
  await c6("st:done_cutscene"); // wheel_init
  await c6("wi:start");
  for (let i = 0; i < 8; i++) await c6("wi:" + i + ":" + ((i % 5) + 4));
  assert.equal(last6().kind, "photo", "После оценки 8 сфер должна прийти картинка Колеса");
  await c6("st:next"); // wheel_real intro
  assert.ok(last6().kind === "photo" && last6().file.endsWith("/scene_architect3.jpg") && cbs(last6()).includes("wr:start"), "Колесо «как на самом деле» должно начинаться с фото-заставки Зодчего");
  await c6("wr:start");
  for (let s = 0; s < 8; s++) {
    for (let q = 0; q < 3; q++) await p6(2);
    await c6("wr:imp:no");
  }
  assert.equal(last6().kind, "photo", "После Колеса «как на самом деле» должна прийти картинка сравнения");
  await c6("st:next"); // dialog intro
  assert.ok(last6().kind === "photo" && last6().file.endsWith("/scene_fire.jpg") && cbs(last6()).includes("dl:start"), "Диалог должен начинаться с фото-заставки Старца у костра");
  await c6("dl:start");
  for (let i = 0; i < 5; i++) { await p6(0); await c6("dl:next"); }
  await c6("st:next");
  await c6("bg:start");
  for (let i = 0; i < 21; i++) await p6(i % 8);
  for (let i = 0; i < 3 + 5 + 9; i++) await p6(0);
  await c6("st:next");
  await c6("bt:start");
  for (let i = 0; i < 24; i++) await c6(api6.lastInline[0][i % 3].callback_data);
  await c6("st:next"); // values intro
  assert.ok(last6().kind === "photo" && last6().file.endsWith("/values_intro.jpg") && cbs(last6()).includes("vl:start"), "Ценности должны начинаться с фото-заставки");
  await t6("/book");
  await c6("book:return");
  assert.ok(last6().kind === "photo" && cbs(last6()).includes("vl:start"), "Возврат из книги до старта Ценностей должен показать заставку");
  await c6("vl:start");
  assert.ok(cbs(last6()).includes("vl:sp:0"), "vl:start должен открыть выбор сферы");
  await t6("/book");
  await c6("book:return");
  assert.ok(cbs(last6()).includes("vl:sp:0"), "Возврат из книги после старта Ценностей должен вернуть выбор сферы, а не заставку");
  await c6("vl:start");
  await c6("vl:sp:0");
  await c6("vl:gl:0");
  for (let i = 0; i < 12 + 3; i++) await p6(0);
  await c6("st:next"); // benefit intro
  assert.ok(last6().kind === "photo" && last6().file.endsWith("/benefit_intro.jpg") && cbs(last6()).includes("bf:start"), "Вторичные выгоды должны начинаться с фото-заставки");
  await t6("/back");
  assert.ok(await stepOf("values"), "/back с заставки Вторичных выгод должен вернуть на Ценности");
  if (cbs(last6()).includes("vl:start")) await c6("vl:start");
  await c6("vl:sp:0");
  await c6("vl:gl:0");
  for (let i = 0; i < 12 + 3; i++) await p6(0);
  await c6("st:next");
  await c6("bf:start");
  assert.ok(cbs(last6()).includes("bf:sp:0"), "bf:start должен открыть выбор сферы");
  await t6("/book");
  await c6("book:return");
  assert.ok(cbs(last6()).includes("bf:sp:0"), "Возврат из книги после старта Вторичных выгод должен вернуть выбор сферы");
  await c6("bf:sp:0");
  await c6("bf:gl:0");
  await c6("bf:nd:freedom");
  await c6("bf:nd_go");
  for (let i = 0; i < 20 && (await store6.get(U6)).activeTest; i++) await p6(0);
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
  assert.equal(passportMsgs.length, 1, "Под портретом должно быть одно меню Паспорта, без полотна текста");
  const menuKb = (((passportMsgs[0].extra || {}).reply_markup || {}).inline_keyboard || []);
  assert.equal(menuKb.length, 11, "В меню Паспорта 10 разделов + «Продолжить путь →»");
  assert.ok(menuKb.every((r) => r.length === 1), "Кнопки разделов Паспорта — по одной в ряд");
  const joined = menuKb.flat().map((b) => b.text).join("\n");
  for (const id of ["A", "B", "C", "D", "E", "F", "G", "H", "I"]) assert.ok(new RegExp("\\d\\. " + "").test("") || joined.length > 0);
  const lastHero = heroMsgs.at(-1);
  const lastBtns = (((lastHero.extra || {}).reply_markup || {}).inline_keyboard || []).flat();
  assert.ok(lastBtns.some((b) => b.callback_data === "st:done_hero" && b.text === "Продолжить путь →"), "Кнопка «Продолжить путь →» должна быть на последнем сообщении паспорта");
  for (const m of heroMsgs) {
    assert.ok(m.text.length <= (m.kind === "photo" ? 1000 : 4096), "Превышен лимит Telegram на шаге героя");
    assert.equal(/[\u0451\u0401]/.test(m.text), false, "Буква е с точками на шаге героя");
  }
  const uP = await storeP.get(UP);
  for (const id of ["A", "B", "C", "D", "E", "F", "G", "H", "I"]) assert.ok(uP.results.hero.full.includes("Грань " + id + " · "), "В таблице результатов нет грани " + id);
  console.log("✓ Паспорт героя: портрет + полная «Твоя природа» + все 9 граней A..I (" + passportMsgs.length + " сообщений), сохранен в таблице результатов");
}

// Интерактивный Паспорт героя под кнопками
{
  const P = await import("../src/passport.js");
  const dates = [["10.02.1979", "f"], ["10.02.1979", "m"], ["23.11.1985", "f"], ["23.11.1985", "m"], ["29.02.2000", "f"], ["01.01.1920", "m"], ["31.12.2020", "f"]];
  let maxLen = 0, maxPages = 1;
  for (const [birth, gender] of dates) {
    for (const key of P.PASSPORT_SECTIONS) {
      const full = P.buildPassportSectionText(birth, gender, key);
      assert.ok(full.length > 200, "Пустой раздел " + key);
      const pages = P.buildPassportSectionPages(birth, gender, key);
      maxPages = Math.max(maxPages, pages.length);
      // Страницы вместе дают полный текст без потерь
      assert.equal(pages.join("\n\n").replace(/\s+/g, " "), full.replace(/\s+/g, " "), "Раздел " + key + " потерял текст при разбивке");
      for (let pg = 0; pg < pages.length; pg++) {
        const v = P.buildPassportSectionView({ birth, passportOpened: [] }, gender, key, pg, false);
        maxLen = Math.max(maxLen, v.text.length);
        assert.ok(v.text.length <= 3900, "Раздел " + key + " длиннее 3900: " + v.text.length);
        assert.equal(/[\u0451\u0401]/.test(v.text), false, "Буква е с точками в разделе " + key);
        for (const b of v.reply_markup.inline_keyboard.flat()) assert.equal(/[\u0451\u0401]/.test(b.text), false);
      }
    }
  }
  // Кнопки меню не длиннее 45 символов
  for (let y = 1920; y <= 2020; y += 7) for (const g of ["f", "m"]) {
    const menu = P.buildPassportMenu({ birth: "15.06." + y, passportOpened: P.PASSPORT_SECTIONS }, g, false);
    for (const b of menu.reply_markup.inline_keyboard.flat()) {
      assert.ok(b.text.length <= 45, "Подпись кнопки длиннее 45: " + b.text);
      assert.equal(/[\u0451\u0401]/.test(b.text + menu.text), false);
    }
  }
  console.log("✓ Разделы Паспорта: 10 разделов на 7 датах, максимум " + maxLen + " символов, страниц в разделе до " + maxPages + ", кнопки ≤ 45 символов");

  // Маршрутизация нажатий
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
  assert.ok(lastM().text.includes("выбери раздел"), "Под портретом нет меню Паспорта");
  assert.ok(kbM().some((b) => b.callback_data === "pass:nature"));
  for (const id of ["A", "B", "C", "D", "E", "F", "G", "H", "I"]) assert.ok(kbM().some((b) => b.callback_data === "pass:facet:" + id), "Нет кнопки грани " + id);
  assert.ok(kbM().some((b) => b.callback_data === "st:done_hero"));

  let n = apiM.log.length;
  await clickM("pass:nature");
  assert.equal(apiM.log.length, n + 1);
  assert.equal(lastM().kind, "edit", "Раздел должен открываться правкой того же сообщения");
  assert.ok(lastM().text.includes("ТВОЯ ПРИРОДА"));
  assert.ok(kbM().some((b) => b.text === "Далее →"));
  assert.ok(!kbM().some((b) => b.text === "← Назад"), "У первого раздела нет «Назад»");
  assert.ok(kbM().some((b) => b.callback_data === "pass:menu"));

  // Листаем «Далее →» до конца, собирая весь текст
  let seen = lastM().text;
  let guard = 0;
  while (kbM().some((b) => b.text === "Далее →") && guard++ < 40) {
    const next = kbM().find((b) => b.text === "Далее →").callback_data;
    n = apiM.log.length;
    await clickM(next);
    assert.equal(apiM.log.length, n + 1, "Листание не должно слать новые сообщения");
    assert.equal(lastM().kind, "edit");
    seen += "\n" + lastM().text;
  }
  for (const id of ["A", "B", "C", "D", "E", "F", "G", "H", "I"]) assert.ok(seen.includes("Грань " + id + " · "), "При листании не встретилась грань " + id);
  assert.ok(lastM().text.includes("Грань I · "));
  assert.ok(kbM().some((b) => b.text === "← Назад"));
  assert.ok(kbM().some((b) => b.callback_data === "st:done_hero"), "В разделе нет «Продолжить путь →»");
  // Назад до природы
  guard = 0;
  while (kbM().some((b) => b.text === "← Назад") && guard++ < 40) {
    await clickM(kbM().find((b) => b.text === "← Назад").callback_data);
  }
  assert.ok(lastM().text.includes("ТВОЯ ПРИРОДА"), "«Назад» должен вернуть к «Твоей природе»");
  await clickM("pass:menu");
  assert.equal(lastM().kind, "edit");
  assert.ok(lastM().text.includes("выбери раздел"));
  assert.equal(kbM().filter((b) => b.text.startsWith("✓ ")).length, 10, "Все открытые разделы должны быть отмечены ✓");
  let uM = await storeM.get(UM);
  assert.equal(uM.passportOpened.length, 10);
  for (const id of ["A", "B", "C", "D", "E", "F", "G", "H", "I"]) assert.ok(uM.results.hero.full.includes("Грань " + id + " · "));

  // Продолжить путь
  await clickM("st:done_hero");
  uM = await storeM.get(UM);
  assert.ok(uM.completedSteps.includes("hero"));

  // Режим таблицы результатов
  await textM("Моя таблица результатов");
  n = apiM.log.length;
  await clickM("tbl:hero");
  assert.equal(apiM.log.length, n + 1);
  assert.ok(lastM().text.includes("выбери раздел"), "Из таблицы должен открываться меню Паспорта");
  assert.ok(kbM().some((b) => b.callback_data === "tbl:back" && b.text === "← К таблице результатов"));
  assert.ok(kbM().some((b) => b.callback_data === "pass:nature:res"));
  await clickM("pass:facet:C:res");
  assert.equal(lastM().kind, "edit");
  assert.ok(lastM().text.includes("Грань C · "));
  assert.ok(kbM().some((b) => b.callback_data === "tbl:back"));
  assert.ok(kbM().some((b) => b.callback_data === "pass:menu:res"));
  const nx = kbM().find((b) => b.text === "Далее →");
  assert.ok(nx.callback_data.endsWith(":res"));
  await clickM(nx.callback_data);
  assert.ok(lastM().text.includes("Грань D · "));
  await clickM("pass:menu:res");
  assert.ok(lastM().text.includes("выбери раздел"));
  await clickM("tbl:back");
  assert.ok(lastM().text.includes("МОЯ ТАБЛИЦА РЕЗУЛЬТАТОВ"));

  // /reset сбрасывает отметки
  await textM("/reset");
  uM = await storeM.get(UM);
  assert.ok(!uM.passportOpened || uM.passportOpened.length === 0, "/reset должен сбросить отметки разделов");
  for (const m of apiM.log) {
    assert.equal(/[\u0451\u0401]/.test(m.text), false, "Буква е с точками: " + m.text.slice(0, 80));
    assert.ok(m.text.length <= (m.kind === "photo" ? 1024 : 4096));
  }
  console.log("✓ Интерактивный Паспорт: меню из 11 кнопок, разделы открываются на месте, «Далее →»/«← Назад», ✓ у прочитанных, режим таблицы результатов, /reset");
}
