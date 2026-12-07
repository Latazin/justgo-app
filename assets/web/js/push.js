const PushJG = {
  key: "justgo_push_tok",
  tok() {
    let t = null;
    try {
      t = localStorage.getItem(this.key);
    } catch {}
    if (!t) {
      t =
        (crypto.randomUUID && crypto.randomUUID()) ||
        "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
          const r = (Math.random() * 16) | 0;
          return (c === "x" ? r : (r & 3) | 8).toString(16);
        });
      try {
        localStorage.setItem(this.key, t);
      } catch {}
    }
    return t;
  },
  data() {
    const D = Store.data,
      last = D.activities.reduce((m, a) => Math.max(m, a.start || 0), 0);
    let streak = 0;
    try {
      streak = Game.streakDays();
    } catch {}
    return {
      url: CONFIG.supabase.url,
      key: CONFIG.supabase.anonKey,
      name: D.profile.name || "",
      lastTrain: last,
      streak,
      social: Pref("notifSocial") !== !1,
      remind: Pref("notifRemind") !== !1,
      remindHour: +Pref("notifHour") || 18,
    };
  },
  async sync() {
    if (!Native.on || !Store.data) return;
    const data = this.data();
    if (Cloud.loggedIn()) {
      const tok = this.tok();
      try {
        const { error } = await Cloud.sb.rpc("push_register", { tok });
        error || (data.tok = tok);
      } catch {}
    }
    try {
      await Native.call("notifSetup", { data }, 15e3);
    } catch {}
  },
  async logout() {
    if (Native.on) {
      try {
        await Cloud.sb.rpc("push_unregister", { tok: this.tok() });
      } catch {}
      try {
        await Native.call("notifSetup", { data: { tok: null } }, 15e3);
      } catch {}
    }
  },
  async askOpen(tries = 0) {
    if (!Native.on || !Store.data || !Store.data.profile.onboarded || App.tracker) return;
    const md = $("#modal");
    if (md && md.classList.contains("show")) {
      tries < 6 && setTimeout(() => this.askOpen(tries + 1), 4e3);
      return;
    }
    const st = await Native.call("notifState", {}, 8e3).catch(() => null);
    if (
      !st ||
      st.enabled ||
      App.tracker ||
      (await FX.modal(`<div class="m-hero">${I("bell")}</div><h3>Ative as notifica\xE7\xF5es</h3>
      <p class="muted">Saiba na hora quando algu\xE9m seguir voc\xEA, curtir ou comentar um treino. Durante o treino, dist\xE2ncia, tempo e ritmo aparecem na tela de bloqueio.</p>
      <div class="row2"><button class="btn ghost" data-m="no">Agora n\xE3o</button><button class="btn primary" data-m="yes">Ativar</button></div>`)) !==
        "yes"
    )
      return;
    const r = await Native.call("notifAsk", {}, 6e4).catch(() => null);
    if (r && r.ok) {
      (FX.toast("Notifica\xE7\xF5es ativadas!"), this.sync());
      return;
    }
    if ((st.build || 0) >= 37) {
      (FX.toast("Ative \u201CNotifica\xE7\xF5es\u201D e volte para o app"),
        await Native.call("notifSettings", {}, 1e4).catch(() => null));
      return;
    }
    FX.modal(
      '<h3>Ative nas configura\xE7\xF5es</h3><p class="muted">Abra as <b>Configura\xE7\xF5es do Android \u2192 Apps \u2192 JustGo \u2192 Notifica\xE7\xF5es</b> e ative.</p><button class="btn primary" data-m="ok">Entendi</button>',
    );
  },
  askOnce() {
    return this.askOpen();
  },
  inApp(n) {
    if (!n || App.tracker) return;
    document.querySelectorAll(".ib11").forEach((x) => x.remove());
    const el = document.createElement("button");
    ((el.className = "ib11"),
      (el.dataset.go = n.go || "notifs"),
      (el.innerHTML = `<span class="ib11-ic">${I(/curtiu/.test(n.title) ? "heart" : /seguir/.test(n.title) ? "userPlus" : "message")}</span><span class="ib11-t"><b>${esc(n.title || "JustGo")}</b><small>${esc(n.body || "")}</small></span>`),
      (el.onclick = () => {
        el.remove();
        const [k, ...rest] = String(el.dataset.go).split(":"),
          v = rest.join(":");
        Cloud.loggedIn() &&
          (k === "ra" && v
            ? App.actions.raOpen({ dataset: { v, cm: "1" } })
            : k === "user" && v
              ? App.actions.userOpen({ dataset: { v } })
              : App.go("notifs"));
      }),
      document.body.append(el),
      FX.vibrate && FX.vibrate([12]),
      setTimeout(() => {
        (el.classList.add("out"), setTimeout(() => el.remove(), 400));
      }, 5500));
    try {
      UI.bellDot && UI.bellDot();
    } catch {}
  },
  async test() {
    FX.toast("Enviando notifica\xE7\xE3o de teste\u2026");
    const st = await Native.call("notifState", {}, 8e3);
    if (!st)
      return FX.modal(
        '<h3>Atualize o app</h3><p class="muted">Esta vers\xE3o do app instalado ainda n\xE3o tem notifica\xE7\xF5es. Instale a vers\xE3o mais nova (Play Store ou o APK mais recente).</p><button class="btn primary" data-m="ok">Entendi</button>',
      );
    if (st.error) return FX.toast("Erro nas notifica\xE7\xF5es: " + String(st.error).slice(0, 120));
    if (!st.enabled) {
      const r2 = await Native.call("notifAsk", {}, 6e4);
      if (!r2 || !r2.ok)
        return FX.modal(
          '<h3>Notifica\xE7\xF5es bloqueadas</h3><p class="muted">Abra as <b>Configura\xE7\xF5es do Android \u2192 Apps \u2192 JustGo \u2192 Notifica\xE7\xF5es</b> e ative.</p><button class="btn primary" data-m="ok">Entendi</button>',
        );
    }
    const r = await Native.call(
      "notifTest",
      { title: "Tudo certo!", body: "\xC9 assim que os avisos do JustGo v\xE3o aparecer." },
      1e4,
    );
    !r || !r.ok
      ? FX.toast(
          "N\xE3o consegui mostrar a notifica\xE7\xE3o" +
            (r && r.error ? ": " + String(r.error).slice(0, 100) : ""),
        )
      : setTimeout(
          () =>
            FX.toast(
              st.fcm
                ? "Avisos instant\xE2neos ligados \u26A1"
                : "Avisos chegam a cada ~15 min (instant\xE2neo ainda n\xE3o ligado)",
            ),
          1800,
        );
  },
};
(() => {
  const al = Cloud.afterLogin.bind(Cloud);
  Cloud.afterLogin = async function (...a) {
    const r = await al(...a);
    return (setTimeout(() => PushJG.sync(), 2500), r);
  };
  const lo = Cloud.logout.bind(Cloud);
  ((Cloud.logout = async function (...a) {
    return (await PushJG.logout(), lo(...a));
  }),
    document.addEventListener("visibilitychange", () => {
      document.hidden && PushJG.sync();
    }),
    setTimeout(() => PushJG.sync(), 4e3),
    setTimeout(() => PushJG.askOpen(), 3500));
})();
