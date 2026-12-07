const $ = (s) => document.querySelector(s),
  esc = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    ),
  uid = () => "a" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
  Store = {
    key: "justgo_v1",
    liveKey: "justgo_live",
    data: null,
    defaults() {
      return {
        profile: {
          name: "Atleta",
          sports: ["run"],
          experience: "iniciante",
          goalWeek: 10,
          goalMonth: 40,
          weight: 70,
          age: 30,
          theme: "light",
          onboarded: !1,
        },
        xp: 0,
        coins: 0,
        activities: [],
        unlocked: {},
        missionsDone: {},
        medals: {},
        records: {},
        dailyDoneCount: 0,
        bestStreak: 0,
        bestWeekStreak: 0,
        xpLog: [],
        seasons: {},
        gear: [],
        routes: [],
        plan: null,
        territory: {},
        zones: [],
        owned: {},
        equipped: { line: null, frame: null, avatar: null, theme: null, finish: null },
        privacy: { zone: !1, lat: null, lng: null, radius: 250, trimEnds: !0 },
        trusted: { name: "", phone: "" },
      };
    },
    load() {
      try {
        this.data = JSON.parse(localStorage.getItem(this.key));
      } catch {
        this.data = null;
      }
      const d = this.defaults();
      this.data = this.data
        ? {
            ...d,
            ...this.data,
            profile: { ...d.profile, ...(this.data.profile || {}) },
            equipped: { ...d.equipped, ...(this.data.equipped || {}) },
            privacy: { ...d.privacy, ...(this.data.privacy || {}) },
          }
        : d;
      try {
        localStorage.getItem("jg_voice2") ||
          ((this.data.profile.voice = !1),
          (this.data.voice2 = 1),
          localStorage.setItem("jg_voice2", "1"),
          localStorage.setItem(this.key, JSON.stringify(this.data)));
      } catch {}
      return this.data;
    },
    save() {
      ((this.data.updatedAt = Date.now()), window.Cloud && Cloud.queuePush());
      try {
        localStorage.setItem(this.key, JSON.stringify(this.data));
      } catch (e) {
        /quota/i.test(e.name + e.message) &&
          FX.toast("Armazenamento cheio: exporte um backup e apague treinos antigos.");
      }
    },
    stash(name) {
      try {
        localStorage.setItem(this.key + "_" + name, JSON.stringify(this.data));
      } catch {}
    },
    unstash(name) {
      try {
        const r = JSON.parse(localStorage.getItem(this.key + "_" + name));
        return r && typeof r == "object" ? r : null;
      } catch {
        return null;
      }
    },
    dropStash(name) {
      try {
        localStorage.removeItem(this.key + "_" + name);
      } catch {}
    },
    fresh(owner) {
      const old = (this.data && this.data.profile) || {},
        d = this.defaults();
      (["theme", "voice", "units", "haptics", "autopause", "mapStyle"].forEach((k) => {
        old[k] !== void 0 && (d.profile[k] = old[k]);
      }),
        (d.voice2 = 1),
        (d.owner = owner || null),
        (this.data = d));
      try {
        localStorage.setItem(this.key, JSON.stringify(d));
      } catch {}
    },
    useData(obj, owner) {
      const d = this.defaults();
      this.data = {
        ...d,
        ...obj,
        profile: { ...d.profile, ...(obj.profile || {}) },
        equipped: { ...d.equipped, ...(obj.equipped || {}) },
        privacy: { ...d.privacy, ...(obj.privacy || {}) },
        owner,
      };
      try {
        localStorage.setItem(this.key, JSON.stringify(this.data));
      } catch {}
    },
    saveLive(snapshot) {
      try {
        localStorage.setItem(this.liveKey, JSON.stringify(snapshot));
      } catch {}
    },
    loadLive() {
      try {
        return JSON.parse(localStorage.getItem(this.liveKey));
      } catch {
        return null;
      }
    },
    clearLive() {
      try {
        localStorage.removeItem(this.liveKey);
      } catch {}
    },
  },
  PREF_DEFAULTS = {
    spotsOn: !0,
    autoPause: !0,
    voice: !1,
    countdown: !0,
    sounds: !0,
    haptics: !0,
    mapStyle: "color",
    keepAwake: !1,
    notifSocial: !0,
    notifRemind: !0,
    notifHour: "18",
    defaultSport: "",
    bio: "",
    city: "",
  },
  Pref = (k) => {
    const P = Store.data && Store.data.profile;
    return P && P[k] !== void 0 ? P[k] : PREF_DEFAULTS[k];
  },
  Fmt = {
    time(s) {
      s = Math.max(0, Math.round(s || 0));
      const h = Math.floor(s / 3600),
        m = Math.floor((s % 3600) / 60),
        x = s % 60;
      return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0");
    },
    km(m, dec = 2) {
      return ((m || 0) / 1e3).toFixed(dec).replace(".", ",");
    },
    num(n, dec = 1) {
      return (n || 0).toFixed(dec).replace(".", ",");
    },
    isSpeed(sport) {
      return !!(CONFIG.sports[sport] && CONFIG.sports[sport].speed);
    },
    pace(sport, mps) {
      return !mps || mps < 0.15 || !isFinite(mps)
        ? "--"
        : this.isSpeed(sport)
          ? this.num(mps * 3.6)
          : sport === "swim"
            ? this.time(100 / mps)
            : this.time(1e3 / mps);
    },
    paceUnit(sport) {
      return this.isSpeed(sport) ? "km/h" : sport === "swim" ? "min/100 m" : "min/km";
    },
    paceLabel(sport, avg) {
      return this.isSpeed(sport) ? (avg ? "Vel. m\xE9dia" : "Velocidade") : avg ? "Ritmo m\xE9dio" : "Ritmo";
    },
    date(ts) {
      const d = new Date(ts);
      return (
        d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short" }) +
        " \xB7 " +
        d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
      );
    },
  },
  Geo = {
    home() {
      const p = Store.data && Store.data.lastPos;
      return p ? [p[0], p[1]] : CONFIG.gps.simStart;
    },
    hasHome() {
      return !!(Store.data && Store.data.lastPos);
    },
    remember(lat, lng) {
      typeof Spots < "u" && Spots.onPos(lat, lng);
      const old = Store.data.lastPos;
      if (!(old && Geo.dist(old, [lat, lng]) < 200)) {
        Store.data.lastPos = [+lat.toFixed(5), +lng.toFixed(5)];
        try {
          localStorage.setItem(Store.key, JSON.stringify(Store.data));
        } catch {}
      }
    },
    async locate(ask = !1) {
      if (Native.on) {
        const r = await Native.call("geoGet", { ask });
        return r && r.lat != null ? (Geo.remember(r.lat, r.lng), [r.lat, r.lng, r.acc]) : null;
      }
      if (!("geolocation" in navigator)) return null;
      if (!ask)
        try {
          if ((await navigator.permissions.query({ name: "geolocation" })).state !== "granted") return null;
        } catch {
          return null;
        }
      return new Promise((res) =>
        navigator.geolocation.getCurrentPosition(
          (p) => {
            (Geo.remember(p.coords.latitude, p.coords.longitude),
              res([p.coords.latitude, p.coords.longitude, p.coords.accuracy]));
          },
          () => res(null),
          { enableHighAccuracy: !0, timeout: 12e3, maximumAge: 6e4 },
        ),
      );
    },
    dist(a, b) {
      const r = Math.PI / 180,
        dLat = (b[0] - a[0]) * r,
        dLng = (b[1] - a[1]) * r,
        x = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLng / 2) ** 2;
      return 2 * 6371e3 * Math.asin(Math.sqrt(x));
    },
    segments(points) {
      const segs = [];
      let cur = [];
      return (
        (points || []).forEach((p) => {
          (p[4] && cur.length && (segs.push(cur), (cur = [])), cur.push([p[0], p[1]]));
        }),
        cur.length && segs.push(cur),
        segs
      );
    },
    elevationGain(points) {
      return this.elevation(points).gain;
    },
    elevation(points) {
      const P = (points || []).filter((p) => p && p[3] != null);
      if (P.length < 2) return { gain: 0, loss: 0, min: null, max: null };
      const D = [0];
      for (let i = 1; i < P.length; i++) D.push(D[i - 1] + (P[i][4] ? 0 : this.dist(P[i - 1], P[i])));
      const S = [];
      let a = 0,
        b = 0,
        sum = 0;
      for (let i = 0; i < P.length; i++) {
        for (; D[b] !== void 0 && D[b] <= D[i] + 40;) ((sum += P[b][3]), b++);
        for (; D[a] < D[i] - 40;) ((sum -= P[a][3]), a++);
        S.push(sum / (b - a));
      }
      let gain = 0,
        loss = 0,
        ref = S[0];
      return (
        S.forEach((v) => {
          const d = v - ref;
          d >= 3 ? ((gain += d), (ref = v)) : d <= -3 && ((loss -= d), (ref = v));
        }),
        {
          gain: Math.round(gain),
          loss: Math.round(loss),
          min: Math.round(Math.min(...S)),
          max: Math.round(Math.max(...S)),
        }
      );
    },
  };
class Tracker {
  constructor(sport, opts = {}) {
    ((this.sport = sport),
      (this.sim = !!opts.sim),
      (this.mult = opts.mult || 5),
      (this.autoPause = !!opts.autoPause),
      (this.onUpdate = opts.onUpdate || (() => {})),
      (this.onSplit = opts.onSplit || (() => {})),
      (this.onAwayBack = opts.onAwayBack || null),
      (this.simPath = opts.simPath || null),
      (this.points = []),
      (this.splits = []),
      (this.distance = 0),
      (this.moving = 0),
      (this.speed = 0),
      (this.state = "idle"),
      (this.autoPaused = !1),
      (this.resumeGap = !1),
      (this.gpsStatus = this.sim ? "simulado" : "procurando GPS\u2026"),
      (this.lastSplitMoving = 0),
      (this.rejects = 0),
      (this.maxMps = CONFIG.sports[sport].maxKmh / 3.6));
  }
  now() {
    return this.sim ? this.simNow : Date.now();
  }
  start() {
    ((this.simNow = Date.now()),
      (this.state = "running"),
      (this.startTs = this.now()),
      (this.last = this.now()),
      (this.lastMove = this.now()),
      this.sim ? this.initSim() : this.watch(),
      (this.timer = setInterval(() => this.tick(), 1e3)),
      this.emit());
  }
  wakeUp() {
    this.sim ||
      this.state !== "running" ||
      !("geolocation" in navigator) ||
      (navigator.geolocation.getCurrentPosition(
        (p) => {
          const now = Date.now(),
            ts = p.timestamp && Math.abs(now - p.timestamp) < 1e4 ? p.timestamp : now;
          this.onPos({
            lat: p.coords.latitude,
            lng: p.coords.longitude,
            alt: p.coords.altitude,
            acc: p.coords.accuracy,
            t: ts,
          });
        },
        () => {},
        { enableHighAccuracy: !0, maximumAge: 0, timeout: 15e3 },
      ),
      this.tick());
  }
  pause() {
    ((this.state = "paused"), (this.speed = 0), this.emit());
  }
  resume() {
    ((this.state = "running"),
      (this.resumeGap = !0),
      (this.autoPaused = !1),
      (this.last = this.now()),
      (this.lastMove = this.now()),
      this.emit());
  }
  stop() {
    (clearInterval(this.timer),
      this.watchId != null && navigator.geolocation.clearWatch(this.watchId),
      (this.endTs = this.now()),
      (this.state = "done"));
  }
  watch() {
    if (!("geolocation" in navigator)) {
      this.gpsStatus = "sem GPS neste aparelho";
      return;
    }
    this.watchId = navigator.geolocation.watchPosition(
      (p) => {
        const now = Date.now(),
          ts = p.timestamp && Math.abs(now - p.timestamp) < 1e4 ? p.timestamp : now;
        this.onPos({
          lat: p.coords.latitude,
          lng: p.coords.longitude,
          alt: p.coords.altitude,
          acc: p.coords.accuracy,
          t: ts,
        });
      },
      (e) => {
        ((this.gpsStatus = e.code === 1 ? "permiss\xE3o de GPS negada" : "sinal de GPS fraco"), this.emit());
      },
      { enableHighAccuracy: !0, maximumAge: 0, timeout: 2e4 },
    );
  }
  tick() {
    this.sim && ((this.simNow += 1e3 * this.mult), this.state === "running" && this.simStep());
    const n = this.now(),
      dt = Math.max(0, n - this.last);
    if (((this.last = Math.max(this.last, n)), !this.sim && this.state === "running" && dt > 15e3))
      return (
        this.autoPaused || (this.moving += dt),
        (this.lastMove = n),
        (this.awayMs = (this.awayMs || 0) + dt),
        (this.away = !0),
        this.emit()
      );
    (this.state === "running" &&
      (this.autoPause &&
        n - this.lastMove > CONFIG.gps.autoPauseSecs * 1e3 &&
        ((this.autoPaused = !0), (this.speed = 0)),
      this.autoPaused || (this.moving += dt),
      n - this.lastMove > 8e3 && (this.speed *= 0.5)),
      this.emit());
  }
  onPos(p) {
    if (
      ((p.acc == null || p.acc < 100) &&
        ((this.fix = [p.lat, p.lng]), this.sim || Geo.remember(p.lat, p.lng)),
      p.acc != null && p.acc > CONFIG.gps.maxAccuracy)
    )
      return ((this.gpsStatus = "precis\xE3o ruim (" + Math.round(p.acc) + " m)"), this.emit());
    if (
      ((this.gpsStatus = this.sim ? "simulado" : "GPS ok \xB7 \xB1" + Math.round(p.acc || 0) + " m"),
      this.state !== "running")
    )
      return this.emit();
    (!this.sim &&
      p.t > this.last &&
      p.t <= Date.now() + 1e3 &&
      (this.autoPaused || (this.moving += p.t - this.last), (this.last = p.t)),
      (this.stale = !this.sim && Date.now() - p.t > 3e4));
    const pt = [+p.lat.toFixed(6), +p.lng.toFixed(6), p.t, p.alt != null ? +p.alt.toFixed(1) : null],
      last = this.points[this.points.length - 1];
    if (!last || this.resumeGap)
      return (
        last && (pt[4] = 1),
        this.points.push(pt),
        (this.resumeGap = !1),
        (this.lastMove = p.t),
        this.emit()
      );
    const d = Geo.dist(last, pt),
      dt = (p.t - last[2]) / 1e3;
    if (dt <= 0) return;
    if (dt < 0.8 && d < 25) return this.emit();
    const v = d / dt;
    if (dt > 20 && v <= this.maxMps * 1.1)
      return (
        (this.distance += d),
        (this.gapDist = (this.gapDist || 0) + d),
        (pt[5] = 1),
        this.points.push(pt),
        (this.lastMove = p.t),
        (this.away = !1),
        this.checkSplits(),
        this.onAwayBack && this.onAwayBack(d, dt),
        this.emit()
      );
    if (v > this.maxMps * CONFIG.gps.jumpFactor && d > 20)
      return (++this.rejects >= 3 && ((pt[4] = 1), this.points.push(pt), (this.rejects = 0)), this.emit());
    this.rejects = 0;
    const minMove = Math.max(CONFIG.gps.minMoveM, Math.min(15, (p.acc || 6) * 1.1));
    if (d < minMove) return this.emit();
    if (v < 0.5 && d < Math.min(30, (p.acc || 6) * 2.5)) return this.emit();
    (v >= CONFIG.gps.autoPauseSpeed && ((this.lastMove = p.t), (this.autoPaused = !1)),
      (this.distance += d),
      this.points.push(pt));
    {
      const P = this.points;
      let k = P.length - 1,
        dd = 0;
      for (; k > 0 && !P[k][4] && pt[2] - P[k - 1][2] <= 6e3;) ((dd += Geo.dist(P[k - 1], P[k])), k--);
      const span = (pt[2] - P[k][2]) / 1e3,
        vw = span >= 2 ? dd / span : v,
        vc = Math.min(vw, this.maxMps * 1.15);
      this.speed = this.speed ? this.speed * 0.5 + vc * 0.5 : vc;
    }
    (this.checkSplits(), this.emit());
  }
  checkSplits() {
    for (; this.distance >= (this.splits.length + 1) * 1e3;) {
      const t = this.moving / 1e3 - this.lastSplitMoving;
      ((this.lastSplitMoving = this.moving / 1e3),
        this.splits.push(Math.round(t)),
        this.onSplit(this.splits.length, t));
    }
  }
  initSim() {
    ((this.simPos = this.simPath ? [this.simPath[0][0], this.simPath[0][1]] : [...Geo.home()]),
      (this.simAlong = 0),
      (this.heading = Math.random() * 360),
      (this.simAlt = 760),
      (this.simI = 0),
      (this.simV = CONFIG.sports[this.sport].simSpeed));
  }
  simStep() {
    if ((this.simI++, this.simPath)) {
      const P = this.simPath,
        v2 = this.simV * (0.9 + Math.random() * 0.2);
      this.simAlong = Math.min(this.simAlong + v2 * this.mult, P[P.length - 1][2]);
      let k = 1;
      for (; k < P.length - 1 && P[k][2] < this.simAlong;) k++;
      const a = P[k - 1],
        b = P[k],
        f = (this.simAlong - a[2]) / (b[2] - a[2] || 1),
        j = () => (Math.random() - 0.5) * 4e-5;
      return (
        (this.simAlt += Math.sin(this.simI / 12) * 1.2),
        this.onPos({
          lat: a[0] + (b[0] - a[0]) * f + j(),
          lng: a[1] + (b[1] - a[1]) * f + j(),
          alt: this.simAlt,
          acc: 5,
          t: this.simNow,
        })
      );
    }
    this.heading += (Math.random() - 0.5) * 30;
    const v = this.simV * (0.85 + Math.random() * 0.3),
      d = v * this.mult,
      h = (this.heading * Math.PI) / 180;
    ((this.simPos[0] += (d * Math.cos(h)) / 111320),
      (this.simPos[1] += (d * Math.sin(h)) / (111320 * Math.cos((this.simPos[0] * Math.PI) / 180))),
      (this.simAlt += (Math.sin(this.simI / 12) * 1.8 * this.mult) / 5),
      this.onPos({ lat: this.simPos[0], lng: this.simPos[1], alt: this.simAlt, acc: 5, t: this.simNow }));
  }
  emit() {
    this.onUpdate(this);
  }
  snapshot() {
    return {
      sport: this.sport,
      sim: this.sim,
      points: this.points,
      splits: this.splits,
      distance: this.distance,
      moving: this.moving,
      startTs: this.startTs,
      savedAt: this.now(),
    };
  }
  toActivity() {
    const end = this.endTs || this.now();
    return {
      id: uid(),
      sport: this.sport,
      start: this.startTs,
      duration: Math.round(this.moving / 1e3),
      elapsed: Math.round((end - this.startTs) / 1e3),
      distance: Math.round(this.distance),
      points: this.points,
      splits: this.splits.map(Math.round),
      estimated: this.gapDist ? Math.round(this.gapDist) : void 0,
      mode: this.sim ? "sim" : "gps",
    };
  }
}
