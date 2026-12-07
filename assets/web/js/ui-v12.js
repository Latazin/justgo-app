((() => {
  const SPORT_ICON = (k) => (CONFIG.sports[k] || {}).icon || "target",
    ring = (pct, r = 15) => {
      const C = 2 * Math.PI * r;
      return `<svg class="mr12" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="${r}" class="bg"/><circle cx="18" cy="18" r="${r}" class="fg" stroke-dasharray="${((C * Math.min(100, Math.max(0, pct))) / 100).toFixed(1)} ${C.toFixed(1)}"/></svg>`;
    };
  ((UI.progress = function () {
    const sub = App.sub.progress,
      tabs = this.tabsBar(
        [
          ["missions", "Miss\xF5es"],
          ["tree", "Desbloqueios"],
          ["season", "Liga"],
          ["shop", "Loja"],
        ],
        sub,
        "subTab",
      ),
      body =
        sub === "tree"
          ? this.treeView()
          : sub === "season"
            ? this.seasonView()
            : sub === "shop"
              ? this.shopView()
              : this.missionsView(),
      lv = this.levelLine(),
      xpm = Game.monthXp(),
      L0 = Game.league(xpm),
      D = Store.data,
      streak = Game.streakDays(),
      hero = `<section class="pg12">
        <div class="pg12-top"><div class="pg12-lv"><small>N\xEDvel</small><b class="num">${lv.l}</b></div>
          <div class="grow"><b class="pg12-t">${esc(Game.title(lv.l))}</b><small class="num">${lv.txt} para o n\xEDvel ${lv.l + 1}</small><i class="pg12-bar"><i style="width:${lv.pct}%"></i></i></div></div>
        <div class="pg12-strip">
          <button data-act="go" data-v="history"><small>${I("flame", "xs")} Ofensiva</small><b class="num">${streak}</b><span>${streak === 1 ? "dia" : "dias"}</span></button>
          <button data-act="subTab" data-v="season" style="--c:${L0.color}"><small>${I("crown", "xs")} Liga</small><b>${L0.name}</b><span class="num">${xpm} XP no m\xEAs</span></button>
          <button data-act="subTab" data-v="shop"><small>${I("coin", "xs")} Moedas</small><b class="num">${D.coins}</b><span>na loja</span></button>
        </div></section>`;
    (this.render(
      `${this.back(App.backTo || "profile", "Progresso")}<main class="screen pg12-screen">${hero}${tabs}${body}</main>`,
    ),
      sub === "season" && this.loadSeasonBoard(),
      sub === "tree" &&
        setTimeout(() => {
          const c = $(".tl12-node.cur");
          c && c.scrollIntoView({ block: "center", behavior: "smooth" });
        }, 250));
  }),
    (UI.missionRow = function (m, pre, kind, swap = !1) {
      const now = Date.now(),
        p = Game.mProgress(m, Game.scope(kind, now)),
        done = Store.data.missionsDone[Game.mKey(pre, m, now)],
        ic =
          m.icon ||
          (m.sport && m.sport !== "all" ? SPORT_ICON(m.sport) : m.type === "before" ? "sunrise" : "target"),
        col =
          m.sport && m.sport !== "all" && CONFIG.sports[m.sport]
            ? CONFIG.sports[m.sport].color
            : "var(--brand)",
        near = !done && p.pct >= 60;
      return `<div class="mi12 ${done ? "done" : ""} ${near ? "near" : ""}" style="--c:${col}">
      <span class="mi12-ic">${ring(done ? 100 : p.pct)}<i>${I(done ? "check" : ic, "xs")}</i></span>
      <div class="grow"><b>${esc(m.text)}</b><small class="num">${done ? "Conclu\xEDda" : p.txt}${near ? " \xB7 <em>quase l\xE1</em>" : ""}</small></div>
      <div class="mi12-r"><span class="num">+${m.xp} XP</span>${swap && !done ? `<button class="mi12-sw" data-act="swapDaily" data-v="${m.id}" aria-label="Trocar miss\xE3o">${I("shuffle", "xs")}</button>` : ""}</div>
    </div>`;
    }));
  const ms0 = UI.missionsView.bind(UI);
  ((UI.missionsView = function () {
    const P = Store.data.profile;
    if (!P.missionSports || App.msEditing) return ms0();
    const now = Date.now(),
      mid = new Date();
    mid.setHours(24, 0, 0, 0);
    const left = mid - now,
      h = Math.floor(left / 36e5),
      mm = Math.floor((left % 36e5) / 6e4),
      wd = Math.ceil((Game.weekStart(now) + 7 * 864e5 - now) / 864e5),
      season = Game.seasonal(now),
      sp = Game.mProgress(season, Game.scope("month", now)),
      daily = Game.dailyMissions(now),
      dDone = daily.filter((x) => Store.data.missionsDone[Game.mKey("d", x, now)]).length,
      bonus = Store.data.missionsDone[Game.dailyBonusKey(now)],
      canSwap = !(
        Store.data.dailySwap &&
        Store.data.dailySwap.day === Game.dayKey(now) &&
        Store.data.dailySwap.used
      ),
      weekly = Game.weeklyMissions(),
      wk = Game.km(Game.scope("week", now)),
      mo = Game.km(Game.scope("month", now)),
      goals = Game.has("goals")
        ? `<section class="gl12">
        <div><div class="gl12-h"><b>Semana</b><span class="num"><b>${Fmt.num(wk)}</b> / ${P.goalWeek} km</span></div><i class="gl12-bar"><i style="width:${Math.min(100, (wk / P.goalWeek) * 100)}%"></i></i></div>
        <div><div class="gl12-h"><b>M\xEAs</b><span class="num"><b>${Fmt.num(mo)}</b> / ${P.goalMonth} km</span></div><i class="gl12-bar"><i style="width:${Math.min(100, (mo / P.goalMonth) * 100)}%"></i></i></div>
        <div class="gl12-in"><label><span>Meta semanal</span><input type="number" min="1" data-set="goalWeek" value="${P.goalWeek}"><em>km</em></label><label><span>Meta mensal</span><input type="number" min="1" data-set="goalMonth" value="${P.goalMonth}"><em>km</em></label></div>
      </section>`
        : this.lockedBox(
            "goals",
            '<div class="fake-field"><span>Semana</span><b>12 / 20 km</b><span>M\xEAs</span><b>48 / 80 km</b></div>',
          );
    return `<div class="ms12-sp">${P.missionSports.map((k) => `<span style="--c:${CONFIG.sports[k].color}">${I(CONFIG.sports[k].icon, "xs")}${CONFIG.sports[k].name}</span>`).join("")}<button data-act="msEdit">Trocar esportes</button></div>
      <section class="bn12 ${bonus ? "got" : ""}">
        <div class="bn12-t"><b>${bonus ? "B\xF4nus do dia garantido" : "B\xF4nus do dia"}</b><span class="num">${dDone}/3</span></div>
        <div class="bn12-seg">${daily.map((_, i) => `<i class="${i < dDone ? "on" : ""}"></i>`).join("")}</div>
        <small>${bonus ? `Voc\xEA ganhou +${CONFIG.dailyBonus.xp} XP e +${CONFIG.dailyBonus.coins} moedas hoje.` : `Complete as 3 de hoje e ganhe <b>+${CONFIG.dailyBonus.xp} XP</b> e <b>+${CONFIG.dailyBonus.coins} moedas</b>.`}</small>
      </section>
      <div class="ms12-h"><h2>Hoje</h2><small>renovam em ${h}h ${mm}min</small></div>
      <div class="ms12-l">${daily.map((x) => this.missionRow(x, "d", "day", canSwap)).join("")}</div>
      ${canSwap ? `<p class="ms12-tip">${I("shuffle", "xs")} N\xE3o curtiu alguma? Troque 1 miss\xE3o por dia.</p>` : ""}
      <div class="ms12-h"><h2>Semana</h2><small>${wd} ${wd === 1 ? "dia restante" : "dias restantes"}</small></div>
      <div class="ms12-l">${weekly.map((x) => this.missionRow(x, "w", "week")).join("")}</div>
      <div class="ms12-h"><h2>Evento do m\xEAs</h2><small class="num">+${season.xp} XP</small></div>
      <section class="ev12"><span class="ev12-ic">${I(season.icon || "calendar")}</span><div class="grow"><b>${esc(season.text)}</b><i class="gl12-bar"><i style="width:${Math.min(100, sp.pct)}%"></i></i><small class="num">${sp.txt}</small></div></section>
      <div class="ms12-h"><h2>Metas pessoais</h2></div>${goals}
      <button class="ms12-ch" data-act="sub" data-v="social:challenges">${I("swords")}<div class="grow"><b>Desafie um amigo</b><small>\u201CQuem pedala mais em 7 dias?\u201D Valendo direto no app.</small></div>${I("chevronRight", "xs")}</button>`;
  }),
    (UI.treeView = function () {
      Game.syncUnlocks && Game.syncUnlocks();
      const ALL = CONFIG.unlocks,
        U = ALL.filter((u) => Game.relevant(u)),
        other = ALL.filter((u) => !Game.relevant(u)),
        total = U.length,
        done = U.filter((u) => Game.has(u.id)).length,
        next = Game.nextUnlocks(1)[0],
        tiers = CONFIG.tiers.filter((t) => U.some((u) => u.tier === t.id));
      let km = 0;
      const node = (u) => {
        const on = Game.has(u.id),
          trial = on && !Store.data.unlocked[u.id],
          p = Game.reqProgress(u.req),
          cur = next && next.id === u.id;
        return (
          km++,
          `<button class="tl12-node ${on ? "on" : ""} ${cur ? "cur" : ""}" data-act="unlockInfo" data-v="${u.id}">
        <span class="tl12-dot">${on ? I(trial ? "clock" : "check", "xs") : cur ? `<b class="num">${Math.floor(p.pct)}%</b>` : ""}</span>
        <span class="tl12-ic">${I(u.icon)}</span>
        <div class="grow"><b>${esc(u.name)}</b>${on ? `<small class="ok">${trial ? "Teste de 24 h ativo" : "Liberada"}</small>` : `<small>${esc(Game.reqText(u.req))}</small>${cur || p.pct > 0 ? `<i class="tl12-bar"><i style="width:${p.pct}%"></i></i><small class="num">${p.curTxt}</small>` : ""}`}</div>
        ${on ? "" : I("lock", "xs")}
      </button>`
        );
      };
      return `<section class="tl12-sum"><div><b class="num">${done}<span>/${total}</span></b><small>fun\xE7\xF5es liberadas</small></div><i class="pg12-bar"><i style="width:${(done / Math.max(1, total)) * 100}%"></i></i>
        ${next ? `<button class="tl12-go" data-act="unlockInfo" data-v="${next.id}"><small>Pr\xF3ximo marco</small><b>${esc(next.name)}</b>${I("chevronRight", "xs")}</button>` : `<p class="tl12-all">${I("trophy", "xs")} Voc\xEA liberou tudo!</p>`}</section>
      <div class="tl12">
        <div class="tl12-start"><span>Largada</span></div>
        ${tiers
          .map((t) => {
            const us = U.filter((u) => u.tier === t.id),
              dn = us.filter((u) => Game.has(u.id)).length;
            return `<div class="tl12-tier ${dn === us.length ? "ok" : ""}"><span class="tl12-plate num">${t.id}</span><div><b>${esc(t.name)}</b><small class="num">${dn} de ${us.length}</small></div></div>${us.map(node).join("")}`;
          })
          .join("")}
        <div class="tl12-end"><span>${I("flag", "xs")} Chegada</span></div>
      </div>
      <div class="tr8-sports">${I("activity", "xs")}<span>Mostrando fun\xE7\xF5es de <b>${
        Game.userSports()
          .map((k) => (CONFIG.sports[k] || {}).name)
          .filter(Boolean)
          .join(", ") || "todos os esportes"
      }</b>.${other.length ? ` ${other.length} de outros esportes ficam escondidas.` : ""}</span><button data-act="msEditTree">Mudar</button></div>`;
    }),
    (UI.seasonView = function () {
      const xp = Game.monthXp(),
        L0 = Game.league(xp),
        nx = Game.nextLeague(xp),
        LS = CONFIG.leagues,
        end = new Date();
      (end.setMonth(end.getMonth() + 1, 1), end.setHours(0, 0, 0, 0));
      const days = Math.ceil((end - Date.now()) / 864e5),
        mo = new Date(),
        i0 = LS.findIndex((l) => l.id === L0.id),
        seg = 100 / (LS.length - 1),
        frac = nx ? Math.min(1, (xp - L0.min) / (nx.min - L0.min)) : 0,
        pos = Math.min(100, i0 * seg + frac * seg),
        hist = Object.entries(Store.data.seasons)
          .sort((a, b) => (a[0] < b[0] ? 1 : -1))
          .slice(0, 6);
      return `<section class="lg12" style="--lc:${L0.color}">
        <small class="lg12-k">Temporada de ${MONTHS[mo.getMonth()]} \xB7 termina em ${days} ${days === 1 ? "dia" : "dias"}</small>
        <div class="lg12-h"><h2>Liga ${L0.name}</h2><b class="num">${xp}<small> XP</small></b></div>
        <p class="lg12-p">${nx ? `Faltam <b class="num">${nx.min - xp} XP</b> para a Liga ${nx.name}.` : "Voc\xEA est\xE1 na liga mais alta. Mantenha o ritmo!"}</p>
        <div class="lg12-rule">
          <div class="lg12-track"><i style="width:${pos}%"></i></div>
          <span class="lg12-me" style="left:${pos}%"><b>voc\xEA</b></span>
          ${LS.map((l, i) => `<div class="lg12-stop ${xp >= l.min ? "got" : ""} ${l.id === L0.id ? "cur" : ""}" style="left:${i * seg}%;--c:${l.color}"><i>${I("crown", "xs")}</i><b>${l.name}</b><small class="num">${l.min} XP</small><em class="num">+${l.reward}</em></div>`).join("")}
        </div>
        <small class="lg12-note">${I("coin", "xs")} Moedas que voc\xEA ganha no fim do m\xEAs, conforme a liga. O XP do m\xEAs zera no dia 1\xBA.</small>
      </section>
      <div class="ms12-h"><h2>Ranking do m\xEAs</h2><small>XP ganho em ${MONTHS[mo.getMonth()]}</small></div>
      <div id="seasonBoard">${Cloud.loggedIn() ? '<div class="ra3-sk sm"><b></b><b></b><b></b></div>' : `<button class="ms12-ch" data-act="go" data-v="account">${I("users")}<div class="grow"><b>Dispute com outros atletas</b><small>Entre na sua conta para ver o ranking mensal de XP.</small></div>${I("chevronRight", "xs")}</button>`}</div>
      ${
        hist.length
          ? `<div class="ms12-h"><h2>Temporadas anteriores</h2></div><div class="ms12-l">${hist
              .map(([k, v]) => {
                const l = LS.find((x) => x.id === v.league) || LS[0],
                  [y, m] = k.split("-");
                return `<div class="lg12-old" style="--c:${l.color}"><i>${I("crown", "xs")}</i><div class="grow"><b>${MONTHS[m - 1]} ${y}</b><small>Liga ${l.name}</small></div><b class="num">${v.xp} XP</b></div>`;
              })
              .join("")}</div>`
          : ""
      }`;
    }),
    (UI.board = function (rows, fmt) {
      if (!rows.length)
        return '<p class="ms12-tip">Ningu\xE9m pontuou ainda neste per\xEDodo. Seja o primeiro!</p>';
      const me = Cloud.user && Cloud.user.id,
        top = Number(rows[0].value) || 1;
      return `<div class="bd12">${rows
        .map(
          (
            r,
            i,
          ) => `<button class="bd12-r ${r.user_id === me ? "me" : ""} ${i < 3 ? "p" + (i + 1) : ""}" data-act="userOpen" data-v="${r.user_id}">
      <span class="bd12-pos num">${i + 1}</span>${this.avatarOf(r.name, r.frame, r.avatar, "sm", r.photo)}
      <div class="grow"><b>${esc(r.name)}${UI.vb(r.user_id, r.username)}${r.user_id === me ? " <em>voc\xEA</em>" : ""}</b><i class="bd12-bar"><i style="width:${Math.max(4, (Number(r.value) / top) * 100)}%"></i></i></div>
      <b class="num bd12-v">${fmt(Number(r.value))}</b></button>`,
        )
        .join("")}</div>`;
    }));
})(),
  (Game.claimMissions = function (ts = Date.now()) {
    const D = Store.data;
    if (!D || !D.profile || !D.profile.missionSports) return [];
    const got = [];
    let xp = 0,
      coins = 0;
    const groups = [
      ["d", this.dailyMissions(ts), "day"],
      ["w", this.weeklyMissions(), "week"],
      ["s", [this.seasonal(ts)], "month"],
    ];
    for (const [pre, list, kind] of groups) {
      const scoped = this.scope(kind, ts);
      for (const m of list) {
        const key = this.mKey(pre, m, ts);
        D.missionsDone[key] ||
          (this.mProgress(m, scoped).cur >= m.value &&
            ((D.missionsDone[key] = Date.now()),
            got.push(m),
            (xp += m.xp),
            (coins += m.coins || 0),
            pre === "d" && (D.dailyDoneCount = (D.dailyDoneCount || 0) + 1)));
      }
    }
    const dl = this.dailyMissions(ts),
      bk = this.dailyBonusKey(ts);
    if (
      (got.length &&
        !D.missionsDone[bk] &&
        dl.every((m) => D.missionsDone[this.mKey("d", m, ts)]) &&
        ((D.missionsDone[bk] = Date.now()),
        (xp += CONFIG.dailyBonus.xp),
        (coins += CONFIG.dailyBonus.coins),
        got.push({ text: "B\xF4nus do dia", xp: CONFIG.dailyBonus.xp })),
      !got.length)
    )
      return got;
    const l0 = this.level(D.xp);
    return (
      (D.xp += xp),
      (D.coins += coins),
      D.xpLog.push([Date.now(), xp]),
      Store.save(),
      setTimeout(() => {
        FX.toast(
          got.length === 1
            ? `Miss\xE3o conclu\xEDda: ${got[0].text} \xB7 +${xp} XP`
            : `${got.length} miss\xF5es conclu\xEDdas \xB7 +${xp} XP e +${coins} moedas`,
        );
        const l1 = this.level(D.xp);
        if (l1 > l0 && FX.levelUp)
          try {
            FX.levelUp(l1);
          } catch {}
      }, 400),
      got
    );
  }),
  (() => {
    const wrap = (name) => {
      const f = UI[name].bind(UI);
      UI[name] = function (...a) {
        try {
          Game.claimMissions();
        } catch (e) {
          console.warn(e);
        }
        return f(...a);
      };
    };
    (wrap("home"), wrap("progress"));
  })(),
  (UI.st12Cmp = function (acts, per, from) {
    try {
      const now = Date.now(),
        d0 = new Date(from);
      let pFrom, pTo;
      if (per === "week") ((pFrom = from - 7 * 864e5), (pTo = now - 7 * 864e5));
      else if (per === "month") {
        const a = new Date(d0);
        (a.setMonth(a.getMonth() - 1), (pFrom = a.getTime()));
        const b = new Date(now);
        (b.setMonth(b.getMonth() - 1), (pTo = b.getTime()));
      } else {
        const a = new Date(d0);
        (a.setFullYear(a.getFullYear() - 1), (pFrom = a.getTime()));
        const b = new Date(now);
        (b.setFullYear(b.getFullYear() - 1), (pTo = b.getTime()));
      }
      const cur = acts.filter((a) => a.start >= from).reduce((s, a) => s + a.distance, 0) / 1e3,
        prev =
          acts.filter((a) => a.start >= pFrom && a.start < pTo).reduce((s, a) => s + a.distance, 0) / 1e3,
        nm = per === "week" ? "na semana passada" : per === "month" ? "no m\xEAs passado" : "no ano passado";
      if (!prev && !cur) return "";
      if (!prev)
        return `<p class="st12-cmp up">${I("trending", "xs")} Voc\xEA n\xE3o tinha treinado ${nm} at\xE9 hoje. Bom come\xE7o!</p>`;
      const d = cur - prev,
        up = d >= 0;
      return `<p class="st12-cmp ${up ? "up" : "dn"}"><b class="num">${up ? "\u25B2" : "\u25BC"} ${Fmt.num(Math.abs(d))} km</b> ${up ? "a mais" : "a menos"} que ${nm} at\xE9 hoje</p>`;
    } catch {
      return "";
    }
  }),
  (UI.histView = function () {
    try {
      return localStorage.getItem("justgo_hist_view") || "list";
    } catch {
      return "list";
    }
  }),
  (App.actions.histView = (el) => {
    try {
      localStorage.setItem("justgo_hist_view", el.dataset.v);
    } catch {}
    UI.history();
  }),
  (() => {
    const LAYERS = [
        ["zones", "flag", "Territ\xF3rios", "\xC1reas conquistadas na regi\xE3o, na cor de cada atleta"],
        ["spots", "mapPin", "Pontos", "Lugares famosos e quem est\xE1 treinando l\xE1 agora"],
        ["acts", "activity", "Meus treinos", "Todos os seus trajetos por aqui"],
        ["routes", "route", "Rotas salvas", "Suas rotas e segmentos"],
        ["explore", "compass", "Ruas novas", "Quanto das ruas da \xE1rea voc\xEA j\xE1 percorreu"],
      ],
      lum = (h) => {
        const n = parseInt(h.slice(1), 16),
          r = (n >> 16) & 255,
          g = (n >> 8) & 255,
          b = n & 255;
        return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      },
      V12Color = function (v) {
        if (!v || typeof v != "string") return null;
        const hs = v.match(/#[0-9a-fA-F]{6}/g) || [];
        return hs.length ? hs.sort((a, b) => Math.abs(lum(a) - 0.45) - Math.abs(lum(b) - 0.45))[0] : null;
      };
    ((window.V12Color = V12Color),
      (UI.myZoneColor = function () {
        return V12Color(Shop.val("frame")) || "#1F6BFF";
      }),
      (UI._ownerCol = UI._ownerCol || {}));
    const ownerColor = (z) => (z.mine ? UI.myZoneColor() : UI._ownerCol[z.owner] || UI.zoneColor(z.owner)),
      loadOwnerColors = async (zones) => {
        if (!Cloud.loggedIn()) return;
        const ids = [...new Set(zones.map((z) => z.owner).filter((id) => id && !(id in UI._ownerCol)))];
        if (ids.length)
          try {
            const { data } = await Cloud.sb.from("profiles").select("id,frame").in("id", ids.slice(0, 200));
            (ids.forEach((id) => (UI._ownerCol[id] = null)),
              (data || []).forEach((p) => (UI._ownerCol[p.id] = V12Color(p.frame))),
              App.tab === "mapa" && UI.mapaDraw());
          } catch {}
      };
    ((UI.mapa = function () {
      const lay = App.mapLayers || (App.mapLayers = { zones: !0, acts: !1, routes: !1, spots: !0 });
      lay.spots === void 0 && (lay.spots = !0);
      const on = LAYERS.filter(([k]) => lay[k]);
      this.render(`<main class="maptab mp12">
      <div class="map-wrap"><div id="bigMap" class="big-map"></div>
        <div class="mp12-top">
          <button class="mp12-lay" data-act="mapLayers">${I("layers")}<span>Camadas</span><em class="num">${on.length}</em></button>
          <div class="mp12-on">${on.map(([k, ic]) => `<i title="${k}">${I(ic, "xs")}</i>`).join("")}</div>
          <span class="grow"></span>
          ${Cloud.loggedIn() ? `<button class="mp12-rb" data-act="spotSuggest" aria-label="Sugerir ponto">${I("plus")}</button>` : ""}
          <button class="mp12-rb" data-act="mapCenter" aria-label="Minha posi\xE7\xE3o">${I("nav")}</button>
        </div></div>
      <section class="map-sheet mp12-sheet" id="mapSheet"><i class="m-grip"></i><div class="ra3-sk sm"><b></b><b></b><b></b></div></section>
    </main>`);
      const c = Geo.home(),
        R = Zones.RADIUS_KM * 1e3,
        map = this.map("bigMap", { attr: !0, minZoom: 10, maxZoom: 18, maxBoundsViscosity: 0.9 });
      if (!map) return;
      ((this.bigMap = map), (this.mapCenter = c), map.setView(c, 13));
      const ring = L.circle(c, {
        radius: R,
        color: "#1F6BFF",
        weight: 1.2,
        opacity: 0.45,
        dashArray: "4 8",
        fill: !1,
        interactive: !1,
      }).addTo(map);
      (map.setMaxBounds(ring.getBounds().pad(0.15)),
        (this.mapGroups = {
          acts: L.featureGroup().addTo(map),
          zones: L.featureGroup().addTo(map),
          routes: L.featureGroup().addTo(map),
          spots: L.featureGroup().addTo(map),
        }),
        clearInterval(this._spotT),
        (this._spotT = setInterval(() => {
          if (App.tab !== "mapa") return clearInterval(this._spotT);
          App.mapLayers.spots &&
            Spots.draw(this.bigMap, this.mapGroups.spots)
              .then(() => this.spotList())
              .catch(() => {});
        }, 6e4)),
        Cloud.loggedIn() && Geo.locate(!1).catch(() => {}),
        this.youDot(map, c),
        setTimeout(() => {
          try {
            map.invalidateSize();
          } catch {}
        }, 250),
        (this._zonesCloud = null),
        this.mapaDraw(),
        lay.explore && setTimeout(() => Explore.show(map, !0), 600),
        Cloud.loggedIn() &&
          Cloud.zonesNear(c[0], c[1], Zones.RADIUS_KM)
            .then((z) => {
              ((this._zonesCloud = z), loadOwnerColors(z), this.mapaDraw());
            })
            .catch((e) => {
              (console.error(e), (this._zonesErr = !0), this.mapaDraw());
            }),
        !Geo.hasHome() &&
          "geolocation" in navigator &&
          navigator.geolocation.getCurrentPosition(
            (p) => {
              (Geo.remember(p.coords.latitude, p.coords.longitude), App.tab === "mapa" && this.mapa());
            },
            () => {},
            { enableHighAccuracy: !0, timeout: 15e3 },
          ));
    }),
      (UI.mapaDraw = function () {
        const map = this.bigMap,
          G = this.mapGroups,
          lay = App.mapLayers;
        if (!map || !G || !$("#bigMap")) return;
        (Object.values(G).forEach((g) => {
          g !== G.spots && g.clearLayers();
        }),
          lay.spots && Cloud.loggedIn()
            ? Spots.draw(map, G.spots)
                .then(() => this.spotList())
                .catch(() => {})
            : G.spots.clearLayers());
        const c = this.mapCenter,
          R = Zones.RADIUS_KM * 1e3,
          near = (p) => Geo.dist(p, c) <= R * 1.1,
          me = Cloud.user && Cloud.user.id,
          cloud = this._zonesCloud,
          zones = cloud
            ? cloud.map((z) => ({ ...z, mine: z.owner === me }))
            : Zones.mine().map((z) => ({ ...z, mine: !0, owner_name: Store.data.profile.name }));
        cloud &&
          Cloud.loggedIn() &&
          (Zones.pendingOf(cloud).forEach((z) =>
            zones.push({ ...z, mine: !0, pending: z.why, owner: me, owner_name: Store.data.profile.name }),
          ),
          this._zSynced || ((this._zSynced = !0), setTimeout(() => Zones.sync().catch(() => {}), 800)));
        const inR = zones.filter((z) => near(Zones.center(z.poly)));
        (lay.zones &&
          inR.forEach((z) => {
            const col = ownerColor(z);
            if (
              (L.polygon(z.poly, {
                color: col,
                weight: z.mine ? 2.5 : 1.8,
                fillColor: col,
                fillOpacity: lay.acts ? 0.16 : z.mine ? 0.3 : 0.22,
                dashArray: z.pending ? "6 6" : null,
              })
                .bindPopup(
                  `<div class="mp12-pop"><i style="background:${col}"></i><div><b>${z.pending ? { home: "Sua \xE1rea \xB7 s\xF3 no seu aparelho", private: 'Sua \xE1rea \xB7 treino "S\xF3 eu"', flagged: "Sua \xE1rea \xB7 treino suspeito" }[z.pending] || "Sua \xE1rea (enviando\u2026)" : z.mine ? "Sua \xE1rea" : esc(z.owner_name || "Atleta")}</b><small>${Zones.areaTxt(z.area)}${z.prev_owner_name ? ` \xB7 roubada de ${esc(z.prev_owner_name)}` : ""}</small>${!z.mine && z.owner ? `<button data-act="userOpen" data-v="${z.owner}">Ver perfil</button>` : ""}</div></div>`,
                )
                .addTo(G.zones),
              z.mine && !z.pending && typeof Pass < "u")
            ) {
              const fm = Pass.flagMarker(z);
              fm && fm.addTo(G.zones);
            }
          }),
          lay.acts &&
            Game.acts()
              .filter((a) => a.points && a.points.length > 1 && near(a.points[0]))
              .slice(-80)
              .forEach((a) =>
                L.polyline(Geo.segments(a.points), {
                  color: (CONFIG.sports[a.sport] || CONFIG.sports.run).color,
                  weight: 2.2,
                  opacity: 0.7,
                  interactive: !1,
                }).addTo(G.acts),
              ),
          lay.routes &&
            Store.data.routes
              .filter((r) => r.points.length && near(r.points[0]))
              .forEach((r) =>
                L.polyline(
                  r.points.map((p) => [p[0], p[1]]),
                  { color: "#111317", weight: 4, opacity: 0.85, dashArray: r.segment ? "2 8" : null },
                )
                  .bindPopup(`<b>${esc(r.name)}</b><br>${Fmt.km(r.distance)} km`)
                  .addTo(G.routes),
              ));
        const mineZ = inR.filter((z) => z.mine),
          mineArea = Zones.totalArea(mineZ),
          owners = {};
        inR.forEach((z) => {
          const k = z.owner || "me",
            o =
              owners[k] ||
              (owners[k] = {
                id: z.owner,
                name: z.mine ? "Voc\xEA" : z.owner_name || "Atleta",
                n: 0,
                a: 0,
                mine: z.mine,
                col: ownerColor(z),
              });
          (o.n++, (o.a += z.area));
        });
        const top = Object.values(owners)
            .sort((x, y) => y.a - x.a)
            .slice(0, 5),
          totA = Object.values(owners).reduce((s, o) => s + o.a, 0) || 1,
          sheet = $("#mapSheet");
        sheet &&
          ((sheet.innerHTML = `<i class="m-grip"></i>
      <div class="mp12-h"><div><b>Territ\xF3rio da regi\xE3o</b><small>${I("mapPin", "xs")} ${Zones.RADIUS_KM} km ao seu redor</small></div>${Cloud.loggedIn() ? "" : '<button class="btn primary sm" data-act="go" data-v="account">Entrar</button>'}</div>
      <div class="mp12-st"><div><b class="num">${Zones.areaTxt(mineArea)}</b><small>sua \xE1rea</small></div><div><b class="num">${mineZ.length}</b><small>${mineZ.length === 1 ? "\xE1rea sua" : "\xE1reas suas"}</small></div><div><b class="num">${inR.length}</b><small>na regi\xE3o</small></div></div>
      ${
        top.length
          ? `<div class="mp12-share">${Object.values(owners)
              .sort((x, y) => y.a - x.a)
              .map((o) => `<i style="flex:${o.a};background:${o.col}"></i>`)
              .join("")}</div>
        <div class="mp12-rk">${top.map((o, i) => `<button class="mp12-r ${o.mine ? "me" : ""}" ${o.mine || !o.id ? "" : `data-act="userOpen" data-v="${o.id}"`}><span class="num">${i + 1}</span><i style="background:${o.col}"></i><b class="grow">${esc(o.name)}</b><small class="num">${Zones.areaTxt(o.a)} \xB7 ${Math.round((o.a / totA) * 100)}%</small></button>`).join("")}</div>`
          : `<div class="mp12-empty">${I("flag")}<div><b>Ningu\xE9m conquistou nada aqui ainda</b><small>Feche um circuito correndo ou pedalando e a \xE1rea de dentro vira sua.</small></div></div>`
      }
      <div id="spotList"></div>
      <details class="mp12-how"><summary>${I("info", "xs")} Como conquistar e roubar territ\xF3rio</summary><p>Corra ou pedale e volte ao mesmo ponto, fechando um circuito: a \xE1rea de dentro vira sua. <b>Para roubar</b>, feche um circuito por cima de pelo menos metade da \xE1rea de outra pessoa. ${Shop.val("frame") ? "" : "Compre uma <b>moldura</b> na loja e seu territ\xF3rio ganha a cor dela."}</p></details>
      ${Cloud.loggedIn() ? (this._zonesErr ? '<p class="muted small">N\xE3o foi poss\xEDvel carregar as \xE1reas dos outros atletas agora.</p>' : "") : '<p class="muted small">Sem conta, voc\xEA v\xEA s\xF3 as suas \xE1reas.</p>'}`),
          lay.spots && this.spotList());
      }),
      (App.actions.mapLayers = async () => {
        const lay = App.mapLayers,
          cnt = {
            acts: Game.acts().filter((a) => a.points && a.points.length > 1).length,
            routes: (Store.data.routes || []).length,
          };
        if (
          (await FX.modal(`<h3>Camadas do mapa</h3><div class="mp12-ls">${LAYERS.map(([k, ic, n, d]) => `<label class="mp12-l"><span class="mp12-li">${I(ic)}</span><div class="grow"><b>${n}${cnt[k] != null ? ` <em class="num">${cnt[k]}</em>` : ""}</b><small>${d}</small></div><input type="checkbox" id="ly_${k}" ${lay[k] ? "checked" : ""}><i class="mp12-sw"></i></label>`).join("")}</div>
      <div class="row2"><button class="btn ghost" data-m="no">Cancelar</button><button class="btn primary" data-m="ok">Aplicar</button></div>`)) !==
          "ok"
        )
          return;
        const F = FX.form || {},
          before = { ...lay };
        if (
          (LAYERS.forEach(([k]) => {
            lay[k] = !!F["ly_" + k];
          }),
          lay.routes &&
            !before.routes &&
            !cnt.routes &&
            FX.toast("Voc\xEA ainda n\xE3o salvou rotas. Abra um treino e toque em \u201CSalvar rota\u201D."),
          lay.acts && !before.acts && !cnt.acts && FX.toast("Seus treinos com GPS aparecem aqui."),
          before.explore && !lay.explore)
        )
          try {
            Explore.show(UI.bigMap, !1);
          } catch {}
        UI.mapa();
      }));
  })(),
  (() => {
    const reduce = () => {
        try {
          return matchMedia("(prefers-reduced-motion: reduce)").matches;
        } catch {
          return !1;
        }
      },
      project = (pts, extra, W, H, pad) => {
        const all = [...pts, ...extra.flat()];
        if (all.length < 2) return null;
        const lat0 = (all[0][0] * Math.PI) / 180,
          xy = (p) => [p[1] * Math.cos(lat0), -p[0]],
          P = all.map(xy),
          xs = P.map((p) => p[0]),
          ys = P.map((p) => p[1]),
          minX = Math.min(...xs),
          maxX = Math.max(...xs),
          minY = Math.min(...ys),
          maxY = Math.max(...ys),
          sc = Math.min((W - pad * 2) / (maxX - minX || 1e-9), (H - pad * 2) / (maxY - minY || 1e-9)),
          ox = (W - (maxX - minX) * sc) / 2,
          oy = (H - (maxY - minY) * sc) / 2;
        return (p) => {
          const [x, y] = xy(p);
          return [(ox + (x - minX) * sc).toFixed(1), (oy + (y - minY) * sc).toFixed(1)];
        };
      },
      countUp = (el, to, fmt, ms) => {
        if (!el) return;
        if (reduce()) {
          el.textContent = fmt(to);
          return;
        }
        const t0 = performance.now(),
          step = (t) => {
            const k = Math.min(1, (t - t0) / ms),
              e = 1 - Math.pow(1 - k, 3);
            ((el.textContent = fmt(to * e)), k < 1 && requestAnimationFrame(step));
          };
        requestAnimationFrame(step);
      };
    FX.finale = function (act, res) {
      return new Promise((done) => {
        try {
          const sp = CONFIG.sports[act.sport] || CONFIG.sports.run,
            avg = act.duration ? act.distance / act.duration : 0,
            segs = act.points && act.points.length > 1 ? Geo.segments(act.points) : [],
            loops = (res && res.zones && res.zones.loops) || [],
            nNew = res && res.zones ? res.zones.nNew : 0,
            W = 340,
            H = 300,
            f = segs.length
              ? project(
                  segs.flat(),
                  loops.map((l) => l.poly),
                  W,
                  H,
                  26,
                )
              : null,
            step = Math.max(1, Math.floor(segs.flat().length / 400)),
            path = f
              ? segs
                  .map(
                    (sg) =>
                      "M" +
                      sg
                        .filter((_, i) => i % step === 0 || i === sg.length - 1)
                        .map((p) => f(p).join(","))
                        .join("L"),
                  )
                  .join("")
              : "",
            polys = f
              ? loops
                  .map(
                    (l) => `<path class="fn12-zone" d="M${l.poly.map((p) => f(p).join(",")).join("L")}Z"/>`,
                  )
                  .join("")
              : "",
            last = segs.length && segs[segs.length - 1],
            s0 = f && f(segs[0][0]),
            e0 = f && f(last[last.length - 1]),
            chips = [];
          res &&
            !act.flagged &&
            (chips.push(`<span>${I("zap", "xs")} +${res.xp} XP</span>`),
            res.missions.length &&
              chips.push(
                `<span>${I("target", "xs")} ${res.missions.length} ${res.missions.length === 1 ? "miss\xE3o" : "miss\xF5es"}</span>`,
              ),
            res.records.some((r) => r.broken) &&
              chips.push(`<span class="gold">${I("trophy", "xs")} Recorde!</span>`),
            res.medals.length && chips.push(`<span class="gold">${I("medal", "xs")} Medalha</span>`));
          const zoneTxt = nNew
              ? `+${Zones.areaTxt(res.zones.aNew)} de territ\xF3rio`
              : loops.length
                ? "Circuito fechado"
                : "",
            el = document.createElement("div");
          ((el.className = "fn12"), el.style.setProperty("--c", sp.color));
          const zc = UI.myZoneColor ? UI.myZoneColor() : sp.color;
          (el.style.setProperty("--z", zc),
            (el.innerHTML = `<div class="fn12-in">
          <div class="fn12-k">${I(sp.icon, "xs")} ${esc(sp.name)} conclu\xEDda</div>
          <h2 class="fn12-t">${esc(UI.actTitle(act))}</h2>
          <div class="fn12-art">${f ? `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${polys}<path class="fn12-sh" d="${path}"/><path class="fn12-ln" d="${path}" pathLength="1000"/><circle class="fn12-s" cx="${s0[0]}" cy="${s0[1]}" r="6"/><circle class="fn12-e" cx="${e0[0]}" cy="${e0[1]}" r="7"/></svg>` : `<div class="fn12-noart">${I(sp.icon)}</div>`}
            ${zoneTxt ? `<span class="fn12-zt">${I("flag", "xs")} ${zoneTxt}</span>` : ""}</div>
          <div class="fn12-big"><b class="num" id="fnKm">0,00</b><small>km</small></div>
          <div class="fn12-row"><div><b class="num" id="fnT">0:00</b><small>tempo</small></div><div><b class="num">${Fmt.pace(act.sport, avg)}</b><small>${Fmt.paceUnit(act.sport)}</small></div><div><b class="num">${Game.calories(act)}</b><small>kcal</small></div></div>
          ${chips.length ? `<div class="fn12-ch">${chips.join("")}</div>` : ""}
          <div class="fn12-btns"><button class="btn ghost" data-fn="share">${I("share", "xs")} Compartilhar</button><button class="btn primary" data-fn="ok">Ver resumo</button></div>
        </div>`),
            document.body.appendChild(el),
            requestAnimationFrame(() => el.classList.add("on")));
          const nv = $("#nav");
          (nv && (nv.style.visibility = "hidden"),
            countUp($("#fnKm"), act.distance, (v) => Fmt.km(v), 1400),
            countUp($("#fnT"), act.duration, (v) => Fmt.time(Math.round(v)), 1400),
            setTimeout(() => {
              FX.vibrate([40]);
            }, 300),
            setTimeout(
              () => {
                (el.classList.add("drawn"),
                  FX.vibrate(nNew ? [70, 50, 140] : [90]),
                  nNew && FX.beep && FX.beep([523, 659, 784]));
              },
              reduce() ? 0 : 1800,
            ));
          const close = (how) => {
            (el.classList.remove("on"),
              nv && (nv.style.visibility = ""),
              setTimeout(() => el.remove(), 260),
              how === "share" && setTimeout(() => App.actions.shareCard({ dataset: { v: act.id } }), 280),
              done());
          };
          el.addEventListener("click", (e) => {
            const b = e.target.closest("[data-fn]");
            b && close(b.dataset.fn);
          });
        } catch (e) {
          (console.warn("finale", e), done());
        }
      });
    };
    const cel0 = FX.celebrate.bind(FX);
    FX.celebrate = async function (res) {
      try {
        const act =
          App.tab === "summary" ? [...Store.data.activities].sort((a, b) => b.start - a.start)[0] : null;
        act && res && (FX.finish(), await FX.finale(act, res));
      } catch {}
      return cel0(res);
    };
    const like0 = App.actions.like;
    App.actions.like = async (el) => (el && el.dataset.on !== "1" && FX.vibrate([25]), like0(el));
    const claim0 = Game.claimMissions && Game.claimMissions.bind(Game);
    claim0 &&
      (Game.claimMissions = function (...a) {
        const g = claim0(...a);
        return (g.length && FX.vibrate([60, 40, 60]), g);
      });
  })(),
  (UI.firstRun = function (P) {
    const sp = CONFIG.sports[App.sport] || CONFIG.sports.run;
    FX.modal(
      `<div class="fr12">
      <svg class="fr12-art" viewBox="0 0 220 130" aria-hidden="true">
        <path class="g" d="M0 30h220M0 70h220M0 110h220M40 0v130M100 0v130M160 0v130"/>
        <path class="z" d="M58 94C40 70 52 34 92 30s84 4 82 38-40 44-70 40-36-4-46-14Z"/>
        <path class="r" d="M58 94C40 70 52 34 92 30s84 4 82 38-40 44-70 40-36-4-46-14Z"/>
        <circle cx="58" cy="94" r="7" class="s"/>
      </svg>
      <span class="fr12-k">Tudo pronto, ${esc((P.name || "atleta").split(" ")[0])}!</span>
      <h3>Seu primeiro treino vale territ\xF3rio</h3>
      <p>D\xEA uma volta e termine onde come\xE7ou: a \xE1rea de dentro do circuito vira sua no mapa. Pode ser uma volta no quarteir\xE3o.</p>
      <ul><li>${I("target", "xs")} 3 miss\xF5es de hoje j\xE1 valendo XP</li><li>${I("flag", "xs")} Sua primeira \xE1rea no mapa da cidade</li></ul>
      <div class="row2"><button class="btn ghost" data-m="later">Depois</button><button class="btn primary" data-m="go">${I(sp.icon, "xs")} Gravar agora</button></div>
    </div>`,
    ).then((v) => {
      v === "go" && App.go("record");
    });
  }),
  (() => {
    const fin0 = FX.finale;
    FX.finale = function (act, res) {
      const p = fin0(act, res);
      try {
        if (Store.data.activities.length === 1) {
          const ch =
            $(".fn12-ch") ||
            ($(".fn12-big") && $(".fn12-big").insertAdjacentHTML("afterend", '<div class="fn12-ch"></div>'),
            $(".fn12-ch"));
          ch &&
            ch.insertAdjacentHTML(
              "afterbegin",
              `<span class="gold">${I("sparkles", "xs")} Primeiro treino!</span>`,
            );
        }
      } catch {}
      return p;
    };
  })());
const Funnel = {
  key: "justgo_dev",
  dev() {
    let d = null;
    try {
      d = localStorage.getItem(this.key);
    } catch {}
    if (!d) {
      d = (crypto.randomUUID && crypto.randomUUID()) || String(Math.random()).slice(2) + Date.now();
      try {
        localStorage.setItem(this.key, d);
      } catch {}
    }
    return d;
  },
  once(k) {
    try {
      return localStorage.getItem(k) ? !1 : (localStorage.setItem(k, "1"), !0);
    } catch {
      return !1;
    }
  },
  track(kind, unique) {
    try {
      if (!Cloud.sb) return;
      const day = new Date().toISOString().slice(0, 10);
      if (
        (unique === "day" && !this.once(`jg_ev_${kind}_${day}`)) ||
        (unique === "ever" && !this.once(`jg_ev_${kind}`))
      )
        return;
      Cloud.sb
        .from("app_events")
        .insert({ dev: this.dev(), kind, ver: CONFIG.version })
        .then(
          () => {},
          () => {},
        );
    } catch {}
  },
};
((window.Funnel = Funnel),
  (() => {
    (setTimeout(() => {
      (Funnel.track("first_open", "ever"), Funnel.track("open", "day"));
    }, 3e3),
      document.addEventListener("visibilitychange", () => {
        document.hidden || Funnel.track("open", "day");
      }));
    const fr0 = UI.firstRun.bind(UI);
    UI.firstRun = function (...a) {
      return (Funnel.track("signup", "ever"), fr0(...a));
    };
    const rec0 = UI.record.bind(UI);
    UI.record = function (...a) {
      return (Funnel.track("record_open", "day"), rec0(...a));
    };
    const fa0 = App.finalizeActivity.bind(App);
    App.finalizeActivity = function (act, ...a) {
      const r = fa0(act, ...a);
      return (Funnel.track("activity"), Funnel.track("first_activity", "ever"), r);
    };
  })());
const NativeX = {
  build: 0,
  async ver() {
    if (!Native.on) return 0;
    if (this.build) return this.build;
    const v = await Native.call("version", {}, 5e3).catch(() => null);
    return ((this.build = (v && v.native) || 0), this.build);
  },
};
window.NativeX = NativeX;
const JgWidget = {
  async push() {
    try {
      if (!Native.on || !Store.data || (await NativeX.ver()) < 39) return;
      const P = Store.data.profile,
        wk = Game.km(Game.scope("week", Date.now())),
        goal = P.goalWeek || 10,
        pct = Math.min(100, (wk / goal) * 100),
        st = Game.streakDays();
      await Native.call(
        "widget",
        {
          km: Fmt.num(wk),
          goal: `de ${goal} km \xB7 ${Math.round(pct)}% da meta`,
          pct: String(Math.round(pct)),
          streak: st
            ? `\u{1F525} ${st} ${st === 1 ? "dia" : "dias"} seguidos`
            : "Treine hoje e comece uma ofensiva",
        },
        8e3,
      );
    } catch {}
  },
};
window.JgWidget = JgWidget;
const HC = {
  SPORT: {
    RUNNING: "run",
    RUNNING_TREADMILL: "run",
    BIKING: "ride",
    BIKING_STATIONARY: "ride",
    SWIMMING_POOL: "swim",
    SWIMMING_OPEN_WATER: "swim",
    WALKING: "walk",
    HIKING: "hike",
    SKATING: "skate",
    ROLLER_SKATING: "skate",
    SKATEBOARDING: "board",
    ROWING: "paddle",
    PADDLING: "paddle",
    KAYAKING: "paddle",
    CANOEING: "paddle",
  },
  async ok() {
    return Native.on && (await NativeX.ver()) >= 39;
  },
  async connect() {
    if (!(await this.ok()))
      return FX.modal(
        `<div class="m-hero">${I("watch")}</div><h3>Atualize o app</h3><p class="muted">Para trazer treinos do rel\xF3gio, instale a vers\xE3o mais nova do JustGo pela Play Store.</p><button class="btn primary" data-m="ok">Entendi</button>`,
      );
    const st = await Native.call("hcState", {}, 1e4).catch(() => null);
    if (st && st.granted) return ((Store.data.profile.hcOn = !0), Store.save(), this.import(30));
    if (
      (await FX.modal(
        `<div class="m-hero">${I("watch")}</div><h3>Treinos do rel\xF3gio</h3><p class="muted">O JustGo l\xEA os treinos que seu rel\xF3gio (Samsung, Garmin, Xiaomi, Polar\u2026) salva no <b>Health Connect</b> do Android. S\xF3 leitura: tipo de treino, hor\xE1rio, dist\xE2ncia e calorias.</p><p class="muted small">Treinos do rel\xF3gio n\xE3o t\xEAm trajeto no mapa, ent\xE3o n\xE3o conquistam territ\xF3rio. Valem para km, miss\xF5es, ofensiva e rankings.</p><div class="row2"><button class="btn ghost" data-m="no">Agora n\xE3o</button><button class="btn primary" data-m="yes">Conectar</button></div>`,
      )) !== "yes"
    )
      return;
    const r = await Native.call("hcAsk", {}, 12e4).catch(() => null);
    return r && r.install
      ? FX.toast("Instale ou atualize o Health Connect na Play Store e tente de novo.")
      : !r || !r.ok
        ? FX.toast("Sem permiss\xE3o do Health Connect.")
        : ((Store.data.profile.hcOn = !0), Store.save(), FX.toast("Rel\xF3gio conectado!"), this.import(30));
  },
  async import(days = 7, quiet = !1) {
    try {
      if (!(await this.ok())) return 0;
      const r = await Native.call("hcRead", { days }, 3e4).catch(() => null);
      if (!r || !r.ok) return (quiet || FX.toast("N\xE3o consegui ler o Health Connect agora."), 0);
      const D = Store.data,
        have = new Set(D.activities.map((a) => a.hcId).filter(Boolean));
      let n = 0,
        xp = 0;
      return (
        (r.list || [])
          .sort((a, b) => a.from - b.from)
          .forEach((w) => {
            const sport = this.SPORT[w.type];
            if (!sport || have.has(w.id)) return;
            const dur = Math.round((w.to - w.from) / 1e3);
            if (
              dur < 300 ||
              D.activities.some((a) => Math.abs(a.start - w.from) < 10 * 6e4 && a.sport === sport)
            )
              return;
            const act = {
              id: uid(),
              hcId: w.id,
              sport,
              start: w.from,
              duration: dur,
              elapsed: dur,
              distance: Math.round(w.dist || 0),
              points: [],
              mode: "watch",
              title: "",
              kcal: w.kcal || null,
              src: w.src || "",
            };
            (Game.validate(act), D.activities.push(act));
            const res = Game.process(act);
            ((xp += res.xp || 0), n++, Cloud.publish(act).catch(() => {}));
          }),
        (D.hcLast = Date.now()),
        Store.save(),
        n
          ? (FX.toast(
              `${n} ${n === 1 ? "treino importado" : "treinos importados"} do rel\xF3gio \xB7 +${xp} XP`,
            ),
            JgWidget.push(),
            ["home", "history", "profile"].includes(App.tab) && App.go(App.tab))
          : quiet || FX.toast("Nenhum treino novo no rel\xF3gio."),
        n
      );
    } catch (e) {
      return (console.warn("hc", e), quiet || FX.toast("N\xE3o consegui importar do rel\xF3gio."), 0);
    }
  },
};
((window.HC = HC),
  (App.actions.hcConnect = () => HC.connect()),
  (App.actions.hcImport = () => HC.import(30)),
  (() => {
    (setTimeout(() => JgWidget.push(), 5e3),
      document.addEventListener("visibilitychange", () => {
        document.hidden
          ? JgWidget.push()
          : Store.data &&
            Store.data.profile.hcOn &&
            Date.now() - (Store.data.hcLast || 0) > 3 * 36e5 &&
            HC.import(7, !0);
      }),
      setTimeout(() => {
        Store.data && Store.data.profile.hcOn && HC.import(7, !0);
      }, 7e3));
    const fa = App.finalizeActivity.bind(App);
    App.finalizeActivity = function (...a) {
      const r = fa(...a);
      return (setTimeout(() => JgWidget.push(), 1500), r);
    };
    const set0 = UI.settings.bind(UI);
    UI.settings = function (...a) {
      const r = set0(...a);
      try {
        const g = [...document.querySelectorAll("h3.group")].find((h) => /Treino/.test(h.textContent)),
          list = g && g.nextElementSibling;
        list &&
          Native.on &&
          list.insertAdjacentHTML(
            "afterbegin",
            `<button class="cfg-row tap" data-act="${Store.data.profile.hcOn ? "hcImport" : "hcConnect"}">${this.iconBox("watch")}<div class="grow"><b>Rel\xF3gio e Samsung Health</b><small>${Store.data.profile.hcOn ? `Conectado \xB7 ${Store.data.hcLast ? "\xFAltima busca " + this.ago(Store.data.hcLast) : "buscando treinos"}` : "Traga os treinos do seu rel\xF3gio pelo Health Connect"}</small></div>${I("chevronRight", "chev")}</button>`,
          );
      } catch {}
      return r;
    };
    const his0 = UI.history.bind(UI);
    UI.history = function (...a) {
      const r = his0(...a);
      try {
        const gp = $("#gpxIn");
        gp &&
          Native.on &&
          gp
            .closest("label")
            .insertAdjacentHTML(
              "afterend",
              `<button class="chip-btn" data-act="${Store.data.profile.hcOn ? "hcImport" : "hcConnect"}">${I("watch")}Rel\xF3gio</button>`,
            );
      } catch {}
      return r;
    };
  })(),
  (() => {
    const c0 = Game.calories.bind(Game);
    Game.calories = function (a, ...r) {
      return a && a.kcal > 0 ? Math.round(a.kcal) : c0(a, ...r);
    };
  })(),
  (() => {
    const SEEN = "justgo_st_seen",
      seen = () => {
        try {
          return new Set(JSON.parse(localStorage.getItem(SEEN) || "[]"));
        } catch {
          return new Set();
        }
      },
      markSeen = (id) => {
        try {
          const s = [...seen()];
          s.includes(id) || (s.push(id), localStorage.setItem(SEEN, JSON.stringify(s.slice(-400))));
        } catch {}
      },
      T = (t) => (typeof t == "string" ? Date.parse(t) : t),
      fromRoute = (r) =>
        (r || [])
          .filter((q) => q && q[0] != null)
          .map((q) => (q[4] ? [q[0], q[1], 0, null, 1] : [q[0], q[1], 0]));
    Cloud.stories24 = async function () {
      const ids = await this.following(),
        list = ids.length
          ? await this.acts(
              this.sb
                .from("activities")
                .select("*")
                .in("user_id", ids)
                .gte("start", new Date(Date.now() - 864e5).toISOString())
                .order("start", { ascending: !0 })
                .limit(80),
            )
          : [];
      return this.withReactions(list || []);
    };
    const item = (a, mine) => {
      const p = mine
        ? { name: Store.data.profile.name, photo: Store.data.profile.photo }
        : UI.keep({ id: a.user_id, ...(a.profiles || {}) });
      return {
        id: a.id,
        uid: mine ? Cloud.user && Cloud.user.id : a.user_id,
        p,
        mine,
        sport: a.sport,
        t: T(a.start),
        distance: a.distance,
        duration: a.duration,
        title: UI.actTitle(a),
        caption: mine ? a.caption : (a.stats && a.stats.caption) || "",
        pts: mine ? a.points || [] : fromRoute(a.route),
        photo: UI.photosOf(a)[0] || null,
        liked: a.liked,
        likes: a.likes || 0,
      };
    };
    ((UI._stories = []),
      (UI.socStories = async function () {
        const el = $("#socStories");
        if (!el) return;
        el.classList.add("st12");
        const S = seen(),
          now = Date.now(),
          mineL = Store.data.activities
            .filter((a) => now - a.start < 864e5)
            .sort((a, b) => a.start - b.start)
            .map((a) => item(a, !0)),
          meBtn = `<button class="st" ${mineL.length ? 'data-act="stOpen" data-v="me"' : 'data-act="go" data-v="record"'}><span class="st-ring me ${mineL.length ? "on" : ""}">${this.avatar("st")}${mineL.length ? "" : `<i class="st-plus">${I("plus", "xs")}</i>`}</span><small>${mineL.length ? "Seu story" : "Treinar"}</small></button>`;
        el.innerHTML = meBtn + '<i class="st12-sk"></i><i class="st12-sk"></i><i class="st12-sk"></i>';
        let list = [];
        try {
          list = await Cloud.stories24();
        } catch {}
        if (!$("#socStories")) return;
        const by = new Map();
        list.forEach((a) => {
          (by.has(a.user_id) || by.set(a.user_id, []), by.get(a.user_id).push(item(a, !1)));
        });
        const groups = [...by.values()]
          .map((g) => ({
            uid: g[0].uid,
            p: g[0].p,
            items: g,
            unseen: g.some((x) => !S.has(x.id)),
            last: g[g.length - 1].t,
          }))
          .sort((a, b) => b.unseen - a.unseen || b.last - a.last);
        ((this._stories = [{ uid: "me", p: { name: "Voc\xEA" }, items: mineL, me: !0 }, ...groups]),
          (el.innerHTML =
            meBtn +
            groups
              .map((g, i) => {
                const sp = CONFIG.sports[g.items[g.items.length - 1].sport] || CONFIG.sports.run;
                return `<button class="st" data-act="stOpen" data-v="${i + 1}"><span class="st-ring ${g.unseen ? "on" : "seen"}" style="--c:${sp.color}">${this.avatarOf(g.p.name, g.p.frame, g.p.avatar, "st", g.p.photo)}<i class="st-sp" style="--c:${sp.color}">${I(sp.icon, "xs")}</i></span><small>${esc((g.p.name || "Atleta").split(" ")[0])}</small></button>`;
              })
              .join("") +
            (groups.length
              ? ""
              : '<div class="st-empty"><small>Os treinos dos seus amigos nas \xFAltimas 24 h aparecem aqui como stories.</small></div>')));
      }));
    const SV = { g: 0, i: 0, timer: null, t0: 0, left: 0, DUR: 6e3, el: null },
      art = (it) => {
        const r = typeof V11 < "u" ? V11.routePath(it.pts, 30, 40, 340, 300) : null;
        return r
          ? `<svg class="sv12-rt" viewBox="0 0 400 380" aria-hidden="true"><path class="sh" d="${r.d}"/><path class="ln" d="${r.d}" pathLength="1000"/><circle cx="${r.s[0]}" cy="${r.s[1]}" r="7" class="s"/><circle cx="${r.e[0]}" cy="${r.e[1]}" r="8" class="e"/></svg>`
          : `<div class="sv12-noart">${I((CONFIG.sports[it.sport] || CONFIG.sports.run).icon)}</div>`;
      },
      draw = () => {
        const G = UI._stories[SV.g],
          it = G && G.items[SV.i];
        if (!it) return close();
        const sp = CONFIG.sports[it.sport] || CONFIG.sports.run,
          avg = it.duration ? it.distance / it.duration : 0;
        (it.mine || markSeen(it.id),
          SV.el.style.setProperty("--c", sp.color),
          (SV.el.innerHTML = `<div class="sv12-box">
      <div class="sv12-bars">${G.items.map((_, k) => `<i class="${k < SV.i ? "done" : ""}"><i id="${k === SV.i ? "svBar" : ""}"></i></i>`).join("")}</div>
      <header class="sv12-h"><button class="sv12-who" ${it.mine ? "" : 'data-sv="user"'}>${UI.avatarOf(it.p.name, it.p.frame, it.p.avatar, "sm", it.p.photo)}<b>${esc(it.mine ? "Voc\xEA" : it.p.name || "Atleta")}</b><small>${UI.ago(it.t)}</small></button><button class="sv12-x" data-sv="close" aria-label="Fechar">${I("x")}</button></header>
      <div class="sv12-card ${it.photo ? "ph" : ""}">${it.photo ? `<img src="${esc(it.photo)}" alt="">` : `<svg class="sv12-topo" viewBox="0 0 400 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="${typeof V11 < "u" ? V11.topo(String(it.id).length * 7919 + (it.t % 997), 400, 700) : ""}"/></svg>`}
        <div class="sv12-art">${art(it)}</div>
        <div class="sv12-info"><span class="sv12-sp">${I(sp.icon, "xs")} ${sp.name}</span><h2>${esc(it.title)}</h2>${it.caption ? `<p>${esc(it.caption)}</p>` : ""}
          <div class="sv12-big"><b class="num">${Fmt.km(it.distance)}</b><small>km</small></div>
          <div class="sv12-row"><div><b class="num">${Fmt.pace(it.sport, avg)}</b><small>${Fmt.paceUnit(it.sport)}</small></div><div><b class="num">${Fmt.time(it.duration)}</b><small>tempo</small></div></div></div>
        <button class="sv12-z l" data-sv="prev" aria-label="Anterior"></button><button class="sv12-z r" data-sv="next" aria-label="Pr\xF3ximo"></button>
      </div>
      <footer class="sv12-f">${it.mine ? `<button data-sv="detail">${I("activity", "xs")} Ver treino</button><button data-sv="share">${I("share", "xs")} Compartilhar</button>` : `<button class="sv12-like ${it.liked ? "on" : ""}" data-act="like" data-v="${esc(it.id)}" data-on="${it.liked ? 1 : 0}">${I("heart")}<span class="num">${it.likes || ""}</span></button><button data-sv="cm">${I("message", "xs")} Comentar</button><button data-sv="open">Ver treino ${I("chevronRight", "xs")}</button>`}</footer>
    </div>`),
          (SV.left = SV.DUR),
          play());
      },
      play = () => {
        (clearTimeout(SV.timer), (SV.t0 = Date.now()));
        const b = $("#svBar");
        (b &&
          ((b.style.transition = "none"),
          (b.style.width = `${((SV.DUR - SV.left) / SV.DUR) * 100}%`),
          requestAnimationFrame(() => {
            ((b.style.transition = `width ${SV.left}ms linear`), (b.style.width = "100%"));
          })),
          (SV.timer = setTimeout(next, SV.left)));
      },
      pause = () => {
        (clearTimeout(SV.timer), (SV.left = Math.max(300, SV.left - (Date.now() - SV.t0))));
        const b = $("#svBar");
        if (b) {
          const w = getComputedStyle(b).width;
          ((b.style.transition = "none"), (b.style.width = w));
        }
      },
      next = () => {
        const G = UI._stories[SV.g];
        if (G && SV.i < G.items.length - 1) return (SV.i++, draw());
        let g = SV.g + 1;
        for (; UI._stories[g] && !UI._stories[g].items.length;) g++;
        if (!UI._stories[g] || SV.g === 0) return close();
        ((SV.g = g), (SV.i = 0), draw());
      },
      prev = () => {
        if (SV.i > 0) return (SV.i--, draw());
        if (SV.g > 1) return (SV.g--, (SV.i = 0), draw());
        ((SV.left = SV.DUR), draw());
      },
      close = () => {
        if ((clearTimeout(SV.timer), SV.el)) {
          SV.el.classList.remove("on");
          const e = SV.el;
          (setTimeout(() => e.remove(), 220), (SV.el = null));
        }
        const nv = $("#nav");
        (nv && (nv.style.visibility = ""), App.tab === "social" && UI.socStories());
      };
    App.actions.stOpen = (btn) => {
      const v = btn.dataset.v,
        g = v === "me" ? 0 : +v,
        G = UI._stories[g];
      if (!G || !G.items.length) return;
      ((SV.g = g),
        (SV.i =
          g === 0
            ? 0
            : Math.max(
                0,
                G.items.findIndex((x) => !seen().has(x.id)),
              )),
        (SV.el = document.createElement("div")),
        (SV.el.className = "sv12"),
        document.body.appendChild(SV.el));
      const nv = $("#nav");
      (nv && (nv.style.visibility = "hidden"),
        requestAnimationFrame(() => SV.el && SV.el.classList.add("on")),
        SV.el.addEventListener("click", (e) => {
          const b = e.target.closest("[data-sv]");
          if (!b) return;
          const G2 = UI._stories[SV.g],
            it = G2 && G2.items[SV.i],
            k = b.dataset.sv;
          k === "next"
            ? next()
            : k === "prev"
              ? prev()
              : k === "close"
                ? close()
                : k === "open" || k === "cm"
                  ? (close(), App.actions.raOpen({ dataset: { v: it.id, cm: k === "cm" ? "1" : "" } }))
                  : k === "user"
                    ? (close(), App.actions.userOpen({ dataset: { v: it.uid } }))
                    : k === "detail"
                      ? (close(), App.actions.detail({ dataset: { v: it.id } }))
                      : k === "share" && (close(), App.actions.shareCard({ dataset: { v: it.id } }));
        }));
      let y0 = null;
      (SV.el.addEventListener("pointerdown", (e) => {
        e.target.closest("footer, header") || ((y0 = e.clientY), pause());
      }),
        SV.el.addEventListener("pointerup", (e) => {
          if (y0 == null) return;
          const dy = e.clientY - y0;
          if (((y0 = null), dy > 90)) return close();
          play();
        }),
        draw());
    };
    const back0 = Native.back.bind(Native);
    Native.back = function (...a) {
      if (SV.el) return (close(), "handled");
      const fn = document.querySelector(".fn12 [data-fn=ok]");
      return fn ? (fn.click(), "handled") : back0(...a);
    };
  })(),
  (() => {
    const SEL = ".empty, .soc-empty, .v8-empty, .v9-empty, .mp12-empty, .st-empty",
      mascot = () => {
        try {
          return (Pass.mascotNow && Pass.mascotNow("mz")) || Pass.mascotSvg("egg", 2, "mz");
        } catch {
          return "";
        }
      },
      deco = () => {
        document.querySelectorAll(`#app :is(${SEL}):not(.mz12)`).forEach((el) => {
          const m = mascot();
          if (!m) return;
          el.classList.add("mz12");
          const ic = el.querySelector(":scope > svg.ic, :scope > .ic"),
            wrap = `<span class="mz12-m">${m}</span>`;
          ic ? (ic.outerHTML = wrap) : el.insertAdjacentHTML("afterbegin", wrap);
        });
      };
    let q = !1;
    const run = () => {
        q ||
          ((q = !0),
          requestAnimationFrame(() => {
            ((q = !1), deco());
          }));
      },
      start = () => {
        const app = $("#app");
        if (!app) return setTimeout(start, 500);
        (new MutationObserver(run).observe(app, { childList: !0, subtree: !0 }), run());
      };
    start();
  })());
