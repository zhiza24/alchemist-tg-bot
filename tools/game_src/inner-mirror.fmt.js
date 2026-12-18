/* «Зеркало внутреннего мира» v2: синтез уже собранных данных, без повторного опросника.
   Никаких причинных выводов: связи показываются как наблюдения/гипотезы с указанием источников. */
(function () {
  "use strict";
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
  function genderText(s) {
    return String(s == null ? "" : s).replace(
      /\{([^|]*)\|([^}]*)\}/g,
      function (_, m, f) {
        return window.GG ? GG(m, f) : m;
      },
    );
  }
  function arr(x) {
    return Array.isArray(x) ? x : [];
  }
  function first(obj, keys) {
    for (var i = 0; i < keys.length; i++)
      if (obj && obj[keys[i]] != null) return obj[keys[i]];
    return null;
  }
  function labelEcho(code) {
    var names = {
      B1: "Доказывать свою ценность",
      B2: "Угадывать ожидания и подстраиваться",
      B3: "Проверять и контролировать",
      B4: "Отступать заранее",
      B5: "Спасать и брать чужое на себя",
      B6: "Защищаться и вступать в борьбу",
      B7: "Откладывать выбор и ждать ясности",
      B8: "Прояснять ситуацию и делать шаг",
    };
    var d = window.GARCH && GARCH.resB && GARCH.resB[code];
    return (d && d.name) || names[code] || code;
  }
  function collect(P) {
    var mag =
      P.ego || (P.modules && P.modules.ego && P.modules.ego.result) || null;
    var fs =
      P.firstSet ||
      (P.modules && P.modules.firstSet && P.modules.firstSet.result) ||
      null;
    var km =
      P.kmTest || (P.modules && P.modules.km && P.modules.km.result) || null;
    var echo =
      P.archB ||
      (P.modules && P.modules.archB && P.modules.archB.result) ||
      null;
    var wheel =
      (P.betray && P.betray.start) ||
      P.betrayWheel ||
      (P.modules && P.modules.betrayWheel && P.modules.betrayWheel.result) ||
      null;
    var out = {
      sources: [],
      fragments: [],
      links: [],
      tensions: [],
      unknown: [],
    };
    if (window.GTests && GTests.preview && window.GBackgroundPreviewResult) {
      P.backgroundProfile = P.backgroundProfile || {};
      P.backgroundProfile.backgroundState = window.GBackgroundPreviewResult;
    }
    var background = P.backgroundProfile && P.backgroundProfile.backgroundState;
    if (background && background.version >= 2) {
      source(
        "backgroundState",
        "Ведущее фоновое состояние",
        "21 жизненная ситуация в 5 сферах; ресурсные и защитные сигналы рассматриваются отдельно",
      );
      arr(background.families).forEach(function (f) {
        if (!f.situationCount) return;
        var ev = arr(f.evidence).map(function (x) {
          return (
            x.sphere +
            " · " +
            genderText(x.prompt) +
            " → " +
            genderText(x.optionText) +
            (x.role === "secondary" ? " (дополнительный сигнал)" : "")
          );
        });
        var detail =
          (f.description || "Наблюдения в ситуациях.") +
          " " +
          (f.repeatLabel || "");
        if (f.group === "resource" && background.followup) {
          if (background.followup.resourceDuration)
            detail +=
              " Сохранение состояния: " +
              background.followup.resourceDuration +
              ".";
          if (background.followup.resourceTransfer)
            detail +=
              " Перенос в другие сферы: " +
              background.followup.resourceTransfer +
              ".";
        }
        if (
          f.group === "protective" &&
          background.followup &&
          background.followup.protectiveRecovery
        )
          detail +=
            " Возврат к обычному состоянию: " +
            background.followup.protectiveRecovery +
            ".";
        if (
          f.group === "protective" &&
          background.followup &&
          background.followup.protectiveContext
        )
          detail +=
            " Контекстная сверка: " +
            background.followup.protectiveContext +
            ".";
        out.fragments.push({
          domain: f.group === "resource" ? "Ресурсы" : "Фоновое состояние",
          title: f.title,
          detail: detail,
          status: "preliminary",
          source: "backgroundState",
          evidence: ev,
          score: f.share,
        });
      });
      var g = background.groups || {};
      if (
        !arr(g.resource && g.resource.leaders).length &&
        !arr(g.protective && g.protective.leaders).length
      )
        out.unknown.push(
          "В 16 сценах пока не выделился ведущий сигнал. Отдельные ответы сохранены и могут быть сопоставлены с другими исследованиями.",
        );
      var special = background.special || {};
      if ((special.depends || 0) + (special.none || 0) > 0)
        out.unknown.push(
          "В части ситуаций ответ зависел от обстоятельств или ни один вариант не подошел. Эти ответы сохранены отдельно и не распределены по семействам.",
        );
      if (
        background.followup &&
        background.followup.protectiveContext &&
        background.followup.protectiveContext.indexOf(
          "Чаще есть конкретные факты",
        ) === 0
      )
        out.unknown.push(
          "Часть защитных сигналов пользователь связывает с конкретными внешними фактами или ограничениями. Их нельзя автоматически трактовать как внутреннюю ошибку или недостаток адаптации.",
        );
      if (background.coverage && background.coverage.answered < 12)
        out.unknown.push(
          "В исследовании фонового состояния пока мало отвеченных сцен для уверенного сравнения разных сфер.",
        );
      out.unknown.push(
        "Восемь семейств фонового состояния и каталог 19 внутренних настроек — разные уровни модели. Они сопоставляются в общей карте, но не приравниваются друг к другу.",
      );
    }
    if (background && background.version === 1) {
      source(
        "backgroundState",
        "Фоновое состояние",
        "24 ситуации и 8 эмоциональных итогов",
      );
      var BD = window.GIMD || {};
      arr(background.families).forEach(function (f) {
        if (!f.situationCount && !f.aftertaste) return;
        var meta = (BD.FAM && BD.FAM[f.id]) || {},
          ev = arr(f.situations).map(function (id) {
            var q = arr(BD.Q).filter(function (x) {
                return x[0] === id;
              })[0],
              index = background.answers && background.answers[id],
              opt = q && q[3] && q[3][index];
            return q ? q[2] + (opt ? " → " + opt[0] : "") : id;
          });
        arr(f.aftertasteEvidence).forEach(function (x) {
          ev.push("Послевкусие: " + x.text);
        });
        var detail =
          (meta.x || f.description || "Наблюдения в ситуациях.") +
          " " +
          (f.repeatLabel || "");
        if (f.aftertasteLabel) detail += " " + f.aftertasteLabel + ".";
        out.fragments.push({
          domain: "Фоновое состояние",
          title: meta.t || f.title,
          detail: detail,
          source: "backgroundState",
          evidence: ev,
        });
      });
      arr(background.adaptations).forEach(function (a) {
        if (a.situations && a.situations.length)
          out.fragments.push({
            domain: "Адаптация",
            title: a.title,
            detail:
              a.description +
              " Отмечено в " +
              a.situations.length +
              " ситуациях.",
            source: "backgroundState",
          });
      });
      arr(background.resources).forEach(function (r) {
        if (r.weight > 0)
          out.fragments.push({
            domain: "Ресурсы",
            title:
              r.id === "A5"
                ? "Гибкая перестройка"
                : r.id === "A6"
                  ? "Самостоятельное начало"
                  : r.id,
            detail: r.description || (BD.RES || {})[r.id] || "",
            source: "backgroundState",
          });
      });
      if (background.coverage && background.coverage.answered < 12)
        out.unknown.push(
          "Чтобы картина стала полнее, ответь на оставшиеся вопросы о своих состояниях.",
        );
    }
    function source(id, name, detail) {
      out.sources.push({ id: id, name: name, detail: detail || "" });
    }
    if (
      P.innerMechanism &&
      P.innerMechanism.completedAt &&
      P.innerMechanism.result
    ) {
      var imx = P.innerMechanism,
        ir = imx.result,
        md = window.GIM_DATA;
      source(
        "innerMechanism",
        "Лаборатория внутреннего механизма",
        "Десять коротких блоков: триггеры, интерпретации, реакции, адаптация, цикл, потребности, функция, цена, ресурсы и контрпримеры",
      );
      var secNames = {
        triggers: "Триггеры и условия",
        meaning: "Автоматические интерпретации",
        emotion: "Эмоции и телесные сигналы",
        response: "Действия и адаптация",
        cycle: "Поддержание повторяющегося цикла",
        needs: "Потребности",
        function: "Защитная функция привычной реакции",
        cost: "Цена повторения",
        resources: "Действующие ресурсы",
        exceptions: "Исключения и границы гипотезы",
      };
      ((md && md.sections) || []).forEach(function (sec) {
        var ev = sec.items
          .map(function (q) {
            var v = imx.answers && imx.answers[q[0]];
            if (v === undefined) return null;
            var label = (imx.answerLabels && imx.answerLabels[q[0]]) || "";
            return q[1] + " — " + (label || "ответ сохранен");
          })
          .filter(Boolean);
        if (ev.length)
          out.fragments.push({
            domain: "Внутренний механизм",
            title: secNames[sec.id] || sec.title,
            detail:
              ev.length +
              " ответов в блоке. Это самоотчетные сигналы; они не доказывают причинность.",
            status: "preliminary",
            source: "innerMechanism",
            evidence: ev,
          });
      });
      if (ir.families && ir.families.length) {
        var tops = ir.families.slice(0, 4).map(function (x) {
          return x.name + " (" + Math.round((x.score / x.max) * 100) + "%)";
        });
        out.fragments.push({
          domain: "Предварительные повторяющиеся темы",
          title: "Частотные сигналы лаборатории",
          detail:
            tops.join("; ") +
            ". Ресурсные и защитные ответы хранятся отдельно.",
          status: "preliminary",
          source: "innerMechanism",
        });
      }
      var ep = imx.episodes || {};
      if (
        Object.keys(ep).some(function (k) {
          return String(ep[k] || "").trim().length > 0;
        })
      ) {
        var ee = [];
        [
          "event",
          "cue",
          "meaning",
          "feeling",
          "action",
          "result",
          "conclusion",
          "external",
        ].forEach(function (k) {
          if (ep[k]) ee.push(k + ": " + ep[k]);
        });
        out.fragments.push({
          domain: "Нарративный эпизод",
          title: "Один восстановленный эпизод",
          detail:
            "Текст добавлен самим игроком; он не анализируется автоматически.",
          status: "user-authored",
          source: "innerMechanism",
          evidence: ee,
        });
      }
      out.unknown.push(
        "Лаборатория внутреннего механизма показывает самоотчетные связи. Чтобы подтвердить последовательность и понять, что из чего следует, сопоставь ответы с конкретными эпизодами и внешними обстоятельствами; автоматический причинный вывод не делается.",
      );
    }
    if (mag && mag.v === 2) {
      source(
        "mag",
        "Маг",
        "Повторяющийся эмоциональный итог в разных жизненных ситуациях",
      );
    }
    if (fs && fs.v) {
      source(
        "firstSet",
        "Первые настройки",
        "Детские и нынешние стратегии адаптации",
      );
    }
    if (km && km.v) {
      source("km", "Идеальный Кривой Мир", "Текущие фильтры восприятия");
    }
    if (echo) {
      source("echo", "Эхо", "Способы реагирования в ситуациях");
    }
    if (wheel && Array.isArray(wheel.sectors)) {
      source("wheel", "Круг тени и опоры", "Конкретные проявления в 24 ветвях");
    }
    if (mag && mag.v === 2) {
      var D = window.GARCH || {},
        lead = mag.lead,
        phrase = lead && D.phrase && D.phrase[lead],
        ra = lead && D.resA && D.resA[lead],
        answers = mag.answers || {},
        ev = [];
      (D.A || []).forEach(function (q) {
        var code = answers[q.id];
        if (!code || code === "skip") return;
        var opt = arr(q.o).filter(function (o) {
          return o[0] === code;
        })[0];
        ev.push("Маг · " + q.h + ": " + (opt ? opt[1] : code));
      });
      arr(mag.a11).forEach(function (code, i) {
        var opt = arr(D.A11 && D.A11.o).filter(function (o) {
          return o[0] === code;
        })[0];
        ev.push(
          "Маг · эмоциональный итог " + (i + 1) + ": " + (opt ? opt[1] : code),
        );
      });
      var freq = ["Почти никогда", "Редко", "Иногда", "Часто", "Очень часто"];
      if (mag.R != null && freq[mag.R])
        ev.push("Маг · частота похожего чувства: " + freq[mag.R]);
      var detail = lead
        ? (ra && ra.title ? ra.title : phrase || lead) +
          ". Это чувство особенно заметно в тех ситуациях, о которых ты рассказал."
        : "Сейчас на первый план выходят разные чувства в разных обстоятельствах.";
      if (mag.period)
        detail +=
          " Период, о котором ты рассказывал: " +
          {
            P1: "последние 2–3 месяца",
            P2: "последний год",
            P3: "сложный текущий период",
            P4: "период не определен",
          }[mag.period] +
          ".";
      if (mag.R != null && freq[mag.R])
        detail += " Частота по самооценке: " + freq[mag.R].toLowerCase() + ".";
      if (mag.skips != null)
        detail += " Пропущено вопросов: " + mag.skips + ".";
      out.fragments.push({
        domain: "Фоновое состояние",
        title: lead ? phrase || mag.top || lead : "Один фон пока не выделился",
        detail: detail,
        status: lead ? "preliminary" : "unclear",
        source: "mag",
        evidence: ev,
      });
    }
    if (fs && fs.v) {
      var fl = arr(fs.leading),
        names = Object.keys(fs.outcome || {});
      names.forEach(function (n) {
        var r = fs.outcome[n],
          c = fs.child && fs.child[n],
          now = fs.now && fs.now[n];
        out.fragments.push({
          domain: "Адаптация",
          title: n,
          detail:
            r === "kept"
              ? "Этот способ заметен и в детских, и в нынешних ответах."
              : r === "weaker"
                ? "В нынешних ответах он выражен слабее, чем в детских."
                : r === "changed"
                  ? "В ответах заметен переход к другой стратегии."
                  : r === "later"
                    ? "В нынешних ответах способ заметен сильнее, чем в детских."
                    : r === "notwas"
                      ? "В детских ответах отмечено «не было»; сейчас способ не выделился."
                      : r === "few"
                        ? "Этот период пока трудно сравнить с детскими воспоминаниями."
                        : "Устойчивое совпадение не выявлено.",
          status: r,
          child: c,
          now: now,
          source: "firstSet",
        });
      });
      if (fl.length)
        out.fragments.push({
          domain: "Адаптация",
          title: "Сейчас заметнее",
          detail: fl.join(" · "),
          status: fs.status,
          source: "firstSet",
        });
    }
    if (km && km.v) {
      var scales = arr(km.scales),
        lead = arr(km.leadingScales),
        top = scales.filter(function (x) {
          return lead.indexOf(x.id) >= 0;
        });
      if (top.length)
        top.forEach(function (x) {
          out.fragments.push({
            domain: "Картина мира",
            title: x.name,
            detail:
              "В исследовании выделился этот фильтр восприятия (уровень: " +
              (x.level == null ? "не определен" : x.level) +
              ").",
            status: km.status,
            source: "km",
            score: x.score,
          });
        });
      else
        out.fragments.push({
          domain: "Картина мира",
          title: "Выраженный фильтр не выделился",
          detail:
            km.status === "insufficient"
              ? "Ответов пока мало, чтобы увидеть привычный способ восприятия."
              : "В разных ситуациях ты смотришь на происходящее по-разному.",
          status: km.status,
          source: "km",
        });
    }
    var echoCodes = [];
    if (echo) {
      var calc = echo;
      if (
        (!calc.leaders || !calc.leaders.length) &&
        calc.answers &&
        window.GArch &&
        GArch.scoreB
      ) {
        try {
          calc = GArch.scoreB(calc.answers);
        } catch (e) {}
      }
      echoCodes = arr(calc.leaders);
      if (calc.lead && echoCodes.indexOf(calc.lead) < 0)
        echoCodes.push(calc.lead);
      echoCodes.forEach(function (c) {
        out.fragments.push({
          domain: "Реакции",
          title: labelEcho(c),
          detail:
            "В предложенных ситуациях ты чаще выбирал этот способ. Посмотри, где он помогает тебе, а где уже мешает.",
          status: calc.status,
          source: "echo",
          code: c,
        });
      });
      if (!echoCodes.length)
        out.fragments.push({
          domain: "Реакции",
          title: "Один ведущий способ не выделился",
          detail:
            "Ответы показывают разные реакции или пока не дают устойчивого результата.",
          status: calc.status || "unclear",
          source: "echo",
        });
    }
    var wheelSectors = [],
      wheelShadowSectors = [];
    if (wheel && Array.isArray(wheel.sectors)) {
      wheel.sectors.forEach(function (sec) {
        var forms = arr(sec.forms),
          hits = [];
        forms.forEach(function (f) {
          var sh = f.shadow && f.shadow.score,
            sp = f.support && f.support.score,
            n = +f.answered || 0;
          if (n >= 2 && typeof sh === "number" && sh >= 50) {
            hits.push({
              side: "shadow",
              title: f.shadow.title,
              score: sh,
              form: f.id,
            });
            if (wheelShadowSectors.indexOf(sec.id) < 0)
              wheelShadowSectors.push(sec.id);
          }
          if (n >= 2 && typeof sp === "number" && sp >= 50)
            hits.push({
              side: "support",
              title: f.support.title,
              score: sp,
              form: f.id,
            });
          if (
            n >= 2 &&
            typeof sh === "number" &&
            typeof sp === "number" &&
            sh >= 50 &&
            sp >= 50
          ) {
            out.tensions.push({
              title: "Два способа в одной области",
              detail:
                "В ветви «" +
                f.title +
                "» заметны обе стороны. Возможно, способы меняются в зависимости от ситуации; это не ошибка и не взаимоисключающие качества.",
              sources: ["wheel"],
              kind: "context",
            });
          }
        });
        if (hits.length) {
          wheelSectors.push(sec.id);
          hits.forEach(function (h) {
            out.fragments.push({
              domain: "Тень",
              title: h.title,
              detail:
                "Отмечено в " +
                Math.round(h.score) +
                "% отвеченных ситуаций этой ветви. Это доля ответов по конкретной паре, не оценка личности.",
              status: "observed",
              source: "wheel",
              sector: sec.id,
              form: h.form,
              side: h.side,
              score: h.score,
            });
          });
        }
      });
    }
    /* Межмодульные связи. Сопоставляем только тематически близкие сигналы. */
    var sectorToEcho = {
      perf: ["B1"],
      please: ["B2"],
      ctrl: ["B3"],
      detach: ["B4"],
      over: ["B5"],
    };
    wheelShadowSectors.forEach(function (sec) {
      var codes = sectorToEcho[sec] || [];
      codes.forEach(function (c) {
        if (echoCodes.indexOf(c) >= 0) {
          var wName =
            {
              perf: "Перфекционизм",
              please: "Угождение людям",
              ctrl: "Гиперконтроль",
              detach: "Отстранение",
              over: "Чрезмерная отдача",
            }[sec] || sec;
          var wf = [];
          arr(wheel.sectors).forEach(function (s) {
            if (s.id !== sec) return;
            arr(s.forms).forEach(function (f) {
              if (f.shadow && f.shadow.score >= 50 && f.answered >= 2)
                wf.push(f);
            });
          });
          var ev = [];
          var eq = (window.GARCH && GARCH.B) || [];
          if (echo && echo.answers)
            eq.forEach(function (q) {
              var a = echo.answers[q.id];
              if (a === c) {
                var opt = arr(q.o).filter(function (o) {
                  return o[0] === c;
                })[0];
                ev.push(
                  "Эхо · " + (q.h || q.t || q.id) + ": " + (opt ? opt[1] : c),
                );
              }
            });
          wf.forEach(function (f) {
            arr(f.items).forEach(function (it) {
              if (it.choice === "left" || it.choice === "both")
                ev.push("Колесо · " + it.question + " → " + it.label);
            });
          });
          out.links.push({
            title: "Два исследования указывают на близкую тему",
            detail:
              "В разных заданиях повторилась близкая тема: «" +
              labelEcho(c) +
              "» и «" +
              wName +
              "». Возможно, именно здесь находится важная точка для наблюдения и выбора.",
            sources: ["echo", "wheel"],
            evidence: ev,
            kind: "support",
          });
        }
      });
    });
    var fsMap = {
      "Замирание и ожидание": "B7",
      "Контроль и самостоятельное удерживание": "B3",
      "Подстройка и сохранение контакта": "B2",
      "Уход в себя и дистанция": "B4",
    };
    if (fs && fs.v) {
      Object.keys(fsMap).forEach(function (n) {
        var code = fsMap[n],
          r = fs.outcome && fs.outcome[n];
        if (
          r &&
          r !== "few" &&
          r !== "notwas" &&
          echoCodes.indexOf(code) >= 0 &&
          fs.now &&
          fs.now[n] &&
          fs.now[n].answered >= 2 &&
          fs.now[n].mean >= 2
        ) {
          var ev2 = [
            "Первые настройки · сейчас: " +
              n +
              " — среднее " +
              Math.round(fs.now[n].mean * 100) / 100 +
              ", статус: " +
              r,
          ];
          var fd = (window.GTESTS && GTESTS.fs) || {},
            scale = [
              "Никогда или почти никогда",
              "Редко",
              "Иногда",
              "Часто",
              "Почти всегда",
            ];
          arr(fd.child)
            .concat(arr(fd.now))
            .forEach(function (q) {
              if (q.s !== n || !fs.answers || fs.answers[q.id] == null) return;
              var v = fs.answers[q.id],
                period = arr(fd.child).indexOf(q) >= 0 ? "детство" : "сейчас",
                ans =
                  typeof v === "number"
                    ? scale[v] || String(v)
                    : v === "nr"
                      ? "Не помню"
                      : v === "nw"
                        ? "Не было"
                        : String(v);
              ev2.push(
                "Первые настройки · " +
                  period +
                  " · " +
                  (q.t || q.id) +
                  ": " +
                  ans,
              );
            });
          var eq2 = (window.GARCH && GARCH.B) || [];
          if (echo && echo.answers)
            eq2.forEach(function (q) {
              var a = echo.answers[q.id];
              if (a === code) {
                var opt = arr(q.o).filter(function (o) {
                  return o[0] === code;
                })[0];
                ev2.push(
                  "Эхо · " +
                    (q.h || q.t || q.id) +
                    ": " +
                    (opt ? opt[1] : code),
                );
              }
            });
          out.links.push({
            title: "Похожий ход заметен в разных исследованиях",
            detail:
              "Похожий способ проявляется и в воспоминаниях о детстве, и в сегодняшних ситуациях: «" +
              n +
              "» и «" +
              labelEcho(code) +
              "». Посмотри, как он изменился и что тебе подходит теперь.",
            sources: ["firstSet", "echo"],
            evidence: ev2,
            kind: "support",
          });
        }
        if (r === "changed" || r === "weaker") {
          var current = fs.leading && fs.leading.indexOf(n) >= 0;
          if (!current)
            out.tensions.push({
              title: "Изменение между детскими и нынешними ответами",
              detail:
                "В ответах по стратегии «" +
                n +
                "» заметно ослабление или изменение. Это не означает, что прежний способ исчез: разные обстоятельства могут вызывать разные реакции.",
              sources: ["firstSet"],
              kind: "time",
            });
        }
      });
    }
    if (fs && fs.status === "mixed")
      out.tensions.push({
        title: "Нет одной ведущей стратегии",
        detail:
          "В «Первых настройках» несколько стратегий проявились сопоставимо. Картина может зависеть от обстоятельств.",
        sources: ["firstSet"],
        kind: "context",
      });
    if (echo && echo.status === "mixed")
      out.tensions.push({
        title: "Разные реакции в разных ситуациях",
        detail:
          "В «Эхе» не выделился один общий способ. Это может говорить о контекстной изменчивости, а не о противоречии личности.",
        sources: ["echo"],
        kind: "context",
      });
    if (!out.sources.length)
      out.unknown.push(
        "Пройди первые исследования, и в Зале зеркал постепенно начнет складываться твоя карта.",
      );
    else if (out.links.length === 0)
      out.unknown.push(
        "Пока ярче видны отдельные стороны твоего опыта. По мере прохождения исследований между ними могут проявиться новые связи.",
      );
    if (!mag) out.unknown.push("«Маг» еще не доступен.");
    if (!fs) out.unknown.push("«Первые настройки» еще не доступны.");
    if (!km) out.unknown.push("«Идеальный Кривой Мир» еще не доступен.");
    if (!echo) out.unknown.push("«Эхо» еще не доступно.");
    if (!wheel) out.unknown.push("Круг тени и опоры еще не доступно.");
    out.stateModel =
      window.GStateEngine && GStateEngine.evaluate
        ? GStateEngine.evaluate(P)
        : null;
    if (out.stateModel && out.stateModel.coverage.statesWithSignals === 0)
      out.unknown.push(
        "Продолжай исследовать разные стороны своей жизни: некоторые внутренние привычки становятся заметны не сразу.",
      );
    return out;
  }
  function mapSvg(data) {
    var nodes = [
      [
        "СЕБЯ",
        "ПРЕДСТАВЛЕНИЕ О СЕБЕ",
        160,
        43,
        ["backgroundState", "mag", "firstSet", "echo"],
      ],
      ["МИР", "ВОСПРИЯТИЕ МИРА", 260, 105, ["km"]],
      ["ДРУГИЕ", "ОТНОШЕНИЯ И КОНТАКТ", 220, 202, ["echo", "wheel"]],
      ["ВЫБОР", "ЖЕЛАНИЯ И ДЕЙСТВИЯ", 100, 202, ["wheel", "firstSet"]],
      ["ПРАВИЛА", "ПРИВЫЧНЫЕ УСТАНОВКИ", 60, 105, ["firstSet", "km"]],
    ];
    var active = {};
    data.sources.forEach(function (s) {
      active[s.id] = true;
    });
    var paths = nodes
      .map(function (n) {
        return '<path d="M160 124L' + n[2] + " " + n[3] + '" />';
      })
      .join("");
    var circles = nodes
      .map(function (n) {
        var ok = n[4].some(function (id) {
            return !!active[id];
          }),
          cx = n[2],
          cy = n[3];
        return (
          '<circle cx="' +
          cx +
          '" cy="' +
          cy +
          '" r="31" fill="' +
          (ok ? "#49351d" : "#201a14") +
          '" stroke="' +
          (ok ? "#d4a653" : "#66533a") +
          '" stroke-width="1.2" opacity="' +
          (ok ? "1" : ".6") +
          '"/><text x="' +
          cx +
          '" y="' +
          (cy - 2) +
          '" fill="' +
          (ok ? "#ffe8b2" : "#a89a83") +
          '" text-anchor="middle" font-size="10" font-weight="700">' +
          n[0] +
          '</text><text x="' +
          cx +
          '" y="' +
          (cy + 11) +
          '" fill="#c9a46a" text-anchor="middle" font-size="6.5">' +
          n[1] +
          '</text><text x="' +
          cx +
          '" y="' +
          (cy + 22) +
          '" fill="#c9a46a" text-anchor="middle" font-size="8">' +
          (ok ? "проявлено" : "пока нет") +
          "</text>"
        );
      })
      .join("");
    return (
      '<div class="im-map"><svg viewBox="0 0 320 250" role="img" aria-label="Пять зеркал внутреннего мира и связи с центром"><defs><radialGradient id="imGlow"><stop stop-color="#ffe8a3" stop-opacity=".8"/><stop offset="1" stop-color="#c28b37" stop-opacity=".05"/></radialGradient></defs>' +
      '<g stroke="#9f7944" stroke-opacity=".65" stroke-width="1.4">' +
      paths +
      "</g>" +
      circles +
      '<circle cx="160" cy="124" r="43" fill="url(#imGlow)" stroke="#e4bd70" stroke-width="1.5"/><text x="160" y="119" fill="#ffe8b2" text-anchor="middle" font-size="12" font-weight="700">ВНУТРЕННЯЯ</text><text x="160" y="135" fill="#ffe8b2" text-anchor="middle" font-size="12" font-weight="700">АРХИТЕКТУРА</text>' +
      '</svg><div class="im-legend"><span>● Есть данные</span><span>○ Данных пока нет</span></div></div>'
    );
  }
  function sourceName(id) {
    return (
      {
        backgroundState: "Фоновое состояние",
        mag: "Маг",
        firstSet: "Первые настройки",
        km: "Идеальный Кривой Мир",
        echo: "Эхо",
        wheel: "Круг тени и опоры",
      }[id] || id
    );
  }
  function card(x, idx, interactive) {
    var trace =
      arr(x.sources || [x.source])
        .filter(Boolean)
        .map(function (s) {
          return "<p>" + esc(sourceName(s)) + "</p>";
        })
        .join("") +
      arr(x.evidence)
        .map(function (e) {
          return '<p class="im-evidence">' + esc(e) + "</p>";
        })
        .join("");
    return (
      '<article class="dk im-card"><div class="im-card-k">' +
      esc(x.domain || "Отражение") +
      "</div><h3>" +
      esc(x.title) +
      "</h3><p>" +
      esc(x.detail) +
      "</p>" +
      (interactive
        ? '<div class="im-feedback" data-idx="' +
          idx +
          '"><b>Узнаешь это в своем опыте?</b><div class="im-actions"><button data-v="yes">Да, узнаю</button><button data-v="part">Отчасти</button><button data-v="no">Нет, не так</button><button data-v="later">Пока не знаю</button></div></div>'
        : "") +
      "</article>"
    );
  }
  /* Зазеркалье 05.12.2026: пять зеркал по исследованиям коммерческого маршрута, нити между ними и итог. */
  var MH_KM = {
    SR: "Мир иногда кажется местом, где надо быть начеку: что-то может пойти не так.",
    NT: "Когда что-то идет не так, первым делом хочется искать причину в себе.",
    ZS: "Кажется, что хорошее отношение надо заработать: стараться, быть удобн{ым|ой} и полезн{ым|ой}.",
    RZ: "Ты многого ждешь от мира и людей, и когда ожидания не сбываются, внутри гаснет.",
    ZH: "Когда тебя не замечают или поступают несправедливо, это надолго отзывается обидой.",
  };
  var MH_KMLAB = {
    OK: "Спокойная реакция",
    SR: "Тревога и страх",
    NT: "Стыд",
    ZS: "Вина",
    RZ: "Разочарование",
    ZH: "Обида",
  };
  var MH_LINK = {
    ZS: ["love", "good", "approval", "pleasant"],
    SR: ["safety", "chief", "ideal", "busy"],
    NT: ["ideal", "approval", "closed", "pleasant"],
    ZH: ["alone", "good", "closed", "peace"],
    RZ: ["disconnect", "closed", "busy", "alone"],
    TI: ["chief", "safety", "ideal"],
  };
  var MH_INS = {
    SR: [
      "Ты заранее готовишься к тому, что что-то пойдет не так, и тратишь на это силы, которых хватило бы на само дело.",
      "Страх включается раньше события: он просчитывает риски и держит шаг, пока все не станет надежно. Поэтому желанное откладывается «до подходящего момента».",
      "Когда поймаешь себя на том, что прокручиваешь худший вариант, сразу сделай самый маленький шаг, не дожидаясь гарантий.",
    ],
    NT: [
      "Ты оцениваешь себя раньше, чем это успевает сделать кто-то другой, и почти всегда строже.",
      "Любая неудача превращается в вывод о тебе, а не о ситуации. Поэтому проще не показывать и не пробовать, чем рискнуть ошибиться.",
      "Покажи кому-то одну вещь в неидеальном виде и посмотри, что на самом деле произойдет.",
    ],
    ZS: [
      "Ты отдаешь другим больше, чем оставляешь себе, и давно считаешь это нормой.",
      "Пока ты удобн{ый|ая} и полезн{ый|ая}, внутри спокойно. Но твое собственное желание каждый раз встает в конец очереди.",
      "Один раз за день выбери свое или скажи «нет», не объясняя причин.",
    ],
    RZ: [
      "Ты перестаешь вкладываться раньше, чем дело успевает дать результат.",
      "Разочарование бережет от новой боли: если не ждать, не будет обидно. Но вместе с ожиданием уходит и сила на движение.",
      "Выбери одно дело и доведи его до маленького видимого итога, прежде чем решать, стоит ли оно того.",
    ],
    ZH: [
      "Ты ждешь, что тебя заметят и оценят сами, а когда этого не происходит, терпишь вместо того, чтобы сказать.",
      "Терпение кажется безопаснее просьбы. Но то, что не сказано, другие так и не узнают, и вклад остается без ответа.",
      "Скажи прямо одну вещь, которую ты ждешь от другого человека.",
    ],
    TI: [
      "Ты держишь все под контролем, потому что уступить ощущается как проиграть.",
      "Контроль дает чувство силы, но забирает много энергии и закрывает пути, которые ты не {спланировал|спланировала}.",
      "Сегодня в одном деле позволь событиям пойти не по твоему плану и посмотри, что из этого выйдет.",
    ],
  };
  function mhLow(s) {
    s = String(s || "");
    return s.charAt(0).toLowerCase() + s.slice(1);
  }
  function mhArr(x) {
    return Array.isArray(x) ? x : [];
  }
  function hallData(P) {
    var g = genderText,
      M = [],
      T = [],
      mod = function (k) {
        return (
          P[k] || (P.modules && P.modules[k] && P.modules[k].result) || null
        );
      };
    /* 1. Кривой Мир */
    var fs =
        P.firstSet && P.firstSet.framework === "ideal_distorted_world"
          ? P.firstSet
          : null,
      m1 = {
        id: "world",
        icon: "◐",
        title: "Как ты видишь мир",
        src: "Идеальный Кривой Мир",
      };
    if (fs) {
      var sl = mhArr(fs.stateLead),
        ok = +fs.okCount || 0,
        n = +fs.answered || 0;
      m1.lit = true;
      m1.lead = sl;
      m1.key = sl.length
        ? sl
            .map(function (x) {
              return MH_KMLAB[x];
            })
            .join(", ")
        : "Спокойный взгляд";
      m1.strong = sl.length
        ? g(MH_KM[sl[0]] || "")
        : "Ни одно тревожное чувство не выделилось: в целом ты смотришь на мир спокойно.";
      m1.also =
        sl.length > 1
          ? "Рядом звучит и другое: " + mhLow(g(MH_KM[sl[1]] || ""))
          : "";
      m1.support = ok
        ? g(
            "И при этом в " +
              ok +
              " из " +
              n +
              " историй ты {выбрал|выбрала} спокойную реакцию: у тебя уже есть опыт видеть мир безопасным.",
          )
        : "Спокойный взгляд на мир пока только складывается, и путь поможет его укрепить.";
    }
    M.push(m1);
    /* 2. Колесо */
    var wt = mod("wheelTest"),
      sp = wt
        ? mhArr(wt.spheres).filter(function (s) {
            return (
              s.average != null &&
              mhArr(s.ratings).some(function (r) {
                return r > 0;
              })
            );
          })
        : [],
      m2 = {
        id: "wheel",
        icon: "◎",
        title: "Твоя жизнь по сферам",
        src: "Колесо жизни",
      };
    if (sp.length) {
      var all = mhArr(wt.spheres),
        srt = sp.slice().sort(function (a, b) {
          return a.average - b.average;
        }),
        lo = srt[0],
        hi = srt[srt.length - 1],
        nm = function (s) {
          return String(s.name).replace(/\//g, ", ");
        };
      m2.lit = true;
      m2.low = nm(lo);
      m2.key = "Просит сил: " + nm(lo);
      m2.strong = "Больше всего сил сейчас просит сфера «" + nm(lo) + "».";
      var iv = Array.isArray(P.wheel) ? P.wheel : [],
        bd = null;
      all.forEach(function (s, i) {
        if (s.average == null || iv[i] == null) return;
        var d = +iv[i] - s.average;
        if (Math.abs(d) >= 2 && (!bd || Math.abs(d) > Math.abs(bd.d)))
          bd = { s: s, d: d };
      });
      m2.also = bd
        ? bd.d > 0
          ? "Интуитивно сфера «" +
            nm(bd.s) +
            "» казалась крепче, чем показали вопросы."
          : "Сфера «" +
            nm(bd.s) +
            "» после вопросов оказалась крепче, чем казалось на первый взгляд."
        : "Твой первый взгляд на сферы почти совпал с тем, что показали вопросы.";
      var pr = all
        .filter(function (s) {
          return s.attitude === "improve" && s.term === "month";
        })
        .map(nm);
      m2.prio = pr[0] || m2.low;
      m2.support =
        "Крепче всего держится «" +
        nm(hi) +
        "»: это твой ресурс, на него можно опираться." +
        (pr.length
          ? " Ближайший месяц ты хочешь уделить сфере «" +
            pr.slice(0, 2).join("» и «") +
            "»."
          : "");
    }
    M.push(m2);
    /* 3. Диалог */
    var d = mod("dialog"),
      m3 = {
        id: "choice",
        icon: "⚖",
        title: "Кто сейчас выбирает",
        src: "Диалог Эго и Самости",
      };
    if (d && (+d.ego || +d.self)) {
      var e = +d.ego || 0,
        s = +d.self || 0,
        t = e + s;
      m3.lit = true;
      m3.ego = e > s;
      m3.key =
        s > e
          ? "Чаще выбирает Самость"
          : e > s
            ? "Чаще выбирает привычка"
            : "Поровну";
      m3.strong =
        s > e
          ? g(
              "В большинстве ситуаций ты {выбирал|выбирала} из своего настоящего желания, а не по привычке.",
            )
          : e > s
            ? "Пока чаще выбирает привычка: так, как принято, безопасно или удобно другим."
            : "Привычка и собственное желание пока звучат в тебе почти поровну.";
      m3.also =
        "Эго здесь не враг: оно защищает и помогает не рисковать. Самость знает, чего ты хочешь на самом деле.";
      m3.support = s
        ? g(
            "В " +
              s +
              " из " +
              t +
              " ситуаций ты уже {выбрал|выбрала} по-своему: это и есть голос Самости, и его можно делать громче.",
          )
        : "Голос Самости пока тихий, и путь поможет его услышать.";
    }
    M.push(m3);
    /* 4. Фоновое состояние */
    var bp = mod("backgroundProfile"),
      bs = bp && bp.backgroundState,
      PR = (window.GBGS16 && GBGS16.PROFILES) || {},
      m4 = {
        id: "state",
        icon: "✦",
        title: "Твое внутреннее состояние",
        src: "Ведущее фоновое состояние",
      };
    if (bs && bs.groups) {
      var pg = bs.groups.protective || {},
        fam = mhArr(pg.families)
          .filter(function (f) {
            return f.points > 0 && PR[f.id];
          })
          .sort(function (a, b) {
            return b.points - a.points;
          }),
        ld = mhArr(pg.leaders).filter(function (x) {
          return PR[x];
        });
      if (!ld.length && fam[0]) ld = [fam[0].id];
      if (ld.length) {
        var L = PR[ld[0]],
          rest = fam
            .filter(function (f) {
              return ld.indexOf(f.id) < 0;
            })
            .slice(0, 2);
        m4.lit = true;
        m4.lead = ld[0];
        m4.title2 = g(L.title);
        m4.key = "«" + g(L.title) + "»";
        m4.strong =
          "Чаще всего ты приходишь в состояние «" +
          g(L.title) +
          "». " +
          g(L.summary || "");
        m4.also = rest.length
          ? "Иногда к нему ведут и другие состояния: «" +
            rest
              .map(function (f) {
                return g(PR[f.id].title);
              })
              .join("» и «") +
            "»."
          : "";
        var rg = bs.groups.resource || {},
          rf =
            mhArr(rg.leaders)[0] ||
            (
              mhArr(rg.families)
                .filter(function (f) {
                  return f.points > 0;
                })
                .sort(function (a, b) {
                  return b.points - a.points;
                })[0] || {}
            ).id;
        m4.support =
          rf && PR[rf]
            ? "Твоя опора: «" +
              g(PR[rf].title) +
              "». " +
              g(PR[rf].summary || "")
            : "Опорные состояния у тебя тоже есть, и путь поможет их укрепить.";
        m4.res = rf && PR[rf] ? g(PR[rf].title) : "";
      }
    }
    M.push(m4);
    /* 5. Тень и опора */
    var bw =
        mod("betrayWheel") || (P.betray && P.betray.sectors ? P.betray : null),
      TX = (window.GBW && GBW.TX) || {},
      gf = function (x) {
        return g(x);
      },
      m5 = {
        id: "shadow",
        icon: "☯",
        title: "Тень и опора",
        src: "Круг тени и опоры",
      };
    if (bw && mhArr(bw.sectors).length) {
      var bad = [],
        good = [];
      bw.sectors.forEach(function (sc) {
        mhArr(sc.forms).forEach(function (f) {
          var t = TX[f.id];
          if (!t || !f.answered) return;
          if (f.shadow.score >= 50)
            bad.push({ id: f.id, v: f.shadow.score, t: t });
          if (f.support.score >= 50)
            good.push({
              id: f.id,
              v: f.support.score,
              t: t,
              title: f.support.title,
            });
        });
      });
      bad.sort(function (a, b) {
        return b.v - a.v;
      });
      good.sort(function (a, b) {
        return b.v - a.v;
      });
      m5.lit = true;
      m5.bad = bad;
      m5.good = good;
      m5.key = good.length
        ? "Опора: " + mhLow(good[0].title)
        : "Опоры складываются";
      m5.strong = bad.length
        ? gf(bad[0].t[0])
        : "Мест, где ты привычно отодвигаешь себя, почти нет.";
      m5.also =
        bad.length > 1 ? "Похоже звучит и это: " + mhLow(gf(bad[1].t[0])) : "";
      m5.support = good.length
        ? gf(good[0].t[1]) + (good[1] ? " " + gf(good[1].t[1]) : "")
        : "Опоры пока только складываются, и путь поможет их укрепить.";
      m5.step = bad.length ? bad[0].t[2] : "";
    }
    M.push(m5);
    /* Нити */
    if (m1.lit && m4.lit) {
      var com = mhArr(m1.lead).filter(function (x) {
        return (
          x === m4.lead ||
          (bs.groups.protective.families || []).some(function (f) {
            return f.id === x && f.points > 0;
          })
        );
      })[0];
      if (com)
        T.push({
          a: 0,
          b: 3,
          title: "Детство и сегодня",
          text:
            "Чувство «" +
            MH_KMLAB[com].toLowerCase() +
            "» из детских историй и сегодня звучит внутри, в состоянии «" +
            g(PR[com].title) +
            "». Это одна нить: старая настройка когда-то помогала тебе защищаться и до сих пор включается сама.",
        });
    }
    if (m4.lit && m5.lit && m5.bad.length) {
      var hit = m5.bad.filter(function (b) {
        return mhArr(MH_LINK[m4.lead]).indexOf(b.id) >= 0;
      })[0];
      if (hit)
        T.push({
          a: 3,
          b: 4,
          title: "Состояние и поступки",
          text:
            "Состояние «" +
            m4.title2 +
            "» видно и в поступках: " +
            mhLow(g(hit.t[0])),
        });
    }
    if (m3.lit && m5.lit) {
      if (m3.ego && m5.step)
        T.push({
          a: 2,
          b: 4,
          title: "Где решает привычка",
          text:
            "Там, где выбирает привычка, ты чаще отодвигаешь себя. Каждый выбор «по-своему» укрепляет опору, например: " +
            g(m5.step) +
            ".",
        });
      else if (!m3.ego && m5.good.length)
        T.push({
          a: 2,
          b: 4,
          title: "Голос Самости",
          text:
            "Твоя Самость уже часто выбирает сама, и в Круге это видно как опора: " +
            mhLow(g(m5.good[0].t[1])),
        });
    }
    if (m2.lit && m4.lit)
      T.push({
        a: 1,
        b: 3,
        title: "Куда уходят силы",
        text:
          "Сфера «" +
          m2.low +
          "» сейчас просит больше всего сил. Посмотри, не там ли чаще всего включается «" +
          m4.title2 +
          "»: так внутреннее состояние может забирать энергию.",
      });
    /* Точка прозрения */
    var R = null,
      dirs = mhArr(P.tracker && P.tracker.directions),
      wish = (dirs[0] && dirs[0].text) || "",
      ldr = m4.lit ? m4.lead : m1.lit && mhArr(m1.lead)[0];
    if (ldr && MH_INS[ldr]) {
      var I = MH_INS[ldr];
      R = { h: g(I[0]), w: g(I[1]), n: g(I[2]) };
      if (m1.lit && m4.lit && mhArr(m1.lead).indexOf(m4.lead) >= 0)
        R.w +=
          " Эта настройка с тобой давно: она звучала уже в историях из детства.";
    } else if (m5.lit && m5.bad.length)
      R = {
        h: g(m5.bad[0].t[0]),
        w: "Так привычка защищает тебя от неудобства, но каждый раз отодвигает твое собственное желание.",
        n: m5.step
          ? g(m5.step) + "."
          : "Заметь один такой момент сегодня и выбери себя.",
      };
    else if (m3.lit)
      R = {
        h: m3.strong,
        w: m3.also,
        n: "В следующий раз, когда будешь выбирать, спроси себя: чего хочу я сам{|а}?",
      };
    if (R) {
      R.n = g(R.n);
      if (wish) R.n += " Начни с желания «" + wish + "».";
      if (m2.lit)
        R.n += " Первые перемены ты увидишь в сфере «" + m2.prio + "».";
    }
    /* Итог */
    var sum = [];
    if (m4.lit)
      sum.push("Сейчас в тебе сильнее всего звучит «" + m4.title2 + "».");
    if (m4.res) sum.push("Опора, на которую можно встать: «" + m4.res + "».");
    else if (m5.lit && m5.good.length)
      sum.push(
        "Опора, на которую можно встать: " + mhLow(m5.good[0].title) + ".",
      );
    if (m5.step) sum.push("С чего можно начать: " + g(m5.step) + ".");
    if (m2.lit)
      sum.push(
        "А сфера «" +
          m2.prio +
          "» станет местом, где ты увидишь первые перемены.",
      );
    return {
      reveal: R,
      mirrors: M,
      threads: T,
      summary:
        sum.join(" ") ||
        "Когда ты пройдешь исследования, здесь сложится твоя общая картина.",
    };
  }
  function p0Rows(P) {
    var NM = {
      s: "Реактивный",
      n: "Наблюдательный",
      str: "Созидательный",
      z: "Переходный",
    };
    var fire = (P.res || []).join(", ");
    if (!fire) {
      var N = {
          act: "Действие",
          obs: "Наблюдение",
          cre: "Созидание",
          sup: "Опора на других",
        },
        k = P.pocherk,
        a = [];
      if (k && k.doneAt) {
        if (k.lead && N[k.lead]) a.push(N[k.lead]);
        if (k.second && N[k.second] && k.second !== k.lead) a.push(N[k.second]);
        if (!a.length && Array.isArray(k.leads))
          k.leads.forEach(function (x) {
            if (N[x]) a.push(N[x]);
          });
      }
      fire = a.join(", ");
    }
    var RD = {
        s: [
          "Тропа молний",
          "Путь быстрых возможностей: здесь важно не упустить момент.",
        ],
        n: [
          "Туманная долина",
          "Путь постепенных открытий: здесь важно замечать знаки и не торопить события.",
        ],
        str: [
          "Горный перевал",
          "Путь вверх: здесь ты прокладываешь собственный маршрут, не повторяя чужих.",
        ],
        z: [
          "Река попутчиков",
          "Путь через встречи: новые возможности приходят вместе с людьми рядом.",
        ],
      },
      ST = {
        s: "Ты решаешь быстро и по ситуации: ловишь момент и действуешь, пока возможность открыта.",
        n: "Ты сначала присматриваешься: собираешь знаки и сведения и решаешь, когда картина становится ясной.",
        str: "Ты решаешь, исходя из того, что хочешь построить: выбираешь направление по-своему и создаешь новое, а не повторяешь чужое.",
        z: "Ты решаешь вместе с другими: советуешься, опираешься на людей рядом и уточняешь путь по ходу.",
      },
      rd = RD[P.mapStyle];
    var res = (P.res || []).join(", ");
    return [
      ["🌉", "Выбранная дорога", rd ? rd[0] : "", rd ? rd[1] : ""],
      [
        "🧭",
        "Стратегия выбора",
        NM[P.handTop],
        ST[P.handTop] || "Так ты чаще всего принимаешь решения.",
      ],
      ["🔥", "Что дает тебе силы", res, "Здесь ты берешь энергию для пути."],
    ].filter(function (x) {
      return x[2];
    });
  }
  function p0Html(H) {
    var esc = function (s) {
      return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
      });
    };
    var r = H.p0 || [];
    if (!r.length) return "";
    return (
      '<h2 class="mh-ph">Точка 0</h2>' +
      r
        .map(function (x) {
          return (
            '<div class="dk mh-b mh-row"><span class="mh-ic">' +
            x[0] +
            '</span><span class="mh-tx"><b>' +
            esc(x[1]) +
            ": " +
            esc(x[2]) +
            "</b><small>" +
            esc(x[3]) +
            "</small></span></div>"
          );
        })
        .join("") +
      '<h2 class="mh-ph">Точка А</h2>'
    );
  }
  function hallHtml(H, open) {
    var esc = function (s) {
      return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
      });
    };
    var pane = function (m) {
      if (!m) return "";
      if (!m.lit)
        return (
          '<div class="dk mh-pane"><h2>' +
          esc(m.title) +
          "</h2><p>Это зеркало откроется, когда ты пройдешь «" +
          esc(m.src) +
          "».</p></div>"
        );
      return (
        '<div class="dk mh-pane"><div class="mh-src">' +
        esc(m.src) +
        "</div><h2>" +
        esc(m.title) +
        '</h2><p class="mh-strong">' +
        esc(m.strong) +
        "</p>" +
        (m.also ? "<p>" + esc(m.also) + "</p>" : "") +
        '<div class="mh-sup"><b>Твоя опора</b><p>' +
        esc(m.support) +
        "</p></div></div>"
      );
    };
    var cur = null,
      menu = H.mirrors
        .map(function (m) {
          if (!m.lit)
            return (
              '<div class="dk mh-card mh-card-off"><div class="mh-card-h"><span class="mh-ic">' +
              m.icon +
              '</span><span class="mh-tx"><b>' +
              esc(m.title) +
              "</b><small>Откроется после «" +
              esc(m.src) +
              "»</small></span></div></div>"
            );
          return (
            '<div class="dk mh-card"><div class="mh-card-h"><span class="mh-ic">' +
            m.icon +
            '</span><span class="mh-tx"><b>' +
            esc(m.title) +
            "</b><small>" +
            esc(m.src) +
            '</small></span></div><p class="mh-strong">' +
            esc(m.strong) +
            '</p><details class="mh-more"><summary><span>Подробнее и твоя опора</span><span class="mh-arr" aria-hidden="true">▾</span></summary>' +
            (m.also ? "<p>" + esc(m.also) + "</p>" : "") +
            '<div class="mh-sup"><b>Твоя опора</b><p>' +
            esc(m.support) +
            "</p></div></details></div>"
          );
        })
        .join("");
    var th = H.threads.length
      ? '<section class="mh-threads"><h2>Нити между зеркалами</h2>' +
        H.threads
          .map(function (t) {
            return (
              '<div class="dk mh-th"><div class="mh-th-l"><span>' +
              esc(H.mirrors[t.a].title) +
              "</span><i></i><span>" +
              esc(H.mirrors[t.b].title) +
              "</span></div><b>" +
              esc(t.title) +
              "</b><p>" +
              esc(t.text) +
              "</p></div>"
            );
          })
          .join("") +
        "</section>"
      : "";
    var rv = H.reveal
      ? '<section class="dk mh-rev"><div class="mh-rev-k">Точка прозрения</div><h2>' +
        esc(H.reveal.h) +
        '</h2><div class="mh-rev-b"><b>Как это работает</b><p>' +
        esc(H.reveal.w) +
        '</p></div><div class="mh-rev-b"><b>Твой шаг</b><p>' +
        esc(H.reveal.n) +
        "</p></div></section>"
      : "";
    return (
      '<span class="tag">Зазеркалье</span><h1>Зазеркалье</h1>' +
      rv +
      p0Html(H) +
      '<section class="mh-cards"><h2>Что показали зеркала</h2><p class="mh-hint">Каждое зеркало показало одну сторону тебя.</p>' +
      menu +
      "</section>" +
      th +
      '<section class="dk mh-sum"><h2>Главное, что показало Зазеркалье</h2><p>' +
      esc(H.summary) +
      '</p></section><button class="next" id="imGo">Дальше по пути</button><button type="button" class="im-diary" id="imFinish">Сохранить в дневник</button>'
    );
  }
  function hallStatic(H) {
    var esc = function (s) {
      return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
      });
    };
    return (
      '<span class="tag">Зазеркалье</span><h1>Твое Зазеркалье</h1><p class="im-saved">Картина сохранена в дневнике.</p>' +
      (H.reveal
        ? '<section class="dk mh-rev"><div class="mh-rev-k">Точка прозрения</div><h2>' +
          esc(H.reveal.h) +
          '</h2><div class="mh-rev-b"><b>Как это работает</b><p>' +
          esc(H.reveal.w) +
          '</p></div><div class="mh-rev-b"><b>Твой шаг</b><p>' +
          esc(H.reveal.n) +
          "</p></div></section>"
        : "") +
      p0Html(H) +
      H.mirrors
        .filter(function (m) {
          return m.lit;
        })
        .map(function (m) {
          return (
            '<div class="dk mh-pane" style="margin:12px 0;text-align:left"><div class="mh-src">' +
            m.icon +
            " " +
            esc(m.src) +
            "</div><h2>" +
            esc(m.title) +
            '</h2><p class="mh-strong">' +
            esc(m.strong) +
            "</p>" +
            (m.also ? "<p>" + esc(m.also) + "</p>" : "") +
            '<div class="mh-sup"><b>Твоя опора</b><p>' +
            esc(m.support) +
            "</p></div></div>"
          );
        })
        .join("") +
      '<section class="dk mh-sum"><h2>Главное</h2><p>' +
      esc(H.summary) +
      "</p></section>"
    );
  }
  function hallCss() {
    if (document.getElementById("mh-css")) return;
    var s = document.createElement("style");
    s.id = "mh-css";
    s.textContent =
      ".mh-hint{color:#e9d9b8!important;font-size:17px;line-height:1.5}.mh-grid{display:grid;grid-template-columns:1fr;gap:14px;margin:16px 0;text-align:left}.mh-side{display:none}" +
      ".mh-b{display:flex;align-items:center;gap:14px;width:100%;margin:0 0 10px;padding:14px 16px;border:1px solid #8a6a38;border-radius:16px;background:linear-gradient(135deg,#33261a,#16110c);color:#f6e8cc!important;text-align:left;cursor:pointer;box-shadow:0 0 0 rgba(246,199,104,0);transition:.2s}" +
      ".mh-arr{margin-left:auto;flex:0 0 32px;width:32px;height:32px;border-radius:50%;display:inline-grid;place-items:center;background:linear-gradient(180deg,#f6c768,#d98a2b);color:#2a1606!important;font:800 17px/1 Manrope,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.35);transition:transform .2s}.mh-arr-i{display:inline-grid;width:24px;height:24px;flex:none;font-size:13px;vertical-align:middle;margin:0 2px}.mh-b.on .mh-arr{transform:rotate(180deg)}@media(min-width:760px){.mh-b .mh-arr{transform:rotate(-90deg)}.mh-b.on .mh-arr{transform:rotate(-90deg) scale(1.15)}}.mh-cards{margin:20px 0;text-align:left}.mh-cards h2{color:#ffe2a3!important;font-size:21px;text-align:center}.mh-card{margin:12px 0;padding:16px;border-radius:16px;background:linear-gradient(160deg,#2b2016,#120e0a);border:1px solid #8a6a38;color:#f3e6cc!important;font-size:17px;line-height:1.55}.mh-card-off{opacity:.7!important}.mh-card-h{display:flex;align-items:center;gap:12px;margin-bottom:8px}.mh-card-h .mh-tx b{display:block;color:#fff1d6!important;font-size:18px}.mh-card-h .mh-tx small{display:block;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#f0c879!important}.mh-card .mh-strong{margin:0 0 8px;color:#f6e8cc!important;font-weight:600}.mh-more summary{list-style:none;display:flex;align-items:center;justify-content:space-between;gap:10px;cursor:pointer;padding:8px 0 0;border-top:1px solid rgba(201,164,106,.35);color:#f0c879!important;font:700 15px Manrope,sans-serif}.mh-more summary::-webkit-details-marker{display:none}.mh-more[open] .mh-arr{transform:rotate(180deg)}.mh-more p{margin:10px 0 0}.mh-more .mh-sup{margin-top:10px}.mh-b.on{border-color:#f6c768;background:linear-gradient(135deg,#4a3519,#1d150d);box-shadow:0 0 22px rgba(246,199,104,.35)}.mh-b.off{opacity:1;border-color:#5e4a30}.mh-b.off .mh-tx b{color:#e9d9b8!important}.mh-b.off .mh-tx small{color:#c9b48c!important}" +
      ".mh-ic{flex:0 0 46px;height:46px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:22px;color:#1d140a!important;background:radial-gradient(circle at 35% 30%,#ffe7a8,#d98a2b);box-shadow:0 0 14px rgba(246,199,104,.55)}.mh-b.off .mh-ic{background:#5a4a35;box-shadow:none;color:#f0dcb4!important}" +
      ".mh-tx b{display:block;font:700 17px/1.3 Manrope,system-ui,sans-serif;color:#fff1d6!important}.mh-tx small{display:block;margin-top:3px;font-size:15px;line-height:1.35;color:#f0c879!important}" +
      ".mh-pane{padding:18px;border:1px solid #f6c768;border-radius:18px;background:linear-gradient(160deg,#2b2016,#120e0a);color:#f3e6cc!important;font-size:17px;line-height:1.55}.mh-pane p,.mh-pane div,.mh-pane span,.mh-th p,.mh-sum p,.mh-sum div{color:inherit!important}.mh-inl .mh-pane{margin:-2px 0 14px}" +
      ".mh-pane h2{margin:4px 0 10px;font-size:21px;color:#ffe2a3!important}.mh-src{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#cfa560!important}.mh-strong{font-size:18px;color:#fff3dc!important}.mh-sup{margin-top:14px;padding:12px 14px;border-radius:14px;background:rgba(120,185,149,.14);border:1px solid rgba(120,185,149,.5)}.mh-sup b{color:#a9e0bd!important;font-size:14px;letter-spacing:.08em;text-transform:uppercase}.mh-sup p{margin:6px 0 0}" +
      ".mh-threads,.mh-sum{margin:20px 0;text-align:left}.mh-threads h2,.mh-sum h2{color:#ffe2a3!important;font-size:21px;text-align:center}.mh-th{margin:12px 0;padding:16px;border-radius:16px;background:linear-gradient(160deg,#2b2016,#120e0a);border:1px solid #8a6a38;color:#f3e6cc!important;font-size:17px;line-height:1.55}" +
      ".mh-th-l{display:flex;align-items:center;gap:8px;margin-bottom:8px;font-size:13px;color:#f0c879!important;text-transform:uppercase;letter-spacing:.06em}.mh-th-l i{flex:1;height:2px;min-width:24px;background:linear-gradient(90deg,#f6c768,#d98a2b);box-shadow:0 0 8px #f6c768}.mh-th b{display:block;color:#fff1d6!important;font-size:18px;margin-bottom:4px}.mh-th p{margin:0}" +
      ".im-diary{display:block;width:100%;margin:12px 0 0;min-height:50px;border:2px solid #d98a2b;border-radius:999px;background:transparent;color:#7a4512;font:700 17px Manrope,system-ui,sans-serif;cursor:pointer}.mh-rev{position:relative;margin:14px 0 20px;padding:26px 20px 20px;border-radius:22px;border:2px solid #f6c768;background:radial-gradient(ellipse at 50% 0,rgba(246,199,104,.32),transparent 65%),linear-gradient(160deg,#2b2016,#0f0b07);color:#f3e6cc;text-align:center;box-shadow:0 0 34px rgba(246,199,104,.35);animation:mhRev 1.4s ease-out both}.mh-rev-k{font-size:13px;letter-spacing:.22em;text-transform:uppercase;color:#f0c879!important}.mh-rev h2{margin:12px 0 16px;font:700 23px/1.35 Manrope,system-ui,sans-serif;color:#fff1d6!important;text-shadow:0 0 18px rgba(246,199,104,.45)}.mh-rev-b{margin-top:12px;padding:12px 14px;border-radius:14px;background:rgba(246,199,104,.08);border:1px solid rgba(246,199,104,.35);text-align:left}.mh-rev-b b{display:block;font-size:13px;letter-spacing:.1em;text-transform:uppercase;color:#f0c879!important}.mh-rev-b p{margin:6px 0 0;font-size:17px;line-height:1.5}@keyframes mhRev{0%{opacity:0;transform:scale(.94);filter:blur(6px)}60%{opacity:1;filter:blur(0)}100%{transform:none}}.mh-sum{padding:18px;border-radius:18px;border:2px solid #f6c768;background:radial-gradient(circle at 50% 0,rgba(246,199,104,.2),transparent 70%),#171009;color:#fff3dc!important;font-size:18px;line-height:1.6;box-shadow:0 0 26px rgba(246,199,104,.25)}" +
      ".mh-ph{margin:22px 0 8px;font:700 22px Cormorant Garamond,serif;color:#ffe2a3!important;text-align:center}.mh-row{cursor:default}.mh-row .mh-tx b{white-space:normal}" +
      "@media(min-width:760px){.mh-grid{grid-template-columns:300px 1fr;align-items:start}.mh-side{display:block;position:sticky;top:12px}.mh-inl{display:none}}";
    document.head.appendChild(s);
  }
  function mount(box) {
    var G = window.GTests;
    if (!G) return;
    G.css();
    var preview = G.preview,
      retake = G.retakeMode,
      P = G.load(),
      data = collect(P),
      feedback = {},
      scene = 0,
      H = hallData(P);
    H.p0 = p0Rows(P);
    var open = Math.max(
      0,
      H.mirrors.findIndex(function (m) {
        return m.lit;
      }),
    );
    var existing = P.backgroundProfile;
    function intro() {
      return (
        '<span class="tag">Зазеркалье</span><div class="dk im-scene"><div class="im-halo"><img class="im-elder-img" src="img/mirror_hall.jpg" alt="Зазеркалье"></div><div class="im-quote">«В каждом из нас живет несколько субличностей: одна старается, другая защищается, третья ищет опору. Каждое зеркало показало тебе одну из них. Здесь они сложатся в целую картину».</div></div><h1>Зазеркалье</h1><p>' +
        genderText("Ты уже {прошел|прошла} несколько исследований.") +
        ' Сейчас не нужно отвечать на новый длинный тест. Мы соберем то, что уже проявилось, увидим знакомые тебе способы думать, чувствовать и действовать — и найдем точки, с которых можно начать перемены.</p><p class="im-muted">Каждое отражение складывается из твоих ответов и выборов на протяжении пути.</p><button class="next" id="imNext">Войти в Зазеркалье</button>'
      );
    }
    function sceneHtml() {
      var html = "";
      if (scene === 0) html = intro();
      else {
        hallCss();
        return hallHtml(H, open);
      }
      if (scene === 1) {
        html =
          '<div class="im-stage"><div class="im-eyebrow">Первое отражение</div><h1>Пять сторон внутреннего мира</h1>' +
          mapSvg(data) +
          "<p>Пять зеркал собирают разные стороны твоей жизни: отношение к себе, восприятие мира, отношения, выбор и привычные правила.</p>";
        var groups = [
          "Фоновое состояние",
          "Адаптация",
          "Картина мира",
          "Реакции",
          "Тень",
        ];
        groups.forEach(function (g) {
          var a = data.fragments.filter(function (x) {
            return x.domain === g;
          });
          if (a.length)
            html +=
              '<section class="im-group"><h2>' +
              esc(g) +
              "</h2>" +
              a
                .map(function (x) {
                  return card(x, -1, false);
                })
                .join("") +
              "</section>";
        });
        if (data.stateModel) {
          var active = data.stateModel.states.filter(function (x) {
            return x.status !== "unassessed";
          });
          html +=
            '<section class="im-group"><h2>Твои внутренние настройки</h2><p>Здесь собраны внутренние привычки и способы реагирования, которые уже проявились в твоих ответах. Посмотри, какие из них помогают тебе, а какие хочется перенастроить.</p>';
          if (active.length)
            html += active
              .map(function (x) {
                var count = x.layersConfirmed.length,
                  goal =
                    data.stateModel.stateGoals &&
                    data.stateModel.stateGoals[x.id],
                  selector =
                    x.signals.CH.length >= 2 && !x.needsDiscriminator.length
                      ? '<p>Как ты хочешь обращаться с этой стратегией?</p><div class="im-actions">' +
                        [
                          ["Ослабить", "Ослабить"],
                          ["Усилить", "Усилить"],
                          ["Оставить", "Оставить как есть"],
                          [
                            "Не знаю",
                            genderText("Пока не {определился|определилась}"),
                          ],
                        ]
                          .map(function (o) {
                            return (
                              '<button class="' +
                              (goal === o[0] ? "selected" : "") +
                              '" data-state-goal="' +
                              esc(x.id) +
                              '" data-goal="' +
                              esc(o[0]) +
                              '">' +
                              esc(o[1]) +
                              "</button>"
                            );
                          })
                          .join("") +
                        "</div>"
                      : "";
                return (
                  '<article class="dk im-card"><div class="im-card-k">' +
                  esc(x.valence) +
                  "</div><h3>" +
                  esc(x.name) +
                  "</h3><p>" +
                  esc(x.stance) +
                  "</p>" +
                  selector +
                  "</article>"
                );
              })
              .join("");
          else
            html +=
              "<p>Пока нет прямых совпадений. Каталог сохранен, но выводы не подменяются догадками.</p>";
          if (data.stateModel.families.length) {
            html +=
              '<section class="im-group"><h2>Посмотри на ситуацию с другой стороны</h2><p>Иногда похожее поведение возникает по разным причинам. Выбери то объяснение, которое ближе к твоему опыту.</p>';
            html += data.stateModel.families
              .map(function (f) {
                return (
                  '<article class="dk im-card"><div class="im-card-k">' +
                  esc(f.states.join(" / ")) +
                  "</div><h3>" +
                  esc(f.question) +
                  "</h3>" +
                  '<div class="im-actions">' +
                  f.choices
                    .map(function (c) {
                      return (
                        '<button class="' +
                        (f.answer === c.state ? "selected" : "") +
                        '" data-discriminator="' +
                        esc(f.id) +
                        '" data-state="' +
                        esc(c.state) +
                        '">' +
                        esc(c.label) +
                        "</button>"
                      );
                    })
                    .join("") +
                  '<button class="' +
                  (!f.answer ? "selected" : "") +
                  '" data-discriminator="' +
                  esc(f.id) +
                  '" data-state="skip">Не могу определить</button></div>' +
                  (f.resolved
                    ? '<p class="im-muted">Уточнение учтено. Его можно изменить.</p>'
                    : '<p class="im-muted">Пока обе версии остаются открытыми.</p>') +
                  "</article>"
                );
              })
              .join("");
            html += "</section>";
          }
          if (active.length) {
            var falsifierAnswers = data.stateModel.falsifierAnswers || {},
              falsifierHtml = "";
            active.forEach(function (state) {
              var questions = GStateEngine.falsifiers(state.id);
              if (!questions.length) return;
              falsifierHtml +=
                '<article class="dk im-card"><div class="im-card-k">Еще один взгляд · ' +
                esc(state.name) +
                "</div>";
              questions.forEach(function (q, index) {
                var key = state.id + "::" + q.question,
                  answer = falsifierAnswers[key];
                falsifierHtml +=
                  "<p>" +
                  esc(q.question) +
                  '</p><div class="im-actions">' +
                  [
                    ["yes", "Да, такой пример есть"],
                    ["no", "Не вспоминаю такого"],
                    ["skip", "Пока не могу сказать"],
                  ]
                    .map(function (o) {
                      var v =
                        o[0] === "yes" ? true : o[0] === "no" ? false : null;
                      return (
                        '<button class="' +
                        (answer === v ? "selected" : "") +
                        '" data-falsifier-state="' +
                        esc(state.id) +
                        '" data-falsifier-index="' +
                        index +
                        '" data-falsifier-value="' +
                        o[0] +
                        '">' +
                        o[1] +
                        "</button>"
                      );
                    })
                    .join("") +
                  "</div>";
              });
              falsifierHtml += "</article>";
            });
            if (falsifierHtml)
              html +=
                '<section class="im-group"><h2>А когда бывает иначе?</h2><p>Вспомни ситуации, в которых ты поступал иначе. Они помогут увидеть, что именно меняется в зависимости от обстоятельств. Любой вопрос можно пропустить.</p>' +
                falsifierHtml +
                "</section>";
          }
          if (data.stateModel.context) {
            var cx = data.stateModel.context;
            html += '<section class="im-group"><h2>Другие слои картины</h2>';
            if (cx.reactionStrategy) {
              var rp = cx.reactionStrategy.pattern;
              html +=
                '<article class="dk im-card"><div class="im-card-k">Твой способ реагирования</div><h3>' +
                esc(cx.reactionStrategy.label) +
                "</h3><p>Посмотри, что запускает эту реакцию, что она дает и какую цену иногда приходится за нее платить.</p>" +
                (rp
                  ? "<p><b>Триггер:</b> " +
                    esc(rp.trigger) +
                    "</p><p><b>Автоматическая реакция:</b> " +
                    esc(rp.reaction) +
                    "</p><p><b>Скрытое правило:</b> «" +
                    esc(rp.rule) +
                    "»</p><p><b>Что дает:</b> " +
                    esc(rp.benefit) +
                    "</p><p><b>Цена:</b> " +
                    esc(rp.cost) +
                    "</p><p><b>Новая настройка:</b> " +
                    esc(rp.newSetting) +
                    "</p>"
                  : "") +
                (cx.reactionStrategy.secondary.length
                  ? "<p>Другие заметные стратегии: " +
                    esc(cx.reactionStrategy.secondary.join(", ")) +
                    "</p>"
                  : "") +
                "</article>";
            }

            if (cx.mageFinal && cx.mageFinal.length)
              html +=
                "<p>Важные эмоциональные темы: " +
                esc(
                  cx.mageFinal
                    .map(function (x) {
                      return x.meaning;
                    })
                    .join("; "),
                ) +
                ".</p>";
            if (cx.mageContext && cx.mageContext.length)
              html +=
                "<p>Еще один эмоциональный оттенок: " +
                esc(
                  cx.mageContext
                    .map(function (x) {
                      return x.meaning;
                    })
                    .join("; "),
                ) +
                ".</p>";
            if (cx.echoStrategies && cx.echoStrategies.length)
              html +=
                "<p>В ситуациях тебе также свойственны такие способы реагирования: " +
                esc(
                  cx.echoStrategies
                    .map(function (x) {
                      return x.meaning;
                    })
                    .join("; "),
                ) +
                ".</p>";
            html += "";
            if (cx.values.length)
              html +=
                "<p>Выбранные ценности: " + esc(cx.values.join(", ")) + "</p>";
            html +=
              '<p class="im-muted">Все эти стороны вместе помогают увидеть, что поддерживает тебя и где находится твоя точка перемен.</p></section>';
          }
        }
        html +=
          '</div><button class="next" id="imNext">Посмотреть связи</button>';
      }
      if (scene === 2) {
        html =
          '<div class="im-stage"><div class="im-eyebrow">Второе отражение</div><h1>Нити между зеркалами</h1>';
        if (data.links.length)
          html +=
            '<div class="im-thread"></div>' +
            data.links
              .map(function (x) {
                return card(x, -1, false);
              })
              .join("");
        else
          html +=
            '<div class="im-empty"><div class="im-oval"></div><h2>Нити пока не соединились</h2><p>Сейчас лучше видны отдельные стороны твоего опыта. Продолжай путь — новые задания помогут увидеть, как они связаны между собой.</p></div>';
        html +=
          '<button class="next" id="imNext">Посмотреть расхождения</button></div>';
      }
      if (scene === 3) {
        html =
          '<div class="im-stage"><div class="im-eyebrow">Третье отражение</div><h1>Там, где картина меняется</h1>';
        if (data.tensions.length)
          html += data.tensions
            .map(function (x) {
              return card(x, -1, false);
            })
            .join("");
        else
          html +=
            '<div class="im-empty"><div class="im-shards">✧</div><h2>Пока картина складывается спокойно</h2><p>Продолжай наблюдать за собой в разных обстоятельствах. Некоторые различия становятся заметны только в движении.</p></div>';
        html +=
          '<button class="next" id="imNext">Проверить отражения</button></div>';
      }
      if (scene === 4) {
        html =
          '<div class="im-stage"><div class="im-eyebrow">Четвертое отражение</div><h1>Твое слово важно</h1><p>Посмотри на каждое отражение и отметь, насколько узнаешь себя. Здесь важно твое собственное ощущение.</p>';
        var all = data.links.concat(data.tensions);
        if (all.length)
          html += all
            .map(function (x, i) {
              var v = feedback[i] || "";
              return (
                '<article class="dk im-card"><h3>' +
                esc(x.title) +
                "</h3><p>" +
                esc(x.detail) +
                '</p><div class="im-actions">' +
                [
                  ["yes", "Узнаю"],
                  ["part", "Отчасти"],
                  ["no", "Не про меня"],
                  ["later", "Пока не знаю"],
                ]
                  .map(function (o) {
                    return (
                      '<button class="' +
                      (v === o[0] ? "selected" : "") +
                      '" data-feedback="' +
                      i +
                      '" data-v="' +
                      o[0] +
                      '">' +
                      o[1] +
                      "</button>"
                    );
                  })
                  .join("") +
                "</div></article>"
              );
            })
            .join("");
        else
          html +=
            '<div class="dk im-card"><p>Пока не появилось отражений, которые хочется сверить. Продолжай путь — к этому залу можно будет вернуться позже.</p></div>';
        html += '<button class="next" id="imNext">Собрать карту</button></div>';
      }
      if (scene === 5) html = finalHtml();
      return html;
    }
    function finalHtml() {
      var confirmed = data.links.concat(data.tensions).filter(function (x, i) {
        return feedback[i] === "yes" || feedback[i] === "part";
      });
      var denied = data.links.concat(data.tensions).filter(function (x, i) {
        return feedback[i] === "no";
      });
      var status = data.links.length
        ? "Связи найдены"
        : "Пока больше отдельных отражений";
      var map = mapSvg(data);
      var modelSummary = "";
      if (data.stateModel) {
        var marked = data.stateModel.states.filter(function (x) {
          return x.status !== "unassessed";
        });
        modelSummary =
          '<section class="im-group"><h2>Твои внутренние настройки</h2>' +
          (marked.length
            ? marked
                .slice(0, 8)
                .map(function (x) {
                  return (
                    '<article class="dk im-card"><h3>' +
                    esc(x.name) +
                    "</h3><p>" +
                    esc(x.stance) +
                    "</p></article>"
                  );
                })
                .join("")
            : "<p>По мере прохождения пути ты увидишь больше своих привычных способов реагировать.</p>") +
          "</section>";
      }
      return (
        '<div class="im-stage"><div class="im-eyebrow">Собранное отражение</div><h1>Твоя карта внутренней архитектуры</h1>' +
        map +
        modelSummary +
        '<div class="dk im-final"><div class="im-final-num">' +
        data.sources.length +
        '</div><div>исследований помогли собрать эту карту</div><div class="im-final-line"></div><b>' +
        esc(status) +
        "</b></div>" +
        (confirmed.length
          ? "<h2>Что ты подтвердил</h2>" +
            confirmed
              .map(function (x) {
                return "<p>✧ " + esc(x.title) + "</p>";
              })
              .join("")
          : "") +
        (denied.length
          ? "<h2>Что ты уточнил</h2>" +
            denied
              .map(function (x) {
                return (
                  "<p>✧ " + esc(x.title) + " — не совпало с твоим опытом</p>"
                );
              })
              .join("")
          : "") +
        (data.unknown.length
          ? "<h2>Что осталось открытым</h2>" +
            data.unknown
              .map(function (x) {
                return "<p>" + esc(x) + "</p>";
              })
              .join("")
          : "") +
        '<p class="im-muted">Это твоя карта внутренней архитектуры. Возвращайся к ней по мере прохождения пути и отмечай, что меняется в твоих решениях и действиях.</p><button class="next" id="imFinish">Сохранить в дневник</button></div>'
      );
    }
    function bind() {
      var n = box.querySelector("#imNext");
      if (n)
        n.onclick = function () {
          scene++;
          draw();
        };
      box.querySelectorAll("[data-feedback]").forEach(function (b) {
        b.onclick = function () {
          feedback[+b.dataset.feedback] = b.dataset.v;
          draw();
        };
      });
      box.querySelectorAll("[data-discriminator]").forEach(function (b) {
        b.onclick = function () {
          if (!P.backgroundProfile || typeof P.backgroundProfile !== "object")
            P.backgroundProfile = {};
          var saved = (P.backgroundProfile.stateModel =
              P.backgroundProfile.stateModel || {}),
            previous = saved.discriminatorAnswers || {};
          previous[b.dataset.discriminator] =
            b.dataset.state === "skip" ? null : b.dataset.state;
          saved.discriminatorAnswers = previous;
          persistStateModel();
          data.stateModel = GStateEngine.evaluate(P);
          draw();
        };
      });
      box.querySelectorAll("[data-falsifier-state]").forEach(function (b) {
        b.onclick = function () {
          if (!P.backgroundProfile || typeof P.backgroundProfile !== "object")
            P.backgroundProfile = {};
          var saved = (P.backgroundProfile.stateModel =
              P.backgroundProfile.stateModel || {}),
            answers = saved.falsifierAnswers || {};
          var state = b.dataset.falsifierState,
            items = GStateEngine.falsifiers(state),
            item = items[+b.dataset.falsifierIndex];
          if (!item) return;
          var key = state + "::" + item.question,
            value = b.dataset.falsifierValue;
          answers[key] = value === "yes" ? true : value === "no" ? false : null;
          saved.falsifierAnswers = answers;
          persistStateModel();
          data.stateModel = GStateEngine.evaluate(P);
          draw();
        };
      });
      box.querySelectorAll("[data-state-goal]").forEach(function (b) {
        b.onclick = function () {
          if (!P.backgroundProfile || typeof P.backgroundProfile !== "object")
            P.backgroundProfile = {};
          var saved = (P.backgroundProfile.stateModel =
              P.backgroundProfile.stateModel || {}),
            goals = saved.stateGoals || {};
          goals[b.dataset.stateGoal] = b.dataset.goal;
          saved.stateGoals = goals;
          persistStateModel();
          data.stateModel = GStateEngine.evaluate(P);
          draw();
        };
      });
      box.querySelectorAll("[data-mir]").forEach(function (b) {
        b.onclick = function () {
          var k = +b.dataset.mir;
          open = open === k && window.innerWidth < 760 ? -1 : k;
          draw();
          if (window.innerWidth < 760) {
            var x = box.querySelector(".mh-b.on");
            if (x && x.scrollIntoView)
              x.scrollIntoView({ block: "start", behavior: "smooth" });
          }
        };
      });
      var f = box.querySelector("#imFinish");
      if (f)
        f.onclick = function () {
          finishHall();
        };
      var g = box.querySelector("#imGo");
      if (g)
        g.onclick = function () {
          finishHall(1);
        };
    }
    function persistStateModel() {
      if (!P.backgroundProfile || typeof P.backgroundProfile !== "object")
        P.backgroundProfile = {};
      if (!P.backgroundProfile.stateModel) return;
      if (!window.GProfile) return;
      try {
        var profile = GProfile.load(),
          background =
            profile.backgroundProfile &&
            typeof profile.backgroundProfile === "object"
              ? profile.backgroundProfile
              : {};
        background.stateModel = P.backgroundProfile.stateModel;
        GProfile.saveResult("backgroundProfile", background);
        P.backgroundProfile = background;
      } catch (e) {
        console.warn("Не удалось сохранить ответ модели состояний", e);
      }
    }
    function draw() {
      var y = typeof window.scrollY === "number" ? window.scrollY : 0;
      box.innerHTML = sceneHtml();
      bind();
      if (typeof window.scrollTo === "function") window.scrollTo(0, y);
    }

    function finishHall(go) {
      var rec = {
        v: 4,
        version: 4,
        type: "synthesis",
        mirrors: H.mirrors.map(function (m) {
          return {
            id: m.id,
            title: m.title,
            lit: !!m.lit,
            key: m.key || "",
            strong: m.strong || "",
            support: m.support || "",
            also: m.also || "",
            lead: m.lead || null,
            low: m.low || "",
            prio: m.prio || "",
            ego: m.ego == null ? null : m.ego,
            res: m.res || null,
            good: m.good || null,
            bad: m.bad || null,
            step: m.step || "",
          };
        }),
        threads: H.threads,
        summary: H.summary,
        at: Date.now(),
      };
      var lines = H.mirrors
        .filter(function (m) {
          return m.lit;
        })
        .map(function (m) {
          return m.title + ": " + m.strong + " Опора: " + m.support;
        });
      if (H.threads.length)
        lines.push(
          "Нити: " +
            H.threads
              .map(function (t) {
                return t.title + " — " + t.text;
              })
              .join("\n"),
        );
      var diary = {
        id: "inner_mirror",
        title: "Зазеркалье",
        passed: "Зазеркалье",
        lead: (H.reveal ? H.reveal.h + " " : "") + H.summary,
        strong: H.threads
          .map(function (t) {
            return t.title;
          })
          .join("; "),
        insight: "",
        insightMore: lines.join("\n"),
        answers: [],
      };
      hallCss();
      if (!preview) {
        try {
          var P3 = G.load();
          P3.portrait = P3.portrait || {
            done: true,
            at: Date.now(),
            zones: (P3.maps || {}).zones0 || [],
          };
          localStorage.setItem("alch_v5_profile", JSON.stringify(P3));
          if (window.GArts) GArts.grant("hero_passport");
        } catch (e) {}
        G.store("im", rec, "Зазеркалье: картина собрана");
        try {
          if (window.GPart1) GPart1.save();
        } catch (e) {}
      }
      var html = hallStatic(H);
      G.result(box, "im", { html: html, diary: diary }, function () {
        scene = 0;
        draw();
      });
      if (go) {
        var nx = box.querySelector("#nx");
        if (nx) nx.click();
      }
    }
    function finish() {
      var all = data.links.concat(data.tensions),
        rec = {
          v: 3,
          version: 3,
          algoVersion: 3,
          type: "synthesis",
          sources: data.sources,
          fragments: data.fragments,
          links: data.links,
          tensions: data.tensions,
          unknown: data.unknown,
          stateModel: data.stateModel || null,
          feedback: feedback,
          at: Date.now(),
          legacy:
            existing && existing.answers
              ? { answers: existing.answers, at: existing.at || null }
              : null,
        };
      var lines = [
        "Карта внутренней архитектуры",
        "Источники: " +
          data.sources
            .map(function (x) {
              return x.name;
            })
            .join(", "),
      ];
      var imFrag = data.fragments.filter(function (x) {
        return x.source === "innerMechanism";
      });
      if (imFrag.length)
        lines.push(
          "Лаборатория внутреннего механизма:\\n" +
            imFrag
              .map(function (x) {
                return (
                  x.title +
                  ": " +
                  x.detail +
                  (x.evidence && x.evidence.length
                    ? "\\n" + x.evidence.join("\\n")
                    : "")
                );
              })
              .join("\\n"),
        );
      var magFragment = data.fragments.filter(function (x) {
        return x.source === "mag";
      })[0];
      if (magFragment)
        lines.push(
          "Маг: " +
            magFragment.title +
            " — " +
            magFragment.detail +
            (magFragment.evidence && magFragment.evidence.length
              ? "\\n" + magFragment.evidence.join("\\n")
              : ""),
        );
      if (data.links.length)
        lines.push(
          "Межмодульные связи: " +
            data.links
              .map(function (x) {
                return x.title + " — " + x.detail;
              })
              .join("\n"),
        );
      if (data.tensions.length)
        lines.push(
          "Расхождения и контекст: " +
            data.tensions
              .map(function (x) {
                return x.title + " — " + x.detail;
              })
              .join("\n"),
        );
      if (data.unknown.length)
        lines.push("Открытые вопросы: " + data.unknown.join("\n"));
      if (data.stateModel) {
        var marked = data.stateModel.states.filter(function (x) {
          return x.status !== "unassessed";
        });
        if (marked.length)
          lines.push(
            "Внутренние настройки: " +
              marked
                .map(function (x) {
                  return x.name + " — " + x.stance;
                })
                .join("\n"),
          );
      }
      lines.push(
        "Отклик игрока: " +
          all
            .map(function (x, i) {
              return x.title + ": " + (feedback[i] || "не отмечено");
            })
            .join("; "),
      );
      var diary = {
        id: "inner_mirror",
        title: "Карта внутренней архитектуры",
        passed: "Зеркало внутреннего мира",
        lead: data.links.length
          ? "Обнаружены связи между несколькими исследованиями."
          : "Собраны отдельные отражения; межмодульных связей пока недостаточно.",
        strong: data.links
          .map(function (x) {
            return x.title;
          })
          .join("; "),
        insight: data.tensions.length ? data.tensions[0].title : "",
        insightMore: lines.join("\n"),
        answers: [],
      };
      if (!preview) {
        G.store("im", rec, "Зеркало внутреннего мира: карта собрана");
        /* Отдельно сохраняем вычисленный слой в общий профиль, не заменяя прежние уровни backgroundProfile. */
        if (data.stateModel && window.GProfile) {
          try {
            var profile = GProfile.load(),
              background =
                profile.backgroundProfile &&
                typeof profile.backgroundProfile === "object"
                  ? profile.backgroundProfile
                  : {};
            background.stateModel = data.stateModel;
            GProfile.saveResult("backgroundProfile", background);
          } catch (e) {
            console.warn("Не удалось сохранить модель состояний в профиль", e);
          }
        }
      }
      var html =
        '<span class="tag">Зазеркалье</span>' +
        finalHtml().replace(
          '<button class="next" id="imFinish">Сохранить в дневник</button>',
          '<p class="im-saved">Карта сохранена в дневнике.</p>',
        );
      G.result(box, "im", { html: html, diary: diary }, function () {
        scene = 0;
        feedback = {};
        draw();
      });
    }
    css();
    draw();
  }
  function css() {
    if (document.getElementById("im-v2-css")) return;
    var s = document.createElement("style");
    s.id = "im-v2-css";
    s.textContent =
      ".im-scene{position:relative;overflow:hidden;margin:12px 0 18px;padding:25px 18px;border:1px solid #806035;border-radius:20px;text-align:center;background:radial-gradient(ellipse at 50% 28%,rgba(218,172,91,.2),transparent 55%),linear-gradient(150deg,#292016,#0e0c0a 78%)}" +
      ".im-halo{margin:-25px -18px 16px;display:block}.im-elder-img{display:block;width:100%;height:min(62vh,560px);object-fit:cover;object-position:center 45%;-webkit-mask-image:linear-gradient(#000 80%,transparent);mask-image:linear-gradient(#000 80%,transparent)}" +
      ".im-elder{color:#e8c477;font-size:12px;letter-spacing:.2em;text-transform:uppercase}.im-quote{margin-top:12px;color:#f2dfbd;font:italic 19px/1.45 Georgia,serif}.im-muted{color:#bba98d;font-size:15px}.im-stage{margin-top:10px}.im-eyebrow{color:#cba25f;font-size:12px;letter-spacing:.16em;text-transform:uppercase}.im-map{margin:14px auto;padding:8px;border:1px solid rgba(201,164,106,.3);border-radius:18px;background:radial-gradient(ellipse at center,rgba(192,145,70,.12),transparent 70%),#15110d}.im-map svg{display:block;width:100%;height:auto}.im-legend{display:flex;justify-content:center;gap:16px;color:#bba98d;font-size:12px}.im-group{margin:22px 0}.im-group h2{font-size:18px;color:#e7c47d}.im-card{margin:12px 0;padding:15px;border:1px solid rgba(201,164,106,.45);border-radius:16px;background:linear-gradient(145deg,rgba(48,36,22,.8),rgba(18,16,13,.95));box-shadow:inset 0 0 20px rgba(201,164,106,.04)}.im-card-k{font-size:11px;color:#cba25f;letter-spacing:.13em;text-transform:uppercase}.im-card h3{margin:6px 0;color:#f2dfbd;font-size:18px}.im-card p{font-size:15px;line-height:1.55}.im-card details{margin-top:10px;color:#cba25f;font-size:13px}.im-card summary{cursor:pointer}.im-thread{height:3px;width:70%;margin:18px auto;background:linear-gradient(90deg,transparent,#e6bd70,transparent);box-shadow:0 0 18px #d9ad5e}.im-empty{margin:18px 0;padding:22px 14px;border:1px dashed rgba(201,164,106,.5);border-radius:16px;text-align:center;background:rgba(35,27,19,.5)}.im-empty .im-oval{margin:0 auto 14px;width:54px;height:72px}.im-shards{font-size:42px;color:#e8c477}.im-actions{display:flex;flex-wrap:wrap;gap:7px;margin-top:12px}.im-actions button{flex:1 1 42%;min-height:42px;padding:8px;border:1px solid #927144;border-radius:10px;background:#20180f;color:#f0e2c9;font:600 14px Manrope}.im-actions button.selected{background:linear-gradient(#ffe7a4,#d6a34e);color:#2b1c0c}.im-feedback{margin-top:14px;padding-top:12px;border-top:1px solid rgba(201,164,106,.2);font-size:14px}.im-final{text-align:center;padding:18px;margin:14px 0;border:1px solid #b48a49;border-radius:18px;background:radial-gradient(circle,rgba(214,166,82,.2),transparent 72%),#17110a;color:#e9d4ad}.im-final-num{font:700 46px Georgia;color:#f3d28e}.im-final-line{height:1px;width:60%;margin:12px auto;background:linear-gradient(90deg,transparent,#cba25f,transparent)}.im-saved{padding:12px;text-align:center;color:#d7bd86;border:1px solid #7b693f;border-radius:12px}";
    document.head.appendChild(s);
  }
  window.GInner = { mount: mount, collect: collect };
})();
