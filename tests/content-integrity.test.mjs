import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { CONTENT } from "../src/content.js";
import { buildPersonalSynthesis, scoreValues } from "../src/scoring.js";
import { FileUserStore } from "../src/storage.js";

// Main-game content integrity: every sphere present in the source game must be reachable.
assert.equal(CONTENT.values.spheres.length, 12, "Система ценностей: должны быть доступны все 12 сфер");
assert.equal(CONTENT.values.goals.length, 12, "Для каждой сферы ценностей должен быть список целей");
assert.equal(CONTENT.values.domains.length, 12, "Система ценностей: должны быть доступны все 12 исследовательских доменов");
assert.equal(CONTENT.values.questionFrames.length, 12, "Ценности: 12 контекстных формулировок вопросов");
assert.equal(CONTENT.values.sphereOptionTexts.length, 12, "Ценности: варианты ответов должны быть персонализированы для всех 12 сфер");
assert.equal(CONTENT.values.choiceTags.length, 12, "Ценности: у каждого вопроса должна быть своя карта ценностных сигналов");
assert.ok(CONTENT.values.questionFrames.every((q) => q.includes("{sphere}")), "Контекстный вопрос должен подставлять выбранную сферу");
assert.ok(CONTENT.values.sphereOptionTexts.every((sphere) => CONTENT.values.choiceTags.every((tags, i) => tags.every((tag) => typeof sphere[tag] === "string" && sphere[tag].trim()))), "Для каждой сферы должны существовать все варианты ответов по карте тегов");
assert.equal(CONTENT.benefit.spheres.length, 11, "Вторичные выгоды: должны быть доступны все 11 сфер");
assert.ok(CONTENT.values.spheres.every((s, i) => s.id === i && s.name), "Сферы ценностей должны иметь последовательные ID и названия");
assert.ok(CONTENT.values.goals.every((goals) => Array.isArray(goals) && goals.length > 0), "У каждой сферы ценностей должны быть цели");
assert.ok(CONTENT.benefit.spheres.every((s) => s.name && Array.isArray(s.goals) && s.goals.length > 0), "У каждой сферы вторичных выгод должны быть цели");
assert.ok(CONTENT.benefit.crossAlternative && CONTENT.benefit.crossAlternative.q.includes("{needs}") && CONTENT.benefit.crossCost, "Вторичные выгоды: 2 общих проверочных вопроса из живой игры");
assert.equal(Object.keys(CONTENT.benefit.behaviorBySphere).length, 11, "Вторичные выгоды: отдельный вопрос о реальном действии для каждой сферы");
assert.equal(CONTENT.benefit.needs.length, 14, "Вторичные выгоды: 14 исследуемых потребностей");
assert.equal(Object.keys(CONTENT.benefit.branches).length, 14, "Для каждой потребности должна быть своя ветка вопросов");
assert.ok(CONTENT.benefit.branches && Object.values(CONTENT.benefit.branches).every((q) => q.q && q.a && q.b && q.fa && q.fb), "Ветки вторичных выгод должны содержать основной вопрос и обе развилки");
assert.ok(CONTENT.benefit.crossQuestions.every((q) => q.q && q.a && q.b), "Проверочные вопросы вторичных выгод должны иметь вопрос и оба ответа");
assert.ok(Object.values(CONTENT.benefit.behaviorBySphere).every((q) => q.q && q.a && q.b), "В каждой сфере должен быть полный вопрос о реальном действии");
assert.ok(CONTENT.betray.questions.every((q) => q.prompt && q.shadowOption && q.supportOption), "Каждый вопрос круга тени и опоры должен содержать оба варианта ответа");
assert.ok(CONTENT.dialog.cards.every((q) => q.t && (q.side === "ego" || q.side === "self")), "Все 16 карточек диалога должны иметь текст и сторону");

// Question order and answer banks used by the main route.
assert.equal(CONTENT.strategy.questions.length, 10, "Стратегия выбора: 10 вопросов");
assert.equal(CONTENT.childhood.stories.length, 8, "Истории одного детства: 8 историй");
assert.equal(CONTENT.wheel.spheres.length, 8, "Колесо: 8 сфер");
assert.ok(CONTENT.wheel.spheres.every((s) => s.questions.length === 3 && s.questions.every((q) => q.options.length === 5)), "Колесо: по 3 вопроса и 5 вариантов в каждой сфере");
assert.equal(CONTENT.dialog.cards.length, 16, "Кто сейчас выбирает: 16 карточек");
assert.equal(CONTENT.bg16.questions.length, 21, "Фоновое состояние: 21 основной вопрос");
assert.equal(CONTENT.bg16.styleQuestions.length, 5, "Фоновое состояние: 5 вопросов о восстановлении");
assert.equal(CONTENT.bg16.deepQuestions.length, 9, "Фоновое состояние: 9 уточняющих вопросов");
assert.equal(CONTENT.betray.questions.length, 24, "Круг тени и опоры: 24 вопроса");
assert.equal(CONTENT.values.domains.length, 12, "Ценности: 12 вопросов по сферам");
assert.equal(CONTENT.values.evidence.length, 3, "Ценности: 3 вопроса о реальных решениях");
assert.ok(CONTENT.values.evidence.every((q) => q.question.includes("{sphere}") && q.sub && q.choices.length === 5), "Каждый вопрос реальных решений должен учитывать выбранную сферу и содержать 5 вариантов");

for (const [name, questions, getOptions] of [
  ["Стратегия", CONTENT.strategy.questions, (q) => q.a],
  ["Детство", CONTENT.childhood.stories, (q) => q.options],
  ["Колесо", CONTENT.wheel.spheres.flatMap((s) => s.questions), (q) => q.options],
  ["Фоновое состояние", CONTENT.bg16.questions, (q) => q.options],
  ["Уточнение фонового состояния", CONTENT.bg16.deepQuestions, (q) => q.options],
  ["Ценности", CONTENT.values.domains, (q) => [q.a, q.b, q.c]],
]) {
  questions.forEach((q, i) => {
    let prompt = q.q || q.text || q.question; if (prompt && typeof prompt === "object") prompt = prompt.m || prompt.f;
    assert.ok(typeof prompt === "string" && prompt.trim(), name + ": пустой вопрос " + (i + 1));
    const options = getOptions(q);
    assert.ok(Array.isArray(options) && options.length >= 2, name + ": недостаточно вариантов в вопросе " + (i + 1));
    assert.ok(options.every((x) => typeof x === "string" ? x.trim() : (x && (x.text || x.label))), name + ": пустой вариант ответа в вопросе " + (i + 1));
  });
}

console.log("✓ Основные тесты: состав, количество сфер, порядок и заполненность вопросов/вариантов проверены");

const summary = buildPersonalSynthesis({
  gender: "f",
  results: Object.fromEntries([
    ["hero", "hero"],
    ["cards", "cards"],
    ["strategy", "strategy"],
    ["childhood", "childhood"],
    ["wheel_init", "wheel_init"],
    ["wheel_real", "wheel_real"],
    ["dialog", "dialog"],
    ["bg16", "bg16"],
    ["betray", "betray"],
    ["values", "values"],
    ["benefit", "benefit"]
  ].map(([id, value]) => [id, {
    lead: "Личный сигнал " + value,
    strong: "Опора " + value,
    attention: "Зона внимания " + value
  }])),
  wishes: { goals: ["Первая цель"], quantum: "Мое квантовое желание" }
});
for (const id of ["hero", "cards", "strategy", "childhood", "wheel_init", "wheel_real", "dialog", "bg16", "betray", "values", "benefit"]) {
  assert.ok(summary.includes("Личный сигнал " + id), "Персональный разбор пропустил результат " + id);
  assert.ok(summary.includes("Опора " + id), "Персональный разбор пропустил сильную сторону " + id);
  assert.ok(summary.includes("Зона внимания " + id), "Персональный разбор пропустил зону внимания " + id);
}
assert.ok(summary.includes("Первая цель"), "Персональный разбор не включил выбранную цель");
assert.ok(summary.includes("Мое квантовое желание"), "Персональный разбор не включил квантовое желание");
assert.ok(summary.includes("Цели ближайшего пути"), "Формулировка целей должна поддерживать выбор от одной до трех");

const chosenSphere = CONTENT.values.spheres[0];
const dynamicOptions = CONTENT.values.sphereOptionTexts[0];
const makeValueState = (innerTag) => ({
  sphereIdx: 0,
  goal: CONTENT.values.goals[0][0],
  goalBranch: 0,
  tags: ["achievement", ...Array(11).fill(innerTag)],
  answers: Array.from({ length: 12 }, (_, i) => ({
    sphere: chosenSphere.name,
    choice: i === 0 ? 0 : 1,
    answer: i === 0 ? dynamicOptions.achievement : dynamicOptions[innerTag],
    value: CONTENT.values.domains[i][i === 0 ? "va" : "vb"],
    tag: i === 0 ? "achievement" : innerTag
  })),
  evidence: {}
});
const valueResultA = scoreValues(makeValueState("autonomy"));
const valueResultB = scoreValues(makeValueState("security"));
assert.ok(valueResultA.full.includes(dynamicOptions.autonomy), "Расшифровка ценностей должна использовать фактический выбранный вариант");
assert.ok(valueResultB.full.includes(dynamicOptions.security), "Расшифровка ценностей должна использовать другой фактический вариант");
assert.notEqual(valueResultA.full, valueResultB.full, "Разные ответы игроков должны давать разные расшифровки ценностей");

const tempDir = mkdtempSync(path.join(os.tmpdir(), "alchemist-user-store-"));
try {
  const firstStore = new FileUserStore(tempDir);
  const savedUser = await firstStore.get("test-player-1");
  savedUser.results.strategy = {
    full: "Индивидуальная расшифровка",
    responses: { id: "strategy", answers: ["act", "obs", "cre"] }
  };
  await firstStore.save("test-player-1", savedUser);

  // A new store instance simulates a process restart while retaining the same disk.
  const restartedStore = new FileUserStore(tempDir);
  const restoredUser = await restartedStore.get("test-player-1");
  assert.deepEqual(restoredUser.results.strategy.responses.answers, ["act", "obs", "cre"]);
  assert.equal(restoredUser.results.strategy.full, "Индивидуальная расшифровка");
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}
