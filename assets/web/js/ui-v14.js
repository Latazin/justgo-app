(() => {
  const D = () => Store.data,
    P = () => Store.data.profile,
    paceTxt = (s) => Fmt.time(Math.round(s)),
    foot = (sp) => !!(CONFIG.sports[sp] && CONFIG.sports[sp].foot),
    med = (a) => {
      if (!a.length) return 0;
      const s = [...a].sort((x, y) => x - y),
        m = s.length >> 1;
      return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
    },
    html = (el, where, h) => el && el.insertAdjacentHTML(where, h),
    V14 = (window.V14 = {
      tgt(sport) {
        const t = P().tgt14;
        return foot(sport) && t && t[sport] ? t[sport] : 0;
      },
      areaOf(pts) {
        if (pts.length < 4) return 0;
        const o = pts[0];
        let a = 0;
        const X = pts.map((p) => Zones.xy(p, o));
        for (let i = 0; i < X.length; i++) {
          const j = (i + 1) % X.length;
          a += X[i][0] * X[j][1] - X[j][0] * X[i][1];
        }
        return Math.abs(a) / 2;
      },
    }),
    toAct0 = Tracker.prototype.toActivity,
    snap0 = Tracker.prototype.snapshot;
  ((Tracker.prototype.toActivity = function () {
    const a = toAct0.call(this);
    return (this.marks && this.marks.length && (a.marks = this.marks), this.tgt14 && (a.tgt = this.tgt14), a);
  }),
    (Tracker.prototype.snapshot = function () {
      const s = snap0.call(this);
      return (this.marks && (s.marks = this.marks), s);
    }));
  const training0 = UI.training.bind(UI);
  UI.training = function () {
    training0();
    const tr = App.tracker;
    if (!tr || !$("main.train")) return;
    ((tr.tgt14 = V14.tgt(tr.sport) || void 0),
      $("main.train").classList.add("t14"),
      html(
        $(".t-top .sos"),
        "beforebegin",
        `<button class="t-icon" data-act="lk14" aria-label="Travar a tela">${I("lock")}</button>`,
      ),
      html(
        $(".t-grid"),
        "afterend",
        '<div id="tTgt" class="tg14" hidden></div><div id="tLoop" class="lp14" hidden></div>',
      ),
      $("#tMap") &&
        html(
          $("#tMap"),
          "afterend",
          `<button class="mk14" data-act="mark14">${I("flag", "xs")} Marcar momento</button>`,
        ));
    const hero = $(".t-hero");
    let last = 0;
    (hero &&
      hero.addEventListener("click", () => {
        const n = Date.now();
        (n - last < 350 && App.actions.mark14(), (last = n));
      }),
      (V14._loopLine = null),
      (V14._loopFill = null),
      (V14._lt = 0),
      upd());
  };
  const updT0 = UI.updateTraining.bind(UI);
  UI.updateTraining = function () {
    updT0();
    try {
      upd();
    } catch (e) {
      console.error(e);
    }
  };
  function upd() {
    const tr = App.tracker;
    if (!tr) {
      const l = $(".lk14");
      l && l.remove();
      return;
    }
    const now = Date.now(),
      running = tr.state === "running" && !tr.autoPaused,
      tg = $("#tTgt");
    if (tg && tr.tgt14) {
      tg.hidden = !1;
      const cur = running && tr.speed > 0.6 ? 1e3 / tr.speed : 0,
        diff = cur ? Math.round(cur - tr.tgt14) : 0,
        st = cur ? (Math.abs(diff) <= 10 ? "ok" : diff > 0 ? "slow" : "fast") : "wait",
        txt =
          st === "wait"
            ? "aguardando ritmo"
            : st === "ok"
              ? "no ritmo"
              : st === "slow"
                ? `${diff} s mais lento`
                : `${-diff} s mais r\xE1pido`,
        pos = 50 + Math.max(-48, Math.min(48, (-diff / 60) * 48));
      ((tg.className = "tg14 " + st),
        (tg.innerHTML = `<div class="tg14-h"><span>Alvo <b class="num">${paceTxt(tr.tgt14)}</b> /km</span><em>${txt}</em></div><div class="tg14-bar"><u></u><i style="left:${pos}%"></i></div><div class="tg14-l"><span>lento</span><span>r\xE1pido</span></div>`),
        st === "slow" || st === "fast"
          ? (tr._tgSt !== st && ((tr._tgSt = st), (tr._tgT = now)),
            now - tr._tgT > 2e4 &&
              now - (tr._tgSay || 0) > 6e4 &&
              tr.distance > 200 &&
              ((tr._tgSay = now),
              FX.vibrate(st === "slow" ? [120] : [50, 50, 50]),
              Pref("voice") &&
                FX.say(
                  st === "slow"
                    ? `Voc\xEA est\xE1 ${diff} segundos mais lento que o alvo.`
                    : `Voc\xEA est\xE1 ${-diff} segundos mais r\xE1pido que o alvo.`,
                )))
          : (tr._tgSt = st));
    }
    const lp = $("#tLoop");
    if (
      lp &&
      Zones.SPORTS.includes(tr.sport) &&
      tr.points.length > 12 &&
      tr.distance >= Zones.MIN_LOOP_M &&
      now - (V14._lt || 0) > 2500
    ) {
      V14._lt = now;
      const p0 = tr.points[0],
        pl = tr.points[tr.points.length - 1],
        d0 = Geo.dist(pl, p0),
        step = Math.max(1, Math.ceil(tr.points.length / 120)),
        poly = tr.points.filter((_, i) => i % step === 0),
        area = V14.areaOf(poly),
        okArea = area >= Zones.MIN_AREA,
        near = d0 < 400 && d0 < tr.distance * 0.45 && okArea;
      (!tr._closed &&
        near &&
        d0 <= Zones.CLOSE_M &&
        ((tr._closed = !0),
        FX.beep([523, 659, 784, 1047]),
        FX.vibrate([80, 60, 160]),
        Pref("voice") && FX.say("Circuito fechado! Essa \xE1rea vai para o seu territ\xF3rio.")),
        tr._closed && d0 > 200 && ((tr._closed = !1), (tr._say200 = !1)),
        near &&
          !tr._closed &&
          d0 <= 200 &&
          !tr._say200 &&
          ((tr._say200 = !0),
          FX.vibrate([60]),
          Pref("voice") && FX.say(`Faltam ${Math.round(d0 / 10) * 10} metros para fechar o circuito.`)),
        (lp.hidden = !(near || tr._closed)),
        lp.hidden ||
          ((lp.className = "lp14" + (tr._closed ? " done" : "")),
          (lp.innerHTML = tr._closed
            ? `${I("flag", "xs")}<div><b>Circuito fechado</b><small>cerca de ${Zones.areaTxt(area)} para o seu territ\xF3rio</small></div>`
            : `${I("flag", "xs")}<div><b>Faltam <span class="num">${Math.round(d0 / 5) * 5} m</span> para fechar</b><small>\xE1rea prevista: cerca de ${Zones.areaTxt(area)}</small></div>`)));
      const map = UI.liveMap;
      if (map && window.L) {
        const ll = poly.map((p) => [p[0], p[1]]);
        if (near || tr._closed) {
          const c = Shop.lineColor(tr.sport);
          V14._loopFill
            ? V14._loopFill.setLatLngs(ll)
            : (V14._loopFill = L.polygon(ll, {
                stroke: !1,
                fillColor: c,
                fillOpacity: 0.16,
                interactive: !1,
              }).addTo(map));
          const gap = [
            [pl[0], pl[1]],
            [p0[0], p0[1]],
          ];
          V14._loopLine
            ? V14._loopLine.setLatLngs(gap)
            : (V14._loopLine = L.polyline(gap, {
                color: c,
                weight: 3,
                opacity: 0.8,
                dashArray: "4 8",
                interactive: !1,
              }).addTo(map));
        } else
          (V14._loopFill && (V14._loopFill.remove(), (V14._loopFill = null)),
            V14._loopLine && (V14._loopLine.remove(), (V14._loopLine = null)));
      }
    }
  }
  ((App.actions.mark14 = () => {
    const tr = App.tracker;
    if (!tr) return;
    const p = tr.points.length ? tr.points[tr.points.length - 1] : tr.fix;
    if (!p) return FX.toast("Aguardando o GPS para marcar.");
    ((tr.marks = tr.marks || []).push([
      p[0],
      p[1],
      Date.now(),
      Math.round(tr.distance),
      Math.round(tr.moving / 1e3),
    ]),
      FX.vibrate([40]),
      FX.toast(`Momento ${tr.marks.length} marcado \xB7 km ${Fmt.km(tr.distance)}`),
      UI.liveMap &&
        window.L &&
        L.marker([p[0], p[1]], {
          icon: L.divIcon({
            className: "mkp14",
            html: `<b>${tr.marks.length}</b>`,
            iconSize: [22, 22],
            iconAnchor: [11, 11],
          }),
          interactive: !1,
        }).addTo(UI.liveMap));
  }),
    (App.actions.lk14 = () => {
      if ($(".lk14")) return;
      const el = document.createElement("div");
      ((el.className = "lk14"),
        (el.innerHTML = `<div class="lk14-tag">${I("lock", "xs")} Tela travada</div><button class="lk14-btn" aria-label="Segure para destravar"><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="36"/><circle class="p" cx="40" cy="40" r="36"/></svg>${I("lock")}</button><small>Segure para destravar</small>`),
        document.body.appendChild(el));
      const b = el.querySelector(".lk14-btn");
      let t = null;
      const off = () => {
          (clearTimeout(t), b.classList.remove("hold"));
        },
        on = (e) => {
          (e.preventDefault(),
            b.classList.add("hold"),
            (t = setTimeout(() => {
              (FX.vibrate([60]), el.remove());
            }, 1100)));
        };
      (b.addEventListener("pointerdown", on),
        ["pointerup", "pointerleave", "pointercancel"].forEach((k) => b.addEventListener(k, off)),
        FX.vibrate([40]));
    }));
  const record0 = UI.record.bind(UI);
  ((UI.record = function () {
    record0();
    const s = App.sport,
      st = $(".rec-start");
    if (!st || !foot(s) || App.mode === "interval") return;
    const t = V14.tgt(s);
    html(
      st,
      "beforebegin",
      `<button class="tgr14 ${t ? "on" : ""}" data-act="tgt14">${I("gauge", "xs")}<span class="grow">Ritmo alvo<small>${t ? "a voz avisa quando voc\xEA sair dele" : "escolha um ritmo e a voz avisa se voc\xEA sair dele"}</small></span><b class="num">${t ? paceTxt(t) + " /km" : "Desligado"}</b>${I("chevronRight", "xs")}</button>`,
    );
  }),
    (App.actions.tgt14 = async () => {
      const s = App.sport,
        cur = V14.tgt(s),
        runs = Game.acts()
          .filter((a) => a.sport === s && a.distance > 800)
          .slice(-6),
        avg = runs.length
          ? Math.round(med(runs.map((a) => a.duration / (a.distance / 1e3))) / 5) * 5
          : s === "run"
            ? 390
            : 660,
        base = cur || avg,
        opts = [];
      for (let v2 = base - 60; v2 <= base + 60; v2 += 10) v2 >= 150 && opts.push(v2);
      const v =
        await FX.modal(`<h3>Ritmo alvo</h3><p class="muted">Durante o treino aparece uma r\xE9gua mostrando se voc\xEA est\xE1 no ritmo. Com a voz ligada, ela avisa quando voc\xEA fica 10 segundos fora por um tempo.${runs.length ? ` Seu ritmo recente: <b class="num">${paceTxt(avg)} /km</b>.` : ""}</p>
      <div class="tgo14">${opts.map((o) => `<label><input type="radio" name="tg14" value="${o}" ${o === base ? "checked" : ""}><span class="num">${paceTxt(o)}</span></label>`).join("")}</div>
      <div class="row2"><button class="btn ghost" data-m="off">Desligar</button><button class="btn primary" data-m="yes">Usar este ritmo</button></div>`);
      if (v !== "yes" && v !== "off") return;
      const T = (P().tgt14 = P().tgt14 || {});
      (v === "off" ? delete T[s] : (T[s] = +(FX.form || {}).tg14 || base), Store.save(), UI.record());
    }));
  const pool0 = UI.pool.bind(UI);
  ((UI.pool = function () {
    pool0();
    const m = $("main.screen.form");
    m &&
      (m.classList.add("pf14"),
      html(
        m,
        "afterbegin",
        `<button class="pl14-go" data-act="pl14Open">${I("timer")}<span class="grow"><b>Contar voltas ao vivo</b><small>Deixe o celular na borda e toque na tela a cada volta. O app marca o tempo de cada uma.</small></span>${I("chevronRight", "xs")}</button><div class="pl14-or"><span>ou registre depois de nadar</span></div>`,
      ));
  }),
    (App.actions.pl14Open = () => {
      const len = +(document.querySelector("input[name=pLen]:checked") || { value: 25 }).value;
      ((App.pl14 = { len, laps: [], t0: 0 }), (App.tab = "pool14"), UI.pool14(), App.wake && App.wake());
    }),
    (UI.pool14 = function () {
      const S = App.pl14;
      if (!S) return App.go("pool");
      (this.setSportColor("swim"),
        this.render(
          `<main class="pl14">
      <header class="pl14-top"><button class="round-btn" data-act="pl14Exit" aria-label="Sair">${I("x")}</button><span class="pl14-len">Piscina de <b>${String(S.len).replace(".", ",")} m</b></span><span class="pl14-time num" id="plT">0:00</span></header>
      <button class="pl14-tap" id="plTap" data-act="pl14Lap"><span class="pl14-k">Voltas</span><b class="num" id="plN">0</b><em class="num" id="plM">0 m</em><small id="plH">Toque para come\xE7ar</small></button>
      <div class="pl14-last" id="plL"></div>
      <footer class="pl14-foot"><button class="btn ghost" data-act="pl14Undo">${I("repeat", "xs")} Desfazer volta</button><button class="btn primary" data-act="pl14End">Finalizar</button></footer>
    </main>`,
          !1,
        ),
        clearInterval(V14._plTimer),
        (V14._plTimer = setInterval(plUpd, 500)),
        plUpd());
    }));
  function plUpd() {
    const S = App.pl14;
    if (!S || !$("#plN")) {
      clearInterval(V14._plTimer);
      return;
    }
    const n = S.laps.length;
    (($("#plT").textContent = S.t0 ? Fmt.time((Date.now() - S.t0) / 1e3) : "0:00"),
      ($("#plN").textContent = n),
      ($("#plM").textContent = `${Math.round(n * S.len).toLocaleString("pt-BR")} m`),
      ($("#plH").textContent = S.t0 ? "Toque a cada volta" : "Toque para come\xE7ar"));
    const L2 = S.laps
      .slice(-3)
      .map((t, i, a) => {
        const k = n - a.length + i,
          prev = k ? S.laps[k - 1] : S.t0;
        return [k + 1, (t - prev) / 1e3];
      })
      .reverse();
    $("#plL").innerHTML = L2.map(
      ([k, t]) => `<div><span>Volta ${k}</span><b class="num">${Fmt.time(t)}</b></div>`,
    ).join("");
  }
  ((App.actions.pl14Lap = () => {
    const S = App.pl14;
    if (!S) return;
    const now = Date.now();
    if (!S.t0) return ((S.t0 = now), FX.beep([660, 880]), FX.vibrate([60]), plUpd());
    const prev = S.laps.length ? S.laps[S.laps.length - 1] : S.t0;
    if (now - prev < 4e3) return;
    (S.laps.push(now), FX.vibrate([50]));
    const el = $("#plTap");
    (el && (el.classList.remove("hit"), el.offsetWidth, el.classList.add("hit")), plUpd());
  }),
    (App.actions.pl14Undo = () => {
      const S = App.pl14;
      S && S.laps.length && (S.laps.pop(), plUpd());
    }),
    (App.actions.pl14Exit = async () => {
      const S = App.pl14;
      (S &&
        S.laps.length &&
        !(await FX.confirm("Sair sem salvar?", "As voltas contadas ser\xE3o perdidas.", "Sair", !0))) ||
        (clearInterval(V14._plTimer), (App.pl14 = null), App.release && App.release(), App.go("record"));
    }),
    (App.actions.pl14End = () => {
      const S = App.pl14;
      if (!S) return;
      if (!S.laps.length) return FX.toast("Nenhuma volta contada ainda.");
      (clearInterval(V14._plTimer), App.release && App.release());
      const dur = Math.round((S.laps[S.laps.length - 1] - S.t0) / 1e3),
        times = S.laps.map((t, i) => Math.round((t - (i ? S.laps[i - 1] : S.t0)) / 1e3));
      ((App.pl14 = null),
        App.finalizeActivity({
          id: uid(),
          sport: "swim",
          start: S.t0,
          duration: dur,
          elapsed: dur,
          distance: Math.round(S.len * S.laps.length),
          points: [],
          splits: [],
          mode: "pool",
          pool: { length: S.len, laps: S.laps.length, strokes: 0, times },
        }));
    }),
    (V14.sameRoute = (act) => {
      const P0 = act.points;
      if (!P0 || P0.length < 20 || act.distance < 800) return [];
      const at = (pts, f) => pts[Math.min(pts.length - 1, Math.floor(pts.length * f))];
      return Game.acts().filter(
        (a) =>
          a.id !== act.id &&
          a.sport === act.sport &&
          a.points &&
          a.points.length >= 20 &&
          Math.abs(a.distance - act.distance) < act.distance * 0.08 &&
          Geo.dist(a.points[0], P0[0]) < 160 &&
          [0.25, 0.5, 0.75].every(
            (f) =>
              Math.min(Geo.dist(at(a.points, f), at(P0, f)), Geo.dist(at(a.points, 1 - f), at(P0, f))) < 220,
          ),
      );
    }),
    (V14.insights = (act) => {
      const out = [],
        sp = act.sport,
        speedy = Fmt.isSpeed(sp),
        s = act.splits || [];
      if (act.flagged || !act.distance || !act.duration) return out;
      if (s.length >= 3 && sp !== "swim") {
        let bi = 0;
        s.forEach((t, i) => {
          t < s[bi] && (bi = i);
        });
        const h = Math.floor(s.length / 2),
          a1 = s.slice(0, h).reduce((x, y) => x + y, 0) / h,
          a2 = s.slice(-h).reduce((x, y) => x + y, 0) / h,
          d = Math.round(a1 - a2);
        (out.push([
          "zap",
          `Seu quil\xF4metro mais r\xE1pido foi o <b>${bi + 1}\xBA</b>${speedy ? ` (${Fmt.num(3600 / s[bi])} km/h)` : `, em <b class="num">${Fmt.time(s[bi])}</b>`}.`,
        ]),
          Math.abs(d) >= 4
            ? out.push([
                d > 0 ? "trending" : "activity",
                d > 0
                  ? `Voc\xEA terminou mais forte: a segunda metade foi <b>${d} s por km mais r\xE1pida</b> que a primeira.`
                  : `Voc\xEA largou forte e cansou: a segunda metade foi <b>${-d} s por km mais lenta</b>. Come\xE7ar um pouco mais leve ajuda.`,
              ])
            : out.push([
                "target",
                "Ritmo bem controlado: as duas metades do treino sa\xEDram praticamente iguais.",
              ]));
      }
      const prev = Game.acts()
        .filter(
          (a) => a.id !== act.id && a.sport === sp && a.start < act.start && a.distance > 500 && a.duration,
        )
        .slice(-5);
      if (prev.length >= 2) {
        const pa = (a) => a.duration / (a.distance / (sp === "swim" ? 100 : 1e3)),
          avg = prev.reduce((x, a) => x + pa(a), 0) / prev.length,
          d = Math.round(avg - pa(act)),
          un = sp === "swim" ? "por 100 m" : "por km";
        (Math.abs(d) >= 3 &&
          out.push([
            d > 0 ? "trending" : "clock",
            d > 0
              ? `<b>${d} s ${un} mais r\xE1pido</b> que a m\xE9dia dos seus \xFAltimos ${prev.length} treinos.`
              : `${-d} s ${un} mais lento que a m\xE9dia dos seus \xFAltimos ${prev.length} treinos. Treino leve tamb\xE9m conta.`,
          ]),
          prev.every((a) => a.distance < act.distance) &&
            out.length < 3 &&
            out.push(["route", `Foi o treino mais longo entre os seus \xFAltimos ${prev.length + 1}.`]));
      }
      if (act.pool && act.pool.times && act.pool.times.length >= 3) {
        const T = act.pool.times,
          b = Math.min(...T);
        out.push([
          "zap",
          `Sua volta mais r\xE1pida foi a <b>${T.indexOf(b) + 1}\xAA</b>, em <b class="num">${Fmt.time(b)}</b>.`,
        ]);
      }
      if (act.tgt && foot(sp)) {
        const d = Math.round(act.duration / (act.distance / 1e3) - act.tgt);
        out.push([
          "gauge",
          Math.abs(d) <= 10
            ? `Voc\xEA ficou dentro do ritmo alvo de <b class="num">${paceTxt(act.tgt)}</b>.`
            : d > 0
              ? `M\xE9dia ${d} s por km acima do alvo de <b class="num">${paceTxt(act.tgt)}</b>.`
              : `M\xE9dia ${-d} s por km abaixo do alvo de <b class="num">${paceTxt(act.tgt)}</b>: d\xE1 para apertar o alvo.`,
        ]);
      }
      return out.slice(0, 3);
    }));
  const summary0 = UI.summary.bind(UI);
  ((UI.summary = function (act, res, isNew) {
    summary0(act, res, isNew);
    const anchor = $(".sm12 .sm12-act");
    if (!anchor || !act) return;
    let h = "";
    const ins = V14.insights(act);
    ins.length &&
      (h += `<section class="in14"><h2>Leitura do treino</h2>${ins.map(([ic, t]) => `<p>${I(ic, "xs")}<span>${t}</span></p>`).join("")}</section>`);
    const same = V14.sameRoute(act);
    if (same.length) {
      const all = [...same, act].sort((a, b) => a.duration - b.duration),
        rank = all.indexOf(act) + 1,
        best = all[0],
        rows = [...same].sort((a, b) => b.start - a.start).slice(0, 3);
      h += `<section class="sr14"><h2>Mesmo percurso <small>${all.length}\xAA vez</small></h2>
        <div class="sr14-top"><div><span>Hoje</span><b class="num">${Fmt.time(act.duration)}</b><small>${rank === 1 ? "seu melhor tempo aqui" : `${rank}\xBA melhor de ${all.length}`}</small></div><div><span>Seu recorde</span><b class="num">${Fmt.time(best.duration)}</b><small>${best === act ? "hoje" : new Date(best.start).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}</small></div></div>
        ${rows
          .map((a) => {
            const d = act.duration - a.duration;
            return `<button class="sr14-row" data-act="detail" data-v="${a.id}"><span>${new Date(a.start).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short" })}</span><b class="num">${Fmt.time(a.duration)}</b><em class="${d <= 0 ? "up" : "dn"} num">${d <= 0 ? "\u2212" : "+"}${Fmt.time(Math.abs(d))}</em></button>`;
          })
          .join("")}</section>`;
    }
    (act.marks &&
      act.marks.length &&
      (h += `<section class="mk14-sec"><h2>Momentos marcados</h2>${act.marks.map((m, i) => `<div><i class="num">${i + 1}</i><span>km <b class="num">${Fmt.km(m[3])}</b></span><small class="num">${m[4] != null ? Fmt.time(m[4]) + " de treino" : ""}</small></div>`).join("")}</section>`),
      h && html(anchor, "afterend", h));
  }),
    (V14.goalDays = () => Math.max(1, Math.min(7, +P().goalDays || 3))),
    (V14.weekDays = (ts) => new Set(Game.scope("week", ts).map((a) => Game.dayKey(a.start)))),
    (V14.goalStreak = () => {
      const g = V14.goalDays();
      let n = 0,
        t = Game.weekStart(Date.now());
      V14.weekDays(t).size >= g && n++;
      for (let i = 0; i < 520 && ((t -= 7 * 864e5), V14.weekDays(t + 36e5).size >= g); i++) n++;
      return n;
    }),
    (V14.today = () => {
      const now = Date.now(),
        g = V14.goalDays(),
        done = V14.weekDays(now),
        week = Game.scope("week", now),
        todayI = (new Date().getDay() + 6) % 7,
        left = g - done.size,
        daysLeft = 7 - todayI,
        trainedToday = done.has(Game.dayKey(now)),
        last = Game.acts().slice(-2),
        heavy =
          last.length === 2 && last.every((a) => a.feeling && a.feeling <= 2 && now - a.start < 4 * 864e5),
        kmLeft = (P().goalWeek || 0) - Game.km(week),
        daily = Game.dailyMissions(now).filter((m) => !D().missionsDone[Game.mKey("d", m, now)]);
      let t,
        sub = "";
      return (
        heavy && !trainedToday
          ? ((t = "Dois treinos pesados seguidos. Hoje vale um leve, ou descanso."),
            (sub = "Descansar tamb\xE9m faz parte do treino."))
          : trainedToday
            ? ((t =
                left > 0
                  ? `Feito por hoje. ${left === 1 ? "Falta 1 treino" : `Faltam ${left} treinos`} para fechar a semana.`
                  : "Feito por hoje, e a semana est\xE1 na meta."),
              (sub =
                kmLeft > 0.1
                  ? `${Fmt.num(kmLeft)} km para a meta de dist\xE2ncia.`
                  : "O que vier agora \xE9 b\xF4nus."))
            : left > 0 && left >= daysLeft
              ? ((t =
                  left === 1
                    ? "\xDAltimo dia para fechar a semana: 1 treino resolve."
                    : `Para bater a meta, precisa treinar ${left > daysLeft ? "todos os dias que restam" : "hoje"}.`),
                (sub = daily[0] ? `De quebra: ${daily[0].text.toLowerCase()} (+${daily[0].xp} XP).` : ""))
              : left > 0
                ? ((t =
                    kmLeft > 0.1 && kmLeft <= 8
                      ? `${Fmt.num(kmLeft)} km hoje fecham a sua meta de dist\xE2ncia.`
                      : `${left === 1 ? "Falta 1 treino" : `Faltam ${left} treinos`} nesta semana. Hoje \xE9 um bom dia.`),
                  (sub = daily[0]
                    ? `Miss\xE3o do dia: ${daily[0].text.toLowerCase()} (+${daily[0].xp} XP).`
                    : ""))
                : ((t = "Semana na meta. O que vier agora \xE9 b\xF4nus."),
                  (sub = daily[0] ? `Miss\xE3o do dia: ${daily[0].text.toLowerCase()}.` : "")),
        { t, sub, g, done, todayI, trainedToday }
      );
    }),
    (V14.homeToday = () => {
      const T = V14.today(),
        ws = Game.weekStart(Date.now()),
        st = V14.goalStreak(),
        dots = Array.from({ length: 7 }, (_, i) => {
          const d = new Date(ws);
          return (
            d.setDate(d.getDate() + i),
            `<i class="${T.done.has(Game.dayKey(d)) ? "on" : ""} ${i === T.todayI ? "now" : ""}"><b>${"STQQSSD"[i]}</b></i>`
          );
        }).join("");
      return `<section class="hj14">
      <div class="hj14-h"><span>Hoje</span><button data-act="goal14">${T.done.size} de ${T.g} treinos na semana${st > 1 ? ` \xB7 ${st} semanas na meta` : ""} ${I("chevronRight", "xs")}</button></div>
      <p class="hj14-t">${T.t}</p>${T.sub ? `<p class="hj14-s">${T.sub}</p>` : ""}
      <div class="hj14-w">${dots}</div>
    </section>`;
    }));
  const home0 = UI.home.bind(UI);
  ((UI.home = function () {
    home0();
    const a = $("main.home .v9-week");
    if (!(!a || $(".hj14")))
      try {
        html(a, "afterend", V14.homeToday());
      } catch (e) {
        console.error(e);
      }
  }),
    (App.actions.goal14 = async () => {
      const g = V14.goalDays();
      (await FX.modal(`<h3>Meta de treinos por semana</h3><p class="muted">Sua sequ\xEAncia passa a contar semanas em que voc\xEA bate essa meta. Dia de descanso n\xE3o quebra nada.</p>
      <div class="tgo14 g7">${[2, 3, 4, 5, 6].map((n) => `<label><input type="radio" name="gd14" value="${n}" ${n === g ? "checked" : ""}><span class="num">${n}\xD7</span></label>`).join("")}</div>
      <div class="row2"><button class="btn ghost" data-m="no">Cancelar</button><button class="btn primary" data-m="yes">Salvar</button></div>`)) ===
        "yes" && ((P().goalDays = +(FX.form || {}).gd14 || g), Store.save(), UI.home());
    }),
    (V14.typical = () => {
      const out = {};
      return (
        Object.keys(CONFIG.sports).forEach((k) => {
          const L2 = Game.acts()
            .filter((a) => a.sport === k && a.distance > 100)
            .slice(-8);
          L2.length >= 3 &&
            (out[k] = { km: med(L2.map((a) => a.distance / 1e3)), min: med(L2.map((a) => a.duration / 60)) });
        }),
        out
      );
    }),
    (V14.fits = (list, T, mult) => {
      const ok = (m) => {
          const t = m.sport && T[m.sport];
          return !t || (m.type !== "km" && m.type !== "minutes")
            ? !0
            : m.value <= (m.type === "km" ? t.km : t.min) * mult;
        },
        keep = list.filter(ok);
      return (
        list.forEach((m) => {
          if (m.sport && T[m.sport] && !keep.some((x) => x.sport === m.sport)) {
            const easy =
              list
                .filter((x) => x.sport === m.sport && x.type === "km")
                .sort((a, b) => a.value - b.value)[0] || m;
            keep.includes(easy) || keep.push(easy);
          }
        }),
        list.filter((m) => keep.includes(m))
      );
    }));
  const daily0 = Game.dailyMissions.bind(Game);
  Game.dailyMissions = function (ts) {
    const Dt = D(),
      day = this.dayKey(ts);
    let F = Dt.fit14;
    if (!F || F.day !== day) {
      if (this.dayKey(Date.now()) !== day) return daily0(ts);
      F = Dt.fit14 = { day, ids: V14.fits(CONFIG.daily, V14.typical(), 1.35).map((m) => m.id) };
    }
    const all = CONFIG.daily;
    try {
      return ((CONFIG.daily = all.filter((m) => F.ids.includes(m.id))), daily0(ts));
    } finally {
      CONFIG.daily = all;
    }
  };
  const weekly0 = Game.weeklyMissions.bind(Game);
  ((Game.weeklyMissions = function () {
    const Dt = D(),
      wk = this.weekKey(Date.now());
    let F = Dt.fitW14;
    if (!F || F.wk !== wk) {
      const T = {},
        now = Date.now();
      (Object.keys(CONFIG.sports).forEach((k) => {
        const w = [1, 2, 3, 4]
          .map((i) =>
            Game.km(
              Game.acts().filter(
                (a) => a.sport === k && Game.weekKey(a.start) === Game.weekKey(now - i * 7 * 864e5),
              ),
            ),
          )
          .filter((x) => x > 0);
        w.length >= 2 && (T[k] = { km: w.reduce((x, y) => x + y, 0) / w.length, min: 0 });
      }),
        (F = Dt.fitW14 = { wk, ids: V14.fits(CONFIG.weekly, T, 1.5).map((m) => m.id) }));
    }
    return weekly0().filter((m) => F.ids.includes(m.id) || D().missionsDone[this.mKey("w", m, Date.now())]);
  }),
    (V14.card = (acts, records) => {
      if (acts.length < 3) return "";
      const wd = [0, 0, 0, 0, 0, 0, 0],
        hr = new Array(24).fill(0);
      acts.forEach((a) => {
        const d = new Date(a.start);
        (wd[(d.getDay() + 6) % 7]++, hr[d.getHours()]++);
      });
      const mx = Math.max(...wd, 1),
        top = wd.indexOf(mx),
        names = ["segunda", "ter\xE7a", "quarta", "quinta", "sexta", "s\xE1bado", "domingo"];
      let bh = 0;
      for (let h = 0; h < 24; h++) hr[h] + hr[(h + 1) % 24] > hr[bh] + hr[(bh + 1) % 24] && (bh = h);
      const per = bh < 5 ? "de madrugada" : bh < 12 ? "de manh\xE3" : bh < 18 ? "\xE0 tarde" : "\xE0 noite",
        marks = (records || [])
          .map(([l, v]) => `<div><span>${l}</span><b class="num">${v}</b></div>`)
          .join("");
      return `<section class="ct14"><h2>Carteirinha de atleta</h2>
      ${marks ? `<div class="ct14-m">${marks}</div>` : ""}
      <div class="ct14-w">${wd.map((v, i) => `<div class="${i === top ? "top" : ""}"><i style="height:${v ? Math.max(14, (v / mx) * 100) : 6}%"></i><small>${"STQQSSD"[i]}</small></div>`).join("")}</div>
      <p>Treina mais <b>${top >= 5 ? "no" : "na"} ${names[top]}</b>, geralmente <b>${per}</b> (por volta das ${bh}h).</p></section>`;
    }),
    (V14.myRecords = () => {
      const R = D().records,
        out = [];
      return (
        [
          ["b1k_run", "1 km"],
          ["b5k_run", "5 km"],
          ["b10k_run", "10 km"],
        ].forEach(([k, l]) => {
          R[k] && out.push([l, Fmt.time(R[k].value)]);
        }),
        R.long_run && out.push(["Mais longa", Fmt.km(R.long_run.value, 1) + " km"]),
        out.length < 2 && R.long_ride && out.push(["Maior pedal", Fmt.km(R.long_ride.value, 1) + " km"]),
        out.slice(0, 4)
      );
    }));
  const profile0 = UI.profile.bind(UI);
  UI.profile = function (...a) {
    const r = profile0(...a),
      hero = $("section.pf3.me");
    if (hero && !$(".ct14"))
      try {
        html(hero, "afterend", V14.card(Game.acts().slice(-60), V14.myRecords()));
      } catch (e) {
        console.error(e);
      }
    return r;
  };
  const prof0 = Cloud.profileOf.bind(Cloud);
  ((Cloud.profileOf = async function (id) {
    const r = await prof0(id);
    return ((V14._other = { id, r }), setTimeout(() => V14.otherCard(id), 60), r);
  }),
    (V14.otherCard = (id) => {
      const O = V14._other,
        a = $(".up3 .up3-30");
      if (!O || O.id !== id || !a || $(".ct14")) return;
      const acts = (O.r.acts || []).map((x) => ({
        start: Date.parse(x.start),
        sport: x.sport,
        distance: x.distance,
        duration: x.duration,
      }));
      html(
        a,
        "afterend",
        V14.card(acts, []) +
          (Cloud.user && id !== Cloud.user.id && acts.length
            ? `<button class="cmp14-btn" data-act="cmp14">${I("activity", "xs")} Comparar comigo</button>`
            : ""),
      );
    }),
    (App.actions.cmp14 = () => {
      const O = V14._other;
      if (!O) return;
      const since = Date.now() - 30 * 864e5,
        nm = esc(((O.r.p || {}).name || "Atleta").split(" ")[0]),
        calc = (L2) => {
          const A = L2.filter((a) => a.start >= since),
            runs = A.filter((a) => a.sport === "run" && a.distance > 500);
          return {
            km: A.reduce((s, a) => s + a.distance, 0) / 1e3,
            n: A.length,
            long: Math.max(0, ...A.map((a) => a.distance)) / 1e3,
            t: A.reduce((s, a) => s + a.duration, 0),
            pace: runs.length
              ? runs.reduce((s, a) => s + a.duration, 0) / (runs.reduce((s, a) => s + a.distance, 0) / 1e3)
              : 0,
          };
        },
        me = calc(Game.acts()),
        ot = calc(
          (O.r.acts || []).map((x) => ({
            start: Date.parse(x.start),
            sport: x.sport,
            distance: x.distance,
            duration: x.duration,
          })),
        ),
        row = (l, a, b, fa, fb, lowerWins) => {
          const w = a === b || !a || !b ? 0 : (lowerWins ? a < b : a > b) ? 1 : 2;
          return `<div class="cmp14-r"><b class="num ${w === 1 ? "w" : ""}">${fa}</b><span>${l}</span><b class="num ${w === 2 ? "w" : ""}">${fb}</b></div>`;
        };
      FX.modal(`<h3>\xDAltimos 30 dias</h3><div class="cmp14"><div class="cmp14-h"><b>Voc\xEA</b><span></span><b>${nm}</b></div>
      ${row("Dist\xE2ncia", me.km, ot.km, Fmt.num(me.km) + " km", Fmt.num(ot.km) + " km")}
      ${row("Treinos", me.n, ot.n, me.n, ot.n)}
      ${row("Tempo em movimento", me.t, ot.t, Fmt.time(me.t), Fmt.time(ot.t))}
      ${row("Maior treino", me.long, ot.long, Fmt.num(me.long) + " km", Fmt.num(ot.long) + " km")}
      ${me.pace || ot.pace ? row("Ritmo m\xE9dio na corrida", me.pace, ot.pace, me.pace ? paceTxt(me.pace) : "--", ot.pace ? paceTxt(ot.pace) : "--", !0) : ""}
      </div><p class="muted">Conta s\xF3 os treinos p\xFAblicos de ${nm}.</p><button class="btn primary" data-m="no">Fechar</button>`);
    }));
  const LOOP = "M30 92C12 66 22 34 58 26s82-10 104 18 8 56-26 66-80 12-106-18Z";
  ((V14.swatch = (c, value) =>
    c === "line"
      ? `<i class="sw" style="background:${value || "conic-gradient(#1F6BFF 0 33%,#12B886 0 66%,#14C2D6 0)"}"></i>`
      : c === "frame"
        ? `<i class="sw ring-sw" style="background:${value || "#1F6BFF"}"></i>`
        : c === "avatar"
          ? `<i class="sw" style="background:${value || "linear-gradient(145deg,#3A3A3C,#1C1C1E)"}"></i>`
          : c === "theme"
            ? `<i class="sw theme-${value || "dark"}"></i>`
            : `<i class="sw fx">${I(value === "fireworks" || !value ? "sparkles" : "activity")}</i>`),
    (V14.preview = (it) => {
      const solid = (v) => (/^#/.test(v) ? v : (v.match(/#[0-9A-Fa-f]{6}/) || ["#1858F0"])[0]);
      return it.cat === "line"
        ? `<svg class="pv14-svg" viewBox="0 0 200 130"><path class="g" d="M0 30h200M0 70h200M0 110h200M50 0v130M110 0v130M165 0v130"/><path d="${LOOP}" fill="none" stroke="${it.value}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="30" cy="92" r="6" fill="#fff" stroke="${it.value}" stroke-width="4"/></svg><small>O tra\xE7ado dos seus treinos no mapa e nos posts</small>`
        : it.cat === "frame"
          ? `<div class="pv14-fr"><span class="pv14-ring" style="background:${it.value}"><span>${UI.avatar("xl")}</span></span><svg class="pv14-svg sm" viewBox="0 0 200 130"><path class="g" d="M0 30h200M0 70h200M0 110h200M50 0v130M110 0v130M165 0v130"/><path d="${LOOP}" fill="${solid(it.value)}" fill-opacity=".28" stroke="${solid(it.value)}" stroke-width="3"/></svg></div><small>A moldura da sua foto e a cor do seu territ\xF3rio no mapa</small>`
          : it.cat === "avatar"
            ? `<span class="pv14-av" style="background:${it.value}">${esc((P().name || "A")[0].toUpperCase())}</span><small>O fundo da sua inicial quando voc\xEA n\xE3o tem foto</small>`
            : it.cat === "theme"
              ? `<div class="pv14-th theme-${it.value}"><b></b><i></i><i></i><u></u></div><small>As cores do app inteiro no modo escuro</small>`
              : `<div class="pv14-fx">${I(it.value === "fireworks" ? "sparkles" : "activity")}</div><small>A comemora\xE7\xE3o que aparece quando voc\xEA termina um treino</small>`;
    }),
    (UI.shopView = function () {
      const Dt = D(),
        cats = [
          ["line", "Cor do tra\xE7ado", "Nos seus treinos e posts"],
          ["frame", "Moldura", "Sua foto e a cor do seu territ\xF3rio"],
          ["avatar", "Avatar", "Fundo da sua inicial"],
          ["theme", "Tema do app", "Cores do modo escuro"],
          ["finish", "Efeito de chegada", "Ao terminar um treino"],
        ],
        def = {
          line: "Cor do esporte",
          frame: "Azul JustGo",
          avatar: "Grafite",
          theme: "Padr\xE3o",
          finish: "Confete",
        },
        row = (c, id, name, sw, eq, own, price) =>
          `<button class="sh14-r ${eq ? "eq" : ""}" data-act="${own ? "equip" : "try14"}" data-v="${own ? c + ":" + (id || "") : id}">${sw}<b>${esc(name)}</b>${eq ? `<em class="in">${I("check", "xs")} Em uso</em>` : own ? '<em class="use">Usar</em>' : `<em class="pr ${Dt.coins < price ? "poor" : ""}">${I("coin", "xs")}<span class="num">${price}</span></em>`}</button>`;
      return `<section class="sh14-w"><div>${I("coin")}<b class="num">${Dt.coins}</b><small>moedas</small></div><p>Voc\xEA ganha moedas treinando, cumprindo miss\xF5es e subindo de liga. Tudo aqui \xE9 visual: nada d\xE1 vantagem. Toque num item para provar antes de comprar.</p></section>
      ${cats
        .map(
          ([c, n, s]) => `<div class="sh14-h"><h2>${n}</h2><small>${s}</small></div><section class="sh14-l">
        ${row(c, "", def[c], V14.swatch(c, ""), !Dt.equipped[c], !0)}
        ${CONFIG.shop
          .filter((x) => x.cat === c)
          .map((it) =>
            row(
              c,
              it.id,
              it.name.replace(/^(Traçado|Moldura|Avatar|Tema|Chegada:) ?/, ""),
              V14.swatch(c, it.value),
              Dt.equipped[c] === it.id,
              Shop.owned(it.id),
              it.price,
            ),
          )
          .join("")}</section>`,
        )
        .join("")}`;
    }),
    (App.actions.try14 = async (el) => {
      const it = Shop.item(el.dataset.v);
      if (!it) return;
      const coins = D().coins,
        miss = it.price - coins;
      (it.cat === "finish" &&
        setTimeout(() => {
          try {
            const old = D().equipped.finish;
            ((D().equipped.finish = it.id), FX.finish(), (D().equipped.finish = old));
          } catch {}
        }, 350),
        !(
          (await FX.modal(`<h3>${esc(it.name)}</h3><div class="pv14">${V14.preview(it)}</div>
      <div class="pv14-p"><span>${I("coin", "xs")}<b class="num">${it.price}</b> moedas</span><small>${miss > 0 ? `faltam ${miss} \xB7 voc\xEA tem ${coins}` : `voc\xEA tem ${coins}`}</small></div>
      <div class="row2"><button class="btn ghost" data-m="no">Agora n\xE3o</button><button class="btn primary" data-m="yes" ${miss > 0 ? "disabled" : ""}>${miss > 0 ? "Moedas insuficientes" : "Comprar e usar"}</button></div>`)) !==
            "yes" || miss > 0
        ) && (Shop.buy(it.id), FX.beep(), FX.toast(`${it.name} equipado!`), UI.progress()));
    }));
})();
