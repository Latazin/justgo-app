/* JustGo 3.0 · Início
   Tela única e explícita: tudo o que aparece no Início é montado aqui, na
   ordem em que aparece. Nenhum outro arquivo deve injetar blocos nesta tela. */
(() => {
  const DW = ["S", "T", "Q", "Q", "S", "S", "D"];
  const sec = (title, body, opts = {}) =>
    `<section class="x-sec ${opts.cls || ""}" ${opts.id ? `id="${opts.id}"` : ""}>` +
    `<header class="x-sec-h"><h2>${title}</h2>${opts.right || ""}</header>${body}</section>`;
  const link = (label, act, v) => `<button data-act="${act}" data-v="${v}">${label}</button>`;
  const safe = (fn) => {
    try {
      return fn() || "";
    } catch (e) {
      console.warn(e);
      return "";
    }
  };

  /* Resumo da semana: distância, meta, barras por dia e três números. */
  function weekCard() {
    const D = Store.data,
      now = Date.now(),
      ws = Game.weekStart(now),
      week = Game.scope("week", now),
      todayI = (new Date().getDay() + 6) % 7,
      goal = D.profile.goalWeek || 10,
      days = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(ws);
        d.setDate(d.getDate() + i);
        const k = Game.dayKey(d);
        return week.filter((a) => Game.dayKey(a.start) === k).reduce((x, a) => x + a.distance, 0) / 1e3;
      }),
      max = Math.max(...days, goal / 5, 1),
      km = Game.km(week),
      time = week.reduce((x, a) => x + a.duration, 0),
      pct = Math.min(100, (km / goal) * 100),
      elev = week.reduce((x, a) => x + (Geo.elevationGain(a.points || []) || 0), 0),
      left = Math.max(0, goal - km);
    return `<section class="x-card x-week tap" data-act="go" data-v="stats" aria-label="Resumo da semana">
      <div class="xw-top">
        <span>Esta semana</span>
        <span>${pct >= 100 ? "Meta batida" : `Faltam <b class="num">${Fmt.num(left)}</b> km`}</span>
      </div>
      <div class="xw-big"><b class="num">${Fmt.num(km)}</b><span>de ${goal} km</span></div>
      <div class="xw-bar" role="progressbar" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
      <div class="xw-chart" aria-hidden="true">${days
        .map(
          (k, i) =>
            `<div class="${i === todayI ? "td" : ""}${i > todayI ? " fu" : ""}"><span><i style="height:${k ? Math.max(8, (k / max) * 100) : 0}%"></i></span><small>${DW[i]}</small></div>`,
        )
        .join("")}</div>
      <dl class="xw-kv">
        <div><dt>Tempo</dt><dd class="num">${Fmt.time(time)}</dd></div>
        <div><dt>Treinos</dt><dd class="num">${week.length}</dd></div>
        <div><dt>Subida</dt><dd class="num">${Math.round(elev)} m</dd></div>
      </dl>
    </section>`;
  }

  /* Começar treino direto no esporte. */
  function quickStart() {
    const P = Store.data.profile,
      mine = (P.sports && P.sports.length ? P.sports : ["run"]).filter((k) => CONFIG.sports[k]).slice(0, 3);
    return `<div class="x-quick" role="group" aria-label="Come\xE7ar treino">${mine
      .map(
        (k) =>
          `<button data-act="qStart" data-v="${k}" style="--c:${CONFIG.sports[k].color}">${I(SPORT_IC[k])}<span>${CONFIG.sports[k].name}</span></button>`,
      )
      .join("")}<button data-act="go" data-v="record" aria-label="Outros esportes">${I("plus")}<span>Outro</span></button></div>`;
  }

  /* Nível, ofensiva, liga e território. */
  function progressCard() {
    const lv = UI.levelLine(),
      streak = Game.streakDays(),
      L = Game.league(Game.monthXp()),
      zones = Zones.mine();
    let un = 0,
      tot = 0,
      done = 0,
      nd = 0;
    try {
      Game.syncUnlocks && Game.syncUnlocks();
      const U = CONFIG.unlocks.filter((u) => Game.relevant(u));
      tot = U.length;
      un = U.filter((u) => Store.data.unlocked[u.id]).length;
      const now = Date.now(),
        day = Game.dailyMissions(now),
        sc = Game.scope("day", now);
      nd = day.length;
      done = day.filter((m) => Game.mProgress(m, sc).cur >= m.value).length;
    } catch {}
    const cell = (label, value, unit, act, v) =>
      `<button data-act="${act}" data-v="${v}"><small>${label}</small><b class="num">${value}</b><span>${unit}</span></button>`;
    return `<div class="x-card">
      <div class="x-stats4">
        ${cell("N\xEDvel", lv.l, esc(Game.title(lv.l)), "go", "progress")}
        ${cell("Ofensiva", streak, streak === 1 ? "dia" : "dias", "go", "progress")}
        ${cell("Liga", L.name, Game.monthXp() + " XP", "sub", "progress:season")}
        ${cell("Territ\xF3rio", zones.length ? Zones.areaTxt(Zones.totalArea(zones)) : "0", zones.length === 1 ? "\xE1rea" : zones.length + " \xE1reas", "go", "mapa")}
      </div>
      <button class="x-row" data-act="sub" data-v="progress:missions">${I("target")}<span class="grow"><b>Miss\xF5es</b></span><span class="x-end num">${done}/${nd} hoje${I("chevronRight")}</span></button>
      <button class="x-row" data-act="sub" data-v="progress:tree">${I("zap")}<span class="grow"><b>Desbloqueios</b></span><span class="x-end num">${un}/${tot}${I("chevronRight")}</span></button>
    </div>`;
  }

  function planCard() {
    const plan = Plans.today();
    if (!plan) return "";
    const t = plan.session
      ? `${esc(plan.session.type)} \xB7 ${Fmt.num(plan.session.km)} km`
      : plan.P.finished
        ? "Plano conclu\xEDdo"
        : "Semana completa";
    return sec(
      "Plano de treino",
      `<div class="x-card"><button class="x-row" data-act="go" data-v="plans">${I("calendar")}<span class="grow"><b>${t}</b><small>${esc(plan.def.name)}</small></span><span class="x-end">${I("chevronRight")}</span></button></div>`,
    );
  }

  function missions() {
    const D = Store.data,
      now = Date.now(),
      daily = Game.dailyMissions(now),
      dDone = daily.filter((m) => D.missionsDone[Game.mKey("d", m, now)]).length;
    return sec(
      "Miss\xF5es de hoje",
      `<div class="x-card"><div class="list flat">${daily.map((m) => UI.missionRow(m, "d", "day")).join("")}</div>
       <button class="x-more" data-act="sub" data-v="progress:missions">Ver todas as miss\xF5es</button></div>`,
      { right: `<span class="x-meta num">${dDone}/${daily.length}</span>` },
    );
  }

  function lastActivity() {
    const D = Store.data,
      recent = [...D.activities].sort((a, b) => b.start - a.start);
    return sec(
      "\xDAltimo treino",
      recent.length
        ? `<div class="x-post">${UI.postCard(recent[0], esc(D.profile.name))}</div>`
        : `<div class="x-card pad x-empty"><b>Seu primeiro treino come\xE7a aqui</b><p>Toque em GO, escolha o esporte e o GPS registra o percurso.</p><button class="btn primary" data-act="go" data-v="record">Gravar treino</button></div>`,
      { right: recent.length ? link("Ver todos", "go", "history") : "" },
    );
  }

  function torch() {
    if (!(Cloud.loggedIn() && Cloud.torchHolding)) return;
    Cloud.torchHolding()
      .then((L) => {
        const el = $("#hTorch");
        if (!el || App.tab !== "home") return;
        const t = L.find((x) => UI.torchLit(x));
        if (!t) return;
        const ready = !!t.pending_act;
        el.innerHTML = `<section class="x-card x-torch" data-act="${ready ? "torchChoose" : "torchOpen"}" data-v="${t.id}">${UI.torchFlame("md")}<div class="grow"><small>${t.last_event === "return" ? "A Tocha voltou para voc\xEA" : "A Tocha est\xE1 com voc\xEA"}</small><b>${ready ? "Escolha para quem passar" : "Treine para passar adiante"}</b><small>${ready ? `Faltam <b>${UI.hoursLeft(t.deadline)}</b> para escolher.` : `${t.legs} ${t.legs === 1 ? "pessoa" : "pessoas"} \xB7 ${Fmt.num(t.total_m / 1e3)} km \xB7 faltam <b>${UI.hoursLeft(t.deadline)}</b>`}</small></div><span class="x-end">${ready ? "Passar" : "Ver"}${I("chevronRight", "xs")}</span></section>`;
      })
      .catch(() => {});
  }

  function moderation() {
    if (!(Cloud.loggedIn() && Cloud.isAdmin)) return;
    Cloud.isAdmin()
      .then(async (ok) => {
        if (!ok || App.tab !== "home") return;
        let n = 0;
        try {
          n = await Cloud.modCount();
        } catch {
          return;
        }
        const el = $("#hMod");
        n &&
          el &&
          (el.innerHTML = `<div class="x-card"><button class="x-row" data-act="modPanel">${I("flag")}<span class="grow"><b>${n} ${n === 1 ? "den\xFAncia aberta" : "den\xFAncias abertas"}</b><small>Revise no painel de modera\xE7\xE3o.</small></span><span class="x-end">${I("chevronRight")}</span></button></div>`);
      })
      .catch(() => {});
  }

  UI.home = function () {
    try {
      Game.claimMissions();
    } catch (e) {
      console.warn(e);
    }
    this.setSportColor(App.sport);
    const D = Store.data,
      first = esc((D.profile.name || "").split(" ")[0]),
      ads = safe(() => Ads.homeCards()),
      community = Cloud.loggedIn()
        ? sec(
            "Da comunidade",
            '<div class="comm-strip" id="hComm"><div class="comm-card sk"></div><div class="comm-card sk"></div></div>',
            { right: link("Ver mais", "go", "social") },
          )
        : "";
    this.render(`${this.header("", "", { brand: !0 })}
    <main class="screen home x-home">
      <section class="x-hello"><div class="grow"><span>${this.today()}</span><h1>${this.greeting()}${first ? `, ${first}` : ""}</h1></div><div id="hWx" class="wx-chip" hidden></div></section>
      ${weekCard()}
      ${quickStart()}
      ${safe(() => this.loginCard())}
      <div id="hMod"></div>
      <div id="hTorch"></div>
      ${safe(() => V14.homeToday())}
      ${safe(() => Pass.homeCard())}
      ${safe(() => this.retroCard())}
      ${sec("Seu progresso", progressCard())}
      ${planCard()}
      ${missions()}
      ${lastActivity()}
      ${ads ? `<div class="x-sec ad8-wrap">${ads}</div>` : ""}
      ${community}
      <section class="x-sec v9-cal">${safe(() => this.homeMonth())}</section>
      <section class="x-sec v9-med">${safe(() => this.homeMedals())}</section>
      ${this.avatarHome ? `<section class="x-sec v9-av">${safe(() => this.avatarHome())}</section>` : ""}
    </main>`);
    this.homeWx();
    this.homeComm();
    torch();
    moderation();
    Pass._introT ||
      (Pass._introT = setTimeout(() => {
        try {
          App.tab === "home" && Store.data.profile.onboarded && Pass.intro();
        } catch {}
      }, 2500));
  };

  /* Começa a gravar já no esporte tocado. */
  App.actions.qStart = (el) => {
    const k = el.dataset.v;
    App.go("record");
    if (CONFIG.sports[k] && App.sport !== k && !App.tracker) {
      App.sport = k;
      UI.record();
    }
  };
})();
