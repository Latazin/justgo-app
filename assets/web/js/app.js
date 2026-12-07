const App = {
  tab: "home",
  nav: "home",
  sub: { progress: "missions", history: "mine", social: "discover", profile: "activities" },
  sport: "run",
  swimMode: "pool",
  mode: "free",
  preset: null,
  route: null,
  sim: !1,
  simMult: 5,
  tracker: null,
  coach: null,
  routeLive: null,
  wl: null,
  parents: {
    modPanel: "account",
    clubNew: "social",
    followList: "profile",
    notifs: "home",
    pro: "profile",
    progress: "profile",
    settings: "profile",
    stats: "profile",
    gear: "profile",
    safety: "profile",
    account: "profile",
    plans: "home",
    pool: "record",
    swimSetup: "record",
    search: "social",
    user: "social",
    ract: "social",
    chalPick: "social",
    torch: "social",
    retro: "home",
    atleta: "profile",
    avatarEdit: "profile",
    club: "social",
    history: "home",
    heatmap: "home",
  },
  init() {
    if (
      (Store.load(),
      setTimeout(() => this.statsFix().catch((e) => console.warn(e)), 9e3),
      !Store.data.fixGps1)
    )
      try {
        this.repairActs();
      } catch (e) {
        console.warn(e);
      }
    if (!Store.data.pubAll1) {
      (Store.data.activities.forEach((a) => {
        delete a.private;
      }),
        (Store.data.pubAll1 = 1));
      try {
        Store.save();
      } catch {}
    }
    if (
      (Shop.apply(),
      (this.sport = Store.data.profile.sports[0] || "run"),
      (this.sim = !1),
      "serviceWorker" in navigator && location.protocol !== "file:" && !Native.on)
    ) {
      const had = !!navigator.serviceWorker.controller;
      (navigator.serviceWorker.addEventListener("controllerchange", () => {
        had && !this.tracker && !this._reloaded && ((this._reloaded = !0), location.reload());
      }),
        navigator.serviceWorker
          .register("sw.js", { updateViaCache: "none" })
          .then((r) => r.update())
          .catch(() => {}));
    }
    $("#nav").innerHTML = V8.navHtml();
    let scT = !1;
    (window.addEventListener(
      "scroll",
      () => {
        scT ||
          ((scT = !0),
          requestAnimationFrame(() => {
            scT = !1;
            const s = window.scrollY > 36,
              t = document.querySelector(".top");
            t && t.classList.contains("scrolled") !== s && t.classList.toggle("scrolled", s);
          }));
      },
      { passive: !0 },
    ),
      document.addEventListener("click", (e) => {
        const el = e.target.closest("[data-act]");
        el && this.actions[el.dataset.act] && (e.preventDefault(), this.actions[el.dataset.act](el, e));
      }),
      document.addEventListener("change", (e) => this.onChange(e)),
      document.addEventListener("submit", (e) => {
        e.target.id === "authForm" && (e.preventDefault(), this.auth());
      }),
      document.addEventListener("input", (e) => {
        if (e.target.id === "rtProg" && typeof Retro < "u" && Retro.base) {
          (Retro.playing && Retro.pause(), Retro.seek(+e.target.value / 1e3));
          return;
        }
        if (e.target.classList && e.target.classList.contains("cp-in")) {
          const t = e.target;
          ((t.style.height = "auto"),
            (t.style.height = Math.min(t.scrollHeight, 132) + "px"),
            t.closest(".cp-box").classList.toggle("has", !!t.value.trim()));
        }
        if (e.target.id === "searchQ") {
          clearTimeout(this._sq);
          const q = e.target.value.trim();
          this._sq = setTimeout(() => UI.searchResults(q).catch(() => {}), 300);
        }
      }),
      document.addEventListener("visibilitychange", () => {
        const tr = this.tracker;
        !tr ||
          tr.state === "done" ||
          (document.visibilityState === "visible"
            ? (this.wake(), tr.wakeUp(), Background.update())
            : Store.saveLive(tr.snapshot()));
      }),
      window.addEventListener("pagehide", () => {
        this.tracker && this.tracker.state !== "done" && Store.saveLive(this.tracker.snapshot());
      }),
      window.addEventListener("beforeunload", (e) => {
        this.tracker && this.tracker.state !== "done" && (e.preventDefault(), (e.returnValue = ""));
      }),
      (this._cloudP = Cloud.init().then(() => this.onCloudReady())));
    try {
      const lv = localStorage.getItem("justgo_ver");
      (lv &&
        lv !== CONFIG.version &&
        setTimeout(() => FX.toast(`JustGo atualizado para a vers\xE3o ${CONFIG.version}`), 1500),
        localStorage.setItem("justgo_ver", CONFIG.version));
    } catch {}
    (Geo.locate(!1), this.boot());
  },
  async boot() {
    const t0 = Date.now();
    (Cloud.configured() && (await Promise.race([this._cloudP, new Promise((r) => setTimeout(r, 8e3))])),
      setTimeout(
        () => {
          const sp = $("#splash");
          sp && (sp.classList.add("out"), setTimeout(() => sp.remove(), 500));
        },
        Math.max(0, 650 - (Date.now() - t0)),
      ),
      !this.gate() && this.enterApp(!0));
  },
  gateNeed() {
    if (!Cloud.configured()) return Store.data.profile.onboarded ? null : "local";
    if (!Cloud.sb) {
      let f = null;
      try {
        f = localStorage.getItem("jg_authed");
      } catch {}
      return f && Store.data.profile.onboarded ? null : "welcome";
    }
    return Cloud.user ? (!Cloud.me || !Cloud.me.username ? "setup" : null) : "welcome";
  },
  gate() {
    const n = this.gateNeed();
    return n
      ? (n === "local" ? UI.onboarding(0) : n === "setup" ? UI.setup(App.setupStep || 0) : UI.welcome(), !0)
      : !1;
  },
  afterAuth() {
    const n = this.gateNeed();
    if (n === "setup") return UI.setup(0);
    n ||
      (FX.toast(`Bem-vindo, ${(Cloud.me && Cloud.me.name ? Cloud.me.name : "atleta").split(" ")[0]}!`),
      this.enterApp());
  },
  enterApp(first) {
    if (Cloud.user) {
      const P = Store.data.profile;
      (!P.onboarded || P.name === "Atleta") &&
        ((P.onboarded = !0),
        Cloud.me && Cloud.me.name && P.name === "Atleta" && (P.name = Cloud.me.name),
        Store.save());
    }
    if ((this.go("home"), !first)) return;
    this.checkLive();
    const season = Game.checkSeason();
    season &&
      FX.modal(
        `<div class="unlock"><div class="lock-anim open" style="background:${season.league.color}">${I("crown")}</div><span class="eyebrow">Temporada encerrada</span><h3>Liga ${season.league.name}</h3><p class="muted">Voc\xEA fez ${season.xp} XP no m\xEAs passado.</p><div class="reward"><span>+${season.league.reward} moedas</span></div><button class="btn primary" data-m="ok">Come\xE7ar nova temporada</button></div>`,
      );
  },
  go(tab) {
    (tab !== "record" && this.stopRecWatch(),
      this.tab === "view3d" && tab !== "view3d" && View3D.close(),
      tab === "safety" && (this.from = this.tab),
      tab === "record" &&
        this.tab !== "record" &&
        !this.tracker &&
        Pref("defaultSport") &&
        !this.route &&
        ((this.sport = Pref("defaultSport")),
        this.sport !== "swim" &&
          (this.mode = this.mode === "manual" || this.mode === "set" ? "free" : this.mode)),
      tab === "notifs" &&
        this.tab !== "notifs" &&
        (this.backTo2 = ["home", "profile", "mapa", "social"].includes(this.tab) ? this.tab : "home"),
      tab === "progress" &&
        this.tab !== "progress" &&
        (this.backTo = ["home", "profile", "mapa", "social"].includes(this.tab) ? this.tab : "profile"),
      (this.tab = tab),
      (this.nav = this.parents[tab] || tab));
    const fn = UI[tab];
    ((typeof fn == "function" ? fn : UI.home).call(UI), tab === "settings" && UI.verInfo());
  },
  applyTheme() {
    Shop.apply();
  },
  async auth() {
    const email = ($("#authEmail").value || "").trim(),
      pass = $("#authPass").value || "",
      mode = this.authMode || "signin",
      err = $("#authErr"),
      btn = $("#authBtn"),
      show = (m) => {
        ((err.textContent = m), (err.hidden = !1));
      };
    if (((err.hidden = !0), !/^\S+@\S+\.\S+$/.test(email))) return show("Digite um e-mail v\xE1lido.");
    if (pass.length < 6) return show("A senha precisa ter pelo menos 6 caracteres.");
    if (mode === "signup" && $("#authTerms") && !$("#authTerms").checked)
      return show(
        "Para criar a conta, marque que leu e concorda com os Termos e a Pol\xEDtica de Privacidade.",
      );
    ((btn.disabled = !0), (btn.textContent = mode === "signup" ? "Criando conta\u2026" : "Entrando\u2026"));
    try {
      if (mode === "signup") {
        if (!(await Cloud.signUp(email, pass)).session)
          return (
            (btn.disabled = !1),
            (btn.textContent = "Criar conta"),
            FX.modal(
              `<div class="unlock"><div class="lock-anim open">${I("mail")}</div><h3>Confirme seu e-mail</h3><p class="muted">Enviamos um link para <b>${esc(email)}</b>. Depois de confirmar, \xE9 s\xF3 entrar com sua senha.</p><button class="btn primary" data-m="ok">Ok</button></div>`,
            ).then(() => {
              ((this.authMode = "signin"), this.tab === "gate" ? UI.authx("signin") : UI.account());
            })
          );
        FX.toast("Conta criada!");
      } else (await Cloud.signIn(email, pass), FX.toast("Bem-vindo de volta!"));
    } catch (e) {
      ((btn.disabled = !1),
        (btn.textContent = mode === "signup" ? "Criar conta" : "Entrar"),
        show(Cloud.msg(e)));
    }
  },
  async askNewPassword() {
    const f = await FX.prompt(
      "Crie uma senha nova",
      [["np", "Nova senha", "password", "", "M\xEDnimo de 6 caracteres"]],
      "Salvar senha",
    );
    if (!(!f || !f.np)) {
      if (f.np.length < 6)
        return (FX.toast("A senha precisa ter pelo menos 6 caracteres."), this.askNewPassword());
      try {
        (await Cloud.newPassword(f.np), FX.toast("Senha alterada!"));
      } catch (e) {
        FX.toast(Cloud.msg(e));
      }
    }
  },
  countdown() {
    return new Promise((res) => {
      const el = document.createElement("div");
      ((el.className = "countdown"), document.body.appendChild(el));
      let n = 3;
      const step = () => {
        if (n === 0) {
          ((el.innerHTML = "<b>Vai!</b>"),
            FX.beep([880, 1320]),
            FX.vibrate([200]),
            setTimeout(() => {
              (el.remove(), res());
            }, 450));
          return;
        }
        ((el.innerHTML = `<b>${n}</b><small>Prepare-se</small>`),
          FX.beep([660]),
          FX.vibrate([60]),
          n--,
          setTimeout(step, 850));
      };
      ((el.onclick = () => {
        n = 0;
      }),
        step());
    });
  },
  stopRecWatch() {
    if (this.recWatch != null) {
      try {
        navigator.geolocation.clearWatch(this.recWatch);
      } catch {}
      this.recWatch = null;
    }
  },
  onCloudReady() {
    if (Cloud.configured() && Cloud.ready && !Cloud.user && !this.tracker) {
      this.tab !== "gate" && this.tab && UI.welcome();
      return;
    }
    (setTimeout(() => Cloud.backfill().catch(() => {}), 3e3),
      setTimeout(
        () =>
          Zones.cleanup()
            .catch(() => {})
            .then(() => Zones.recheck())
            .catch(() => {}),
        6e3,
      ),
      Store.data.profile.onboarded &&
        ["home", "progress", "social", "profile", "history", "account", "mapa"].includes(this.tab) &&
        !this.tracker &&
        this.go(this.tab));
  },
  async firstLocate() {
    (await Geo.locate(!1)) && this.tab;
  },
  async wake() {
    if (Pref("keepAwake"))
      try {
        "wakeLock" in navigator && (this.wl = await navigator.wakeLock.request("screen"));
      } catch {}
  },
  release() {
    try {
      this.wl && this.wl.release();
    } catch {}
    this.wl = null;
  },
  async pickInterval() {
    const v = await FX.modal(
      `<h3>Treino intervalado</h3><p class="muted">Avisos sonoros e por voz em cada tiro e recupera\xE7\xE3o.</p><div class="col">${CONFIG.intervals.map((p) => `<button class="btn ghost" data-m="${p.id}">${I("zap")} ${p.name}<small class="inline">${p.rest}s rec.</small></button>`).join("")}<button class="btn ghost" data-m="custom">${I("settings")} Personalizado</button><button class="btn link" data-m="no">Cancelar</button></div>`,
    );
    if (v === "no") return !1;
    if (v === "custom") {
      const f = await FX.prompt(
        "Intervalado personalizado",
        [
          ["iReps", "Repeti\xE7\xF5es", "number", "6"],
          ["iDist", "Dist\xE2ncia de cada tiro (m) \u2014 deixe 0 para usar tempo", "number", "400"],
          ["iDur", "Ou dura\xE7\xE3o de cada tiro (segundos)", "number", "0"],
          ["iRest", "Recupera\xE7\xE3o (segundos)", "number", "90"],
          ["iWarm", "Aquecimento (minutos)", "number", "10"],
        ],
        "Usar",
      );
      if (!f) return !1;
      const reps = Math.max(1, +f.iReps || 6),
        dist = +f.iDist || 0,
        dur = +f.iDur || 0;
      this.preset = {
        id: "custom",
        name: `${reps} \xD7 ${dist ? dist + " m" : dur + " s"}`,
        warm: (+f.iWarm || 0) * 60,
        reps,
        work: dist ? { dist } : { dur: dur || 60 },
        rest: +f.iRest || 0,
        cool: 300,
      };
    } else this.preset = CONFIG.intervals.find((p) => p.id === v);
    return !0;
  },
  async pickRoute() {
    const list = Store.data.routes.filter((r) => r.sport === this.sport);
    if (!list.length)
      return (FX.toast("Nenhuma rota salva para este esporte. Salve uma a partir de uma atividade."), !1);
    const v = await FX.modal(
      `<h3>Treinar em uma rota</h3><div class="col">${list
        .map((r) => {
          const b = Routes.best(r);
          return `<button class="btn ghost" data-m="${r.id}">${I(r.segment ? "flag" : "route")} ${esc(r.name)}<small class="inline">${Fmt.km(r.distance)} km${b ? " \xB7 " + Fmt.time(b.time) : ""}</small></button>`;
        })
        .join("")}<button class="btn link" data-m="no">Cancelar</button></div>`,
    );
    return v === "no" ? !1 : ((this.route = Store.data.routes.find((r) => r.id === v)), !!this.route);
  },
  async startTraining() {
    if ((this.stopRecWatch(), this.sport === "swim" && this.swimMode === "pool"))
      return this.mode === "set" ? this.go("swimSetup") : this.go("pool");
    if (
      (this.mode === "interval" && !this.preset && !(await this.pickInterval())) ||
      (this.mode === "route" && !this.route && !(await this.pickRoute()))
    )
      return;
    if (this.mode === "plan" && !Plans.active()) return this.go("plans");
    if (
      Pref("countdown") &&
      !this._counted &&
      ((this._counted = !0), await this.countdown(), (this._counted = !1), this.tab !== "record")
    )
      return;
    this._lastSplit = null;
    const tr = new Tracker(this.sport, {
      sim: this.sim,
      mult: this.simMult,
      autoPause: Game.has("autopause") && Pref("autoPause"),
      simPath: this.mode === "route" && this.route ? this.route.points : null,
      onUpdate: () => this.onTick(),
      onSplit: (n, t) => this.onSplit(n, t),
      onAwayBack: (d, dt) =>
        FX.toast(`Bem-vindo de volta! +${Fmt.km(d)} km somados enquanto o app estava minimizado.`),
    });
    if (
      ((this.tracker = tr),
      (this.tab = "training"),
      tr.start(),
      Background.start(tr),
      this.sim || Native.call("trainStart", { sport: this.sport, awake: !!Pref("keepAwake") }),
      this.mode === "interval" && this.preset && (this.coach = new Coach(tr, this.preset)),
      this.mode === "route" &&
        this.route &&
        (this.routeLive = { off: !1, left: this.route.distance, ghost: null }),
      UI.training(),
      this.wake(),
      !this.sim && !Store.data.profile.bgTipSeen)
    ) {
      ((Store.data.profile.bgTipSeen = 1), Store.save());
      const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent);
      setTimeout(
        () =>
          FX.modal(
            `<div class="m-ic" style="background:var(--brand-soft);color:var(--brand)">${I("signal")}</div><h3>Pode bloquear a tela</h3><p class="muted">O treino continua gravando com a tela apagada. A dist\xE2ncia, o tempo e o ritmo aparecem na tela de bloqueio, com os bot\xF5es Pausar e Finalizar.</p>${ios ? '<p class="muted small" style="margin-top:10px">No iPhone, deixe o JustGo aberto para o trajeto sair completo no mapa.</p>' : '<p class="muted small" style="margin-top:10px">Prefere ver os n\xFAmeros grandes o tempo todo? Ligue \u201CManter tela acesa\u201D em Configura\xE7\xF5es.</p>'}<button class="btn primary" data-m="ok" style="margin-top:18px">Entendi</button>`,
          ),
        600,
      );
    }
    if ((FX.beep([440, 660]), Pref("voice") && !this.coach)) {
      const t = this.mode === "plan" && Plans.today();
      FX.say(
        t && t.session
          ? `Treino do plano: ${t.session.type}, ${String(t.session.km).replace(".", ",")} quil\xF4metros. Bom treino!`
          : typeof Pass < "u" && Pass.equipped("voice") === "voice-futebol"
            ? "Rola a bola! Come\xE7a a partida, e o atleta sai jogando!"
            : "Treino iniciado. Bom treino!",
      );
    }
    this.liveTimer = setInterval(() => {
      (Store.saveLive(tr.snapshot()), Cloud.liveId && Cloud.liveUpdate(tr));
    }, 12e3);
  },
  onTick() {
    const tr = this.tracker;
    if (
      tr &&
      (this.coach && this.coach.tick(),
      this.route && tr.state === "running" && (this.routeLive = Routes.live(tr, this.route)),
      UI.updateTraining(),
      Native.on && !this.sim)
    ) {
      const n = Date.now(),
        st = tr.state === "running" ? "r" : "p";
      if (n - (this._nl || 0) > 3e3 || st !== this._nls) {
        ((this._nl = n), (this._nls = st));
        const sp = CONFIG.sports[tr.sport] || {};
        Native.call(
          "trainLive",
          {
            name: sp.name || "Treino",
            dist: tr.distance,
            moving: tr.moving,
            paused: st === "p",
            speed: Fmt.isSpeed(tr.sport),
            color: sp.color || "#1858F0",
          },
          5e3,
        );
      }
    }
  },
  onSplit(n, t) {
    const tr = this.tracker;
    if ((FX.vibrate([90, 60, 90]), Pref("voice") && !tr.stale && !(this.coach && !this.coach.done))) {
      const kmh = Math.min(
          (tr.distance / Math.max(1, tr.moving / 1e3)) * 3.6,
          (CONFIG.sports[tr.sport] || {}).maxKmh || 60,
        ),
        pace = Fmt.isSpeed(tr.sport)
          ? `velocidade m\xE9dia de ${Math.round(kmh)} quil\xF4metros por hora`
          : `ritmo do \xFAltimo quil\xF4metro: ${FX.spokenTime(t)}`;
      let extra = "";
      if (Game.has("voice")) {
        const prev = this._lastSplit;
        if (((extra = ` ${pace}.`), prev && !Fmt.isSpeed(tr.sport))) {
          const d = Math.round(t - prev);
          Math.abs(d) >= 3 &&
            (extra +=
              d < 0
                ? ` ${-d} segundos mais r\xE1pido que o anterior.`
                : ` ${d} segundos mais lento que o anterior.`);
        }
      }
      ((this._lastSplit = t),
        FX.say(
          typeof Pass < "u" && Pass.equipped("voice") === "voice-futebol"
            ? Pass.narrate(n, tr, t)
            : `Quil\xF4metro ${n}. Tempo total: ${FX.spokenTime(tr.moving / 1e3)}.${extra}`,
        ));
    }
    Game.has("splits") && FX.toast(`Km ${n}: ${Fmt.time(t)}`);
  },
  async finishTraining() {
    const tr0 = this.tracker,
      logged = Cloud.loggedIn(),
      defTitle = UI.actTitle({ start: tr0.startTs || Date.now(), sport: tr0.sport });
    if (
      (await FX.modal(`<div class="finish"><h3>Finalizar treino</h3><p class="muted num">${Fmt.km(tr0.distance)} km \xB7 ${Fmt.time(tr0.moving / 1e3)}</p>
      <span class="fin-lbl">Esporte</span>
      <div class="fin-sports">${Object.entries(CONFIG.sports)
        .map(
          ([k, sp]) =>
            `<label><input type="radio" name="finSport" value="${k}" ${k === tr0.sport ? "checked" : ""}><span style="--c:${sp.color}">${I(SPORT_IC[k])}${sp.name}</span></label>`,
        )
        .join("")}</div>
      <label class="field fin-t"><span>T\xEDtulo</span><input id="finTitle" maxlength="60" placeholder="${esc(defTitle)}"></label>
      <label class="field fin-cap"><span>Legenda <em>aparece no post</em></span><textarea id="finCap" maxlength="280" rows="3" placeholder="Como foi? Conte para a galera\u2026"></textarea></label>
      <span class="fin-lbl">Quem pode ver</span>
      <div class="fin-vis">
        <label><input type="radio" name="finVis" value="public" checked><span>${I("globe")}<b>P\xFAblico</b><small>${logged ? "Aparece no feed e no Descobrir, e disputa territ\xF3rio" : "\xC9 publicado quando voc\xEA entrar na sua conta"}</small></span></label>
        <label><input type="radio" name="finVis" value="private"><span>${I("lock")}<b>S\xF3 eu</b><small>Fica salvo s\xF3 para voc\xEA</small></span></label>
      </div>
      <div class="row2"><button class="btn ghost" data-m="no">Voltar ao treino</button><button class="btn primary" data-m="yes">${logged ? "Publicar treino" : "Salvar treino"}</button></div></div>`)) !==
        "yes" ||
      !this.tracker
    )
      return;
    const F = FX.form || {},
      tr = this.tracker;
    (tr.stop(),
      this.release(),
      Background.stop(),
      Native.call("trainStop"),
      clearInterval(this.liveTimer),
      Store.clearLive(),
      Cloud.liveStop());
    const act = tr.toActivity();
    if (
      (F.finSport && CONFIG.sports[F.finSport] && (act.sport = F.finSport),
      F.finTitle && F.finTitle.trim() && (act.title = F.finTitle.trim().slice(0, 60)),
      F.finCap && F.finCap.trim() && (act.caption = F.finCap.trim().slice(0, 280)),
      (act.private = F.finVis === "private"),
      this.coach && (act.workout = this.coach.summary()),
      this.route && (act.routeId = this.route.id),
      (this.tracker = null),
      (this.coach = null),
      (this.routeLive = null),
      this.mode === "interval" && (this.preset = null),
      act.distance < 20 &&
        !(await FX.confirm(
          "Treino muito curto",
          "Menos de 20 metros registrados. Quer salvar mesmo assim?",
          "Salvar",
        )))
    )
      return (FX.toast("Treino descartado."), this.go("home"));
    this.finalizeActivity(act);
  },
  finalizeActivity(act) {
    (Game.validate(act), Store.data.activities.push(act), Store.save());
    const res = Game.process(act);
    ((this.tab = "summary"),
      (this.nav = "home"),
      UI.summary(act, res, !0),
      act.flagged && FX.beep([300, 200]),
      FX.celebrate(res),
      Game.fetchWeather(act).then((w) => {
        if (!w) return;
        const el = $("#sWeather");
        (el &&
          (el.innerHTML = `${I(w.weather.rain >= 0.2 ? "cloudRain" : "cloud", "xs")} ${Math.round(w.weather.temp)}\xB0C`),
          w.medal && (FX.toast("Medalha: Treino na chuva!"), FX.beep([659, 784, 988])));
      }),
      Cloud.publish(act)
        .then(() => this.torchAfter(act))
        .catch(() => {}),
      Elev.apply(act)
        .then((ch) => {
          ch &&
            (Store.save(),
            act.pub && Cloud.publish(act).catch(() => {}),
            App.tab === "detail" && $("#sWeather") && UI.summary(act, null, !1));
        })
        .catch(() => {}),
      res.zones &&
        res.zones.loops.length &&
        !act.private &&
        Zones.claim(act, res.zones.loops)
          .then((r) => {
            if (!r) return;
            const names = [...new Set(r.stolen.map((z) => z.owner_name || "outro atleta"))];
            r.stolen.length
              ? (FX.beep([523, 659, 784, 1047]),
                FX.toast(
                  `Voc\xEA roubou ${r.stolen.length} \xE1rea${r.stolen.length > 1 ? "s" : ""} de ${names.join(", ")}!`,
                ))
              : r.created.length &&
                FX.toast(`\xC1rea conquistada: ${Zones.areaTxt(r.created.reduce((x, z) => x + z.area, 0))}`);
          })
          .catch((e) => console.error(e)));
  },
  async torchAfter(act) {
    if (!Cloud.loggedIn() || act.private || act.flagged || act.mode === "sim" || !act.pub) return;
    let L = [];
    try {
      L = await Cloud.torchHolding(!0);
    } catch {
      return;
    }
    const t = L.find((x) => UI.torchLit(x));
    if (t) {
      try {
        if (!t.pending_act) {
          const dl = await Cloud.torchReady(t.id, act.id);
          (dl && (t.deadline = dl), (t.pending_act = act.id));
        }
      } catch (e) {
        console.warn("tocha", e);
        return;
      }
      setTimeout(() => UI.torchPassSheet(t, !0), 1400);
    }
  },
  async adjustPhoto() {
    const P = Store.data.profile,
      src = P.photoSrc || P.photo;
    if (src)
      try {
        const r = await fetch(
            src.startsWith("data:") ? src : src + (src.includes("?") ? "&" : "?") + "r=" + Date.now(),
            { mode: "cors" },
          ),
          img = await createImageBitmap(await r.blob());
        return this.setPhotoImg(img, !1);
      } catch {
        FX.toast("N\xE3o deu para abrir a foto. Tente trocar por uma nova.");
      }
  },
  async addActPhoto(id, file) {
    const a = this.find(id);
    if (!a) return;
    if (!Cloud.loggedIn()) return FX.toast("Entre na sua conta para adicionar fotos aos treinos.");
    if (UI.photosOf(a).length >= 2) return FX.toast("M\xE1ximo de 2 fotos por treino.");
    let img;
    try {
      img = await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      img = await new Promise((ok) => {
        const i = new Image();
        ((i.onload = () => ok(i)), (i.onerror = () => ok(null)), (i.src = URL.createObjectURL(file)));
      });
    }
    if (!img) return FX.toast("N\xE3o deu para abrir essa imagem.");
    const k = Math.min(1, 1280 / Math.max(img.width, img.height)),
      c = document.createElement("canvas");
    ((c.width = Math.round(img.width * k)), (c.height = Math.round(img.height * k)));
    const g = c.getContext("2d");
    if (
      ((g.imageSmoothingQuality = "high"), g.drawImage(img, 0, 0, c.width, c.height), !(await Mod.guard(c)))
    )
      return;
    const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.82));
    FX.toast("Enviando foto\u2026");
    try {
      const r = await Cloud.uploadActPhoto(a.id, blob);
      ((a.photos = [...(a.photos || []).filter((p) => p && (p.url || typeof p == "string")), r].slice(0, 2)),
        Store.save(),
        a.private || Cloud.publish(a).catch(() => {}),
        FX.toast("Foto adicionada!"));
    } catch (e) {
      (console.warn("foto treino", e),
        FX.toast(
          /bucket|not found|policy|row-level/i.test(String(e && (e.message || e.error)))
            ? "Falta configurar as fotos de treino no Supabase (SQL)."
            : "N\xE3o deu para enviar a foto agora.",
        ));
    }
    this.tab === "detail" && UI.summary(a, null, !1);
  },
  async setPhoto(file) {
    if (!/^image\//.test(file.type || "image/")) return FX.toast("Escolha uma imagem.");
    let img;
    try {
      img = await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      img = await new Promise((ok, no) => {
        const i = new Image();
        ((i.onload = () => ok(i)), (i.onerror = no), (i.src = URL.createObjectURL(file)));
      }).catch(() => null);
    }
    return img ? this.setPhotoImg(img, !0) : FX.toast("N\xE3o deu para abrir essa imagem.");
  },
  async setPhotoImg(img, isNew) {
    if (!(await Mod.guard(img))) return;
    const crop = await this.cropPhoto(img);
    if (!crop) return;
    const S = 320,
      c = document.createElement("canvas");
    c.width = c.height = S;
    const g = c.getContext("2d");
    ((g.imageSmoothingQuality = "high"),
      (g.fillStyle = "#fff"),
      g.fillRect(0, 0, S, S),
      g.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sw, 0, 0, S, S));
    const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.86)),
      P = Store.data.profile;
    if (
      ((P.photo = c.toDataURL("image/jpeg", 0.7)),
      Store.save(),
      this.tracker || this.go(this.tab),
      !Cloud.loggedIn())
    )
      return FX.toast("Foto salva neste aparelho. Entre na conta para os outros verem.");
    try {
      if (
        ((P.photo = await Cloud.uploadPhoto(blob)),
        Store.save(),
        FX.toast("Foto de perfil atualizada!"),
        isNew)
      ) {
        const k = Math.min(1, 1280 / Math.max(img.width, img.height)),
          o = document.createElement("canvas");
        ((o.width = Math.round(img.width * k)),
          (o.height = Math.round(img.height * k)),
          o.getContext("2d").drawImage(img, 0, 0, o.width, o.height));
        const ob = await new Promise((r) => o.toBlob(r, "image/jpeg", 0.85));
        try {
          ((P.photoSrc = await Cloud.uploadPhotoSrc(ob)), Store.save());
        } catch {}
      }
    } catch (e) {
      (console.warn("foto", e),
        FX.toast(
          /bucket|not found|column|photo/i.test(String(e && (e.message || e.error)))
            ? "Falta configurar as fotos no Supabase (SQL do avatars)."
            : "N\xE3o deu para enviar a foto agora. Ela ficou salva neste aparelho.",
        ));
    }
  },
  async statsFix() {
    const D = Store.data;
    if (D.statsV >= 3) return;
    const list = [...D.activities].sort((a, b) => b.start - a.start);
    let n = 0,
      fail = 0;
    for (const a of list) {
      if (App.tracker) return;
      let ch = !1;
      try {
        ch = (await Elev.apply(a)) || ch;
      } catch {
        fail++;
      }
      if (a.points && a.points.length && !(a.weather && a.weather.v === 2))
        try {
          ch = !!(await Game.fetchWeather(a, !0)) || ch;
        } catch {}
      (ch && (n++, Store.save(), a.pub && Cloud.publish(a).catch(() => {})),
        await new Promise((r) => setTimeout(r, 150)));
    }
    (fail || (D.statsV = 3),
      Store.save(),
      n &&
        FX.toast(
          `Estat\xEDsticas revisadas em ${n} treino${n > 1 ? "s" : ""}: relevo e clima mais precisos.`,
        ));
  },
  repairActs() {
    const D = Store.data,
      changed = [];
    (D.activities.forEach((a) => {
      const P = a.points;
      if (!P || P.length < 3 || a.mode === "pool") return;
      const out = [P[0]];
      for (let i = 1; i < P.length; i++) {
        const q = P[i],
          last = out[out.length - 1],
          dt = (q[2] - last[2]) / 1e3;
        (!q[4] && !q[5] && dt < 0.8 && Geo.dist(last, q) < 25 && i < P.length - 1) || out.push(q);
      }
      if (out.length === P.length) return;
      let dist = 0;
      const splits = [];
      let mv = 0,
        lastSplit = 0;
      for (let i = 1; i < out.length; i++) {
        if (out[i][4]) continue;
        const d = Geo.dist(out[i - 1], out[i]),
          dt = (out[i][2] - out[i - 1][2]) / 1e3;
        for (dist += d, dt > 0 && d / dt > 0.3 && (mv += dt); dist >= (splits.length + 1) * 1e3;)
          (splits.push(Math.round(mv - lastSplit)), (lastSplit = mv));
      }
      ((a.points = out),
        Math.abs(dist - a.distance) > 5 &&
          ((a.fixedFrom = a.distance),
          (a.distance = Math.round(dist)),
          a.splits && a.splits.length && splits.length && (a.splits = splits),
          changed.push(a)));
    }),
      (D.fixGps1 = 1),
      Store.save(),
      changed.length &&
        (setTimeout(() => {
          changed.forEach((a) => {
            a.pub && Cloud.publish(a).catch(() => {});
          });
        }, 8e3),
        setTimeout(
          () =>
            FX.toast(
              `${changed.length} treino${changed.length > 1 ? "s" : ""} com GPS corrigido${changed.length > 1 ? "s" : ""} (dist\xE2ncia mais precisa).`,
            ),
          2500,
        )));
  },
  cropPhoto(img) {
    return new Promise((done) => {
      const W = Math.min(window.innerWidth - 72, 360),
        dpr = Math.min(2, window.devicePixelRatio || 1),
        el = document.createElement("div");
      ((el.className = "crop"),
        (el.innerHTML = `<div class="crop-box"><h3>Ajustar foto</h3><p class="muted small">Arraste para centralizar \xB7 use dois dedos ou a barra para aproximar</p>
        <div class="crop-stage" style="width:${W}px;height:${W}px"><canvas width="${W * dpr}" height="${W * dpr}" style="width:${W}px;height:${W}px"></canvas></div>
        <div class="crop-zoom">${I("minus")}<input type="range" min="100" max="400" value="100" aria-label="Zoom">${I("plus")}</div>
        <div class="row2"><button class="btn ghost" data-c="no">Cancelar</button><button class="btn primary" data-c="ok">Usar foto</button></div></div>`),
        document.body.appendChild(el));
      const cv = el.querySelector("canvas"),
        g = cv.getContext("2d"),
        rng = el.querySelector("input"),
        iw = img.width,
        ih = img.height,
        base = W / Math.min(iw, ih);
      let s = base,
        x = (W - iw * s) / 2,
        y = (W - ih * s) / 2;
      const clamp = () => {
          ((s = Math.max(base, Math.min(base * 4, s))),
            (x = Math.min(0, Math.max(W - iw * s, x))),
            (y = Math.min(0, Math.max(W - ih * s, y))));
        },
        draw = () => {
          (g.setTransform(dpr, 0, 0, dpr, 0, 0),
            g.clearRect(0, 0, W, W),
            g.drawImage(img, x, y, iw * s, ih * s),
            g.save(),
            (g.fillStyle = "rgba(8,12,24,.55)"),
            g.beginPath(),
            g.rect(0, 0, W, W),
            g.arc(W / 2, W / 2, W / 2 - 2, 0, Math.PI * 2, !0),
            g.fill("evenodd"),
            g.restore(),
            (g.strokeStyle = "rgba(255,255,255,.9)"),
            (g.lineWidth = 2),
            g.beginPath(),
            g.arc(W / 2, W / 2, W / 2 - 2, 0, Math.PI * 2),
            g.stroke());
        },
        zoomAt = (ns, cx, cy) => {
          const k = ns / s;
          ((x = cx - (cx - x) * k),
            (y = cy - (cy - y) * k),
            (s = ns),
            clamp(),
            (rng.value = Math.round((s / base) * 100)),
            draw());
        },
        pts = new Map();
      let pinch = null;
      const pos = (e) => {
        const r = cv.getBoundingClientRect();
        return [e.clientX - r.left, e.clientY - r.top];
      };
      (cv.addEventListener("pointerdown", (e) => {
        if ((cv.setPointerCapture(e.pointerId), pts.set(e.pointerId, pos(e)), pts.size === 2)) {
          const [a, b] = [...pts.values()];
          pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s };
        }
      }),
        cv.addEventListener("pointermove", (e) => {
          if (!pts.has(e.pointerId)) return;
          const p = pos(e),
            old = pts.get(e.pointerId);
          if ((pts.set(e.pointerId, p), pts.size === 2 && pinch)) {
            const [a, b] = [...pts.values()],
              d = Math.hypot(a[0] - b[0], a[1] - b[1]);
            zoomAt(pinch.s * (d / pinch.d), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
          } else pts.size === 1 && ((x += p[0] - old[0]), (y += p[1] - old[1]), clamp(), draw());
        }));
      const up = (e) => {
        (pts.delete(e.pointerId), pts.size < 2 && (pinch = null));
      };
      (cv.addEventListener("pointerup", up),
        cv.addEventListener("pointercancel", up),
        cv.addEventListener(
          "wheel",
          (e) => {
            e.preventDefault();
            const p = pos(e);
            zoomAt(s * (e.deltaY < 0 ? 1.1 : 0.9), p[0], p[1]);
          },
          { passive: !1 },
        ),
        rng.addEventListener("input", () => zoomAt(base * (rng.value / 100), W / 2, W / 2)),
        el.addEventListener("click", (e) => {
          const b = e.target.closest("[data-c]");
          b && (el.remove(), done(b.dataset.c === "ok" ? { sx: -x / s, sy: -y / s, sw: W / s } : null));
        }),
        (this._cropEl = el),
        draw());
    });
  },
  async checkLive() {
    const s = Store.loadLive();
    if (!s || !s.points) return;
    const ok = await FX.confirm(
      "Treino n\xE3o finalizado",
      `Encontramos um treino de ${CONFIG.sports[s.sport].name.toLowerCase()} com ${Fmt.km(s.distance)} km que n\xE3o foi salvo. Quer salvar?`,
      "Salvar",
    );
    (Store.clearLive(),
      ok &&
        this.finalizeActivity({
          id: uid(),
          sport: s.sport,
          start: s.startTs,
          duration: Math.round(s.moving / 1e3),
          elapsed: Math.round((s.savedAt - s.startTs) / 1e3),
          distance: Math.round(s.distance),
          points: s.points,
          splits: s.splits,
          mode: s.sim ? "sim" : "gps",
        }));
  },
  phoneLink(text) {
    let ph = (Store.data.trusted.phone || "").replace(/\D/g, "");
    return (
      ph && ph.length <= 11 && (ph = "55" + ph),
      `https://wa.me/${ph}?text=${encodeURIComponent(text)}`
    );
  },
  async shareLive() {
    const T = Store.data.trusted,
      tr = this.tracker;
    if (Cloud.loggedIn())
      try {
        const link = Cloud.liveId
          ? this._liveLink
          : (this._liveLink = await Cloud.liveStart(tr ? tr.sport : this.sport));
        tr && Cloud.liveUpdate(tr);
        const b = $("#tLive");
        b && b.classList.add("on");
        const text = `Estou treinando com o JustGo. Acompanhe minha localiza\xE7\xE3o ao vivo: ${link}`;
        if (navigator.share && !T.phone)
          try {
            await navigator.share({ title: "JustGo ao vivo", text, url: link });
            return;
          } catch {
            return;
          }
        window.open(this.phoneLink(text), "_blank");
        return;
      } catch (e) {
        console.error(e);
      }
    const last = tr && tr.points[tr.points.length - 1],
      send = (lat, lng) =>
        window.open(
          this.phoneLink(
            `Estou treinando agora. Minha localiza\xE7\xE3o: https://maps.google.com/?q=${lat.toFixed(5)},${lng.toFixed(5)}`,
          ),
          "_blank",
        );
    if (last) return send(last[0], last[1]);
    navigator.geolocation.getCurrentPosition(
      (p) => send(p.coords.latitude, p.coords.longitude),
      () => FX.toast("N\xE3o consegui pegar sua localiza\xE7\xE3o."),
      { enableHighAccuracy: !0, timeout: 1e4 },
    );
  },
  onChange(e) {
    if (e.target.id === "rtProg") {
      (Retro.pause(), Retro.seek(+e.target.value / 1e3));
      return;
    }
    if (e.target.id === "actPhotoIn") {
      const f = e.target.files && e.target.files[0],
        id = e.target.dataset.id;
      ((e.target.value = ""), f && this.addActPhoto(id, f));
      return;
    }
    if (e.target.id === "photoIn") {
      const f = e.target.files && e.target.files[0];
      ((e.target.value = ""), f && this.setPhoto(f));
      return;
    }
    const t = e.target,
      D = Store.data,
      P = D.profile;
    if (t.id === "simChk") {
      this.sim = t.checked;
      const s = $("#simMult");
      s && (s.disabled = !t.checked);
    } else if (t.id === "simMult") this.simMult = +t.value;
    else if (t.id === "themeChk")
      ((P.theme = t.checked ? "light" : "dark"),
        D.equipped.theme && (D.equipped.theme = null),
        Store.save(),
        Shop.apply());
    else if (t.id === "gpxIn" && t.files[0]) GPX.importFile(t.files[0]);
    else if (t.id === "backupIn" && t.files[0]) this.restore(t.files[0]);
    else if (t.id === "note") {
      const a = this.find(t.dataset.id);
      a && ((a.note = t.value), Store.save());
    } else if (t.id === "actGear") {
      const a = this.find(t.dataset.id);
      a && ((a.gear = t.value || null), Store.save(), FX.toast("Equipamento atualizado"));
    } else if (t.id === "privZone")
      ((D.privacy.zone = t.checked),
        Store.save(),
        t.checked && D.privacy.lat == null && FX.toast("Agora marque onde fica sua casa."));
    else if (t.id === "privEnds") ((D.privacy.trimEnds = t.checked), Store.save());
    else if (t.name === "privR") ((D.privacy.radius = +t.value), Store.save());
    else if (t.dataset.pref)
      ((P[t.dataset.pref] = t.checked),
        Store.save(),
        /^notif/.test(t.dataset.pref) && window.PushJG && PushJG.sync(),
        t.dataset.pref === "spotsOn" && !t.checked && Spots.leave(),
        FX.toast(
          t.dataset.pref === "spotsOn"
            ? t.checked
              ? "Voc\xEA volta a aparecer nos pontos"
              : "Voc\xEA est\xE1 invis\xEDvel nos pontos"
            : t.checked
              ? "Ativado"
              : "Desativado",
        ));
    else if (t.id === "v3Prog") View3D.seek(+t.value / 1e3);
    else if (t.dataset.pro) {
      const k = t.dataset.pro,
        num = t.type === "number";
      let v = t.type === "checkbox" ? t.checked : num ? Math.max(0, +t.value || 0) : t.value;
      (k === "weight" || k === "age"
        ? ((P[k] = Math.max(k === "weight" ? 20 : 5, +t.value || P[k])),
          Store.save(),
          (Pro._cache = new WeakMap()))
        : Pro.set(k, v),
        k === "on"
          ? (FX.toast(v ? "Modo profissional ativado" : "Modo profissional desativado"), UI.pro())
          : FX.toast("Salvo"));
    } else if (t.dataset.gbt || t.dataset.gbw) {
      const g = Gear.get(t.dataset.gbt || t.dataset.gbw);
      if (!g) return;
      (t.dataset.gbt ? (g.btype = t.value) : (g.bweight = Math.max(0, +t.value || 0) || null),
        Store.save(),
        (Pro._cache = new WeakMap()),
        FX.toast("Bike atualizada"));
    } else if (t.dataset.hr) {
      const a = this.find(t.dataset.id);
      if (!a) return;
      const v = Math.round(+t.value || 0);
      ((a.hr = { ...(a.hr || {}), [t.dataset.hr]: v >= 40 && v <= 230 ? v : void 0 }),
        !a.hr.avg && !a.hr.max && delete a.hr,
        Store.save(),
        UI.summary(a, null, !1),
        FX.toast("Batimentos salvos"));
    } else if (t.dataset.trust)
      ((D.trusted[t.dataset.trust] = t.value.trim()), Store.save(), FX.toast("Contato salvo"));
    else if (t.dataset.set) {
      const k = t.dataset.set,
        num = ["weight", "age", "goalWeek", "goalMonth"].includes(k);
      ((P[k] = num ? Math.max(1, +t.value || 1) : t.value.trim() || "Atleta"),
        Store.save(),
        k.startsWith("goal") && this.tab === "progress"
          ? UI.progress()
          : k.startsWith("goal") && FX.toast("Meta salva"));
    }
  },
  find(id) {
    return Store.data.activities.find((a) => a.id === id);
  },
  async restore(file) {
    try {
      const d = JSON.parse(await file.text());
      if (!d || !Array.isArray(d.activities)) throw new Error("formato");
      if (
        !(await FX.confirm(
          "Restaurar backup?",
          `Isso substitui os dados atuais por ${d.activities.length} treinos do arquivo.`,
          "Restaurar",
          !0,
        ))
      )
        return;
      (localStorage.setItem(Store.key, JSON.stringify(d)),
        Store.load(),
        Shop.apply(),
        FX.toast("Backup restaurado!"),
        this.go("profile"));
    } catch {
      FX.toast("Arquivo de backup inv\xE1lido.");
    }
  },
  demo() {
    const loop = [Geo.home()[0] + 0.004, Geo.home()[1] - 0.003],
      mk = (sport, daysAgo, km, hour, opts = {}) => {
        const sp = CONFIG.sports[sport],
          v = sp.simSpeed * (0.9 + Math.random() * 0.2),
          start = new Date();
        if ((start.setDate(start.getDate() - daysAgo), start.setHours(hour, 10, 0, 0), sport === "swim")) {
          const laps = Math.round((km * 1e3) / 25),
            dur = Math.round((km * 1e3) / v);
          return {
            id: uid(),
            sport,
            start: start.getTime(),
            duration: dur,
            elapsed: dur,
            distance: laps * 25,
            points: [],
            splits: [],
            mode: "sim",
            pool: { length: 25, laps, strokes: 18 },
          };
        }
        const tr = new Tracker(sport, { sim: !0, mult: 5 });
        ((tr.simNow = start.getTime()),
          (tr.state = "running"),
          (tr.startTs = tr.simNow),
          (tr.last = tr.simNow),
          (tr.lastMove = tr.simNow),
          tr.initSim(),
          (tr.simV = v),
          (tr.simPos = opts.loop
            ? [...loop]
            : [Geo.home()[0] + (Math.random() - 0.5) * 0.02, Geo.home()[1] + (Math.random() - 0.5) * 0.02]),
          opts.loop &&
            ((tr.heading = 45),
            (tr.simStep = function () {
              (this.simI++, (this.heading += 360 / ((km * 1e3) / (this.simV * 5))));
              const d = this.simV * 5,
                h = (this.heading * Math.PI) / 180;
              ((this.simPos[0] += (d * Math.cos(h)) / 111320),
                (this.simPos[1] += (d * Math.sin(h)) / (111320 * Math.cos((this.simPos[0] * Math.PI) / 180))),
                this.onPos({
                  lat: this.simPos[0],
                  lng: this.simPos[1],
                  alt: 760 + Math.sin(this.simI / 10) * 6,
                  acc: 5,
                  t: this.simNow,
                }));
            })));
        let guard = 0;
        for (; tr.distance < km * 1e3 && guard++ < 2e4;)
          ((tr.simNow += 5e3), tr.simStep(), (tr.moving += 5e3));
        return ((tr.endTs = tr.simNow), tr.toActivity());
      },
      plan = [
        ["run", 9, 4, 7],
        ["ride", 8, 18, 17],
        ["run", 6, 5.2, 6, { loop: !0 }],
        ["swim", 5, 1.2, 19],
        ["run", 4, 3, 7],
        ["ride", 3, 24, 16],
        ["run", 2, 5.2, 6, { loop: !0 }],
        ["run", 1, 6, 18],
      ];
    let sum = { xp: 0, unlocks: [] };
    (plan.forEach(([s, d, km, h, o]) => {
      const a = mk(s, d, km, h, o);
      (Game.validate(a), Store.data.activities.push(a));
      const r = Game.process(a);
      ((sum.xp += r.xp), sum.unlocks.push(...r.unlocks));
    }),
      Store.save(),
      FX.toast(
        `${plan.length} treinos criados \xB7 +${sum.xp} XP \xB7 ${sum.unlocks.length} fun\xE7\xF5es liberadas`,
      ),
      FX.celebrate({ missions: [], medals: [], records: [], unlocks: sum.unlocks, levelUp: null }),
      (this.sub.history = "mine"),
      this.go("history"));
  },
  actions: {
    go: (el) => App.go(el.dataset.v),
    sub: (el) => {
      const [t, s] = el.dataset.v.split(":");
      ((App.sub[t] = s), App.go(t));
    },
    subTab: (el) => {
      ((App.sub[App.tab] = el.dataset.v), App.go(App.tab));
    },
    view3d: (el) => {
      let a = App.find(el.dataset.v),
        remote = !1;
      (!a &&
        Cloud._cache &&
        Cloud._cache[el.dataset.v] &&
        ((a = Cloud.toLocal(Cloud._cache[el.dataset.v])), (remote = !0)),
        a &&
          ((App.v3Remote = remote ? a : null),
          (App.v3From = App.tab),
          (App.v3Act = a.id),
          (App.tab = "view3d"),
          UI.view3d(a)));
    },
    v3Close: () => {
      if ((View3D.close(), App.v3Remote)) {
        ((App.v3Remote = null), (App.tab = "ract"), (App.nav = "social"), UI.remote(App.v3Act));
        return;
      }
      App.tab = "detail";
      const a = App.find(App.v3Act);
      a ? UI.summary(a, null, !1) : App.go("home");
    },
    v3Play: () => (View3D.playing ? View3D.pause() : View3D.play()),
    v3Video: () => View3D.video(),
    v3Speed: () => View3D.setSpeed(),
    terrClaim: async (el) => {
      const act = App.find(el.dataset.v);
      if (!act) return;
      if (!Cloud.loggedIn()) return FX.toast("Entre na conta para conquistar no mapa.");
      ((el.disabled = !0),
        (el.textContent = "Conquistando\u2026"),
        el.dataset.home && (act.pubNearHome = !0),
        (act.zc = 0));
      const r = {};
      if ((Zones.hook(act, r), Store.save(), !r.zones || !r.zones.loops.length))
        return (
          (el.disabled = !1),
          (el.textContent = "Conquistar"),
          FX.toast("Esse treino n\xE3o fechou \xE1rea.")
        );
      try {
        const c = await Zones.claim(act, r.zones.loops);
        ((UI._zonesCloud = null),
          c && c.privacy
            ? FX.toast(
                "A \xE1rea encosta na sua zona de casa (Privacidade). Toque em Publicar para mostrar no mapa.",
              )
            : c && (c.created.length || c.stolen.length)
              ? (FX.beep([523, 659, 784, 1047]),
                FX.toast(
                  `Territ\xF3rio conquistado: ${Zones.areaTxt(r.zones.loops.reduce((s, l) => s + l.area, 0))}!`,
                ))
              : Cloud.zoneErr
                ? FX.toast("Erro ao enviar: " + Cloud.zoneErr.slice(0, 100))
                : FX.toast("Essa \xE1rea j\xE1 \xE9 sua no mapa."),
          App.tab === "detail" && UI.summary(act, null, !1));
      } catch (e) {
        (console.error(e), FX.toast("N\xE3o deu para enviar agora. Tente de novo."));
      }
      ((el.disabled = !1), (el.textContent = "Conquistar"));
    },
    v3Cancel: () => {
      View3D.cancelVideo = !0;
    },
    v3Light: () => {
      View3D.light = !View3D.light;
      const a = App.find(App.v3Act);
      (View3D.close(),
        a && UI.view3d(a),
        FX.toast(View3D.light ? "Modo leve ligado" : "Qualidade m\xE1xima"));
    },
    chalOpen: (el) => {
      ((App.tab = "challenge"), (App.nav = "social"), UI.challenge(el.dataset.v));
    },
    followList: (el) => {
      ((App.tab = "followList"), (App.nav = "profile"), UI.followList(el.dataset.v));
    },
    clubTab: (el) => {
      ((App.clubTab = el.dataset.v), UI.club(UI._club.c.id));
    },
    clubInvite: () => {
      const c = UI._club && UI._club.c;
      if (!c) return;
      const msg = `Bora treinar comigo no clube "${c.name}" do JustGo! Baixe o app e entre com o c\xF3digo ${c.invite_code}.`;
      try {
        navigator.clipboard.writeText(msg);
      } catch {}
      (window.open("https://wa.me/?text=" + encodeURIComponent(msg)),
        FX.toast("Convite copiado. Mande no WhatsApp!"));
    },
    clubEdit: async () => {
      const c = UI._club && UI._club.c;
      if (!c) return;
      const f = await FX.prompt(
        "Editar clube",
        [
          ["ceName", "Nome", "text", c.name],
          ["ceGoal", "Meta do m\xEAs (km, somando todos)", "number", c.goal_km],
          [
            "ceDesc",
            "Descri\xE7\xE3o",
            "text",
            c.description || "",
            "ex.: Treinos toda ter\xE7a \xE0s 19h no parque",
            'maxlength="120"',
          ],
        ],
        "Salvar",
      );
      if (f)
        try {
          (await Cloud.clubUpdate(c.id, {
            name: (f.ceName || c.name).trim().slice(0, 60),
            goal_km: Math.max(1, +f.ceGoal || c.goal_km),
            description: (f.ceDesc || "").trim().slice(0, 120) || null,
          }),
            (UI._club = null),
            FX.toast("Clube atualizado"),
            UI.club(c.id));
        } catch {
          FX.toast("N\xE3o foi poss\xEDvel salvar.");
        }
    },
    clubLeave: async () => {
      const c = UI._club && UI._club.c;
      if (
        c &&
        (await FX.confirm(
          "Sair do clube?",
          `Voc\xEA deixa de aparecer no ranking de ${c.name}. D\xE1 para voltar com o c\xF3digo.`,
          "Sair",
          !0,
        ))
      )
        try {
          (await Cloud.clubLeave(c.id),
            (UI._club = null),
            FX.toast("Voc\xEA saiu do clube"),
            (App.sub.social = "clubs"),
            App.go("social"));
        } catch {
          FX.toast("N\xE3o foi poss\xEDvel sair agora.");
        }
    },
    msToggle: (el) => {
      const k = el.dataset.v,
        sel = App.msPick || (App.msPick = []),
        i = sel.indexOf(k);
      (i >= 0 ? sel.splice(i, 1) : (sel.length >= 2 && sel.shift(), sel.push(k)), UI.progress());
    },
    msSave: () => {
      const sel = (App.msPick || []).slice(0, 2);
      sel.length &&
        ((Store.data.profile.missionSports = sel),
        Store.save(),
        (App.msEditing = !1),
        (App.msPick = null),
        FX.toast("Miss\xF5es atualizadas!"),
        UI.progress());
    },
    msEditTree: () => {
      ((App.sub.progress = "missions"),
        (App.msEditing = !0),
        (App.msPick = [...(Store.data.profile.missionSports || Store.data.profile.sports || [])].slice(0, 2)),
        UI.progress());
    },
    msEdit: () => {
      ((App.msEditing = !0), (App.msPick = [...(Store.data.profile.missionSports || [])]), UI.progress());
    },
    swapDaily: (el) => {
      const n = Game.swapDaily(el.dataset.v);
      (n ? FX.toast(`Nova miss\xE3o: ${n.text}`) : FX.toast("Voc\xEA j\xE1 trocou uma miss\xE3o hoje."),
        UI.go,
        App.tab === "progress" ? UI.progress() : App.go(App.tab));
    },
    sportPick: async () => {
      const v = await FX.modal(UI.sportGrid(App.sport));
      v && CONFIG.sports[v] && App.actions.sport({ dataset: { v } });
    },
    sport: (el) => {
      ((App.sport = el.dataset.v),
        (App.mode = App.sport === "swim" && App.swimMode === "pool" ? "manual" : "free"),
        (App.route = null),
        App.go("record"));
    },
    swimMode: (el) => {
      ((App.swimMode = el.dataset.v),
        (App.mode = el.dataset.v === "pool" ? "manual" : "free"),
        App.go("record"));
    },
    voiceToggle: () => {
      const on = !Pref("voice");
      ((Store.data.profile.voice = on), Store.save(), FX.vibrate([30]));
      const b = $(".voice-tg");
      (b &&
        (b.classList.toggle("on", on),
        (b.innerHTML = `<i>${I(on ? "mic" : "micOff")}</i><small>Voz ${on ? "ligada" : "desligada"}</small>`)),
        FX.toast(on ? "Assistente de voz ligado: ele fala a cada km" : "Assistente de voz desligado"),
        on && FX.say("Assistente de voz ligado."));
    },
    recenter: () => {
      const m = UI.recMap,
        d = UI.recDot;
      m && d
        ? m.setView(d.getLatLng(), 16)
        : Geo.locate(!0).then((p) => {
            p && UI.recMap && UI.recMap.setView([p[0], p[1]], 16);
          });
    },
    simToggle: async () => {
      const v = await FX.modal(
        `<h3>Modo teste</h3><p class="muted">Simula o GPS para testar o app no computador, sem sair de casa.</p><div class="col">${[
          ["off", "Desligado (GPS real)"],
          ["1", "1\xD7 velocidade real"],
          ["5", "5\xD7 mais r\xE1pido"],
          ["20", "20\xD7 mais r\xE1pido"],
        ]
          .map(
            ([k, n]) =>
              `<button class="btn ghost ${(k === "off" && !App.sim) || (App.sim && +k === App.simMult) ? "is-on" : ""}" data-m="${k}">${n}</button>`,
          )
          .join("")}</div>`,
      );
      (v === "off" ? (App.sim = !1) : ((App.sim = !0), (App.simMult = +v)), App.go("record"));
    },
    visSet: async (el) => {
      const [id, v] = el.dataset.v.split(":"),
        a = App.find(id);
      if (!a) return;
      const priv = v === "private";
      if (!!a.private === priv) return;
      ((a.private = priv), Store.save());
      const box = $("#visCard");
      if ((box && (box.outerHTML = UI.visRow(a)), !Cloud.loggedIn())) {
        FX.toast(
          priv
            ? "Agora s\xF3 voc\xEA v\xEA este treino."
            : "Vai ser publicado quando voc\xEA entrar na sua conta.",
        );
        return;
      }
      try {
        (priv ? await Cloud.unpublish(a.id) : await Cloud.publish(a),
          FX.toast(priv ? "Agora s\xF3 voc\xEA v\xEA este treino." : "Treino publicado!"));
      } catch {
        FX.toast("Sem conex\xE3o: tente de novo em instantes.");
      }
    },
    visToggle: async (el) => {
      const a = App.find(el.dataset.v);
      if (a) {
        if (a.private && !Cloud.loggedIn())
          return (FX.toast("Entre na sua conta para publicar."), App.go("account"));
        ((a.private = !a.private), Store.save());
        try {
          a.private ? await Cloud.unpublish(a.id) : await Cloud.publish(a);
        } catch {}
        (FX.toast(a.private ? "Agora s\xF3 voc\xEA v\xEA este treino." : "Treino publicado!"),
          (el.innerHTML = `${I(a.private ? "lock" : "globe")}${a.private ? "Privado" : "P\xFAblico"}`));
      }
    },
    mapLayer: (el) => {
      const L0 = App.mapLayers,
        k = el.dataset.v;
      if (((L0[k] = !L0[k]), el.classList.toggle("on", L0[k]), k === "explore"))
        return Explore.show(UI.bigMap, L0[k]);
      UI.mapaDraw();
    },
    mapCenter: () => {
      "geolocation" in navigator &&
        (FX.toast("Buscando sua posi\xE7\xE3o\u2026"),
        navigator.geolocation.getCurrentPosition(
          (p) => {
            (Geo.remember(p.coords.latitude, p.coords.longitude), UI.mapa());
          },
          () => FX.toast("Permita a localiza\xE7\xE3o para ver o mapa da sua regi\xE3o."),
          { enableHighAccuracy: !0, timeout: 15e3 },
        ));
    },
    followHere: async (el) => {
      try {
        await Cloud.follow(el.dataset.v);
      } catch {}
      (document.querySelectorAll(`[data-act=followHere][data-v="${el.dataset.v}"]`).forEach((b) => {
        b.outerHTML = `<span class="followed-tag">${I("check", "xs")} Seguindo</span>`;
      }),
        Cloud._fol && Cloud._fol.add(el.dataset.v),
        App.tab === "followList" && UI._fl && (UI._fl.myFol.add(el.dataset.v), UI.followDraw()),
        FX.toast("Seguindo!"));
    },
    checkUpdate: async () => {
      if (!Native.on) {
        FX.toast("No navegador o JustGo j\xE1 abre sempre na vers\xE3o mais nova.");
        return;
      }
      FX.toast("Procurando atualiza\xE7\xE3o\u2026");
      const r = await Native.call("checkUpdate");
      if (!r)
        return (await Native.call("version"))
          ? FX.modal(
              `<div class="unlock"><div class="lock-anim open">${I("refresh")}</div><h3>Feche e abra o JustGo</h3><p class="muted">Feche o app por completo (tire da lista de apps abertos) e abra de novo. A atualiza\xE7\xE3o \xE9 baixada na abertura e aparece o aviso "Atualizar".</p><button class="btn primary" data-m="ok">Entendi</button></div>`,
            )
          : FX.modal(
              `<div class="unlock"><div class="lock-anim">${I("download")}</div><h3>Instale o app novo uma vez</h3><p class="muted">Este instalador do JustGo \xE9 de antes das atualiza\xE7\xF5es autom\xE1ticas. Baixe e instale o APK mais recente \u2014 seus treinos continuam salvos se voc\xEA entrar com a mesma conta. Depois disso, tudo se atualiza sozinho.</p><button class="btn primary" data-m="ok">Entendi</button></div>`,
            );
      (r.ready
        ? (JG.updateReady(r.ready), FX.toast("Atualiza\xE7\xE3o pronta!"))
        : r.status === "em dia"
          ? FX.toast(`Voc\xEA j\xE1 est\xE1 na vers\xE3o mais nova (${CONFIG.version}).`)
          : /APK/.test(r.status)
            ? FX.modal(
                `<div class="unlock"><div class="lock-anim">${I("download")}</div><h3>Precisa do app novo</h3><p class="muted">Esta atualiza\xE7\xE3o precisa de um instalador mais novo. Baixe e instale o APK mais recente do JustGo.</p><button class="btn primary" data-m="ok">Entendi</button></div>`,
              )
            : FX.toast("N\xE3o deu para verificar agora. Confira a internet e tente de novo."),
        UI.verInfo());
    },
    proSet: (el) => {
      const [k, v] = el.dataset.v.split(":");
      (Pro.set(k, v), UI.pro());
    },
    proOn: () => {
      (Pro.set("on", !0), FX.toast("Modo profissional ativado"), App.go("pro"));
    },
    navProfile: () => {
      ((App.sub.profile = "activities"), App.go("profile"));
    },
    profTab: (el) => {
      ((App.sub.profile = el.dataset.v), UI.profile());
    },
    notifTest: () => PushJG.test(),
    setPref: (el) => {
      const [k, v] = el.dataset.v.split(":"),
        P = Store.data.profile;
      ((P[k] = v),
        k === "theme" && ((Store.data.equipped.theme = null), Shop.apply()),
        /^notif/.test(k) && window.PushJG && PushJG.sync(),
        Store.save(),
        UI.settings());
    },
    adjInfo: () =>
      FX.modal(`<h3>Ritmo corrigido</h3><p class="muted">Mostra quanto o seu treino valeria <b>no plano e num dia fresco</b>, para comparar treinos de forma justa.</p>
      <div class="list"><div class="row">${UI.iconBox("mountain")}<div class="grow"><b>Relevo</b><small>Cada trecho \xE9 ajustado pela inclina\xE7\xE3o do terreno, pelo esfor\xE7o real de correr em subida e descida (curva medida em corredores, a mesma ideia do \u201CGAP\u201D). A altitude vem do mapa de relevo, n\xE3o do GPS.</small></div></div>
      <div class="row">${UI.iconBox("sun")}<div class="grow"><b>Calor e umidade</b><small>Usa a temperatura e o ponto de orvalho na hora do treino (regra usada por treinadores): quanto mais quente e \xFAmido, mais o corpo desacelera.</small></div></div>
      <div class="row">${UI.iconBox("bike")}<div class="grow"><b>No pedal</b><small>A velocidade que a sua pot\xEAncia m\xE9dia daria numa reta plana, sem vento.</small></div></div></div>
      <button class="btn primary" data-m="ok">Entendi</button>`),
    actPhotoDel: async (el) => {
      const a = App.find(el.dataset.v);
      if (
        !a ||
        !a.photos ||
        !(await FX.confirm("Remover foto?", "Ela some do treino e do Social.", "Remover", !0))
      )
        return;
      const [p] = a.photos.splice(+el.dataset.i, 1);
      ((a.photosCleared = 1),
        Store.save(),
        p && p.path && Cloud.removeActPhoto(p.path).catch(() => {}),
        a.private || Cloud.publish(a).catch(() => {}),
        UI.summary(a, null, !1));
    },
    photoView: (el) =>
      FX.modal(
        `<div class="photo-view"><img src="${esc(el.dataset.v)}" alt="Foto"></div><button class="btn ghost" data-m="ok">Fechar</button>`,
      ),
    avCreate: () => {
      ((UI._avDraft = null),
        (App.avTab = "body"),
        (App.tab = "avatarEdit"),
        (App.nav = "profile"),
        UI.avatarEdit(!0));
    },
    avHide: () => {
      ((Store.data.avatarHide = 1),
        Store.save(),
        FX.toast("Tudo bem! Voc\xEA pode criar quando quiser em Perfil \u2192 Ajustes."),
        App.go("home"));
    },
    avTab: (el) => {
      ((App.avTab = el.dataset.v), UI.avatarEdit());
    },
    avSet: (el) => {
      const c = UI._avDraft,
        k = el.dataset.k,
        v = el.dataset.v;
      c && ((c[k] = k === "skin" || k === "hairC" ? +v : k === "beard" ? v === "1" : v), UI.avatarEdit());
    },
    avItem: async (el) => {
      const c = UI._avDraft,
        it = Avatar.item(el.dataset.v);
      if (!(!c || !it)) {
        if (!Avatar.has(it.id)) {
          if (it.cond) return FX.toast(`Item conquistado: ${Avatar.COND[it.cond][0]}.`);
          if (Store.data.coins < it.price)
            return FX.toast(
              `Faltam ${it.price - Store.data.coins} moedas. Moedas v\xEAm de miss\xF5es e treinos.`,
            );
          if (
            !(await FX.confirm(
              `Comprar ${it.name}?`,
              `Custa ${it.price} moedas. Voc\xEA tem ${Store.data.coins}.`,
              "Comprar",
            ))
          )
            return;
          (Avatar.buy(it.id),
            (c.own = { ...(c.own || {}), [it.id]: Date.now() }),
            FX.toast("Item comprado!"),
            FX.vibrate([20, 30, 20]));
        }
        ((c.eq[it.cat] = it.id), UI.avatarEdit());
      }
    },
    avSave: () => {
      const c = UI._avDraft;
      if (!c) return;
      const isNew = !Avatar.on();
      ((c.own = { ...((Store.data.avatar || {}).own || {}), ...(c.own || {}) }),
        Avatar.save(c),
        (UI._avDraft = null),
        FX.toast(
          isNew ? "Seu atleta nasceu! \u{1F389} Agora ele evolui com seus treinos." : "Atleta atualizado!",
        ),
        App.go(isNew ? "home" : "atleta"));
    },
    avRemove: async () => {
      (await FX.confirm(
        "Remover seu atleta?",
        "Ele some do app e do seu perfil. Os itens comprados ficam guardados se voc\xEA criar de novo.",
        "Remover",
        !0,
      )) &&
        ((Store.data.avatar.on = !1),
        Store.save(),
        Cloud.loggedIn() && Cloud.pushAvatar().catch(() => {}),
        App.go("profile"));
    },
    avPhoto: async () => {
      const cv = await Avatar.png(null, { portrait: !0, size: 320, bg: "#DCE8FF", mood: "happy" });
      if (!cv) return FX.toast("N\xE3o deu para gerar a imagem.");
      const blob = await new Promise((r) => cv.toBlob(r, "image/jpeg", 0.9)),
        P = Store.data.profile;
      if (((P.photo = cv.toDataURL("image/jpeg", 0.8)), Store.save(), Cloud.loggedIn()))
        try {
          ((P.photo = await Cloud.uploadPhoto(blob)), Store.save());
        } catch {}
      (FX.toast("Seu atleta agora \xE9 sua foto de perfil!"), App.go("atleta"));
    },
    spotSuggest: () => Spots.suggest(),
    spotOpen: (el) => Spots.sheet(el.dataset.v),
    retroStart: () => Retro.start(),
    retroCancel: () => {
      Retro.busy
        ? ((Retro.cancelVideo = !0),
          FX.toast("Gera\xE7\xE3o cancelada. A retrospectiva continua dispon\xEDvel."))
        : (Retro.close(), App.go("home"));
    },
    retroClose: () => {
      if (Retro.busy) return App.actions.retroCancel();
      (Retro.close(), App.go("home"));
    },
    retroPlay: () => (Retro.playing ? Retro.pause() : Retro.play()),
    retroSpeed: (el) => Retro.setSpeed(+el.dataset.v),
    retroExport: () => Retro.exportVideo(),
    retroShare: () => Retro.reshare(),
    torchOpen: (el) => {
      ((App.tab = "torch"), (App.nav = "social"), UI.torch(el.dataset.v));
    },
    torchNew: async () => {
      const lim = Date.now() - 1692e5,
        a = [...Store.data.activities]
          .filter((x) => x.start > lim && !x.flagged && !x.private)
          .sort((x, y) => y.start - x.start)[0];
      if (!a) return FX.toast("Para acender a Tocha, fa\xE7a um treino primeiro (vale qualquer esporte).");
      App.actions.torchAct({ dataset: { v: a.id } });
    },
    torchAct: async (el) => {
      const a = App.find(el.dataset.v);
      if (!a) return;
      if (!Cloud.loggedIn()) return FX.toast("Entre na conta para usar a Tocha.");
      if (a.private)
        return FX.toast("Treinos privados n\xE3o valem para a Tocha. Deixe este treino p\xFAblico.");
      if (a.flagged) return FX.toast("Este treino n\xE3o conta para a Tocha.");
      let hold = [],
        fr = [];
      try {
        [hold, fr] = await Promise.all([Cloud.torchHolding(!0), Cloud.friends()]);
      } catch {
        return FX.toast("Tocha ainda n\xE3o configurada no servidor (SQL).");
      }
      if (!fr.length) return FX.toast("A Tocha \xE9 entre amigos: voc\xEAs dois precisam se seguir.");
      const pm = await Cloud.profilesMap(fr),
        opts = fr
          .map((id) => `<option value="${id}">${esc((pm[id] && pm[id].name) || "Amigo")}</option>`)
          .join(""),
        t = hold.find((x) => UI.torchLit(x));
      if (!t && Date.now() - a.start > 48 * 36e5)
        return FX.toast("Para acender uma Tocha, use um treino das \xFAltimas 48 h.");
      if (t) {
        try {
          if ((a.pub || (await Cloud.publish(a)), !t.pending_act)) {
            const dl = await Cloud.torchReady(t.id, a.id);
            (dl && (t.deadline = dl), (t.pending_act = a.id));
          }
        } catch (e) {
          const m = String((e && e.message) || "");
          return FX.toast(
            /ja usado/.test(m)
              ? "Este treino j\xE1 foi usado numa Tocha."
              : /treino invalido/.test(m)
                ? "Use um treino feito depois de receber a Tocha (e p\xFAblico)."
                : "N\xE3o deu para usar este treino agora.",
          );
        }
        return UI.torchPassSheet(t, !1);
      }
      const f = await FX.prompt(
        t ? "Passar a Tocha \u{1F525}" : "Acender uma Tocha \u{1F525}",
        [["toFriend", "Para qual amigo?", "select", opts]],
        t ? "Passar a Tocha" : "Acender e passar",
        t
          ? `Voc\xEA est\xE1 com a Tocha de ${esc((t.creator && t.creator.name) || "um amigo")} (${t.legs} pessoas, ${Fmt.num(t.total_m / 1e3)} km). Este treino de ${Fmt.km(a.distance)} km entra na corrente.`
          : `Este treino de ${Fmt.km(a.distance)} km abre a corrente. Seu amigo ter\xE1 48 h para treinar e passar adiante.`,
      );
      if (!(!f || !f.toFriend))
        try {
          (a.pub || (await Cloud.publish(a)),
            t ? await Cloud.torchPass(t.id, a.id, f.toFriend) : await Cloud.torchLight(a.id, f.toFriend),
            (Store.data.torchPasses = (Store.data.torchPasses || 0) + 1),
            Store.save(),
            FX.vibrate([30, 40, 30]),
            FX.toast(
              `Tocha passada para ${((pm[f.toFriend] && pm[f.toFriend].name) || "seu amigo").split(" ")[0]}! \u{1F525}`,
            ));
        } catch (e) {
          const m = String((e && e.message) || "");
          FX.toast(
            /ja usado/.test(m)
              ? "Este treino j\xE1 foi usado numa Tocha."
              : /apagou/.test(m)
                ? "O prazo venceu: essa Tocha apagou."
                : /treino invalido/.test(m)
                  ? "Use um treino feito depois de receber a Tocha (e p\xFAblico)."
                  : /amigos/.test(m)
                    ? "S\xF3 d\xE1 para passar para amigos (voc\xEAs se seguem)."
                    : "N\xE3o deu para passar a Tocha agora.",
          );
        }
    },
    editAct: async (el) => {
      const a = App.find(el.dataset.v);
      if (!a) return;
      const gps = a.points && a.points.length > 1,
        opts = Object.entries(CONFIG.sports)
          .filter(([k, v]) => (gps ? (v.gps !== !1 && k !== "swim") || k === a.sport : !0))
          .map(([k, v]) => `<option value="${k}" ${k === a.sport ? "selected" : ""}>${v.name}</option>`)
          .join(""),
        f = await FX.prompt(
          "Editar treino",
          [
            [
              "eaTitle",
              "T\xEDtulo",
              "text",
              UI.actTitle(a),
              "ex.: Pedal na orla com a galera",
              'maxlength="60"',
            ],
            [
              "eaCap",
              "Legenda",
              "text",
              a.caption || "",
              "Como foi? Conte para a galera\u2026",
              'maxlength="280"',
            ],
            ["eaSport", "Esporte", "select", opts],
          ],
          "Salvar",
        );
      if (!f) return;
      const t = (f.eaTitle || "").trim().slice(0, 60);
      ((a.title = t || void 0), t || delete a.title);
      const cp = (f.eaCap || "").trim().slice(0, 280);
      (cp ? (a.caption = cp) : delete a.caption,
        f.eaSport &&
          CONFIG.sports[f.eaSport] &&
          f.eaSport !== a.sport &&
          ((a.sport = f.eaSport), delete a.zc),
        Store.save(),
        a.pub && !a.private && Cloud.publish(a).catch(() => {}),
        FX.toast("Treino atualizado"),
        UI.summary(a, null, !1));
    },
    photoRemove: async () => {
      const P = Store.data.profile;
      (delete P.photo,
        Store.save(),
        Cloud.loggedIn() && Cloud.removePhoto().catch(() => {}),
        FX.toast("Foto removida"),
        App.go(App.tab));
    },
    photoPick: () => {
      const i = $("#photoIn");
      i && i.click();
    },
    myPhoto: async () => {
      const P = Store.data.profile,
        has = !!P.photo,
        v =
          await FX.modal(`<div class="ph-sheet"><div class="ph-big">${UI.avatar("xl")}</div><b>${esc(P.name || "Voc\xEA")}</b>
        <div class="ph-acts">${has ? `<button class="ph-a" data-m="view">${I("search")}<span>Ver foto</span></button>` : ""}<button class="ph-a" data-m="pick">${I("camera")}<span>${has ? "Trocar foto" : "Escolher foto"}</span></button>${has ? `<button class="ph-a" data-m="adjust">${I("edit")}<span>Ajustar</span></button><button class="ph-a danger" data-m="del">${I("trash")}<span>Remover</span></button>` : ""}</div></div>
        <button class="btn ghost" data-m="no">Fechar</button>`);
      if (v === "view") return App.actions.photoView({ dataset: { v: P.photo } });
      if (v === "pick") {
        const i = $("#photoIn");
        i ? i.click() : FX.toast("Abra seu perfil para trocar a foto.");
        return;
      }
      if (v === "adjust") return App.adjustPhoto();
      if (v === "del") return App.actions.photoRemove();
    },
    avView: (el) => {
      const p = (UI._people && UI._people[el.dataset.v]) || {};
      FX.modal(
        `<div class="ph-sheet">${p.photo ? `<div class="photo-view round"><img src="${esc(p.photo)}" alt="Foto de ${esc(p.name || "")}"></div>` : `<div class="ph-big">${UI.avatarOf(p.name, p.frame, p.avatar, "xl")}</div>`}<b>${esc(p.name || "Atleta")}</b>${p.username ? `<small class="muted">@${esc(p.username)}</small>` : ""}</div><button class="btn ghost" data-m="ok">Fechar</button>`,
      );
    },
    quickStart: (el) => {
      const v = el.dataset.v;
      CONFIG.sports[v] && (App.go("record"), App.actions.sport({ dataset: { v } }));
    },
    editProfile: async () => {
      const P = Store.data.profile,
        f = await FX.prompt(
          "Editar perfil",
          [
            ["epName", "Nome", "text", P.name],
            ["epCity", "Cidade", "text", (Cloud.me && Cloud.me.city) || Pref("city"), "ex.: Vit\xF3ria"],
            [
              "epBio",
              "Bio",
              "text",
              Pref("bio"),
              "ex.: Correndo atr\xE1s dos 21K \u{1F3C3}",
              'maxlength="80"',
            ],
            ["epWeight", "Peso (kg) \xB7 para calcular calorias", "number", P.weight],
            ["epAge", "Idade", "number", P.age],
          ],
          "Salvar",
        );
      f &&
        ((P.name = (f.epName || "").trim() || "Atleta"),
        (P.city = (f.epCity || "").trim()),
        (P.bio = (f.epBio || "").trim().slice(0, 80)),
        (P.weight = Math.max(20, +f.epWeight || P.weight)),
        (P.age = Math.max(5, +f.epAge || P.age)),
        Store.save(),
        Cloud.loggedIn() &&
          Cloud.me &&
          Cloud.me.username &&
          Cloud.saveProfile(Cloud.me.username, P.name, P.city).catch(() => {}),
        FX.toast("Perfil atualizado"),
        App.go(App.tab === "settings" ? "settings" : "profile"));
    },
    hideLogin: () => {
      ((Store.data.profile.loginHiddenAt = Date.now()), Store.save(), App.go("home"));
    },
    mode: async (el) => {
      const v = el.dataset.v;
      if (
        !(v === "interval" && !(await App.pickInterval())) &&
        !(v === "route" && !(await App.pickRoute()))
      ) {
        if (v === "plan" && !Plans.active()) return App.go("plans");
        ((App.mode = v), v !== "route" && (App.route = null), App.go("record"));
      }
    },
    start: () => App.startTraining(),
    pause: () => {
      (App.tracker.pause(),
        Background.pause(),
        UI.trainButtons(),
        UI.updateTraining(),
        Pref("voice") && FX.say("Treino pausado"));
    },
    resume: () => {
      (App.tracker.resume(), Background.resume(), UI.trainButtons(), Pref("voice") && FX.say("Retomando"));
    },
    finish: () => App.finishTraining(),
    live: () => App.shareLive(),
    sos: () =>
      FX.modal(
        `<div class="m-ic bad">${I("phone")}</div><h3>Emerg\xEAncia</h3><p class="muted">Ligar agora para:</p><div class="col"><a class="btn danger" href="tel:192">192 \xB7 SAMU</a><a class="btn danger ghost" href="tel:193">193 \xB7 Bombeiros</a><a class="btn danger ghost" href="tel:190">190 \xB7 Pol\xEDcia</a>${Store.data.trusted.phone ? `<button class="btn ghost" data-m="trust">${I("signal")} Avisar ${esc(Store.data.trusted.name || "contato de confian\xE7a")}</button>` : ""}<button class="btn ghost" data-m="no">Cancelar</button></div>`,
      ).then((v) => {
        v === "trust" && App.shareLive();
      }),
    poolSave: () => {
      const length = +(document.querySelector("input[name=pLen]:checked") || { value: 25 }).value,
        laps = +$("#pLaps").value,
        dur = (+$("#pMin").value || 0) * 60 + (+$("#pSec").value || 0);
      if (!laps || !dur) return FX.toast("Preencha as voltas e o tempo.");
      const strokes = ($("#pStrokes") && +$("#pStrokes").value) || 0;
      App.finalizeActivity({
        id: uid(),
        sport: "swim",
        start: Date.now() - dur * 1e3,
        duration: dur,
        elapsed: dur,
        distance: Math.round(length * laps),
        points: [],
        splits: [],
        mode: "pool",
        pool: { length, laps, strokes },
      });
    },
    setBegin: () => {
      const id = (document.querySelector("input[name=ssPreset]:checked") || {}).value,
        base = CONFIG.swimSets.find((p) => p.id === id) || CONFIG.swimSets[0],
        preset = {
          ...base,
          reps: +$("#ssReps").value || base.reps,
          rest: $("#ssRest").value === "" ? base.rest : +$("#ssRest").value,
        };
      ((preset.name = `${preset.reps} \xD7 ${preset.dist} m`),
        SwimSet.start(preset, +(document.querySelector("input[name=ssPool]:checked") || { value: 25 }).value),
        (App.tab = "swimSet"),
        UI.swimSet(),
        App.wake());
    },
    setTap: () => {
      const s = SwimSet.s;
      s &&
        (s.phase === "ready"
          ? SwimSet.go()
          : s.phase === "work"
            ? SwimSet.repDone()
            : s.phase === "rest" && SwimSet.go());
    },
    setCancel: async () => {
      const s = SwimSet.s;
      if (s && s.results.length) {
        const v = await FX.modal(
          `<h3>Encerrar s\xE9rie?</h3><p class="muted">${s.results.length} repeti\xE7\xF5es feitas.</p><div class="col"><button class="btn primary" data-m="save">Salvar o que fiz</button><button class="btn danger ghost" data-m="drop">Descartar</button><button class="btn ghost" data-m="no">Continuar nadando</button></div>`,
        );
        if (v === "no") return;
        if (v === "save") return SwimSet.finish();
      }
      (SwimSet.cancel(), App.release(), App.go("record"));
    },
    feel: (el) => {
      const a = App.find(el.dataset.id);
      a &&
        ((a.feeling = +el.dataset.v),
        Store.save(),
        document.querySelectorAll(".feel button").forEach((b) => b.classList.toggle("on", b === el)));
    },
    gpxOut: (el) => GPX.export(App.find(el.dataset.v)),
    detail: (el) => {
      (App.stopRecWatch(),
        (App.tab = "detail"),
        (App.nav = "home"),
        UI.summary(App.find(el.dataset.v), null, !1));
    },
    del: async (el) => {
      if (
        !(await FX.confirm(
          "Excluir treino?",
          "Isso n\xE3o pode ser desfeito. XP e miss\xF5es j\xE1 conquistados continuam com voc\xEA.",
          "Excluir",
          !0,
        ))
      )
        return;
      const id = el.dataset.v;
      ((Store.data.activities = Store.data.activities.filter((a) => a.id !== id)),
        Store.data.routes.forEach((r) => (r.efforts = r.efforts.filter((e) => e.act !== id))),
        Store.save(),
        Cloud.unpublish(id).catch(() => {}),
        App.go("history"));
    },
    heatmap: () => App.go("heatmap"),
    shareCard: (el) => ShareCard.open(App.find(el.dataset.v)),
    saveRoute: async (el) => {
      const a = App.find(el.dataset.v),
        f = await FX.prompt(
          "Salvar rota",
          [["rName", "Nome da rota", "text", `${UI.actTitle(a)} \xB7 ${Fmt.km(a.distance, 1)} km`]],
          "Salvar",
          'Depois \xE9 s\xF3 escolher "Rota salva" na tela inicial para repetir o percurso.',
        );
      if (!f) return;
      const r = Routes.create(a, f.rName || "Minha rota");
      FX.toast(r ? "Rota salva!" : "Trajeto curto demais para virar rota.");
    },
    mkSegment: async (el) => {
      const a = App.find(el.dataset.v),
        km = a.distance / 1e3,
        f = await FX.prompt(
          "Criar segmento",
          [
            ["sName", "Nome do segmento", "text", "", "ex.: Subida da ponte"],
            ["sFrom", "Come\xE7a no km", "number", "0", "", `step="0.1" min="0" max="${km.toFixed(1)}"`],
            [
              "sTo",
              "Termina no km",
              "number",
              Math.min(km, 1).toFixed(1),
              "",
              `step="0.1" min="0" max="${km.toFixed(1)}"`,
            ],
          ],
          "Criar",
          `Escolha um trecho desta atividade (0 a ${Fmt.num(km)} km). Sempre que voc\xEA passar por ele, o tempo entra no seu ranking pessoal.`,
        );
      if (!f) return;
      const from = Math.max(0, +f.sFrom || 0),
        to = Math.min(km, +f.sTo || km);
      if (to - from < 0.2) return FX.toast("O segmento precisa ter pelo menos 200 m.");
      const r = Routes.create(
        a,
        f.sName || `Segmento ${Fmt.num(from)}\u2013${Fmt.num(to)} km`,
        from * 1e3,
        to * 1e3,
      );
      (FX.toast(r ? "Segmento criado!" : "N\xE3o consegui criar esse trecho."),
        r && UI.summary(a, null, App.tab === "summary"));
    },
    routeStart: (el) => {
      const r = Store.data.routes.find((x) => x.id === el.dataset.v);
      ((App.sport = r.sport),
        r.sport === "swim" && (App.swimMode = "open"),
        (App.mode = "route"),
        (App.route = r),
        App.go("record"));
    },
    routeDel: async (el) => {
      (await FX.confirm(
        "Apagar rota?",
        "Os tempos registrados nela tamb\xE9m ser\xE3o apagados.",
        "Apagar",
        !0,
      )) &&
        ((Store.data.routes = Store.data.routes.filter((r) => r.id !== el.dataset.v)),
        Store.save(),
        App.go("history"));
    },
    routeBoard: (el) => {
      const r = Store.data.routes.find((x) => x.id === el.dataset.v),
        list = [...r.efforts].sort((a, b) => a.time - b.time);
      FX.modal(
        `<h3>${esc(r.name)}</h3><p class="muted">${Fmt.km(r.distance)} km \xB7 seus tempos</p><div class="list modal-list">${list.map((e, i) => `<div class="row"><span class="pos num ${i < 3 ? "top" + (i + 1) : ""}">${i + 1}</span><div class="grow"><b class="num">${Fmt.time(e.time)}</b><small>${new Date(e.date).toLocaleDateString("pt-BR")}</small></div><span class="num muted">${Fmt.pace(r.sport, r.distance / e.time)} ${Fmt.paceUnit(r.sport)}</span></div>`).join("")}</div><button class="btn ghost" data-m="ok">Fechar</button>`,
      );
    },
    gearAdd: async (el) => {
      const type = el.dataset.v,
        f = await FX.prompt(
          type === "shoe" ? "Novo t\xEAnis" : "Nova bike",
          [
            ["gName", "Nome", "text", "", type === "shoe" ? "ex.: Nike Pegasus 41" : "ex.: Caloi Elite"],
            ["gKm", "Quilometragem que j\xE1 tem", "number", "0"],
          ],
          "Adicionar",
        );
      !f || !f.gName || (Gear.add(type, f.gName, f.gKm), UI.gear());
    },
    gearDefault: (el) => {
      (Gear.setDefault(el.dataset.v), UI.gear());
    },
    gearRetire: (el) => {
      const g = Gear.get(el.dataset.v);
      ((g.retired = !g.retired), g.retired && (g.isDefault = !1), Store.save(), UI.gear());
    },
    buy: async (el) => {
      const it = Shop.item(el.dataset.v);
      if (Store.data.coins < it.price)
        return FX.toast(`Faltam ${it.price - Store.data.coins} moedas. Bora treinar!`);
      (await FX.confirm(
        `Comprar ${it.name}?`,
        `Custa ${it.price} moedas. Voc\xEA tem ${Store.data.coins}.`,
        "Comprar",
      )) &&
        (Shop.buy(it.id),
        FX.beep(),
        it.cat === "finish" && FX.finish(),
        FX.toast(`${it.name} equipado!`),
        UI.progress());
    },
    equip: (el) => {
      const [c, id] = el.dataset.v.split(":");
      (Shop.equip(c, id || null), c === "finish" && FX.finish(), UI.progress());
    },
    planStart: async (el) => {
      const p = CONFIG.plans.find((x) => x.id === el.dataset.v);
      (await FX.confirm(
        `Come\xE7ar "${p.name}"?`,
        `${p.weeks} semanas, ${p.perWeek} treinos por semana. O plano come\xE7a nesta semana.`,
        "Come\xE7ar",
      )) &&
        (Plans.start(p.id),
        (App.sport = p.sport),
        p.sport === "swim" && (App.swimMode = "open"),
        (App.mode = "plan"),
        FX.toast("Plano ativado!"),
        UI.plans());
    },
    planStop: async () => {
      (await FX.confirm("Abandonar plano?", "O progresso deste plano ser\xE1 perdido.", "Abandonar", !0)) &&
        ((Store.data.plan = null), Store.save(), App.mode === "plan" && (App.mode = "free"), UI.plans());
    },
    statsP: (el) => {
      ((App.statsP = el.dataset.v), UI.stats());
    },
    statsS: (el) => {
      ((App.statsS = el.dataset.v), UI.stats());
    },
    privHome: (el) => {
      const set = (lat, lng) => {
        (Object.assign(Store.data.privacy, { lat, lng, zone: !0 }),
          Store.save(),
          FX.toast("Zona de privacidade marcada"),
          UI.safety());
      };
      if (el.dataset.v === "last") {
        const a = [...Store.data.activities].reverse().find((x) => x.points && x.points.length);
        return a ? set(a.points[0][0], a.points[0][1]) : FX.toast("Nenhum treino com GPS ainda.");
      }
      navigator.geolocation.getCurrentPosition(
        (p) => set(p.coords.latitude, p.coords.longitude),
        () => FX.toast("N\xE3o consegui pegar sua localiza\xE7\xE3o."),
        { enableHighAccuracy: !0, timeout: 1e4 },
      );
    },
    loginGoogle: async () => {
      const tc = $("#authTerms");
      if (tc && !tc.checked) {
        const e = $("#authErr");
        e &&
          ((e.textContent =
            "Marque que voc\xEA concorda com os Termos e a Pol\xEDtica de Privacidade para continuar."),
          (e.hidden = !1));
        return;
      }
      const st = await Cloud.loadSettings(!0);
      if (st && st.loaded && !st.google)
        return FX.modal(
          `<div class="unlock"><div class="lock-anim">${I("lock")}</div><h3>Google ainda desligado</h3><p class="muted">O Supabase est\xE1 respondendo que o login com Google n\xE3o est\xE1 ativo. Confira em Authentication \u2192 Sign In / Providers \u2192 Google se a chave est\xE1 ligada e salva. Enquanto isso, entre com e-mail e senha.</p><button class="btn primary" data-m="ok">Usar e-mail</button></div>`,
        );
      try {
        await Cloud.loginGoogle();
      } catch (e) {
        FX.toast(Cloud.msg(e));
      }
    },
    legal: (el) => Legal.show(el.dataset.v === "terms" ? "terms" : "privacy"),
    deleteAccount: async () => {
      if (
        !(await FX.confirm(
          "Excluir conta?",
          "Isso apaga sua conta e TODOS os seus dados (treinos, amigos, ranking, territ\xF3rios e foto) de forma definitiva. N\xE3o d\xE1 para desfazer.",
          "Continuar",
          !0,
        ))
      )
        return;
      const r = await FX.modal(
        '<h3>Confirme a exclus\xE3o</h3><p class="muted">Digite <b>EXCLUIR</b> para apagar sua conta para sempre.</p><label class="field"><input id="delConf" autocomplete="off" autocapitalize="characters" placeholder="EXCLUIR"></label><div class="row2"><button class="btn ghost" data-m="no">Cancelar</button><button class="btn danger" data-m="yes">Excluir tudo</button></div>',
      );
      if (
        r !== "yes" ||
        String((FX.form && FX.form.delConf) || "")
          .trim()
          .toUpperCase() !== "EXCLUIR"
      )
        return r === "yes" ? FX.toast("Digite EXCLUIR para confirmar.") : null;
      try {
        await Cloud.deleteAccount();
        try {
          localStorage.removeItem("jg_authed");
        } catch {}
        ((App.setupData = null), (App.setupStep = 0), FX.toast("Conta exclu\xEDda."), UI.welcome());
      } catch (e) {
        FX.toast(
          /function|schema cache|not found/i.test(String(e && e.message))
            ? "Exclus\xE3o ainda n\xE3o ativada no servidor. Fale com o suporte."
            : Cloud.msg(e),
        );
      }
    },
    authMode: (el) => {
      ((App.authMode = el.dataset.v), UI.account());
    },
    pwToggle: (el) => {
      const i = $("#authPass");
      if (!i) return;
      const show = i.type === "password";
      ((i.type = show ? "text" : "password"), (el.innerHTML = I(show ? "eye" : "eyeOff")));
    },
    forgot: async () => {
      const f = await FX.prompt(
        "Recuperar senha",
        [
          [
            "fEmail",
            "E-mail da conta",
            "email",
            ($("#authEmail") && $("#authEmail").value) || "",
            "voce@email.com",
          ],
        ],
        "Enviar link",
        "Enviamos um link para voc\xEA criar uma senha nova.",
      );
      if (!(!f || !f.fEmail))
        try {
          (await Cloud.resetPassword(f.fEmail.trim()),
            FX.modal(
              `<div class="unlock"><div class="lock-anim open">${I("mail")}</div><h3>Confira seu e-mail</h3><p class="muted">Se existir uma conta com <b>${esc(f.fEmail)}</b>, o link de recupera\xE7\xE3o chega em instantes. Olhe tamb\xE9m o spam.</p><button class="btn primary" data-m="ok">Ok</button></div>`,
            ));
        } catch (e) {
          FX.toast(Cloud.msg(e));
        }
    },
    logout: async () => {
      if (
        await FX.confirm("Sair da conta?", "Seus dados continuam salvos neste aparelho e na nuvem.", "Sair")
      ) {
        await Cloud.logout();
        try {
          localStorage.removeItem("jg_authed");
        } catch {}
        ((App.setupData = null), (App.setupStep = 0), UI.welcome());
      }
    },
    profileSave: async () => {
      const u = $("#pfUser").value.trim(),
        n = $("#pfName").value.trim(),
        c = $("#pfCity").value.trim();
      if (u.length < 3) return FX.toast("Nome de usu\xE1rio precisa de 3 letras ou mais.");
      try {
        (await Cloud.saveProfile(u, n || "Atleta", c), FX.toast("Perfil criado!"), App.go("social"));
      } catch (e) {
        FX.toast(
          /duplicate|unique/i.test(e.message)
            ? "Esse nome de usu\xE1rio j\xE1 existe."
            : "Erro ao salvar o perfil.",
        );
      }
    },
    citySave: async () => {
      try {
        (await Cloud.saveProfile(Cloud.me.username, Cloud.me.name, $("#pfCity2").value.trim()),
          FX.toast("Cidade salva"));
      } catch {
        FX.toast("Erro ao salvar.");
      }
    },
    syncNow: async () => {
      (FX.toast("Sincronizando\u2026"),
        await Cloud.pull(),
        await Cloud.push(),
        FX.toast("Tudo sincronizado"),
        UI.account());
    },
    publishAll: async () => {
      FX.toast("Publicando treinos\u2026");
      try {
        (await Cloud.publishAll(), FX.toast("Hist\xF3rico publicado!"));
      } catch {
        FX.toast("Erro ao publicar.");
      }
    },
    rank: (el) => {
      const [k, v] = el.dataset.v.split(":");
      ((App.rank[k] = v || null), UI.social());
    },
    like: async (el) => {
      if (!Cloud.loggedIn()) return FX.toast("Entre na conta para curtir.");
      const on = el.dataset.on !== "1",
        n = el.querySelector(".num") || el.querySelector("span");
      (document.querySelectorAll(`[data-act="like"][data-v="${el.dataset.v}"]`).forEach((b) => {
        ((b.dataset.on = on ? "1" : "0"), b.classList.toggle("on", on));
        const c = b.querySelector(".num");
        (c && (c.textContent = Math.max(0, (+c.textContent || 0) + (on ? 1 : -1))),
          on && (b.classList.remove("pop"), b.offsetWidth, b.classList.add("pop")));
      }),
        on && FX.vibrate([20]));
      try {
        await Cloud.like(el.dataset.v, on);
      } catch {
        FX.toast("N\xE3o deu para curtir agora.");
      }
    },
    shareProfile: async () => {
      const u = Cloud.me && Cloud.me.username,
        n = Store.data.profile.name || "Atleta",
        text = `Me segue no JustGo${u ? ": @" + u : ""}! Bora treinar e dominar a cidade \u{1F3C3}\u200D\u2642\uFE0F\u{1F6B4}`;
      if (!Native.on && navigator.share)
        try {
          await navigator.share({ title: "JustGo \xB7 " + n, text });
          return;
        } catch {
          return;
        }
      const v = await FX.modal(
        `<div class="m-ic">\u{1F4E3}</div><h3>Compartilhar seu perfil</h3><p class="muted">Chame a galera para te seguir no JustGo.</p><div class="share-pv">${esc(text)}</div><div class="row2"><button class="btn ghost" data-m="copy">Copiar texto</button><button class="btn primary" data-m="wa">Enviar no WhatsApp</button></div>`,
      );
      if (v === "wa") {
        const url = "https://api.whatsapp.com/send?text=" + encodeURIComponent(text);
        Native.on ? Native.call("open", { url }) : window.open(url, "_blank");
      } else if (v === "copy")
        try {
          (await navigator.clipboard.writeText(text), FX.toast("Texto copiado!"));
        } catch {
          FX.toast(text);
        }
    },
    cpQuick: (el) => {
      const t = $("#" + el.dataset.t);
      t && ((t.value = el.dataset.v), t.dispatchEvent(new Event("input", { bubbles: !0 })), t.focus());
    },
    comments: async (el) => {
      if ((await UI.commentsSheet(el.dataset.v)) === "send" && FX.form.cmText && FX.form.cmText.trim()) {
        await Cloud.comment(el.dataset.v, FX.form.cmText.trim());
        const s = el.querySelector("span");
        ((s.textContent = +s.textContent + 1), App.actions.comments(el));
      }
    },
    follow: async (el) => {
      await Cloud.follow(el.dataset.v);
      let fr = !1;
      try {
        fr = (await Cloud.friendState(el.dataset.v)).friends;
      } catch {}
      (FX.toast(fr ? "Voc\xEAs agora s\xE3o amigos! \u{1F91D}" : "Seguindo!"),
        App.refreshSocial(el.dataset.v));
    },
    unfollow: async (el) => {
      let fr = !1;
      try {
        fr = (await Cloud.friendState(el.dataset.v)).friends;
      } catch {}
      (fr &&
        !(await FX.confirm(
          "Deixar de seguir?",
          "Voc\xEAs deixam de ser amigos (desafios e Tocha s\xE3o s\xF3 entre amigos).",
          "Deixar de seguir",
          !0,
        ))) ||
        (await Cloud.unfollow(el.dataset.v), App.refreshSocial(el.dataset.v));
    },
    raOpen: (el) => {
      Cloud.loggedIn() &&
        (App.tab !== "ract" &&
          (App.raFrom = { tab: App.tab, uid: UI._uid, club: UI._clubId, y: window.scrollY }),
        (App.tab = "ract"),
        (App.nav = "social"),
        UI.remote(el.dataset.v, el.dataset.cm === "1"));
    },
    raBack: () => {
      const f = App.raFrom || { tab: "social" };
      ((App.raFrom = null),
        f.tab === "user" && f.uid
          ? ((App.tab = "user"), (App.nav = "social"), UI.user(f.uid))
          : f.tab === "club" && f.club
            ? ((App.tab = "club"), (App.nav = "social"), UI.club(f.club))
            : f.tab === "notifs"
              ? App.go("notifs")
              : (App.go("social"), f.y && setTimeout(() => window.scrollTo(0, f.y), 900)));
    },
    raFocus: () => {
      const t = $("#raText");
      t && (t.scrollIntoView({ behavior: "smooth", block: "center" }), setTimeout(() => t.focus(), 350));
    },
    raFollow: async (el) => {
      try {
        (await Cloud.follow(el.dataset.v),
          Cloud._fol && Cloud._fol.add(el.dataset.v),
          (el.outerHTML = `<span class="badge">${I("check", "xs")} Seguindo</span>`),
          FX.toast("Seguindo!"));
      } catch {
        FX.toast("N\xE3o deu para seguir agora.");
      }
    },
    raComment: async (el) => {
      const t = $("#raText"),
        v = t && t.value.trim();
      if (!v) return t && t.focus();
      el.disabled = !0;
      try {
        (await Cloud.comment(el.dataset.v, v),
          (t.value = ""),
          await UI.raComments(el.dataset.v),
          FX.vibrate([15]));
      } catch {
        FX.toast("N\xE3o deu para comentar agora.");
      }
      el.disabled = !1;
    },
    raDelCm: async (el) => {
      if (
        (await FX.modal(
          '<h3>Apagar coment\xE1rio?</h3><div class="row2"><button class="btn ghost" data-m="no">Cancelar</button><button class="btn primary" data-m="ok">Apagar</button></div>',
        )) === "ok"
      ) {
        try {
          await Cloud.sb.from("comments").delete().eq("id", el.dataset.v);
        } catch {}
        UI.raComments(el.dataset.a);
      }
    },
    userOpen: (el) => {
      Cloud.loggedIn() && ((App.tab = "user"), (App.nav = "social"), UI.user(el.dataset.v));
    },
    clubCreate: () => {
      ((App.clubNew = null), UI.clubNew(0));
    },
    cnSet: (el) => {
      const [k, ...r] = el.dataset.v.split(":"),
        v = r.join(":"),
        S = App.clubNew;
      if (!S) return;
      const n = $("#cnName"),
        d = $("#cnDesc"),
        c = $("#cnCity");
      (n && (S.name = n.value),
        d && (S.description = d.value),
        c && (S.city = c.value),
        (S[k] = k === "goal" ? +v : v),
        UI.clubNew(App.clubStep || 0));
    },
    cnStep: (el) => {
      const S = App.clubNew;
      if (!S) return;
      const n = $("#cnName"),
        d = $("#cnDesc"),
        c = $("#cnCity");
      (n && (S.name = n.value), d && (S.description = d.value), c && (S.city = c.value));
      const to = +el.dataset.v;
      if (to > 0 && (S.name || "").trim().length < 3)
        return (FX.toast("D\xEA um nome ao clube (3 letras ou mais)."), UI.clubNew(0));
      (UI.clubNew(to), window.scrollTo(0, 0));
    },
    cnCreate: async (el) => {
      const S = App.clubNew;
      if (!S || (S.name || "").trim().length < 3) return FX.toast("D\xEA um nome ao clube.");
      ((el.disabled = !0), (el.textContent = "Criando\u2026"));
      try {
        const c = await Cloud.createClub(S.name.trim().slice(0, 40), S.goal, {
          description: (S.description || "").trim().slice(0, 120),
          sport: S.sport || null,
          color: S.color,
          icon: S.icon,
          kind: S.kind,
          city: (S.city || "").trim().slice(0, 40) || null,
        });
        ((App.clubNew = null),
          FX.beep([523, 659, 784]),
          await FX.modal(
            `<div class="ui8"><span class="ui8-ic on" style="background:${S.color}">${I(S.icon || "users")}</span><h3>Clube criado!</h3><p class="muted">Agora chame a galera. O c\xF3digo de convite \xE9:</p><div class="cn8-code num">${esc(c.invite_code)}</div><button class="btn primary" data-m="ok">${I("userPlus")}Ver o clube</button></div>`,
          ),
          (App.tab = "club"),
          (App.clubTab = "rank"),
          (UI._club = null),
          UI.club(c.id));
      } catch {
        ((el.disabled = !1),
          (el.innerHTML = `${I("check")}Criar clube`),
          FX.toast("Erro ao criar o clube. Tente de novo."));
      }
    },
    clubJoin: async () => {
      const f = await FX.prompt(
        "Entrar em um clube",
        [["cCode", "C\xF3digo de convite", "text", "", "ex.: K7P2QX"]],
        "Entrar",
      );
      if (!(!f || !f.cCode))
        try {
          const id = await Cloud.joinClub(f.cCode);
          (FX.toast("Voc\xEA entrou no clube!"), (App.tab = "club"), UI.club(id));
        } catch {
          FX.toast("C\xF3digo n\xE3o encontrado.");
        }
    },
    adStreak: () => Ads.saveStreak(),
    postMenu: (el) => Mod.postMenu(el.dataset.v, el.dataset.u),
    report: (el) => Mod.report(el.dataset.k || "post", el.dataset.v, el.dataset.u),
    modPanel: () => Mod.panel(),
    modTab: (el) => {
      ((App.modTab = el.dataset.v), Mod.panel());
    },
    modDo: async (el) => {
      const [rid, act] = el.dataset.v.split(":"),
        T = {
          dismiss: ["Ignorar den\xFAncia?", "O conte\xFAdo continua no ar e a den\xFAncia sai da lista."],
          hide: [
            "Ocultar o conte\xFAdo?",
            "Some do feed para todos. O autor ainda v\xEA e voc\xEA pode reexibir depois.",
          ],
          restore: ["Reexibir o conte\xFAdo?", "Volta a aparecer para todos."],
          delete: ["Apagar de vez?", "O conte\xFAdo \xE9 apagado do servidor. N\xE3o d\xE1 para desfazer."],
          ban: [
            "Banir o autor?",
            "A conta n\xE3o poder\xE1 mais publicar nem comentar, e tudo o que ela postou fica oculto.",
          ],
        }[act];
      if (!(!T || !(await FX.confirm(T[0], T[1], "Confirmar", act === "delete" || act === "ban"))))
        try {
          (await Cloud.modResolve(rid, act), FX.toast("Feito."), Mod.panel());
        } catch (e) {
          FX.toast("N\xE3o deu: " + String((e && e.message) || "").slice(0, 60));
        }
    },
    modUnban: async (el) => {
      if (
        await FX.confirm("Desbanir?", "A conta volta a publicar e o conte\xFAdo dela reaparece.", "Desbanir")
      )
        try {
          (await Cloud.modUnban(el.dataset.v), FX.toast("Conta liberada."), Mod.panel());
        } catch {
          FX.toast("N\xE3o deu agora.");
        }
    },
    adShield: () => Ads.shield(),
    adXp: (el) => Ads.doubleXp(el.dataset.v),
    notifF: (el) => {
      ((App.notifF = el.dataset.v), UI.notifsDraw());
    },
    flTab: (el) => {
      App.flState && ((App.flState.which = el.dataset.v), UI.followDraw());
    },
    torchChoose: async (el) => {
      let L = [];
      try {
        L = await Cloud.torchHolding(!0);
      } catch {}
      const t = L.find((x) => x.id === el.dataset.v);
      if (!t) return FX.toast("A Tocha n\xE3o est\xE1 mais com voc\xEA.");
      (await UI.torchPassSheet(t, !1)) &&
        (App.tab === "torch" ? UI.torch(t.id) : App.tab === "social" && UI.social());
    },
    unlockInfo: (el) => UI.unlockInfo(el.dataset.v),
    treeTier: (el) => {
      ((App.treeTier = +el.dataset.v), UI.progress());
    },
    clubOpen: (el) => {
      ((App.tab = "club"),
        (App.nav = "social"),
        (App.clubTab = "rank"),
        (UI._club = null),
        UI.club(el.dataset.v));
    },
    chalNew: (el) => {
      if (el && el.dataset && el.dataset.nf)
        return FX.toast("Desafios s\xE3o entre amigos: voc\xEAs dois precisam se seguir.");
      ((App.chal = { to: (el && el.dataset && el.dataset.v) || null, sport: "", days: 7, q: "" }),
        (App.tab = "chalPick"),
        (App.nav = "social"),
        UI.chalPick());
    },
    chpTo: (el) => {
      ((App.chal.to = App.chal.to === el.dataset.v ? null : el.dataset.v), UI.chalPickDraw());
    },
    chpSport: (el) => {
      ((App.chal.sport = el.dataset.v), UI.chalPickDraw());
    },
    chpDays: (el) => {
      ((App.chal.days = +el.dataset.v), UI.chalPickDraw());
    },
    chpSend: async (el) => {
      const S = App.chal;
      if (!(!S || !S.to)) {
        el.disabled = !0;
        try {
          (await Cloud.challenge(S.to, S.sport || null, S.days),
            FX.vibrate([20, 40, 20]),
            FX.toast("Desafio enviado! \u{1F525}"),
            (App.sub.social = "challenges"),
            App.go("social"));
        } catch {
          ((el.disabled = !1), FX.toast("N\xE3o deu para enviar o desafio."));
        }
      }
    },
    subTab2: (el) => {
      ((App.sub.social = el.dataset.v), App.go("social"));
    },
    followList2: (el) => {
      const [w, id] = el.dataset.v.split(":");
      ((App.tab = "followList"), (App.nav = "social"), UI.followList(w, id));
    },
    chalAnswer: async (el) => {
      const [id, ok] = el.dataset.v.split(":");
      (await Cloud.answerChallenge(id, ok === "1"),
        FX.toast(ok === "1" ? "Desafio aceito. Valendo!" : "Desafio recusado"),
        UI.social());
    },
    copy: (el) => {
      try {
        (navigator.clipboard.writeText(el.dataset.v), FX.toast("Copiado!"));
      } catch {
        FX.toast(el.dataset.v);
      }
    },
    terrRefresh: async () => {
      FX.toast("Buscando disputas\u2026");
      try {
        UI._terrOwners = await Cloud.territoryOwners(Object.keys(Store.data.territory));
      } catch {}
      App.go("history");
    },
    backup: () =>
      FX.download(
        `justgo-backup-${new Date().toISOString().slice(0, 10)}.json`,
        JSON.stringify(Store.data),
        "application/json",
      ),
    demo: () => App.demo(),
    reset: async () => {
      (await FX.confirm(
        "Apagar tudo?",
        "Todos os treinos, XP, medalhas e desbloqueios ser\xE3o apagados deste aparelho.",
        "Apagar",
        !0,
      )) && (localStorage.removeItem(Store.key), Store.load(), Shop.apply(), UI.onboarding(0));
    },
    ob: (el) => UI.onboarding(+el.dataset.v),
    gateAuth: (el) => UI.authx(el.dataset.v),
    gateBack: () => UI.welcome(),
    gateLogout: async () => {
      try {
        await Cloud.logout();
      } catch {}
      try {
        localStorage.removeItem("jg_authed");
      } catch {}
      ((App.setupData = null), UI.welcome());
    },
    suStep: (el) => UI.setup(Math.max(0, +el.dataset.v)),
    suSport: (el) => {
      const S = App.setupData,
        k = el.dataset.v,
        i = S.sports.indexOf(k);
      (i >= 0 ? S.sports.length > 1 && S.sports.splice(i, 1) : S.sports.push(k),
        el.classList.toggle("on", S.sports.includes(k)),
        FX.vibrate([12]));
    },
    suExp: (el) => {
      ((App.setupData.exp = el.dataset.v),
        document.querySelectorAll(".su-exp button").forEach((b) => b.classList.toggle("on", b === el)));
    },
    suGoal: (el) => {
      const S = App.setupData;
      ((S.goal = Math.max(1, Math.min(300, S.goal + +el.dataset.v * (S.goal >= 30 ? 5 : 1)))), UI.setup(2));
    },
    suGoalSet: (el) => {
      ((App.setupData.goal = +el.dataset.v), UI.setup(2));
    },
    suNext: async () => {
      const S = App.setupData,
        step = App.setupStep || 0,
        err = $("#suErr"),
        btn = $("#suNext"),
        show = (m) => {
          ((err.textContent = m), (err.hidden = !1));
        };
      if (((err.hidden = !0), step === 0)) {
        if (
          ((S.name = ($("#suName").value || "").trim()),
          (S.user = ($("#suUser").value || "").trim()),
          (S.city = ($("#suCity").value || "").trim()),
          S.name.length < 2)
        )
          return show("Digite seu nome.");
        if (S.user.length < 3) return show("O nome de usu\xE1rio precisa de pelo menos 3 caracteres.");
        if (App.userOk === !1) return show(`@${S.user} j\xE1 est\xE1 em uso. Tente outro.`);
        btn.disabled = !0;
        try {
          await Cloud.saveProfile(S.user, S.name, S.city);
        } catch (e) {
          return (
            (btn.disabled = !1),
            show(
              /duplicate|unique|23505/i.test(String(e.message || e.code || "")) || e.code === "23505"
                ? `@${S.user} j\xE1 est\xE1 em uso. Tente outro.`
                : Cloud.msg(e),
            )
          );
        }
        return UI.setup(1);
      }
      step === 1 &&
        !S.goalTouched &&
        (S.goal = S.exp === "avancado" ? 50 : S.exp === "intermediario" ? 25 : 10);
      const P = Store.data.profile;
      ((P.name = S.name || (Cloud.me && Cloud.me.name) || "Atleta"),
        (P.sports = S.sports.length ? S.sports : ["run"]),
        (P.experience = S.exp),
        (P.goalWeek = S.goal),
        (P.goalMonth = S.goal * 4),
        (P.missionSports && P.missionSports.length) || (P.missionSports = P.sports.slice(0, 2)),
        S.city && (P.city = S.city),
        (P.onboarded = !0),
        Store.save());
      try {
        Cloud.pushProfile();
      } catch {}
      ((App.sport = P.sports[0]),
        (App.mode = "free"),
        (App.setupData = null),
        (App.setupStep = 0),
        App.enterApp(!0),
        UI.firstRun(P));
    },
    obDone: () => {
      const P = Store.data.profile;
      P.name = $("#obName").value.trim() || "Atleta";
      const sports = [...document.querySelectorAll("input[name=obSport]:checked")].map((i) => i.value);
      ((P.sports = sports.length ? sports : ["run"]),
        (P.experience = (document.querySelector("input[name=obExp]:checked") || {}).value || "iniciante"),
        (P.goalWeek = Math.max(1, +$("#obGoal").value || 10)),
        (P.goalMonth = P.goalWeek * 4),
        (P.onboarded = !0),
        Store.save(),
        (App.sport = P.sports[0]),
        (App.mode = "free"),
        App.go("home"),
        FX.toast("Perfil pronto! Suas 3 miss\xF5es de hoje j\xE1 est\xE3o valendo."));
    },
  },
  refreshSocial(id) {
    if (this.tab === "followList" && UI._fl) return (UI._fl.myFol.delete(id), UI.followDraw());
    if (this.tab === "user") return UI.user(id);
    if (this.tab === "search") {
      const q = $("#searchQ");
      return UI.searchResults(q ? q.value.trim() : "");
    }
    UI.social();
  },
};
(document.addEventListener("DOMContentLoaded", () => App.init()),
  (window.App = App),
  (window.FX = FX),
  (window.UI = UI),
  (window.Store = Store),
  (window.View3D = View3D));
