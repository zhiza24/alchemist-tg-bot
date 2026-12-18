import fs from "node:fs";
const p = "src/scoring.js";
let s = fs.readFileSync(p, "utf8");
function rep(a, b) { if (!s.includes(a)) throw new Error("missing: " + a.slice(0, 80)); s = s.replace(a, b); }

rep(`  const breakdown = Object.entries(counts)
    .map(([k, v]) => (CONTENT.strategy.dirs[k] || k) + ": " + v + " из " + answers.length)
    .join("\\n");
  return {
    key,`,
`  const breakdown = Object.entries(counts)
    .map(([k, v]) => (CONTENT.strategy.dirs[k] || k) + ": " + v + " из " + answers.length)
    .join("\\n");
  // Полная расшифровка как на экране итога bridge.html: сильные стороны ведущего и дополнительных способов.
  const gkey = gender === "f" ? "F" : "M";
  const arrOf = (k) => { const pr = CONTENT.strategy.profiles[k] || {}; return pr[gkey] || pr.F || []; };
  const stripStrong = (x) => String(x || "").replace(/^Твоя сила\\s*[—–-]\\s*/i, "").trim();
  const stripAttn = (x) => String(x || "").replace(/^На что стоит обратить внимание:\\s*/i, "").trim();
  const cap = (x) => (x ? x.charAt(0).toUpperCase() + x.slice(1) : x);
  const isMixed = leaders.length !== 1;
  const second = !isMixed ? Object.keys(counts).filter((k) => k !== key && counts[k] > 0 && counts[k] >= mx - 1) : [];
  const strongParts = [];
  if (isMixed) {
    for (const k of leaders) { const a = arrOf(k); const line = stripStrong(a[1] || a[0] || ""); if (line) strongParts.push(cap(line)); }
  } else {
    const line = stripStrong(arrOf(key)[1] || "");
    if (line) strongParts.push(cap(line));
    for (const k of second) { const a = arrOf(k); const line = stripStrong(a[1] || a[0] || ""); if (line) strongParts.push(cap(line)); }
  }
  const strongFull = strongParts.length ? strongParts.join(" ") : "Ты умеешь выбирать способ действия под ситуацию.";
  const leadKey = isMixed ? leaders[0] : key;
  const attnFull = stripAttn((arrOf(leadKey) || [])[2] || "");
  const wayText = isMixed
    ? "Сочетание способов: " + leaders.map((k) => CONTENT.strategy.dirs[k] || k).join(", ")
    : "Ведущий способ: " + name + (second.length ? ". Дополнительный: " + second.map((k) => CONTENT.strategy.dirs[k] || k).join(", ") : "");
  const fullLines = [
    (gender === "f" ? "Ты прошла" : "Ты прошел") + " туман, мост и костер",
    "",
    wayText + ".",
    rawLead,
    "",
    "ТВОИ СИЛЬНЫЕ СТОРОНЫ",
    strongFull
  ];
  if (attnFull) fullLines.push("", "НА ЧТО ОБРАТИТЬ ВНИМАНИЕ", attnFull);
  fullLines.push("", "Распределение ответов:", breakdown, "", "Артефакт на этом этапе: Кристалл опоры. Ты " + (gender === "f" ? "получила" : "получил") + " кристалл. Он хранится у твоего героя.");
  return {
    key,`);
rep(`    full: genderize(rawLead + "\\n\\nРаспределение ответов:\\n" + breakdown, gender)`, `    full: genderize(fullLines.join("\\n"), gender)`);

rep(`  const breakdown = CONTENT.childhood.codes.map((c) => labels[c] + ": " + st[c] + " из " + answers.length).join("\\n");`,
`  const breakdown = CONTENT.childhood.codes.map((c) => labels[c] + ": " + st[c] + " из " + answers.length).join("\\n");
  const kmFull = [
    "Что могло повлиять на твои первые реакции",
    "",
    leaders.length ? leadDesc : "Ни одно из детских переживаний не выделилось.",
    "",
    "Спокойная, безопасная реакция",
    "Выбрана " + st.OK + " из " + answers.length + ". " + texts.OK,
    "",
    "Позже в игре ты увидишь, как это звучит во взрослой жизни.",
    "",
    "Все реакции:",
    breakdown
  ].join("\\n");`);
rep(`    full: genderize(leadDesc + "\\n\\nВсе реакции:\\n" + breakdown, gender)`, `    full: genderize(kmFull, gender)`);
fs.writeFileSync(p, s);
console.log("ok");
