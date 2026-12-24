import assert from "node:assert/strict";
import fs from "node:fs";
import { handleUpdate } from "../src/bot.js";
import { MemoryUserStore } from "../src/storage.js";

const src = fs.readFileSync(new URL("./smoke.test.mjs", import.meta.url), "utf8");
const MockTelegramApi = new Function("fs", "assert", src.slice(src.indexOf("class MockTelegramApi"), src.indexOf("\n}\n", src.indexOf("class MockTelegramApi")) + 3) + "; return MockTelegramApi;")(fs, assert);
const api = new MockTelegramApi();
const store = new MemoryUserStore();
const U = 883001;
let mid = 5000;
const t = (text) => handleUpdate({ message: { message_id: mid++, from: { id: U }, chat: { id: U }, text } }, api, store);
const c = (data) => handleUpdate({ callback_query: { id: "cq", from: { id: U }, message: { message_id: api.lastMsgId || 1, chat: { id: U } }, data } }, api, store);
const p = (o = 0) => handleUpdate({ poll_answer: { poll_id: api.lastPoll.pollId, user: { id: U }, option_ids: [o] } }, api, store);
const u = () => store.get(U);

await t("/start"); await c("st:go_init"); await t("Тест"); await t("10021979"); await c("init:g:f");
await c("st:next"); await c("st:done_elder"); await c("st:done_hero");
await c("card:open"); await c("card:pick:2");
let s = await u();
assert.equal(s.navView, "card_done");
const screen = s.screenMsgIds.slice();
assert.ok(screen.length >= 1, "Экран после выбора дороги записан");

// Меню не трогает экран игры
for (const cmd of ["/diary", "/book", "/wishes", "/progress", "/support", "/nudge"]) {
  const delBefore = api.deletedIds.length;
  await t(cmd);
  s = await u();
  assert.deepEqual(s.screenMsgIds, screen, cmd + " не должен трогать экран игры");
  assert.ok(!api.deletedIds.slice(delBefore).some((id) => screen.includes(id)), cmd + " удалил экран игры");
  assert.ok((s.overlayMsgIds || []).length >= 2, cmd + " открывает меню отдельным слоем");
  assert.ok(api.log.slice(-3).some((m) => (((m.extra || {}).reply_markup || {}).inline_keyboard || []).flat().some((b) => b.callback_data === "overlay:close")) || cmd === "/book", cmd + " с кнопкой Закрыть");
}
// Закрыть
let delBefore = api.deletedIds.length;
const ov = (await u()).overlayMsgIds.slice();
const stepBefore = (await u()).stepIndex;
await c("overlay:close");
s = await u();
assert.equal((s.overlayMsgIds || []).length, 0, "Закрыть убирает меню");
assert.ok(ov.every((id) => api.deletedIds.includes(id)), "Сообщения меню удалены");
assert.deepEqual(s.screenMsgIds, screen, "Закрыть не трогает экран игры");
assert.equal(s.stepIndex, stepBefore);
assert.equal(s.navView, "card_done");

// PDF из Дневника остается после закрытия
await t("/diary");
await c("diary:pdf");
const pdf = api.log.filter((m) => m.kind === "document").at(-1);
assert.ok(pdf, "PDF отправлен");
await c("overlay:close");
assert.ok(api.deletedIds.includes(pdf.id), "Закрытие Дневника удаляет и скачанный PDF");

// Действие в игре закрывает открытое меню
await t("/diary");
ov.length = 0; ov.push(...(await u()).overlayMsgIds);
await c("st:done_cards");
s = await u();
assert.equal((s.overlayMsgIds || []).length, 0, "Шаг игры закрывает меню");
assert.ok(ov.every((id) => api.deletedIds.includes(id)), "Меню удалено при шаге игры");

// /start на шаге после выбора дороги возвращает плашку, а не выбор дороги
await c("st:done_cards");
await t("/back");
s = await u();
assert.equal(s.navView, "card_done", "Назад возвращает шаг после выбора дороги");
await t("Продолжить путь");
s = await u();
assert.equal(s.navView, "card_done", "«Продолжить путь» на шаге после выбора дороги не отбрасывает к выбору дороги");
assert.ok(api.log.slice(-1)[0].text.includes("Твой путь определен"), api.log.slice(-1)[0].text.slice(0, 80));

for (const f of ["../src/bot.js", "./overlay.test.mjs"]) assert.equal(/[\u0451\u0401]/.test(fs.readFileSync(new URL(f, import.meta.url), "utf8")), false, "буква е с точками в " + f);
console.log("✓ Меню поверх игры: экран не удаляется, Закрыть, PDF остается, шаг игры закрывает меню, /start после выбора дороги");

// Книга: вступление без перечня глав, главы в слое меню, экран игры не тронут
{
  const before = (await u()).screenMsgIds.slice();
  await t("/book");
  let b = await u();
  const toc = api.log.filter((m) => m.kind !== "delete").at(-1);
  assert.ok(toc.text.includes("Выбери главу ниже") && toc.text.includes("в любой момент, когда удобно"), "Во вступлении книги нет вводного текста");
  assert.ok(!/\n1\. /.test(toc.text), "Во вступлении книги перечислены главы текстом");
  await c("book:ch:0:0");
  b = await u();
  const page = api.log.filter((m) => m.kind !== "edit" ? true : true).at(-1);
  const kb = JSON.stringify([(page.extra || {}).reply_markup, ...api.log.slice(-2).map((m) => (m.extra || {}).reply_markup)]);
  assert.ok(kb.includes("К списку глав") && kb.includes("overlay:close"), "В главе нет «К списку глав» и «✕ Закрыть»");
  assert.deepEqual(b.screenMsgIds, before, "Глава книги не должна трогать экран игры");
  assert.ok(!(b.overlayMsgIds || []).some((id) => before.includes(id)), "Книга попала в экран игры");
  await c("book:toc");
  await c("overlay:close");
  b = await u();
  assert.deepEqual(b.screenMsgIds, before, "Закрытие книги не трогает экран игры");
  assert.equal((b.overlayMsgIds || []).length, 0);
  const cmds = fs.readFileSync(new URL("../src/index.js", import.meta.url), "utf8");
  const order = ["start", "continue", "back", "diary", "book", "wishes", "progress", "support", "nudge"].map((x) => cmds.indexOf('command: "' + x + '"'));
  assert.ok(order.every((v, i) => v > 0 && (i === 0 || v > order[i - 1])), "Порядок меню");
  console.log("✓ Книга: вступление и кнопки глав, главы в слое меню, закрытие оставляет шаг игры; порядок меню");
}

// Книга: глава -> PDF -> Закрыть удаляет и главу, и PDF; экран игры остается
{
  const before = (await u()).screenMsgIds.slice();
  const kbOf = (m) => JSON.stringify(((m.extra || {}).reply_markup || {}).inline_keyboard || []);
  await t("/book");
  const cmdId = mid - 1;
  await c("book:ch:0:0");
  let b = await u();
  const chapterId = (b.overlayMsgIds || []).find((id) => id !== cmdId);
  assert.ok(chapterId, "Глава записана в слой меню");
  assert.ok(!api.deletedIds.includes(chapterId), "Открытие главы не удаляет сообщение книги");
  assert.ok(kbOf(api.log.at(-1)).includes("overlay:close"), "В главе есть Закрыть");
  await c("book:ch:0:1");
  await c("book:pdf");
  const bookPdf = api.log.filter((m) => m.kind === "document").at(-1);
  assert.ok(kbOf(bookPdf).includes("overlay:close"), "У PDF книги есть Закрыть");
  b = await u();
  assert.ok(b.overlayMsgIds.includes(chapterId) && b.overlayMsgIds.includes(bookPdf.id), "Глава и PDF книги записаны в слой меню");
  await c("overlay:close");
  b = await u();
  assert.ok(api.deletedIds.includes(chapterId), "Закрыть удаляет главу");
  assert.ok(api.deletedIds.includes(bookPdf.id), "Закрыть удаляет PDF книги");
  assert.deepEqual(b.screenMsgIds, before, "Экран игры не тронут");
  assert.equal((b.overlayMsgIds || []).length, 0);
  // Закрыть на PDF, даже если состояние потеряло записи меню
  await t("/book"); await c("book:ch:1:0"); await c("book:pdf");
  const pdf2 = api.log.filter((m) => m.kind === "document").at(-1);
  b = await u(); const chap2 = b.overlayMsgIds.filter((id) => id !== pdf2.id);
  b.overlayMsgIds = []; await store.save(U, b);
  await handleUpdate({ callback_query: { id: "cq", from: { id: U }, message: { message_id: pdf2.id, chat: { id: U } }, data: "overlay:close" } }, api, store);
  assert.ok(api.deletedIds.includes(pdf2.id), "Закрыть на PDF удаляет сам PDF даже без записи в состоянии");
  for (const id of chap2) { try { await api.deleteMessage(U, id); } catch (e) {} }
  // PDF Дневника закрывается вместе с Дневником
  await t("/diary"); await c("diary:pdf");
  const dpdf = api.log.filter((m) => m.kind === "document").at(-1);
  assert.ok(kbOf(dpdf).includes("overlay:close"), "У PDF Дневника есть Закрыть");
  await c("overlay:close");
  assert.ok(api.deletedIds.includes(dpdf.id), "Закрыть удаляет PDF Дневника");
  assert.deepEqual((await u()).screenMsgIds, before, "Экран игры не тронут после Дневника");
  console.log("✓ Книга: глава и PDF закрываются вместе, Закрыть на PDF работает, PDF Дневника закрывается");
}
