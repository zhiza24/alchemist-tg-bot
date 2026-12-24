import { CONTENT, genderize } from "./content.js";

function digitSum(n) {
  return String(Math.abs(n)).split("").reduce((s, c) => s + Number(c), 0);
}
function reduce22(n) {
  let x = n;
  while (x > 22) x = digitSum(x);
  return x < 1 ? 22 : x;
}

const BIRTH_MONTHS = {
  "январь": 1, "января": 1,
  "февраль": 2, "февраля": 2,
  "март": 3, "марта": 3,
  "апрель": 4, "апреля": 4,
  "май": 5, "мая": 5,
  "июнь": 6, "июня": 6,
  "июль": 7, "июля": 7,
  "август": 8, "августа": 8,
  "сентябрь": 9, "сентября": 9,
  "октябрь": 10, "октября": 10,
  "ноябрь": 11, "ноября": 11,
  "декабрь": 12, "декабря": 12
};

export const BIRTH_YEAR_MIN = 1920;
export const BIRTH_YEAR_MAX = 2020;

function expandYear(y) {
  if (y.length === 4) return Number(y);
  if (y.length === 2) {
    const n = Number(y);
    return n <= 26 ? 2000 + n : 1900 + n;
  }
  return NaN;
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

// Понимает дату рождения в разных записях и возвращает ее части,
// приведенные к формату ДД.ММ.ГГГГ, либо null, если дата ненастоящая.
// Поддержано: 15051990, 150590, 15 05 1990, 15-05-1990, 15/05/1990,
// 15,05,1990, 15.05.1990, 5 2 1990, 15.05.90, 15 мая 1990, 10 февраля 1979.
export function parseBirthDate(birth) {
  let s = String(birth || "")
    .toLowerCase()
    .replace(/[   ]/g, " ")
    .replace(/[‐-―−]/g, "-")
    .replace(/\u0451/g, "е")
    .trim();
  if (!s) return null;
  // Убираем слова-обертки: "15 мая 1990 г.", "дата рождения: ...", "родился 15.05.1990"
  s = s.replace(/^(?:моя\s+)?(?:дата\s+рождения|дата|др|родил(?:ся|ась))\s*[:\-]?\s*/, "");
  s = s.replace(/\s*(?:года|год|г\.?)\s*$/, "").trim();

  let day, month, year;
  let m;
  if (/^\d{8}$/.test(s)) {
    day = Number(s.slice(0, 2));
    month = Number(s.slice(2, 4));
    year = Number(s.slice(4));
  } else if (/^\d{6}$/.test(s)) {
    day = Number(s.slice(0, 2));
    month = Number(s.slice(2, 4));
    year = expandYear(s.slice(4));
  } else if ((m = /^(\d{1,2})\s+([а-я]+)\s+(\d{4}|\d{2})$/.exec(s))) {
    if (!(m[2] in BIRTH_MONTHS)) return null;
    day = Number(m[1]);
    month = BIRTH_MONTHS[m[2]];
    year = expandYear(m[3]);
  } else if ((m = /^(\d{1,2})\s*[ .,\/\\-]\s*(\d{1,2})\s*[ .,\/\\-]\s*(\d{4}|\d{2})$/.exec(s))) {
    day = Number(m[1]);
    month = Number(m[2]);
    year = expandYear(m[3]);
  } else {
    return null;
  }

  if (!Number.isInteger(day) || !Number.isInteger(month) || !Number.isInteger(year)) return null;
  if (year < BIRTH_YEAR_MIN || year > BIRTH_YEAR_MAX) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  const formatted = pad2(day) + "." + pad2(month) + "." + year;
  return { day, month, year, raw: pad2(day) + pad2(month) + String(year), formatted };
}

export function calculateHeroProfile(birth, gender = "f") {
  const p = parseBirthDate(birth);
  if (!p) return null;
  const A = reduce22(p.day);
  const C = p.month;
  const E = reduce22(digitSum(p.year));
  const G = reduce22(A + C + E);
  const arcana = CONTENT.arcana.arcana.find((x) => x.id === A) || CONTENT.arcana.arcana[0];

  // Nature mechanics (exact formula from nature.js)
  const n22 = (v) => { let r = v; while (r > 22) r -= 22; while (r < 1) r += 22; return r; };
  const mechOf = (n) => {
    if ([1, 6, 11, 16, 21].includes(n)) return "initiator";
    if ([2, 7, 12, 17, 22].includes(n)) return "observer";
    if ([3, 8, 13, 18].includes(n)) return "creator";
    if ([4, 9, 14, 19].includes(n)) return "architect";
    return "researcher";
  };
  const D = n22(p.day);
  const M = n22(p.month);
  const Y = n22(digitSum(p.year));
  const P = n22(digitSum(p.raw));
  const R = n22(D + M + Y + P);
  const counts = {};
  for (const num of [D, M, Y, P, R]) {
    const k = mechOf(num);
    counts[k] = (counts[k] || 0) + 1;
  }
  const maxC = Math.max(...Object.values(counts));
  const leaders = Object.keys(counts).filter((k) => counts[k] === maxC);
  const leadMech = leaders.length === 1 ? leaders[0] : mechOf(P);
  const decKeys = ["instant", "emotion", "body", "speech", "will", "context"];
  const decKey = decKeys[((R - 1) % 6 + 6) % 6];

  const mechObj = CONTENT.arcana.natureMechanics[leadMech] || {};
  const decObj = CONTENT.arcana.natureDecisions[decKey] || {};
  const mechName = typeof mechObj.n === "string" ? mechObj.n : (mechObj.name || leadMech);
  const decName = typeof decObj.n === "string" ? decObj.n : (decObj.name || decKey);

  return {
    arcanaId: A,
    arcanaName: arcana.name,
    epithet: arcana.epithet,
    positions: { A, C, E, G },
    personality: genderize(arcana.personality, gender),
    light: genderize(arcana.light, gender),
    shadow: genderize(arcana.shadow, gender),
    pattern: genderize(arcana.pattern, gender),
    mechKey: leadMech,
    mechName: genderize(mechName, gender),
    decKey,
    decName: genderize(decName, gender)
  };
}

export function scoreStrategy(answers, gender = "f", answerTexts = null) {
  const counts = { act: 0, obs: 0, cre: 0, sup: 0 };
  for (const code of answers) {
    if (counts[code] !== undefined) counts[code]++;
  }
  const mx = Math.max(...Object.values(counts));
  const leaders = Object.keys(counts).filter((k) => counts[k] === mx && mx > 0);
  const key = leaders.length === 1 ? leaders[0] : "mixed";
  const prof = CONTENT.strategy.profiles[key] || CONTENT.strategy.profiles.mixed || {};
  const arr = (gender === "f" ? prof.F : prof.M) || prof.F || prof.M || [];
  const name = key === "mixed" ? "Смешанная стратегия" : (CONTENT.strategy.dirs[key] || key);
  const rawLead = arr[0] || ("Твой ведущий стиль выбора: " + name + ".");
  const rawStrong = arr[1] || "Умение опираться на естественный для себя способ действия.";
  const rawAttention = arr[2] || "Полезно замечать моменты, когда привычная стратегия срабатывает автоматически.";
  const breakdown = Object.entries(counts)
    .map(([k, v]) => (CONTENT.strategy.dirs[k] || k) + ": " + v + " из " + answers.length)
    .join("\n");
  // Полная расшифровка как на экране итога bridge.html: сильные стороны ведущего и дополнительных способов.
  const gkey = gender === "f" ? "F" : "M";
  const arrOf = (k) => { const pr = CONTENT.strategy.profiles[k] || {}; return pr[gkey] || pr.F || []; };
  const stripStrong = (x) => String(x || "").replace(/^Твоя сила\s*[—–-]\s*/i, "").trim();
  const stripAttn = (x) => String(x || "").replace(/^На что стоит обратить внимание:\s*/i, "").trim();
  const cap = (x) => (x ? x.charAt(0).toUpperCase() + x.slice(1) : x);
  const isMixed = leaders.length !== 1;
  const restVals = Object.keys(counts).filter((k) => counts[k] < mx).map((k) => counts[k]);
  const secondMax = restVals.length ? Math.max(...restVals) : 0;
  const second = !isMixed ? Object.keys(counts).filter((k) => k !== key && counts[k] > 0 && counts[k] === secondMax) : [];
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
  if (attnFull) fullLines.push("", "НА ЧТО ОБРАТИТЬ ВНИМАНИЕ", cap(attnFull));
  fullLines.push("", "Артефакт на этом этапе: Кристалл опоры. Ты " + (gender === "f" ? "получила" : "получил") + " кристалл. Он хранится у твоего героя.");
  return {
    key,
    name: genderize(name, gender),
    counts,
    lead: genderize(rawLead, gender),
    strong: genderize(rawStrong, gender),
    attention: genderize(rawAttention, gender),
    full: genderize(fullLines.join("\n"), gender)
  };
}

export function scoreChildhood(answers, gender = "f") {
  const st = { OK: 0, SR: 0, NT: 0, ZS: 0, RZ: 0, ZH: 0 };
  for (const code of answers) {
    if (st[code] !== undefined) st[code]++;
  }
  const bad = ["SR", "NT", "ZS", "RZ", "ZH"];
  const mx = Math.max(...bad.map((c) => st[c]));
  const leaders = bad.filter((c) => mx > 0 && st[c] === mx);
  const labels = CONTENT.childhood.labels;
  const texts = CONTENT.childhood.texts;
  const echo = CONTENT.childhood.adultEcho;

  const leadNames = leaders.map((c) => labels[c]).join(", ") || "Спокойная, безопасная реакция";
  const leadDesc = leaders.length
    ? leaders.map((c) => labels[c] + ": " + texts[c] + " Во взрослой жизни это может звучать как «" + genderize(echo[c], gender) + "».").join("\n\n")
    : texts.OK;
  const breakdown = CONTENT.childhood.codes.map((c) => labels[c] + ": " + st[c] + " из " + answers.length).join("\n");
  const kmFull = [
    "Что могло повлиять на твои первые реакции",
    "",
    leaders.length ? leadDesc : "Ни одно из детских переживаний не выделилось.",
    "",
    "Спокойная, безопасная реакция",
    texts.OK,
    "",
    "Позже в игре ты увидишь, как это звучит во взрослой жизни."
  ].join("\n");
  return {
    counts: st,
    leaders,
    okCount: st.OK,
    lead: genderize(leadNames, gender),
    strong: genderize(texts.OK, gender),
    attention: genderize(leadDesc, gender),
    full: genderize(kmFull, gender)
  };
}

export function scoreRealityWheel(initialWheel, sphereResults, gender = "f") {
  // sphereResults: [{ id, name, avg, improve, strength, term, extraAnswers }]
  const month = sphereResults.filter((s) => s.improve && s.term === "month").sort((a, b) => a.avg - b.avg);
  const year = sphereResults.filter((s) => s.improve && s.term === "year").sort((a, b) => a.avg - b.avg);
  const later = sphereResults.filter((s) => s.improve && s.term === "years").sort((a, b) => a.avg - b.avg);
  const ok = sphereResults.filter((s) => !s.improve).sort((a, b) => b.avg - a.avg);

  const lines = sphereResults.map((s, i) => {
    const init = initialWheel && initialWheel[i] != null ? initialWheel[i] : "—";
    const termTxt = s.improve ? (s.term === "month" ? "улучшить за месяц" : s.term === "year" ? "за год" : "за 3 года") : "пока устраивает";
    return "• " + s.name + ": интуитивно " + init + "/10, по вопросам " + s.avg + "/10 (" + termTxt + ")";
  });

  const topSupport = [...sphereResults].sort((a, b) => b.avg - a.avg).slice(0, 3).map((s) => s.name).join(", ");
  const focusNames = (month.length ? month : year.length ? year : sphereResults.slice().sort((a, b) => a.avg - b.avg).slice(0, 3)).map((s) => s.name).join(", ");

  return {
    month,
    year,
    later,
    ok,
    lead: genderize("Сферы на ближайший месяц: " + (month.length ? month.map((s) => s.name).join(", ") : "выберешь на Небе желаний") + ".", gender),
    strong: genderize("Наиболее наполненные сферы сейчас: " + topSupport + ".", gender),
    attention: genderize("Точки внимания: " + focusNames + ".", gender),
    full: genderize("Сравнение ощущений и ответов (нейтрально, без оценок):\n" + lines.join("\n"), gender)
  };
}

export function scoreDialog(answers, gender = "f") {
  // answers: [{side: "ego"|"self", pick: "yes"|"mid"|"no", wound?, word?, text?}, ...]
  const D = CONTENT.dialog || {};
  const wounds = D.wounds || {};
  function score(side) {
    return answers.filter(a => a.side === side).reduce((n, a) => n + (a.pick === "yes" ? 2 : a.pick === "mid" ? 1 : 0), 0);
  }
  const egoScore = score("ego");
  const selfScore = score("self");
  const egoYes = answers.filter(a => a.side === "ego" && a.pick === "yes").length;
  const selfYes = answers.filter(a => a.side === "self" && a.pick === "yes").length;
  const egoSeen = answers.filter(a => a.side === "ego" && (a.pick === "yes" || a.pick === "mid"));
  const selfSeen = answers.filter(a => a.side === "self" && (a.pick === "yes" || a.pick === "mid"));

  const wCnt = {};
  egoSeen.forEach(a => {
    if (a.wound) wCnt[a.wound] = (wCnt[a.wound] || 0) + (a.pick === "yes" ? 2 : 1);
  });
  const topWounds = Object.keys(wCnt).sort((a, b) => wCnt[b] - wCnt[a]).slice(0, 2);

  const lead = egoYes > selfYes
    ? "Чаще включаются привычные защитные реакции (Эго)"
    : selfYes > egoYes
    ? "Чаще звучит живой контакт с собой (Самость)"
    : "Защитные реакции и живой выбор звучат в равной мере";

  const strongLine = egoSeen.length
    ? "Есть реакции, которые включаются сами, еще до того как ты успеваешь осознать, что произошло. Это автоматическая реакция. Начать замечать ее уже значит, что с этим можно работать и выбирать осознанно."
    : "В этих ситуациях привычные реакции почти не отозвались. Это тоже результат: возможно, они не про тебя, или проявляются в других обстоятельствах.";

  let insight = "";
  if (egoSeen.length && topWounds.length) {
    const names = topWounds.map(k => wounds[k]?.name || k).join(" и ");
    insight = "Чаще всего тебе знакомо: " + names + ".";
  }

  const notes = topWounds.map(k => {
    const w = wounds[k];
    return w ? (w.name.charAt(0).toUpperCase() + w.name.slice(1) + ": " + w.note) : "";
  }).filter(Boolean);

  const fullLines = [
    lead,
    "",
    strongLine,
    insight ? "\n" + insight : "",
    notes.length ? "\n" + notes.join("\n\n") : "",
    "",
    "Этот результат показывает не тип личности, а то, какие привычные способы защищаться и справляться отозвались именно в этой сцене.",
    "Защитные реакции не враг. Они когда-то помогали. Сейчас полезно просто замечать, когда они включаются сами, и спрашивать себя: это еще нужно, или я могу выбрать иначе?"
  ].filter(Boolean);

  return {
    ego: egoScore,
    self: selfScore,
    egoYes,
    selfYes,
    topWounds,
    lead: genderize(lead, gender),
    strong: genderize(strongLine, gender),
    attention: genderize(insight || "Замечай моменты, когда привычная защита начинает выбирать вместо тебя.", gender),
    full: genderize(fullLines.join("\n"), gender)
  };
}

export function scoreBg16(state, gender = "f") {
  const leadCodes = ["NT", "RZ", "ZH", "SR", "ZS", "TI"];
  const resCodes = ["P1", "P2", "P3", "P4", "P5", "P6", "P7"];
  const scores = {};
  for (const c of [...leadCodes, ...resCodes]) scores[c] = 0;

  for (const a of state.answers || []) {
    if (scores[a] !== undefined) scores[a] += 1;
  }
  for (const [code, val] of Object.entries(state.echo || {})) {
    const pts = CONTENT.bg16.echoPts[val] || 0;
    if (scores[code] !== undefined) scores[code] += pts;
  }

  const sortedLead = leadCodes.map((c) => ({ code: c, pts: scores[c] })).sort((a, b) => b.pts - a.pts);
  const sortedRes = resCodes.map((c) => ({ code: c, pts: scores[c] })).sort((a, b) => b.pts - a.pts);
  const top3 = sortedLead.filter((x) => x.pts > 0).slice(0, 3);
  const topLead = top3[0] || sortedLead[0];
  const prof = CONTENT.bg16.profiles[topLead.code];
  const topRes = sortedRes.filter((x) => x.pts > 0).slice(0, 2);

  // Recovery style
  const styleCounts = {};
  for (const code of Object.values(state.style || {})) {
    styleCounts[code] = (styleCounts[code] || 0) + 1;
  }
  const social = (styleCounts.ex || 0) > (styleCounts.in || 0) ? "ex" : (styleCounts.in || 0) > (styleCounts.ex || 0) ? "in" : "amb";
  const channels = ["body", "mind", "feel"].sort((a, b) => (styleCounts[b] || 0) - (styleCounts[a] || 0));
  const stSocial = CONTENT.bg16.styleTexts[social];
  const stChan = CONTENT.bg16.styleTexts[channels[0]];

  const top3Names = (top3.length ? top3 : [topLead]).map((x) => genderize(CONTENT.bg16.profiles[x.code].title, gender));
  const resNames = topRes.map((x) => genderize(CONTENT.bg16.profiles[x.code].title, gender));

  const formula = prof && prof.formula ? genderize(prof.formula, gender) : "";
  const summary = prof && prof.summary ? genderize(prof.summary, gender) : "";
  const direction = prof && prof.direction ? genderize(prof.direction, gender) : "";

  const pct = (pts, total) => (total > 0 ? Math.round((pts / total) * 100) : 0);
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
    return L.join("\n");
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
    topLeadCode: topLead.code,
    topLeadTitle: genderize(prof.title, gender),
    top3: top3Names,
    resources: resNames,
    lead: "Ведущее фоновое состояние: " + genderize(prof.title, gender) + (top3Names.length > 1 ? " (рядом: " + top3Names.slice(1).join(", ") + ")" : ""),
    strong: genderize((resNames.length ? "Ресурсные опоры: " + resNames.join(", ") + ". " : "") + "Восстановление сил: " + (stSocial ? stSocial.t : "") + (stChan ? ", канал — " + stChan.t : "") + ".", gender),
    attention: genderize((formula ? "Как это включается: " + formula + " " : "") + direction, gender),
    full: genderize(bgFull.join("\n"), gender)
  };
}

export function scoreBetray(answers, gender = "f") {
  // answers: array of 'sh' | 'sp' | 'mid' matching CONTENT.betray.questions (length 24)
  let shTotal = 0;
  let spTotal = 0;
  let midTotal = 0;
  const byGroup = {};
  const shadowForms = {};
  const supportForms = {};

  CONTENT.betray.questions.forEach((q, idx) => {
    const a = answers[idx];
    if (!byGroup[q.groupId]) byGroup[q.groupId] = { title: q.groupTitle, sh: 0, sp: 0, mid: 0 };
    if (a === "sh") {
      shTotal++;
      byGroup[q.groupId].sh++;
      shadowForms[q.shadowTitle] = (shadowForms[q.shadowTitle] || 0) + 1;
    } else if (a === "sp") {
      spTotal++;
      byGroup[q.groupId].sp++;
      supportForms[q.supportTitle] = (supportForms[q.supportTitle] || 0) + 1;
    } else if (a === "mid") {
      midTotal++;
      byGroup[q.groupId].mid++;
    }
  });

  const topShadow = Object.entries(shadowForms).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k);
  const topSupport = Object.entries(supportForms).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k);
  const groupLines = Object.values(byGroup).map((g) => "• " + g.title + ": тень " + g.sh + ", опора " + g.sp + (g.mid ? ", иногда " + g.mid : ""));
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
  }

  return {
    shTotal,
    spTotal,
    midTotal,
    topShadow,
    topSupport,
    lead: spTotal > shTotal ? "Чаще ты опираешься на себя" : shTotal > spTotal ? "Чаще привычно отодвигаешь себя" : "Опора на себя и привычная тень проявляются в равной мере",
    strong: genderize(topSupport.length ? "Где ты уже опираешься на себя: " + topSupport.join(", ") + "." : "В разных ситуациях ты замечаешь свои реакции — это основа контакта с собой.", gender),
    attention: genderize(topShadow.length ? "Где чаще отодвигаешь себя: " + topShadow.join(", ") + "." : "Явных зон самопредательства в этих ответах не выделилось.", gender),
    full: genderize(betrayFull.join("\n"), gender),
    // Короткий итог как на betray.html по умолчанию: без свернутого блока «Подробнее по каждой ситуации».
    short: genderize(betrayFull.slice(0, betrayFull.indexOf("Подробнее по каждой ситуации")).join("\n").trim(), gender)
  };
}

// Короткий итог Круга тени и опоры для чата (и для старых сохранений без поля short).
export function betrayShortText(item) {
  if (!item) return "";
  if (item.short) return item.short;
  const full = String(item.full || "");
  const i = full.indexOf("Подробнее по каждой ситуации");
  return i >= 0 ? full.slice(0, i).trim() : full;
}

export function scoreValues(state, gender = "f") {
  const sphereObj = CONTENT.values.spheres[state.sphereIdx] || CONTENT.values.spheres[0];
  const doms = CONTENT.values.domains;
  const CHOICE_TAGS = CONTENT.values.choiceTags || [
    ["achievement", "autonomy", "security"], ["mastery", "autonomy", "security"], ["connection", "autonomy", "security"],
    ["connection", "autonomy", "security"], ["connection", "authenticity", "security"], ["security", "novelty", "security"],
    ["autonomy", "connection", "security"], ["mastery", "novelty", "security"], ["authenticity", "contribution", "recovery"],
    ["recovery", "novelty", "security"], ["integrity", "recognition", "security"], ["legacy", "contribution", "security"]
  ];
  // New runs store semantic tags and the exact sphere-specific wording.
  // Older in-progress runs stored the legacy va/vb/vc labels; map those safely.
  const normalizedTags = (state.tags || []).map((tag, i) => {
    if (CONTENT.values.valueNames[tag]) return tag;
    const d = doms[i];
    if (!d) return null;
    if (tag === d.va) return CHOICE_TAGS[i][0];
    if (tag === d.vb) return CHOICE_TAGS[i][1];
    if (tag === d.vc) return CHOICE_TAGS[i][2];
    return null;
  });
  const counts = {};
  for (const tag of normalizedTags) {
    if (!tag) continue;
    counts[tag] = (counts[tag] || 0) + 1;
  }
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const names = top.map(([k]) => CONTENT.values.valueNames[k] || k);
  // Полная «Карта твоей системы ценностей» как на values-main.html.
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
  const tagIds = new Set(CHOICE_TAGS.flat());
  const tagOf = (i, label) => {
    if (tagIds.has(label)) return label;
    const d = doms[i];
    if (!d) return null;
    if (label === d.va) return CHOICE_TAGS[i][0];
    if (label === d.vb) return CHOICE_TAGS[i][1];
    if (label === d.vc) return CHOICE_TAGS[i][2];
    return null;
  };
  const textOf = (i, label) => {
    if (tagIds.has(label)) {
      const sp = Math.min(state.sphereIdx || 0, CONTENT.values.sphereOptionTexts.length - 1);
      return (CONTENT.values.sphereOptionTexts[sp] || {})[label] || label;
    }
    const d = doms[i];
    if (!d) return label;
    if (label === d.va) return d.a;
    if (label === d.vb) return d.b;
    if (label === d.vc) return d.c;
    return label;
  };
  const goalDomain = Math.min(state.sphereIdx || 0, doms.length - 1);
  const goalsList = CONTENT.values.goals[state.sphereIdx] || [];
  let goalBranch = Number.isInteger(state.goalBranch) ? state.goalBranch : goalsList.indexOf(state.goal);
  if (goalBranch < 0 || goalBranch >= goalsList.length) goalBranch = 0;
  const goalTags = (GOAL_TAGS[goalDomain] || [])[goalBranch] || [];
  const ansRows = Array.isArray(state.answers) && state.answers.length
    ? state.answers.map((answer, i) => ({ i, label: answer && answer.answer || "", tag: answer && answer.tag || normalizedTags[i] }))
    : (state.tags || []).map((label, i) => ({ i, label: textOf(i, label), tag: normalizedTags[i] }));
  const innerCounts = {};
  for (const r of ansRows) {
    if (r.i === goalDomain || !r.tag) continue;
    innerCounts[r.tag] = (innerCounts[r.tag] || 0) + 1;
  }
  const inner = Object.entries(innerCounts).sort((a, b) => b[1] - a[1]);
  const own = ansRows[goalDomain];
  const vFull = ["Карта твоей системы ценностей", "", "Здесь сопоставлены твоя осознанная цель и повторяющиеся приоритеты, которые проявились в твоих выборах.", ""];
  vFull.push("ТВОЯ ОСОЗНАННАЯ ЦЕЛЬ", (state.goal || "—") + " · " + (sphereObj ? sphereObj.name : "—"), "");
  vFull.push("С ЧЕМ ТЫ СВЯЗЫВАЕШЬ ЭТУ СФЕРУ", own ? ((doms[goalDomain] || {})["v" + ["", "a", "b", "c"][Math.max(0, CHOICE_TAGS[goalDomain].indexOf(own.tag)) + 1]] || own.label) : "Ответ не зафиксирован", "");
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
    for (const r of found) vFull.push("  " + (sphereObj ? sphereObj.name : doms[r.i].n) + ": «" + genderize(textOf(r.i, r.label), gender) + "»");
  }
  if (!anyEx) vFull.push("Пока нет повторяющихся выборов, на которых можно показать устойчивый пример.");
  vFull.push("", "ЧТО ПОДТВЕРЖДАЮТ РЕАЛЬНЫЕ РЕШЕНИЯ");
  const evLabels = { realDecision: "Решение за последние 6–12 месяцев", resourceAllocation: "Куда регулярно направляются ресурсы", participation: "Участие в сфере", currentPattern: "Что поддерживают текущие действия", driver: "Что влияет на твой выбор" };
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
  return {
    sphere: sphereObj ? sphereObj.name : "",
    goal: state.goal || "",
    topValues: names,
    lead: "Ведущие ценностные ориентиры: " + (names.length ? names.join(", ") : "определяются по ответам"),
    strong: genderize("В разных сферах у тебя устойчиво повторяются ценности: " + (names.join(", ") || "свой баланс") + ".", gender),
    attention: genderize("Выбранная цель («" + (state.goal || "твое направление") + "») будет двигаться легче, если не спорит с твоими главными ценностями, а опирается на них.", gender),
    full: genderize(vFull.join("\n"), gender)
  };
}

export function scoreBenefit(state, gender = "f") {
  const sphere = CONTENT.benefit.spheres[state.sphereIdx] || CONTENT.benefit.spheres[0];
  const primaryNames = (state.primary || []).map((id) => {
    const n = CONTENT.benefit.needs.find((x) => x.id === id);
    return n ? n.name : id;
  });
  const keepCount = (state.answers || []).filter((x) => x === "b").length;
  const moveCount = (state.answers || []).filter((x) => x === "a").length;

  // Полная карта «Что стоит за желанием» как на benefit-main.html.
  const SIG = CONTENT.benefitSignals.signals;
  const PROT = CONTENT.benefitSignals.protection;
  const protectionFor = (k) => PROT[k] || "знакомые условия или ощущение безопасности";
  const needName = (id) => { const n = CONTENT.benefit.needs.find((x) => x.id === id); return n ? n.name : id; };
  const rows = [];
  (state.qQueue || []).forEach((q, i) => {
    const ans = (state.answers || [])[i];
    if (!ans) return;
    let signal = null;
    if (q.br) signal = ans === "a" ? q.br.ma : q.br.mb;
    else if (/^need_(.+)_2$/.test(q.id)) {
      const nid = /^need_(.+)_2$/.exec(q.id)[1];
      const br = CONTENT.benefit.branches[nid] || {};
      const first = rows.find((x) => x.id === "need_" + nid + "_1");
      const f = first && first.choice === "a" ? br.fa : br.fb;
      signal = f ? (ans === "a" ? f.ma : f.mb) : null;
    }
    else if (q.id === "crossAlternative") signal = ans === "a" ? "need_flexibility" : "object_meaning";
    else if (q.id === "crossCost") signal = ans === "a" ? "integrate_change" : "check_cost";
    else if (q.id === "behavior") signal = ans === "a" ? "real_action" : "preparation";
    rows.push({ id: q.id, signal, choice: ans, answer: genderize(ans === "a" ? q.a : q.b, gender) });
  });
  const branches = (state.primary || []).map((id) => {
    const br = rows.filter((x) => x.id === "need_" + id + "_1" || x.id === "need_" + id + "_2");
    const counts = {};
    for (const x of br) if (x.signal && SIG[x.signal]) counts[x.signal] = (counts[x.signal] || 0) + 1;
    const signals = Object.keys(counts).map((k) => ({ key: k, count: counts[k], info: SIG[k] })).sort((a, b) => b.count - a.count);
    return { id, name: needName(id), signals };
  });
  const global = {};
  for (const b of branches) for (const sg of b.signals) {
    if (!global[sg.key]) global[sg.key] = { key: sg.key, count: 0, lines: 0, info: sg.info };
    global[sg.key].count += sg.count;
    global[sg.key].lines += 1;
  }
  const convergences = Object.values(global).filter((x) => x.lines >= 2).sort((a, b) => b.lines - a.lines || b.count - a.count);
  const find = (id) => rows.find((x) => x.id === id);
  const alternative = find("crossAlternative"), cost = find("crossCost"), behavior = find("behavior");
  const bFull = ["ТВОЯ КАРТА ВНУТРЕННЕЙ СХЕМЫ", "Что стоит за желанием", state.goal || "", ""];
  bFull.push("СМЫСЛ ЗАПРОСА", (state.goal || "") + " → то, что ты хочешь получить через этот результат → " + (state.primary || []).map(needName).join(", "));
  bFull.push("Желаемый объект — форма. Важнее понять, какие жизненные условия и ощущения ты пытаешься с его помощью создать.", "");
  bFull.push("01 · ОПОРЫ ТВОЕГО ЖЕЛАНИЯ", "Ты " + (gender === "f" ? "сама отметила" : "сам отметил") + " их как наиболее важные.");
  (state.primary || []).forEach((id, i) => bFull.push("0" + (i + 1) + ". " + needName(id) + " — ключевая потребность"));
  const others = (state.needs || []).filter((n) => !(state.primary || []).includes(n)).map(needName);
  bFull.push("Это не рейтинг между потребностями: все выбранные опоры важны." + (others.length ? " Остальные отмеченные запросы: " + others.join(" · ") + "." : ""));
  bFull.push("", "02 · КАК ТЫ ВЫБИРАЕШЬ В ВАЖНЫХ СИТУАЦИЯХ", "Не перечень ответов, а повторяющиеся способы реагирования.");
  branches.forEach((b, i) => {
    bFull.push("", "Направление " + (i + 1) + ": " + b.name);
    if (!b.signals.length) { bFull.push("В этой части пока не хватает ответов, чтобы заметить повторяющуюся реакцию."); return; }
    for (const sg of b.signals) {
      bFull.push(sg.info.name, sg.info.detail, "Что это может помогать сохранить: " + protectionFor(sg.key), "Попробуй на практике: " + sg.info.way);
    }
    if (b.signals.length > 1) bFull.push("В разных обстоятельствах могут проявляться разные реакции. Это не одна постоянная реакция: выбор зависит от контекста.");
  });
  if (convergences.length) {
    bFull.push("", "03 · ОБЩАЯ ТЕМА ОТВЕТОВ", "Что объединяет разные части твоего исследования.");
    for (const sg of convergences.slice(0, 2)) bFull.push("", sg.info.name + " — общий мотив ответов", sg.info.detail, "Что может стоять за этим выбором: " + protectionFor(sg.key));
  } else {
    bFull.push("", "03 · ОТВЕТЫ ПОКАЗЫВАЮТ РАЗНЫЕ СТОРОНЫ ВЫБОРА", "Пока в разных обстоятельствах проявляются разные способы действовать. Это нормально: одна и та же цель может затрагивать несколько важных для тебя потребностей.");
  }
  bFull.push("", "04 · ДРУГОЙ ПУТЬ К ТОМУ ЖЕ СМЫСЛУ", "Проверка: важен сам объект или то, что он должен дать?");
  if (alternative) {
    const alt = alternative.signal === "need_flexibility"
      ? "Ты " + (gender === "f" ? "готова" : "готов") + " оценивать альтернативы по тому, насколько они закрывают твои реальные запросы. Значит, полезно сравнить несколько маршрутов, не обесценивая исходную цель."
      : "Сам желаемый результат имеет для тебя самостоятельную ценность. Альтернативы могут закрыть часть потребностей, но не обязаны быть равноценной заменой.";
    bFull.push("Твое желание: " + (state.goal || ""), "Твоя позиция: " + alternative.answer, alt);
  }
  if (cost) {
    const c = cost.signal === "integrate_change"
      ? "Ты " + (gender === "f" ? "склонна" : "склонен") + " заранее думать, как встроить новый результат в жизнь. Это ресурс для подготовки реалистичного плана."
      : "Ты замечаешь цену перемен и проверяешь, не окажутся ли новые условия слишком дорогими. Это не отказ от цели, а способ заранее обозначить приемлемые границы.";
    bFull.push("", "Цена изменений: " + (cost.signal === "integrate_change" ? "Готовность встроить перемены" : "Проверка новых обязательств"), c);
  }
  bFull.push("", "05 · ТВОИ ДЕЙСТВИЯ", "Сопоставим твои ответы с тем, что ты уже " + (gender === "f" ? "пробовала" : "пробовал") + ".");
  if (behavior) {
    const did = behavior.signal === "real_action";
    bFull.push("Твой опыт: " + (did ? "Ты уже " + (gender === "f" ? "делала" : "делал") + " шаг" : "Пока больше подготовки"),
      did ? "Ты " + (gender === "f" ? "вспомнила" : "вспомнил") + " конкретное действие. Это важная опора: у тебя уже есть опыт движения к желаемому."
        : "Пока между намерением и действием сохраняется пауза. Выбери следующий небольшой шаг, который поможет перейти от подготовки к действию.");
  }
  bFull.push("", "ГЛАВНЫЙ ВЫВОД", convergences.length ? "Есть тема, к которой стоит присмотреться" : "В твоих ответах проявились разные способы выбора",
    convergences.length
      ? "В разных частях исследования повторилась тема «" + convergences[0].info.name + "». Она может объяснять часть осторожности или выбора, но сама по себе не доказывает вторичную выгоду. Сверь ее с тем, что ты выбираешь и делаешь."
      : "Твои ответы показывают несколько контекстных реакций. Не нужно сводить их к одной «выгоде»: посмотри, какие из них повторяются и как проявляются в твоих решениях.");

  return {
    sphere: sphere ? sphere.name : "",
    goal: state.goal || "",
    primaryNeeds: primaryNames,
    lead: "Опоры твоего желания: " + (primaryNames.join(", ") || "свобода и устойчивость"),
    strong: genderize("Ты ясно видишь, какие живые потребности стоят за желанием «" + (state.goal || "") + "»: " + primaryNames.join(", ") + ".", gender),
    attention: genderize(
      keepCount >= moveCount
        ? "Привычный сценарий сейчас может беречь твое спокойствие и предсказуемость. Важно двигаться к переменам мягкими шагами, не ломая опору."
        : "В твоих ответах заметна готовность пробовать новый способ действий, сохраняя важные для себя опоры.",
      gender
    ),
    full: genderize(bFull.join("\n"), gender)
  };
}

export function buildPersonalSynthesis(user) {
  const g = user.gender || "f";
  const r = user.results || {};
  const lines = ["✦ ТВОЙ ПЕРСОНАЛЬНЫЙ РАЗБОР", ""];

  // Include every completed research block from the main game.
  // Each line is built from this player's saved result, never from a generic profile.
  const blocks = [
    ["hero", "Природа героя"],
    ["cards", "Выбранная дорога"],
    ["strategy", "Стратегия выбора"],
    ["childhood", "Истории одного детства"],
    ["wheel_init", "Колесо жизненного баланса · по ощущениям"],
    ["wheel_real", "Колесо жизненного баланса · по ответам"],
    ["dialog", "Кто сейчас выбирает"],
    ["bg16", "Ведущее фоновое состояние"],
    ["betray", "Круг тени и опоры"],
    ["values", "Система ценностей"],
    ["benefit", "Вторичные выгоды"]
  ];
  let number = 0;
  for (const [id, title] of blocks) {
    const item = r[id];
    if (!item) continue;
    number += 1;
    lines.push(number + ". " + title);
    if (item.lead) lines.push(item.lead);
    if (item.strong) lines.push("Твоя опора: " + item.strong);
    if (item.attention) lines.push("На что обратить внимание: " + item.attention);
    lines.push("");
  }

  if (user.wishes && user.wishes.quantum) {
    lines.push("✦ Квантовое желание: «" + user.wishes.quantum + "»");
    lines.push("");
  }
  if (user.wishes && user.wishes.goals && user.wishes.goals.length) {
    lines.push("✦ Цели ближайшего пути:");
    user.wishes.goals.forEach((goal, i) => lines.push("  " + (i + 1) + ". " + goal));
    lines.push("");
  }
  lines.push(genderize(
    "Главный ориентир на следующие 12 недель: опираться на свои сильные стороны, замечать привычный автоматизм без самокритики и делать один посильный шаг по формуле «Выбираю — Делаю — Сделано».",
    g
  ));
  return lines.join("\n");
}

// «Кто сейчас выбирает» — тест с 16 утверждениями из triangle.js живой игры. Подсчет и тексты итога один в один.
export function scoreTriangle(answers, gender = "f") {
  const cards = CONTENT.triangle.cards;
  const all = (answers || []).map((pick, i) => ({ ...(cards[i] || {}), pick }));
  const score = (side) => all.filter((a) => a.side === side).reduce((n, a) => n + (a.pick === "yes" ? 2 : a.pick === "mid" ? 1 : 0), 0);
  const egoScore = score("ego"), selfScore = score("self");
  const egoRate = Math.round(egoScore / 16 * 100), selfRate = Math.round(selfScore / 16 * 100);
  const wCnt = {};
  all.filter((a) => a.side === "ego" && (a.pick === "yes" || a.pick === "mid")).forEach((a) => {
    if (a.wound) wCnt[a.wound] = (wCnt[a.wound] || 0) + (a.pick === "yes" ? 2 : 1);
  });
  const topWounds = Object.keys(wCnt).sort((a, b) => wCnt[b] - wCnt[a]).slice(0, 2);
  const egoSeen = all.filter((a) => a.side === "ego" && (a.pick === "yes" || a.pick === "mid"));
  const selfSeen = all.filter((a) => a.side === "self" && (a.pick === "yes" || a.pick === "mid"));
  const strongLine = egoSeen.length
    ? "Есть реакции, которые включаются сами, еще до того как ты успеваешь осознать, что произошло. Это автоматическая реакция. Начать замечать ее уже значит, что с этим можно работать и выбирать осознанно."
    : "В этих ситуациях привычные реакции почти не отозвались. Это тоже результат: возможно, они не про тебя, или проявляются в других обстоятельствах.";
  const parts = ["Что тебе знакомо", "", strongLine];
  if (!egoSeen.length && !selfSeen.length) parts.push("", "Ни одна формулировка не отозвалась как «про меня». Это тоже результат: можно вернуться к этому шагу позже.");
  const W = CONTENT.triangle.wounds;
  const wounds = topWounds.filter((k) => W[k]);
  if (egoSeen.length) {
    parts.push("", "На что обратить внимание", "Чаще всего тебе знакомо: " + (wounds.length ? wounds.map((k) => W[k].name).join(" и ") : "несколько разных привычных способов") + ".");
    parts.push("", "Эти способы когда-то помогали справляться. Сейчас полезно просто замечать, когда они включаются сами, и спрашивать себя: это еще нужно, или я могу выбрать иначе?");
    for (const k of wounds) parts.push("", W[k].name.charAt(0).toUpperCase() + W[k].name.slice(1) + ": " + W[k].note);
  }
  return {
    v: 7,
    egoScore, selfScore, egoRate, selfRate,
    ego: all.filter((a) => a.side === "ego" && a.pick === "yes").length,
    self: all.filter((a) => a.side === "self" && a.pick === "yes").length,
    doubtCount: all.filter((a) => a.pick === "mid").length,
    topWounds,
    lead: strongLine,
    strong: egoSeen.length ? "Чаще всего тебе знакомо: " + (wounds.length ? wounds.map((k) => W[k].name).join(" и ") : "несколько разных привычных способов") + "." : "",
    attention: "",
    full: genderize(parts.join("\n"), gender)
  };
}
