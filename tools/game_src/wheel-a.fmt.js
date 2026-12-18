/* 04.12.2026 Колесо жизненного баланса, точка А, подробная часть по ТЗ автора. Данные: alch_v5_profile.wheelTest (version 4). */
(function () {
  var SP = [
    {
      id: "health",
      name: "Здоровье и Энергия",
      c: "#78b995",
      k: [
        "Общее физическое состояние (энергичность, отсутствие хронических заболеваний)",
        "Питание (сбалансированность, регулярность)",
        "Физическая активность (регулярность тренировок, активность в течение дня)",
        "Сон (качество и продолжительность)",
        "Уровень стресса и умение справляться с ним",
      ],
    },
    {
      id: "money",
      name: "Финансы",
      c: "#d8b657",
      k: [
        "Уровень дохода",
        "Финансовая стабильность (наличие сбережений, подушки безопасности)",
        "Управление долгами (кредиты, ипотека)",
        "Инвестиции и финансовое планирование",
        "Удовлетворенность своим финансовым положением",
      ],
    },
    {
      id: "career",
      name: "Карьера/Работа/Бизнес",
      c: "#77a9d3",
      k: [
        "Удовлетворенность работой/бизнесом",
        "Профессиональный рост и развитие",
        "Отношения с коллегами/партнерами",
        "Баланс между работой и личной жизнью",
        "Соответствие работы твоим ценностям и интересам",
      ],
    },
    {
      id: "love",
      name: "Отношения/Любовь",
      c: "#d48eaa",
      k: [
        "Наличие романтических отношений",
        "Глубина и качество отношений (доверие, поддержка, взаимопонимание)",
        "Удовлетворенность интимной жизнью",
        "Эмоциональная близость",
        "Общие цели и интересы с партнером",
      ],
    },
    {
      id: "family",
      name: "Семья",
      c: "#b69bd6",
      k: [
        "Качество отношений с членами семьи (родители, дети, супруг/а)",
        "Поддержка и взаимопонимание в семье",
        "Время, проводимое с семьей",
        "Решение конфликтов и проблем в семье",
        "Удовлетворенность семейной жизнью",
      ],
    },
    {
      id: "friends",
      name: "Друзья/Социальная жизнь",
      c: "#dfab77",
      k: [
        "Наличие близких друзей",
        "Качество социальных связей",
        "Поддержка и общение с друзьями",
        "Активность в социальных группах/клубах/сообществах",
        "Удовлетворенность своей социальной жизнью",
      ],
    },
    {
      id: "growth",
      name: "Личностный рост/Развитие",
      c: "#79c1bf",
      k: [
        "Обучение и получение новых знаний",
        "Развитие навыков и компетенций",
        "Работа над собой (психологическое развитие, духовные практики)",
        "Чтение книг, посещение тренингов, семинаров",
        "Реализация своего потенциала",
      ],
    },
    {
      id: "rest",
      name: "Отдых и Хобби",
      c: "#a8bb75",
      k: [
        "Наличие времени для отдыха и расслабления",
        "Наличие хобби и увлечений",
        "Регулярность отпусков и поездок",
        "Умение отключаться от работы и повседневных забот",
        "Удовлетворенность своим досугом",
      ],
    },
  ];
  /* Дополнительные вопросы по сферам. Содержание дает автор: {id,text,options:[{id,t}],max(необязательно),optional:true} */
  var EXTRA = window.WHEEL_EXTRA || {};
  var DIS = [
    ["self", "Лично во мне"],
    ["hobby", "В увлечениях"],
    ["rel", "В отношениях"],
    ["family", "В семье"],
    ["env", "В окружении"],
    ["work", "На работе"],
  ];
  var KEY = "alch_v5_profile";
  function load() {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || {};
    } catch (e) {
      return {};
    }
  }
  var P = load(),
    W = P.wheelTest;
  function blank() {
    return {
      version: 4,
      spheres: SP.map(function (s) {
        return {
          id: s.id,
          name: s.name,
          ratings: [0, 0, 0, 0, 0],
          average: 0,
          attitude: null,
          term: null,
          extra: {},
          improvements: [],
          status: "new",
        };
      }),
      dislikes: { cats: [], text: {} },
      beliefs: [],
      cursor: 0,
      priorities: [],
      completed: false,
    };
  }
  if (!W || W.version !== 4) {
    var old = W;
    W = blank();
    if (old) P.wheelTestPrevious = P.wheelTestPrevious || old;
  }
  function mean(a) {
    var s = 0;
    a.forEach(function (x) {
      s += +x || 0;
    });
    return Math.round((s / a.length) * 10) / 10;
  }
  function save() {
    W.spheres.forEach(function (s, i) {
      s.name = SP[i].name;
      s.average = mean(s.ratings);
      s.improvements =
        s.attitude === "improve"
          ? [
              {
                change: "yes",
                urgency:
                  s.term === "month"
                    ? "soon"
                    : s.term === "year"
                      ? "later"
                      : null,
                strength: null,
              },
            ]
          : s.attitude === "ok"
            ? [{ change: "no", urgency: null, strength: null }]
            : [];
    });
    W.averages = W.spheres.map(function (s) {
      return s.average;
    });
    W.updatedAt = Date.now();
    try {
      var L = load();
      L.wheelTest = W;
      if (P.wheelTestPrevious && !L.wheelTestPrevious)
        L.wheelTestPrevious = P.wheelTestPrevious;
      localStorage.setItem(KEY, JSON.stringify(L));
      P = L;
      err("");
    } catch (e) {
      err("Не удалось сохранить ответы. Не закрывай страницу.");
    }
  }
  function err(t) {
    var e = document.getElementById("saveError");
    if (e) e.textContent = t;
  }
  /* шаги */
  function steps() {
    var a = [];
    SP.forEach(function (s, i) {
      a.push({ t: "rate", s: i });
      a.push({ t: "att", s: i });
      (EXTRA[s.id] || []).forEach(function (q, j) {
        if (q.hideIf && W && W.spheres) {
          var h = W.spheres[i].extra[q.hideIf.q];
          if (h && h.options.indexOf(q.hideIf.opt) >= 0) return;
        }
        a.push({ t: "extra", s: i, q: j });
      });
      if (
        window.GTags &&
        W &&
        W.spheres &&
        GTags.reflect({ wheelTest: W }, s.id)
      )
        a.push({ t: "ref", s: i });
    });
    a.push({ t: "result" }, { t: "fin" });
    return a;
  }
  var ST = steps();
  if (W.cursor >= ST.length) W.cursor = ST.length - 1;
  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function css() {
    if (document.getElementById("wa-css")) return;
    var s = el("style");
    s.id = "wa-css";
    s.textContent =
      ".wrap>h1,.wrap>p.muted:first-of-type{display:none}#progress{width:100%;height:6px;accent-color:#f0c870}#counter{display:block;font:800 17px/1.5 Manrope,sans-serif!important;color:#f0c870;margin:10px 0 8px;padding:2px 0;letter-spacing:.5px;overflow:visible;white-space:normal;scroll-margin-top:96px}main.wrap{padding-top:calc(88px + env(safe-area-inset-top))!important}" +
      "#card{padding:0;border:0;background:none}.wa h2{font:800 24px/1.3 Manrope,sans-serif;color:#fff3dc;margin:6px 0 4px}.wa .sub{font:600 15px/1.45 Manrope,sans-serif;color:#d7c3a2;margin:0 0 14px}" +
      ".wa .r{position:relative;overflow:hidden;margin:0 0 10px;padding:12px 14px 6px;border-radius:14px;background:linear-gradient(135deg,rgba(255,236,190,.16),rgba(120,70,20,.22));border:1px solid rgba(246,199,104,.45);border-left:4px solid var(--c);box-shadow:0 6px 18px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,240,200,.25)}" +
      ".wa .r b{display:block;font:700 15px/1.3 Manrope,sans-serif;color:#fff3dc}.wa .r small{display:block;font:500 13px/1.35 Manrope,sans-serif;color:#d7c3a2;margin-top:2px}" +
      ".wa .tk{position:relative;height:32px;display:flex;align-items:center;margin-top:6px}.wa .tk input{-webkit-appearance:none;appearance:none;width:100%;margin:0;height:14px;border-radius:7px;box-shadow:inset 0 1px 3px rgba(0,0,0,.4);outline:none}" +
      ".wa .tk input::-webkit-slider-thumb{-webkit-appearance:none;width:28px;height:28px;border-radius:50%;background:var(--c);border:3px solid #fff6dc;box-shadow:0 0 10px var(--c),0 2px 6px rgba(0,0,0,.5);position:relative;z-index:2}.wa .tk input::-moz-range-thumb{width:24px;height:24px;border-radius:50%;background:var(--c);border:3px solid #fff6dc}" +
      ".wa .tk::after{content:'';position:absolute;left:14px;right:14px;top:4px;height:24px;pointer-events:none;background:linear-gradient(90deg,#fff3dc 0 2px,transparent 2px) 0 50%/calc((100% - 2px)/10) 30% repeat-x}.wa .tk::before{content:'';position:absolute;top:2px;height:28px;width:3px;margin-left:-1.5px;left:50%;background:#fff3dc;border-radius:2px;pointer-events:none}" +
      ".wa .mk{position:relative;height:16px;font:700 13px Manrope,sans-serif;color:#f6c768}.wa .mk i{position:absolute;font-style:normal;transform:translateX(-50%)}.wa .mk i:nth-child(1){left:14px}.wa .mk i:nth-child(2){left:50%}.wa .mk i:nth-child(3){left:calc(100% - 14px)}" +
      ".wa .q{font:800 19px/1.35 Manrope,sans-serif;color:#fff3dc;margin:18px 0 10px}.wa .tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.wa .tiles.two{grid-template-columns:1fr 1fr}" +
      ".wa .tile{min-height:58px;padding:8px 6px;border-radius:12px;border:1px solid rgba(246,199,104,.5);background:linear-gradient(135deg,rgba(255,236,190,.14),rgba(120,70,20,.25));color:#fff3dc;font:700 14px/1.25 Manrope,sans-serif;text-align:center;cursor:pointer;transition:background .2s,box-shadow .2s,transform .1s}" +
      ".wa .tiles{grid-auto-rows:1fr}.wa .tiles.eq{gap:7px}.wa .tiles.eq .tile{min-height:70px;padding:8px 5px;font-size:14px;line-height:1.22;hyphens:manual;-webkit-hyphens:manual;overflow-wrap:normal;word-break:normal;text-wrap:balance;display:flex;align-items:center;justify-content:center}.wa .tile:active{transform:scale(.97)}.wa .tile.on{background:linear-gradient(#f6c768,#d98a2b);color:#3a1d06;border-color:#ffe3a0;box-shadow:0 0 14px rgba(246,199,104,.55)}" +
      ".wa .mir{position:relative;margin:16px 0 4px;padding:16px 16px 12px;border-radius:16px;background:linear-gradient(135deg,rgba(255,236,190,.18),rgba(120,70,20,.28));border:1px solid rgba(246,199,104,.6);box-shadow:0 8px 22px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,240,200,.3)}.wa .mir::before{content:'';position:absolute;left:16px;right:16px;top:0;height:2px;background:linear-gradient(90deg,transparent,#f6c768,transparent);box-shadow:0 0 10px #f6c768}.wa .mt{font:800 13px Manrope,sans-serif;letter-spacing:1px;text-transform:uppercase;color:#f6c768;margin-bottom:8px}.wa .mir p{margin:0;font:600 17px/1.5 Manrope,sans-serif;color:#fff3dc}.wa .mr{padding:7px 0;border-top:1px solid rgba(246,199,104,.2)}.wa .mr b{display:block;font:700 13px Manrope,sans-serif;color:#f6c768}.wa .mr span{font:600 15px/1.4 Manrope,sans-serif;color:#fff3dc}.wa .mir p.mn{margin-top:8px;font-size:14px;color:#d7c3a2}.wa .fade{animation:waf .35s ease}@keyframes waf{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}" +
      ".wa textarea{width:100%;min-height:70px;margin:6px 0 4px;padding:10px 12px;border-radius:12px;border:1px solid rgba(246,199,104,.45);background:rgba(255,236,190,.08);color:#fff3dc;font:600 15px/1.4 Manrope,sans-serif;resize:vertical;box-sizing:border-box}.wa label.tl{display:block;margin-top:12px;font:700 14px Manrope,sans-serif;color:#f6c768}" +
      ".wa .go{width:100%;margin-top:22px}.wa .go:disabled{opacity:.4}.wa .ql{display:block;margin:14px auto 0;background:none;border:0;min-height:0;padding:4px;color:#c9a46a;font:600 15px Manrope,sans-serif;text-decoration:underline;cursor:pointer}" +
      ".wa .wheels{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:8px 0}.wa .wheels div{text-align:center;font:700 14px Manrope,sans-serif;color:#f6c768}.wa .wheels svg{width:100%;height:auto;display:block}" +
      ".wa .cmp-h{font-size:24px;line-height:1.25;text-align:center}.wa .wheels.cmp{grid-template-columns:1fr;gap:18px;max-width:330px;margin:14px auto}@media(min-width:700px){.wa .wheels.cmp{grid-template-columns:1fr 1fr;max-width:640px}}.wa .wheels.cmp b{display:block;font:800 19px Manrope,sans-serif;color:#f6c768;margin-bottom:8px}.wa .wheels.cmp i{display:block;margin-top:6px;font:600 13px Manrope,sans-serif;color:#d7c3a2;font-style:normal}" +
      ".wa .dlg{display:flex;justify-content:center;gap:16px;margin:18px 0 0;font:700 14px Manrope,sans-serif;color:#d7c3a2}.wa .dlg span{display:flex;align-items:center;gap:6px}.wa .dlg i{width:14px;height:14px;border-radius:50%;display:inline-block}.wa .dlg .pf{border:2px dashed #fff}.wa .dlg .pd{background:#f6c768;border:2px solid #fff3dc}.wa .dlg .g{width:22px;height:8px;border-radius:4px;background:linear-gradient(90deg,#7fb2e6,#f6c768)}.wa .dif{margin:10px 0 6px;display:grid;gap:10px}.wa .dr{padding:10px 12px;border-radius:14px;background:rgba(255,236,190,.08);border:1px solid rgba(246,199,104,.25)}.wa .dn1{display:flex;align-items:center;gap:8px;font:700 15px Manrope,sans-serif;color:#fff3dc}.wa .dn1 u{width:12px;height:12px;border-radius:50%;flex:none}.wa .bar{position:relative;height:12px;margin:10px 6px 8px;border-radius:6px;background:rgba(255,255,255,.12)}.wa .bar .gap{position:absolute;top:0;bottom:0;border-radius:6px;background:#7fb2e6}.wa .dr.up .gap{background:#f6c768}.wa .dr.eq .gap{background:#bfa77a}.wa .bar .pf,.wa .bar .pd{position:absolute;top:50%;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%}.wa .bar .pf{border:2.5px dashed #fff;background:#1a1008}.wa .bar .pd{border:2.5px solid #fff3dc;box-shadow:0 0 8px rgba(0,0,0,.5)}.wa .dnum{display:flex;align-items:baseline;gap:6px;font:800 18px Manrope,sans-serif;color:#fff3dc}.wa .dnum span{color:#d7c3a2;font-weight:600}.wa .dnum em{margin-left:auto;font-style:normal;font-size:16px;padding:2px 10px;border-radius:999px;background:#4f86c0;color:#fff}.wa .dr.up em{background:#c98a2b}.wa .dr.eq em{background:#7a6845}" +
      ".wa .lg{margin:10px 0 0;padding:0;list-style:none}.wa .lg li{display:flex;align-items:center;gap:8px;padding:7px 10px;margin:0 0 6px;border-radius:10px;background:rgba(255,236,190,.08);font:600 14px Manrope,sans-serif;color:#fff3dc}.wa .lg li u{width:12px;height:12px;border-radius:50%;flex:none}.wa .lg li span{flex:1}.wa .lg li em{font-style:normal;color:#f6c768;white-space:nowrap}";
    document.head.append(s);
  }
  function fill(inp, v, c) {
    var q = "calc(14px + (100% - 28px)*" + v / 10 + ")";
    inp.style.background =
      "linear-gradient(90deg," +
      c +
      " " +
      q +
      ",rgba(255,243,220,.25) " +
      q +
      ")";
  }
  function nextName() {
    var st = ST[W.cursor + 1];
    if (!st) return "Кто сейчас выбирает";
    if (st.t === "rate") return SP[st.s].name;
    if (st.t === "att") return "Твое отношение";
    if (st.t === "extra") return "Еще вопрос";
    if (st.t === "ref") return "Отражение";
    return {
      result: "Твое колесо",
      dis: "Что не нравится",
      bel: "Установки",
      fin: "Итог",
    }[st.t];
  }
  function go(d) {
    W.cursor = Math.max(0, Math.min(ST.length - 1, W.cursor + d));
    save();
    render();
    var c = document.getElementById("counter");
    if (c && c.textContent) {
      var tb = document.querySelector(".gtop"),
        y =
          c.getBoundingClientRect().top +
          window.pageYOffset -
          ((tb ? tb.offsetHeight : 60) + 12);
      window.scrollTo(0, Math.max(0, y));
    } else window.scrollTo(0, 0);
  }
  function btn(card, ok, label) {
    var b = el("button", "go", label || "Продолжить путь");
    b.disabled = !ok;
    b.onclick = function () {
      if (W.cursor === ST.length - 1) {
        W.completed = true;
        save();
        try {
          if (window.GTags) {
            var L = load();
            L.wheelAnalysis = GTags.analyze(L);
            localStorage.setItem(KEY, JSON.stringify(L));
          }
        } catch (e) {}
        if (!window.GReview && window.GResearchLedger && window.GRoute) {
          var rs = GRoute.status("wheel-test.html", P);
          if (rs === "current" || rs === "done") {
            GResearchLedger.captureStep("wheel-test.html", P);
            if (window.GProfile) GProfile.save(P);
            else localStorage.setItem(KEY, JSON.stringify(P));
          }
        }
        location.href =
          window.GRoute && GRoute.advance ? GRoute.advance() : "index.html";
        return;
      }
      go(1);
    };
    card.append(b);
    if (W.cursor > 0) {
      var bk = el("button", "ql", "Назад");
      bk.onclick = function () {
        go(-1);
      };
      card.append(bk);
    }
    return b;
  }
  function tiles(opts, sel, multi, cls, onchange) {
    var g = el("div", "tiles" + (cls ? " " + cls : ""));
    opts.forEach(function (o) {
      var t = el(
        "button",
        "tile" + (sel.indexOf(o[0]) >= 0 ? " on" : ""),
        o[1],
      );
      t.type = "button";
      t.setAttribute("aria-pressed", String(sel.indexOf(o[0]) >= 0));
      t.onclick = function () {
        var i = sel.indexOf(o[0]);
        if (multi) {
          if (i >= 0) sel.splice(i, 1);
          else sel.push(o[0]);
        } else {
          sel.length = 0;
          sel.push(o[0]);
        }
        onchange(sel.slice());
      };
      g.append(t);
    });
    if (/\beq\b/.test(cls || "")) fitT(g);
    return g;
  }
  function fitT(g) {
    var n = 0;
    (function f() {
      if (!g.isConnected) {
        if (n++ < 40) requestAnimationFrame(f);
        return;
      }
      var b = [].slice.call(g.children),
        fs = 14;
      function bad() {
        return b.some(function (t) {
          return t.scrollWidth > t.clientWidth + 1;
        });
      }
      while (fs > 10 && bad()) {
        fs -= 0.5;
        b.forEach(function (t) {
          t.style.fontSize = fs + "px";
        });
      }
    })();
  }
  function fmt(v) {
    return String(Math.round(v * 10) / 10).replace(".", ",");
  }
  function avg(a) {
    return (
      a.reduce(function (x, y) {
        return x + y;
      }, 0) / (a.length || 1)
    );
  }
  function wheel(vals, ghost) {
    var o = '<svg viewBox="-106 -106 212 212">';
    o +=
      '<defs><radialGradient id="wg"><stop offset="0" stop-color="#3a2410"/><stop offset="1" stop-color="#140c05"/></radialGradient></defs><circle r="101" fill="url(#wg)"/>';
    vals.forEach(function (v, i) {
      var r = Math.max(0, Math.min(10, +v || 0)) * 10;
      if (!r) return;
      var a = (i * Math.PI) / 4 - Math.PI / 2,
        b = a + Math.PI / 4;
      o +=
        '<path d="M0 0L' +
        r * Math.cos(a) +
        " " +
        r * Math.sin(a) +
        "A" +
        r +
        " " +
        r +
        " 0 0 1 " +
        r * Math.cos(b) +
        " " +
        r * Math.sin(b) +
        'Z" fill="' +
        SP[i].c +
        '" fill-opacity=".9" stroke="#fff3d0" stroke-opacity=".5" stroke-width=".8"/>';
    });
    for (var r = 1; r <= 10; r++)
      o +=
        '<circle r="' +
        r * 10 +
        '" fill="none" stroke="' +
        (r == 10 ? "#f0c870" : "#b8893a") +
        '" stroke-opacity="' +
        (r == 10 ? 1 : 0.7) +
        '" stroke-width="' +
        (r == 10 ? 2 : 0.8) +
        '"/>';
    for (var i = 0; i < 8; i++) {
      var a = (i * Math.PI) / 4 - Math.PI / 2;
      o +=
        '<line x1="0" y1="0" x2="' +
        Math.cos(a) * 100 +
        '" y2="' +
        Math.sin(a) * 100 +
        '" stroke="#d9a84a" stroke-width="1"/>';
    }
    if (ghost)
      ghost.forEach(function (v, i) {
        var r = Math.max(0, Math.min(10, +v || 0)) * 10;
        if (!r) return;
        var a = (i * Math.PI) / 4 - Math.PI / 2,
          b = a + Math.PI / 4;
        o +=
          '<path d="M0 0L' +
          r * Math.cos(a) +
          " " +
          r * Math.sin(a) +
          "A" +
          r +
          " " +
          r +
          " 0 0 1 " +
          r * Math.cos(b) +
          " " +
          r * Math.sin(b) +
          'Z" fill="none" stroke="#fff" stroke-width="2.2" stroke-dasharray="4 3"/>';
      });
    return o + '<circle r="3" fill="#f6c768"/></svg>';
  }
  function mirror1(card, det) {
    var idx = SP.map(function (s, i) {
        return i;
      }),
      hi = idx.slice().sort(function (a, b) {
        return det[b] - det[a];
      }),
      A = window.GTags ? GTags.analyze({ wheelTest: W }) : null;
    var m = el("div", "mir");
    m.append(el("div", "mt", "Зеркало 1. Картина твоей жизни"));
    var add = function (h, t) {
      if (!t) return;
      var r = el("div", "mr");
      r.append(el("b", null, h), el("span", null, t));
      m.append(r);
    };
    add(
      "Опора",
      hi
        .slice(0, 2)
        .map(function (i) {
          return SP[i].name + " " + String(det[i]).replace(".", ",");
        })
        .join(", "),
    );
    add(
      "Слабее всего",
      hi
        .slice(-2)
        .reverse()
        .map(function (i) {
          return SP[i].name + " " + String(det[i]).replace(".", ",");
        })
        .join(", "),
    );
    var grp = function (f) {
      return idx
        .filter(function (i) {
          return f(W.spheres[i]);
        })
        .sort(function (a, b) {
          return det[a] - det[b];
        })
        .map(function (i) {
          return SP[i].name;
        });
    };
    var gm = grp(function (s) {
        return s.attitude === "improve" && s.term === "month";
      }),
      gy = grp(function (s) {
        return s.attitude === "improve" && s.term !== "month";
      }),
      go2 = grp(function (s) {
        return s.attitude === "ok";
      });
    var pr = el("div", "mr");
    pr.append(el("b", null, "Что ты хочешь изменить и в каком порядке"));
    var ol = function (h, a) {
      if (!a.length) return;
      var d = el("div", null);
      d.style.margin = "6px 0 0";
      d.append(el("span", null, h + ": "));
      var sp = el("span", null, a.join(", "));
      sp.style.fontWeight = "800";
      d.append(sp);
      pr.append(d);
    };
    ol("1. В первую очередь, в течение месяца", gm);
    ol((gm.length ? "2. " : "1. ") + "Следом, в течение года", gy);
    ol("Пока устраивает", go2);
    if (!gm.length && !gy.length)
      pr.append(el("span", null, "Сейчас все сферы тебя устраивают."));
    m.append(pr);
    if (A) {
      var tz = Object.keys(A.spheres)
        .filter(function (k) {
          return A.spheres[k].tens >= 2;
        })
        .map(function (k) {
          return SP.filter(function (s) {
            return s.id === k;
          })[0].name;
        });
      add("Зоны напряжения", tz.join(", "));
      if (A.mismatch.length)
        add(
          "Стоит присмотреться",
          A.mismatch
            .map(function (x) {
              return x.name + ": оценка высокая, но в ответах есть напряжение";
            })
            .join("; "),
        );
      if (A.patterns.length)
        m.append(
          el(
            "p",
            "mn",
            "В твоих ответах уже видны повторяющиеся темы. Они раскроются в следующих Зеркалах.",
          ),
        );
    }
    card.append(m);
  }
  function render() {
    css();
    var cur = ST[W.cursor];
    ST = steps();
    if (cur) {
      var k = ST.findIndex(function (x) {
        return x.t === cur.t && x.s === cur.s && x.q === cur.q;
      });
      if (k >= 0) W.cursor = k;
    }
    if (W.cursor >= ST.length) W.cursor = ST.length - 1;
    var card = document.getElementById("card");
    card.replaceChildren();
    card.className = "wa";
    var st = ST[W.cursor],
      cnt = document.getElementById("counter"),
      pr = document.getElementById("progress");
    var done = ST.filter(function (x, i) {
      return i < W.cursor;
    }).length;
    pr.max = ST.length - 1;
    pr.value = done;
    if (
      st.t === "rate" ||
      st.t === "att" ||
      st.t === "extra" ||
      st.t === "ref"
    ) {
      var s = W.spheres[st.s],
        sp = SP[st.s];
      cnt.textContent = "Сфера " + (st.s + 1) + " из 8";
      card.append(el("h2", null, sp.name));
      card.style.setProperty("--c", sp.c);
      if (st.t === "rate") {
        card.append(el("p", "sub", "Оцени каждый показатель от 0 до 10."));
        sp.k.forEach(function (k, j) {
          var row = el("div", "r"),
            m = k.match(/^(.*?) \((.*)\)$/);
          row.append(el("b", null, m ? m[1] : k));
          if (m) row.append(el("small", null, m[2]));
          var tk = el("div", "tk"),
            inp = document.createElement("input");
          inp.type = "range";
          inp.min = 0;
          inp.max = 10;
          inp.step = 1;
          inp.value = s.ratings[j];
          inp.setAttribute("aria-label", k);
          fill(inp, s.ratings[j], sp.c);
          inp.oninput = function () {
            s.ratings[j] = +inp.value;
            fill(inp, s.ratings[j], sp.c);
            if (s.status === "new") s.status = "progress";
            save();
          };
          tk.append(inp);
          row.append(tk);
          var mk = el("div", "mk");
          mk.innerHTML = "<i>0</i><i>5</i><i>10</i>";
          row.append(mk);
          card.append(row);
        });
        btn(card, true);
      } else if (st.t === "att") {
        card.append(el("div", "q", "Как ты относишься к этой сфере?"));
        var box = el("div");
        var nb;
        var drawTerm = function (anim) {
          box.replaceChildren();
          if (s.attitude !== "improve") return;
          var w = el("div", anim ? "fade" : "");
          w.append(el("div", "q", "Когда планируешь заняться этим?"));
          w.append(
            tiles(
              [
                ["month", "В течение месяца"],
                ["year", "В течение года и более"],
              ],
              s.term ? [s.term] : [],
              false,
              "two",
              function (v) {
                s.term = v[0] || null;
                save();
                render();
                if (s.term)
                  setTimeout(function () {
                    go(1);
                  }, 250);
              },
            ),
          );
          box.append(w);
        };
        card.append(
          tiles(
            [
              ["ok", "Пока меня устраивает"],
              ["improve", "Хочу улучшить"],
            ],
            s.attitude ? [s.attitude] : [],
            false,
            "two",
            function (v) {
              var was = s.attitude;
              s.attitude = v[0] || null;
              if (s.attitude !== "improve") s.term = null;
              s.status = s.attitude ? "done" : "progress";
              save();
              render();
              if (
                s.attitude === "ok" ||
                (s.attitude === "improve" && s.term && was === "improve")
              ) {
                setTimeout(function () {
                  go(1);
                }, 250);
                return;
              }
              if (was !== "improve" && s.attitude === "improve") {
                var f = document.querySelector("#card .fade");
                if (f)
                  f.scrollIntoView({ behavior: "smooth", block: "center" });
              }
            },
          ),
        );
        card.append(box);
        drawTerm(true);
        btn(card, !!s.attitude && (s.attitude !== "improve" || !!s.term));
      } else if (st.t === "ref") {
        var m = el("div", "mir fade");
        m.append(
          el("div", "mt", "Отражение"),
          el("p", null, GTags.reflect({ wheelTest: W }, sp.id)),
        );
        card.append(m);
        btn(card, true);
      } else {
        var qs = EXTRA[sp.id] || [],
          q = qs[st.q],
          a = s.extra[q.id];
        if (!a || a.ver !== (q.ver || 1))
          a = s.extra[q.id] = {
            qid: q.id,
            sphere: sp.id,
            text: q.text,
            ver: q.ver || 1,
            options: [],
            status: "open",
          };
        card.append(
          el(
            "p",
            "sub",
            "Вопрос " +
              (st.q + 1) +
              " из " +
              qs.length +
              ". Можно выбрать несколько.",
          ),
        );
        card.append(el("div", "q", q.text));
        card.append(
          tiles(
            q.options.map(function (o) {
              return [o.id, o.t];
            }),
            a.options,
            true,
            "eq",
            function (v) {
              var add = v.filter(function (x) {
                return a.options.indexOf(x) < 0;
              })[0];
              if (add) {
                var ao = q.options.filter(function (o) {
                  return o.id === add;
                })[0];
                v = ao.ex
                  ? [add]
                  : v.filter(function (x) {
                      return !q.options.some(function (o) {
                        return o.id === x && o.ex;
                      });
                    });
              }
              a.options = v;
              a.status = v.length ? "answered" : "open";
              save();
              render();
            },
          ),
        );
        if (q.options.length % 3 === 1) {
          var tl = card.querySelectorAll(".tile");
          tl[tl.length - 1].style.gridColumn = "1 / -1";
        }
        btn(card, true, "Далее");
        var sk = el("button", "ql", "Пропустить вопрос");
        sk.onclick = function () {
          a.status = a.options.length ? "answered" : "skipped";
          save();
          go(1);
        };
        card.insertBefore(sk, card.querySelector(".go").nextSibling);
      }
      return;
    }
    cnt.textContent = "";
    if (st.t === "result") {
      var first = Array.isArray(P.wheel)
          ? P.wheel.map(function (v) {
              return +v || 0;
            })
          : [],
        det = (W.averages || []).map(function (v) {
          return +v || 0;
        }),
        has = first.length === 8;
      card.append(
        el(
          "h2",
          "cmp-h",
          has
            ? "Как ты думаешь и как есть на самом деле"
            : "Твое колесо на самом деле",
        ),
      );
      if (has)
        card.append(
          el(
            "p",
            "sub",
            (window.GG
              ? GG(
                  "Сначала ты оценил сферы на глаз. Потом ответил",
                  "Сначала ты оценила сферы на глаз. Потом ответила",
                )
              : "Сначала ты оценила сферы на глаз. Потом ответила") +
              " на подробные вопросы. Сравни.",
          ),
        );
      var ws = el("div", "wheels cmp");
      ws.innerHTML =
        (has ? "<div><b>Как ты думаешь</b>" + wheel(first) + "</div>" : "") +
        "<div><b>Как есть на самом деле</b>" +
        wheel(det, has ? first : null) +
        (has ? "<i>пунктир показывает, как ты думаешь</i>" : "") +
        "</div>";
      card.append(ws);
      if (has) {
        var rows = SP.map(function (sp, i) {
          return {
            i: i,
            f: first[i],
            d: det[i],
            x: Math.round((det[i] - first[i]) * 10) / 10,
          };
        }).sort(function (p, q) {
          return Math.abs(q.x) - Math.abs(p.x);
        });
        var dv = el("div", "dif");
        rows.forEach(function (r) {
          var sp = SP[r.i],
            k = Math.abs(r.x) < 0.5 ? "eq" : r.x < 0 ? "dn" : "up",
            row = el("div", "dr " + k);
          var lo = Math.min(r.f, r.d) * 10,
            hi = Math.max(r.f, r.d) * 10;
          row.innerHTML =
            '<div class="dn1"><u style="background:' +
            sp.c +
            '"></u>' +
            sp.name +
            '</div><div class="bar"><span class="gap" style="left:' +
            lo +
            "%;width:" +
            Math.max(hi - lo, 1.5) +
            '%"></span><span class="pf" style="left:' +
            r.f * 10 +
            '%"></span><span class="pd" style="left:' +
            r.d * 10 +
            "%;background:" +
            sp.c +
            '"></span></div><div class="dnum">' +
            fmt(r.f) +
            " <span>→</span> " +
            fmt(r.d) +
            "<em>" +
            (k === "eq"
              ? "совпало"
              : (r.x > 0 ? "+" : "−") + fmt(Math.abs(r.x))) +
            "</em></div>";
          dv.append(row);
        });
        var lgd = el("div", "dlg");
        lgd.innerHTML =
          '<span><i class="pf"></i>как ты думаешь</span><span><i class="pd"></i>как есть</span><span><i class="g"></i>разница</span>';
        card.append(lgd, dv);
        var top = rows[0],
          mf = avg(first),
          md = avg(det),
          txt;
        txt =
          "Первое колесо показывает, как ты " +
          (window.GG ? GG("видел", "видела") : "видела") +
          " свою жизнь интуитивно. Второе показывает, что получилось после подробных вопросов.";
        var c = el("div", "mir");
        c.append(el("div", "mt", "Что показало сравнение"));
        c.append(el("p", null, txt));
        card.append(c);
      }
      btn(card, true, "Дальше: Картина твоей жизни");
    } else if (st.t === "dis") {
      var D = W.dislikes;
      card.append(
        el("h2", null, "Что мне не нравится на данный момент в моей жизни?"),
      );
      card.append(
        tiles(DIS, D.cats, true, "", function (v) {
          D.cats = v;
          save();
          render();
        }),
      );
      DIS.forEach(function (d) {
        if (D.cats.indexOf(d[0]) < 0) return;
        var l = el("label", "tl fade", d[1]),
          t = document.createElement("textarea");
        t.placeholder = "Что именно не устраивает";
        t.value = D.text[d[0]] || "";
        t.oninput = function () {
          D.text[d[0]] = t.value;
          save();
        };
        card.append(l, t);
      });
      btn(card, true);
      var sk = el("button", "ql", "Пропустить");
      sk.onclick = function () {
        D.skipped = true;
        save();
        go(1);
      };
      card.insertBefore(sk, card.querySelector(".go").nextSibling);
    } else if (st.t === "bel") {
      var B = W.beliefs;
      card.append(
        el("h2", null, "Фиксация негативных установок, которые я помню"),
      );
      card.append(
        el(
          "p",
          "sub",
          (window.GG ? GG("Слышал", "Слышала") : "Слышала") +
            " в детстве или они тебя впечатлили. Каждую фразу пиши отдельно.",
        ),
      );
      if (!B.length) B.push({ text: "", date: null });
      B.forEach(function (b, i) {
        var t = document.createElement("textarea");
        t.value = b.text;
        t.placeholder = "Запись " + (i + 1);
        t.oninput = function () {
          b.text = t.value;
          b.date = new Date().toISOString().slice(0, 10);
          save();
        };
        card.append(t);
      });
      var add = el("button", "ql", "+ Добавить еще запись");
      add.onclick = function () {
        B.push({ text: "", date: null });
        save();
        render();
      };
      card.append(add);
      btn(card, true);
      var sk = el("button", "ql", "Пропустить");
      sk.onclick = function () {
        W.beliefsSkipped = true;
        save();
        go(1);
      };
      card.insertBefore(sk, card.querySelector(".go").nextSibling);
    } else {
      card.append(el("h2", null, "Твоя точка А собрана"));
      card.append(
        el(
          "p",
          "sub",
          "Ты " +
            (window.GG ? GG("оценил", "оценила") : "оценила") +
            " восемь сфер, " +
            (window.GG ? GG("отметил", "отметила") : "отметила") +
            ", что тебя устраивает и что хочешь улучшить. Все ответы сохранены и пригодятся на следующих шагах пути.",
        ),
      );
      mirror1(card, W.averages || []);
      btn(card, true, "Продолжить путь");
    }
  }
  save();
  render();
})();
