import fs from "node:fs";
const p = "src/scoring.js";
let s = fs.readFileSync(p, "utf8");
function rep(a, b) { if (!s.includes(a)) throw new Error("missing: " + a.slice(0, 90)); s = s.replace(a, b); }

// dialog
rep(`  const paras = (CONTENT.dialog.resultParagraphs || []).map((p) => genderize(p, gender)).join("\\n\\n");`,
`  const paras = (CONTENT.dialog.resultParagraphs || []).map((p) => genderize(p, gender)).join("\\n\\n");
  const outcomes = (CONTENT.dialog.turns || []).map((turn, i) => {
    const opt = (turn.options || []).find((o) => o.state === answers[i] && answers[i] !== undefined && o._used !== i) ;
    return null;
  });
  const chosen = (CONTENT.dialog.turns || []).map((turn, i) => {
    const same = (turn.options || []).filter((o) => o.state === answers[i]);
    return same.length ? genderize(same[0].outcome, gender) : null;
  }).filter(Boolean);`);
rep(`    full: genderize(lead + (paras ? "\\n\\n" + paras : ""), gender)`,
`    full: genderize(lead + (chosen.length ? "\\n\\nТвои ответы по ситуациям:\\n" + chosen.map((x) => "• " + x).join("\\n") : "") + (paras ? "\\n\\n" + paras : ""), gender)`);

// bg16
rep(`  return {
    topLeadCode: topLead.code,`,
`  const pct = (pts, total) => (total > 0 ? Math.round((pts / total) * 100) : 0);
  const leadTotal = leadCodes.reduce((n, c) => n + scores[c], 0);
  const resTotal = resCodes.reduce((n, c) => n + scores[c], 0);
  const profileBlock = (code, rank) => {
    const pr = CONTENT.bg16.profiles[code];
    if (!pr) return "";
    const L = [rank, pr.title];
    if (pr.formula) L.push(pr.formula);
    if (pr.summary) L.push("", pr.summary);
    if (pr.mechanism) L.push("", "Что поддерживает это состояние", pr.mechanism);
    if (pr.manifestations && pr.manifestations.length) L.push("", "Как это может проявляться в жизни", ...pr.manifestations.map((x) => "• " + x));
    if (pr.cost) L.push("", "Чем оно обходится", pr.cost);
    if (pr.direction) L.push("", "Куда направить внимание", pr.direction);
    if (pr.question) L.push("", "Вопрос к себе", pr.question);
    return L.join("\\n");
  };
  const topLeadCodes = (top3.length ? top3 : [topLead]).map((x) => x.code);
  const resLeadCodes = topRes.map((x) => x.code);
  const bgFull = [];
  bgFull.push("Карта фоновых состояний", "", "Что удалось заметить", "Твои первые мысли в разных жизненных ситуациях помогают увидеть, к каким внутренним состояниям ты чаще возвращаешься.");
  if (top3.length) {
    bgFull.push("", "Три основных состояния по результатам теста");
    for (const x of top3) bgFull.push("• " + CONTENT.bg16.profiles[x.code].title + " — " + pct(x.pts, leadTotal) + "%");
  }
  bgFull.push("", "Полная карта состояний", "Основные фоновые состояния");
  for (const x of sortedLead) bgFull.push("• " + CONTENT.bg16.profiles[x.code].title + " — " + pct(x.pts, leadTotal) + "%" + (topLeadCodes.includes(x.code) && x.pts > 0 ? " · топ-3" : ""));
  bgFull.push("", "Ресурсные состояния");
  for (const x of sortedRes) bgFull.push("• " + CONTENT.bg16.profiles[x.code].title + " — " + pct(x.pts, resTotal) + "%");
  if (!resTotal) bgFull.push("Ресурсные реакции пока не проявились в ответах. Это не означает, что у тебя нет ресурсов.");
  bgFull.push("", "ГЛАВНОЕ, ЧТО ПОКАЗАЛИ ОТВЕТЫ");
  topLeadCodes.forEach((c, i) => bgFull.push("", profileBlock(c, topLeadCodes.length > 1 ? "Ведущее состояние " + (i + 1) : "Ведущее состояние")));
  bgFull.push("", "ТВОЙ РЕСУРС");
  if (resLeadCodes.length) resLeadCodes.forEach((c, i) => bgFull.push("", profileBlock(c, resLeadCodes.length > 1 ? "Ведущее состояние " + (i + 1) : "Ведущее состояние")));
  else bgFull.push("Пока ни одно состояние не проявилось заметнее других. Возможно, твои реакции сильно меняются в зависимости от обстоятельств.");
  if (stSocial) {
    bgFull.push("", "Как ты восстанавливаешь силы", stSocial.t + ". " + stSocial.x);
    if (stChan) bgFull.push(stChan.t + ". " + stChan.x + (channels[1] && styleCounts[channels[1]] === styleCounts[channels[0]] ? "" : ""));
  }
  bgFull.push("", "Как пользоваться этой картой", "Посмотри, в каких ситуациях реакция включается особенно часто. В следующий раз попробуй заметить момент, когда появляется привычный внутренний вывод, и отделить его от того, что действительно произошло.", "Не нужно заставлять себя немедленно реагировать иначе. Сначала важно увидеть повторение, понять, что его запускает, и найти доступный способ поддержать себя.", "", "Вопрос для дальнейшего исследования", "Какие промежуточные проявления чаще всего приводят тебя к этому состоянию и в каких ситуациях это заметнее?");

  return {
    topLeadCode: topLead.code,`);

const bgFullOld = s.slice(s.indexOf(`    full: genderize(\n      "Ведущее состояние: " + prof.title`));
const bgFullEnd = bgFullOld.indexOf(",\n      gender\n    )\n  };");
s = s.slice(0, s.indexOf(`    full: genderize(\n      "Ведущее состояние: " + prof.title`)) + `    full: genderize(bgFull.join("\\n"), gender)`.length * 0 + s.slice(s.indexOf(`    full: genderize(\n      "Ведущее состояние: " + prof.title`)).replace(bgFullOld.slice(0, bgFullEnd + ",\n      gender\n    )".length), `    full: genderize(bgFull.join("\\n"), gender)`);
fs.writeFileSync(p, s);
console.log("ok");
