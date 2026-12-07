const Gear = {
  list(type) {
    return Store.data.gear.filter((g) => !type || g.type === type);
  },
  get(id) {
    return Store.data.gear.find((g) => g.id === id);
  },
  km(g) {
    return (
      (g.km0 || 0) +
      Store.data.activities.filter((a) => a.gear === g.id && !a.flagged).reduce((s, a) => s + a.distance, 0) /
        1e3
    );
  },
  typeFor(sport) {
    return (CONFIG.sports[sport] || {}).foot ? "shoe" : sport === "ride" ? "bike" : null;
  },
  add(type, name, km0) {
    const g = {
      id: uid(),
      type,
      name,
      km0: +km0 || 0,
      retired: !1,
      isDefault: !this.list(type).some((x) => x.isDefault && !x.retired),
    };
    return (Store.data.gear.push(g), Store.save(), g);
  },
  setDefault(id) {
    const g = this.get(id);
    (this.list(g.type).forEach((x) => (x.isDefault = x.id === id)), Store.save());
  },
  status(g) {
    const lim = CONFIG.gear[g.type],
      km = this.km(g);
    return {
      km,
      lim,
      pct: Math.min(100, (km / lim.max) * 100),
      level: km >= lim.max ? "bad" : km >= lim.warn ? "warn" : "ok",
    };
  },
  hook(act, r) {
    const type = Gear.typeFor(act.sport);
    if (!type) return;
    if (!act.gear) {
      const d = Gear.list(type).find((g2) => g2.isDefault && !g2.retired);
      d && (act.gear = d.id);
    }
    const g = act.gear && Gear.get(act.gear);
    if (!g) return;
    const st = Gear.status(g);
    type === "shoe" &&
      st.level !== "ok" &&
      (r.gearWarn = `${g.name} j\xE1 tem ${Math.round(st.km)} km. ${st.level === "bad" ? "Hora de trocar o t\xEAnis!" : "Comece a pensar em trocar."}`);
  },
};
Game.hooks.unshift(Gear.hook);
const Privacy = {
    trim(points) {
      if (!points || points.length < 2) return points || [];
      const P = Store.data.privacy;
      let out = points;
      if (
        (P.zone && P.lat != null && (out = out.filter((p) => Geo.dist(p, [P.lat, P.lng]) > P.radius)),
        P.trimEnds && out.length > 4)
      ) {
        const cut = (arr) => {
            let d = 0,
              i = 1;
            for (; i < arr.length && ((d += Geo.dist(arr[i - 1], arr[i])), !(d > 200)); i++);
            return i;
          },
          a = cut(out),
          b = out.length - cut([...out].reverse());
        out = a < b ? out.slice(a, b) : [];
      }
      return out;
    },
  },
  Hex = {
    R: 6378137,
    size() {
      return CONFIG.territory.hexSize;
    },
    merc(lat, lng) {
      return [
        (this.R * lng * Math.PI) / 180,
        this.R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)),
      ];
    },
    unmerc(x, y) {
      return [
        ((2 * Math.atan(Math.exp(y / this.R)) - Math.PI / 2) * 180) / Math.PI,
        ((x / this.R) * 180) / Math.PI,
      ];
    },
    scale(lat) {
      return 1 / Math.cos((lat * Math.PI) / 180);
    },
    id(lat, lng) {
      const [x, y] = this.merc(lat, lng),
        s = this.size() * this.scale(-20),
        q = ((Math.sqrt(3) / 3) * x - y / 3) / s,
        r = ((2 / 3) * y) / s;
      let rx = Math.round(q),
        rz = Math.round(r),
        ry = Math.round(-q - r);
      const dx = Math.abs(rx - q),
        dz = Math.abs(rz - r),
        dy = Math.abs(ry + q + r);
      return (dx > dy && dx > dz ? (rx = -ry - rz) : dz > dy && (rz = -rx - ry), rx + "," + rz);
    },
    polygon(id) {
      const [q, r] = id.split(",").map(Number),
        s = this.size() * this.scale(-20),
        cx = s * Math.sqrt(3) * (q + r / 2),
        cy = s * 1.5 * r;
      return Array.from({ length: 6 }, (_, i) => {
        const a = (Math.PI / 180) * (60 * i - 30);
        return this.unmerc(cx + s * Math.cos(a), cy + s * Math.sin(a));
      });
    },
    fromPoints(points) {
      const set = new Set();
      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        set.add(this.id(p[0], p[1]));
        const q = points[i + 1];
        if (!q || q[4]) continue;
        const d = Geo.dist(p, q),
          n = Math.floor(d / 40);
        for (let k = 1; k < n; k++)
          set.add(this.id(p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n));
      }
      return [...set];
    },
    areaKm2(n) {
      const s = this.size();
      return (n * ((3 * Math.sqrt(3)) / 2) * s * s) / 1e6;
    },
    hook(act, r) {
      if (!act.points || act.points.length < 2) return;
      const T = Store.data.territory,
        before = Object.keys(T).length,
        hexes = Hex.fromPoints(act.points);
      (hexes.forEach((h) => {
        const t = T[h] || (T[h] = { n: 0, first: act.start });
        (t.n++, (t.last = act.start));
      }),
        (act.hexes = hexes.length),
        (r.newHexes = Object.keys(T).length - before),
        (r._hexes = hexes));
    },
  },
  Shop = {
    item(id) {
      return CONFIG.shop.find((x) => x.id === id);
    },
    owned(id) {
      return !!Store.data.owned[id];
    },
    buy(id) {
      const it = this.item(id),
        D = Store.data;
      return !it || this.owned(id) || D.coins < it.price
        ? !1
        : ((D.coins -= it.price),
          (D.owned[id] = Date.now()),
          (D.equipped[it.cat] = id),
          Store.save(),
          this.apply(),
          !0);
    },
    equip(cat, id) {
      ((Store.data.equipped[cat] = id), Store.save(), this.apply());
    },
    val(cat) {
      const id = Store.data.equipped[cat],
        it = id && this.item(id);
      return it ? it.value : null;
    },
    lineColor(sport) {
      return this.val("line") || CONFIG.sports[sport].color;
    },
    apply() {
      const root = document.documentElement,
        P = Store.data.profile;
      if (!P.v5) {
        ((P.v5 = 1), P.theme === "dark" && !Store.data.equipped.theme && (P.theme = "light"));
        try {
          Store.save();
        } catch {}
      }
      const t =
        P.theme === "auto"
          ? matchMedia("(prefers-color-scheme: light)").matches
            ? "light"
            : "dark"
          : P.theme;
      ((root.dataset.theme = this.val("theme") || t),
        root.style.setProperty("--frame", this.val("frame") || "var(--brand)"),
        root.style.setProperty(
          "--avatar-bg",
          this.val("avatar") || "linear-gradient(145deg,#5B6475,#2F3540)",
        ));
      const light = root.dataset.theme === "light",
        meta = document.querySelector("meta[name=theme-color]");
      (meta && (meta.content = light ? "#F3F4F6" : "#0B0C0E"),
        typeof Native < "u" && Native.on && Native.call("ui", { bg: light ? "#F3F4F6" : "#0B0C0E", light }));
    },
  },
  Background = {
    silentSrc() {
      if (this._src) return this._src;
      const rate = 8e3,
        n = rate,
        buf = new ArrayBuffer(44 + n),
        v = new DataView(buf),
        w = (o, str) => [...str].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
      (w(0, "RIFF"),
        v.setUint32(4, 36 + n, !0),
        w(8, "WAVE"),
        w(12, "fmt "),
        v.setUint32(16, 16, !0),
        v.setUint16(20, 1, !0),
        v.setUint16(22, 1, !0),
        v.setUint32(24, rate, !0),
        v.setUint32(28, rate, !0),
        v.setUint16(32, 1, !0),
        v.setUint16(34, 8, !0),
        w(36, "data"),
        v.setUint32(40, n, !0));
      for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
      return (this._src = URL.createObjectURL(new Blob([buf], { type: "audio/wav" })));
    },
    start(tr) {
      if (!Native.on) {
        this.tr = tr;
        try {
          const a = this.audio || (this.audio = new Audio());
          ((a.src = this.silentSrc()),
            (a.loop = !0),
            (a.volume = 1),
            a.setAttribute("playsinline", ""),
            a.play().catch(() => {}));
        } catch {}
        if ("mediaSession" in navigator) {
          const ms = navigator.mediaSession;
          try {
            (ms.setActionHandler("pause", () => {
              App.tracker && App.tracker.state === "running" && App.actions.pause();
            }),
              ms.setActionHandler("play", () => {
                App.tracker && App.tracker.state === "paused" && App.actions.resume();
              }),
              ms.setActionHandler("stop", null));
          } catch {}
        }
        (this.update(), clearInterval(this.timer), (this.timer = setInterval(() => this.update(), 5e3)));
      }
    },
    update() {
      const tr = this.tr;
      if (!tr || !("mediaSession" in navigator)) return;
      const sp = CONFIG.sports[tr.sport],
        secs = tr.moving / 1e3;
      try {
        ((navigator.mediaSession.metadata = new MediaMetadata({
          title: `${Fmt.km(tr.distance)} km \xB7 ${Fmt.time(secs)}`,
          artist: `${sp.name}${tr.state === "paused" ? " \xB7 pausado" : " \xB7 ritmo " + Fmt.pace(tr.sport, secs > 0 ? tr.distance / secs : 0) + " " + Fmt.paceUnit(tr.sport)}`,
          album: "JustGo \xB7 treino em andamento",
          artwork: [
            { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
            { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
          ],
        })),
          (navigator.mediaSession.playbackState = tr.state === "paused" ? "paused" : "playing"));
      } catch {}
    },
    pause() {
      try {
        this.audio && this.audio.pause();
      } catch {}
      this.update();
    },
    resume() {
      try {
        this.audio && this.audio.play().catch(() => {});
      } catch {}
      this.update();
    },
    stop() {
      (clearInterval(this.timer), (this.tr = null));
      try {
        this.audio && (this.audio.pause(), this.audio.removeAttribute("src"), this.audio.load());
      } catch {}
      try {
        "mediaSession" in navigator &&
          ((navigator.mediaSession.metadata = null), (navigator.mediaSession.playbackState = "none"));
      } catch {}
    },
  };
