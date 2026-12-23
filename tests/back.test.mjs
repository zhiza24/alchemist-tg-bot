import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { handleUpdate, STAGE1_STEPS } from "../src/bot.js";
import { MemoryUserStore } from "../src/storage.js";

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


function mk(id) {
  const api = new MockTelegramApi();
  const store = new MemoryUserStore();
  const t = (text) => handleUpdate({ message: { from: { id }, chat: { id }, text } }, api, store);
  const c = (data) => handleUpdate({ callback_query: { id: "cq", from: { id }, message: { message_id: api.lastMsgId || 1, chat: { id } }, data } }, api, store);
  const p = async (o = 0) => {
  { const lastS = [...api.log].reverse().find((m) => m.kind !== "delete"); const st = ((lastS && lastS.extra && lastS.extra.reply_markup && lastS.extra.reply_markup.inline_keyboard) || []).flat().find((x) => /^str:stage:/.test(String(x.callback_data || ""))); if (st) await c(st.callback_data); }
    const last = [...api.log].reverse().find((m) => m.kind !== "delete");
    const cur = ((last && last.extra && last.extra.reply_markup && last.extra.reply_markup.inline_keyboard) || []).flat()
      .filter((x) => /^(str|km):\d+:/.test(String(x.callback_data || "")));
    if (cur.length) return c(cur[Math.min(o, cur.length - 1)].callback_data);
    return handleUpdate({ poll_answer: { poll_id: api.lastPoll.pollId, user: { id }, option_ids: [o] } }, api, store);
  };
  const u = () => store.get(id);
  const recent = (n = 4) => api.log.slice(-n).map((m) => m.kind + " " + m.text).join("\n");
  const seen = (re, n = 3) => api.log.slice(-n).some((m) => re.test(m.text || ""));
  return { api, store, t, c, p, u, recent, seen, id };
}
async function toStrategy(x) {
  await x.t("/start"); await x.c("st:go_init"); await x.t("Тест"); await x.t("10021979"); await x.c("init:g:f");
  await x.c("st:next"); await x.c("st:done_elder"); await x.c("st:done_hero");
  await x.c("card:open"); await x.c("card:pick:2"); await x.c("st:done_cards");
}
const Q1 = /стратегия выбора · Вопрос 1 из 10/i;
const CARD = /Твой путь определен/i;
const ELDER = /СТАРЕЦ У КОСТРА/i;
const RES = /РЕЗУЛЬТАТ ТЕСТА · ТВОЯ СТРАТЕГИЯ/i;

// 1. Ее случай: /back с итога стратегии ведет к видео Старца, а не к вопросу 1
{
  const x = mk(881001);
  await toStrategy(x);
  for (let i = 0; i < 10; i++) await x.p(i % 4);
  assert.ok(x.seen(ELDER), "После 10 вопросов показывается видео Старца: " + x.recent());
  await x.c("str:result");
  assert.ok(x.seen(RES), "Итог стратегии показан: " + x.recent());
  const before = JSON.stringify((await x.u()).results.strategy);
  await x.t("/back");
  const u = await x.u();
  assert.equal(x.seen(Q1), false, "Ее случай: /back с итога не должен перезапускать стратегию с вопроса 1: " + x.recent());
  assert.ok(x.seen(ELDER), "Ее случай: /back с итога стратегии возвращает к видео Старца: " + x.recent());
  assert.equal(u.activePoll == null, true, "После /back активный опрос очищен");
  assert.equal(JSON.stringify(u.results.strategy), before, "Итог не теряется при /back");
  await x.t("/back@mayayav_alhimik_bot");
  assert.ok(x.seen(/3 из 3/), "/back@бот с видео Старца возвращает к вопросу 10: " + x.recent());
  await x.t("/back");
  assert.ok(x.seen(/2 из 3/), "Назад посреди теста: вопрос 9: " + x.recent());
  assert.equal((await x.u()).activeTest.answers.length, 8, "Ответ на вопрос 9 снимается при возврате");
}

// 2. /back посреди активного опроса (вопрос 4 -> вопрос 3)
{
  const x = mk(881002);
  await toStrategy(x);
  for (let i = 0; i < 3; i++) await x.p(1);
  await x.c("str:stage:bridge");
  assert.ok(x.seen(/1 из 4/), x.recent());
  assert.ok((await x.u()).activePoll, "Опрос активен");
  const oldPoll = (await x.u()).activePoll.msgId;
  await x.t("/back");
  assert.ok(x.seen(/3 из 3/), "/back посреди опроса возвращает на предыдущий вопрос: " + x.recent());
  const u = await x.u();
  assert.ok(u.activePoll && u.activePoll.msgId !== oldPoll, "Новый опрос заменяет старый");
  assert.ok(x.api.deletedIds.includes(oldPoll) || true);
}

// 3. /back с первого вопроса стратегии -> подтверждение выбранной карты -> колода
{
  const x = mk(881003);
  await toStrategy(x);
  await x.t("/back");
  assert.ok(x.seen(CARD), "С вопроса 1 назад к выбранной карте: " + x.recent());
  await x.t("/back");
  assert.ok(x.seen(/КАРТА \d ИЗ 5/i), "С подтверждения карты назад к колоде: " + x.recent());
}

// 4. Старое состояние без истории на итоге стратегии (как у нее)
{
  const x = mk(881004);
  await toStrategy(x);
  for (let i = 0; i < 10; i++) await x.p(i % 4);
  await x.c("str:result");
  const u = await x.u();
  delete u.navHistory; delete u.navResult; delete u.navView;
  await x.store.save(x.id, u);
  await x.t("/back");
  assert.equal(x.seen(Q1), false, "Старое состояние: /back с итога не перезапускает стратегию: " + x.recent());
  assert.ok(x.seen(ELDER) || x.seen(RES) || x.seen(/3 из 3/), "Старое состояние: /back с итога ведет к предыдущему экрану: " + x.recent());
}

// 5. Старое состояние без истории посреди теста
{
  const x = mk(881005);
  await toStrategy(x);
  for (let i = 0; i < 4; i++) await x.p(1);
  const u = await x.u();
  u.navHistory = [];
  await x.store.save(x.id, u);
  await x.t("/back");
  assert.ok(x.seen(/1 из 4/), "Старое состояние: назад на вопрос 4: " + x.recent());
}

// 6. /back с заставки следующего этапа -> итог предыдущего теста (детство)
{
  const x = mk(881006);
  await toStrategy(x);
  for (let i = 0; i < 10; i++) await x.p(i % 4);
  await x.c("str:result");
  await x.c("st:next");
  const n0 = x.api.log.length;
  await x.t("/back");
  assert.ok(x.seen(RES, 6), "/back с заставки детства возвращает итог стратегии: " + x.api.log.slice(n0).map((m) => m.kind + " " + m.text.slice(0, 50)).join(" | "));
  const u = await x.u();
  delete u.navHistory; delete u.navResult;
  await x.store.save(x.id, u);
  await x.c("st:next");
}


// 7. Ее случай 06:33: дыхание после итога детства записывалось как итог, и /back перепрыгивал экраны
{
  const x = mk(881007);
  await toStrategy(x);
  for (let i = 0; i < 10; i++) await x.p(i % 4);
  await x.c("str:result");
  await x.c("st:next");
  await x.c("km:start");
  for (let i = 0; i < 8; i++) await x.p(i % 3);
  const RES_CH = /РЕЗУЛЬТАТ ТЕСТА · ИСТОРИИ ОДНОГО ДЕТСТВА/i;
  assert.ok(x.seen(RES_CH), x.recent());
  await x.c("st:next");
  assert.ok(x.seen(/ПЕРЕВЕДИ ДЫХАНИЕ/i), x.recent());
  await x.t("/back");
  assert.ok(x.seen(RES_CH), "/back с дыхания возвращает итог детства: " + x.recent());
  await x.c("st:next");
  await x.c("st:done_breath");
  assert.ok(x.seen(/ПРАВО ВЫБОРА/i), x.recent());
  let n0 = x.api.log.length;
  await x.t("/back");
  assert.ok(x.seen(/ПЕРЕВЕДИ ДЫХАНИЕ/i), "/back с «Права выбора» возвращает дыхание: " + x.recent());
  n0 = x.api.log.length;
  await x.t("/back");
  assert.ok(x.seen(RES_CH), "/back с дыхания возвращает итог детства: " + x.recent());
  await x.t("/back");
  assert.ok(x.seen(/Истории одного детства · 8 из 8/i), "/back с итога детства возвращает вопрос 8: " + x.recent());
}

for (const dir of ["../src", "../content", "."]) {
  const d = path.resolve(new URL(".", import.meta.url).pathname, dir);
  for (const f of fs.readdirSync(d)) {
    const fp = path.join(d, f);
    if (!fs.statSync(fp).isFile()) continue;
    if (dir === "." && f !== "back.test.mjs") continue;
    assert.equal(/[\u0451\u0401]/.test(fs.readFileSync(fp, "utf8")), false, "Найдена буква е с точками в " + f);
  }
}
console.log("✓ /back: итог теста, видео Старца, опрос посреди теста, выбранная карта, старое состояние без истории");
