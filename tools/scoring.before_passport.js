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

export function scoreStrategy(answers, gender = "f") {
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
  return {
    key,
    name: genderize(name, gender),
    counts,
    lead: genderize(rawLead, gender),
    strong: genderize(rawStrong, gender),
    attention: genderize(rawAttention, gender),
    full: genderize(rawLead + "\n\nРаспределение ответов:\n" + breakdown, gender)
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
  return {
    counts: st,
    leaders,
    okCount: st.OK,
    lead: genderize(leadNames, gender),
    strong: genderize("Спокойная, безопасная реакция выбрана " + st.OK + " из " + answers.length + ". " + texts.OK, gender),
    attention: genderize(leadDesc, gender),
    full: genderize(leadDesc + "\n\nВсе реакции:\n" + breakdown, gender)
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
  const ego = answers.filter((a) => a === "ego").length;
  const self = answers.filter((a) => a === "self").length;
  const lead = "Защитник: " + ego + " · Самость: " + self;
  const paras = (CONTENT.dialog.resultParagraphs || []).map((p) => genderize(p, gender)).join("\n\n");
  return {
    ego,
    self,
    lead,
    strong: genderize(self > 0 ? "В " + self + " из " + answers.length + " ситуаций уже звучит голос Самости — способность замечать и выбирать." : "Защитник старается уберечь тебя от риска. Заметить его — уже первый шаг к выбору.", gender),
    attention: genderize("Защитник включается " + ego + " раз(а) из " + answers.length + " — там, где важна предсказуемость и безопасность.", gender),
    full: genderize(lead + (paras ? "\n\n" + paras : ""), gender)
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

  return {
    topLeadCode: topLead.code,
    topLeadTitle: genderize(prof.title, gender),
    top3: top3Names,
    resources: resNames,
    lead: "Ведущее фоновое состояние: " + genderize(prof.title, gender) + (top3Names.length > 1 ? " (рядом: " + top3Names.slice(1).join(", ") + ")" : ""),
    strong: genderize((resNames.length ? "Ресурсные опоры: " + resNames.join(", ") + ". " : "") + "Восстановление сил: " + (stSocial ? stSocial.t : "") + (stChan ? ", канал — " + stChan.t : "") + ".", gender),
    attention: genderize((formula ? "Как это включается: " + formula + " " : "") + direction, gender),
    full: genderize(
      "Ведущее состояние: " + prof.title + "\n" +
      (formula ? "Личная формула: " + formula + "\n" : "") +
      (summary ? summary + "\n\n" : "\n") +
      (direction ? "Куда смотреть: " + direction + "\n\n" : "") +
      "Тройка фоновых состояний: " + top3Names.join(", ") + "\n" +
      (resNames.length ? "Твои опоры: " + resNames.join(", ") + "\n" : "") +
      (stSocial ? "Восстановление: " + stSocial.t + " — " + stSocial.x : ""),
      gender
    )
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

  return {
    shTotal,
    spTotal,
    midTotal,
    topShadow,
    topSupport,
    lead: "Опора на себя: " + spTotal + " из " + answers.length + " · Привычная тень: " + shTotal + " из " + answers.length + (midTotal ? " · Иногда: " + midTotal : ""),
    strong: genderize(topSupport.length ? "Где ты уже опираешься на себя: " + topSupport.join(", ") + "." : "В разных ситуациях ты замечаешь свои реакции — это основа контакта с собой.", gender),
    attention: genderize(topShadow.length ? "Где чаще отодвигаешь себя: " + topShadow.join(", ") + "." : "Явных зон самопредательства в этих ответах не выделилось.", gender),
    full: genderize("Картина по 6 направлениям (48 проявлений тени и опоры):\n" + groupLines.join("\n") +
      (topSupport.length ? "\n\nТвои опоры: " + topSupport.join(", ") : "") +
      (topShadow.length ? "\nЗоны тени: " + topShadow.join(", ") : ""), gender)
  };
}

export function scoreValues(state, gender = "f") {
  const counts = {};
  for (const tag of state.tags || []) {
    if (!tag) continue;
    counts[tag] = (counts[tag] || 0) + 1;
  }
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const names = top.map(([k]) => CONTENT.values.valueNames[k] || k);
  const sphereObj = CONTENT.values.spheres[state.sphereIdx] || CONTENT.values.spheres[0];
  return {
    sphere: sphereObj ? sphereObj.name : "",
    goal: state.goal || "",
    topValues: names,
    lead: "Ведущие ценностные ориентиры: " + (names.length ? names.join(", ") : "определяются по ответам"),
    strong: genderize("В разных сферах у тебя устойчиво повторяются ценности: " + (names.join(", ") || "свой баланс") + ".", gender),
    attention: genderize("Выбранная цель («" + (state.goal || "твое направление") + "») будет двигаться легче, если не спорит с твоими главными ценностями, а опирается на них.", gender),
    full: genderize(
      "Сфера: " + (sphereObj ? sphereObj.name : "—") + "\n" +
      "Цель: " + (state.goal || "—") + "\n" +
      "Повторяющиеся ценности: " + (names.join(", ") || "—"),
      gender
    )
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
    full: genderize(
      "Сфера: " + (sphere ? sphere.name : "—") + "\n" +
      "Желание: " + (state.goal || "—") + "\n" +
      "Ключевые потребности: " + (primaryNames.join(", ") || "—") + "\n" +
      "Это не значит, что трудности тебе «выгодны» — это подсказка, что именно важно сохранить, когда ты идешь к цели.",
      gender
    )
  };
}

export function buildPersonalSynthesis(user) {
  const g = user.gender || "f";
  const r = user.results || {};
  const lines = [];
  lines.push("✦ ТВОЙ ПЕРСОНАЛЬНЫЙ РАЗБОР");
  lines.push("");
  if (r.hero) lines.push("1. Природа героя: " + r.hero.lead);
  if (r.strategy) lines.push("2. Стратегия выбора: " + r.strategy.lead);
  if (r.bg16) lines.push("3. Фоновое состояние: " + r.bg16.lead);
  if (r.betray) lines.push("4. Тень и опора: " + r.betray.lead);
  if (r.values) lines.push("5. Ценности: " + r.values.lead);
  if (r.benefit) lines.push("6. Вторичные выгоды: " + r.benefit.lead);
  if (user.wishes && user.wishes.quantum) {
    lines.push("");
    lines.push("✦ Квантовое желание: «" + user.wishes.quantum + "»");
  }
  if (user.wishes && user.wishes.goals && user.wishes.goals.length) {
    lines.push("✦ Три цели ближайшего пути:");
    user.wishes.goals.forEach((goal, i) => lines.push("  " + (i + 1) + ". " + goal));
  }
  lines.push("");
  lines.push(genderize(
    "Главный ориентир на следующие 12 недель: опираться на свои сильные стороны, замечать привычный автоматизм без самокритики и делать один посильный шаг по формуле «Выбираю — Делаю — Сделано».",
    g
  ));
  return lines.join("\n");
}
