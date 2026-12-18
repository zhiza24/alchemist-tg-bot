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
assert.ok(!api.deletedIds.includes(pdf.id), "Закрытие Дневника не удаляет скачанный PDF");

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
await t("/start");
s = await u();
assert.equal(s.navView, "card_done", "/start на шаге после выбора дороги не отбрасывает к выбору дороги");
assert.ok(api.log.slice(-1)[0].text.includes("Твой путь определен"), api.log.slice(-1)[0].text.slice(0, 80));

for (const f of ["../src/bot.js", "./overlay.test.mjs"]) assert.equal(/[\u0451\u0401]/.test(fs.readFileSync(new URL(f, import.meta.url), "utf8")), false, "буква е с точками в " + f);
console.log("✓ Меню поверх игры: экран не удаляется, Закрыть, PDF остается, шаг игры закрывает меню, /start после выбора дороги");
