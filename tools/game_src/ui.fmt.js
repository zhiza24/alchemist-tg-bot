npm warn exec The following package was not found and will be installed: prettier@3.10.3
(function () {
  "use strict";
  const D = GPassportData,
    P = GPassport.load(),
    book = GPassport.ensure(P),
    layers = book && book.layers;
  const female = P.gender === "f";
  const femaleNames = [
    "Создательница",
    "Хранительница",
    "Садовница",
    "Архитектор",
    "Наставница",
    "Дипломат",
    "Путница",
    "Укротительница",
    "Искательница",
    "Навигатор",
    "Судья",
    "Меняющая перспективу",
    "Алхимик",
    "Целительница",
    "Испытательница",
    "Разрушительница",
    "Провидица",
    "Сновидица",
    "Светоносица",
    "Пробужденная",
    "Завершительница",
    "Странница",
  ];
  const esc = (x) =>
    String(x == null ? "" : x).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  // Только явные согласованные формы, без изменения произвольных окончаний.
  function wording(x) {
    return esc(GPassport.say(String(x || ""), P.gender));
  }
  const doneU = (u) => !!((P.flow || {}).completed || {})[u];
  const OPEN = {
    nature: true,
    arcana: true,
    positions: doneU("fin.html"),
    numbers: doneU("slot.html?id=pa_end"),
    directions: doneU("slot.html?id=pb_end"),
    hypotheses: doneU("slot.html?id=pb_end"),
    library: doneU("slot.html?id=pb_end"),
  };
  const nature = window.GNature && P.birth ? GNature.calc(P.birth) : null;
  const title = (id) => (female ? femaleNames[id - 1] : D.arcana[id - 1].name);
  const paragraph = (label, value) =>
    "<p><b>" + esc(label) + "</b><br>" + wording(value) + "</p>";
  const buttons = (key) => {
    const r = (book && book.answers[key]) || {};
    return (
      '<div class="panswer" data-key="' +
      esc(key) +
      '"><p>Узнаешь это в своем опыте?</p><div class="pchoices">' +
      [
        ["yes", "Да"],
        ["partly", "Частично"],
        ["no", "Нет"],
        ["unknown", "Не знаю"],
      ]
        .map(
          ([v, t]) =>
            '<button type="button" data-answer="' +
            v +
            '" aria-pressed="' +
            (r.choice === v) +
            '">' +
            t +
            "</button>",
        )
        .join("") +
      '</div><label>Твой пример или уточнение<textarea rows="2" maxlength="4000">' +
      esc(r.note || "") +
      '</textarea></label><button type="button" data-note>Сохранить уточнение</button><p class="pfeedback" aria-live="polite">' +
      (r.choice ? "Сохранено в твоем дневнике." : "") +
      "</p></div>"
    );
  };
  function arcanaCard(id, position) {
    const a = D.arcana[id - 1];
    return (
      paragraph(position ? "Ресурс в этой области" : "Ресурс", a.resource) +
      paragraph(
        position ? "Возможная тень в этой области" : "Возможная тень",
        a.shadow,
      ) +
      paragraph("Внутреннее противоречие", a.inner_conflict) +
      "<h3>Что можно заметить</h3><ul>" +
      a.behavior.map((t) => "<li>" + wording(t) + "</li>").join("") +
      "</ul>" +
      (position ? buttons("position:" + position) : "")
    );
  }
  function positions() {
    return (
      "<p>Твоя дата рождения хранит несколько граней: в каждой сфере жизни ты проявляешься по-своему. Открой грань и отметь, что тебе знакомо.</p>" +
      D.positions
        .map((p) => {
          const n = layers.positions[p.id];
          return (
            '<details class="pcard"><summary><span>' +
            esc(p.name) +
            "<small>" +
            esc(title(n)) +
            '</small></span></summary><div class="pbody">' +
            paragraph("О чем эта грань", p.context) +
            arcanaCard(n, p.id) +
            "</div></details>"
          );
        })
        .join("")
    );
  }
  function numbers() {
    return (
      "<p>В твоей дате рождения заложены опоры: какие-то качества даны тебе щедро, какие-то предстоит развивать. Прочитай и отметь, что откликается.</p>" +
      D.pythagoras.digits
        .map((d) => {
          const count = layers.pythagoras[d.digit],
            level = count >= 4 ? "4+" : String(count),
            l = d.levels[level];
          return (
            '<details class="pcard" id="digit-' +
            d.digit +
            '"><summary>' +
            esc(d.name) +
            "<small>" +
            esc(D.pythagoras.levels[level].label) +
            '</small></summary><div class="pbody"><p>' +
            wording(l.text) +
            "</p>" +
            buttons("digit:" + d.digit) +
            "</div></details>"
          );
        })
        .join("")
    );
  }
  function directions() {
    return (
      "<p>Твоя дата рождения подсказывает, как ты привык" +
      (female ? "ла" : "") +
      " действовать в разных направлениях жизни. Отметь то, что встречается у тебя.</p>" +
      D.directions
        .map((d) => {
          const r = layers.directions.find((x) => x.id === d.id),
            l = d.levels[r.level],
            label =
              r.count === 1
                ? "Единичное проявление"
                : r.count === 0
                  ? "Твое описание"
                  : r.level;
          return (
            '<details class="pcard"><summary>' +
            esc(d.name) +
            "<small>" +
            esc(label) +
            '</small></summary><div class="pbody"><p>' +
            wording(l.text) +
            "</p>" +
            buttons("direction:" + d.id) +
            "</div></details>"
          );
        })
        .join("")
    );
  }
  function hypotheses() {
    const statuses = {
      new: "Что тебе знакомо?",
      checking: "Исследую",
      confirmed: "Узнаю себя",
      revised: "Не похоже на меня",
      ambiguous: "Пока не знаю",
    };
    return (
      "<p>Какие темы сейчас откликаются тебе? Здесь можно оставить свой пример и вернуться к нему позже.</p>" +
      book.hypotheses
        .map((h) => {
          const t = D.themes.find((t) => t.id === h.id);
          return (
            '<details class="pcard"><summary>' +
            esc(t.name) +
            "<small>" +
            statuses[h.status] +
            '</small></summary><div class="pbody"><p>' +
            wording(t.description) +
            "</p>" +
            paragraph("Что может помогать", t.poles.positive) +
            paragraph("Что может мешать", t.poles.opposite) +
            buttons("theme:" + h.id) +
            "</div></details>"
          );
        })
        .join("")
    );
  }
  function arcanaSelf() {
    const n = layers.positions.A;
    return (
      '<p class="pmuted">Твоя дата рождения хранит главный образ героя, в котором тебе легче всего раскрываться</p><h3 style="font:700 30px Georgia,serif;margin:4px 0">' +
      esc(title(n)) +
      "</h3>" +
      arcanaCard(n)
    );
  }
  function natureTab() {
    const n = layers.positions.A,
      a = nature && GNature.A[nature.primary];
    return nature
      ? '<p class="pmuted">Твоя природа</p><h3 style="font:700 26px Georgia,serif;margin:4px 0">' +
          esc(GNature.name(nature.primary, female)) +
          '</h3><p class="pnotice">' +
          wording(a.lead) +
          "</p>" +
          arcanaCard(n)
      : "<p>Для расчета нужна дата рождения.</p>";
  }
  function library() {
    return (
      "<p>Познакомься со всеми 22 героями и их способами проходить испытания.</p>" +
      D.arcana
        .map(
          (a) =>
            '<details class="pcard"><summary>' +
            a.id +
            " · " +
            esc(title(a.id)) +
            '</summary><div class="pbody">' +
            arcanaCard(a.id) +
            "</div></details>",
        )
        .join("")
    );
  }
  const modal = document.createElement("dialog");
  modal.className = "passport-dialog";
  modal.setAttribute("aria-labelledby", "passport-title");
  modal.innerHTML =
    '<header><h2 id="passport-title">Паспорт героя</h2><button type="button" class="pclose" aria-label="Закрыть паспорт">×</button></header><nav class="ptabs" aria-label="Слои паспорта"></nav><div class="pcontent"></div>';
  document.body.appendChild(modal);
  const sections = [
    ["nature", "Твой портрет", natureTab],
    ["positions", "Твои грани", positions],
    ["numbers", "Твои опоры", numbers],
    ["directions", "Твои направления", directions],
    ["hypotheses", "Твои наблюдения", hypotheses],
  ];
  function render(key) {
    const open = sections.filter((x) => OPEN[x[0]]);
    const section = open.find((x) => x[0] === key) || open[0];
    modal.querySelector(".ptabs").innerHTML = open
      .map(
        ([k, t]) =>
          '<button type="button" data-tab="' +
          k +
          '" aria-pressed="' +
          (k === section[0]) +
          '">' +
          t +
          "</button>",
      )
      .join("");
    modal.querySelector(".pcontent").innerHTML =
      !layers && true
        ? '<p>Для личного паспорта заполни дату рождения и выбери М или Ж.</p><a class="qb" href="form.html">Заполнить данные</a>'
        : section[2]();
    modal.querySelector(".pcontent").scrollTop = 0;
  }
  window.openPassport = function (section) {
    render(section || "nature");
    modal.showModal();
  };
  modal.querySelector(".pclose").onclick = () => modal.close();
  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.close();
    const t = e.target.closest("[data-tab]");
    if (t) render(t.dataset.tab);
    const a = e.target.closest("[data-answer],[data-note]");
    if (a) {
      const box = a.closest("[data-key]"),
        key = box.dataset.key,
        old = (book && book.answers[key]) || {},
        choice = a.dataset.answer || old.choice;
      if (!choice) {
        box.querySelector(".pfeedback").textContent =
          "Сначала выбери ответ: да, частично, нет или не знаю.";
        return;
      }
      const record = GPassport.answer(
        key,
        choice,
        box.querySelector("textarea").value,
      );
      book.answers[key] = record;
      const h = book.hypotheses.find((h) => "theme:" + h.id === key);
      if (h)
        h.status = {
          yes: "confirmed",
          partly: "checking",
          no: "revised",
          unknown: "ambiguous",
        }[choice];
      box
        .querySelectorAll("[data-answer]")
        .forEach((b) =>
          b.setAttribute("aria-pressed", b.dataset.answer === choice),
        );
      box.querySelector(".pfeedback").textContent =
        "Сохранено в твоем дневнике.";
    }
  });
  window.GHeroData = {
    P: P,
    layers: layers,
    OPEN: OPEN,
    nature: nature,
    title: title,
    female: female,
    esc: esc,
  };
  try {
    if (nature && layers) {
      const n = layers.positions.A,
        a = D.arcana[n - 1];
      const S = JSON.parse(localStorage.getItem("alch_v5_profile")) || {};
      const first = !(S.nature && S.nature.seen && S.nature.birth === P.birth);
      S.nature = Object.assign({}, nature, { seen: Date.now() });
      GNature.diary(S, nature, {
        n: n,
        title: title(n),
        resource: GPassport.say(String(a.resource || ""), P.gender),
      });
      localStorage.setItem("alch_v5_profile", JSON.stringify(S));
    }
  } catch (e) {}
})();
