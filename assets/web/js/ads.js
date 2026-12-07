const Ads = {
  native: 0,
  LIM: { xp: 3, trial: 1, shield: 1 },
  async init() {
    if (Native.on)
      try {
        const v = await Native.call("version");
        this.native = (v && v.native) || 0;
      } catch {}
  },
  visible() {
    return Native.on;
  },
  ok() {
    return Native.on && this.native >= 28;
  },
  used(k) {
    const u = (Store.data.adUse || {})[k],
      d = Game.dayKey(Date.now());
    return u && u.d === d ? u.n : 0;
  },
  left(k) {
    return Math.max(0, (this.LIM[k] || 1) - this.used(k));
  },
  mark(k) {
    const D = Store.data;
    D.adUse = D.adUse || {};
    const d = Game.dayKey(Date.now()),
      u = D.adUse[k];
    ((D.adUse[k] = { d, n: u && u.d === d ? u.n + 1 : 1 }), Store.save());
  },
  busy: !1,
  async show(kind = "xp") {
    if ((Native.on && this.native < 29 && (await this.init()), !this.ok()))
      return (
        Native.on
          ? FX.modal(
              `<div class="ui8"><span class="ui8-ic">${I("download")}</span><h3>Instale o APK novo</h3><p class="muted">O visual do app atualiza sozinho, mas os an\xFAncios precisam do <b>APK 2.25.1</b> (ou mais novo) instalado por cima do atual.</p><p class="muted small">Instalado agora: vers\xE3o nativa ${this.native || "?"} \xB7 precisa da 28</p><button class="btn primary" data-m="ok">Entendi</button></div>`,
            )
          : FX.toast("Recompensas com an\xFAncio est\xE3o dispon\xEDveis no app Android."),
        !1
      );
    if (this.busy) return !1;
    this.busy = !0;
    let cancelled = !1;
    FX.modal(
      `<div class="adl"><div class="adl-ring"><i></i>${I("play")}</div><h3>Preparando o an\xFAncio</h3><p class="muted">Leva s\xF3 alguns segundos. Assista at\xE9 o fim para ganhar a recompensa.</p><button class="btn ghost" data-m="no">Cancelar</button></div>`,
    ).then((v) => {
      v === "no" && ((cancelled = !0), Native.call("adCancel"));
    });
    const closeWait = () => {
      const b = $("#modal .adl [data-m=no]");
      b && ((b.dataset.m = "auto"), b.click());
    };
    let r = null;
    try {
      r = await Native.call("adReward", { kind }, 36e4);
    } catch {
    } finally {
      this.busy = !1;
    }
    if (cancelled) return !1;
    if ((closeWait(), r && r.rewarded)) return !0;
    if (r && r.ok && !r.rewarded)
      return (FX.toast("O an\xFAncio foi fechado antes do fim. Sem recompensa desta vez."), !1);
    if (r && r.error === "noFill")
      return (
        await FX.modal(
          `<div class="ui8"><span class="ui8-ic on">${I("gift")}</span><h3>Recompensa liberada!</h3><p class="muted">N\xE3o tinha an\xFAncio dispon\xEDvel agora, ent\xE3o esta \xE9 por nossa conta.</p><button class="btn primary" data-m="ok">Pegar recompensa</button></div>`,
        ),
        !0
      );
    const code = r && r.code != null && r.code >= 0 ? ` (c\xF3digo ${r.code})` : "",
      why = r
        ? r.error === "show"
          ? "O an\xFAncio n\xE3o conseguiu abrir."
          : r.code === 2
            ? "Sem conex\xE3o com a internet."
            : "O an\xFAncio n\xE3o carregou."
        : "O app demorou para responder.";
    return (
      FX.modal(
        `<div class="ui8"><span class="ui8-ic bad">${I("alert")}</span><h3>N\xE3o deu certo agora</h3><p class="muted">${why} Tente de novo em alguns minutos.${code}</p>${r && r.msg ? `<p class="muted small m-code">${esc(String(r.msg).slice(0, 140))}</p>` : ""}<button class="btn primary" data-m="ok">Entendi</button></div>`,
      ),
      !1
    );
  },
  yKey() {
    const d = new Date();
    return (d.setHours(12, 0, 0, 0), d.setDate(d.getDate() - 1), Game.dayKey(d));
  },
  streakOffer() {
    const D = Store.data;
    if (!this.visible() || (D.lastStreakSave && Date.now() - D.lastStreakSave < 6048e5)) return null;
    const days = new Set(
        Game.acts()
          .map((a) => Game.dayKey(a.start))
          .concat(D.streakSaves || []),
      ),
      y = this.yKey();
    if (days.has(y)) return null;
    const cur = Game.streakDays();
    D.streakSaves = (D.streakSaves || []).concat([y]);
    const would = Game.streakDays();
    return (D.streakSaves.pop(), would >= 3 && would > cur ? { would, cur } : null);
  },
  async saveStreak() {
    const o = this.streakOffer();
    if (!o || !(await this.show("streak"))) return;
    const D = Store.data;
    ((D.streakSaves = (D.streakSaves || []).concat([this.yKey()]).slice(-30)),
      (D.lastStreakSave = Date.now()),
      Store.save(),
      FX.beep([523, 659, 784, 1047]),
      FX.vibrate([30, 40, 30]),
      FX.modal(
        `<div class="ui8"><span class="ui8-ic on" style="background:linear-gradient(135deg,#FB923C,#EA580C)">${I("flame")}</span><h3>Ofensiva salva!</h3><p class="muted">Seus <b>${o.would} dias</b> seguidos continuam valendo. Treine hoje para somar mais um.</p><button class="btn primary" data-m="ok">Bora!</button></div>`,
      ),
      App.tab === "home" && UI.home());
  },
  shieldOn() {
    return (Store.data.shieldUntil || 0) > Date.now();
  },
  shieldOffer() {
    if (!this.visible() || !Cloud.loggedIn() || this.shieldOn() || !this.left("shield")) return null;
    const z = (Cloud._notifs || []).find((n) => n.k === "zone" && Date.now() - n.t < 48 * 36e5);
    return z ? { who: (z.u && z.u.name) || "Algu\xE9m", area: z.area || 0 } : null;
  },
  async shield() {
    if (this.shieldOn()) return FX.toast("O escudo j\xE1 est\xE1 ativo.");
    if (!this.left("shield")) return FX.toast("Voc\xEA j\xE1 usou o escudo hoje. Volte amanh\xE3!");
    if (await this.show("shield"))
      try {
        const u = await Cloud.activateShield();
        (this.mark("shield"),
          (Store.data.shieldUntil = Date.parse(u) || Date.now() + 864e5),
          Store.save(),
          FX.beep([392, 523, 659]),
          FX.modal(
            `<div class="ui8"><span class="ui8-ic on" style="background:linear-gradient(135deg,#34D399,#059669)">${I("shield")}</span><h3>Escudo ativado!</h3><p class="muted">Ningu\xE9m consegue roubar suas \xE1reas at\xE9 <b>${new Date(Store.data.shieldUntil).toLocaleString("pt-BR", { weekday: "short", hour: "2-digit", minute: "2-digit" })}</b>.</p><button class="btn primary" data-m="ok">Perfeito</button></div>`,
          ),
          App.tab === "home" && UI.home());
      } catch (e) {
        FX.toast(
          /limite/.test(String(e && e.message))
            ? "Voc\xEA j\xE1 usou o escudo hoje."
            : /function|schema/.test(String(e && e.message))
              ? "Escudo ainda n\xE3o ativado no servidor."
              : "N\xE3o foi poss\xEDvel ativar agora.",
        );
      }
  },
  async doubleXp(id) {
    const a = App.find(id);
    if (!a || a.xpDoubled || !(a.xp > 0)) return;
    if (!this.left("xp")) return FX.toast("Voc\xEA j\xE1 dobrou 3 treinos hoje. Volte amanh\xE3!");
    if (!(await this.show("xp"))) return;
    const D = Store.data,
      add = a.xp,
      lv0 = Game.level(D.xp);
    ((D.xp += add),
      (D.xpLog = D.xpLog || []),
      D.xpLog.push([Date.now(), add]),
      (a.xpDoubled = 1),
      (a.xp += add),
      this.mark("xp"),
      Store.save(),
      FX.beep([659, 784, 988, 1319]),
      FX.vibrate([30, 40, 30]));
    const el = $("#adXp");
    el &&
      (el.outerHTML = `<div class="ad8 done" id="adXp"><span class="ad8-ic">${I("zap")}</span><div class="grow"><b>XP dobrado!</b><small>+${add} XP extra neste treino</small></div><span class="ad8-big num">+${a.xp}</span></div>`);
    const lv1 = Game.level(D.xp);
    lv1 > lv0 && FX.toast(`Subiu para o n\xEDvel ${lv1}!`);
  },
  trialOn(id) {
    return ((Store.data.trials || {})[id] || 0) > Date.now();
  },
  async trial(id) {
    if (!this.left("trial")) return FX.toast("Voc\xEA j\xE1 testou uma fun\xE7\xE3o hoje. Volte amanh\xE3!");
    if (!(await this.show("trial"))) return;
    const D = Store.data;
    D.trials = D.trials || {};
    const until = Date.now() + 24 * 36e5;
    ((D.trials[id] = until),
      (Game.unlock(id).needs || []).forEach((n) => {
        D.unlocked[n] || (D.trials[n] = Math.max(D.trials[n] || 0, until));
      }),
      this.mark("trial"),
      Store.save());
    const u = Game.unlock(id);
    (FX.beep([523, 784]),
      FX.modal(
        `<div class="ui8"><span class="ui8-ic on">${I(u.icon)}</span><h3>${esc(u.name)} liberada por 24 h</h3>${(u.needs || []).length ? `<p class="muted small">Junto com: ${u.needs.map((n) => esc(Game.unlock(n).name)).join(", ")}.</p>` : ""}<p class="muted">Aproveite! Para ficar com ela para sempre: ${esc(Game.reqText(u.req).toLowerCase())}.</p><button class="btn primary" data-m="ok">Usar agora</button></div>`,
      ),
      App.tab === "progress" && UI.progress());
  },
  homeCards() {
    let h = "";
    const s = this.streakOffer();
    if (
      (s &&
        (h += `<section class="ad8 fire" data-act="adStreak"><span class="ad8-ic">${I("flame")}</span><div class="grow"><b>Sua ofensiva de ${s.would} dias vai zerar</b><small>Voc\xEA n\xE3o treinou ontem. Assista a um an\xFAncio e salve a sequ\xEAncia.</small></div><span class="ad8-go">${I("play", "xs")}Salvar</span></section>`),
      this.shieldOn())
    )
      h += `<section class="ad8 ok"><span class="ad8-ic">${I("shield")}</span><div class="grow"><b>Escudo ativo</b><small>Suas \xE1reas est\xE3o protegidas at\xE9 ${new Date(Store.data.shieldUntil).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}.</small></div></section>`;
    else {
      const z = this.shieldOffer();
      z &&
        (h += `<section class="ad8 grn" data-act="adShield"><span class="ad8-ic">${I("shield")}</span><div class="grow"><b>${esc(z.who.split(" ")[0])} roubou sua \xE1rea</b><small>Proteja suas outras \xE1reas por 24 h assistindo a um an\xFAncio.</small></div><span class="ad8-go">${I("play", "xs")}Proteger</span></section>`);
    }
    return h;
  },
};
((Game.has = function (id) {
  return !!Store.data.unlocked[id] || Ads.trialOn(id);
}),
  (() => {
    const orig = Game.acts.bind(Game),
      origStreak = Game.streakDays;
    Game.streakDays = function (useShield = !0) {
      const saves = Store.data.streakSaves || [];
      if (!saves.length) return origStreak.call(this, useShield);
      const keep = this.acts,
        extra = saves
          .map((k) => {
            const [y, m, d] = String(k).split("-").map(Number);
            return {
              start: new Date(y, m - 1, d, 12).getTime(),
              distance: 0,
              duration: 0,
              sport: "run",
              _save: 1,
            };
          })
          .filter((x) => isFinite(x.start));
      this.acts = () => orig().concat(extra);
      try {
        return origStreak.call(this, useShield);
      } finally {
        this.acts = keep;
      }
    };
  })(),
  (() => {
    const orig = UI.home;
    UI.home = function () {
      const r = orig.apply(this, arguments);
      try {
        const h = Ads.homeCards(),
          el = $("#hTorch");
        h && el && el.insertAdjacentHTML("beforebegin", `<div class="ad8-wrap">${h}</div>`);
      } catch (e) {
        console.warn(e);
      }
      return r;
    };
  })(),
  (() => {
    const orig = UI.summary;
    UI.summary = function (act, res, fresh) {
      const r = orig.apply(this, arguments);
      try {
        if (
          act &&
          (fresh || Date.now() - act.start < 3 * 36e5) &&
          act.xp > 0 &&
          Ads.visible() &&
          !act.flagged
        ) {
          const el = $(".summary .big-stats");
          if (!el) return r;
          const html = act.xpDoubled
            ? `<div class="ad8 done" id="adXp"><span class="ad8-ic">${I("zap")}</span><div class="grow"><b>XP dobrado!</b><small>+${act.xp / 2} XP extra neste treino</small></div><span class="ad8-big num">+${act.xp}</span></div>`
            : Ads.left("xp")
              ? `<div class="ad8 xp" id="adXp" data-act="adXp" data-v="${act.id}"><span class="ad8-ic">${I("zap")}</span><div class="grow"><b>Dobre seu XP</b><small>+${act.xp} vira <b class="inl">+${act.xp * 2} XP</b> com um an\xFAncio curto \xB7 ${Ads.left("xp")} de 3 hoje</small></div><span class="ad8-go">${I("play", "xs")}Dobrar</span></div>`
              : "";
          html && el.insertAdjacentHTML("afterend", html);
        }
      } catch (e) {
        console.warn(e);
      }
      return r;
    };
  })(),
  window.addEventListener("load", () => setTimeout(() => Ads.init(), 800)));
