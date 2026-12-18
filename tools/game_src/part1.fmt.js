/* Накопитель первой части (Точка 0 + Точка А): одна сводка P.part1 из всех ответов,
   по шагам маршрута, плюс подсказки для трекера. Расчеты Пифагора и арканов не трогает. */
(function () {
  var KEY = "alch_v5_profile";
  function load() {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || {};
    } catch (e) {
      return {};
    }
  }
  function arr(x) {
    return Array.isArray(x) ? x : [];
  }
  function g(m, f, P) {
    return window.GGender && GGender(P) === "f" ? f : m;
  }
  var NM = {
    s: "Реактивный",
    n: "Наблюдательный",
    str: "Созидательный",
    z: "Переходный",
  };
  function steps(P) {
    var flow = arr(window.GFLOW),
      blocks = arr(P.diary && P.diary.blocks),
      out = [];
    for (var i = 0; i < flow.length; i++) {
      var x = flow[i];
      if (x.pt !== "0" && x.pt !== "А") continue;
      var b = blocks.filter(function (b) {
        return b.step === x.u;
      })[0];
      if (b)
        out.push({
          u: x.u,
          title: b.title || x.t,
          lead: b.lead || "",
          strong: b.strong || "",
          answers: arr(b.answers).slice(0, 40),
          at: b.at || 0,
        });
    }
    return out;
  }
  function mirrors(P) {
    var o = {};
    arr(P.im && P.im.mirrors).forEach(function (m) {
      if (m.lit) o[m.id] = m;
    });
    return o;
  }
  function build(P) {
    P = P || load();
    var M = mirrors(P),
      fs =
        P.firstSet && P.firstSet.framework === "ideal_distorted_world"
          ? P.firstSet
          : null;
    var wt =
        P.wheelTest ||
        (P.modules && P.modules.wheelTest && P.modules.wheelTest.result) ||
        null,
      iw = arr(P.wheel);
    var sp = wt
      ? arr(wt.spheres).map(function (s, i) {
          return {
            id: s.id,
            name: s.name,
            after: s.average,
            before: iw[i] != null ? +iw[i] || iw[i].value || null : null,
            term: s.term || "",
            improve: s.attitude === "improve",
          };
        })
      : [];
    var bg =
      (P.backgroundProfile &&
        P.backgroundProfile.backgroundState &&
        P.backgroundProfile.backgroundState.groups) ||
      {};
    var bw = P.betrayWheel,
      forms = [];
    if (bw && bw.sectors)
      arr(bw.sectors).forEach(function (s) {
        arr(s.forms).forEach(function (f) {
          if (f.answered)
            forms.push({
              id: f.id,
              shadow: (f.shadow && f.shadow.score) || 0,
              support: (f.support && f.support.score) || 0,
            });
        });
      });
    forms.sort(function (a, b) {
      return b.shadow - a.shadow;
    });
    var D = {
      zero: {
        name: P.name || "",
        birth: P.birth || "",
        gender: P.gender || "",
        passport: P.passport
          ? { ready: true, hypotheses: P.passport.hypotheses || null }
          : null,
        road: P.mapStyle || "",
        strategy: P.handTop || "",
        strategyName: NM[P.handTop] || "",
        pocherk:
          P.pocherk && P.pocherk.doneAt
            ? { lead: P.pocherk.lead || "", second: P.pocherk.second || "" }
            : null,
        world: fs
          ? {
              lead: arr(fs.stateLead),
              ok: +fs.okCount || 0,
              answered: +fs.answered || 0,
              key: (M.world && M.world.key) || "",
            }
          : null,
      },
      a: {
        wheel: sp.length
          ? {
              spheres: sp,
              low: (M.wheel && M.wheel.low) || "",
              prio: (M.wheel && M.wheel.prio) || "",
              key: (M.wheel && M.wheel.key) || "",
            }
          : null,
        choice: P.dialog
          ? {
              ego: P.dialog.ego || 0,
              self: P.dialog.self || 0,
              key: (M.choice && M.choice.key) || "",
            }
          : null,
        state:
          bg.protective || bg.resource
            ? {
                protective: arr(bg.protective && bg.protective.leaders),
                resource: arr(bg.resource && bg.resource.leaders),
                key: (M.state && M.state.key) || "",
              }
            : null,
        shadow: forms.length
          ? {
              top: forms.slice(0, 3),
              step: (M.shadow && M.shadow.step) || "",
              key: (M.shadow && M.shadow.key) || "",
            }
          : null,
        values: arr(P.valuesCore && P.valuesCore.top3),
      },
      mirrors: Object.keys(M).map(function (k) {
        var m = M[k];
        return { id: k, key: m.key, strong: m.strong, support: m.support };
      }),
      summary: (P.im && P.im.summary) || "",
      steps: steps(P),
    };
    D.hints = hints(D, P);
    D.v = 1;
    D.at = Date.now();
    return D;
  }
  function hints(D, P) {
    var h = [],
      a = D.a,
      z = D.zero;
    if (a.wheel && a.wheel.low)
      h.push({
        area: "wheel",
        text: "Сфера, которая сейчас просит больше сил: " + a.wheel.low + ".",
      });
    if (a.wheel && a.wheel.prio)
      h.push({
        area: "wheel",
        text:
          "На ближайший месяц ты " +
          g("отметил", "отметила", P) +
          ": " +
          a.wheel.prio +
          ".",
      });
    if (z.strategyName)
      h.push({
        area: "strategy",
        text:
          "Твоя стратегия выбора — " +
          z.strategyName.toLowerCase() +
          ". Шаги удобно подбирать под нее.",
      });
    if (a.choice && a.choice.key)
      h.push({ area: "choice", text: a.choice.key });
    if (a.state && a.state.key)
      h.push({
        area: "state",
        text: "Фоновое состояние: " + a.state.key + ".",
      });
    if (a.shadow && a.shadow.step)
      h.push({ area: "shadow", text: a.shadow.step });
    if (a.values.length)
      h.push({
        area: "values",
        text: "Твои ориентиры: " + a.values.join(", ") + ".",
      });
    if (z.world && z.world.key)
      h.push({
        area: "world",
        text: "Как ты видишь мир: " + z.world.key + ".",
      });
    return h;
  }
  function save() {
    var P = load();
    P.part1 = build(P);
    localStorage.setItem(KEY, JSON.stringify(P));
    return P.part1;
  }
  window.GPart1 = {
    build: build,
    save: save,
    hints: function (P) {
      P = P || load();
      return (P.part1 && P.part1.hints) || build(P).hints;
    },
  };
})();
