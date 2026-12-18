import fs from "node:fs";
const p = "src/scoring.js";
let s = fs.readFileSync(p, "utf8");
function rep(a, b) { if (!s.includes(a)) throw new Error("missing: " + a.slice(0, 90)); s = s.replace(a, b); }

// betray
rep(`  const groupLines = Object.values(byGroup).map((g) => "• " + g.title + ": тень " + g.sh + ", опора " + g.sp + (g.mid ? ", иногда " + g.mid : ""));`,
`  const groupLines = Object.values(byGroup).map((g) => "• " + g.title + ": тень " + g.sh + ", опора " + g.sp + (g.mid ? ", иногда " + g.mid : ""));
  // Полный итог как на betray.html: «Твоя карта способов реагирования» с текстами GBW.TX.
  const TX = CONTENT.betrayTexts || {};
  const formStats = {};
  CONTENT.betray.questions.forEach((q, idx) => {
    const f = (formStats[q.formId] = formStats[q.formId] || { id: q.formId, groupId: q.groupId, sh: 0, sp: 0, n: 0, shadowTitle: q.shadowTitle, supportTitle: q.supportTitle });
    const a = answers[idx];
    if (a === "sh" || a === "sp" || a === "mid") f.n++;
    if (a === "sh") f.sh++;
    else if (a === "sp") f.sp++;
    else if (a === "mid") { f.sh += 0.5; f.sp += 0.5; }
  });
  const bad = [], good = [];
  for (const f of Object.values(formStats)) {
    const shScore = f.n ? (f.sh / f.n) * 100 : null;
    const spScore = f.n ? (f.sp / f.n) * 100 : null;
    const t = TX[f.id];
    if (shScore != null && shScore >= 50) bad.push([shScore, genderize(t ? t[0] : f.shadowTitle, gender), genderize(t ? t[2] : f.supportTitle, gender)]);
    if (spScore != null && spScore >= 50) good.push([spScore, genderize(t ? t[1] : f.supportTitle, gender)]);
  }
  bad.sort((a, b) => b[0] - a[0]);
  good.sort((a, b) => b[0] - a[0]);
  const freq = (v) => (v == null ? "пока не проявилось" : v >= 70 ? "часто" : v >= 40 ? "иногда" : "редко");
  const betrayFull = ["Все ситуации пройдены", "Твоя карта способов реагирования", "", "ГДЕ ТЫ ПРИВЫЧНО ОТОДВИГАЕШЬ СЕБЯ"];
  if (bad.length) bad.forEach((x) => betrayFull.push("• " + x[1]));
  else betrayFull.push("Мест, где ты привычно отодвигаешь себя, почти нет.");
  betrayFull.push("", "ГДЕ ТЫ УЖЕ ОПИРАЕШЬСЯ НА СЕБЯ");
  if (good.length) good.forEach((x) => betrayFull.push("• " + x[1]));
  else betrayFull.push("Опоры пока только складываются, и путь поможет их укрепить.");
  if (bad.length) betrayFull.push("", "С чего можно начать: " + bad[0][2] + ".");
  betrayFull.push("", "Подробнее по каждой ситуации", "Как читать карту. Ответы показывают, как часто ты выбирал тот или иной способ в похожих ситуациях. Это не оценка тебя как человека.");
  for (const grp of CONTENT.betray.groups) {
    const parts = (grp.forms || []).map((fm) => {
      const f = formStats[fm.id];
      const shScore = f && f.n ? (f.sh / f.n) * 100 : null;
      const spScore = f && f.n ? (f.sp / f.n) * 100 : null;
      return genderize(fm.sh, gender) + " — " + freq(shScore) + "; " + genderize(fm.sp, gender) + " — " + freq(spScore);
    });
    betrayFull.push("", grp.title + (grp.supportTitle ? " ↔ " + grp.supportTitle : "") + ": " + parts.join(". ") + ".");
    for (const fm of grp.forms || []) {
      if (fm.shHow) betrayFull.push("  " + genderize(fm.sh, gender) + ": " + genderize(fm.shHow, gender));
      if (fm.spHow) betrayFull.push("  " + genderize(fm.sp, gender) + ": " + genderize(fm.spHow, gender));
      if (fm.why) betrayFull.push("  " + genderize(fm.why, gender));
    }
  }`);
rep(`    full: genderize("Картина по 6 направлениям (48 проявлений тени и опоры):\\n" + groupLines.join("\\n") +
      (topSupport.length ? "\\n\\nТвои опоры: " + topSupport.join(", ") : "") +
      (topShadow.length ? "\\nЗоны тени: " + topShadow.join(", ") : ""), gender)`,
`    full: genderize(betrayFull.join("\\n"), gender)`);
fs.writeFileSync(p, s);
console.log("ok");
