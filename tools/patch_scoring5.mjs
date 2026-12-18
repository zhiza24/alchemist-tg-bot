import fs from "node:fs";
const p = "src/scoring.js";
let s = fs.readFileSync(p, "utf8");
function rep(a, b) { if (!s.includes(a)) throw new Error("missing: " + a.slice(0, 90)); s = s.replace(a, b); }
rep(`  const moveCount = (state.answers || []).filter((x) => x === "a").length;
`,
`  const moveCount = (state.answers || []).filter((x) => x === "a").length;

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
    else if (/^need_.+_2$/.test(q.id)) signal = ans === "a" ? q.ma : q.mb;
    else if (q.id === "crossAlternative") signal = ans === "a" ? "need_flexibility" : "object_meaning";
    else if (q.id === "crossCost") signal = ans === "a" ? "integrate_change" : "check_cost";
    else if (q.id === "behavior") signal = ans === "a" ? "real_action" : "preparation";
    rows.push({ id: q.id, signal, answer: genderize(ans === "a" ? q.a : q.b, gender) });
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
`);
const start = s.indexOf(`    full: genderize(\n      "Сфера: " + (sphere ? sphere.name : "—")`);
if (start < 0) throw new Error("benefit full missing");
const end = s.indexOf("gender\n    )", start);
s = s.slice(0, start) + `    full: genderize(bFull.join("\\n"), gender)` + s.slice(end + "gender\n    )".length);
fs.writeFileSync(p, s);
console.log("ok");
