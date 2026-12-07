const Native = {
  on: typeof window.JustGoNative < "u",
  seq: 0,
  pend: {},
  watchers: {},
  errs: {},
  wseq: 0,
  last: null,
  call(cmd, args = {}, wait = 45e3) {
    if (!this.on) return Promise.resolve(null);
    const id = ++this.seq;
    return new Promise((res) => {
      this.pend[id] = res;
      try {
        window.JustGoNative.postMessage(JSON.stringify({ id, cmd, ...args }));
      } catch {
        return (delete this.pend[id], res(null));
      }
      setTimeout(() => {
        this.pend[id] && (delete this.pend[id], res(null));
      }, wait);
    });
  },
  _resolve(id, data) {
    const f = this.pend[id];
    f && (delete this.pend[id], f(data));
  },
  _pos(p) {
    ((this.last = p),
      Object.values(this.watchers).forEach((w) => {
        try {
          w(p);
        } catch (e) {
          console.error(e);
        }
      }));
  },
  _posBatch(list) {
    (list || []).forEach((p) => this._pos(p));
  },
  _geoError(code, msg) {
    Object.values(this.errs).forEach((f) => {
      try {
        f && f({ code, message: msg });
      } catch {}
    });
  },
  back() {
    const prev = this._backAt || 0;
    this._backAt = 0;
    try {
      const m = document.getElementById("modal");
      if (m && m.classList.contains("show")) {
        const b = m.querySelector("[data-m=no]") || m.querySelector("[data-m=ok]");
        return (b ? b.click() : (m.classList.remove("show"), (m.innerHTML = "")), "handled");
      }
      const sd = document.getElementById("spotDraw");
      if (sd) return (sd.querySelector("[data-sd=close]").click(), "handled");
      const ov = [...document.querySelectorAll("body > .crop")].pop();
      if (ov) {
        const b = ov.querySelector("[data-c=no]");
        return (b ? b.click() : ov.remove(), "handled");
      }
      if (document.querySelector("body > .countdown")) return "handled";
      if (typeof App > "u") return "exit";
      if (App.tracker) return "training";
      if (App.tab === "gate")
        return App.gateStep === "auth"
          ? (UI.welcome(), "handled")
          : App.gateStep === "setup" && App.setupStep > 0
            ? (UI.setup(App.setupStep - 1), "handled")
            : prev && Date.now() - prev < 2e3
              ? "exit"
              : ((this._backAt = Date.now()), FX.toast("Toque de novo para sair"), "handled");
      if (typeof SwimSet < "u" && SwimSet.s) return "training";
      if (App.tab === "view3d") return (App.actions.v3Close(), "handled");
      if (App.tab === "retro") return (App.actions.retroClose(), "handled");
      if (App.tab && App.tab !== "home") {
        const back = document.querySelector(
            ".top .back, .top [data-act=back], header .back, [data-act=back]",
          ),
          t0 = App.tab;
        return (back && back.click(), (!back || App.tab === t0) && App.go("home"), "handled");
      }
      const sc = document.scrollingElement || document.documentElement;
      if (sc && sc.scrollTop > 200) return (window.scrollTo({ top: 0, behavior: "smooth" }), "handled");
      const now = Date.now();
      return now - prev < 2200
        ? "exit"
        : ((this._backAt = now), typeof FX < "u" && FX.toast("Toque em voltar de novo para sair"), "handled");
    } catch {
      try {
        if (typeof App < "u" && App.tab !== "home") return (App.go("home"), "handled");
      } catch {}
    }
    return "exit";
  },
  updateReady(build) {
    if (document.querySelector(".upd")) return;
    const el = document.createElement("div");
    ((el.className = "upd"),
      (el.innerHTML =
        '<div class="grow"><b>Nova vers\xE3o do JustGo</b><small>Toque para atualizar agora</small></div><button class="go">Atualizar</button><button class="x" aria-label="Depois">\u2715</button>'),
      (el.querySelector(".go").onclick = () => {
        if (window.App && App.tracker) {
          (el.remove(), window.FX && FX.toast("Atualiza sozinho quando o treino terminar."));
          return;
        }
        (el.remove(), this.call("reload"));
      }),
      (el.querySelector(".x").onclick = () => el.remove()),
      document.body.appendChild(el));
  },
  async shareBlob(name, blob, mime) {
    const b64 = await new Promise((res) => {
      const r = new FileReader();
      ((r.onload = () => res(String(r.result).split(",")[1] || "")), r.readAsDataURL(blob));
    });
    return this.call("share", { name, mime: mime || blob.type || "application/octet-stream", b64 });
  },
};
if (((window.JG = Native), Native.on)) {
  document.documentElement.classList.add("is-native");
  const toPos = (p) => ({
      coords: {
        latitude: p.lat,
        longitude: p.lng,
        altitude: p.alt,
        accuracy: p.acc,
        speed: p.speed,
        heading: null,
        altitudeAccuracy: null,
      },
      timestamp: p.t,
    }),
    geo = {
      getCurrentPosition(ok, err) {
        Native.call("geoGet", { ask: !0 }).then((r) =>
          r && r.lat != null
            ? ok(toPos(r))
            : err && err({ code: r && r.denied ? 1 : 2, message: "Sem localiza\xE7\xE3o" }),
        );
      },
      watchPosition(ok, err) {
        const id = ++Native.wseq;
        return (
          (Native.watchers[id] = (p) => ok(toPos(p))),
          (Native.errs[id] = err),
          Native.call("geoWatch").then((r) => {
            r && r.denied && err && err({ code: 1, message: "Permiss\xE3o negada" });
          }),
          Native.last &&
            Date.now() - Native.last.t < 15e3 &&
            setTimeout(() => Native.watchers[id] && ok(toPos(Native.last)), 0),
          id
        );
      },
      clearWatch(id) {
        (delete Native.watchers[id],
          delete Native.errs[id],
          Object.keys(Native.watchers).length || Native.call("geoUnwatch"));
      },
    };
  try {
    Object.defineProperty(navigator, "geolocation", { value: geo, configurable: !0 });
  } catch {}
  window.open = (url) => (url && Native.call("open", { url: String(url) }), null);
}
