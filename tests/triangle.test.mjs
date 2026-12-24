import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { handleUpdate, STAGE1_STEPS } from "../src/bot.js";
import { MemoryUserStore } from "../src/storage.js";
import { scoreTriangle } from "../src/scoring.js";
import { CONTENT, genderize } from "../src/content.js";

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

let uid = 990000;
function mk(gender = "f") {
  const id = ++uid;
  const api = new MockTelegramApi();
  const store = new MemoryUserStore();
  const t = (text) => handleUpdate({ message: { from: { id }, chat: { id }, text } }, api, store);
  const c = (data) => handleUpdate({ callback_query: { id: "cq", from: { id }, message: { message_id: api.lastMsgId || 1, chat: { id } }, data } }, api, store);
  const u = () => store.get(id);
  const all = () => api.log.map((m) => m.kind + " " + m.text + (m.file ? " " + m.file : "")).join("\n");
  return { api, store, t, c, u, all, id, gender };
}
async function toDialog(x, gender = "f") {
  await x.t("/start"); await x.c("st:go_init"); await x.t("Тест"); await x.t("10021979"); await x.c("init:g:" + gender);
  const u = await x.u();
  u.stepIndex = STAGE1_STEPS.findIndex((s) => s.id === "dialog");
  u.activeTest = null;
  await x.store.save(x.id, u);
  await x.t("Продолжить путь");
}
const kb = (m) => ((m && m.extra && m.extra.reply_markup && m.extra.reply_markup.inline_keyboard) || []);
const lastQ = (api) => [...api.log].reverse().find((m) => (m.kind === "send" || m.kind === "edit") && /Это про тебя\?/.test(m.text));

// 1. Подсчет и итог один в один с triangle.js
{
  const cards = CONTENT.triangle.cards;
  assert.equal(cards.length, 16, "16 утверждений");
  const none = scoreTriangle(Array(16).fill("no"), "f");
  assert.match(none.full, /^Что тебе знакомо/);
  assert.match(none.full, /привычные реакции почти не отозвались/);
  assert.match(none.full, /Ни одна формулировка не отозвалась как «про меня»/);
  const allEgo = scoreTriangle(cards.map((c) => (c.side === "ego" ? "yes" : "no")), "f");
  assert.equal(allEgo.egoScore, 16);
  assert.equal(allEgo.egoRate, Math.round(16 / 16 * 100));
  assert.match(allEgo.full, /Есть реакции, которые включаются сами/);
  assert.match(allEgo.full, /На что обратить внимание/);
  assert.match(allEgo.full, /Чаще всего тебе знакомо: /);
  assert.equal(/\d+ из 16/.test(allEgo.full), false, "Без технических счетов «N из 16»");
  assert.equal(/[\u0451\u0401]/.test(allEgo.full + none.full), false);
  console.log("✓ triangle: подсчет и итог «Что тебе знакомо»");
}

// 2. Заставка Старца без старых абзацев, картинка героя по полу, 16 утверждений, 3 кнопки в ряд
for (const gender of ["f", "m"]) {
  const x = mk(gender);
  await toDialog(x, gender);
  const intro = x.all();
  assert.match(intro, /У каждого есть привычные способы защищаться и справляться/);
  assert.equal(/Внутри тебя есть голос, который знает, как выживать|Но есть и другая возможность/.test(intro), false, "Старые абзацы убраны");
  assert.ok(x.api.log.some((m) => m.file && m.file.endsWith("scene_fire.jpg")), "Заставка Старец у костра");
  await x.c("dl:start");
  assert.ok(x.api.log.some((m) => m.kind === "photo" && m.file.endsWith(gender === "m" ? "triangle_m.jpg" : "triangle_f.jpg")), "Картинка героя по полу: " + gender);
  const q = lastQ(x.api);
  assert.ok(q, "Первое утверждение показано");
  assert.ok(q.text.includes(genderize(CONTENT.triangle.cards[0].t, gender)), "Дословное первое утверждение");
  assert.match(q.text, /1 \/ 16/);
  const row = kb(q);
  assert.equal(row.length, 1, "Три кнопки в один ряд");
  assert.deepEqual(row[0].map((b) => b.text), ["Не про меня", "Иногда", "Про меня"]);
  const editsBefore = x.api.editCount;
  for (let i = 0; i < 5; i++) await x.c("dl:p:" + i + ":" + ["no", "mid", "yes"][i % 3]);
  assert.ok(x.api.editCount > editsBefore, "Следующее утверждение обновляется на месте");
  assert.match(lastQ(x.api).text, /6 \/ 16/);
  // «Продолжить путь» продолжает с текущего утверждения
  await x.t("Продолжить путь");
  assert.match(lastQ(x.api).text, /6 \/ 16/, "«Продолжить путь» продолжает тест: " + x.all().slice(-400));
  assert.equal((await x.u()).activeTest.answers.length, 5);
  // /back возвращает к предыдущему утверждению
  await x.t("/back");
  const u = await x.u();
  assert.ok(u.activeTest && u.activeTest.id === "dialog", "/back остается в тесте");
  assert.equal(u.activeTest.idx, 4, "/back с утверждения 6 возвращает к утверждению 5");
  while ((await x.u()).activeTest && (await x.u()).activeTest.id === "dialog" && (await x.u()).activeTest.idx < 16) {
    const t = (await x.u()).activeTest;
    await x.c("dl:p:" + t.idx + ":yes");
  }
  const done = await x.u();
  assert.ok(done.results.dialog && done.results.dialog.raw && done.results.dialog.raw.v === 7, "Итог нового теста сохранен");
  assert.match(done.results.dialog.full, /Что тебе знакомо/);
  assert.match(x.all(), /РЕЗУЛЬТАТ ТЕСТА · КТО СЕЙЧАС ВЫБИРАЕТ/);
  const n1 = x.api.log.length;
  await x.t("/diary");
  const dl = x.api.log.slice(n1);
  assert.match(dl.map((m) => m.text).join("\n"), /КТО СЕЙЧАС ВЫБИРАЕТ<\/b> — Есть реакции, которые включаются сами/);
  console.log("✓ triangle: прохождение, /start, /back, /diary (" + gender + ")");
}

// 3. Старый незаконченный диалог (5 реплик) начинается заново новым тестом
{
  const x = mk("f");
  await toDialog(x, "f");
  const u = await x.u();
  u.activeTest = { id: "dialog", idx: 1, answers: ["self"], picks: [1] };
  await x.store.save(x.id, u);
  await x.t("Продолжить путь");
  await x.c("dl:start");
  const t = (await x.u()).activeTest;
  assert.equal(t && t.v, 7, "Старый диалог заменен новым тестом");
  assert.match(lastQ(x.api).text, /1 \/ 16/);
  console.log("✓ triangle: старый незаконченный диалог перезапускается новым тестом");
}

// 4. Старый сохраненный итог диалога открывается в Дневнике без ошибок
{
  const x = mk("f");
  await toDialog(x, "f");
  const u = await x.u();
  u.results.dialog = { id: "dialog", point: "Точка А", title: "Кто сейчас выбирает", lead: "Чаще звучит голос Самости", strong: "", attention: "", full: "Чаще звучит голос Самости\n\nТвои ответы по ситуациям:\n• старый ответ", raw: { ego: 2, self: 3 } };
  u.completedSteps = [...(u.completedSteps || []), "dialog"];
  await x.store.save(x.id, u);
  const n0 = x.api.log.length;
  await x.t("/diary");
  const diary = x.api.log.slice(n0);
  assert.ok(diary.length > 0, "Дневник отвечает при старом итоге диалога");
  const btns = diary.flatMap((m) => kb(m).flat()).map((b) => b.callback_data);
  if (btns.includes("diary:r:dialog")) {
    await x.c("diary:r:dialog");
    assert.match(x.all(), /старый ответ/);
  }
  console.log("✓ triangle: старый сохраненный итог диалога открывается в Дневнике");
}
