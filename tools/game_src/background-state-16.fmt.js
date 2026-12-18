/* UI «Ведущее фоновое состояние». Сохраняет черновик и результат в локальном профиле игры. */
(function (root) {
  "use strict";
  var D = root.GBGS16,
    E = root.GBackgroundState16;
  if (!D || !E) return;
  function arr(x) {
    return Array.isArray(x) ? x : [];
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[c];
    });
  }
  function tx(s) {
    return String(s == null ? "" : s).replace(
      /\{([^{}|]*)\|([^{}]*)\}/g,
      function (_, a, b) {
        return root.GG ? root.GG(a, b) : a;
      },
    );
  }
  var INTENSITY_MAX = {
    NT: 54,
    RZ: 47,
    ZH: 31,
    SR: 47,
    ZS: 47,
    TI: 46,
    P1: 9,
    P2: 9,
    P3: 9,
    P4: 9,
    P5: 9,
    P6: 9,
    P7: 9,
  };
  function intensityPercent(id, points, maxPoints) {
    var max = Number(maxPoints) || INTENSITY_MAX[id] || 1;
    return Math.max(
      0,
      Math.min(100, Math.round((Number(points || 0) / max) * 100)),
    );
  }
  function css() {
    var id = "bg16-css",
      s = document.getElementById(id);
    if (!s) {
      s = document.createElement("style");
      s.id = id;
    }
    s.textContent =
      "#m .bg16{--bg16-ink:#3a2410;--bg16-muted:#6e5028;--bg16-line:#c9a46a;box-sizing:border-box;margin:0 0 28px;padding:22px 16px 28px;border-radius:18px;background:#f4e8cf!important;color:#3a2410!important;font-family:Manrope,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif!important;opacity:1!important}#m .bg16,#m .bg16 *{box-sizing:border-box;text-shadow:none!important;opacity:1!important}#m .bg16 p,#m .bg16 li,#m .bg16 span,#m .bg16 b,#m .bg16 strong,#m .bg16 label,#m .bg16 small{color:#3a2410!important}#m .bg16 h1,#m .bg16 h2,#m .bg16 h3{font-family:'Cormorant Garamond',Georgia,serif!important;color:#5c3a12!important;-webkit-text-fill-color:#5c3a12!important;font-weight:700!important;text-shadow:none!important}#m .bg16 h1{font-size:30px;line-height:1.15;margin:8px 0 14px;text-align:center}#m .bg16 h2{font-size:25px;line-height:1.2;margin:12px 0 14px}#m .bg16 h3{font-size:20px;line-height:1.25;margin:0 0 8px}#m .bg16 p{font-size:16px;line-height:1.6;margin:10px 0;color:#4a3018!important}#m .bg16 .tag{display:inline-block;background:#e8c16c!important;color:#26190b!important;border:1px solid #c99a45!important;border-radius:20px;padding:4px 12px;font-size:14px;font-weight:700}#m .bg16-kicker{display:block;color:#8a5212!important;font-size:12px;letter-spacing:.12em;text-transform:uppercase;font-weight:800;text-align:center;margin:12px 0 7px}#m .bg16-muted,#m .bg16 .bg16-muted{color:#6e5028!important;font-size:14px;line-height:1.5;text-align:center}#m .bg16-card,#m .bg16-secondary{margin:16px 0;padding:17px;border:1px solid #d9bf8c!important;border-radius:14px;background:#fffaf0!important;color:#3a2410!important;box-shadow:none}#m .bg16-card *,#m .bg16-secondary *{color:#3a2410!important}#m .bg16-card h1,#m .bg16-card h2,#m .bg16-card h3,#m .bg16-secondary h3{color:#5c3a12!important;-webkit-text-fill-color:#5c3a12!important}#m .bg16-resource-copy{display:block;margin:12px 0;padding:13px 14px;border:1px solid #c9a46a!important;border-radius:12px;background:#f8efdc!important;color:#4a3018!important;line-height:1.6}#m .bg16 .bg16-note{color:#6e5028!important;font-size:14px;text-align:left}#m .bg16-choices{display:grid;gap:10px;margin:16px 0}#m .bg16-choice,#m .bg16-special{display:block;width:100%;min-height:54px;padding:14px 15px;border:1.5px solid #c9a46a!important;border-radius:12px;background:#fffaf0!important;color:#3a2410!important;text-align:left;font:600 16px/1.45 Manrope,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif!important;white-space:normal;overflow-wrap:anywhere;box-shadow:none}#m .bg16-choice.selected,#m .bg16-special.selected{border:2px solid #9e783a!important;background:linear-gradient(180deg,#ffe9a8,#e0a940)!important;color:#2a1606!important;font-weight:800!important;box-shadow:0 0 0 2px rgba(201,154,69,.22)!important}#m .bg16-choice.selected:before,#m .bg16-special.selected:before{content:'✓';display:inline-block;margin-right:10px;color:#2a1606!important;font-weight:900}#m .bg16-special{margin-top:6px;background:#fff6e2!important;border-color:#b8893f!important;color:#5a3a1a!important;font-size:15px!important}#m .bg16-actions{display:flex;flex-direction:column;gap:10px;margin-top:22px;align-items:center}#m .bg16-actions button,#m .bg16-hero-btn{display:block;width:100%;max-width:340px;min-height:52px;margin:0 auto;padding:13px 18px;border:0!important;border-radius:12px;background:#edc879!important;color:#291a08!important;font:800 17px/1.35 Manrope,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif!important;box-shadow:none!important;text-align:center}#m .bg16-actions button.gh{background:#fffaf0!important;border:1.5px solid #c9a46a!important;color:#3a2410!important;box-shadow:none!important;font-weight:700!important}#m .bg16-actions button:disabled{background:#e8dfcd!important;border-color:#d9bf8c!important;color:#8a7658!important;opacity:1!important}#m .bg16-option{display:flex;align-items:flex-start;gap:10px;margin:9px 0;padding:13px 14px;border-radius:12px;background:#fffaf0!important;border:1px solid #c9a46a!important;color:#3a2410!important;font-size:15px;line-height:1.45}#m .bg16-option input[type=radio]{flex:0 0 20px;width:20px;height:20px;margin:2px 0 0;accent-color:#9e783a}#m .bg16-result{border-left:3px solid #e0a940;padding:9px 0 9px 13px;margin:14px 0;color:#3a2410!important}#m .bg16-result p{color:#4a3018!important}#m .bg16-tag{display:inline-block;padding:5px 9px;border:1px solid #c9a46a!important;border-radius:999px;color:#7a4512!important;font-size:12px;font-weight:800;margin:3px 4px 3px 0;background:#fff6e2!important}#m .bg16 progress{display:block;width:100%;height:8px;accent-color:#e0a940;border-radius:8px;margin:8px 0 16px}#m .bg16-score{margin:12px 0;padding:12px;border:1px solid #d9bf8c;border-radius:12px;background:#fffaf0}#m .bg16-scorehead{display:flex;justify-content:space-between;gap:12px;align-items:center;font-size:14px;line-height:1.35}#m .bg16-scorehead strong{color:#80551d!important;font-size:16px;white-space:nowrap}#m .bg16-scoretrack{height:12px;margin:10px 0 2px;border:1px solid #c9a46a;border-radius:99px;background:#e8dfcf;position:relative;overflow:visible}#m .bg16-scoretrack i{display:block;height:100%;width:var(--pct);border-radius:99px;background:linear-gradient(90deg,#d7b36e,#a8732e)}#m .bg16-scoretrack b{position:absolute;left:var(--pct);top:50%;width:19px;height:19px;transform:translate(-50%,-50%);border:3px solid #fff7e4;border-radius:50%;background:#a8732e;box-shadow:0 1px 5px #5b3b18}#m .bg16-score-intro{margin:8px 0 12px!important;font-size:13px!important}#m .bg16-maprow{margin:10px 0;padding:11px 12px;border:1px solid #e0d0ad;border-radius:11px;background:#fffdf7}#m .bg16-maprow.on{border-color:#c99a45;background:#fff7e4}#m .bg16-maphead{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:7px}#m .bg16-maphead b{font-size:15px;line-height:1.35}#m .bg16-maphead small{flex:none;color:#806238!important;font-size:11px;text-align:right;line-height:1.35}#m .bg16-maprow>i{display:block;height:6px;margin:6px 0 9px;border-radius:99px;background:#e8dfcf;overflow:hidden}#m .bg16-maprow>i>b{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#d7b36e,#a8732e)}#m .bg16-subs{margin:8px 0 2px;padding:0;list-style:none;border-top:1px solid #e7dcc8}#m .bg16-subs li{display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid #eee5d6;font-size:13px;line-height:1.35}#m .bg16-subs li small{flex:none;color:#91651e!important;font-size:12px;font-weight:800}#m .bg16 a{color:#7a4512!important;text-decoration:underline}#m .bg16 button:focus-visible,#m .bg16 input:focus-visible{outline:3px solid #9e783a!important;outline-offset:3px}@media(prefers-reduced-motion:no-preference){#m .bg16 button{transition:background-color .15s ease,border-color .15s ease,box-shadow .15s ease}}";
    if (!s.parentNode) document.head.appendChild(s);
  }
  function random(seed) {
    var x = seed >>> 0;
    return function () {
      x = (x + 0x6d2b79f5) | 0;
      var t = Math.imul(x ^ (x >>> 15), 1 | x);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(a, r) {
    var b = a.slice();
    for (var i = b.length - 1; i > 0; i--) {
      var j = Math.floor(r() * (i + 1)),
        t = b[i];
      b[i] = b[j];
      b[j] = t;
    }
    return b;
  }
  function freshDraft() {
    var seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0,
      r = random(seed),
      order = shuffle(
        D.Q.map(function (q) {
          return q[0];
        }),
        r,
      ),
      optionOrder = {};
    D.Q.forEach(function (q) {
      optionOrder[q[0]] = shuffle(
        q[3].map(function (_, i) {
          return i;
        }),
        r,
      );
    });
    return {
      version: 5,
      seed: seed,
      order: order,
      optionOrder: optionOrder,
      answers: {},
      followup: {},
      startedAt: Date.now(),
      updatedAt: Date.now(),
    };
  }
  function mount(box) {
    css();
    var G = root.GTests || {},
      preview = !!G.preview,
      retake = !!G.retakeMode;
    var P = root.GProfile ? root.GProfile.load() : G.load ? G.load() : {},
      bp =
        P.backgroundProfile && typeof P.backgroundProfile === "object"
          ? P.backgroundProfile
          : {};
    var saved =
      bp.backgroundState && bp.backgroundState.algoVersion >= 6
        ? bp.backgroundState
        : null;
    /* Пересчет сохраненной карты из исходных ответов без изменения дневника и прогресса практик. */
    if (saved && saved.answers && Number(saved.scoreVersion || 0) < 11) {
      var migrated = E.calculate(saved.answers, saved.followup || {}, {
        startedAt: saved.startedAt,
        seed: saved.seed,
      });
      migrated.completedAt = saved.completedAt || saved.at || Date.now();
      migrated.at = migrated.completedAt;
      var mp = root.GProfile ? GProfile.load() : G.load ? G.load() : {},
        mb =
          mp.backgroundProfile && typeof mp.backgroundProfile === "object"
            ? mp.backgroundProfile
            : {};
      mb.backgroundState = migrated;
      mb.algoVersion = 6;
      mb.statePractice = mb.statePractice || {
        version: 1,
        records: [],
        progressByState: {},
      };
      mb.statePractice.records = arr(mb.statePractice.records);
      mb.statePractice.progressByState = mb.statePractice.progressByState || {};
      var mfs = migrated.groups.protective.families;
      mb.statePractice.source = {
        version: 8,
        completedAt: migrated.completedAt,
        totalPoints: mfs.reduce(function (s, x) {
          return s + Math.max(0, Number(x.points || 0));
        }, 0),
        states: mfs
          .slice()
          .sort(function (a, b) {
            return Number(b.points || 0) - Number(a.points || 0);
          })
          .map(function (x, i) {
            return {
              id: x.id,
              title: D.PROFILES[x.id].title,
              points: Number(x.points || 0),
              percent: Number(x.sharePercent || 0),
              maxPoints: Number(x.maxPoints || 0),
              rank: Number(x.points || 0) > 0 ? i + 1 : 0,
            };
          }),
      };
      mp.backgroundProfile = mb;
      if (mp.modules && mp.modules.backgroundProfile) {
        mp.modules.backgroundProfile.result = JSON.parse(JSON.stringify(mb));
        mp.modules.backgroundProfile.updatedAt = Date.now();
      }
      if (root.GProfile) GProfile.save(mp);
      else localStorage.setItem("alch_v5_profile", JSON.stringify(mp));
      saved = migrated;
      bp = mb;
      P = mp;
    }
    var legacyResult =
      bp.backgroundState && bp.backgroundState.version < 4
        ? bp.backgroundState
        : null;
    var legacyDraft =
      bp.backgroundStateDraft16 && bp.backgroundStateDraft16.version !== 4
        ? bp.backgroundStateDraft16
        : null;
    var draft =
      bp.backgroundStateDraft16 && bp.backgroundStateDraft16.version === 5
        ? bp.backgroundStateDraft16
        : null;
    var step = 0,
      stage = "intro",
      N = D.Q.length;
    if (preview) {
      try {
        draft =
          JSON.parse(
            sessionStorage.getItem("alch_v5_bg16_preview") || "null",
          ) || draft;
      } catch (e) {}
    }
    if (
      !draft ||
      !Array.isArray(draft.order) ||
      draft.order.length !== D.Q.length
    )
      draft = null;
    function saveDraft() {
      draft.updatedAt = Date.now();
      if (preview) {
        try {
          sessionStorage.setItem("alch_v5_bg16_preview", JSON.stringify(draft));
        } catch (e) {}
        return true;
      }
      try {
        var p = root.GProfile ? GProfile.load() : G.load ? G.load() : {},
          b =
            p.backgroundProfile && typeof p.backgroundProfile === "object"
              ? p.backgroundProfile
              : {};
        if (
          b.backgroundStateDraft16 &&
          b.backgroundStateDraft16.version !== 4 &&
          !b.backgroundStateDraft16Legacy
        )
          b.backgroundStateDraft16Legacy = b.backgroundStateDraft16;
        b.backgroundStateDraft16 = draft;
        p.backgroundProfile = b;
        if (p.modules && p.modules.backgroundProfile) {
          p.modules.backgroundProfile.result = JSON.parse(JSON.stringify(b));
          p.modules.backgroundProfile.updatedAt = Date.now();
        }
        if (root.GProfile) GProfile.save(p);
        else localStorage.setItem("alch_v5_profile", JSON.stringify(p));
        P = p;
        bp = b;
        return true;
      } catch (e) {
        return false;
      }
    }
    function saveResult(r) {
      r.completedAt = Date.now();
      r.at = r.completedAt;
      if (preview) {
        saved = r;
        root.GBackgroundState16PreviewResult = r;
        return;
      }
      if (retake) {
        var rp = root.GProfile ? GProfile.load() : G.load ? G.load() : {},
          rb =
            rp.backgroundProfile && typeof rp.backgroundProfile === "object"
              ? rp.backgroundProfile
              : {};
        rb.backgroundStateRetakes = arr(rb.backgroundStateRetakes);
        rb.backgroundStateRetakes.push(r);
        if (rb.backgroundStateRetakes.length > 5)
          rb.backgroundStateRetakes.shift();
        delete rb.backgroundStateDraft16;
        rp.backgroundProfile = rb;
        if (root.GProfile) GProfile.save(rp);
        else localStorage.setItem("alch_v5_profile", JSON.stringify(rp));
        P = rp;
        bp = rb;
        saved = r;
        return;
      }
      var p = root.GProfile ? GProfile.load() : G.load ? G.load() : {},
        b =
          p.backgroundProfile && typeof p.backgroundProfile === "object"
            ? p.backgroundProfile
            : {};
      if (b.backgroundState) {
        b.backgroundStateHistory = arr(b.backgroundStateHistory);
        b.backgroundStateHistory.push(b.backgroundState);
        if (b.backgroundStateHistory.length > 5)
          b.backgroundStateHistory.shift();
      }
      try {
        var pl = ((r.groups &&
          r.groups.protective &&
          r.groups.protective.leaders) ||
          [])[0];
        if (pl && D.PROFILES[pl] && !(p.ego && p.ego.v === 2))
          p.ego = { top: D.PROFILES[pl].title, src: "bg16", at: Date.now() };
      } catch (e) {}
      if (r.style)
        p.energyStyle = {
          social: r.style.social,
          channel: r.style.channel,
          second: r.style.second,
          at: Date.now(),
          src: "bg16",
        };
      b.backgroundState = r;
      b.algoVersion = 6;
      delete b.backgroundStateDraft16;
      /* Единый источник исходных процентов для результата, заданий и трекера. */
      var pf =
        r.groups &&
        r.groups.protective &&
        Array.isArray(r.groups.protective.families)
          ? r.groups.protective.families
          : [];
      var pTotal = pf.reduce(function (sum, x) {
        return sum + Math.max(0, Number((x && x.points) || 0));
      }, 0);
      var ordered = pf
        .filter(function (x) {
          return (
            x && D.PROFILES[x.id] && D.PROFILES[x.id].group === "protective"
          );
        })
        .slice()
        .sort(function (a, b) {
          return Number(b.points || 0) - Number(a.points || 0);
        });
      b.statePractice = b.statePractice || {
        version: 1,
        records: [],
        progressByState: {},
      };
      b.statePractice.records = arr(b.statePractice.records);
      b.statePractice.progressByState = b.statePractice.progressByState || {};
      b.statePractice.source = {
        version: 6,
        completedAt: r.completedAt,
        totalPoints: pTotal,
        states: ordered.map(function (x, i) {
          return {
            id: x.id,
            title: D.PROFILES[x.id].title,
            points: Number(x.points || 0),
            percent: Math.max(0, Math.min(100, Number(x.sharePercent || 0))),
            maxPoints: Number(x.maxPoints || INTENSITY_MAX[x.id] || 0),
            rank: Number(x.points || 0) > 0 ? i + 1 : 0,
          };
        }),
      };
      p.backgroundProfile = b;
      if (root.GProfile)
        GProfile.saveResult("backgroundProfile", b, null, {
          profile: p,
          save: true,
        });
      else localStorage.setItem("alch_v5_profile", JSON.stringify(p));
      if (root.GTests && GTests.reactorIn) {
        var current = root.GProfile
          ? GProfile.load()
          : JSON.parse(localStorage.getItem("alch_v5_profile") || "{}");
        current.reactorIn = GTests.reactorIn(current);
        if (root.GProfile) GProfile.save(current);
        else localStorage.setItem("alch_v5_profile", JSON.stringify(current));
        p = current;
        b = current.backgroundProfile || b;
      }
      /* Обновляем строку реестра сразу при сохранении результата, в том числе при повторном прохождении уже завершенного шага. */
      if (
        root.GResearchLedger &&
        typeof root.GResearchLedger.captureStep === "function"
      ) {
        root.GResearchLedger.captureStep("slot.html?id=bg16", p);
        if (root.GProfile) GProfile.save(p);
        else localStorage.setItem("alch_v5_profile", JSON.stringify(p));
      }
      P = p;
      bp = b;
      saved = r;
    }
    function shell(html) {
      box.innerHTML = '<div class="bg16">' + html + "</div>";
      bind();
    }
    function bg16Top() {
      try {
        var y = box.getBoundingClientRect().top + window.pageYOffset - 12;
        window.scrollTo({ top: Math.max(0, y), behavior: "auto" });
        var sc = box.closest("#m");
        if (sc && sc.scrollHeight > sc.clientHeight) sc.scrollTop = 0;
      } catch (e) {}
    }
    function qById(id) {
      for (var i = 0; i < D.Q.length; i++) if (D.Q[i][0] === id) return D.Q[i];
      return null;
    }
    function firstMissing() {
      if (!draft) return 0;
      for (var i = 0; i < draft.order.length; i++) {
        var a = draft.answers[draft.order[i]];
        if (!a || (a.primary == null && !a.skipped)) return i;
      }
      return draft.order.length;
    }
    function intro() {
      var count = Object.keys((draft && draft.answers) || {}).filter(
        function (k) {
          var a = draft.answers[k];
          return a && (a.primary != null || a.skipped);
        },
      ).length;
      shell(
        '<span class="tag">Точка 0 · Исследование</span><h1>Ведущее фоновое состояние</h1>' +
          "<p>Это исследование не ставит оценок и не делит людей на хороших и плохих. Оно помогает увидеть, в какое внутреннее состояние ты чаще всего возвращаешься, даже не замечая этого.</p>" +
          "<p>" +
          tx(
            "Перед тобой 21 жизненная ситуация. Читай ее целиком и выбирай вариант, который чаще всего похож на твою первую естественную реакцию. Не выбирай самый зрелый или правильный ответ: здесь нет хороших и плохих вариантов. Ориентируйся на последние полгода или год, а не только на последние дни.",
          ) +
          "</p><p>" +
          tx(
            "Если ни один вариант не подходит, нажми «Пропустить». Лучше пропустить, чем выбрать наугад.",
          ) +
          "</p>" +
          '<div class="bg16-card"><b>Как это устроено</b><p>Сначала 21 ситуация. Потом небольшая сверка: несколько узнаваемых признаков и пять вопросов о том, как ты восстанавливаешь силы. По ним мы подберем задания для трекера на 28 дней.</p><p class="bg16-muted">21 ситуация · 5 сфер жизни · примерно 12 минут</p></div>' +
          (count
            ? '<p class="bg16-muted">Сохранено: ' +
              count +
              " из " +
              D.Q.length +
              " ситуаций. Можно продолжить с того же места.</p>"
            : "") +
          (legacyResult
            ? '<p class="bg16-muted">У тебя уже есть результат прежнего исследования. Он останется в истории. Сейчас можно пройти обновленную версию отдельно.</p>'
            : "") +
          (legacyDraft
            ? '<p class="bg16-muted">Ты начал это исследование раньше. Старые ответы сохранены отдельно, а здесь можно пройти обновленный вариант.</p>'
            : "") +
          (saved && !retake
            ? '<p class="bg16-muted">Предыдущий результат новой версии сохранен. Его можно посмотреть или пройти исследование заново.</p>'
            : "") +
          '<div class="bg16-actions"><button type="button" id="bg16Start">' +
          (count
            ? "Продолжить исследование"
            : saved
              ? "Начать заново"
              : "Начать исследование") +
          "</button>" +
          (saved && !retake
            ? '<button type="button" class="gh" id="bg16Show">Посмотреть предыдущий результат</button>'
            : "") +
          "</div>",
      );
    }
    function question() {
      stage = "questions";
      var qid = draft.order[step],
        q = qById(qid),
        a = draft.answers[qid] || {},
        indices =
          draft.optionOrder[qid] &&
          draft.optionOrder[qid].length === q[3].length
            ? draft.optionOrder[qid]
            : q[3].map(function (_, i) {
                return i;
              }),
        primary = a.primary,
        opts = indices.map(function (i) {
          return q[3][i];
        });
      var html = indices
        .map(function (i) {
          var o = q[3][i];
          return (
            '<button type="button" class="bg16-choice ' +
            (a.opt === i ? "selected" : "") +
            '" data-bg16-opt="' +
            i +
            '">' +
            esc(tx(o[0])) +
            "</button>"
          );
        })
        .join("");
      var secondary = "";
      if (false) {
        secondary =
          '<div class="bg16-secondary"><b>Есть еще одна реакция, которая тебе знакома?</b><p class="bg16-muted">Это необязательно. Выбери один дополнительный вариант, если он тоже бывает у тебя. Он тоже будет учитываться, но основной выбор останется главным.</p><div class="bg16-choices">' +
          opts
            .filter(function (o) {
              return o[1] !== primary;
            })
            .map(function (o) {
              return (
                '<button type="button" class="bg16-choice ' +
                (a.secondary === o[1] ? "selected" : "") +
                '" data-bg16-secondary="' +
                o[1] +
                '">' +
                esc(tx(o[0])) +
                "</button>"
              );
            })
            .join("") +
          '<button type="button" class="bg16-special ' +
          (!a.secondary ? "selected" : "") +
          '" data-bg16-secondary="">Без дополнительного ответа</button></div></div>';
      }
      shell(
        '<span class="tag">Ситуация ' +
          (step + 1) +
          " из " +
          N +
          '</span><div class="bg16-kicker">' +
          esc(D.SPHERES[q[1]]) +
          '</div><progress max="' +
          N +
          '" value="' +
          (step + 1) +
          '"></progress>' +
          (q[4] ? "<h2>" + esc(tx(q[4])) + "</h2>" : "") +
          '<p class="bg16-sit">' +
          esc(tx(q[2])) +
          '</p><p class="bg16-muted">Отвечай быстро: первый отклик честнее обдуманного.</p><div class="bg16-choices">' +
          html +
          "</div>" +
          secondary +
          '<div class="bg16-actions">' +
          (primary != null
            ? '<button type="button" id="bg16Next">' +
              (step === N - 1 ? "Перейти к уточнениям" : "Далее") +
              "</button>"
            : "") +
          '<button type="button" class="gh" id="bg16Skip">Ни один не подходит</button><button type="button" class="gh" id="bg16Back" ' +
          (step === 0 ? "disabled" : "") +
          ">Назад</button></div>",
      );
    }

    var DP = root.GBGS16Deep,
      di = 0;
    function leadName() {
      try {
        var r = E.calculate(draft.answers, {}, {});
        var f = r.groups.protective.families.filter(function (x) {
          return x.points > 0;
        })[0];
        return f ? D.PROFILES[f.id].title : "";
      } catch (e) {
        return "";
      }
    }
    function deepStart() {
      followup();
    }
    function deep() {
      stage = "deep";
      var q = DP.Q[di],
        f = draft.followup || (draft.followup = {}),
        sel = (f.deep = f.deep || {})[q.id] || [],
        ln = leadName();
      var h =
        '<span class="tag">Разбор состояния · ' +
        (di + 1) +
        " из " +
        DP.Q.length +
        '</span><div class="bg16-kicker">Как это у тебя устроено</div>' +
        (di === 0
          ? '<div class="bg16-card"><p>Ситуации показали, куда ты чаще приходишь внутри' +
            (ln ? ": <b>" + esc(ln) + "</b>" : "") +
            '. Теперь несколько коротких вопросов про то, как это состояние у тебя включается. Вспоминай моменты, когда оно звучит.</p><p class="bg16-muted">Можно выбрать несколько вариантов.</p></div>'
          : "") +
        (di > 0 && ln
          ? '<p class="bg16-muted">Про состояние: <b>' + esc(ln) + "</b></p>"
          : "") +
        '<h2 class="bg16-dq">' +
        esc(tx(q.q)) +
        '</h2><div class="bg16-tiles">' +
        q.o
          .map(function (o, i) {
            return (
              '<button type="button" class="bg16-tile' +
              (sel.indexOf(i) >= 0 ? " selected" : "") +
              '" data-bg16-deep="' +
              i +
              '">' +
              esc(tx(o[0])) +
              "</button>"
            );
          })
          .join("") +
        "</div>" +
        '<div class="bg16-actions"><button type="button" id="bg16DeepNext"' +
        (sel.length ? "" : " disabled") +
        '>Дальше</button><button type="button" class="gh" id="bg16DeepBack">Назад</button></div>';
      shell(h);
      bg16Top();
      box.querySelectorAll("[data-bg16-deep]").forEach(function (b) {
        b.onclick = function () {
          var i = +b.dataset.bg16Deep,
            k = sel.indexOf(i);
          if (k >= 0) sel.splice(k, 1);
          else sel.push(i);
          f.deep[q.id] = sel;
          saveDraft();
          b.classList.toggle("selected", k < 0);
          box.querySelector("#bg16DeepNext").disabled = !sel.length;
        };
      });
      box.querySelector("#bg16DeepNext").onclick = function () {
        if (di < DP.Q.length - 1) {
          di++;
          deep();
        } else {
          followup();
          bg16Top();
        }
      };
      box.querySelector("#bg16DeepBack").onclick = function () {
        if (di > 0) {
          di--;
          deep();
        } else {
          step = N - 1;
          question();
        }
      };
    }
    function stratHtml(r) {
      return "";
      var g = r.groups && r.groups.strategy;
      if (!g) return "";
      var f = g.families.filter(function (x) {
        return x.points > 0;
      })[0];
      if (!f) return "";
      var p = D.PROFILES[f.id],
        to = r.stratTo && r.stratTo[f.id];
      return (
        '<section class="bg16-card"><h2>Как ты от этого защищаешься</h2><p><b>' +
        esc(tx(p.title)) +
        ".</b> " +
        esc(tx(p.summary)) +
        "</p>" +
        (to && D.PROFILES[to]
          ? "<p>Это не само чувство, а способ не чувствовать его так остро. За этой защитой у тебя чаще всего стоит: <b>" +
            esc(tx(D.PROFILES[to].title)) +
            "</b>.</p>"
          : "") +
        "</section>"
      );
    }
    function deepHtml(r) {
      var lid =
          r.groups.protective.leaders[0] ||
          (
            r.groups.protective.families.filter(function (x) {
              return x.points > 0;
            })[0] || {}
          ).id,
        lp = lid && D.PROFILES[lid];
      /* 05.12: названия методик (Янг, Бек, Берн...) — внутренняя кухня, игроку показываем только итог */
      if (!DP || !DP.auto) return "";
      var ln0 =
          r.groups.protective.leaders[0] ||
          (
            r.groups.protective.families.filter(function (x) {
              return x.points > 0;
            })[0] || {}
          ).id,
        sg =
          r.groups.strategy &&
          r.groups.strategy.families.filter(function (x) {
            return x.points > 0;
          })[0],
        a = DP.auto(ln0, sg && sg.id);
      if (!a.any) return "";
      var T = DP.T;
      function lab(m, k) {
        var v = T[m].c[k];
        return v ? tx(v) : "";
      }
      function list(m) {
        return a[m]
          .map(function (k) {
            return lab(m, k);
          })
          .filter(Boolean)
          .join(", а еще ");
      }
      var ln =
          r.groups.protective.leaders[0] ||
          (
            r.groups.protective.families.filter(function (x) {
              return x.points > 0;
            })[0] || {}
          ).id,
        lt = ln && D.PROFILES[ln] ? D.PROFILES[ln].title : "";
      var w = a.wish[0] && T.wish.f[a.wish[0]],
        ro = list("ro"),
        hr = a.horney[0] && T.horney.f[a.horney[0]];
      var html = "";
      if (w || ro || hr)
        html +=
          '<div class="bg16-formula">' +
          (lt ? "<b>" + esc(lt) + ".</b> " : "") +
          "Когда ты " +
          esc(tx(w || "чего-то очень хочешь")) +
          (ro ? ", ты ждешь, " + esc(ro) : "") +
          (hr ? ", и тогда " + esc(tx(hr)) : "") +
          "." +
          (a.beck[0]
            ? " Первая мысль: " + esc(lab("beck", a.beck[0])) + "."
            : "") +
          (a.young[0]
            ? " За этим стоит потребность: " +
              esc(lab("young", a.young[0])) +
              "."
            : "") +
          "</div>";
      return html
        ? '<section class="bg16-card bg16-deep"><h2>Как это у тебя включается</h2>' +
            html +
            "</section>"
        : "";
    }
    function radios(key, opts, current) {
      return (
        '<div class="bg16-choices">' +
        opts
          .map(function (o) {
            return (
              '<label class="bg16-option"><input type="radio" name="' +
              key +
              '" value="' +
              esc(o) +
              '" ' +
              (current === o ? "checked" : "") +
              ' data-bg16-follow="' +
              key +
              '">' +
              esc(tx(o)) +
              "</label>"
            );
          })
          .join("") +
        "</div>"
      );
    }
    function followup() {
      stage = "followup";
      var f = draft.followup || {},
        cand = E.candidates(draft.answers),
        h = "";
      if (cand.length) {
        h +=
          '<div class="bg16-card"><b>Насколько это похоже на тебя?</b><p class="bg16-muted">Отметь честно, как бывает обычно.</p></div>';
        cand.forEach(function (id, i) {
          h +=
            '<div class="bg16-card"><b>' +
            (i + 1) +
            ". " +
            esc(tx(D.PROFILES[id].echo)) +
            "</b>" +
            radios("c_" + id, D.ECHO_OPTS, f["c_" + id]) +
            "</div>";
        });
      }
      h +=
        '<div class="bg16-card"><b>Как ты восстанавливаешь силы</b><p class="bg16-muted">Это поможет подобрать задания именно под тебя.</p></div>';
      D.STYLE.forEach(function (q) {
        h +=
          '<div class="bg16-card"><b>' +
          esc(tx(q[1])) +
          "</b>" +
          radios(
            q[0],
            q[2].map(function (o) {
              return o[0];
            }),
            f[q[0]],
          ) +
          "</div>";
      });
      h +=
        '<div class="bg16-card"><b>Когда неприятное чувство все-таки приходит, сколько оно держится?</b>' +
        radios("recovery", D.FOLLOW.recovery, f.recovery) +
        "</div>" +
        '<div class="bg16-card"><b>Насколько это неприятное чувство связано с реальными фактами?</b>' +
        radios("context", D.FOLLOW.context, f.context) +
        "</div>";
      shell(
        '<span class="tag">Последняя часть</span><div class="bg16-kicker">Небольшая сверка</div><h1>Уточним картину</h1>' +
          h +
          '<div class="bg16-actions"><button type="button" id="bg16Finish">Собрать мою карту</button><button type="button" class="gh" id="bg16BackToQuestions">Назад к ситуациям</button></div><p class="bg16-muted">Любой вопрос можно оставить без ответа.</p>',
      );
    }
    function subsHtml(id) {
      var r = saved || E.calculate(draft.answers, draft.followup, {}),
        f = r.families.filter(function (x) {
          return x.id === id;
        })[0];
      if (!f || !f.subs) return "";
      var defs = Array.isArray(f.subsDef) ? f.subsDef : Object.keys(f.subs),
        k = defs
          .map(function (x) {
            return { name: x, count: Number(f.subs[x] || 0) };
          })
          .filter(function (x) {
            return x.count > 0;
          })
          .sort(function (a, b) {
            return b.count - a.count || a.name.localeCompare(b.name);
          }),
        total = k.reduce(function (s, x) {
          return s + x.count;
        }, 0);
      if (!k.length || !total) return "";
      return (
        '<h3>Промежуточные проявления</h3><p class="bg16-muted">Какие именно проявления приводили к этому состоянию в твоих ответах.</p><ul class="bg16-subs">' +
        k
          .map(function (x) {
            return (
              "<li><span>" +
              esc(tx(x.name)) +
              "</span><small>" +
              x.count +
              " · " +
              Math.round((x.count / total) * 100) +
              "%</small></li>"
            );
          })
          .join("") +
        "</ul>"
      );
    }
    function profileHtml(id, rank) {
      var p = D.PROFILES[id];
      if (!p) return "";
      var f = (
        saved ||
        E.calculate(draft.answers, draft.followup, {
          startedAt: draft.startedAt,
          seed: draft.seed,
        })
      ).families.filter(function (x) {
        return x.id === id;
      })[0];
      return (
        '<article class="bg16-result"><span class="bg16-tag">' +
        (rank || "Наблюдение") +
        "</span><h2>" +
        esc(tx(p.title)) +
        '</h2><p class="formula">' +
        esc(tx(p.formula)) +
        "</p><p>" +
        esc(tx(p.summary)) +
        "</p>" +
        "<h3>Что поддерживает это состояние</h3><p>" +
        esc(tx(p.mechanism)) +
        "</p>" +
        "<h3>Как это может проявляться в жизни</h3><ul>" +
        p.manifestations
          .map(function (x) {
            return "<li>" + esc(tx(x)) + "</li>";
          })
          .join("") +
        "</ul>" +
        "<h3>Чем оно обходится</h3><p>" +
        esc(tx(p.cost)) +
        "</p>" +
        "<h3>Куда направить внимание</h3><p>" +
        esc(tx(p.direction)) +
        "</p>" +
        "<h3>Вопрос к себе</h3><p><b>" +
        esc(tx(p.question)) +
        "</b></p>" +
        "</article>"
      );
    }
    function groupResult(r, key, title) {
      var g = r.groups[key],
        html = '<section class="bg16-card"><h2>' + title + "</h2>";
      if (g.leaders.length) {
        html +=
          "<p>" +
          (g.status === "two_close"
            ? "В разных ситуациях ты выбирал похожие реакции."
            : "В разных ситуациях чаще повторялась похожая реакция.") +
          "</p>";
        g.leaders.forEach(function (id, i) {
          html += profileHtml(
            id,
            g.leaders.length > 1
              ? "Ведущее состояние " + (i + 1)
              : "Ведущее состояние",
          );
        });
      } else {
        var cand = g.families
          .filter(function (x) {
            return x.points > 0;
          })
          .slice(0, 2);
        if (cand.length) {
          html +=
            "<p>Похоже, это состояние тебе знакомо, но проявляется не во всех сферах жизни. Проверь, совпадает ли это с твоим опытом.</p>";
          cand.slice(0, 1).forEach(function (x) {
            html += profileHtml(x.id, "Ближе всего к тебе");
          });
          if (cand[1])
            html +=
              '<p class="bg16-muted">Рядом звучит еще: ' +
              esc(D.PROFILES[cand[1].id].title) +
              ".</p>";
        } else
          html +=
            "<p><b>Пока ни одно состояние не проявилось заметнее других.</b> Возможно, твои реакции сильно меняются в зависимости от обстоятельств.</p>";
      }
      return html + "</section>";
    }
    function topStatesHtml(r) {
      var fs =
        (r.groups && r.groups.protective && r.groups.protective.families) || [];
      var top = fs
        .filter(function (x) {
          return (
            x &&
            D.PROFILES[x.id] &&
            D.PROFILES[x.id].group === "protective" &&
            Number(x.points || 0) > 0
          );
        })
        .slice()
        .sort(function (a, b) {
          return (
            Number(b.points || 0) - Number(a.points || 0) ||
            Number(b.picks || 0) - Number(a.picks || 0) ||
            Number((b.spheres || []).length) -
              Number((a.spheres || []).length) ||
            a.id.localeCompare(b.id)
          );
        })
        .slice(0, 3);
      if (!top.length) return "";
      var html =
        '<section class="bg16-card"><h2>Три основных состояния по результатам теста</h2>';
      top.forEach(function (x) {
        var pct = Math.max(0, Math.min(100, Number(x.sharePercent || 0)));
        html +=
          '<div class="bg16-score"><div class="bg16-scorehead"><b>' +
          esc(tx(D.PROFILES[x.id].title)) +
          "</b><strong>" +
          pct +
          '%</strong></div><div class="bg16-scoretrack" style="--pct:' +
          pct +
          '%"><i></i><b></b></div></div>';
      });
      return html + "</section>";
    }
    function fullStateMapHtml(r) {
      var byId = {};
      (r.families || []).forEach(function (f) {
        byId[f.id] = f;
      });
      function ordered(group) {
        return Object.keys(D.PROFILES)
          .filter(function (id) {
            return D.PROFILES[id].group === group;
          })
          .sort(function (a, b) {
            var x = byId[a] || {},
              y = byId[b] || {};
            return (
              Number(y.points || 0) - Number(x.points || 0) ||
              Number(y.picks || 0) - Number(x.picks || 0) ||
              Number((y.spheres || []).length) -
                Number((x.spheres || []).length) ||
              a.localeCompare(b)
            );
          });
      }
      function rows(ids, group, total) {
        if (!ids.length) return '<p class="bg16-muted">Пока нет данных.</p>';
        return ids
          .map(function (id, i) {
            var p = D.PROFILES[id],
              f = byId[id] || {},
              pts = Math.max(0, Number(f.points || 0));
            var pct =
              group === "protective"
                ? Math.max(0, Math.min(100, Number(f.sharePercent || 0)))
                : Math.max(
                    0,
                    Math.min(
                      100,
                      Number(
                        f.intensity != null
                          ? f.intensity
                          : f.maxPoints
                            ? Math.round((pts / Number(f.maxPoints)) * 100)
                            : 0,
                      ) || 0,
                    ),
                  );
            var lead = group === "protective" && i < 3;
            var details = group === "protective" ? subsHtml(id) : "";
            return (
              '<div class="bg16-maprow' +
              (pts ? "" : " z") +
              (lead ? " on" : "") +
              '"><div class="bg16-maphead"><b>' +
              (i + 1) +
              ". " +
              esc(tx(p.title)) +
              "</b><small>" +
              pct +
              "%" +
              (lead ? " · топ-3" : "") +
              '</small></div><i><b style="width:' +
              pct +
              '%"></b></i>' +
              details +
              "</div>"
            );
          })
          .join("");
      }
      var main = ordered("protective"),
        resource = ordered("resource");
      var mainTotal = main.reduce(function (sum, id) {
        return sum + Math.max(0, Number((byId[id] || {}).points || 0));
      }, 0);
      var resourceTotal = resource.reduce(function (sum, id) {
        return sum + Math.max(0, Number((byId[id] || {}).points || 0));
      }, 0);
      return (
        '<section class="bg16-card"><h2>Полная карта состояний</h2><h3 class="bg16-mapc">Основные фоновые состояния</h3>' +
        rows(main, "protective", mainTotal) +
        '<h3 class="bg16-mapc">Ресурсные состояния</h3>' +
        rows(resource, "resource", resourceTotal) +
        (resourceTotal
          ? ""
          : '<p class="bg16-muted">Ресурсные реакции пока не проявились в ответах. Это не означает, что у тебя нет ресурсов.</p>') +
        "</section>"
      );
    }
    function result() {
      stage = "result";
      var r =
        saved ||
        E.calculate(draft.answers, draft.followup, {
          startedAt: draft.startedAt,
          seed: draft.seed,
        });
      var html =
        '<span class="tag">Точка 0 · Результат</span><div class="bg16-kicker">Карта фоновых состояний</div><h1>Твое ведущее фоновое состояние</h1>' +
        '<div class="bg16-card"><b>Что удалось заметить</b><p>Твои первые мысли в разных жизненных ситуациях помогают увидеть, к каким внутренним состояниям ты чаще возвращаешься.</p>' +
        (r.coverage.answered < 12
          ? "<p><b>Картина пока неполная.</b> Если захочешь, ответь еще на несколько ситуаций — так наблюдение станет точнее.</p>"
          : "") +
        "</div>" +
        topStatesHtml(r) +
        fullStateMapHtml(r) +
        groupResult(r, "protective", "Главное, что показали ответы") +
        stratHtml(r) +
        deepHtml(r) +
        groupResult(r, "resource", "Твой ресурс");
      var st = r.style;
      if (st) {
        var T = D.STYLE_TXT;
        html +=
          '<section class="bg16-card"><h2>Как ты восстанавливаешь силы</h2><p><b>' +
          esc(T[st.social].t) +
          ".</b> " +
          esc(T[st.social].x) +
          "</p>" +
          (st.channel
            ? "<p><b>" +
              esc(T[st.channel].t) +
              ".</b> " +
              esc(T[st.channel].x) +
              (st.second
                ? " Также тебе подходит: " +
                  esc(T[st.second].t.toLowerCase()) +
                  "."
                : "") +
              "</p>"
            : "") +
          "</section>";
      }
      html +=
        '<section class="bg16-card"><h2>Как пользоваться этой картой</h2><p>Посмотри, в каких ситуациях реакция включается особенно часто. В следующий раз попробуй заметить момент, когда появляется привычный внутренний вывод, и отделить его от того, что действительно произошло.</p><p>Не нужно заставлять себя немедленно реагировать иначе. Сначала важно увидеть повторение, понять, что его запускает, и найти доступный способ поддержать себя.</p><h3>Вопрос для дальнейшего исследования</h3><p>Какие промежуточные проявления чаще всего приводят тебя к этому состоянию и в каких ситуациях это заметнее?</p></section>' +
        '<div class="bg16-actions"><button type="button" id="bg16Continue">Двигаться дальше</button></div>';
      shell(html);
      if (root.GResultCard && !preview) {
        var pLead = (r.groups.protective.leaders || [])
          .map(function (id) {
            return tx(D.PROFILES[id].title);
          })
          .join(" · ");
        var resLead = (r.groups.resource.leaders || [])
          .map(function (id) {
            return tx(D.PROFILES[id].title);
          })
          .join(" · ");
        root.GResultCard.attachDiaryBar(box.querySelector(".bg16") || box, {
          id: "bg16",
          step: "slot.html?id=bg16",
          title: "Ведущее фоновое состояние",
          passed: "Точка 0",
          lead: "Здесь собраны реакции, которые чаще встречались в твоих ответах.",
          strong: pLead,
          insight: resLead,
          insightLabel: "Твой ресурс",
          at: r.completedAt || Date.now(),
        });
      }
    }
    function bind() {
      var work = box.querySelector("#bg16Work");
      if (work)
        work.onclick = function () {
          location.href = "state-reflection.html";
        };
      var start = box.querySelector("#bg16Start");
      if (start)
        start.onclick = function () {
          if (!draft) draft = freshDraft();
          step = firstMissing();
          if (step >= N) deepStart();
          else question();
        };
      var show = box.querySelector("#bg16Show");
      if (show)
        show.onclick = function () {
          result();
        };
      box.querySelectorAll("[data-bg16-opt]").forEach(function (b) {
        b.onclick = function () {
          var qid = draft.order[step],
            a = draft.answers[qid] || {},
            o = qById(qid)[3][+b.dataset.bg16Opt];
          a.opt = +b.dataset.bg16Opt;
          a.primary = o[1];
          a.sub = o[2] || null;
          if (a.secondary === a.primary) a.secondary = null;
          delete a.skipped;
          draft.answers[qid] = a;
          saveDraft();
          box.querySelectorAll("[data-bg16-opt]").forEach(function (x) {
            x.classList.toggle("selected", x === b);
            x.disabled = true;
          });
          setTimeout(function () {
            step++;
            saveDraft();
            if (step >= N) deepStart();
            else question();
            bg16Top();
          }, 380);
        };
      });
      box.querySelectorAll("[data-bg16-secondary]").forEach(function (b) {
        b.onclick = function () {
          var qid = draft.order[step],
            a = draft.answers[qid] || {};
          a.secondary = b.dataset.bg16Secondary || null;
          draft.answers[qid] = a;
          saveDraft();
          question();
        };
      });
      var back = box.querySelector("#bg16Back");
      if (back)
        back.onclick = function () {
          if (step > 0) {
            step--;
            question();
            bg16Top();
          }
        };
      var skip = box.querySelector("#bg16Skip");
      if (skip)
        skip.onclick = function () {
          var qid = draft.order[step];
          draft.answers[qid] = {
            primary: null,
            secondary: null,
            skipped: true,
          };
          saveDraft();
          step++;
          if (step >= N) deepStart();
          else question();
          bg16Top();
        };
      var next = box.querySelector("#bg16Next");
      if (next)
        next.onclick = function () {
          var qid = draft.order[step],
            a = draft.answers[qid];
          if (!a || a.primary == null) return;
          step++;
          saveDraft();
          if (step >= N) deepStart();
          else question();
          bg16Top();
        };
      box.querySelectorAll("[data-bg16-follow]").forEach(function (b) {
        b.onchange = function () {
          draft.followup[b.dataset.bg16Follow] = b.value;
          saveDraft();
        };
      });
      var backQ = box.querySelector("#bg16BackToQuestions");
      if (backQ)
        backQ.onclick = function () {
          step = N - 1;
          question();
        };
      var finish = box.querySelector("#bg16Finish");
      if (finish)
        finish.onclick = function () {
          var r = E.calculate(draft.answers, draft.followup, {
            startedAt: draft.startedAt,
            seed: draft.seed,
          });
          saveResult(r);
          result();
        };
      var cont = box.querySelector("#bg16Continue");
      if (cont)
        cont.onclick = function () {
          if (preview || retake) {
            location.href = "tasks.html" + (retake ? "#skipped" : "");
            return;
          }
          if (root.GRoute && GRoute.advance) location.href = GRoute.advance();
          else location.href = "tasks.html";
        };
      var again = box.querySelector("#bg16Retake");
      if (again)
        again.onclick = function () {
          draft = freshDraft();
          step = 0;
          saveDraft();
          intro();
        };
    }
    if (
      saved &&
      !(
        draft &&
        draft.updatedAt &&
        draft.updatedAt > (saved.completedAt || saved.at || 0)
      ) &&
      !retake
    ) {
      result();
      return;
    }
    intro();
  }
  root.GBackgroundState16Test = { mount: mount };
})(window);
