import assert from "node:assert/strict";
import fs from "node:fs";
import { handleUpdate } from "../src/bot.js";
import { MemoryUserStore } from "../src/storage.js";

const src = fs.readFileSync(new URL("./smoke.test.mjs", import.meta.url), "utf8");
const MockTelegramApi = new Function("fs", "assert", src.slice(src.indexOf("class MockTelegramApi"), src.indexOf("\n}\n", src.indexOf("class MockTelegramApi")) + 3) + "; return MockTelegramApi;")(fs, assert);
const api = new MockTelegramApi();
const store = new MemoryUserStore();
const U = 425959506;

let mid = 900;
const t = (text) => handleUpdate({ message: { message_id: mid++, from: { id: U }, chat: { id: U }, text } }, api, store);
const c = (data) => handleUpdate({ callback_query: { id: "cq", from: { id: U }, message: { message_id: api.lastMsgId || 1, chat: { id: U } }, data } }, api, store);
const p = (o = 0, pid) => handleUpdate({ poll_answer: { poll_id: pid || api.lastPoll.pollId, user: { id: U }, option_ids: [o] } }, api, store);
const u = () => store.get(U);

// Состояние игрока на старте Колеса «как на самом деле»
const base = {
  userId: String(U), name: "Тест", birth: "10.02.1979", gender: "f", stepIndex: 11,
  activeTest: { id: "wheel_real", sIdx: 0, qIdx: 0, phase: "q", curRatings: [], spheres: [] },
  activePoll: null, screenMsgIds: [], results: { wheel_init: { raw: [5, 5, 5, 5, 5, 5, 5, 5] } }, completedSteps: [], stage2: { active: false }
};
await store.save(U, base);
await c("wr:start");
let s = await u();
assert.equal(api.log.at(-1).kind, "poll", "wr:start отправляет опрос");
assert.ok(s.activePoll && s.activePoll.testId === "wheel_real");
await p(0);
s = await u();
assert.equal(s.activeTest.qIdx, 1, "Ответ в опросе Колеса переключает на следующий вопрос");
assert.ok(api.log.at(-1).text.includes("Вопрос 2 из 24"), api.log.at(-1).text.slice(0, 60));

// Запись об опросе потеряна, но последний опрос на экране: ответ все равно переключает
const lostId = s.activePoll.pollId;
s.activePoll = null;
await store.save(U, s);
await p(1, lostId);
s = await u();
assert.equal(s.activeTest.qIdx, 2, "Ответ засчитывается и без activePoll, если это последний опрос");
await p(0);
s = await u();
assert.equal(s.activeTest.phase, "improve", "Третий ответ сферы ведет к вопросу об улучшении");

// /start посреди Колеса продолжает с текущего места
await c("wr:imp:no");
await p(2);
s = await u();
assert.equal(s.activeTest.sIdx, 1);
const before = JSON.stringify([s.activeTest.sIdx, s.activeTest.qIdx, s.activeTest.spheres]);
await t("Продолжить путь");
s = await u();
assert.equal(JSON.stringify([s.activeTest.sIdx, s.activeTest.qIdx, s.activeTest.spheres]), before, "«Продолжить путь» не сбрасывает Колесо");
assert.ok(api.log.at(-1).text.includes("Вопрос 5 из 24"), api.log.at(-1).text.slice(0, 60));
const pid = s.activePoll.pollId;
await p(0);
s = await u();
assert.equal(s.activeTest.qIdx, 2, "После /start ответ в опросе переключает дальше");

// Ответ на старый опрос не засчитывается
await p(0, lostId);
s = await u();
assert.equal(s.activeTest.qIdx, 2, "Старый опрос не двигает тест");

for (const f of ["../src/bot.js", "./polls.test.mjs"]) assert.equal(/[\u0451\u0401]/.test(fs.readFileSync(new URL(f, import.meta.url), "utf8")), false);
console.log("✓ Опросы Колеса «как на самом деле»: ответ переключает вопрос, потерянная запись опроса восстанавливается, /start продолжает с текущего места");
