import fs from "node:fs";
const p = "src/scoring.js";
let s = fs.readFileSync(p, "utf8");
function rep(a, b) { if (!s.includes(a)) throw new Error("missing: " + a.slice(0, 90)); s = s.replace(a, b); }

rep(`  const sphereObj = CONTENT.values.spheres[state.sphereIdx] || CONTENT.values.spheres[0];
  return {`,
`  const sphereObj = CONTENT.values.spheres[state.sphereIdx] || CONTENT.values.spheres[0];
  // Полная «Карта твоей системы ценностей» как на values-main.html.
  const CHOICE_TAGS = [
    ["achievement", "autonomy", "security"], ["mastery", "autonomy", "security"], ["connection", "autonomy", "security"],
    ["connection", "autonomy", "security"], ["connection", "authenticity", "security"], ["security", "novelty", "security"],
    ["autonomy", "connection", "security"], ["mastery", "novelty", "security"], ["authenticity", "contribution", "recovery"],
    ["recovery", "novelty", "security"], ["integrity", "recognition", "security"], ["legacy", "contribution", "security"]
  ];
  const GOAL_TAGS = [
    [["achievement"], ["security"], ["autonomy"]], [["mastery"], ["achievement"], ["autonomy"]], [["connection"], ["connection", "security"], ["autonomy"]],
    [["connection"], ["autonomy"], ["connection"]], [["connection"], ["connection"], ["authenticity"]], [["security"], ["mastery"], ["recovery"]],
    [["autonomy"], ["autonomy"], ["autonomy"]], [["mastery"], ["mastery"], ["novelty"]], [["authenticity"], ["mastery"], ["recognition"]],
    [["recovery"], ["novelty"], ["recovery"]], [["recognition"], ["recognition"], ["recognition"]], [["legacy"], ["contribution"], ["legacy"]]
  ];
  const CONFLICTS = {
    "achievement|connection": "Стремление к результату может сталкиваться с потребностью сохранять близость, быть доступным для своих или не менять привычное распределение ролей.",
    "achievement|security": "Движение к большему результату может восприниматься как риск потерять устойчивость и предсказуемость.",
    "achievement|recovery": "Цель может незаметно связываться с постоянной нагрузкой, тогда как внутренний приоритет — сохранять силы и возможность восстанавливаться.",
    "autonomy|connection": "Самостоятельность может переживаться как угроза близости или принадлежности, хотя эти ценности не обязательно исключают друг друга.",
    "connection|recognition": "Проявленность и признание могут сталкиваться с желанием не выделяться и сохранять спокойствие в отношениях.",
    "recognition|security": "Выход на виду может восприниматься как риск критики, сравнения или потери привычной опоры.",
    "novelty|security": "Новое направление может притягивать, но привычная устойчивость получает больший вес в решениях.",
    "mastery|recovery": "Развитие и высокие стандарты могут вступать в противоречие с потребностью в отдыхе и бережном ритме.",
    "autonomy|contribution": "Желание быть полезным другим может перетягивать время и силы, необходимые для собственных планов.",
    "authenticity|connection": "Самовыражение может ограничиваться стремлением сохранить принятие и не создавать напряжение в отношениях."
  };
  const VN = CONTENT.values.valueNames;
  const doms = CONTENT.values.domains;
  const tagOf = (i, label) => {
    const d = doms[i];
    if (!d) return null;
    if (label === d.va) return CHOICE_TAGS[i][0];
    if (label === d.vb) return CHOICE_TAGS[i][1];
    if (label === d.vc) return CHOICE_TAGS[i][2];
    return null;
  };
  const textOf = (i, label) => {
    const d = doms[i];
    if (!d) return label;
    if (label === d.va) return d.a;
    if (label === d.vb) return d.b;
    if (label === d.vc) return d.c;
    return label;
  };
  const goalDomain = Math.min(state.sphereIdx || 0, doms.length - 1);
  const goalsList = CONTENT.values.goals[state.sphereIdx] || [];
  let goalBranch = goalsList.indexOf(state.goal);
  if (goalBranch < 0) goalBranch = 0;
  const goalTags = (GOAL_TAGS[goalDomain] || [])[goalBranch] || [];
  const ansRows = (state.tags || []).map((label, i) => ({ i, label, tag: tagOf(i, label) }));
  const innerCounts = {};
  for (const r of ansRows) {
    if (r.i === goalDomain || !r.tag) continue;
    innerCounts[r.tag] = (innerCounts[r.tag] || 0) + 1;
  }
  const inner = Object.entries(innerCounts).sort((a, b) => b[1] - a[1]);
  const own = ansRows[goalDomain];
  const vFull = ["Карта твоей системы ценностей", "", "Здесь сопоставлены твоя осознанная цель и повторяющиеся приоритеты, которые проявились в твоих выборах.", ""];
  vFull.push("ТВОЯ ОСОЗНАННАЯ ЦЕЛЬ", (state.goal || "—") + " · " + (sphereObj ? sphereObj.name : "—"), "");
  vFull.push("С ЧЕМ ТЫ СВЯЗЫВАЕШЬ ЭТУ СФЕРУ", own ? own.label : "Ответ не зафиксирован", "");
  vFull.push("ЧТО ПРОЯВИЛОСЬ В ОСТАЛЬНЫХ СФЕРАХ", "Это приоритеты, которые повторялись в твоих выборах вне выбранной цели.");
  if (inner.length) {
    const max = inner[0][1];
    for (const [tag, count] of inner) {
      const level = count >= 3 ? "устойчиво повторяется" : count === 2 ? "регулярно повторяется" : "единичный сигнал";
      vFull.push("• " + (VN[tag] || tag) + " — " + level);
    }
    const leading = inner.filter((x) => x[1] === max).map((x) => VN[x[0]] || x[0]);
    vFull.push("", "Внутренние приоритеты, которые чаще проявлялись", leading.join(" · "));
  } else {
    vFull.push("Пока недостаточно выборов для устойчивого рисунка.");
  }
  vFull.push("", "НА КАКИХ ОТВЕТАХ ОСНОВАН ЭТОТ ВЫВОД");
  let anyEx = false;
  for (const [tag] of inner.slice(0, 3)) {
    const found = ansRows.filter((r) => r.tag === tag && r.i !== goalDomain).slice(0, 2);
    if (!found.length) continue;
    anyEx = true;
    vFull.push(VN[tag] || tag);
    for (const r of found) vFull.push("  " + doms[r.i].n + ": «" + genderize(textOf(r.i, r.label), gender) + "»");
  }
  if (!anyEx) vFull.push("Пока нет повторяющихся выборов, на которых можно показать устойчивый пример.");
  vFull.push("", "ЧТО ПОДТВЕРЖДАЮТ РЕАЛЬНЫЕ РЕШЕНИЯ");
  const evLabels = { realDecision: "Решение за последние 6–12 месяцев" };
  for (const ev of CONTENT.values.evidence) {
    const code = (state.evidence || {})[ev.id];
    const ch = ev.choices.find((c) => c.code === code);
    if (ch) vFull.push((evLabels[ev.id] || ev.title) + ": " + ch.label);
  }
  let conflict = "По ответам пока не проявилось повторяющегося противоречия между выбранной целью и приоритетами в других сферах. Стоит отдельно учитывать реальные условия, доступные ресурсы и возможности для действий.";
  outer: for (const gt of goalTags) {
    for (const [tag, c] of inner.filter((x) => x[1] >= 2)) {
      const key = [gt, tag].sort().join("|");
      if (CONFLICTS[key]) { conflict = CONFLICTS[key]; break outer; }
    }
  }
  const goalName = goalTags.map((t) => VN[t] || t).join(" и ");
  const innerNames = inner.slice(0, 3).map((x) => VN[x[0]] || x[0]).join(", ");
  vFull.push("", "ГДЕ ВСТРЕЧАЮТСЯ ДВЕ СИСТЕМЫ", "Возможная точка напряжения", conflict, "", "Как это может влиять на реализацию",
    "Твоя цель связана с ориентирами: " + (goalName || "пока не выделены") + ". В других сферах регулярно проявляются: " + (innerNames || "приоритеты пока не выделились") + ". Если эти ценности сталкиваются, выбор в пользу привычной опоры может отодвигать шаги к цели.");
  vFull.push("", "КАК ИСПОЛЬЗОВАТЬ ЭТУ КАРТУ",
    "Подсказка 1. Проверяй, не считаешь ли ты, что ради цели обязательно придется отказаться от того, что для тебя важно.",
    "Подсказка 2. Ищи формат и условия, в которых обе ценности получают место.",
    "Подсказка 3. Если цель сталкивается с привычным укладом, меняй способ движения: темп, сроки или распределение времени.",
    "Подсказка 4. Пересматривай правило, которое сталкивает важные для тебя ценности между собой.",
    "", "Это карта вероятных закономерностей по твоим ответам. Повторяющийся выбор показывает значимый приоритет.");
  return {`);
rep(`    full: genderize(
      "Сфера: " + (sphereObj ? sphereObj.name : "—") + "\\n" +
      "Цель: " + (state.goal || "—") + "\\n" +
      "Повторяющиеся ценности: " + (names.join(", ") || "—"),
      gender
    )`, `    full: genderize(vFull.join("\\n"), gender)`);
fs.writeFileSync(p, s);
console.log("ok");
