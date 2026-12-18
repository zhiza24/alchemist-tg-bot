/* Выраженность каждого состояния рассчитывается и показывается по его собственной шкале; общие доли групп не используются. */
/* Подсчет ведущего фонового состояния v6 (04.12.2026): ведущее = итоговое состояние; подвиды считаются отдельно.
   Баллы выравниваются линейно внутри группы (мин. число появлений / появления состояния), Жертва с подвидом «усталость» встречается в ключе дважды.
   Первая мысль в ситуации = 2 балла; баллы мягко выравниваются по числу появлений состояния в ключе (корень из 5/появлений), чтобы редкие состояния не терялись. Редкое состояние (1–2 появления) может стать ведущим, если сверка подтвердила его.
   Сверка признаков: «очень похоже» +3, «иногда» +1. Защитные посадки и ресурсные считаются отдельно. */
(function (root) {
  "use strict";
  var D = root.GBGS16;
  function round(n) {
    return Math.round(n * 10) / 10;
  }
  function occ() {
    var c = {};
    D.Q.forEach(function (q) {
      q[3].forEach(function (o) {
        c[o[1]] = (c[o[1]] || 0) + 1;
      });
    });
    return c;
  }
  function minOcc(g) {
    var c = occ(),
      m = 1e9;
    Object.keys(D.PROFILES).forEach(function (k) {
      if (D.PROFILES[k].group === g && c[k]) m = Math.min(m, c[k]);
    });
    return m < 1e9 ? m : 1;
  }
  function picks(answers) {
    var fam = {},
      answered = 0,
      skipped = 0,
      sph = {},
      ev = [],
      c = occ();
    Object.keys(D.PROFILES).forEach(function (id) {
      var p = D.PROFILES[id];
      fam[id] = {
        id: id,
        group: p.group,
        cat: p.cat,
        title: p.title,
        formula: p.formula,
        summary: p.summary,
        description: p.description,
        mechanism: p.mechanism,
        manifestations: p.manifestations,
        cost: p.cost,
        direction: p.direction,
        question: p.question,
        occurrences: c[id] || 0,
        subs: {},
        subsDef: p.subs || [],
        methods: p.methods || [],
        picks: 0,
        primaryCount: 0,
        secondaryCount: 0,
        echo: 0,
        points: 0,
        situations: [],
        spheres: [],
        evidence: [],
      };
    });
    D.Q.forEach(function (q) {
      var a = answers[q[0]];
      if (!a || typeof a !== "object") return;
      if (a.skipped) {
        skipped++;
        return;
      }
      if (a.primary == null || !fam[a.primary]) return;
      answered++;
      var sphere = D.SPHERES[q[1]],
        f = fam[a.primary];
      sph[sphere] = (sph[sphere] || 0) + 1;
      f.picks++;
      f.primaryCount++;
      f.situations.push(q[0]);
      if (f.spheres.indexOf(sphere) < 0) f.spheres.push(sphere);
      var opt =
        a.opt != null && q[3][a.opt] && q[3][a.opt][1] === a.primary
          ? q[3][a.opt]
          : q[3].filter(function (x) {
              return x[1] === a.primary && (!a.sub || x[2] === a.sub);
            })[0] ||
            q[3].filter(function (x) {
              return x[1] === a.primary;
            })[0];
      if (opt && opt[2]) f.subs[opt[2]] = (f.subs[opt[2]] || 0) + 1;
      var e = {
        qid: q[0],
        sphere: sphere,
        prompt: q[2],
        optionText: opt ? opt[0] : "",
        role: "primary",
        points: 2,
      };
      f.evidence.push(e);
      ev.push(Object.assign({ family: a.primary }, e));
      if (a.secondary && a.secondary !== a.primary && fam[a.secondary]) {
        var g = fam[a.secondary],
          o2 = q[3].filter(function (x) {
            return x[1] === a.secondary;
          })[0];
        g.sec = (g.sec || 0) + 1;
        if (g.spheres.indexOf(sphere) < 0) g.spheres.push(sphere);
        var e2 = {
          qid: q[0],
          sphere: sphere,
          prompt: q[2],
          optionText: o2 ? o2[0] : "",
          role: "secondary",
          points: 1,
        };
        g.evidence.push(e2);
        ev.push(Object.assign({ family: a.secondary }, e2));
      }
    });
    Object.keys(fam).forEach(function (id) {
      var f = fam[id];
      var mo = minOcc(f.group);
      f.base = f.occurrences
        ? round(((f.picks * 2 + (f.sec || 0)) * mo) / f.occurrences)
        : 0;
    });
    return { fam: fam, answered: answered, skipped: skipped, sph: sph, ev: ev };
  }
  var STRAT = {},
    DEEPF = {
      beck: {
        fail: "RZ",
        self: "NT",
        guilt: "ZS",
        others: "ZH",
        world: "SR",
        helpless: "ZH",
      },
      ro: {
        reject: "NT",
        judge: "NT",
        ignore: "NT",
        betray: "RZ",
        use: "ZH",
        control: "TI",
      },
    },
    SIDS = Object.keys(STRAT),
    PROT = Object.keys(D.PROFILES).filter(function (k) {
      return D.PROFILES[k].group === "protective" && !STRAT[k];
    }),
    RES = Object.keys(D.PROFILES).filter(function (k) {
      return D.PROFILES[k].group === "resource";
    });
  function rank(fam, ids) {
    return ids
      .map(function (id) {
        return fam[id];
      })
      .sort(function (a, b) {
        return (
          b.points - a.points ||
          b.picks - a.picks ||
          b.spheres.length - a.spheres.length ||
          a.id.localeCompare(b.id)
        );
      });
  }
  /* Кандидаты для сверки признаков: три защитные и одна ресурсная с наибольшими баллами. */
  function candidates(answers) {
    var x = picks(answers);
    Object.keys(x.fam).forEach(function (k) {
      x.fam[k].points = x.fam[k].base;
    });
    return rank(x.fam, PROT)
      .filter(function (f) {
        return f.picks > 0;
      })
      .slice(0, 3)
      .map(function (f) {
        return f.id;
      })
      .concat(
        rank(x.fam, RES)
          .filter(function (f) {
            return f.picks > 0;
          })
          .slice(0, 1)
          .map(function (f) {
            return f.id;
          }),
      );
  }
  function style(fu) {
    var s = { ex: 0, in: 0, amb: 0, body: 0, mind: 0, feel: 0 },
      n = 0;
    (D.STYLE || []).forEach(function (q) {
      var v = fu && fu[q[0]];
      if (!v) return;
      var o = q[2].filter(function (x) {
        return x[0] === v;
      })[0];
      if (o) {
        s[o[1]]++;
        n++;
      }
    });
    if (!n) return null;
    var social = s.ex - s.in >= 2 ? "ex" : s.in - s.ex >= 2 ? "in" : "amb",
      ch = ["body", "mind", "feel"].sort(function (a, b) {
        return s[b] - s[a];
      }),
      channel = s[ch[0]] > 0 ? ch[0] : null;
    return {
      social: social,
      channel: channel,
      second: channel && s[ch[1]] > 0 && s[ch[1]] === s[ch[0]] ? ch[1] : null,
      scores: s,
      answered: n,
    };
  }
  function maxDeepFor(id) {
    var dp = root.GBGS16Deep,
      n = 0;
    if (dp && Array.isArray(dp.Q))
      dp.Q.forEach(function (q) {
        var mp = DEEPF[q.m];
        if (!mp) return;
        q.o.forEach(function (o) {
          if (mp[o[1]] === id) n++;
        });
      });
    return n;
  }
  function maxPointsFor(id, f) {
    var possible = D.Q.filter(function (q) {
        return q[3].some(function (o) {
          return o[1] === id;
        });
      }).length,
      mo = minOcc(f.group),
      echoMax = Object.keys(D.ECHO_PTS || {}).reduce(function (m, k) {
        return Math.max(m, Number(D.ECHO_PTS[k]) || 0);
      }, 0),
      baseMax = f.occurrences ? round((possible * 2 * mo) / f.occurrences) : 0;
    return round(baseMax + echoMax + maxDeepFor(id));
  }
  function calculate(answers, followup, meta) {
    if (!D) throw new Error("GBGS16 is not loaded");
    answers = answers && typeof answers === "object" ? answers : {};
    followup = followup && typeof followup === "object" ? followup : {};
    meta = meta || {};
    var x = picks(answers),
      fam = x.fam;
    Object.keys(fam).forEach(function (id) {
      var f = fam[id],
        v = followup["c_" + id];
      f.echo = v && D.ECHO_PTS[v] != null ? D.ECHO_PTS[v] : 0;
      f.points = round(f.base + f.echo);
      f.sphereCount = f.spheres.length;
      f.situationCount = f.situations.length;
      f.repeatLabel = f.sphereCount
        ? "Проявилось в " + f.sphereCount + " из " + D.SPHERES.length + " сфер"
        : "В ответах пока не проявилось";
    });
    Object.keys(fam).forEach(function (id) {
      fam[id].ep = fam[id].picks;
    });
    var dp = root.GBGS16Deep,
      dd = followup.deep;
    if (dp && dd) {
      dp.Q.forEach(function (q) {
        var mp = DEEPF[q.m];
        if (!mp) return;
        (dd[q.id] || []).forEach(function (i) {
          var o = q.o[i],
            t = o && mp[o[1]];
          if (t && fam[t]) {
            fam[t].points = round(fam[t].points + 1);
            fam[t].deep = (fam[t].deep || 0) + 1;
          }
        });
      });
    }
    Object.keys(fam).forEach(function (id) {
      var f = fam[id];
      f.maxPoints = maxPointsFor(id, f);
      f.intensity = f.maxPoints
        ? Math.max(0, Math.min(100, Math.round((f.points / f.maxPoints) * 100)))
        : 0;
    });
    /* Старая логика карты: каждое защитное состояние сравнивается с самым выраженным.
     Максимальный результат = 100%; остальные полосы пропорциональны его баллам.
     Промежуточные проявления считаются отдельно внутри каждого состояния. */
    var maxProtectivePoints = Math.max.apply(
      null,
      PROT.map(function (id) {
        return Math.max(0, Number((fam[id] && fam[id].points) || 0));
      }).concat([0]),
    );
    PROT.forEach(function (id) {
      var f = fam[id],
        pts = Math.max(0, Number(f.points || 0));
      f.sharePercent = maxProtectivePoints
        ? round((pts / maxProtectivePoints) * 100)
        : 0;
    });
    var stratTo = {};
    SIDS.forEach(function (sid) {
      var sf = fam[sid];
      if (!sf || !sf.points) return;
      var tg = STRAT[sid].filter(function (t) {
          return fam[t];
        }),
        ws = tg.map(function (t) {
          return 1 + fam[t].points;
        }),
        sum = ws.reduce(function (a, b) {
          return a + b;
        }, 0);
      tg.forEach(function (t, i) {
        var k = ws[i] / sum,
          f = fam[t];
        f.fromStrat = round((f.fromStrat || 0) + sf.points * k);
        f.points = round(f.points + sf.points * k);
        f.ep += sf.picks * k;
        sf.spheres.forEach(function (sp) {
          if (f.spheres.indexOf(sp) < 0 && k >= 0.34) f.spheres.push(sp);
        });
        f.sphereCount = f.spheres.length;
      });
      stratTo[sid] = tg.slice().sort(function (a, b) {
        return fam[b].points - fam[a].points;
      })[0];
    });
    /* Recalculate the shared map after all score additions so the game and Tasks use identical final points and ranking. */
    var finalMaxProtectivePoints = Math.max.apply(
      null,
      PROT.map(function (id) {
        return Math.max(0, Number((fam[id] && fam[id].points) || 0));
      }).concat([0]),
    );
    PROT.forEach(function (id) {
      var f = fam[id],
        pts = Math.max(0, Number((f && f.points) || 0));
      if (f)
        f.sharePercent = finalMaxProtectivePoints
          ? round((pts / finalMaxProtectivePoints) * 100)
          : 0;
    });
    function group(ids) {
      var list = rank(fam, ids),
        leaders = [],
        status = "no_clear_leader",
        gap = null;
      if (ids === PROT) {
        leaders = list
          .filter(function (f) {
            return f.points > 0;
          })
          .slice(0, 3);
        status = leaders.length ? "leading" : "no_clear_leader";
        if (leaders.length > 1)
          gap = round(leaders[0].points - leaders[1].points);
      } else {
        var ok = list.filter(function (f) {
          return (
            (f.ep >= 2 && f.sphereCount >= 2) ||
            (f.picks >= 1 && f.occurrences <= 2 && f.echo >= 3)
          );
        });
        if (ok.length) {
          leaders = [ok[0]];
          status = "leading";
          if (ok.length > 1) {
            gap = round(ok[0].points - ok[1].points);
            if (gap <= ok[0].points * 0.1) {
              leaders.push(ok[1]);
              status = "two_close";
            }
          }
        }
      }
      return {
        status: status,
        leaders: leaders.map(function (f) {
          return f.id;
        }),
        scoreGap: gap,
        families: list.map(function (f) {
          return {
            id: f.id,
            points: f.points,
            intensity: f.intensity,
            sharePercent: f.sharePercent,
            maxPoints: f.maxPoints,
            sphereCount: f.sphereCount,
            primaryCount: f.primaryCount,
            secondaryCount: 0,
            picks: f.picks,
            echo: f.echo,
          };
        }),
      };
    }
    var protective = group(PROT),
      resource = group(RES),
      strategy = group(SIDS),
      cats = {};
    Object.keys(D.CATS).forEach(function (c) {
      cats[c] = round(
        PROT.concat(RES)
          .filter(function (id) {
            return fam[id].cat === c;
          })
          .reduce(function (s, id) {
            return s + fam[id].points;
          }, 0),
      );
    });
    var list = Object.keys(fam).map(function (k) {
      return fam[k];
    });
    return {
      version: 5,
      algoVersion: 6,
      scoreVersion: 11,
      type: "background-state",
      status: x.answered >= 12 ? "reviewable" : "preliminary",
      at: Date.now(),
      completedAt: Date.now(),
      startedAt: meta.startedAt || null,
      seed: meta.seed || null,
      answers: Object.assign({}, answers),
      followup: Object.assign({}, followup, {
        protectiveContext: followup.context || null,
        protectiveRecovery: followup.recovery || null,
      }),
      coverage: {
        answered: x.answered,
        total: D.Q.length,
        skipped: x.skipped,
        spheres: Object.keys(x.sph).length,
        sphereAnswers: x.sph,
      },
      groups: {
        protective: protective,
        resource: resource,
        strategy: strategy,
      },
      stratTo: stratTo,
      cats: cats,
      style: style(followup),
      families: list,
      evidence: x.ev,
      followupNeeded: {
        protective: protective.leaders.length > 0,
        resource: resource.leaders.length > 0,
      },
      methodology: {
        primary: 2,
        normalizedTo: 5,
        echo: { yes: 3, sometimes: 1 },
        minPicksForLead: 2,
        minSpheresForLead: 2,
        closeGap: "10% от баллов лидера",
        note: "Авторский инструмент самонаблюдения, не валидированная шкала.",
      },
      note: "Карта показывает повторяющиеся первые реакции в бытовых ситуациях. Это не диагноз.",
    };
  }
  root.GBackgroundState16 = {
    calculate: calculate,
    candidates: candidates,
    style: style,
    needsFollowup: function (r) {
      var n = (r && r.followupNeeded) || {};
      return {
        protective: !!n.protective,
        resource: !!n.resource,
        any: !!(n.protective || n.resource),
      };
    },
  };
})(window);
