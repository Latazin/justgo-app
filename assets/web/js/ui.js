const SPORT_IC = new Proxy({}, { get: (_, k) => (CONFIG.sports[k] ? CONFIG.sports[k].icon : "activity") }),
  WEEKDAYS = ["S", "T", "Q", "Q", "S", "S", "D"],
  MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"],
  UI = {
    maps: [],
    clearMaps() {
      (this.maps.forEach((m) => {
        try {
          m.remove();
        } catch {}
      }),
        (this.maps = []));
    },
    render(html, nav = !0) {
      (this.clearMaps(),
        this.thumbs.forEach((t) => {
          try {
            t.map.remove();
          } catch {}
        }),
        (this.thumbs = []),
        ($("#app").innerHTML = html),
        setTimeout(() => this.mountThumbs(), 0),
        ($("#nav").style.display = nav ? "" : "none"),
        document
          .querySelectorAll("#nav button")
          .forEach((b) => b.classList.toggle("on", b.dataset.v === (App.nav || App.tab))),
        window.scrollTo(0, 0));
    },
    isLight() {
      return document.documentElement.dataset.theme === "light";
    },
    map(el, opts = {}) {
      if (!window.L || !$("#" + el)) return null;
      const { dark = Pref("mapStyle") === "dark", attr = !0, light, ...rest } = opts,
        m = L.map(el, { zoomControl: !1, attributionControl: attr, ...rest });
      return (
        m.attributionControl && m.attributionControl.setPrefix(!1),
        this.baseLayer(m, dark),
        this.maps.push(m),
        m
      );
    },
    baseLayer(m, dark) {
      const M = CONFIG.maps,
        raster = () => {
          if (m._raster) return m._raster;
          (m.getContainer().classList.toggle("map-dim", dark),
            (m._raster = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
              maxZoom: 19,
              attribution: "\xA9 OpenStreetMap",
            }).addTo(m)));
          try {
            m._raster.bringToBack();
          } catch {}
          return m._raster;
        };
      if (!L.maplibreGL || !window.maplibregl || !this.webgl()) return raster();
      try {
        const gl = L.maplibreGL({
          style: dark ? M.dark : M.color,
          attribution: M.attribution,
          interactive: !1,
        }).addTo(m);
        m._gl = gl;
        const glMap = gl.getMaplibreMap && gl.getMaplibreMap();
        if (glMap) {
          let fell = !1,
            ok = !1;
          const giveUp = () => {
            if (!ok) {
              try {
                m.removeLayer(gl);
              } catch {}
              raster();
            }
          };
          (glMap.once("load", () => {
            ok = !0;
          }),
            glMap.on("error", (e) => {
              !e ||
                !e.error ||
                !/style|fetch|load|404|Failed|network/i.test(
                  String(e.error.message || e.error.status || ""),
                ) ||
                (fell
                  ? giveUp()
                  : ((fell = !0),
                    glMap.setStyle(M.fallback),
                    dark && m.getContainer().classList.add("map-invert")));
            }),
            setTimeout(() => {
              !ok && !(glMap.loaded && glMap.loaded()) && giveUp();
            }, 9e3));
        }
        return gl;
      } catch {
        return raster();
      }
    },
    webgl() {
      if (this._webgl == null)
        try {
          const c = document.createElement("canvas");
          this._webgl = !!(c.getContext("webgl2") || c.getContext("webgl"));
        } catch {
          this._webgl = !1;
        }
      return this._webgl;
    },
    routeLine(m, latlngs, color, weight = 5, style = null, act = null) {
      if (style && typeof Pass < "u") {
        const r = Pass.styledLine(m, latlngs, weight, style, act);
        if (r) return r;
      }
      const casing = L.polyline(latlngs, {
          color: "#ffffff",
          weight: weight + 4,
          opacity: 0.95,
          lineCap: "round",
          lineJoin: "round",
          interactive: !1,
        }).addTo(m),
        line = L.polyline(latlngs, {
          color,
          weight,
          opacity: 1,
          lineCap: "round",
          lineJoin: "round",
          interactive: !1,
        }).addTo(m);
      return {
        line,
        casing,
        setLatLngs(ll) {
          return (casing.setLatLngs(ll), line.setLatLngs(ll), this);
        },
        getBounds() {
          return line.getBounds();
        },
      };
    },
    endpoints(m, a, b) {
      const pin = (cls) =>
        L.divIcon({ className: "pin " + cls, html: "<i></i>", iconSize: [18, 18], iconAnchor: [9, 9] });
      (L.marker([a[0], a[1]], { icon: pin("start"), interactive: !1, keyboard: !1 }).addTo(m),
        L.marker([b[0], b[1]], { icon: pin("end"), interactive: !1, keyboard: !1 }).addTo(m));
    },
    thumbs: [],
    mountThumbs() {
      (this.thumbs.forEach((t) => {
        try {
          t.map.remove();
        } catch {}
      }),
        (this.thumbs = []),
        this._io && this._io.disconnect(),
        !(!window.L || !("IntersectionObserver" in window)) &&
          ((this._io = new IntersectionObserver(
            (ents) =>
              ents.forEach((en) => {
                const el = en.target;
                en.isIntersecting && !el._map
                  ? this.thumbMap(el)
                  : !en.isIntersecting && el._map && this.thumbs.length > 4 && this.dropThumb(el);
              }),
            { rootMargin: "120px 0px" },
          )),
          document.querySelectorAll(".post-map[data-route]").forEach((el) => this._io.observe(el)),
          !this._mo &&
            "MutationObserver" in window &&
            ((this._mo = new MutationObserver((muts) => {
              this._io &&
                muts.forEach((m) =>
                  m.addedNodes.forEach((n) => {
                    n.nodeType === 1 &&
                      (n.matches && n.matches(".post-map[data-route]") && this._io.observe(n),
                      n.querySelectorAll &&
                        n.querySelectorAll(".post-map[data-route]").forEach((el) => this._io.observe(el)));
                  }),
                );
            })),
            this._mo.observe($("#app"), { childList: !0, subtree: !0 }))));
    },
    thumbMap(el) {
      let pts;
      try {
        pts = JSON.parse(el.dataset.route);
      } catch {
        return;
      }
      if (
        !(!pts || !pts.length) &&
        (Array.isArray(pts[0][0]) || (pts = [pts]), (pts = pts.filter((sg) => sg.length > 1)), !!pts.length)
      ) {
        if (((el._map = !0), window.maplibregl && this.webgl())) return this.snapQueue(el, pts);
        this.thumbRaster(el, pts);
      }
    },
    thumbRaster(el, pts) {
      for (; this.thumbs.length >= 5;) this.dropThumb(this.thumbs[0].el);
      const box = document.createElement("div");
      ((box.className = "thumb-map"), el.appendChild(box));
      const m = L.map(box, {
        zoomControl: !1,
        attributionControl: !1,
        dragging: !1,
        scrollWheelZoom: !1,
        doubleClickZoom: !1,
        boxZoom: !1,
        keyboard: !1,
        touchZoom: !1,
        tap: !1,
        fadeAnimation: !1,
        zoomAnimation: !1,
        markerZoomAnimation: !1,
      });
      (L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        updateWhenIdle: !0,
        keepBuffer: 0,
      }).addTo(m),
        box.insertAdjacentHTML("beforeend", '<span class="thumb-attr">\xA9 OpenStreetMap</span>'));
      const r = this.routeLine(m, pts, el.dataset.color || "#1F6BFF", 4),
        lastSeg = pts[pts.length - 1];
      (this.endpoints(m, pts[0][0], lastSeg[lastSeg.length - 1]),
        m.fitBounds(r.getBounds(), { padding: [22, 22] }),
        el.classList.add("live"),
        this.thumbs.push({ el, map: m }));
    },
    _snapCache: new Map(),
    snapQueue(el, pts) {
      const dk = ["dark", "midnight", "graphite"].includes(document.documentElement.dataset.theme),
        key =
          (dk ? "d" : "c") +
          (el.dataset.color || "") +
          el.dataset.route.length +
          ":" +
          el.dataset.route.slice(0, 60) +
          el.dataset.route.slice(-60),
        put = (url) => {
          if (!document.body.contains(el)) return;
          let im = el.querySelector("img.thumb-img");
          (im ||
            ((im = document.createElement("img")),
            (im.className = "thumb-img"),
            (im.alt = ""),
            el.appendChild(im)),
            (im.src = url),
            el.querySelector(".thumb-attr") ||
              el.insertAdjacentHTML("beforeend", '<span class="thumb-attr">\xA9 OpenStreetMap</span>'),
            el.classList.add("live", "snap"));
        };
      if (this._snapCache.has(key)) return put(this._snapCache.get(key));
      ((this._snapJobs = this._snapJobs || []).push({ el, pts, key, dk, put }),
        this._snapBusy || this.snapRun());
    },
    async snapRun() {
      this._snapBusy = !0;
      try {
        for (; this._snapJobs.length;) {
          const j = this._snapJobs.shift();
          if (!document.body.contains(j.el)) continue;
          const w = Math.round(j.el.clientWidth) || 360,
            h = Math.round(j.el.clientHeight) || 200,
            map = await this.snapMap(j.dk, w, h);
          if (!map) {
            this.thumbRaster(j.el, j.pts);
            continue;
          }
          const col = j.el.dataset.color || "#1F6BFF",
            line = {
              type: "FeatureCollection",
              features: j.pts.map((sg) => ({
                type: "Feature",
                geometry: { type: "LineString", coordinates: sg.map((p) => [p[1], p[0]]) },
              })),
            },
            a = j.pts[0][0],
            ls = j.pts[j.pts.length - 1],
            b = ls[ls.length - 1],
            ends = {
              type: "FeatureCollection",
              features: [
                {
                  type: "Feature",
                  properties: { k: "s" },
                  geometry: { type: "Point", coordinates: [a[1], a[0]] },
                },
                {
                  type: "Feature",
                  properties: { k: "e" },
                  geometry: { type: "Point", coordinates: [b[1], b[0]] },
                },
              ],
            };
          (map.getSource("rt").setData(line),
            map.getSource("ep").setData(ends),
            map.setPaintProperty("rt-l", "line-color", col),
            map.setPaintProperty("rt-h", "line-color", col),
            map.setPaintProperty("ep-c", "circle-stroke-color", col));
          let x0 = 180,
            x1 = -180,
            y0 = 90,
            y1 = -90;
          (j.pts.forEach((sg) =>
            sg.forEach((p) => {
              ((x0 = Math.min(x0, p[1])),
                (x1 = Math.max(x1, p[1])),
                (y0 = Math.min(y0, p[0])),
                (y1 = Math.max(y1, p[0])));
            }),
          ),
            map.fitBounds(
              [
                [x0, y0],
                [x1, y1],
              ],
              { padding: 24, animate: !1, maxZoom: 16.5 },
            ),
            await new Promise((res) => {
              let done = !1;
              const fin = () => {
                done || ((done = !0), res());
              };
              (map.once("idle", fin), setTimeout(fin, 6e3), map.triggerRepaint());
            }));
          let url = "";
          try {
            url = map.getCanvas().toDataURL("image/jpeg", 0.86);
          } catch {}
          url && url.length > 2e3
            ? (this._snapCache.set(j.key, url),
              this._snapCache.size > 60 && this._snapCache.delete(this._snapCache.keys().next().value),
              j.put(url))
            : this.thumbRaster(j.el, j.pts);
        }
      } catch (e) {
        console.error("thumb", e);
      }
      this._snapBusy = !1;
    },
    async snapMap(dk, w, h) {
      const S = this._snap;
      if (S && S.dk === dk && S.map)
        return (
          (S.w !== w || S.h !== h) &&
            ((S.box.style.width = w + "px"),
            (S.box.style.height = h + "px"),
            S.map.resize(),
            (S.w = w),
            (S.h = h)),
          S.ready
        );
      if (S && S.map) {
        try {
          S.map.remove();
        } catch {}
        S.box.remove();
      }
      const box = document.createElement("div");
      ((box.style.cssText = `position:fixed;left:-9999px;top:0;width:${w}px;height:${h}px;pointer-events:none;`),
        document.body.appendChild(box));
      let map;
      try {
        map = new maplibregl.Map({
          container: box,
          style: dk ? CONFIG.maps.dark : CONFIG.maps.color,
          interactive: !1,
          attributionControl: !1,
          preserveDrawingBuffer: !0,
          fadeDuration: 0,
          pixelRatio: Math.min(2, window.devicePixelRatio || 1),
        });
      } catch {
        return (box.remove(), null);
      }
      const ready = new Promise((res) => {
        const t = setTimeout(() => res(null), 12e3);
        (map.once("load", () => {
          (clearTimeout(t),
            map.addSource("rt", { type: "geojson", data: { type: "FeatureCollection", features: [] } }),
            map.addSource("ep", { type: "geojson", data: { type: "FeatureCollection", features: [] } }),
            map.addLayer({
              id: "rt-h",
              type: "line",
              source: "rt",
              layout: { "line-cap": "round", "line-join": "round" },
              paint: { "line-color": "#1F6BFF", "line-width": 9, "line-opacity": 0.22 },
            }),
            map.addLayer({
              id: "rt-l",
              type: "line",
              source: "rt",
              layout: { "line-cap": "round", "line-join": "round" },
              paint: { "line-color": "#1F6BFF", "line-width": 4 },
            }),
            map.addLayer({
              id: "ep-c",
              type: "circle",
              source: "ep",
              paint: {
                "circle-radius": 5.5,
                "circle-color": ["match", ["get", "k"], "s", "#ffffff", "#111317"],
                "circle-stroke-width": 3,
                "circle-stroke-color": "#1F6BFF",
              },
            }),
            res(map));
        }),
          map.on("error", () => {}));
      });
      return ((this._snap = { dk, map, box, w, h, ready }), ready);
    },
    dropThumb(el) {
      const i = this.thumbs.findIndex((t) => t.el === el);
      if (i < 0) {
        el._map = el.classList.contains("snap") ? !0 : null;
        return;
      }
      try {
        this.thumbs[i].map.remove();
      } catch {}
      const box = el.querySelector(".thumb-map");
      (box && box.remove(), (el._map = null), el.classList.remove("live"), this.thumbs.splice(i, 1));
    },
    youDot(m, pos) {
      const icon = L.divIcon({
        className: "you-dot",
        html: "<i></i>",
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });
      return L.marker(pos, { icon, interactive: !1, keyboard: !1 }).addTo(m);
    },
    setSportColor(sport) {
      document.documentElement.style.setProperty("--sport", CONFIG.sports[sport].color);
    },
    bar(pct, cls = "") {
      return `<div class="bar ${cls}"><span style="width:${Math.min(100, Math.max(0, pct)).toFixed(1)}%"></span></div>`;
    },
    header(title, extra = "", opts = {}) {
      const D = Store.data,
        s = Game.streakDays(),
        login = Cloud.configured() && Cloud.ready && !Cloud.loggedIn(),
        left = opts.brand ? this.brand() : `<b class="ttl top-title">${title}</b>`,
        chips = `<span class="stat-chip" title="Ofensiva${Game.shieldUsedThisWeek ? " (escudo usado esta semana)" : ""}">${I(Game.shieldUsedThisWeek ? "shield" : "flame")}<b class="num">${s}</b></span><span class="stat-chip" title="Moedas">${I("coin")}<b class="num">${D.coins}</b></span>`,
        bell = Cloud.loggedIn()
          ? `<button class="icon-btn bell" data-act="go" data-v="notifs" aria-label="Notifica\xE7\xF5es">${I("bell")}<i class="bell-dot" id="bellBadge" ${Cloud.unread ? "" : "hidden"}>${Cloud.unread > 9 ? "9+" : Cloud.unread || ""}</i></button>`
          : "",
        right = login
          ? `<button class="login-chip" data-act="go" data-v="account">${I("user")}Entrar</button>`
          : `${bell}<button class="avatar-btn" data-act="go" data-v="profile" aria-label="Perfil">${this.avatar("xs")}</button>`;
      return (
        Cloud.loggedIn() && setTimeout(() => Cloud.refreshNotifs(), 0),
        `<header class="top ${opts.brand ? "is-brand" : ""}"><div class="top-l">${left}</div><div class="top-r">${extra}${chips}${right}</div></header>
      ${!opts.brand && title ? `<div class="page-head"><h1>${title}</h1>${opts.sub ? `<p>${opts.sub}</p>` : ""}</div>` : ""}`
      );
    },
    loginCard() {
      if (!Cloud.configured() || !Cloud.ready || Cloud.loggedIn()) return "";
      const hid = Store.data.profile.loginHiddenAt;
      return hid && Date.now() - hid < 3 * 864e5
        ? ""
        : `<section class="promo"><button class="promo-x" data-act="hideLogin" aria-label="Fechar">${I("x")}</button>
      <div class="promo-ic">${I("users")}</div><div class="grow"><b>Crie sua conta gr\xE1tis</b><p>Salve seus treinos na nuvem, siga amigos, entre em clubes e dispute os rankings da sua cidade.</p>
      <div class="promo-act"><button class="btn primary sm" data-act="go" data-v="account">Entrar ou criar conta</button></div></div></section>`;
    },
    back(to, title, right = "") {
      return `<header class="top sub"><div class="top-l"><button class="back" data-act="go" data-v="${to}" aria-label="Voltar">${I("chevronLeft")}</button><b class="ttl">${title}</b></div><div class="top-r">${right}</div></header>`;
    },
    brand() {
      return `<span class="brand">${MARK("sm")}<span>Just<b>Go</b></span></span>`;
    },
    avatar(size = "") {
      const P = Store.data.profile,
        n = P.name || "A";
      return `<div class="avatar ${size}">${this.avaIn(n, P.photo)}</div>`;
    },
    avaIn(name, photo) {
      return photo && /^(https:|data:image)/.test(photo)
        ? `<span class="ph" style="background-image:url('${String(photo).replace(/'/g, "%27")}')"></span>`
        : `<span>${esc((name || "A")[0].toUpperCase())}</span>`;
    },
    greeting() {
      const h = new Date().getHours();
      return h < 5 ? "Boa madrugada" : h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
    },
    today() {
      return new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
    },
    avatarOf(name, frame, bg, size = "sm", photo) {
      return `<div class="avatar ${size}" style="${frame ? `--frame:${frame};` : "--frame:var(--line-2);"}${bg ? `--avatar-bg:${bg}` : ""}">${this.avaIn(name, photo)}</div>`;
    },
    vb(id, username) {
      return Cloud.isCeo && Cloud.isCeo(id, username)
        ? '<span class="vbadge"><svg class="vbadge-ck" viewBox="0 0 24 24" aria-label="Verificado"><path fill="#1F9BFF" d="M12 1.6l2.5 1.9 3.1-.2 1 3 2.6 1.7-.9 3 .9 3-2.6 1.7-1 3-3.1-.2L12 22.4l-2.5-1.9-3.1.2-1-3-2.6-1.7.9-3-.9-3 2.6-1.7 1-3 3.1.2z"/><path d="M7.8 12.3l2.7 2.7 5.7-5.8" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="vbadge-ceo">CEO</span></span>'
        : "";
    },
    IC_COL: {
      cloud: "#0EA5E9",
      camera: "#EC4899",
      settings: "#64748B",
      shield: "#10B981",
      bell: "#F59E0B",
      download: "#0EA5E9",
      upload: "#6366F1",
      trash: "#EF4444",
      refresh: "#14B8A6",
      palette: "#A855F7",
      bag: "#A855F7",
      shop: "#A855F7",
      lock: "#64748B",
      globe: "#1F6BFF",
      users: "#6366F1",
      user: "#1F6BFF",
      trophy: "#F59E0B",
      crown: "#F59E0B",
      medal: "#F59E0B",
      star: "#F59E0B",
      flame: "#FF6A1A",
      zap: "#1F6BFF",
      target: "#E11D48",
      flag: "#8B5CF6",
      map: "#10B981",
      route: "#10B981",
      mapPin: "#EF4444",
      calendar: "#F97316",
      clock: "#8B5CF6",
      timer: "#8B5CF6",
      heart: "#EF4444",
      activity: "#1F6BFF",
      check: "#12A150",
      trending: "#12A150",
      mountain: "#0D9488",
      sunrise: "#F59E0B",
      moon: "#6366F1",
      mic: "#1F6BFF",
      radio: "#EF4444",
      clipboard: "#0EA5E9",
      gift: "#EC4899",
      share: "#1F6BFF",
      scissors: "#F97316",
      barChart: "#6366F1",
      swim: "#0EA5B7",
      bike: "#12B886",
      run: "#1F6BFF",
    },
    iconBox(name, color) {
      const c = color || this.IC_COL[name];
      return `<div class="ibox" ${c ? `style="--c:${c}"` : ""}>${I(name)}</div>`;
    },
    tabsBar(items, active, act) {
      return `<div class="subtabs">${items.map(([v, n]) => `<button class="${v === active ? "on" : ""}" data-act="${act}" data-v="${v}">${n}</button>`).join("")}</div>`;
    },
    actTitle(a) {
      if (a.title) return a.title;
      if (a.workout && a.workout.type === "interval") return `Intervalado ${a.workout.name}`;
      if (a.workout && a.workout.type === "swimset") return `S\xE9rie ${a.workout.name}`;
      const h = new Date(a.start).getHours(),
        per = h >= 5 && h < 12 ? "matinal" : h >= 12 && h < 18 ? "\xE0 tarde" : "noturn",
        sp = CONFIG.sports[a.sport] || CONFIG.sports.run,
        fem = (sp.tg || sp.g) === "f";
      return `${sp.title || sp.name} ${per === "noturn" ? (fem ? "noturna" : "noturno") : per}`;
    },
    thinRoute(pts) {
      const step = Math.max(1, Math.floor(pts.length / 140)),
        segs = [];
      let cur = [];
      return (
        pts.forEach((p, i) => {
          const brk = p[4] && cur.length,
            keep = i % step === 0 || i === pts.length - 1 || p[4] || (pts[i + 1] && pts[i + 1][4]);
          (brk && (cur.length > 1 && segs.push(cur), (cur = [])),
            (keep || brk) && cur.push([+(+p[0]).toFixed(5), +(+p[1]).toFixed(5)]));
        }),
        cur.length > 1 && segs.push(cur),
        segs
      );
    },
    routeSVG(points, color) {
      const segs = Geo.segments(points);
      if (!segs.length || points.length < 2) return "";
      const all = segs.flat(),
        lat0 = (all[0][0] * Math.PI) / 180,
        xy = (p) => [p[1] * Math.cos(lat0), -p[0]],
        P = all.map(xy),
        xs = P.map((p) => p[0]),
        ys = P.map((p) => p[1]),
        minX = Math.min(...xs),
        maxX = Math.max(...xs),
        minY = Math.min(...ys),
        maxY = Math.max(...ys),
        W = 320,
        H = 160,
        pad = 16,
        sc = Math.min((W - 2 * pad) / (maxX - minX || 1e-9), (H - 2 * pad) / (maxY - minY || 1e-9)),
        ox = (W - (maxX - minX) * sc) / 2,
        oy = (H - (maxY - minY) * sc) / 2,
        step = Math.max(1, Math.floor(all.length / 250)),
        f = (p) => {
          const [x, y] = xy(p);
          return `${(ox + (x - minX) * sc).toFixed(1)},${(oy + (y - minY) * sc).toFixed(1)}`;
        },
        paths = segs
          .map(
            (s) =>
              "M" +
              s
                .filter((_, i) => i % step === 0 || i === s.length - 1)
                .map(f)
                .join("L"),
          )
          .join(""),
        [sx, sy] = f(all[0]).split(","),
        [ex, ey] = f(all[all.length - 1]).split(",");
      return `<svg class="route" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet"><path d="${paths}" fill="none" stroke="${color}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="${sx}" cy="${sy}" r="4.5" fill="#fff" stroke="${color}" stroke-width="2.5"/><circle cx="${ex}" cy="${ey}" r="4.5" fill="${color}"/></svg>`;
    },
    missionRow(m, pre, kind, swap = !1) {
      const now = Date.now(),
        p = Game.mProgress(m, Game.scope(kind, now)),
        done = Store.data.missionsDone[Game.mKey(pre, m, now)],
        ic =
          m.icon ||
          (m.sport && m.sport !== "all" ? SPORT_IC[m.sport] : m.type === "before" ? "sunrise" : "target"),
        col = m.sport && m.sport !== "all" ? CONFIG.sports[m.sport].color : "";
      return `<div class="row ${done ? "done" : ""}" ${col ? `style="--sport:${col}"` : ""}>${done ? `<div class="ibox ok">${I("check")}</div>` : this.iconBox(ic, col)}
      <div class="grow"><div class="row-t"><b>${esc(m.text)}</b><span class="xp">+${m.xp} XP</span></div>${this.bar(done ? 100 : p.pct, done ? "ok" : "")}<div class="row-t"><small>${done ? "Conclu\xEDda" : p.txt}</small>${swap && !done ? `<button class="swap-btn" data-act="swapDaily" data-v="${m.id}">${I("shuffle", "xs")} Trocar</button>` : ""}</div></div></div>`;
    },
    unlockRow(u) {
      const p = Game.reqProgress(u.req);
      return `<div class="row tap" data-act="sub" data-v="progress:tree"><div class="ibox locked-ic">${I(u.icon)}<i>${I("lock")}</i></div>
      <div class="grow"><div class="row-t"><b>${esc(u.name)}</b><span class="pct">${Math.floor(p.pct)}%</span></div>${this.bar(p.pct)}<small>${esc(Game.reqText(u.req))} \xB7 ${p.curTxt}</small></div>${I("chevronRight", "chev")}</div>`;
    },
    lockedBox(id, preview) {
      const u = Game.unlock(id),
        p = Game.reqProgress(u.req);
      return `<div class="locked" data-act="sub" data-v="progress:tree">
      <div class="blur">${preview || '<div class="fake-chart"></div>'}</div>
      <div class="lock-over"><div class="lock-badge">${I("lock")}</div><b>${esc(u.name)}</b><small>${esc(Game.reqText(u.req))}</small>${this.bar(p.pct)}<small class="num">${p.curTxt}</small></div></div>`;
    },
    lockChip(id, label) {
      const u = Game.unlock(id);
      return `<button class="chip-btn is-locked" data-act="sub" data-v="progress:tree" title="${esc(Game.reqText(u.req))}">${I("lock")}${label}</button>`;
    },
    terrCard(act) {
      if (!act || !act.points || act.points.length < 8 || !Zones.SPORTS.includes(act.sport)) return "";
      const d = Zones.diagnose(act);
      return d.ok && !d.priv && !act.pubNearHome && d.loops.some((l) => Zones.nearHome(l.poly))
        ? `<section class="terr-card ok"><div class="tc-ic">${I("flag")}</div><div class="grow"><b>\xC1rea fechada \xB7 ${Zones.areaTxt(d.area)}</b><small>Ela encosta na sua zona de casa (Privacidade), ent\xE3o ficou s\xF3 no seu aparelho. Publicar mostra a \xE1rea no mapa, n\xE3o o seu endere\xE7o.</small></div><button class="tc-btn" data-act="terrClaim" data-v="${act.id}" data-home="1">Publicar</button></section>`
        : d.ok
          ? `<section class="terr-card ok"><div class="tc-ic">${I("flag")}</div><div class="grow"><b>${d.loops.length > 1 ? `${d.loops.length} \xE1reas fechadas` : "\xC1rea fechada"} \xB7 ${Zones.areaTxt(d.area)}</b><small>${d.priv ? 'Treino est\xE1 como "S\xF3 eu": a \xE1rea fica s\xF3 no seu aparelho.' : "Se n\xE3o apareceu no mapa, toque em conquistar."}</small></div>${d.priv ? "" : `<button class="tc-btn" data-act="terrClaim" data-v="${act.id}">Conquistar</button>`}</section>`
          : `<section class="terr-card"><div class="tc-ic">${I("flag")}</div><div class="grow"><b>N\xE3o virou territ\xF3rio</b><small>${esc(d.why)}</small></div></section>`;
    },
    sectionHead(title, link) {
      return `<div class="sec"><h2>${title}</h2>${link ? `<button class="sec-link" data-act="${link[2] || "go"}" data-v="${link[1]}">${link[0]}</button>` : ""}</div>`;
    },
    levelLine() {
      const xp = Store.data.xp,
        l = Game.level(xp),
        a = Game.xpFor(l),
        b = Game.xpFor(l + 1);
      return { l, pct: ((xp - a) / (b - a)) * 100, txt: `${xp - a} / ${b - a} XP` };
    },
    bars(vals, labels, { hi = -1, fmt = (v) => Fmt.num(v), color } = {}) {
      const max = Math.max(...vals, 1e-4);
      return `<div class="vbars">${vals.map((v, i) => `<div class="vb ${i === hi ? "hi" : ""}"><em class="num">${v ? fmt(v) : ""}</em><i style="height:${Math.max(v ? 6 : 2, (v / max) * 100)}%;${color ? `background:${color}` : ""}" class="${v ? "has" : ""}"></i><small>${labels[i]}</small></div>`).join("")}</div>`;
    },
    onboarding(step = 0) {
      const slides = [
        {
          img: "img/ob1.jpg",
          k: ["zap", "Treino que vira jogo"],
          t: "Grave seus treinos<br>com GPS.",
          p: "Corrida, pedal, nata\xE7\xE3o e mais. Dist\xE2ncia, ritmo e percurso de cada sa\xEDda ficam salvos no seu perfil.",
        },
        {
          img: "img/ob2.jpg",
          k: ["lock", "Desbloqueie o app"],
          t: "Quanto mais voc\xEA treina,<br>mais o app libera.",
          p: "Gr\xE1ficos, voz durante o treino, corrida contra o Fantasma e territ\xF3rio v\xE3o abrindo com os seus quil\xF4metros.",
        },
        {
          img: "img/ob3.jpg",
          k: ["trophy", "Miss\xF5es, ligas e amigos"],
          t: "Dispute a sua cidade<br>com os amigos.",
          p: "Feche um circuito correndo ou pedalando e a \xE1rea de dentro fica no seu nome. Tem miss\xF5es di\xE1rias, temporadas e clubes.",
        },
      ];
      if (step < 3) {
        const s = slides[step];
        return this.render(
          `<main class="onb"><div class="onb-photo" style="background-image:url(${s.img})"></div>
        <div class="onb-top">${this.brand()}${step < 2 ? '<button class="link" data-act="ob" data-v="3">Pular</button>' : ""}</div>
        <div class="onb-art"><span class="onb-kicker">${I(s.k[0])}${s.k[1]}</span></div><h1>${s.t}</h1><p>${s.p}</p>
        <div class="dots">${slides.map((_, i) => `<i class="${i === step ? "on" : ""}"></i>`).join("")}</div>
        <button class="btn primary lg" data-act="ob" data-v="${step + 1}">${step < 2 ? "Continuar" : "Come\xE7ar agora"}</button></main>`,
          !1,
        );
      }
      const P = Store.data.profile;
      this.render(
        `<main class="onb form"><h1>Monte seu perfil</h1><p>Leva 20 segundos. D\xE1 pra mudar depois.</p>
      <label class="field"><span>Nome</span><input id="obName" value="${esc(P.name === "Atleta" ? "" : P.name)}" placeholder="Como quer ser chamado"></label>
      <div class="field"><span>Esportes favoritos</span><div class="choice">${Object.entries(CONFIG.sports)
        .map(
          ([k, s]) =>
            `<label class="opt"><input type="checkbox" name="obSport" value="${k}" ${P.sports.includes(k) ? "checked" : ""}><span>${I(SPORT_IC[k])}${s.name}</span></label>`,
        )
        .join("")}</div></div>
      <div class="field"><span>Experi\xEAncia</span><div class="choice">${[
        ["iniciante", "Iniciante"],
        ["intermediario", "Intermedi\xE1rio"],
        ["avancado", "Avan\xE7ado"],
      ]
        .map(
          ([k, n]) =>
            `<label class="opt"><input type="radio" name="obExp" value="${k}" ${P.experience === k ? "checked" : ""}><span>${n}</span></label>`,
        )
        .join("")}</div></div>
      <label class="field"><span>Meta semanal (km)</span><input id="obGoal" type="number" min="1" inputmode="numeric" value="${P.goalWeek}"></label>
      <button class="btn primary lg" data-act="obDone">Come\xE7ar a treinar</button></main>`,
        !1,
      );
    },
    modeChips() {
      const s = App.sport;
      return `<div class="modes">${(s === "swim" && App.swimMode === "pool"
        ? [
            ["manual", "Registro manual", "clipboard", null],
            ["set", "S\xE9rie guiada", "repeat", "swimSets"],
          ]
        : [
            ["free", "Livre", "activity", null],
            ...(s === "run" ? [["interval", "Intervalado", "zap", "intervals"]] : []),
            ["route", "Rota salva", "route", "routes"],
            ["plan", "Plano", "clipboard", "plans"],
          ]
      )
        .map(([v, n, ic, lock]) =>
          lock && !Game.has(lock)
            ? `<button class="mode is-locked" data-act="sub" data-v="progress:tree">${I("lock")}${n}</button>`
            : `<button class="mode ${App.mode === v ? "on" : ""}" data-act="mode" data-v="${v}">${I(ic)}${n}</button>`,
        )
        .join("")}</div>`;
    },
    modeInfo() {
      const m = App.mode;
      if (m === "interval" && App.preset)
        return `<div class="mode-info">${I("zap")}<b>${esc(App.preset.name)}</b><small>aquecimento ${Math.round(App.preset.warm / 60)} min \xB7 recupera\xE7\xE3o ${App.preset.rest}s</small></div>`;
      if (m === "route" && App.route) {
        const b = Routes.best(App.route);
        return `<div class="mode-info">${I("route")}<b>${esc(App.route.name)}</b><small>${Fmt.km(App.route.distance)} km${b ? ` \xB7 melhor ${Fmt.time(b.time)}${Game.has("ghost") ? " \xB7 com Fantasma" : ""}` : ""}</small></div>`;
      }
      if (m === "plan") {
        const t = Plans.today();
        if (t && t.session)
          return `<div class="mode-info">${I("clipboard")}<b>${esc(t.session.type)} \xB7 ${Fmt.num(t.session.km)} km</b><small>${esc(t.def.name)} \xB7 semana ${t.w + 1}</small></div>`;
      }
      return "";
    },
    home() {
      this.setSportColor(App.sport);
      const D = Store.data,
        now = Date.now(),
        lv = this.levelLine(),
        ws = Game.weekStart(now),
        week = Game.scope("week", now),
        days = Array.from({ length: 7 }, (_, i) => {
          const d = new Date(ws);
          d.setDate(d.getDate() + i);
          const k = Game.dayKey(d);
          return week.filter((a) => Game.dayKey(a.start) === k).reduce((x, a) => x + a.distance, 0) / 1e3;
        }),
        maxD = Math.max(...days, 1),
        todayI = (new Date().getDay() + 6) % 7,
        wkKm = Game.km(week),
        wkTime = week.reduce((x, a) => x + a.duration, 0),
        goal = D.profile.goalWeek,
        gp = Math.min(100, (wkKm / goal) * 100),
        L0 = Game.league(Game.monthXp()),
        streak = Game.streakDays(),
        next = Game.nextUnlocks(1)[0],
        plan = Plans.today(),
        recent = [...D.activities].sort((a, b) => b.start - a.start).slice(0, 2),
        daily = Game.dailyMissions(now),
        dDone = daily.filter((m) => D.missionsDone[Game.mKey("d", m, now)]).length,
        lastAct = recent[0],
        zones = Zones.mine(),
        used = {};
      D.activities.forEach((x) => (used[x.sport] = (used[x.sport] || 0) + 1));
      const quick = [
          ...new Set([
            ...(D.profile.sports || []),
            ...Object.keys(used).sort((x, y) => used[y] - used[x]),
            "run",
            "ride",
            "walk",
            "skate",
            "swim",
            "hike",
          ]),
        ]
          .filter((k) => CONFIG.sports[k])
          .slice(0, 5),
        wkCal = week.reduce((x, a) => x + Game.calories(a), 0),
        first = esc(D.profile.name.split(" ")[0]),
        R = 34,
        C = 2 * Math.PI * R,
        ring = `<svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="${R}" class="bg"/><circle cx="40" cy="40" r="${R}" class="fg" stroke-dasharray="${((C * gp) / 100).toFixed(1)} ${C.toFixed(1)}"/></svg>`,
        tips = [
          [
            "cloudRain",
            "Hidrata\xE7\xE3o",
            "Beba \xE1gua ao longo do dia, n\xE3o s\xF3 no treino. Em dia quente, leve uma garrafinha.",
          ],
          [
            "heart",
            "Ritmo leve",
            "A maior parte dos treinos deve ser num ritmo em que voc\xEA consegue conversar.",
          ],
          [
            "moon",
            "Descanso",
            "Dormir bem faz parte do treino: \xE9 no descanso que o corpo fica mais forte.",
          ],
          ["zap", "Aquecimento", "5 a 10 minutos de trote ou pedal leve antes de acelerar evitam les\xE3o."],
          [
            "trending",
            "Evolu\xE7\xE3o",
            "Aumente no m\xE1ximo 10% do volume por semana para evoluir sem se machucar.",
          ],
          [
            "flag",
            "Territ\xF3rio",
            "Feche voltas no seu bairro para conquistar \xE1reas e defender do pessoal.",
          ],
          ["users", "Treine junto", "Chame um amigo: quem treina acompanhado falta menos."],
        ],
        tip = tips[Math.floor(now / 864e5) % tips.length];
      (this.render(`${this.header("", "", { brand: !0 })}
    <main class="screen home home2">
      <section class="hello hello2"><button class="hello-av" data-act="go" data-v="profile" style="--lp:${lv.pct}" aria-label="Meu perfil">${this.avatar()}<i class="num">${lv.l}</i></button><div class="grow"><span class="eyebrow">${this.today()}</span><h1>${this.greeting()}, ${esc(D.profile.name.split(" ")[0])}</h1></div><div id="hWx" class="wx-chip" hidden></div></section>
      ${this.loginCard()}
      <div id="hTorch"></div>
      ${this.retroCard()}
      <section class="card week week-pro tap" data-act="go" data-v="stats">
        <div class="week-top">
          <div><span class="eyebrow">Esta semana</span><div class="week-n"><b class="num">${Fmt.num(wkKm)}</b><span>km</span></div><small>${week.length} ${week.length === 1 ? "treino" : "treinos"} \xB7 ${Fmt.time(wkTime)}</small></div>
          <div class="goal-ring" style="--p:${gp}"><div><b class="num">${Math.round(gp)}%</b><small>de ${goal} km</small></div></div>
        </div>
        <div class="week-bars">${days
          .map((v, i) => {
            const d = new Date(ws);
            d.setDate(d.getDate() + i);
            const k = Game.dayKey(d),
              byS = {};
            week.forEach((a) => {
              Game.dayKey(a.start) === k && (byS[a.sport] = (byS[a.sport] || 0) + a.distance);
            });
            const top = Object.keys(byS).sort((x, y) => byS[y] - byS[x])[0],
              col = top ? CONFIG.sports[top].color : "";
            return `<div class="wb ${i === todayI ? "today" : ""}"><i style="height:${Math.max(v ? 10 : 4, (v / maxD) * 100)}%;${col ? `--c:${col}` : ""}" class="${v ? "has" : ""}"></i><small>${WEEKDAYS[i]}</small></div>`;
          })
          .join("")}</div>
      </section>

      <section class="card start-card">
        <div class="sc-top"><div class="grow"><b>Bora treinar?</b><small>${plan && plan.session ? `Hoje no plano: ${esc(plan.session.type)} \xB7 ${Fmt.num(plan.session.km)} km` : lastAct ? `\xDAltimo: ${esc(CONFIG.sports[lastAct.sport] ? CONFIG.sports[lastAct.sport].name : "")} \xB7 ${Fmt.km(lastAct.distance)} km \xB7 ${this.agoDay(lastAct.start)}` : "Escolha o esporte e comece com um toque"}</small></div>
          <button class="sc-go" data-act="go" data-v="record" aria-label="Iniciar treino">${I("play")}</button></div>
        <div class="sc-sports">${quick
          .map((k) => {
            const v = CONFIG.sports[k];
            return `<button style="--c:${v.color}" data-act="quickStart" data-v="${k}"><span>${I(v.icon)}</span><small>${v.name}</small></button>`;
          })
          .join("")}</div>
      </section>

      <div class="h2-tiles">
        <button class="h2-tile tap" style="--c:#1F6BFF" data-act="sub" data-v="progress:tree"><span class="h2-ti">${I("zap")}</span><small>N\xEDvel</small><b class="num">${lv.l}</b><span class="h2-ts">${Game.title(lv.l)}</span><i class="h2-tb"><i style="width:${lv.pct}%"></i></i></button>
        <button class="h2-tile tap" style="--c:#FF7A1A" data-act="go" data-v="progress"><span class="h2-ti">${I("flame")}</span><small>Sequ\xEAncia</small><b class="num">${streak}</b><span class="h2-ts">${streak === 1 ? "dia seguido" : "dias seguidos"}</span></button>
        <button class="h2-tile tap" style="--c:${L0.color}" data-act="sub" data-v="progress:season"><span class="h2-ti">${I("crown")}</span><small>Liga do m\xEAs</small><b>${L0.name}</b><span class="h2-ts num">${Game.monthXp()} XP</span></button>
        <button class="h2-tile tap" style="--c:#8B5CF6" data-act="go" data-v="mapa"><span class="h2-ti">${I("flag")}</span><small>Territ\xF3rio</small><b class="num">${zones.length ? Zones.areaTxt(Zones.totalArea(zones)) : "0"}</b><span class="h2-ts">${zones.length ? `${zones.length} \xE1rea${zones.length > 1 ? "s" : ""}` : "feche uma volta"}</span></button>
      </div>

      ${this.homeMonth()}
      ${this.homeMedals()}
      ${this.avatarHome()}

      <section class="h2-card h2-miss">
        <div class="h2-ch"><div><span class="eyebrow">Miss\xF5es de hoje</span><b>${dDone === daily.length ? "Tudo feito! \u{1F389}" : `${daily.length - dDone} para completar`}</b></div><div class="h2-mring" style="--p:${daily.length ? (dDone / daily.length) * 100 : 0}"><span class="num">${dDone}/${daily.length}</span></div></div>
        <div class="list flat">${daily.map((m) => this.missionRow(m, "d", "day")).join("")}</div>
        <button class="h2-more" data-act="sub" data-v="progress:missions">Ver todas as miss\xF5es ${I("chevronRight", "xs")}</button>
      </section>

      ${plan ? `<section class="h2-card tap" data-act="go" data-v="plans"><div class="h2-ch"><div><span class="eyebrow">Plano de treino</span><b>${plan.session ? `${esc(plan.session.type)} \xB7 ${Fmt.num(plan.session.km)} km` : plan.P.finished ? "Plano conclu\xEDdo!" : "Semana completa"}</b><small class="muted">${esc(plan.def.name)}</small></div>${this.iconBox("clipboard", CONFIG.sports[plan.def.sport].color)}</div></section>` : ""}

      ${Cloud.loggedIn() ? `${this.sectionHead("Da comunidade", ["Ver mais", "social"])}<div class="comm-strip" id="hComm"><div class="comm-card sk"></div><div class="comm-card sk"></div></div>` : ""}

      <section class="h2-tip"><span class="h2-tip-ic">${I(tip[0])}</span><div class="grow"><span class="eyebrow">Dica do dia \xB7 ${tip[1]}</span><p>${tip[2]}</p></div></section>

      ${next ? `${this.sectionHead("Pr\xF3ximo desbloqueio", ["Ver \xE1rvore", "progress:tree", "sub"])}<div class="list">${this.unlockRow(next)}</div>` : ""}

      ${this.sectionHead("Seu \xFAltimo treino", recent.length ? ["Ver todos", "history"] : null)}
      ${recent.length ? this.postCard(recent[0], esc(D.profile.name)) : `<div class="h2-empty">${I("activity")}<b>Seu primeiro treino come\xE7a aqui</b><small>Toque em Iniciar treino e o GPS grava tudo.</small><button class="btn primary" data-act="go" data-v="record">Come\xE7ar agora</button></div>`}
    </main>`),
        this.homeWx(),
        this.homeComm(),
        Cloud.loggedIn() &&
          Cloud.torchHolding()
            .then((L2) => {
              const el = $("#hTorch");
              if (!el || App.tab !== "home") return;
              const t = L2.find((x) => UI.torchLit(x));
              if (!t) return;
              const ready = !!t.pending_act;
              el.innerHTML = `<section class="th8-hold home" data-act="${ready ? "torchChoose" : "torchOpen"}" data-v="${t.id}">${UI.torchFlame("md")}<div class="grow"><span class="th8-k">${t.last_event === "return" ? "A Tocha voltou para voc\xEA" : "A Tocha est\xE1 com voc\xEA"}</span><b>${ready ? "Escolha para quem passar" : "Treine para passar adiante"}</b><small>${ready ? `Faltam <b>${UI.hoursLeft(t.deadline)}</b> para escolher.` : `${t.legs} ${t.legs === 1 ? "pessoa" : "pessoas"} \xB7 ${Fmt.num(t.total_m / 1e3)} km \xB7 faltam <b>${UI.hoursLeft(t.deadline)}</b>`}</small></div><span class="th8-go">${ready ? "Passar" : "Ver"}${I("chevronRight", "xs")}</span></section>`;
            })
            .catch(() => {}));
    },
    agoDay(t) {
      const d = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5);
      return d <= 0 ? "hoje" : d === 1 ? "ontem" : `h\xE1 ${d} dias`;
    },
    homeMonth() {
      const now = new Date(),
        y = now.getFullYear(),
        m = now.getMonth(),
        first = new Date(y, m, 1),
        nd = new Date(y, m + 1, 0).getDate(),
        by = {};
      let km = 0;
      Store.data.activities.forEach((a) => {
        const d = new Date(a.start);
        if (d.getFullYear() === y && d.getMonth() === m) {
          const k = d.getDate();
          ((by[k] = by[k] || {}),
            (by[k][a.sport] = (by[k][a.sport] || 0) + a.distance),
            (km += a.distance / 1e3));
        }
      });
      const days = Object.keys(by).length,
        off = (first.getDay() + 6) % 7,
        cells = [];
      for (let i = 0; i < off; i++) cells.push('<i class="e"></i>');
      for (let d = 1; d <= nd; d++) {
        const b = by[d],
          top = b ? Object.keys(b).sort((p, q) => b[q] - b[p])[0] : null,
          c = top && CONFIG.sports[top] ? CONFIG.sports[top].color : "";
        cells.push(
          `<i class="${b ? "on" : ""} ${d === now.getDate() ? "td" : ""} ${d > now.getDate() ? "fu" : ""}" ${c ? `style="--c:${c}"` : ""}>${d}</i>`,
        );
      }
      return `<section class="card hm-month tap" data-act="go" data-v="history"><div class="hm-mh"><div><span class="eyebrow">${["Janeiro", "Fevereiro", "Mar\xE7o", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"][m]} de ${y}</span><b>${days} ${days === 1 ? "dia treinado" : "dias treinados"}</b></div><div class="hm-mk"><b class="num">${Fmt.num(km)}</b><small>km no m\xEAs</small></div></div>
      <div class="hm-cal"><span>S</span><span>T</span><span>Q</span><span>Q</span><span>S</span><span>S</span><span>D</span>${cells.join("")}</div></section>`;
    },
    homeMedals() {
      const M = Store.data.medals || {},
        list = [...CONFIG.medals].sort(
          (a, b) => (M[b.id] ? 1 : 0) - (M[a.id] ? 1 : 0) || (M[b.id] || 0) - (M[a.id] || 0),
        ),
        got = CONFIG.medals.filter((m) => M[m.id]).length;
      return `${this.sectionHead(`Medalhas <em>${got}/${CONFIG.medals.length}</em>`, ["Ver todas", "profile:achievements", "sub"])}
      <div class="hm-medals">${list
        .slice(0, 10)
        .map((m, i) => {
          const on = M[m.id],
            c =
              m.sport && CONFIG.sports[m.sport]
                ? CONFIG.sports[m.sport].color
                : ["#F59E0B", "#8B5CF6", "#EC4899", "#14B8A6", "#EF4444"][i % 5];
          return `<div class="hmd ${on ? "on" : ""}" style="--c:${c}"><span class="hmd-i">${I(on ? m.icon : "lock")}</span><b>${esc(m.name)}</b><small>${on ? "Conquistada" : esc(m.desc)}</small></div>`;
        })
        .join("")}</div>`;
    },
    async homeWx() {
      if (!Geo.hasHome || !Geo.hasHome()) return;
      const c = Geo.home();
      let w = this._wx;
      try {
        if (!w || Date.now() - w.t > 30 * 6e4) {
          const j = await (
            await fetch(
              `https://api.open-meteo.com/v1/forecast?latitude=${c[0].toFixed(2)}&longitude=${c[1].toFixed(2)}&current=temperature_2m,precipitation,weather_code,wind_speed_10m&timezone=auto`,
            )
          ).json();
          if (!j.current) return;
          w = this._wx = {
            t: Date.now(),
            temp: j.current.temperature_2m,
            rain: j.current.precipitation,
            code: j.current.weather_code,
            wind: j.current.wind_speed_10m,
          };
        }
      } catch {
        return;
      }
      const el = $("#hWx");
      if (!el || App.tab !== "home") return;
      const rain = w.rain >= 0.2 || (w.code >= 51 && w.code <= 82),
        clear = w.code <= 1,
        tip = rain
          ? "Chovendo agora"
          : w.temp >= 31
            ? "Calor: hidrate-se"
            : w.temp <= 14
              ? "Friozinho: aque\xE7a bem"
              : w.wind >= 30
                ? "Vento forte hoje"
                : "Bom pra treinar";
      ((el.innerHTML = `${I(rain ? "cloudRain" : clear ? "sun" : "cloud")}<div><b class="num">${Math.round(w.temp)}\xB0</b><small>${tip}</small></div>`),
        (el.hidden = !1));
    },
    async homeComm() {
      const el = $("#hComm");
      if (!el) return;
      let list = [];
      try {
        list = await Cloud.homeFeed();
      } catch {}
      if (!(!$("#hComm") || App.tab !== "home")) {
        if (!list.length) {
          el.outerHTML = `<div class="empty compact">${I("users")}<p>Quando a galera publicar treinos, eles aparecem aqui.</p></div>`;
          return;
        }
        el.innerHTML = list
          .map((a) => {
            const p = a.profiles || {},
              sp = CONFIG.sports[a.sport] || CONFIG.sports.run,
              r = (a.route || []).filter((q) => q && q[0] != null);
            return `<button class="comm-card" data-act="raOpen" data-v="${a.id}">
        <div class="cc-h">${this.avatarOf(p.name, p.frame, p.avatar, "xs", p.photo)}<b>${esc((p.name || "Atleta").split(" ")[0])}</b><small>${this.ago(Date.parse(a.start))}</small></div>
        <div class="cc-map">${
          r.length > 1
            ? this.routeSVG(
                r.map((q) => [q[0], q[1], 0]),
                sp.color,
              )
            : I(sp.icon)
        }</div>
        <div class="cc-f"><span style="--c:${sp.color}">${I(sp.icon, "xs")}</span><b class="num">${Fmt.km(a.distance, 1)} km</b><small>${Fmt.time(a.duration)}</small></div></button>`;
          })
          .join("");
      }
    },
    record() {
      const s = App.sport,
        sp = CONFIG.sports[s];
      this.setSportColor(s);
      const pool = s === "swim" && App.swimMode === "pool",
        startLbl = pool ? (App.mode === "set" ? "S\xE9rie" : "Registrar") : "Iniciar";
      if (
        (this.render(
          `<main class="rec ${pool ? "no-map" : ""}">
      ${pool ? `<div class="rec-pool">${I("swim")}<b>Nata\xE7\xE3o na piscina</b><small>O GPS n\xE3o funciona dentro d'\xE1gua. Registre manualmente ou use a s\xE9rie guiada na borda.</small></div>` : '<div id="recMap" class="rec-map"></div>'}
      <div class="rec-top">
        <button class="round-btn" data-act="go" data-v="home" aria-label="Fechar">${I("x")}</button>
        <span class="grow"></span>
        <button class="round-btn" data-act="go" data-v="settings" aria-label="Ajustes">${I("settings")}</button>
        ${pool ? '<span class="round-btn ghost"></span>' : `<button class="round-btn" data-act="recenter" aria-label="Centralizar">${I("nav")}</button>`}
      </div>
      ${pool ? "" : '<div class="rec-gps" id="recGps"><i></i><span>Procurando sua localiza\xE7\xE3o\u2026</span></div>'}
      <section class="rec-sheet">
        <button class="sport-pick" style="--c:${sp.color}" data-act="sportPick"><span class="sp-ic">${I(sp.icon)}</span><span class="grow"><small>Esporte</small><b>${sp.name}</b></span><span class="sp-change">Trocar ${I("chevronRight", "xs")}</span></button>
        ${
          s === "swim"
            ? `<div class="seg">${[
                ["pool", "Piscina"],
                ["open", "\xC1guas abertas"],
              ]
                .map(
                  ([m, n]) =>
                    `<button class="${App.swimMode === m ? "on" : ""}" data-act="swimMode" data-v="${m}">${n}</button>`,
                )
                .join("")}</div>`
            : ""
        }
        ${this.modeChips()}${this.modeInfo()}
        <div class="rec-start">
          <button class="side voice-tg ${Pref("voice") ? "on" : ""}" data-act="voiceToggle"><i>${I(Pref("voice") ? "mic" : "micOff")}</i><small>Voz ${Pref("voice") ? "ligada" : "desligada"}</small></button>
          <button class="start" data-act="start" aria-label="${startLbl}">${pool ? I(App.mode === "set" ? "repeat" : "clipboard") : I("play")}<span>${startLbl}</span></button>
          <button class="side" data-act="go" data-v="safety"><i>${I("shield")}</i><small>Seguran\xE7a</small></button>
        </div>
        <small class="rec-note">${pool ? "Registro manual ou s\xE9rie guiada" : `${sp.name} \xB7 GPS de alta precis\xE3o`}</small>
      </section>
    </main>`,
          !1,
        ),
        pool)
      )
        return;
      const map = this.map("recMap", { attr: !0 });
      if (!map) return;
      (map.setView(Geo.home(), Geo.hasHome() ? 15 : 12), (this.recMap = map), (this.recDot = null));
      const setPos = (p) => {
        if (!p || !$("#recMap")) return;
        (this.recDot ? this.recDot.setLatLng([p[0], p[1]]) : (this.recDot = this.youDot(map, [p[0], p[1]])),
          this._recFollowed || (map.setView([p[0], p[1]], 16), (this._recFollowed = !0)));
        const g = $("#recGps");
        g &&
          ((g.className = "rec-gps " + (p[2] && p[2] > 30 ? "weak" : "ok")),
          (g.innerHTML = `<i></i><span>${p[2] && p[2] > 30 ? `Sinal fraco (\xB1${Math.round(p[2])} m)` : `GPS pronto${p[2] ? ` \xB7 \xB1${Math.round(p[2])} m` : ""}`}</span>`));
      };
      if (((this._recFollowed = !1), App.route)) {
        const rl = this.routeLine(
          map,
          App.route.points.map((p) => [p[0], p[1]]),
          sp.color,
          5,
        );
        (map.fitBounds(rl.getBounds(), { padding: [40, 40] }), (this._recFollowed = !0));
      }
      (App.stopRecWatch(),
        "geolocation" in navigator &&
          (App.recWatch = navigator.geolocation.watchPosition(
            (p) => {
              (Geo.remember(p.coords.latitude, p.coords.longitude),
                setPos([p.coords.latitude, p.coords.longitude, p.coords.accuracy]));
            },
            (e) => {
              const g = $("#recGps");
              g &&
                ((g.className = "rec-gps bad"),
                (g.innerHTML = `<i></i><span>${e.code === 1 ? "Permita a localiza\xE7\xE3o para ver o mapa" : "Sem sinal de GPS"}</span>`));
            },
            { enableHighAccuracy: !0, maximumAge: 5e3, timeout: 2e4 },
          )));
    },
    training() {
      const tr = App.tracker,
        sp = CONFIG.sports[tr.sport],
        unit = Fmt.paceUnit(tr.sport);
      (this.setSportColor(tr.sport),
        this.render(
          `<main class="train">
      <div class="t-top"><span class="t-sport">${Avatar.on() ? `<span class="t-av" id="tAv">${Avatar.svg(null, { pose: tr.sport === "ride" ? "ride" : "run", mood: "happy", w: 34, portrait: !1 })}</span>` : I(SPORT_IC[tr.sport])}${sp.name}</span><span id="tGps" class="gps"></span>
        <button class="t-icon ${Cloud.liveId ? "on" : ""}" id="tLive" data-act="live" title="Compartilhar localiza\xE7\xE3o">${I("signal")}</button><button class="sos" data-act="sos">SOS</button></div>
      <div id="tState" class="t-state"></div>
      <div id="tPhase" class="t-phase" hidden></div>
      <div class="t-hero"><span class="eyebrow">Dist\xE2ncia</span><div class="t-dist"><b id="tDist" class="num">0,00</b><span>km</span></div></div>
      <div class="t-grid">
        <div><span class="eyebrow">Tempo</span><b id="tTime" class="num">0:00</b></div>
        <div><span class="eyebrow">${Fmt.paceLabel(tr.sport)}</span><b id="tPace" class="num">--</b><small>${unit}</small></div>
        <div><span class="eyebrow">M\xE9dia</span><b id="tAvg" class="num">--</b><small>${unit}</small></div>
      </div>
      <div id="tRoute" class="t-route" hidden></div>
      <div id="tSplit" class="t-split"></div>
      <div id="tMap" class="t-map"></div>
      <div class="t-btns" id="tBtns"></div>
    </main>`,
          !1,
        ));
      const map = this.map("tMap", { attr: !1 });
      if (map) {
        if ((map.setView(Geo.home(), 16), App.route)) {
          const rl = L.polyline(
            App.route.points.map((p) => [p[0], p[1]]),
            { color: "#8E8E93", weight: 6, opacity: 0.5, dashArray: "2 10" },
          ).addTo(map);
          (map.fitBounds(rl.getBounds(), { padding: [20, 20] }), (this._centered = !0));
        } else this._centered = !1;
        ((this.trainDot = null),
          setTimeout(() => {
            try {
              (map.invalidateSize(),
                App.route &&
                  map.fitBounds(L.latLngBounds(App.route.points.map((p) => [p[0], p[1]])), {
                    padding: [18, 18],
                  }));
            } catch {}
          }, 250),
          (this.liveLine = this.routeLine(
            map,
            [],
            Shop.lineColor(tr.sport),
            5,
            Shop.lineStyle && Shop.lineStyle() === "flame" ? "flame" : null,
          )),
          (this.ghostDot = null),
          (this.liveMap = map),
          (this.trainStartPin = null));
      }
      (this.trainButtons(), this.updateTraining());
    },
    trainButtons() {
      const st = App.tracker.state;
      $("#tBtns").innerHTML =
        st === "running"
          ? `<button class="cbtn main" data-act="pause" aria-label="Pausar">${I("pause")}</button>`
          : `<div class="cb"><button class="cbtn stop" data-act="finish" aria-label="Finalizar">${I("stop")}</button><small>Finalizar</small></div>
         <div class="cb"><button class="cbtn main" data-act="resume" aria-label="Retomar">${I("play")}</button><small>Retomar</small></div>`;
    },
    updateTraining() {
      {
        const av = document.getElementById("tAv"),
          t0 = App.tracker;
        av && t0 && av.classList.toggle("paused", t0.state !== "running" || !!t0.autoPaused);
      }
      const tr = App.tracker;
      if (!tr || !$("#tTime")) return;
      const secs = tr.moving / 1e3;
      (($("#tTime").textContent = Fmt.time(secs)),
        ($("#tDist").textContent = Fmt.km(tr.distance)),
        ($("#tPace").textContent = Fmt.pace(
          tr.sport,
          tr.autoPaused || tr.state !== "running" ? 0 : tr.speed,
        )),
        ($("#tAvg").textContent = Fmt.pace(tr.sport, secs > 0 ? tr.distance / secs : 0)));
      const ok = /ok|simulado/.test(tr.gpsStatus);
      $("#tGps").innerHTML = `<i class="${ok ? "ok" : "bad"}"></i>${esc(tr.gpsStatus)}`;
      const st = tr.state === "paused" ? "Pausado" : tr.autoPaused ? "Pausa autom\xE1tica" : "";
      (($("#tState").textContent = st),
        $("#tState").classList.toggle("show", !!st),
        tr.splits.length &&
          Game.has("splits") &&
          ($("#tSplit").textContent =
            `Km ${tr.splits.length} em ${Fmt.time(tr.splits[tr.splits.length - 1])}`));
      const c = App.coach && App.coach.view,
        ph = $("#tPhase");
      c &&
        ((ph.hidden = !1),
        (ph.className = "t-phase " + c.k),
        (ph.innerHTML = `<div class="ph-t"><b>${esc(c.label)}</b><span class="num">${c.left}</span></div><div class="ph-bar"><i style="width:${c.pct * 100}%"></i></div>${c.next ? `<small>Depois: ${esc(c.next)}</small>` : ""}`));
      const R = App.routeLive,
        rb = $("#tRoute");
      if (R) {
        rb.hidden = !1;
        const g = R.ghost;
        if (
          ((rb.innerHTML = `<div><span class="eyebrow">${R.off ? "Fora do percurso" : "Restante"}</span><b class="num ${R.off ? "bad" : ""}">${Fmt.km(Math.max(0, R.left))} km</b></div>${g ? `<div class="ghost ${g.gap >= 0 ? "ahead" : "behind"}">${I("ghost")}<div><span class="eyebrow">Fantasma</span><b class="num">${g.gap >= 0 ? "+" : "\u2212"}${Fmt.time(Math.abs(g.gap))}</b></div></div>` : ""}`),
          g && this.liveMap)
        ) {
          const wolf = typeof Pass < "u" && Pass.equipped("ghost") === "ghost-wolf";
          this.ghostDot
            ? this.ghostDot.setLatLng(g.pos)
            : (this.ghostDot = wolf
                ? L.marker(g.pos, {
                    icon: L.divIcon({
                      className: "wolf-ghost",
                      html: Pass.wolfSvg(),
                      iconSize: [44, 44],
                      iconAnchor: [22, 22],
                    }),
                    interactive: !1,
                  }).addTo(this.liveMap)
                : L.circleMarker(g.pos, {
                    radius: 8,
                    color: "#fff",
                    weight: 2,
                    fillColor: "#A78BFA",
                    fillOpacity: 0.9,
                  }).addTo(this.liveMap));
        }
      }
      if (this.liveMap) {
        if (tr.points.length && (this.liveLine.setLatLngs(Geo.segments(tr.points)), !this.trainStartPin)) {
          const p0 = tr.points[0];
          this.trainStartPin = L.marker([p0[0], p0[1]], {
            icon: L.divIcon({
              className: "pin start",
              html: "<i></i>",
              iconSize: [18, 18],
              iconAnchor: [9, 9],
            }),
            interactive: !1,
            keyboard: !1,
          }).addTo(this.liveMap);
        }
        const last = tr.points.length ? tr.points[tr.points.length - 1] : tr.fix;
        if (last) {
          const ll = [last[0], last[1]];
          (this.trainDot ? this.trainDot.setLatLng(ll) : (this.trainDot = this.youDot(this.liveMap, ll)),
            this._centered
              ? App.route || this.liveMap.panTo(ll, { animate: !1 })
              : (this.liveMap.setView(ll, 16), (this._centered = !0)));
        }
      }
    },
    pool() {
      const tools = Game.has("swimTools");
      (this.setSportColor("swim"),
        this.render(`${this.back("record", "Nata\xE7\xE3o na piscina")}
    <main class="screen form">
      <div class="field"><span>Tamanho da piscina</span><div class="choice">${[25, 50, 12.5, 20].map((n, i) => `<label class="opt"><input type="radio" name="pLen" value="${n}" ${i === 0 ? "checked" : ""}><span>${String(n).replace(".", ",")} m</span></label>`).join("")}</div></div>
      <label class="field"><span>Voltas <em>cada volta = 1 comprimento</em></span><input id="pLaps" type="number" min="1" inputmode="numeric" placeholder="40"></label>
      <div class="row2"><label class="field"><span>Minutos</span><input id="pMin" type="number" min="0" inputmode="numeric" placeholder="30"></label><label class="field"><span>Segundos</span><input id="pSec" type="number" min="0" max="59" inputmode="numeric" placeholder="00"></label></div>
      ${tools ? '<label class="field"><span>Bra\xE7adas por volta <em>m\xE9dia</em></span><input id="pStrokes" type="number" min="0" inputmode="numeric" placeholder="18"></label>' : this.lockedBox("swimTools", '<div class="fake-field"><span>Bra\xE7adas por volta</span><b>18</b><span>Ritmo /100 m</span><b>2:05</b></div>')}
      <button class="btn primary lg" data-act="poolSave">Salvar treino</button>
    </main>`));
    },
    swimSetup() {
      (this.setSportColor("swim"),
        this.render(`${this.back("record", "S\xE9rie guiada")}
    <main class="screen form">
      <p class="muted lead">Deixe o celular na borda. O app marca o tempo de cada repeti\xE7\xE3o, conta o descanso e apita para voc\xEA sair.</p>
      <div class="field"><span>S\xE9rie</span><div class="choice">${CONFIG.swimSets.map((p, i) => `<label class="opt"><input type="radio" name="ssPreset" value="${p.id}" ${i === 0 ? "checked" : ""}><span>${p.name}</span></label>`).join("")}</div></div>
      <div class="row2"><label class="field"><span>Repeti\xE7\xF5es</span><input id="ssReps" type="number" min="1" placeholder="padr\xE3o"></label><label class="field"><span>Descanso (s)</span><input id="ssRest" type="number" min="0" placeholder="padr\xE3o"></label></div>
      <div class="field"><span>Piscina</span><div class="choice">${[25, 50].map((n, i) => `<label class="opt"><input type="radio" name="ssPool" value="${n}" ${i === 0 ? "checked" : ""}><span>${n} m</span></label>`).join("")}</div></div>
      <button class="btn primary lg" data-act="setBegin">Preparar s\xE9rie</button>
    </main>`));
    },
    swimSet() {
      (this.render(
        `<main class="train set"><div class="t-top"><span class="t-sport">${I("swim")}S\xE9rie guiada</span><button class="link" data-act="setCancel">Cancelar</button></div>
      <div class="set-main"><span class="eyebrow" id="ssPhase">Pronto</span><b class="num set-time" id="ssTime">0:00</b><div class="set-rep num" id="ssRep"></div><div class="ph-bar"><i id="ssBar"></i></div></div>
      <div class="cfg-list" id="ssList"></div>
      <button class="set-btn" id="ssBtn" data-act="setTap">Come\xE7ar</button></main>`,
        !1,
      ),
        this.updateSwimSet(SwimSet.s));
    },
    updateSwimSet(s) {
      if (!s || !$("#ssTime")) return;
      const now = Date.now(),
        P = s.preset,
        names = { ready: "Pronto", work: "Nadando", rest: "Descanso", done: "Fim" };
      (($("#ssPhase").textContent = names[s.phase]),
        ($("#ssTime").textContent =
          s.phase === "work"
            ? Fmt.time((now - s.repStart) / 1e3)
            : s.phase === "rest"
              ? Fmt.time(Math.max(0, (s.restEnd - now) / 1e3))
              : "0:00"),
        ($("#ssRep").textContent = `Repeti\xE7\xE3o ${Math.max(1, s.rep)} de ${P.reps} \xB7 ${P.dist} m`),
        ($("#ssBar").style.width =
          (s.phase === "rest"
            ? (1 - (s.restEnd - now) / (P.rest * 1e3)) * 100
            : (s.results.length / P.reps) * 100) + "%"),
        ($("#ssBtn").textContent =
          s.phase === "ready"
            ? "Come\xE7ar"
            : s.phase === "work"
              ? "Repeti\xE7\xE3o conclu\xEDda"
              : "Pular descanso"),
        ($("#ssBtn").className = "set-btn " + s.phase));
      const key = s.results.length;
      this._ssKey !== key &&
        ((this._ssKey = key),
        ($("#ssList").innerHTML = s.results
          .map(
            (r) =>
              `<div><span>${r.rep}</span><b class="num">${Fmt.time(r.time)}</b><small>${Fmt.time(r.time / (r.dist / 100))} /100m</small></div>`,
          )
          .reverse()
          .join("")));
    },
    summary(act, res, isNew) {
      const sp = CONFIG.sports[act.sport],
        avg = act.duration ? act.distance / act.duration : 0,
        color = Shop.lineColor(act.sport);
      this.setSportColor(act.sport);
      const hasMap = act.points && act.points.length > 1,
        stats = [
          ["Dist\xE2ncia", Fmt.km(act.distance), "km"],
          [Fmt.paceLabel(act.sport, !0), Fmt.pace(act.sport, avg), Fmt.paceUnit(act.sport)],
          ["Tempo", Fmt.time(act.duration), ""],
        ],
        more = [["Calorias", `${Game.calories(act)} kcal`]];
      if (hasMap) {
        const E = Geo.elevation(act.points);
        E.max != null &&
          (more.push(
            ["Subida total", `${E.gain} m`],
            ["Descida total", `${E.loss} m`],
            ["Altitude m\xEDn. / m\xE1x.", `${E.min} / ${E.max} m`],
          ),
          more.push([
            "Fonte da altitude",
            act.altSrc === "dem" ? "Relevo do terreno (preciso)" : "GPS do celular (calculando relevo\u2026)",
          ]));
      }
      if (act.weather && act.weather.temp != null) {
        const W2 = act.weather;
        (more.push([
          "Clima no treino",
          `${Math.round(W2.temp)}\xB0C${W2.feels != null ? ` \xB7 sensa\xE7\xE3o ${W2.feels}\xB0C` : ""}`,
        ]),
          W2.hum != null &&
            more.push([
              "Umidade \xB7 vento",
              `${W2.hum}% \xB7 ${W2.wind != null ? W2.wind + " km/h" : "--"}`,
            ]));
      }
      (act.elapsed && act.elapsed !== act.duration && more.push(["Tempo total", Fmt.time(act.elapsed)]),
        act.estimated && more.push(["Dist\xE2ncia estimada (app minimizado)", Fmt.km(act.estimated) + " km"]),
        act.pool &&
          more.push(["Piscina", `${act.pool.laps} \xD7 ${String(act.pool.length).replace(".", ",")} m`]),
        act.loopArea && more.push(["\xC1rea do circuito", Zones.areaTxt(act.loopArea)]),
        !res && act.xp != null && !act.flagged && more.push(["XP ganho", `+${act.xp}`]));
      let rewards = "";
      if (res && !act.flagged) {
        const items = [
          ...res.missions.map((m) => [m.icon || "target", "Miss\xE3o conclu\xEDda", m.text, `+${m.xp} XP`]),
          ...(res.planSession
            ? [
                [
                  "clipboard",
                  "Treino do plano conclu\xEDdo",
                  `${res.planSession.type} \xB7 ${Fmt.num(res.planSession.km)} km`,
                  `+${CONFIG.planReward.session} XP`,
                ],
              ]
            : []),
          ...(res.planFinished
            ? [["trophy", "Plano conclu\xEDdo!", res.planFinished.name, `+${CONFIG.planReward.finish} XP`]]
            : []),
          ...res.records.filter((r) => r.broken).map((r) => ["zap", "Novo recorde pessoal", r.label, ""]),
          ...(res.efforts || [])
            .filter((e) => e.pr)
            .map((e) => [
              "flag",
              e.segment ? "Melhor tempo no segmento" : "Melhor tempo na rota",
              `${e.route} \xB7 ${Fmt.time(e.time)}`,
              "",
            ]),
          ...res.medals.map((m) => [m.icon, "Medalha conquistada", m.name, ""]),
          ...res.unlocks.map((u) => [u.icon, "Fun\xE7\xE3o desbloqueada", u.name, ""]),
          ...(res.zones && res.zones.nNew
            ? [
                [
                  "flag",
                  "Territ\xF3rio conquistado",
                  `${res.zones.nNew} \xE1rea${res.zones.nNew > 1 ? "s" : ""} \xB7 ${Zones.areaTxt(res.zones.aNew)}`,
                  "",
                ],
              ]
            : []),
        ];
        rewards = `<section class="card rewards"><div class="rw-top"><div><span class="eyebrow">XP</span><b class="num">+${res.xp}</b></div><div><span class="eyebrow">Moedas</span><b class="num">+${res.coins}</b></div></div>
        ${items.map(([ic, k, t, x]) => `<div class="rw">${this.iconBox(ic)}<div class="grow"><small>${k}</small><b>${esc(t)}</b></div>${x ? `<span class="xp">${x}</span>` : ""}</div>`).join("")}
        ${res.gearWarn ? `<div class="notice warn">${I("shoe")}<div><b>Equipamento</b><small>${esc(res.gearWarn)}</small></div></div>` : ""}</section>`;
      }
      let workout = "";
      if (act.workout && act.workout.results && act.workout.results.length) {
        const R = act.workout.results,
          best = Math.min(...R.map((r) => r.time));
        workout =
          this.sectionHead(act.workout.type === "interval" ? "Tiros" : "Repeti\xE7\xF5es") +
          `<section class="card splits"><div class="sp-h four"><span>#</span><span>Tempo</span><span>Dist.</span><span>Ritmo</span></div>${R.map((r) => `<div class="sp-row four"><span class="num">${r.rep}</span><b class="num ${r.time === best ? "best" : ""}">${Fmt.time(r.time)}</b><span class="num">${r.dist} m</span><span class="num">${act.sport === "swim" ? Fmt.time(r.time / (r.dist / 100)) + "/100" : r.dist ? Fmt.time(r.time / (r.dist / 1e3)) + "/km" : "--"}</span></div>`).join("")}</section>`;
      }
      const efforts = Store.data.routes
          .map((r) => ({ r, e: r.efforts.find((x) => x.act === act.id) }))
          .filter((x) => x.e),
        effortsHtml = efforts.length
          ? this.sectionHead("Rotas e segmentos") +
            `<div class="list">${efforts
              .map(({ r, e }) => {
                const b = Routes.best(r);
                return `<div class="row">${this.iconBox(r.segment ? "flag" : "route")}<div class="grow"><b>${esc(r.name)}</b><small>${Fmt.km(r.distance)} km \xB7 ${r.efforts.length} tentativa${r.efforts.length > 1 ? "s" : ""}</small></div><b class="num">${Fmt.time(e.time)}</b>${b && b.act === act.id ? '<span class="badge pr">RP</span>' : ""}</div>`;
              })
              .join("")}</div>`
          : "";
      let splits = "";
      if (act.splits && act.splits.length) {
        const best = Math.min(...act.splits),
          worst = Math.max(...act.splits);
        splits =
          this.sectionHead("Parciais") +
          (Game.has("splits")
            ? `<section class="card splits"><div class="sp-h"><span>Km</span><span>${Fmt.isSpeed(act.sport) ? "Vel." : "Ritmo"}</span><span></span></div>${act.splits.map((t, i) => `<div class="sp-row ${t === best ? "is-best" : ""}"><span class="num">${i + 1}</span><b class="num ${t === best ? "best" : ""}">${Fmt.isSpeed(act.sport) ? Fmt.num(3600 / t) : Fmt.time(t)}</b><div class="sp-bar"><i style="width:${40 + (60 * (worst - t)) / (worst - best || 1)}%"></i>${t === best && act.splits.length > 1 ? "<em>mais r\xE1pido</em>" : ""}</div></div>`).join("")}</section>`
            : this.lockedBox("splits", '<div class="fake-splits"></div>'));
      }
      let charts = "";
      if (
        (hasMap &&
          (CONFIG.sports[act.sport] || {}).foot &&
          (charts =
            this.sectionHead("Ritmo") +
            (Game.has("paceChart")
              ? '<section class="card"><canvas class="chart" id="cPace"></canvas></section>'
              : this.lockedBox("paceChart"))),
        hasMap &&
          Fmt.isSpeed(act.sport) &&
          (charts =
            this.sectionHead("Velocidade e eleva\xE7\xE3o") +
            (Game.has("rideChart")
              ? '<section class="card"><canvas class="chart" id="cSpeed"></canvas><canvas class="chart" id="cAlt"></canvas></section>'
              : this.lockedBox("rideChart"))),
        act.sport === "swim")
      ) {
        const per100 = act.distance ? act.duration / (act.distance / 100) : 0,
          cells = [[Fmt.time(per100), "Ritmo /100 m"]];
        act.pool && act.pool.strokes && cells.push([act.pool.strokes, "Bra\xE7adas/volta"]);
        let inner = `<div class="kv">${cells.map(([v, l]) => `<div><span class="eyebrow">${l}</span><b class="num">${v}</b></div>`).join("")}</div>`;
        (act.pool &&
          act.pool.strokes &&
          (inner += Game.has("swolf")
            ? `<div class="kv"><div><span class="eyebrow">SWOLF</span><b class="num">${Math.round(act.duration / act.pool.laps + act.pool.strokes)}</b><small>tempo + bra\xE7adas por volta \xB7 menor \xE9 melhor</small></div></div>`
            : this.lockedBox("swolf", '<div class="fake-field"><span>SWOLF</span><b>42</b></div>')),
          (charts =
            this.sectionHead("Nata\xE7\xE3o") +
            (Game.has("swimTools")
              ? `<section class="card">${inner}</section>`
              : this.lockedBox("swimTools"))));
      }
      const gType = Gear.typeFor(act.sport),
        gList = gType ? Gear.list(gType).filter((g) => !g.retired || g.id === act.gear) : [],
        gearHtml = gType
          ? `<label class="row gear-pick">${this.iconBox(gType === "shoe" ? "shoe" : "bike")}<div class="grow"><small>${gType === "shoe" ? "T\xEAnis" : "Bike"}</small>${gList.length ? `<select id="actGear" data-id="${act.id}"><option value="">Nenhum</option>${gList.map((g) => `<option value="${g.id}" ${act.gear === g.id ? "selected" : ""}>${esc(g.name)}</option>`).join("")}</select>` : `<b class="link-like" data-act="go" data-v="gear">Cadastrar ${gType === "shoe" ? "t\xEAnis" : "bike"}</b>`}</div></label>`
          : "",
        acts = [
          `<button class="chip-btn" data-act="shareCard" data-v="${act.id}">${I("share")}Compartilhar</button>`,
        ];
      (Cloud.loggedIn() &&
        !act.private &&
        !act.flagged &&
        Date.now() - act.start < 7 * 864e5 &&
        acts.unshift(
          `<button class="chip-btn torch-chip" data-act="torchAct" data-v="${act.id}">${I("flame")}Tocha</button>`,
        ),
        hasMap &&
          (acts.push(
            Game.has("routes")
              ? `<button class="chip-btn" data-act="saveRoute" data-v="${act.id}">${I("bookmark")}Salvar rota</button>`
              : this.lockChip("routes", "Salvar rota"),
          ),
          acts.push(
            Game.has("segments")
              ? `<button class="chip-btn" data-act="mkSegment" data-v="${act.id}">${I("scissors")}Criar segmento</button>`
              : this.lockChip("segments", "Criar segmento"),
          ),
          acts.push(
            `<button class="chip-btn" data-act="gpxOut" data-v="${act.id}">${I("download")}GPX</button>`,
          )));
      const feelLbl = ["Muito dif\xEDcil", "Dif\xEDcil", "Moderado", "Bom", "Excelente"],
        W = act.weather,
        sub = [],
        E0 = hasMap ? Geo.elevation(act.points) : {};
      (E0.max != null && sub.push(["Subida", `${E0.gain}<small> m</small>`]),
        sub.push(["Calorias", `${Game.calories(act)}<small> kcal</small>`]),
        act.elapsed && act.elapsed > act.duration + 30 && sub.push(["Tempo total", Fmt.time(act.elapsed)]),
        act.pool && sub.push(["Voltas", `${act.pool.laps}`]),
        !res && act.xp != null && !act.flagged && sub.push(["XP", `+${act.xp}`]));
      const opts = `${this.photoBlock(act)}${this.visRow(act)}${gearHtml ? `<div class="list">${gearHtml}</div>` : ""}`;
      (this.render(
        `<header class="top sm12-top"><div class="top-l"><button class="back" data-act="go" data-v="${isNew ? "home" : "history"}">${I("chevronLeft")}</button><b class="ttl">${esc(sp.name)}</b></div>
      <div class="top-r"><button class="icon-btn" data-act="editAct" data-v="${act.id}" title="Editar treino" aria-label="Editar treino">${I("edit")}</button>${isNew ? "" : `<button class="icon-btn" data-act="del" data-v="${act.id}" title="Excluir" aria-label="Excluir">${I("trash")}</button>`}</div></header>
    <main class="screen summary sm12">
      ${hasMap ? `<div class="s-map-wrap sm12-map"><div id="sMap" class="s-map"></div><span class="ra3-sp" style="--c:${sp.color}">${I(sp.icon, "xs")}${sp.name}</span><button class="map3d-btn ra3-3d" data-act="view3d" data-v="${act.id}">${I("box3d")}3D</button></div>` : `<div class="ra3-nomap sm12-map">${typeof V11 < "u" ? V11.cover([], sp.color, 7, `<div class="ra3-nm">${I(sp.icon)}<b class="num">${Fmt.km(act.distance)}<small> km</small></b><span>${act.pool ? `${act.pool.laps} voltas \xB7 piscina de ${String(act.pool.length).replace(".", ",")} m` : act.mode === "watch" ? `Do rel\xF3gio${act.src ? " \xB7 " + esc(act.src) : ""}` : "Treino sem trajeto"}</span></div>`) : ""}</div>`}
      <div class="post-h ra3-who sm12-who"><span class="ra3-av">${this.avatar()}<i style="--c:${sp.color}">${I(sp.icon, "xs")}</i></span><div class="grow"><b>${esc(Store.data.profile.name)}</b><small>${Fmt.date(act.start)}${act.mode === "gpx" ? " \xB7 importado" : ""}</small></div>${act.private ? `<span class="badge">${I("lock", "xs")} S\xF3 eu</span>` : ""}<span class="weather" id="sWeather">${W && W.temp != null ? `${I(W.rain >= 0.2 ? "cloudRain" : "cloud", "xs")} ${Math.round(W.temp)}\xB0C` : ""}</span></div>
      <h1 class="act-title ra3-title tap" data-act="editAct" data-v="${act.id}">${esc(this.actTitle(act))} <span class="edit-hint">${I("edit", "xs")}</span></h1>${act.caption ? `<p class="act-cap ra3-cap tap" data-act="editAct" data-v="${act.id}">${esc(act.caption)}</p>` : ""}
      ${act.flagged ? `<div class="notice bad">${I("alert")}<div><b>N\xE3o conta para miss\xF5es e rankings</b><small>${esc(act.flagReason)}</small></div></div>` : ""}
      <section class="ra3-big sm12-stats" style="--c:${sp.color}">${stats.map(([l, v, u]) => `<div><span>${l}</span><b class="num">${v}</b><small>${u || "em movimento"}</small></div>`).join("")}</section>
      ${sub.length ? `<dl class="ra3-sub">${sub.map(([l, v]) => `<div><dt>${l}</dt><dd class="num">${v}</dd></div>`).join("")}</dl>` : ""}
      ${rewards}
      ${this.adjCard(Adjust.compute(act), act.sport)}
      <div class="actions act-row sm12-act">${acts.join("")}</div>
      ${this.terrCard(act)}
      ${splits}${charts}${workout}${effortsHtml}
      <div class="sec"><h2>Fotos e privacidade</h2></div><section class="sm12-opts">${opts}</section>
      ${this.proSection(act)}
      <div class="sec"><h2>Detalhes</h2></div>
      <section class="card kvl sm12-kv">${more.map(([l, v]) => `<div><span>${l}</span><b class="num">${v}</b></div>`).join("")}</section>
      <div class="sec"><h2>Como foi?</h2></div>
      <div class="feel sm12-feel">${feelLbl.map((l, i) => `<button class="${act.feeling === i + 1 ? "on" : ""}" data-act="feel" data-v="${i + 1}" data-id="${act.id}"><b>${i + 1}</b><small>${l}</small></button>`).join("")}</div>
      <textarea id="note" class="sm12-note" data-id="${act.id}" placeholder="Anota\xE7\xE3o privada: como voc\xEA se sentiu, t\xEAnis, clima\u2026">${esc(act.note || "")}</textarea>
      ${isNew ? '<button class="btn primary lg sm12-done" data-act="go" data-v="home">Concluir</button>' : ""}
    </main>`,
        !isNew,
      ),
        hasMap &&
          act.altSrc !== "dem" &&
          !act.remote &&
          !this._elevBusy &&
          ((this._elevBusy = !0),
          Elev.apply(act)
            .then((ch) => {
              ((this._elevBusy = !1),
                ch &&
                  (Store.save(),
                  act.pub && Cloud.publish(act).catch(() => {}),
                  App.tab === "detail" && $("#sMap") && this.summary(act, res, isNew)));
            })
            .catch(() => {
              this._elevBusy = !1;
            })));
      const map = hasMap && this.map("sMap");
      if (map) {
        const line = this.routeLine(
          map,
          Geo.segments(act.points),
          color,
          5,
          !act.remote && Shop.lineStyle ? Shop.lineStyle() : null,
          act,
        );
        (this.endpoints(map, act.points[0], act.points[act.points.length - 1]),
          map.fitBounds(line.getBounds(), { padding: [28, 28] }),
          setTimeout(() => {
            try {
              (map.invalidateSize(), map.fitBounds(line.getBounds(), { padding: [28, 28] }));
            } catch {}
          }, 300));
      }
      const s = hasMap ? FX.series(act.points) : null;
      ($("#cPace") &&
        FX.chart(
          $("#cPace"),
          s.x,
          s.v.map((v) => (v > 0.5 ? 1e3 / v : NaN)),
          { color: sp.color, invert: !0, fmtY: (v) => Fmt.time(v), label: "min/km", minRange: 60 },
        ),
        $("#cSpeed") &&
          FX.chart(
            $("#cSpeed"),
            s.x,
            s.v.map((v) => v * 3.6),
            { color: sp.color, fmtY: (v) => v.toFixed(0), label: "km/h", minRange: 6 },
          ),
        $("#cAlt") &&
          FX.chart($("#cAlt"), s.x, s.alt, {
            color: "#8E8E93",
            fmtY: (v) => v.toFixed(0),
            label: "eleva\xE7\xE3o (m)",
            minRange: 20,
          }));
    },
    sportGrid(cur) {
      return `<h3>Qual esporte?</h3><p class="muted">Escolha o que voc\xEA vai fazer agora.</p><div class="sport-grid">${Object.entries(
        CONFIG.sports,
      )
        .map(
          ([k, v]) =>
            `<button class="${k === cur ? "on" : ""}" style="--c:${v.color}" data-m="${k}"><span>${I(v.icon)}</span><b>${v.name}</b></button>`,
        )
        .join("")}</div><button class="btn ghost" data-m="no">Cancelar</button>`;
    },
    retroScreen() {
      const mon = Retro.monthName(Retro.month || new Date());
      this.render(
        `<main class="v3 rec rt-prev"><div id="rtMap" class="v3-map"></div><canvas id="rtView" class="rt-view" width="${Retro.W}" height="${Retro.H}"></canvas>
      <div class="rt-top"><button class="round-btn" data-act="retroClose" aria-label="Fechar">${I("x")}</button><div class="rt-title"><b>Retrospectiva de ${mon}</b><small>Pr\xE9via: assista e ajuste a velocidade</small></div></div>
      <div id="rtCtl" class="rt-ctl" hidden></div>
      <div id="rtRec" class="v3-rec"><div class="v3-rec-box"><b>Preparando o mapa\u2026</b><small>S\xF3 um instante.</small><div class="v3-rec-bar"><i></i></div><button class="btn ghost sm" data-act="retroCancel">Cancelar</button></div></div></main>`,
        !1,
      );
      const nv = $("#nav");
      nv && (nv.style.display = "none");
    },
    retroControls() {
      const el = $("#rtCtl");
      if (!el) return;
      const R = Retro,
        sp = R.speed || 1;
      ((el.hidden = !R.base),
        (el.innerHTML = `<div class="rt-row"><button class="v3-play" data-act="retroPlay" aria-label="${R.playing ? "Pausar" : "Reproduzir"}" ${R.busy ? "disabled" : ""}>${I(R.playing ? "pause" : "play")}</button>
        <div class="grow"><input type="range" id="rtProg" min="0" max="1000" value="${R.base ? Math.round(((R.pos || 0) / (R.base.length - 1)) * 1e3) : 0}" ${R.busy ? "disabled" : ""} aria-label="Posi\xE7\xE3o"><small id="rtTime" class="num"></small></div></div>
      <div class="rt-speed"><span>Velocidade</span><div class="seg">${[0.5, 1, 1.5, 2].map((v) => `<button class="${v === sp ? "on" : ""}" data-act="retroSpeed" data-v="${v}" ${R.busy ? "disabled" : ""}>${String(v).replace(".", ",")}x</button>`).join("")}</div></div>
      <button class="btn primary rt-gen" data-act="retroExport" ${R.busy ? "disabled" : ""}>${I("film")} Gerar v\xEDdeo em ${String(sp).replace(".", ",")}x \xB7 ~${R.base ? Math.round(R.buildLen(sp)) : 0} s</button>`));
    },
    retroCard() {
      if (!Store.data.activities.length) return "";
      const st = Retro.state(),
        mon = Retro.monthName(),
        M = mon[0].toUpperCase() + mon.slice(1);
      if (st === "soon") {
        const left = Retro.openFrom() - new Date().getDate();
        return left <= 7
          ? `<div class="retro-card soon"><div class="rc-ic">${I("film")}</div><div class="grow"><b>Retrospectiva de ${mon}</b><small>Libera em ${left} ${left === 1 ? "dia" : "dias"} (\xFAltima semana do m\xEAs)</small></div></div>`
          : "";
      }
      return st === "used"
        ? `<button class="retro-card used tap" data-act="retroShare"><div class="rc-ic">${I("check")}</div><div class="grow"><b>Retrospectiva de ${mon} gerada</b><small>Toque para compartilhar de novo \xB7 pr\xF3xima no m\xEAs que vem</small></div>${I("share", "chev")}</button>`
        : st === "empty"
          ? ""
          : `<button class="retro-card open tap" data-act="retroStart"><div class="rc-ic">${I("film")}</div><div class="grow"><b>${M} em 3D \u{1F3AC}</b><small>Sua retrospectiva do m\xEAs est\xE1 liberada \xB7 1 por m\xEAs</small></div><span class="rc-go">Gerar</span></button>`;
    },
    adjCard(A, sport) {
      if (!A || !A.adj) return "";
      const pace = A.kind === "pace",
        fmt = (v) => (pace ? Fmt.time(1e3 / v) : Fmt.num(v * 3.6)),
        unit = pace ? "/km" : "km/h",
        parts = [];
      if (pace) {
        const rel = Adjust.sPerKm(A.real, A.gap),
          heat = Adjust.sPerKm(A.gap, A.adj);
        (Math.abs(rel) >= 2 &&
          parts.push(
            `${I("mountain", "xs")} Relevo ${rel > 0 ? "\u2212" : "+"}${Math.abs(Math.round(rel))} s/km`,
          ),
          heat >= 2 &&
            parts.push(
              `${I("sun", "xs")} Calor \u2212${Math.round(heat)} s/km${A.T != null ? ` \xB7 ${Math.round(A.T)}\xB0C${A.RH != null ? `, ${A.RH}% umid.` : ""}` : ""}`,
            ));
      } else {
        const dv = (A.adj - A.real) * 3.6;
        Math.abs(dv) >= 0.2 &&
          parts.push(
            `${I("mountain", "xs")} Relevo e esfor\xE7o ${dv > 0 ? "+" : "\u2212"}${Fmt.num(Math.abs(dv))} km/h`,
          );
      }
      return `<section class="card adj-card tap" data-act="adjInfo">
      <div class="adj-top"><div class="grow"><span class="eyebrow">${pace ? "Ritmo corrigido" : "Velocidade no plano"} ${I("info", "xs")}</span><div class="adj-v"><b class="num">${fmt(A.adj)}</b><small>${unit}</small></div><small class="muted">${pace ? "equivalente no plano, num dia fresco" : "com a mesma for\xE7a, sem subidas"}</small></div>
      <div class="adj-real"><small>Real</small><b class="num">${fmt(A.real)}</b><small>${unit}</small></div></div>
      ${parts.length ? `<div class="adj-parts">${parts.map((p) => `<span>${p}</span>`).join("")}</div>` : `<div class="adj-parts"><span>${I("check", "xs")} Condi\xE7\xF5es neutras: relevo plano e clima fresco</span></div>`}
    </section>`;
    },
    photosOf(a) {
      return ((a && a.photos) || [])
        .map((p) => (typeof p == "string" ? p : p && p.url))
        .filter((u) => u && /^(https:|data:image)/.test(u))
        .slice(0, 2);
    },
    photoBlock(act) {
      const ph = this.photosOf(act),
        can = ph.length < 2;
      return `<section class="act-photos">${ph.map((u, i) => `<div class="ap"><img src="${esc(u)}" alt="Foto ${i + 1} do treino" loading="lazy" data-act="photoView" data-v="${esc(u)}"><button class="ap-x" data-act="actPhotoDel" data-v="${act.id}" data-i="${i}" aria-label="Remover foto">${I("x", "xs")}</button></div>`).join("")}
      ${can ? `<label class="ap add">${I("camera")}<b>${ph.length ? "Mais uma foto" : "Adicionar fotos"}</b><small>${ph.length ? "1 de 2" : "at\xE9 2 por treino"}</small><input type="file" id="actPhotoIn" data-id="${act.id}" accept="image/*" hidden></label>` : ""}</section>`;
    },
    mediaHtml(mapHtml, ph) {
      return ph.length
        ? `<div class="post-media">${mapHtml ? `<div class="pm-item">${mapHtml}</div>` : ""}${ph.map((u) => `<div class="pm-item"><img src="${esc(u)}" loading="lazy" alt="Foto do treino" data-act="photoView" data-v="${esc(u)}"></div>`).join("")}</div>`
        : mapHtml;
    },
    view3d(act) {
      if (!View3D.open(act)) return;
      this.render(
        `<main class="v3"><div id="v3Map" class="v3-map"></div>
      <div class="v3-top"><button class="round-btn" data-act="v3Close" aria-label="Fechar">${I("x")}</button><div class="v3-title"><b>${esc(this.actTitle(act))}</b><small>${Fmt.km(act.distance)} km \xB7 ${Fmt.time(act.duration)}</small></div>
        <button class="round-btn ${View3D.light ? "on" : ""}" id="v3Light" data-act="v3Light" aria-label="Modo leve" title="Modo leve">${I("zap")}</button></div>
      <div class="v3-bottom"><button class="v3-play" id="v3Play" data-act="v3Play" aria-label="Reproduzir">${I("play")}</button>
        <div class="grow"><input type="range" id="v3Prog" min="0" max="1000" value="0" aria-label="Posi\xE7\xE3o no percurso"><div class="v3-meta"><span id="v3Km" class="num">0,00 km</span><span id="v3Len">Dois dedos: inclinar e girar</span></div></div>
        <button class="v3-spd num" id="v3Spd" data-act="v3Speed" aria-label="Velocidade">${String(View3D.speed).replace(".", ",")}x</button>
        <button class="v3-vid" data-act="v3Video" aria-label="Baixar v\xEDdeo">${I("download")}<span>V\xEDdeo</span></button></div>
    </main>`,
        !1,
      );
      const nv = $("#nav");
      (nv && (nv.style.display = "none"), View3D.mount($("#v3Map")));
    },
    visRow(act) {
      const pub = !act.private;
      return `<section class="vis-card ${pub ? "pub" : "priv"}" id="visCard">
      <div class="vis-top"><div class="vis-ic">${I(pub ? "globe" : "lock")}</div><div class="grow"><b>${pub ? "Treino p\xFAblico" : "S\xF3 voc\xEA v\xEA este treino"}</b><small>${pub ? (Cloud.loggedIn() ? "Aparece no feed, no Descobrir e disputa territ\xF3rio" : "\xC9 publicado quando voc\xEA entrar na sua conta") : "Publique para aparecer no feed e no Descobrir"}</small></div></div>
      <div class="seg vis-seg"><button class="${pub ? "on" : ""}" data-act="visSet" data-v="${act.id}:public">${I("globe")}P\xFAblico</button><button class="${pub ? "" : "on"}" data-act="visSet" data-v="${act.id}:private">${I("lock")}S\xF3 eu</button></div>
    </section>`;
    },
    proSection(act) {
      if (!Pro.on())
        return `<button class="pro-teaser" data-act="proOn"><span class="pro-badge">PRO</span><div class="grow"><b>Estat\xEDsticas profissionais</b><small>Calorias calculadas com seu corpo e equipamento, velocidade m\xE1xima, melhores trechos, pot\xEAncia e zonas de esfor\xE7o.</small></div>${I("chevronRight", "chev")}</button>`;
      let R;
      try {
        R = Pro.analyze(act);
      } catch (e) {
        return (console.error(e), "");
      }
      const sp = act.sport,
        run = !!(CONFIG.sports[sp] || {}).foot,
        ride = sp === "ride",
        fast = Fmt.isSpeed(sp),
        kmh = (v) => Fmt.num(v * 3.6, 1),
        cell = (l, v, u = "") =>
          `<div><span>${l}</span><b class="num">${v}${u ? `<small> ${u}</small>` : ""}</b></div>`,
        cells = [];
      (sp !== "swim" && R.vmax && cells.push(cell("Velocidade m\xE1xima", kmh(R.vmax), "km/h")),
        run && R.vmax && cells.push(cell("Ritmo mais r\xE1pido", Fmt.pace("run", R.vmax), "/km")),
        sp !== "swim" &&
          R.avgMoving &&
          cells.push(
            fast
              ? cell("Vel. m\xE9dia em movimento", kmh(R.avgMoving), "km/h")
              : cell("Ritmo em movimento", Fmt.pace(sp, R.avgMoving), "/km"),
          ),
        sp === "swim" && R.per100 && cells.push(cell("Ritmo m\xE9dio", Fmt.time(R.per100), "/100 m")),
        cells.push(cell("Tempo em movimento", Fmt.time(R.moving))),
        R.elapsed && R.elapsed !== R.moving && cells.push(cell("Tempo total", Fmt.time(R.elapsed))),
        R.up != null && (cells.push(cell("Subida", R.up, "m")), cells.push(cell("Descida", R.down, "m"))),
        R.altMax != null &&
          cells.push(cell("Altitude m\xE1x \xB7 m\xEDn", `${R.altMax} \xB7 ${R.altMin}`, "m")),
        R.gradeMax && cells.push(cell("Inclina\xE7\xE3o m\xE1xima", Fmt.num(R.gradeMax, 1), "%")),
        R.met && cells.push(cell("Esfor\xE7o m\xE9dio", Fmt.num(R.met, 1), "MET")),
        R.load && cells.push(cell(R.loadHr ? "Carga (TRIMP)" : "Carga de treino", R.load, "pts")));
      const zn =
          R.zones && R.zones.some((x) => x)
            ? (() => {
                const tot = R.zones.reduce((x, y) => x + y, 0),
                  names = ["Leve", "Moderado", "Forte", "Intenso", "M\xE1ximo"];
                return `${this.sectionHead("Zonas de esfor\xE7o")}<section class="card zones">${R.zones.map((t, i) => `<div class="zn"><span class="zn-n">Z${i + 1}</span><span class="zn-l">${names[i]}</span><div class="zn-bar"><i class="z${i + 1}" style="width:${(t / tot) * 100}%"></i></div><b class="num">${Fmt.time(t)}</b></div>`).join("")}</section>`;
              })()
            : "",
        power =
          ride && R.pAvg
            ? `${this.sectionHead("Pot\xEAncia estimada")}<section class="card pro-grid">${[cell("M\xE9dia", R.pAvg, "W"), cell("Normalizada", R.pNorm, "W"), cell("M\xE1xima (30 s)", R.pMax, "W"), cell("Watts por kg", Fmt.num(R.wkg, 2), "W/kg"), cell("Trabalho", R.kj, "kJ"), ...(R.tss ? [cell("Intensidade (IF)", Fmt.num(R.if, 2)), cell("TSS", R.tss)] : [])].join("")}</section>`
            : "",
        bests =
          R.best && R.best.length
            ? `${this.sectionHead("Melhores trechos")}<div class="list">${R.best.map(([n, t, L2]) => `<div class="row">${this.iconBox("zap")}<div class="grow"><b>${n}</b><small>${run ? Fmt.pace("run", L2 / t) + " /km" : kmh(L2 / t) + " km/h"}</small></div><b class="num">${Fmt.time(t)}</b></div>`).join("")}</div>`
            : "",
        splits =
          R.splits && R.splits.length
            ? `${this.sectionHead("Parciais detalhadas")}<section class="card splits"><div class="sp-h pro4"><span>Km</span><span>${fast ? "Tempo" : "Ritmo"}</span><span>Vel.</span><span>Elev.</span></div>${(() => {
                const b = Math.min(...R.splits.map((x) => x.t));
                return R.splits
                  .map(
                    (x) =>
                      `<div class="sp-row pro4"><span class="num">${x.km}</span><b class="num ${x.t === b ? "best" : ""}">${Fmt.time(x.t)}</b><span class="num">${kmh(1e3 / x.t)} km/h</span><span class="num elev">${x.up ? `<em class="u">\u2191${x.up}</em>` : ""}${x.down ? `<em class="d">\u2193${x.down}</em>` : ""}${!x.up && !x.down ? "\u2014" : ""}</span></div>`,
                  )
                  .join("");
              })()}</section>`
            : "",
        hr = act.hr || {},
        hrBox = `${this.sectionHead("Frequ\xEAncia card\xEDaca")}<section class="card hr-box"><p class="muted small">Tem rel\xF3gio ou cinta? Coloque os batimentos e as calorias passam a ser calculadas por eles (bem mais preciso).</p>
      <div class="row2"><label class="field"><span>M\xE9dia (bpm)</span><input type="number" inputmode="numeric" data-hr="avg" data-id="${act.id}" value="${hr.avg || ""}" placeholder="ex.: 152"></label><label class="field"><span>M\xE1xima (bpm)</span><input type="number" inputmode="numeric" data-hr="max" data-id="${act.id}" value="${hr.max || ""}" placeholder="ex.: 178"></label></div>
      ${R.hrZone ? `<div class="hr-zone"><b>Zona ${R.hrZone}</b><small>${["", "Recupera\xE7\xE3o", "Aer\xF3bico leve", "Aer\xF3bico", "Limiar", "M\xE1ximo"][R.hrZone]} \xB7 ${R.hrPct}% da sua FC m\xE1xima (${Pro.maxHr()} bpm)</small></div>` : ""}</section>`;
      return `<section class="pro-card"><div class="pro-head"><span class="pro-badge">PRO</span><b>An\xE1lise detalhada</b><button class="link" data-act="go" data-v="pro">Ajustar dados</button></div>
      <div class="kcal-big"><div><b class="num">${R.kcal.toLocaleString("pt-BR")}</b><span>kcal</span></div><small class="num">${R.moving ? `\u2248 ${Math.round(R.kcal / (R.moving / 3600))} kcal/h` : ""}</small></div>
      <small class="pro-method">${I("info", "xs")} ${esc(R.method)}</small>
      ${R.kcalMotion ? `<small class="pro-method">Pelo movimento seriam ${R.kcalMotion} kcal.</small>` : ""}
      <div class="pro-grid">${cells.join("")}</div>${R.notes.map((n) => `<p class="muted small">${esc(n)}</p>`).join("")}</section>
      ${power}${bests}${zn}${splits}${hrBox}`;
    },
    pro() {
      const c = Pro.cfg(),
        P = Store.data.profile,
        on = c.on,
        opt = (map, cur) =>
          Object.entries(map)
            .map(
              ([k, v]) =>
                `<option value="${k}" ${k === cur ? "selected" : ""}>${Array.isArray(v) ? v[0] : v}</option>`,
            )
            .join(""),
        num = (k, label, val, unit, ph = "", sub = "") =>
          `<div class="cfg-row"><div class="grow"><b>${label}</b>${sub ? `<small>${sub}</small>` : ""}</div><div class="num-in"><input type="number" inputmode="decimal" data-pro="${k}" value="${val || ""}" placeholder="${ph}"><span>${unit}</span></div></div>`,
        sel = (k, label, map, cur, sub = "") =>
          `<div class="cfg-row"><div class="grow"><b>${label}</b>${sub ? `<small>${sub}</small>` : ""}</div><select class="mini-sel" data-pro="${k}">${opt(map, cur)}</select></div>`,
        bikes = Gear.list("bike").filter((g) => !g.retired);
      this.render(`${this.back("profile", "Modo profissional")}<main class="screen settings pro-screen">
      <section class="pro-hero ${on ? "on" : ""}"><div class="pro-hero-top"><span class="pro-badge">PRO</span><label class="switch"><input type="checkbox" data-pro="on" ${on ? "checked" : ""}><i></i></label></div>
        <h2>Estat\xEDsticas profissionais</h2><p>Calorias calculadas pela f\xEDsica do seu treino (subidas, descidas, velocidade, peso e equipamento), velocidade m\xE1xima, melhores trechos, pot\xEAncia estimada no pedal, zonas de esfor\xE7o e carga de treino.</p></section>
      <p class="muted small">Quanto mais voc\xEA preencher, mais certeiro fica. Os dados ficam s\xF3 no seu aparelho.</p>

      <h3 class="group">Seu corpo</h3>
      <div class="list cfg-list">
        <div class="cfg-row col-row"><div class="grow"><b>Sexo</b><small>Usado no c\xE1lculo pelos batimentos</small></div><div class="seg pref-seg">${[
          ["m", "Masculino"],
          ["f", "Feminino"],
        ]
          .map(
            ([v, n]) =>
              `<button class="${c.sex === v ? "on" : ""}" data-act="proSet" data-v="sex:${v}">${n}</button>`,
          )
          .join("")}</div></div>
        ${num("weight", "Peso", P.weight, "kg", "70")}
        ${num("age", "Idade", P.age, "anos", "30")}
        ${num("height", "Altura", c.height, "cm", "175")}
        ${num("restHr", "FC de repouso", c.restHr, "bpm", "60", "Ao acordar, ainda deitado")}
        ${num("maxHr", "FC m\xE1xima", c.maxHr, "bpm", String(Pro.maxHr()), c.maxHr ? "" : `Estimada: ${Pro.maxHr()} bpm`)}
      </div>

      <h3 class="group">Corrida e caminhada</h3>
      <div class="list cfg-list">
        ${sel("runSurface", "Onde voc\xEA mais corre", Pro.RUNS, c.runSurface)}
        ${num("carry", "Carga extra", c.carry, "kg", "0", "Mochila, colete de hidrata\xE7\xE3o, carrinho\u2026")}
      </div>

      <h3 class="group">Pedal</h3>
      <div class="list cfg-list">
        ${sel("bikeType", "Tipo de bike", Pro.BIKES, c.bikeType)}
        ${num("bikeWeight", "Peso da bike", c.bikeWeight, "kg", String((Pro.BIKES[c.bikeType] || Pro.BIKES.road)[1]))}
        ${sel("position", "Posi\xE7\xE3o", Pro.POS, c.position, "Quanto mais deitado, menos resist\xEAncia do ar")}
        ${sel("tire", "Piso mais comum", Pro.TIRES, c.tire)}
        ${num("ftp", "FTP", c.ftp, "W", "\u2014", "Opcional: pot\xEAncia de limiar, se voc\xEA souber")}
      </div>
      ${bikes.length ? `<h3 class="group">Suas bikes <em>cada uma com seu tipo e peso</em></h3><div class="list cfg-list">${bikes.map((g) => `<div class="cfg-row"><div class="grow"><b>${esc(g.name)}</b><select class="mini-sel" data-gbt="${g.id}">${opt(Pro.BIKES, g.btype || c.bikeType)}</select></div><div class="num-in"><input type="number" inputmode="decimal" data-gbw="${g.id}" value="${g.bweight || ""}" placeholder="kg"><span>kg</span></div></div>`).join("")}</div>` : `<button class="cfg-row tap list" data-act="go" data-v="gear">${this.iconBox("bike")}<div class="grow"><b>Cadastre suas bikes</b><small>Cada treino usa o tipo e o peso da bike escolhida</small></div>${I("chevronRight", "chev")}</button>`}

      <h3 class="group">Nata\xE7\xE3o</h3>
      <div class="list cfg-list">
        ${sel("stroke", "Estilo principal", Pro.STROKES, c.stroke)}
        <label class="cfg-row"><div class="grow"><b>Roupa de neoprene</b><small>Em \xE1guas abertas (flutua mais, gasta um pouco menos)</small></div><span class="switch"><input type="checkbox" data-pro="wetsuit" ${c.wetsuit ? "checked" : ""}><i></i></span></label>
      </div>
      <p class="muted small pro-foot">Como calculamos: na corrida, o custo energ\xE9tico por inclina\xE7\xE3o de Minetti (2002); no pedal, a pot\xEAncia necess\xE1ria para vencer rolamento, ar e subidas; na nata\xE7\xE3o, os METs do Comp\xEAndio de Atividades F\xEDsicas. Com batimentos informados, usamos a f\xF3rmula de Keytel (2005). S\xE3o estimativas cient\xEDficas \u2014 rel\xF3gio com frequ\xEAncia card\xEDaca deixa ainda mais preciso.</p>
    </main>`);
    },
    history() {
      const sub = App.sub.history,
        tabs = this.tabsBar(
          [
            ["mine", "Minhas"],
            ["routes", "Rotas e segmentos"],
          ],
          sub,
          "subTab",
        );
      let body = "";
      if (sub === "routes") body = this.routesView();
      else {
        const list = [...Store.data.activities].sort((a, b) => b.start - a.start),
          name = esc(Store.data.profile.name),
          m0 = new Date();
        (m0.setDate(1), m0.setHours(0, 0, 0, 0));
        const ml = list.filter((a) => a.start >= m0.getTime());
        body = `${list.length ? `<section class="hist-sum"><span class="hs-t">Este m\xEAs</span><div><span>Treinos</span><b class="num">${ml.length}</b></div><div><span>Km</span><b class="num">${Fmt.num(Game.km(ml))}<small>km</small></b></div><div><span>Tempo</span><b class="num">${Fmt.time(ml.reduce((x, a) => x + (a.duration || 0), 0))}</b></div><div><span>Desde in\xEDcio</span><b class="num">${list.length}</b></div></section>` : ""}<div class="actions">
        ${Game.has("heatmap") ? `<button class="chip-btn" data-act="heatmap">${I("flame")}Mapa de calor</button>` : this.lockChip("heatmap", "Mapa de calor")}
        <label class="chip-btn">${I("upload")}Importar GPX<input type="file" id="gpxIn" accept=".gpx,application/gpx+xml" hidden></label>
        <button class="chip-btn" data-act="go" data-v="stats">${I("barChart")}Estat\xEDsticas</button></div>
      ${list.length ? `<div class="pv11"><span>${list.length} ${list.length === 1 ? "treino" : "treinos"}</span><div class="pv11-sw"><button class="${this.histView() === "list" ? "on" : ""}" data-act="histView" data-v="list" aria-label="Lista">${I("list", "xs")}</button><button class="${this.histView() === "grid" ? "on" : ""}" data-act="histView" data-v="grid" aria-label="Mural">${I("map", "xs")}</button></div></div>` : ""}
      ${list.length && this.histView() === "grid" && this.myTile ? `<div class="up3-grid pf11-grid">${list.map((a) => this.myTile(a)).join("")}</div>` : list.length ? list.map((a) => this.postCard(a, name)).join("") : `<div class="empty">${I("activity")}<h3>Nenhuma atividade ainda</h3><p>Seu primeiro treino aparece aqui.</p><button class="btn primary" data-act="go" data-v="home">Come\xE7ar um treino</button></div>`}`;
      }
      this.render(`${this.back("home", "Atividades")}<main class="screen">${tabs}${body}</main>`);
    },
    postCard(a, name, opts = {}) {
      const color = opts.color || Shop.lineColor(a.sport),
        pts = opts.route || a.points,
        spc = CONFIG.sports[a.sport] || CONFIG.sports.run;
      return `<article class="post" style="--sc:${spc.color}" ${opts.noTap ? "" : `data-act="${opts.tap || "detail"}" data-v="${a.id}"`}>
      <div class="post-h">${opts.avatar || this.avatar("sm")}<div class="grow"><b>${name}</b><small>${Fmt.date(typeof a.start == "string" ? Date.parse(a.start) : a.start)}</small></div><span class="post-sp">${I(SPORT_IC[a.sport], "xs")}${spc.name}</span>${a.flagged ? '<span class="badge bad">N\xE3o conta</span>' : a.private ? `<span class="badge">${I("lock", "xs")} Privado</span>` : a.xp ? `<span class="badge">+${a.xp} XP</span>` : ""}</div>
      <h3>${esc(this.actTitle(a))}</h3>
      <div class="post-stats"><div><span>Dist\xE2ncia</span><b class="num">${Fmt.km(a.distance)}<u>km</u></b></div><div><span>${Fmt.isSpeed(a.sport) ? "Vel. m\xE9dia" : "Ritmo"}</span><b class="num">${Fmt.pace(a.sport, a.duration ? a.distance / a.duration : 0)}<u>${Fmt.isSpeed(a.sport) ? "km/h" : a.sport === "swim" ? "/100m" : "/km"}</u></b></div><div><span>Tempo</span><b class="num">${Fmt.time(a.duration)}</b></div></div>
      ${this.mediaHtml(pts && pts.length > 1 ? `<div class="post-map" data-color="${color}" data-route='${JSON.stringify(this.thinRoute(pts))}'>${this.routeSVG(pts, color)}</div>` : a.pool || (a.stats && a.stats.pool) ? `<div class="post-map pool">${I("swim")}<span>Nata\xE7\xE3o na piscina</span></div>` : "", this.photosOf(a))}
      ${opts.footer || ""}
    </article>`;
    },
    routesView() {
      if (!Game.has("routes") && !Game.has("segments"))
        return this.lockedBox("routes", '<div class="fake-chart"></div>');
      const R = Store.data.routes;
      return R.length
        ? `<div class="list">${R.map((r) => {
            const b = Routes.best(r),
              sp = CONFIG.sports[r.sport];
            return `<div class="route-row">
      <div class="rr-map">${this.routeSVG(
        r.points.map((p) => [p[0], p[1], 0]),
        sp.color,
      )}</div>
      <div class="grow"><div class="row-t"><b>${esc(r.name)}</b><span class="badge">${r.segment ? "Segmento" : "Rota"}</span></div><small>${sp.name} \xB7 ${Fmt.km(r.distance)} km \xB7 ${r.efforts.length} tentativa${r.efforts.length === 1 ? "" : "s"}</small>
      ${b ? `<small class="pr-line">${I("trophy", "xs")} Recorde ${Fmt.time(b.time)} \xB7 ${Fmt.pace(r.sport, r.distance / b.time)} ${Fmt.paceUnit(r.sport)}</small>` : ""}
      <div class="rr-act"><button class="chip-btn sm" data-act="routeStart" data-v="${r.id}">${I("play")}Treinar</button>${r.efforts.length > 1 ? `<button class="chip-btn sm" data-act="routeBoard" data-v="${r.id}">${I("list")}Tempos</button>` : ""}<button class="chip-btn sm ghost-btn" data-act="routeDel" data-v="${r.id}">${I("trash")}</button></div></div></div>`;
          }).join("")}</div>`
        : `<div class="empty">${I("route")}<h3>Nenhuma rota salva</h3><p>Abra uma atividade com GPS e toque em "Salvar rota" ou "Criar segmento". Depois voc\xEA treina nela e compete com o Fantasma.</p></div>`;
    },
    ZCOL: ["#8B5CF6", "#EC4899", "#F59E0B", "#10B981", "#EF4444", "#06B6D4", "#84CC16", "#F97316"],
    zoneColor(owner) {
      let h = 0;
      return (
        String(owner)
          .split("")
          .forEach((c) => (h = (h * 31 + c.charCodeAt(0)) >>> 0)),
        this.ZCOL[h % this.ZCOL.length]
      );
    },
    mapa() {
      const lay = App.mapLayers || (App.mapLayers = { zones: !0, acts: !1, routes: !1, spots: !0 });
      lay.spots === void 0 && (lay.spots = !0);
      const chip = (k, ic, n) =>
        `<button class="map-chip ${lay[k] ? "on" : ""}" data-act="mapLayer" data-v="${k}">${I(ic)}${n}</button>`;
      this.render(`<main class="maptab">
      <div class="map-wrap"><div id="bigMap" class="big-map"></div>
        <div class="map-top"><div class="map-chips">${chip("spots", "mapPin", "Pontos")}${chip("zones", "flag", "Territ\xF3rios")}${chip("acts", "activity", "Meus treinos")}${chip("routes", "route", "Rotas")}${chip("explore", "compass", "Ruas novas")}</div>
          <div class="map-btns"><button class="round-btn" data-act="mapCenter" aria-label="Minha posi\xE7\xE3o">${I("nav")}</button>${Cloud.loggedIn() ? `<button class="round-btn" data-act="spotSuggest" aria-label="Sugerir ponto" title="Sugerir ponto">${I("plus")}</button>` : ""}</div></div></div>
      <section class="map-sheet" id="mapSheet"><div class="loading">Carregando a regi\xE3o\u2026</div></section>
    </main>`);
      const c = Geo.home(),
        R = Zones.RADIUS_KM * 1e3,
        map = this.map("bigMap", { attr: !0, minZoom: 10, maxZoom: 18, maxBoundsViscosity: 0.9 });
      if (!map) return;
      ((this.bigMap = map), (this.mapCenter = c), map.setView(c, 13));
      const ring = L.circle(c, {
        radius: R,
        color: "#1F6BFF",
        weight: 1.5,
        opacity: 0.6,
        dashArray: "6 8",
        fill: !1,
        interactive: !1,
      }).addTo(map);
      (map.setMaxBounds(ring.getBounds().pad(0.15)),
        (this.mapGroups = {
          zones: L.featureGroup().addTo(map),
          acts: L.featureGroup().addTo(map),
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
              ((this._zonesCloud = z), this.mapaDraw());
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
    },
    mapaDraw() {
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
          const col = z.mine ? "#1F6BFF" : this.zoneColor(z.owner);
          if (
            (L.polygon(z.poly, {
              color: col,
              weight: 2,
              fillColor: col,
              fillOpacity: z.mine ? 0.28 : 0.22,
              dashArray: z.pending ? "6 6" : null,
            })
              .bindPopup(
                `<b>${z.pending ? { home: "Sua \xE1rea \xB7 s\xF3 no seu aparelho", private: 'Sua \xE1rea \xB7 treino "S\xF3 eu"', flagged: "Sua \xE1rea \xB7 treino suspeito" }[z.pending] || "Sua \xE1rea (enviando para o mapa\u2026)" : z.mine ? "Sua \xE1rea" : "\xC1rea de " + esc(z.owner_name || "Atleta")}</b>${z.pending === "home" ? "<br><small>Encosta na sua zona de casa (Privacidade). Abra o treino para publicar.</small>" : ""}<br>${Zones.areaTxt(z.area)}${z.prev_owner_name ? `<br><small>Roubada de ${esc(z.prev_owner_name)}</small>` : ""}`,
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
            .slice(-60)
            .forEach((a) =>
              L.polyline(Geo.segments(a.points), {
                color: Shop.lineColor(a.sport),
                weight: 3,
                opacity: 0.55,
                interactive: !1,
              }).addTo(G.acts),
            ),
        lay.routes &&
          Store.data.routes
            .filter((r) => r.points.length && near(r.points[0]))
            .forEach((r) =>
              L.polyline(
                r.points.map((p) => [p[0], p[1]]),
                { color: "#111317", weight: 4, opacity: 0.8, dashArray: r.segment ? "2 8" : null },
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
              name: z.mine ? "Voc\xEA" : z.owner_name || "Atleta",
              n: 0,
              a: 0,
              mine: z.mine,
              col: z.mine ? "#1F6BFF" : this.zoneColor(z.owner),
            });
        (o.n++, (o.a += z.area));
      });
      const top = Object.values(owners)
          .sort((x, y) => y.a - x.a)
          .slice(0, 5),
        sheet = $("#mapSheet");
      sheet &&
        (sheet.innerHTML = `<div id="spotList"></div><div class="ms-head"><div><b>Territ\xF3rio da regi\xE3o</b><small>${I("mapPin", "xs")} raio de ${Zones.RADIUS_KM} km ao seu redor</small></div>${cloud || Cloud.loggedIn() ? "" : '<button class="chip-btn sm" data-act="go" data-v="account">Entrar</button>'}</div>
      <div class="ms-stats"><div><b class="num">${inR.length}</b><small>\xE1reas na regi\xE3o</small></div><div><b class="num">${mineZ.length}</b><small>s\xE3o suas</small></div><div><b class="num">${Zones.areaTxt(mineArea)}</b><small>sua \xE1rea</small></div></div>
      ${top.length ? `<div class="ms-list">${top.map((o, i) => `<div class="ms-row"><span class="pos num ${i < 3 ? "top" + (i + 1) : ""}">${i + 1}</span><i class="ms-dot" style="background:${o.col}"></i><b class="grow">${esc(o.name)}</b><small class="num">${o.n} \xE1rea${o.n > 1 ? "s" : ""} \xB7 ${Zones.areaTxt(o.a)}</small></div>`).join("")}</div>` : `<div class="ms-empty">${I("flag")}<div><b>Nenhuma \xE1rea conquistada aqui ainda</b><small>Seja o primeiro a dominar a regi\xE3o.</small></div></div>`}
      <div class="ms-how">${I("route", "xs")}<span><b>Como conquistar:</b> corra ou pedale e volte ao mesmo ponto, fechando um circuito. A \xE1rea de dentro vira sua. <b>Para roubar</b>, feche um circuito por cima de pelo menos metade da \xE1rea de outra pessoa.</span></div>
      ${Cloud.loggedIn() ? (this._zonesErr ? '<p class="muted small">N\xE3o foi poss\xEDvel carregar as \xE1reas dos outros atletas agora.</p>' : "") : '<p class="muted small">Sem conta, voc\xEA v\xEA s\xF3 as suas \xE1reas. Entre para disputar o mapa com outros atletas.</p>'}`);
    },
    spotList() {
      const el = $("#spotList");
      if (!el || !Spots.list) return;
      if (!App.mapLayers.spots) {
        el.innerHTML = "";
        return;
      }
      const c = this.mapCenter || Geo.home(),
        L0 = Spots.list
          .filter((s) => s.status === "official")
          .map((s) => ({ s, d: Geo.dist([s.lat, s.lng], c), lv: Spots.live[s.id] }))
          .filter((x) => x.d < 6e4),
        busy = L0.filter((x) => x.lv && x.lv.total)
          .sort((a, b) => b.lv.total - a.lv.total || a.d - b.d)
          .slice(0, 5),
        near = L0.filter((x) => !(x.lv && x.lv.total))
          .sort((a, b) => a.d - b.d)
          .slice(0, Math.max(0, 4 - busy.length)),
        pend = Spots.list.filter((s) => s.status !== "official" && Geo.dist([s.lat, s.lng], c) < 3e4).length,
        km = (d) => (d < 1e3 ? `${Math.round(d / 10) * 10} m` : `${Fmt.num(d / 1e3)} km`),
        row = ({ s, d, lv }) =>
          `<button class="spl-row tap" data-act="spotOpen" data-v="${s.id}"><span class="spl-ic ${lv && lv.total ? "live" : ""}">${I("mapPin", "xs")}</span><div class="grow"><b>${esc(s.name)}</b><small>${km(d)}${s.city ? " \xB7 " + esc(s.city) : ""}</small></div>${lv && lv.total ? `<span class="spl-n"><i></i>${lv.total} ${lv.total === 1 ? "pessoa" : "pessoas"}${(lv.friends || []).length ? ` \xB7 ${lv.friends.length} ${lv.friends.length === 1 ? "amigo" : "amigos"}` : ""}</span>` : '<span class="spl-0">ningu\xE9m agora</span>'}</button>`;
      el.innerHTML = L0.length
        ? `<div class="ms-head"><div><b>Agora nos pontos</b><small>${I("mapPin", "xs")} quem est\xE1 treinando nos lugares famosos</small></div></div><div class="spl">${[...busy, ...near].map(row).join("")}</div>
      <p class="muted small spl-note">${Spots.on() ? `${I("check", "xs")} Voc\xEA aparece automaticamente quando chega perto de um ponto (s\xF3 amigos veem seu nome).` : "Voc\xEA est\xE1 invis\xEDvel nos pontos (Configura\xE7\xF5es)."}${pend ? ` \xB7 ${pend} ${pend === 1 ? "sugest\xE3o" : "sugest\xF5es"} esperando votos` : ""}</p>`
        : `<div class="ms-head"><div><b>Pontos</b><small>Nenhum ponto famoso perto daqui ainda</small></div></div><p class="muted small">Toque em ${I("plus", "xs")} no mapa para sugerir um lugar onde a galera treina.</p>`;
    },
    heatmap() {
      this.render(
        `${this.back("history", "Mapa de calor")}<main class="screen full"><div id="hMap" class="h-map"></div></main>`,
      );
      const map = this.map("hMap", { dark: !0 });
      if (!map) return;
      map.setView(Geo.home(), 13);
      let bounds = null;
      (Game.acts()
        .filter((a) => a.points && a.points.length > 1)
        .forEach((a) => {
          const line = L.polyline(Geo.segments(a.points), {
            color: Shop.lineColor(a.sport),
            weight: 3,
            opacity: 0.45,
          }).addTo(map);
          bounds = bounds ? bounds.extend(line.getBounds()) : line.getBounds();
        }),
        bounds && map.fitBounds(bounds, { padding: [20, 20] }));
    },
    progress() {
      const sub = App.sub.progress,
        tabs = this.tabsBar(
          [
            ["missions", "Miss\xF5es"],
            ["tree", "Desbloqueios"],
            ["season", "Temporada"],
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
        L0 = Game.league(Game.monthXp()),
        D = Store.data,
        R = 30,
        C = 2 * Math.PI * R,
        hero = `<section class="pg-hero"><div class="pg-ring"><svg viewBox="0 0 72 72"><circle cx="36" cy="36" r="${R}" class="bg"/><circle cx="36" cy="36" r="${R}" class="fg" stroke-dasharray="${((C * lv.pct) / 100).toFixed(1)} ${C.toFixed(1)}"/></svg><div><small>N\xEDvel</small><b class="num">${lv.l}</b></div></div>
      <div class="grow"><b class="pg-t">${Game.title(lv.l)}</b><small class="pg-s num">${lv.txt} para o n\xEDvel ${lv.l + 1}</small><i class="pg-bar"><i style="width:${lv.pct}%"></i></i>
      <div class="pg-chips"><span style="--c:#FF7A1A">${I("flame", "xs")}<b class="num">${Game.streakDays()}</b> dias</span><span style="--c:${L0.color}">${I("crown", "xs")}${L0.name}</span><span style="--c:#F5B301">${I("coin", "xs")}<b class="num">${D.coins}</b></span></div></div></section>`;
      (this.render(
        `${this.back(App.backTo || "profile", "Progresso")}<main class="screen">${hero}${tabs}${body}</main>`,
      ),
        sub === "season" && this.loadSeasonBoard());
    },
    missionsView() {
      const now = Date.now(),
        mid = new Date();
      mid.setHours(24, 0, 0, 0);
      const left = mid - now,
        h = Math.floor(left / 36e5),
        m = Math.floor((left % 36e5) / 6e4),
        wd = Math.ceil((Game.weekStart(now) + 7 * 864e5 - now) / 864e5),
        season = Game.seasonal(now),
        P = Store.data.profile;
      let goals;
      if (Game.has("goals")) {
        const wk = Game.km(Game.scope("week", now)),
          mo = Game.km(Game.scope("month", now));
        goals = `<section class="card goals"><div class="goal"><div class="row-t"><b>Semana</b><span class="num">${Fmt.num(wk)} / ${P.goalWeek} km</span></div>${this.bar((wk / P.goalWeek) * 100)}</div>
        <div class="goal"><div class="row-t"><b>M\xEAs</b><span class="num">${Fmt.num(mo)} / ${P.goalMonth} km</span></div>${this.bar((mo / P.goalMonth) * 100)}</div>
        <div class="row2"><label class="field"><span>Meta semanal (km)</span><input type="number" min="1" data-set="goalWeek" value="${P.goalWeek}"></label><label class="field"><span>Meta mensal (km)</span><input type="number" min="1" data-set="goalMonth" value="${P.goalMonth}"></label></div></section>`;
      } else
        goals = this.lockedBox(
          "goals",
          '<div class="fake-field"><span>Semana</span><b>12 / 20 km</b><span>M\xEAs</span><b>48 / 80 km</b></div>',
        );
      const sp = Game.mProgress(season, Game.scope("month", now)),
        chosen = P.missionSports;
      if (!chosen || App.msEditing) {
        const sel = App.msPick || (App.msPick = [...(chosen || P.sports || [])].slice(0, 2));
        return `<section class="ms-pick"><span class="eyebrow">Miss\xF5es do seu jeito</span><h2>Quais esportes voc\xEA pratica?</h2><p class="muted">Escolha at\xE9 2. As miss\xF5es di\xE1rias e semanais v\xE3o ser desses esportes.</p>
        <div class="sport-grid in-page">${Object.entries(CONFIG.sports)
          .map(
            ([k, v]) =>
              `<button class="${sel.includes(k) ? "on" : ""}" style="--c:${v.color}" data-act="msToggle" data-v="${k}"><span>${I(v.icon)}</span><b>${v.name}</b>${sel.includes(k) ? `<i class="ms-check">${I("check", "xs")}</i>` : ""}</button>`,
          )
          .join("")}</div>
        <small class="muted center">${sel.length}/2 escolhidos</small>
        <button class="btn primary lg" data-act="msSave" ${sel.length ? "" : "disabled"}>Ver minhas miss\xF5es</button></section>`;
      }
      const daily = Game.dailyMissions(now),
        dDone = daily.filter((x) => Store.data.missionsDone[Game.mKey("d", x, now)]).length,
        bonus = Store.data.missionsDone[Game.dailyBonusKey(now)],
        canSwap = !(
          Store.data.dailySwap &&
          Store.data.dailySwap.day === Game.dayKey(now) &&
          Store.data.dailySwap.used
        );
      return `<div class="ms-head"><div class="ms-sports">${chosen.map((k) => `<span class="ms-chip" style="--c:${CONFIG.sports[k].color}">${I(CONFIG.sports[k].icon, "xs")}${CONFIG.sports[k].name}</span>`).join("")}</div><button class="link" data-act="msEdit">Trocar esportes</button></div>
      <section class="bonus-card ${bonus ? "got" : ""}"><div class="bc-ic">${I(bonus ? "check" : "gift")}</div><div class="grow"><b>${bonus ? "B\xF4nus do dia garantido!" : "B\xF4nus do dia"}</b><small>${bonus ? `+${CONFIG.dailyBonus.xp} XP e +${CONFIG.dailyBonus.coins} moedas` : `Complete as 3 miss\xF5es de hoje: +${CONFIG.dailyBonus.xp} XP e +${CONFIG.dailyBonus.coins} moedas`}</small><div class="bc-dots">${daily.map((_, i) => `<i class="${i < dDone ? "on" : ""}"></i>`).join("")}</div></div><b class="num bc-n">${dDone}/3</b></section>
      ${this.sectionHead(`Di\xE1rias <em>renovam em ${h}h ${m}min</em>`)}<div class="list">${daily.map((x) => this.missionRow(x, "d", "day", canSwap)).join("")}</div>
      ${canSwap ? '<p class="muted small ms-tip">N\xE3o curtiu alguma? Voc\xEA pode trocar 1 miss\xE3o por dia.</p>' : ""}
      ${this.sectionHead(`Semanais <em>${wd} ${wd === 1 ? "dia" : "dias"} restantes</em>`)}<div class="list">${Game.weeklyMissions()
        .map((x) => this.missionRow(x, "w", "week"))
        .join("")}</div>
      <section class="event"><div class="ev-ic">${I(season.icon || "calendar")}</div><div class="grow"><span class="eyebrow">Evento do m\xEAs</span><b>${esc(season.text)}</b>${this.bar(sp.pct)}<small class="num">${sp.txt} \xB7 +${season.xp} XP</small></div></section>
      ${this.sectionHead("Metas pessoais")}${goals}
      ${this.sectionHead("Desafios entre amigos", ["Abrir", "social:challenges", "sub"])}<div class="list"><div class="row tap" data-act="sub" data-v="social:challenges">${this.iconBox("swords")}<div class="grow"><b>Desafie um amigo</b><small>"Quem pedala mais em 7 dias?" Valendo direto no app.</small></div>${I("chevronRight", "chev")}</div></div>`;
    },
    treeView() {
      const total = CONFIG.unlocks.length,
        done = CONFIG.unlocks.filter((u) => Game.has(u.id)).length;
      return `<section class="card tree-sum"><div><span class="eyebrow">Progresso</span><b class="num">${done}<span>/${total}</span></b><small>fun\xE7\xF5es liberadas</small></div><div class="ring" style="--p:${(done / total) * 100}"><span class="num">${Math.round((done / total) * 100)}%</span></div></section>
      ${CONFIG.tiers
        .map((t) => {
          const us = CONFIG.unlocks.filter((u) => u.tier === t.id),
            dn = us.filter((u) => Game.has(u.id)).length;
          return `<section class="tier">
        <div class="tier-h"><span class="tier-n num">${t.id}</span><div class="grow"><b>${t.name}</b><small>${dn} de ${us.length} liberadas</small></div></div>
        <div class="nodes">${us
          .map((u) => {
            const on = Game.has(u.id),
              p = Game.reqProgress(u.req);
            return `<div class="node ${on ? "on" : p.pct >= 50 ? "near" : "off"}">
            <div class="ibox ${on ? "" : "locked-ic"}">${I(u.icon)}${on ? "" : `<i>${I("lock")}</i>`}</div>
            <div class="grow"><b>${esc(u.name)}</b><small>${esc(u.desc)}</small>
            ${on ? `<span class="ok-line">${I("check", "xs")} Liberada</span>` : `<div class="req"><span>${esc(Game.reqText(u.req))}</span><span class="num">${Math.floor(p.pct)}%</span></div>${this.bar(p.pct)}<small class="num">${p.curTxt} \xB7 recompensa +${u.reward.xp} XP</small>`}</div></div>`;
          })
          .join("")}</div></section>`;
        })
        .join("")}`;
    },
    seasonView() {
      const xp = Game.monthXp(),
        L0 = Game.league(xp),
        nx = Game.nextLeague(xp),
        end = new Date();
      (end.setMonth(end.getMonth() + 1, 1), end.setHours(0, 0, 0, 0));
      const days = Math.ceil((end - Date.now()) / 864e5),
        mo = new Date(),
        hist = Object.entries(Store.data.seasons)
          .sort((a, b) => (a[0] < b[0] ? 1 : -1))
          .slice(0, 6);
      return `<section class="league" style="--lc:${L0.color}">
        <div class="lg-badge">${I("crown")}</div><span class="eyebrow">Temporada de ${MONTHS[mo.getMonth()]} \xB7 termina em ${days} dia${days > 1 ? "s" : ""}</span>
        <h2>Liga ${L0.name}</h2><b class="num lg-xp">${xp} XP</b>
        ${nx ? `${this.bar(((xp - L0.min) / (nx.min - L0.min)) * 100)}<small>${nx.min - xp} XP para a Liga ${nx.name}</small>` : "<small>Voc\xEA est\xE1 na liga mais alta. Mantenha o ritmo!</small>"}
      </section>
      <div class="leagues">${CONFIG.leagues.map((l) => `<div class="lg-card ${l.id === L0.id ? "on" : ""} ${xp >= l.min ? "reached" : ""}" style="--lc:${l.color}"><div>${I("crown")}</div><b>${l.name}</b><small class="num">${l.min} XP</small><small class="num">+${l.reward} moedas</small></div>`).join("")}</div>
      <p class="muted small">O XP do m\xEAs zera no dia 1\xBA. No fim da temporada voc\xEA recebe as moedas da liga que alcan\xE7ou.</p>
      ${this.sectionHead("Ranking da temporada")}<div id="seasonBoard">${Cloud.loggedIn() ? '<div class="loading">Carregando\u2026</div>' : `<div class="row soon-row">${this.iconBox("users")}<div class="grow"><b>Dispute com outros atletas</b><small>Entre na sua conta para ver o ranking mensal de XP.</small></div><button class="chip-btn sm" data-act="go" data-v="account">Entrar</button></div>`}</div>
      ${
        hist.length
          ? `${this.sectionHead("Temporadas anteriores")}<div class="list">${hist
              .map(([k, v]) => {
                const l = CONFIG.leagues.find((x) => x.id === v.league) || CONFIG.leagues[0],
                  [y, m] = k.split("-");
                return `<div class="row"><div class="ibox" style="--c:${l.color}">${I("crown")}</div><div class="grow"><b>${MONTHS[m - 1]} ${y}</b><small>Liga ${l.name}</small></div><b class="num">${v.xp} XP</b></div>`;
              })
              .join("")}</div>`
          : ""
      }`;
    },
    async loadSeasonBoard() {
      if (!Cloud.loggedIn()) return;
      const since = new Date();
      (since.setDate(1), since.setHours(0, 0, 0, 0));
      try {
        const b = await Cloud.leaderboard({ since, metric: "xp" }),
          el = $("#seasonBoard");
        el && (el.innerHTML = this.board(b, (v) => `${Math.round(v)} XP`));
      } catch {
        const el = $("#seasonBoard");
        el && (el.innerHTML = '<p class="muted">N\xE3o foi poss\xEDvel carregar o ranking.</p>');
      }
    },
    board(rows, fmt) {
      if (!rows.length)
        return '<p class="muted small">Ningu\xE9m pontuou ainda neste per\xEDodo. Seja o primeiro!</p>';
      const me = Cloud.user && Cloud.user.id;
      return `<div class="list">${rows.map((r, i) => `<div class="row board ${r.user_id === me ? "is-me" : ""}" data-act="userOpen" data-v="${r.user_id}"><span class="pos num ${i < 3 ? "top" + (i + 1) : ""}">${i + 1}</span>${this.avatarOf(r.name, r.frame, r.avatar, "sm", r.photo)}<div class="grow"><b>${esc(r.name)}${UI.vb(r.user_id, r.username)}</b><small>${r.username ? "@" + esc(r.username) : ""}${r.city ? " \xB7 " + esc(r.city) : ""}</small></div><b class="num">${fmt(Number(r.value))}</b></div>`).join("")}</div>`;
    },
    shopView() {
      const D = Store.data,
        cats = [
          ["line", "Cor do tra\xE7ado"],
          ["frame", "Moldura \xB7 perfil e cor do seu territ\xF3rio"],
          ["avatar", "Avatar"],
          ["theme", "Tema do app"],
          ["finish", "Efeito de chegada"],
        ],
        def = {
          line: "Cor do esporte",
          frame: "Azul JustGo",
          avatar: "Grafite",
          theme: "Padr\xE3o",
          finish: "Confete",
        },
        swatch = (it) =>
          it.cat === "line"
            ? `<i class="sw" style="background:${it.value}"></i>`
            : it.cat === "frame"
              ? `<i class="sw ring-sw" style="background:${it.value}"></i>`
              : it.cat === "avatar"
                ? `<i class="sw" style="background:${it.value}"></i>`
                : it.cat === "theme"
                  ? `<i class="sw theme-${it.value}"></i>`
                  : `<i class="sw fx">${I(it.value === "fireworks" ? "sparkles" : "activity")}</i>`;
      return `<section class="card wallet"><div>${I("coin")}<b class="num">${D.coins}</b><small>moedas</small></div><small>Ganhe moedas treinando, cumprindo miss\xF5es e subindo de liga. Tudo na loja \xE9 visual: nada d\xE1 vantagem.</small></section>
      ${cats
        .map(
          ([c, n]) => `${this.sectionHead(n)}<div class="shop">
        <button class="item ${D.equipped[c] ? "" : "eq"}" data-act="equip" data-v="${c}:">${c === "line" ? '<i class="sw" style="background:conic-gradient(#1F6BFF 0 33%,#12B886 0 66%,#14C2D6 0)"></i>' : c === "frame" ? '<i class="sw ring-sw" style="background:#1F6BFF"></i>' : c === "avatar" ? '<i class="sw" style="background:linear-gradient(145deg,#3A3A3C,#1C1C1E)"></i>' : c === "theme" ? '<i class="sw theme-dark"></i>' : `<i class="sw fx">${I("sparkles")}</i>`}<b>${def[c]}</b><small>${D.equipped[c] ? "Gr\xE1tis" : "Em uso"}</small></button>
        ${CONFIG.shop
          .filter((x) => x.cat === c)
          .map((it) => {
            const own = Shop.owned(it.id),
              eq = D.equipped[c] === it.id;
            return `<button class="item ${eq ? "eq" : ""} ${own ? "own" : D.coins < it.price ? "poor" : ""}" data-act="${own ? "equip" : "buy"}" data-v="${own ? c + ":" + it.id : it.id}">${swatch(it)}<b>${esc(it.name.replace(/^(Traçado|Moldura|Avatar|Tema|Chegada:) ?/, ""))}</b><small>${eq ? "Em uso" : own ? "Usar" : `${I("coin", "xs")} ${it.price}`}</small></button>`;
          })
          .join("")}</div>`,
        )
        .join("")}`;
    },
    plans() {
      if (!Game.has("plans")) {
        const u = Game.unlock("plans"),
          pr = Game.reqProgress(u.req);
        return this
          .render(`${this.back("home", "Planos de treino")}<main class="screen pl12"><p class="muted lead">Planos de v\xE1rias semanas que montam seus treinos, acompanham tudo sozinhos e avisam o dia do long\xE3o.</p>
      <section class="pl12-lock" data-act="unlockInfo" data-v="plans"><div class="pl12-lh">${I("lock", "xs")}<b>Libera quando voc\xEA: ${esc(Game.reqText(u.req))}</b></div><i class="pg12-bar"><i style="width:${pr.pct}%"></i></i><small class="num">${pr.curTxt} \xB7 ${Math.floor(pr.pct)}%</small></section>
      <div class="ms12-h"><h2>Planos dispon\xEDveis</h2><small>${CONFIG.plans.length} planos</small></div>
      <div class="ms12-l">${CONFIG.plans.map((p) => `<div class="pl12-r" style="--c:${CONFIG.sports[p.sport].color}"><span class="pl12-ic">${I(CONFIG.sports[p.sport].icon, "xs")}</span><div class="grow"><b>${esc(p.name)}</b><small>${p.weeks} semanas \xB7 ${p.perWeek} treinos por semana</small></div>${I("lock", "xs")}</div>`).join("")}</div>
      <div class="sec"><h2>O que vem nos planos</h2></div><div class="list">${[
        ["calendar", "Semana montada", "Treinos certos para cada dia, do leve ao long\xE3o."],
        ["check", "Marca sozinho", "Treinou 80% da dist\xE2ncia do dia? J\xE1 conta."],
        ["trending", "Evolu\xE7\xE3o segura", "Volume sobe aos poucos para voc\xEA n\xE3o se machucar."],
      ]
        .map(
          ([i, t, d]) =>
            `<div class="row">${this.iconBox(i)}<div class="grow"><b>${t}</b><small>${d}</small></div></div>`,
        )
        .join("")}</div></main>`);
      }
      const a = Plans.today();
      let body = "";
      if (a) {
        const total = a.weeks.reduce((x, y) => x + y.length, 0),
          dn = Object.keys(a.P.done).length;
        body = `<section class="card plan-head" style="--c:${CONFIG.sports[a.def.sport].color}"><span class="eyebrow">Plano ativo</span><h2>${esc(a.def.name)}</h2><small>${a.weeks.length} semanas \xB7 ${a.def.perWeek} treinos por semana</small>${this.bar((dn / total) * 100)}<small class="num">${dn} de ${total} treinos conclu\xEDdos</small></section>
        <p class="muted small">Fa\xE7a os treinos com o esporte do plano. Quando voc\xEA completar pelo menos 80% da dist\xE2ncia de um treino da semana, ele \xE9 marcado sozinho.</p>
        ${a.weeks
          .map((wk, w) => {
            const done = wk.filter((_, i) => a.P.done[`${w}-${i}`]).length,
              cur = w === a.w;
            return `<details class="week-plan" ${cur ? "open" : ""}><summary><span class="tier-n num ${cur ? "cur" : done === wk.length ? "ok" : ""}">${w + 1}</span><div class="grow"><b>Semana ${w + 1}${cur ? " \xB7 atual" : ""}</b><small>${done}/${wk.length} treinos \xB7 ${Fmt.num(wk.reduce((x, y) => x + y.km, 0))} km</small></div>${I("chevronRight", "chev")}</summary>
          ${wk
            .map((s, i) => {
              const ok = a.P.done[`${w}-${i}`];
              return `<div class="row ${ok ? "done" : ""}">${ok ? `<div class="ibox ok">${I("check")}</div>` : this.iconBox(s.type === "Prova!" ? "trophy" : /Interv|Séries|Subidas/.test(s.type) ? "zap" : /Long|Contínuo/.test(s.type) ? "route" : "activity")}<div class="grow"><b>${esc(s.type)} \xB7 ${Fmt.num(s.km)} km</b><small>${esc(s.note)}</small></div></div>`;
            })
            .join("")}</details>`;
          })
          .join("")}
        <button class="btn danger ghost" data-act="planStop">Abandonar plano</button>`;
      } else
        body = `<p class="muted lead">Escolha um objetivo. O JustGo monta sua semana, acompanha os treinos e avisa quando \xE9 dia de long\xE3o.</p>
        <div class="list">${CONFIG.plans.map((p) => `<button class="row tap" data-act="planStart" data-v="${p.id}">${this.iconBox(p.id === "pswim" ? "swim" : p.sport === "ride" ? "bike" : "trophy", CONFIG.sports[p.sport].color)}<div class="grow"><b>${esc(p.name)}</b><small>${esc(p.desc)} ${p.weeks} semanas \xB7 ${p.perWeek}\xD7/semana</small></div>${I("chevronRight", "chev")}</button>`).join("")}</div>`;
      this.render(`${this.back("home", "Planos de treino")}<main class="screen">${body}</main>`);
    },
    stats() {
      const per = App.statsP || "week",
        spf = App.statsS || "all",
        now = new Date(),
        acts = Game.acts().filter((a) => spf === "all" || a.sport === spf);
      let from, labels, buckets, hi;
      if (per === "week")
        ((from = Game.weekStart(now)),
          (labels = WEEKDAYS),
          (buckets = Array(7).fill(0)),
          (hi = (now.getDay() + 6) % 7),
          acts.forEach((a) => {
            a.start >= from && (buckets[(new Date(a.start).getDay() + 6) % 7] += a.distance / 1e3);
          }));
      else if (per === "month") {
        from = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
        const n = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
        ((labels = Array.from({ length: n }, (_, i) => ((i + 1) % 5 === 0 || i === 0 ? String(i + 1) : ""))),
          (buckets = Array(n).fill(0)),
          (hi = now.getDate() - 1),
          acts.forEach((a) => {
            a.start >= from && (buckets[new Date(a.start).getDate() - 1] += a.distance / 1e3);
          }));
      } else
        ((from = new Date(now.getFullYear(), 0, 1).getTime()),
          (labels = MONTHS.map((m) => m[0].toUpperCase())),
          (buckets = Array(12).fill(0)),
          (hi = now.getMonth()),
          acts.forEach((a) => {
            a.start >= from && (buckets[new Date(a.start).getMonth()] += a.distance / 1e3);
          }));
      const inP = acts.filter((a) => a.start >= from),
        tot = {
          km: Game.km(inP),
          time: inP.reduce((s, a) => s + a.duration, 0),
          n: inP.length,
          elev: inP.reduce((s, a) => s + Geo.elevationGain(a.points), 0),
          kcal: inP.reduce((s, a) => s + Game.calories(a), 0),
        },
        ws = Game.weekStart(Date.now()),
        wk = Array(12).fill(0),
        pace = Array(12).fill(NaN),
        pd = Array(12).fill(0),
        pt = Array(12).fill(0);
      (acts.forEach((a) => {
        const i = 11 - Math.round((ws - Game.weekStart(a.start)) / 6048e5);
        i >= 0 &&
          i < 12 &&
          ((wk[i] += a.distance / 1e3), a.sport === "run" && ((pd[i] += a.distance), (pt[i] += a.duration)));
      }),
        pd.forEach((d, i) => {
          d && (pace[i] = pt[i] / (d / 1e3));
        }));
      const color = spf === "all" ? "var(--brand)" : CONFIG.sports[spf].color,
        bySport = Object.entries(CONFIG.sports).map(([k, s]) => {
          const l = Game.acts().filter((a) => a.sport === k && a.start >= from);
          return [k, s, Game.km(l), l.length];
        });
      this.render(`${this.back("home", "Estat\xEDsticas")}<main class="screen">
      ${this.tabsBar(
        [
          ["week", "Semana"],
          ["month", "M\xEAs"],
          ["year", "Ano"],
        ],
        per,
        "statsP",
      )}
      <div class="choice sport-filter">${[["all", "Todos"], ...Object.entries(CONFIG.sports).map(([k, s]) => [k, s.name])].map(([k, n]) => `<button class="pill-btn ${spf === k ? "on" : ""}" data-act="statsS" data-v="${k}">${n}</button>`).join("")}</div>
      <section class="card st-hero"><div class="st-hero-h"><div class="week-n"><b class="num">${Fmt.num(tot.km)}</b><span>km</span></div><span class="st-per">${per === "week" ? "nesta semana" : per === "month" ? "neste m\xEAs" : "neste ano"}</span></div>${this.st12Cmp(acts, per, from)}${this.bars(buckets, labels, { hi, color, fmt: (v) => (v >= 10 ? Math.round(v) : Fmt.num(v)) })}</section>
      <div class="stat-grid st3"><div style="--c:#1F6BFF"><span class="st-ic">${I("activity")}</span><span class="eyebrow">Atividades</span><b class="num">${tot.n}</b></div><div style="--c:#8B5CF6"><span class="st-ic">${I("timer")}</span><span class="eyebrow">Tempo</span><b class="num">${Fmt.time(tot.time)}</b></div><div style="--c:#12B886"><span class="st-ic">${I("mountain")}</span><span class="eyebrow">Eleva\xE7\xE3o</span><b class="num">${tot.elev} m</b></div><div style="--c:#FF7A1A"><span class="st-ic">${I("flame")}</span><span class="eyebrow">Calorias</span><b class="num">${tot.kcal.toLocaleString("pt-BR")}</b></div></div>
      ${spf === "all" ? `${this.sectionHead("Por esporte")}<div class="list">${(bySport.filter((x) => x[3]).length ? bySport.filter((x) => x[3]) : bySport.slice(0, 2)).map(([k, s, km, n]) => `<div class="row">${this.iconBox(SPORT_IC[k], s.color)}<div class="grow"><b>${s.name}</b><small>${n} atividade${n === 1 ? "" : "s"}</small></div><b class="num">${Fmt.num(km)} km</b></div>`).join("")}</div>` : ""}
      ${this.sectionHead("Evolu\xE7\xE3o \xB7 12 semanas")}<section class="card">${this.bars(
        wk,
        wk.map((_, i) => (i === 11 ? "atual" : i % 3 === 2 ? `-${11 - i}` : "")),
        { hi: 11, color },
      )}</section>
      ${pd.some((x) => x) && (spf === "all" || spf === "run") ? `${this.sectionHead("Ritmo m\xE9dio de corrida")}<section class="card"><canvas class="chart" id="cTrend"></canvas><small class="muted">Quanto mais alto, mais r\xE1pido.</small></section>` : ""}
      ${this.sectionHead("Recordes pessoais")}${this.recordsHtml()}
    </main>`);
      const xs = [],
        ys = [];
      (pace.forEach((v, i) => {
        isFinite(v) && (xs.push(i), ys.push(v));
      }),
        $("#cTrend") &&
          xs.length > 1 &&
          FX.chart($("#cTrend"), xs, ys, {
            color: CONFIG.sports.run.color,
            invert: !0,
            fmtY: (v) => Fmt.time(v),
            label: "min/km",
            xEnd: "esta semana",
            minRange: 30,
          }));
    },
    pfHero(acts, lv, L0, handle, city, medals, zones) {
      const P = Store.data.profile,
        km = Game.km(acts),
        streak = Game.streakDays(),
        r = 54,
        C = 2 * Math.PI * r,
        pct = Math.max(0.02, Math.min(1, lv.pct / 100)),
        ring = `<svg class="pf2-ring" viewBox="0 0 120 120"><circle cx="60" cy="60" r="${r}" class="bg"/><circle cx="60" cy="60" r="${r}" class="fg" stroke-dasharray="${(C * pct).toFixed(1)} ${C.toFixed(1)}"/></svg>`,
        now = new Date(),
        m0 = new Date(now.getFullYear(), now.getMonth(), 1).getTime(),
        month = acts.filter((a) => a.start >= m0),
        best5 = Object.values(Store.data.records || {}).find((x) => /5\s?k|5 km/i.test(x.label || "")),
        longest = acts.reduce((m, a) => (a.distance > (m ? m.distance : 0) ? a : m), null),
        hl = [
          [
            "flame",
            "#FF7A1A",
            streak,
            streak === 1 ? "dia seguido" : "dias seguidos",
            "Sequ\xEAncia",
            "go",
            "progress",
          ],
          [
            "calendar",
            "#1F6BFF",
            Fmt.num(Game.km(month), 1),
            `km em ${now.toLocaleDateString("pt-BR", { month: "long" })}`,
            "Este m\xEAs",
            "profTab",
            "stats",
          ],
          [
            "flag",
            "#8B5CF6",
            zones.length ? Zones.areaTxt(Zones.totalArea()) : "0",
            zones.length
              ? `${zones.length} \xE1rea${zones.length > 1 ? "s" : ""} dominada${zones.length > 1 ? "s" : ""}`
              : "feche um circuito",
            "Territ\xF3rio",
            "go",
            "mapa",
          ],
          best5
            ? ["trophy", "#F5B301", Fmt.time(best5.value), "melhor 5K", "Recorde", "profTab", "achievements"]
            : longest
              ? [
                  "trophy",
                  "#F5B301",
                  Fmt.km(longest.distance),
                  "km no maior treino",
                  "Recorde",
                  "profTab",
                  "achievements",
                ]
              : null,
          [
            "medal",
            "#12B886",
            medals,
            `de ${CONFIG.medals.length} medalhas`,
            "Conquistas",
            "profTab",
            "achievements",
          ],
        ].filter(Boolean);
      return `<section class="pf2">
      <div class="pf2-cover"><div class="pf2-top"><button class="pf2-ib" data-act="shareProfile" aria-label="Compartilhar perfil">${I("share")}</button><button class="pf2-ib" data-act="go" data-v="settings" aria-label="Configura\xE7\xF5es">${I("settings")}</button></div></div>
      <div class="pf2-main">
        <button class="pf2-ava" data-act="myPhoto" aria-label="Foto de perfil">${ring}${this.avatar("xl")}<span class="pf2-lv num">${lv.l}</span></button><input type="file" id="photoIn" accept="image/*" hidden>
        <h1>${esc(P.name || "Atleta")}${UI.vb(Cloud.user && Cloud.user.id, Cloud.me && Cloud.me.username)}</h1>
        <p class="pf2-meta">${[handle, city ? `${I("mapPin", "xs")} ${esc(city)}` : ""].filter(Boolean).join("<i>\xB7</i>")}</p>
        ${Pref("bio") ? `<p class="pf2-bio">${esc(Pref("bio"))}</p>` : `<button class="pf2-addbio" data-act="editProfile">${I("plus", "xs")} Adicionar bio</button>`}
        <div class="pf2-chips"><span class="pf2-chip" style="--c:${L0.color}">${I("crown", "xs")} Liga ${L0.name}</span><span class="pf2-chip" style="--c:#1F6BFF">${I("zap", "xs")} ${Game.title(lv.l)}</span>${Pro.on() ? '<span class="pro-badge">PRO</span>' : ""}</div>
        <div class="pf2-stats">
          <button data-act="profTab" data-v="activities"><b class="num">${acts.length}</b><small>Treinos</small></button>
          <button data-act="profTab" data-v="stats"><b class="num">${Fmt.num(km, km < 100 ? 1 : 0)}</b><small>Km totais</small></button>
          ${Cloud.loggedIn() ? '<button data-act="followList" data-v="followers"><b class="num" id="pfFollowers">\u2013</b><small>Seguidores</small></button><button data-act="followList" data-v="following"><b class="num" id="pfFollowing">\u2013</b><small>Seguindo</small></button>' : `<div><b class="num">${zones.length}</b><small>\xC1reas</small></div><div><b class="num">${medals}</b><small>Medalhas</small></div>`}
        </div>
        <div class="pf2-xp"><div><b>N\xEDvel ${lv.l}</b><small class="num">${lv.txt}</small></div>${this.bar(lv.pct, "brand")}</div>
        <div class="pf2-btns"><button class="btn primary" data-act="editProfile">${I("edit", "xs")} Editar perfil</button><button class="btn ghost" data-act="go" data-v="atleta">${I("user", "xs")} Seu atleta</button></div>
        ${UI.quickProgress ? UI.quickProgress() : ""}
      </div>
    </section>
    <div class="pf2-hl">${hl.map(([ic, col, big, sub, lab, act, v]) => `<button class="hl-card" style="--c:${col}" data-act="${act}" data-v="${v}"><span class="hl-ic">${I(ic)}</span><small>${lab}</small><b class="num">${big}</b><span class="hl-sub">${sub}</span></button>`).join("")}</div>`;
    },
    pfMonthHead(m, list) {
      const km = Game.km(list),
        t = list.reduce((s, a) => s + (a.duration || 0), 0);
      return `<div class="pf-mh"><h4>${m}</h4><span>${list.length} treino${list.length > 1 ? "s" : ""} \xB7 ${Fmt.num(km, 1)} km \xB7 ${Fmt.time(t)}</span></div>`;
    },
    pfMonthCompare(acts) {
      const now = new Date(),
        m0 = new Date(now.getFullYear(), now.getMonth(), 1).getTime(),
        p0 = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime(),
        day = now.getDate(),
        pEnd = p0 + (m0 - p0) * Math.min(1, day / new Date(now.getFullYear(), now.getMonth(), 0).getDate()),
        cur = acts.filter((a) => a.start >= m0),
        prev = acts.filter((a) => a.start >= p0 && a.start < pEnd),
        E = (L2) =>
          L2.reduce((s, a) => s + (Geo.elevation && a.points, 0) + ((a.stats && a.stats.elev) || 0), 0),
        cells = [
          ["Dist\xE2ncia", Game.km(cur), Game.km(prev), (v) => Fmt.num(v, 1), "km"],
          [
            "Tempo",
            cur.reduce((s, a) => s + a.duration, 0),
            prev.reduce((s, a) => s + a.duration, 0),
            (v) => Fmt.time(v),
            "",
          ],
          ["Treinos", cur.length, prev.length, (v) => v, ""],
          [
            "Calorias",
            cur.reduce((s, a) => s + Game.calories(a), 0),
            prev.reduce((s, a) => s + Game.calories(a), 0),
            (v) => Fmt.num(v, 0),
            "kcal",
          ],
        ],
        mn = now.toLocaleDateString("pt-BR", { month: "long" });
      return `<section class="mc-card"><div class="mc-h"><div><span class="eyebrow">Este m\xEAs</span><b>${mn[0].toUpperCase() + mn.slice(1)}</b></div><small>comparado ao mesmo per\xEDodo do m\xEAs passado</small></div>
      <div class="mc-grid">${cells
        .map(([l, c, p, f, u]) => {
          const d = p ? Math.round(((c - p) / p) * 100) : c ? 100 : 0;
          return `<div><span>${l}</span><b class="num">${f(c)}${u ? `<small> ${u}</small>` : ""}</b><em class="${d > 0 ? "up" : d < 0 ? "down" : ""}">${d > 0 ? "\u25B2" : d < 0 ? "\u25BC" : "\u2022"} ${d === 0 && !c ? "sem treinos" : Math.abs(d) + "%"}</em></div>`;
        })
        .join("")}</div></section>`;
    },
    pfHeat(acts) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const start = new Date(today.getTime() - ((today.getDay() + 6) % 7) * 864e5 - 15 * 7 * 864e5),
        km = {};
      acts.forEach((a) => {
        const k = new Date(a.start);
        (k.setHours(0, 0, 0, 0), (km[k.getTime()] = (km[k.getTime()] || 0) + a.distance / 1e3));
      });
      let cols = "",
        active = 0,
        months = "";
      for (let w = 0; w < 16; w++) {
        let col = "";
        const d0 = new Date(start.getTime() + w * 7 * 864e5);
        d0.getDate() <= 7 &&
          (months += `<span style="grid-column:${w + 1}">${d0.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}</span>`);
        for (let d = 0; d < 7; d++) {
          const t = start.getTime() + (w * 7 + d) * 864e5,
            v = km[t] || 0,
            fut = t > today.getTime();
          v && active++;
          const lvl = v === 0 ? 0 : v < 3 ? 1 : v < 6 ? 2 : v < 12 ? 3 : 4;
          col += `<i class="h${lvl} ${fut ? "fut" : ""} ${t === today.getTime() ? "today" : ""}" title="${new Date(t).toLocaleDateString("pt-BR")}${v ? " \xB7 " + Fmt.num(v, 1) + " km" : ""}"></i>`;
        }
        cols += `<div class="hm-col">${col}</div>`;
      }
      return `<section class="hm-card"><div class="hm-top"><b class="num">${active}</b><span>dias ativos</span><small>${Game.streakDays()} dias de sequ\xEAncia agora</small></div>
      <div class="hm-wrap"><div class="hm-days"><span>S</span><span></span><span>Q</span><span></span><span>S</span><span></span><span>D</span></div><div class="hm"><div class="hm-months">${months}</div><div class="hm-grid">${cols}</div></div></div>
      <div class="hm-leg"><span>Menos</span><i class="h0"></i><i class="h1"></i><i class="h2"></i><i class="h3"></i><i class="h4"></i><span>Mais</span></div></section>`;
    },
    pfBests(acts) {
      const by = (sp) => acts.filter((a) => a.sport === sp),
        long = (L2) => L2.reduce((m, a) => (a.distance > (m ? m.distance : 0) ? a : m), null),
        fast = (L2) =>
          L2.filter((a) => a.distance >= 1e3 && a.duration).reduce(
            (m, a) => (a.distance / a.duration > (m ? m.distance / m.duration : 0) ? a : m),
            null,
          ),
        items = [],
        r = long(by("run")),
        rf = fast(by("run")),
        b = long(by("ride")),
        bf = fast(by("ride"));
      (r && items.push(["run", "Corrida mais longa", `${Fmt.km(r.distance)} km`, r]),
        rf &&
          items.push([
            "run",
            "Ritmo mais r\xE1pido",
            `${Fmt.pace("run", rf.distance / rf.duration)} /km`,
            rf,
          ]),
        b && items.push(["ride", "Pedal mais longo", `${Fmt.km(b.distance)} km`, b]),
        bf &&
          items.push([
            "ride",
            "Maior velocidade m\xE9dia",
            `${Fmt.pace("ride", bf.distance / bf.duration)} km/h`,
            bf,
          ]));
      const top = acts.reduce(
        (m, a) => (((a.stats && a.stats.elev) || 0) > ((m && m.stats && m.stats.elev) || 0) ? a : m),
        null,
      );
      return (
        top &&
          top.stats &&
          top.stats.elev >= 20 &&
          items.push([top.sport, "Mais subida num treino", `${top.stats.elev} m`, top]),
        items.length
          ? `<div class="best-grid">${items
              .map(([sp, l, v, a]) => {
                const c = (CONFIG.sports[sp] || {}).color || "#1F6BFF";
                return `<button class="best tap" data-act="detail" data-v="${a.id}" style="--c:${c}"><span class="best-ic">${I((CONFIG.sports[sp] || {}).icon || "activity")}</span><small>${l}</small><b class="num">${v}</b><span class="best-d">${Fmt.date(a.start)}</span></button>`;
              })
              .join("")}</div>`
          : '<p class="muted small">Suas melhores marcas aparecem aqui depois dos primeiros treinos.</p>'
      );
    },
    recordsHtml() {
      const recs = Object.values(Store.data.records);
      return `<section class="card kvl">${recs.length ? recs.map((r) => `<div><span>${esc(r.label)}</span><b class="num">${r.fmt === "dist" ? Fmt.km(r.value) + " km" : Fmt.time(r.value)}</b></div>`).join("") : '<p class="muted">Seus recordes aparecem aqui depois do primeiro treino.</p>'}</section>`;
    },
    gear() {
      const sec = (type, title) => {
        const L0 = Gear.list(type);
        return `${this.sectionHead(title, ["Adicionar", type, "gearAdd"])}${
          L0.length
            ? `<div class="list">${L0.map((g) => {
                const st = Gear.status(g);
                return `<div class="row gear ${g.retired ? "retired" : ""}">${this.iconBox(type === "shoe" ? "shoe" : "bike", st.level === "bad" ? "var(--bad)" : st.level === "warn" ? "var(--warn)" : "")}
        <div class="grow"><div class="row-t"><b>${esc(g.name)}</b>${g.retired ? '<span class="badge">Aposentado</span>' : g.isDefault ? '<span class="badge">Padr\xE3o</span>' : ""}</div>
        <div class="bar ${st.level}"><span style="width:${st.pct}%"></span></div><small class="num">${Fmt.num(st.km)} km${type === "shoe" ? ` de ~${st.lim.max} km` : ""}${st.level === "bad" && type === "shoe" ? " \xB7 hora de trocar" : st.level === "warn" && type === "shoe" ? " \xB7 perto do limite" : ""}</small>
        <div class="rr-act">${!g.retired && !g.isDefault ? `<button class="chip-btn sm" data-act="gearDefault" data-v="${g.id}">Tornar padr\xE3o</button>` : ""}<button class="chip-btn sm" data-act="gearRetire" data-v="${g.id}">${g.retired ? "Reativar" : "Aposentar"}</button></div></div></div>`;
              }).join("")}</div>`
            : `<div class="row soon-row">${this.iconBox(type === "shoe" ? "shoe" : "bike")}<div class="grow"><b>Nenhum${type === "shoe" ? " t\xEAnis" : "a bike"}</b><small>${type === "shoe" ? "O app avisa quando o t\xEAnis passar de 600 km." : "Acompanhe a quilometragem para revis\xF5es."}</small></div></div>`
        }`;
      };
      this.render(
        `${this.back("profile", "Equipamentos")}<main class="screen">${sec("shoe", "T\xEAnis")}${sec("bike", "Bikes")}<p class="muted small">O equipamento padr\xE3o \xE9 ligado sozinho a cada treino. Voc\xEA pode trocar no resumo da atividade.</p></main>`,
      );
    },
    profile() {
      const D = Store.data,
        P = D.profile,
        acts = Game.acts(),
        lv = this.levelLine(),
        L0 = Game.league(Game.monthXp()),
        tab = ["activities", "stats", "achievements", "more"].includes(App.sub.profile)
          ? App.sub.profile
          : "activities",
        city = (Cloud.me && Cloud.me.city) || Pref("city"),
        handle = Cloud.me && Cloud.me.username ? "@" + esc(Cloud.me.username) : "",
        medals = Object.keys(D.medals).length,
        zones = Zones.mine(),
        row = (act, v, ic, t, sub, right = "") =>
          `<button class="row tap" data-act="${act}" data-v="${v}">${this.iconBox(ic)}<div class="grow"><b>${t}</b>${sub ? `<small>${sub}</small>` : ""}</div>${right}${I("chevronRight", "chev")}</button>`;
      let body = "";
      if (tab === "activities") {
        const list = [...D.activities].sort((x, y) => y.start - x.start),
          name = esc(P.name);
        let lastM = "";
        body = list.length
          ? list
              .slice(0, 20)
              .map((x) => {
                const m = new Date(x.start).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }),
                  h =
                    m !== lastM
                      ? this.pfMonthHead(
                          m,
                          list.filter(
                            (y) =>
                              new Date(y.start).toLocaleDateString("pt-BR", {
                                month: "long",
                                year: "numeric",
                              }) === m,
                          ),
                        )
                      : "";
                return ((lastM = m), h + this.postCard(x, name));
              })
              .join("") +
            (list.length > 20
              ? `<button class="btn ghost" data-act="go" data-v="history">Ver todas as ${list.length} atividades</button>`
              : "")
          : `<div class="empty">${I("activity")}<h3>Nenhuma atividade ainda</h3><p>Seus treinos aparecem aqui.</p><button class="btn primary" data-act="go" data-v="record">Come\xE7ar um treino</button></div>`;
      } else if (tab === "achievements") {
        const pred = Game.predictions();
        body = `<section class="card ach-sum"><div class="row-t"><div><span class="eyebrow">Medalhas</span><b class="display">${medals}<span>/${CONFIG.medals.length}</span></b></div><small>${Math.round((medals / CONFIG.medals.length) * 100)}% conquistadas</small></div>${this.bar((medals / CONFIG.medals.length) * 100, "brand")}</section>
        <div class="medal-grid">${CONFIG.medals
          .map((m) => {
            const on = D.medals[m.id];
            return `<div class="medal-tile ${on ? "on" : ""}" title="${esc(m.desc)}"><div class="hex">${I(on ? m.icon : "lock")}</div><b>${esc(m.name)}</b><small>${on ? new Date(on).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }) : esc(m.desc)}</small></div>`;
          })
          .join("")}</div>
        ${this.sectionHead("Recordes pessoais")}${this.recordsHtml()}
        ${this.sectionHead("Previs\xE3o de prova")}
        ${Game.has("racePredict") ? `<section class="card">${pred ? `<div class="kv four">${pred.map((x) => `<div><span class="eyebrow">${x.n}</span><b class="num">${Fmt.time(x.t)}</b></div>`).join("")}</div><small class="muted">Estimativa pela f\xF3rmula de Riegel, com base no seu melhor tempo de corrida.</small>` : '<p class="muted">Corra pelo menos 1 km para gerar a previs\xE3o.</p>'}</section>` : this.lockedBox("racePredict", '<div class="fake-field"><span>5K</span><b>25:10</b><span>10K</span><b>52:30</b></div>')}`;
      } else {
        const y0 = new Date(new Date().getFullYear(), 0, 1).getTime(),
          yr = acts.filter((x) => x.start >= y0),
          ws = Game.weekStart(Date.now()),
          wk = Array(8).fill(0);
        acts.forEach((x) => {
          const i = 7 - Math.round((ws - Game.weekStart(x.start)) / 6048e5);
          i >= 0 && i < 8 && (wk[i] += x.distance / 1e3);
        });
        const avg = wk.reduce((x, y) => x + y, 0) / 8,
          daily = Game.dailyMissions(Date.now()),
          dDone = daily.filter((m) => D.missionsDone[Game.mKey("d", m, Date.now())]).length,
          un = CONFIG.unlocks.filter((u) => Game.has(u.id)).length;
        body = `${this.pfMonthCompare(acts)}${this.sectionHead("Const\xE2ncia <em>\xFAltimas 16 semanas</em>")}${this.pfHeat(acts)}${this.sectionHead("Melhores marcas")}${this.pfBests(acts)}
        ${this.sectionHead(`Este ano <em>${new Date().getFullYear()}</em>`)}
        <div class="stat-grid"><div><span class="eyebrow">Dist\xE2ncia</span><b class="num">${Fmt.num(Game.km(yr), 1)} <small>km</small></b></div><div><span class="eyebrow">Tempo</span><b class="num">${Fmt.time(yr.reduce((x, a) => x + a.duration, 0))}</b></div><div><span class="eyebrow">Treinos</span><b class="num">${yr.length}</b></div><div><span class="eyebrow">Eleva\xE7\xE3o</span><b class="num">${yr.reduce((x, a) => x + Geo.elevationGain(a.points), 0)} <small>m</small></b></div></div>
        <section class="card tap" data-act="go" data-v="stats"><div class="row-t"><div><span class="eyebrow">\xDAltimas 8 semanas</span><div class="week-n"><b class="num">${Fmt.num(wk.reduce((x, y) => x + y, 0))}</b><span>km</span></div></div><small class="num">m\xE9dia ${Fmt.num(avg)} km/sem</small></div>${this.bars(
          wk,
          wk.map((_, i) => (i === 7 ? "atual" : "")),
          { hi: 7 },
        )}</section>
        <div class="sport-cards">${Object.entries(CONFIG.sports)
          .map(([k, sp]) => [k, sp, Game.km(acts.filter((x) => x.sport === k))])
          .sort((a, b) => b[2] - a[2] || (P.sports || []).includes(b[0]) - (P.sports || []).includes(a[0]))
          .slice(0, 3)
          .map(([k, sp]) => {
            const l = acts.filter((x) => x.sport === k),
              km = Game.km(l);
            return `<div class="sport-card" style="--c:${sp.color}"><div class="sc-ic">${I(SPORT_IC[k])}</div><b class="num">${Fmt.num(km, km >= 100 ? 0 : 1)}<span> km</span></b><small>${sp.name} \xB7 ${l.length} treino${l.length === 1 ? "" : "s"}</small></div>`;
          })
          .join("")}</div>
        <button class="pro-entry ${Pro.on() ? "on" : ""}" data-act="go" data-v="pro"><span class="pro-badge">PRO</span><div class="grow"><b>Modo profissional</b><small>${Pro.on() ? "Ativado \xB7 estat\xEDsticas detalhadas em cada treino" : "Calorias exatas, velocidade m\xE1xima, pot\xEAncia e mais"}</small></div><span class="pro-state">${Pro.on() ? "Ativo" : "Ativar"}</span></button>
        ${this.retroCard()}
        <button class="terr-card" data-act="go" data-v="mapa"><div class="tc-ic">${I("flag")}</div><div class="grow"><span class="eyebrow">Territ\xF3rio</span><b>${zones.length ? `${zones.length} \xE1rea${zones.length > 1 ? "s" : ""} \xB7 ${Zones.areaTxt(Zones.totalArea())}` : "Nenhuma \xE1rea ainda"}</b><small>${zones.length ? "Veja e defenda no mapa" : "Feche um circuito correndo para conquistar"}</small></div>${I("chevronRight", "chev")}</button>
`;
      }
      if (tab === "more") {
        const daily = Game.dailyMissions(Date.now()),
          dDone = daily.filter((m) => D.missionsDone[Game.mKey("d", m, Date.now())]).length,
          un = CONFIG.unlocks.filter((u) => Game.has(u.id)).length;
        body = `        ${this.sectionHead("Progresso")}
        <div class="list">
          ${row("sub", "progress:missions", "target", "Miss\xF5es", `Hoje: ${dDone} de ${daily.length} conclu\xEDdas`)}
          ${row("sub", "progress:tree", "unlock", "Desbloqueios", `${un} de ${CONFIG.unlocks.length} fun\xE7\xF5es liberadas`)}
          ${row("sub", "progress:season", "crown", "Temporada", `Liga ${L0.name} \xB7 ${Game.monthXp()} XP no m\xEAs`)}
          ${row("sub", "progress:shop", "bag", "Loja", `${D.coins} moedas`)}
        </div>
        ${this.sectionHead("Treino")}
        <div class="list">
          ${row("go", "history", "activity", "Todas as atividades", `${acts.length} no total`)}
          ${row("go", "stats", "barChart", "Estat\xEDsticas", "Semana, m\xEAs, ano e evolu\xE7\xE3o")}
          ${row("go", "plans", "clipboard", "Planos de treino", Plans.today() ? "Plano ativo" : "Escolha um objetivo")}
          ${row("go", "gear", "shoe", "Equipamentos", "T\xEAnis e bikes")}
          ${row("go", "safety", "shield", "Seguran\xE7a e privacidade", "Zona de privacidade e contato de confian\xE7a")}
        </div>
        ${this.sectionHead("Conta e app")}
        <div class="list">
          ${row("go", "atleta", "user", "Seu atleta", Avatar.on() ? `${Avatar.stage().name} \xB7 poder ${Avatar.stats().pow}` : "Crie um personagem que evolui com seus treinos (opcional)")}
          ${row("editProfile", "", "user", "Editar perfil", "Nome, foto, cidade, bio e peso")}
          ${row("go", "settings", "settings", "Configura\xE7\xF5es", "Tema, unidades, voz, mapa, backup e atualiza\xE7\xF5es")}
          ${row("go", "account", "cloud", "Conta e sincroniza\xE7\xE3o", Cloud.loggedIn() ? "Conectado" : "Entrar ou criar conta")}
        </div>`;
      }
      (this.render(`<main class="screen profile pf2-screen">
      ${this.pfHero(acts, lv, L0, handle, city, medals, zones)}
      ${Cloud.configured() && !Cloud.loggedIn() ? `<button class="cta login" data-act="go" data-v="account"><div class="cta-ic">${I("user")}</div><div class="grow"><b>Entrar ou criar conta</b><small>Salve na nuvem, siga amigos e dispute o mapa</small></div>${I("chevronRight", "chev")}</button>` : ""}
      ${this.tabsBar(
        [
          ["activities", "Atividades"],
          ["stats", "Vis\xE3o geral"],
          ["achievements", "Conquistas"],
          ["more", "Ajustes"],
        ],
        tab,
        "profTab",
      )}
      ${body}
    </main>`),
        Cloud.loggedIn() &&
          Cloud.followCounts(Cloud.user.id)
            .then((c) => {
              const a = $("#pfFollowers"),
                b = $("#pfFollowing");
              (a && (a.textContent = c.followers), b && (b.textContent = c.following));
              const f = $("#pfFriends");
              f && (f.textContent = c.friends);
            })
            .catch(() => {}));
    },
    settings() {
      const D = Store.data,
        P = D.profile,
        SWI = {
          autoPause: ["pause", "#F59E0B"],
          voice: ["mic", "#1F6BFF"],
          countdown: ["timer", "#8B5CF6"],
          keepAwake: ["sun", "#F97316"],
          sounds: ["bell", "#EC4899"],
          spotsOn: ["mapPin", "#EF4444"],
          haptics: ["zap", "#14B8A6"],
        },
        swi = (k) => (SWI[k] ? this.iconBox(SWI[k][0], SWI[k][1]) : ""),
        sw = (k, t, sub, lock) =>
          lock && !Game.has(lock)
            ? `<div class="cfg-row is-locked" data-act="sub" data-v="progress:tree">${swi(k)}<div class="grow"><b>${t}</b><small>${I("lock", "xs")} Desbloqueie: ${esc(Game.reqText(Game.unlock(lock).req))}</small></div></div>`
            : `<label class="cfg-row">${swi(k)}<div class="grow"><b>${t}</b>${sub ? `<small>${sub}</small>` : ""}</div><span class="switch"><input type="checkbox" data-pref="${k}" ${Pref(k) ? "checked" : ""}><i></i></span></label>`,
        link = (v, ic, t, sub, act = "go") =>
          `<button class="cfg-row tap" data-act="${act}" data-v="${v}">${this.iconBox(ic)}<div class="grow"><b>${t}</b>${sub ? `<small>${sub}</small>` : ""}</div>${I("chevronRight", "chev")}</button>`,
        seg = (k, opts) =>
          `<div class="seg pref-seg">${opts.map(([v, n]) => `<button class="${(Pref(k) || "") === v ? "on" : ""}" data-act="setPref" data-v="${k}:${v}">${n}</button>`).join("")}</div>`,
        acc = Cloud.loggedIn()
          ? Cloud.me && Cloud.me.username
            ? "@" + esc(Cloud.me.username)
            : "Conta conectada"
          : Cloud.configured()
            ? "N\xE3o conectado"
            : "Nuvem desativada";
      this.render(`${this.back("profile", "Configura\xE7\xF5es")}<main class="screen settings">
      <h3 class="group">Conta</h3>
      <div class="list cfg-list">
        <button class="cfg-row tap" data-act="editProfile">${this.avatar("sm")}<div class="grow"><b>${esc(P.name)}</b><small>Nome, cidade, bio, peso e esportes</small></div>${I("chevronRight", "chev")}</button>
        <div class="cfg-row">${this.iconBox("camera")}<div class="grow"><b>Foto de perfil</b><small>${P.photo ? "Aparece no Social, nos clubes e nos coment\xE1rios" : "Coloque uma foto para seus amigos te reconhecerem"}</small></div><button class="chip-btn sm" data-act="photoPick">${P.photo ? "Trocar" : "Escolher"}</button>${P.photo ? '<button class="chip-btn sm ghost-btn" data-act="photoRemove">Remover</button>' : ""}<input type="file" id="photoIn" accept="image/*" hidden></div>
        ${link("account", "cloud", "Conta e sincroniza\xE7\xE3o", acc)}
      </div>

      <h3 class="group">Treino</h3>
      <div class="list cfg-list">
        ${sw("autoPause", "Pausa autom\xE1tica", "Pausa o cron\xF4metro quando voc\xEA para", "autopause")}
        ${sw("voice", "Assistente de voz", "Fala dist\xE2ncia, tempo e ritmo a cada km. Vem desligado.")}
        ${sw("countdown", "Contagem regressiva", "3, 2, 1 antes de come\xE7ar a gravar")}
        ${sw("keepAwake", "Manter tela acesa", "Durante o treino")}
        <div class="cfg-row col-row"><div class="grow"><b>Esporte ao abrir o Gravar</b></div>${seg("defaultSport", [["", "\xDAltimo"], ...Object.entries(CONFIG.sports).map(([k, s]) => [k, s.name])])}</div>
      </div>

      ${
        Native.on
          ? `<h3 class="group">Notifica\xE7\xF5es</h3>
      <div class="list cfg-list">
        ${sw("notifSocial", "Seguidores, curtidas e coment\xE1rios", "Avisa quando algu\xE9m interage com voc\xEA")}
        ${sw("notifRemind", "Lembrete para treinar", "Um por dia, s\xF3 se voc\xEA ainda n\xE3o treinou")}
        ${
          Pref("notifRemind") !== !1
            ? `<div class="cfg-row col-row"><div class="grow"><b>Hor\xE1rio do lembrete</b></div>${seg(
                "notifHour",
                [
                  ["7", "Manh\xE3"],
                  ["12", "Almo\xE7o"],
                  ["18", "Fim da tarde"],
                  ["20", "Noite"],
                ],
              )}</div>`
            : ""
        }
        <button class="cfg-row tap" data-act="notifTest">${this.iconBox("bell")}<div class="grow"><b>Testar notifica\xE7\xE3o</b><small>Durante o treino, dist\xE2ncia, tempo e ritmo aparecem na tela de bloqueio</small></div>${I("chevronRight", "chev")}</button>
      </div>`
          : ""
      }

      <h3 class="group">Metas</h3>
      <div class="list cfg-list">
        <div class="cfg-row"><div class="grow"><b>Meta semanal</b><small>Aparece no In\xEDcio</small></div><div class="num-in"><input type="number" min="1" inputmode="numeric" data-set="goalWeek" value="${P.goalWeek}"><span>km</span></div></div>
        <div class="cfg-row"><div class="grow"><b>Meta mensal</b>${Game.has("goals") ? "" : `<small>${I("lock", "xs")} acompanhamento libera com Metas personalizadas</small>`}</div><div class="num-in"><input type="number" min="1" inputmode="numeric" data-set="goalMonth" value="${P.goalMonth}"><span>km</span></div></div>
      </div>

      <h3 class="group">Apar\xEAncia</h3>
      <div class="list cfg-list">
        <div class="cfg-row col-row"><div class="grow"><b>Tema</b><small>${D.equipped.theme ? "Um tema da Loja est\xE1 ativo" : "Escolha como o app aparece"}</small></div>${seg(
          "theme",
          [
            ["dark", "Escuro"],
            ["light", "Claro"],
            ["auto", "Autom\xE1tico"],
          ],
        )}</div>
        <div class="cfg-row col-row"><div class="grow"><b>Estilo dos mapas</b></div>${seg("mapStyle", [
          ["color", "Colorido"],
          ["dark", "Escuro"],
        ])}</div>
        ${link("progress:shop", "bag", "Loja de visuais", "Cores do tra\xE7ado, molduras, temas", "sub")}
      </div>

      <h3 class="group">Sons e vibra\xE7\xE3o</h3>
      <div class="list cfg-list">
        ${sw("sounds", "Sons", "Conquistas, desbloqueios e alertas de treino")}
        ${sw("spotsOn", "Aparecer nos pontos do mapa", "Ao chegar perto de um lugar famoso, seus amigos veem voc\xEA l\xE1; os outros s\xF3 veem a quantidade de pessoas")}
        ${sw("haptics", "Vibra\xE7\xE3o", "A cada km e nos alertas")}
      </div>

      <h3 class="group">Privacidade e seguran\xE7a</h3>
      <div class="list cfg-list">
        ${link("safety", "shield", "Zona de privacidade", D.privacy.zone ? "Ativa" : "Desativada")}
        ${link("safety", "signal", "Contato de confian\xE7a", D.trusted.name ? esc(D.trusted.name) : "N\xE3o definido")}
      </div>

      <h3 class="group">Dados</h3>
      <div class="list cfg-list">
        ${link("", "download", "Exportar backup", "Salva todos os seus dados em um arquivo", "backup")}
        <label class="cfg-row tap">${this.iconBox("upload")}<div class="grow"><b>Restaurar backup</b><small>Carrega um arquivo exportado antes</small></div>${I("chevronRight", "chev")}<input type="file" id="backupIn" accept=".json,application/json" hidden></label>
        <button class="cfg-row tap danger" data-act="reset">${this.iconBox("trash", "var(--bad)")}<div class="grow"><b>Apagar todos os dados</b><small>Remove treinos, XP e desbloqueios deste aparelho</small></div></button>
      </div>

      <h3 class="group">Atualiza\xE7\xF5es</h3>
      <div class="list cfg-list">
        <button class="cfg-row tap" data-act="checkUpdate">${this.iconBox("refresh")}<div class="grow"><b>Procurar atualiza\xE7\xE3o</b><small id="verInfo">Vers\xE3o ${CONFIG.version}${Native.on ? " \xB7 app Android" : ""}</small></div>${I("chevronRight", "chev")}</button>
      </div>

      <div class="about" data-ver="1">${MARK("lg")}<b>Just<span>Go</span></b><small>Vers\xE3o ${CONFIG.version}${Native.on ? " \xB7 app Android" : ""}</small><small>Mapas \xA9 OpenFreeMap \xB7 OpenMapTiles \xB7 OpenStreetMap</small></div>
    </main>`);
    },
    async verInfo() {
      if (!Native.on) return;
      const v = await Native.call("version"),
        el = $("#verInfo");
      el &&
        (el.textContent = v
          ? `Vers\xE3o ${CONFIG.version} \xB7 instalador ${v.native}${v.ready ? " \xB7 atualiza\xE7\xE3o pronta" : ""}`
          : `Vers\xE3o ${CONFIG.version} \xB7 instalador antigo: baixe o APK novo`);
    },
    safety() {
      const P = Store.data.privacy,
        T = Store.data.trusted;
      this
        .render(`${this.back(App.from === "settings" ? "settings" : "profile", "Seguran\xE7a e privacidade")}<main class="screen">
      ${this.sectionHead("Zona de privacidade")}
      <section class="card form">
        <label class="switch"><input type="checkbox" id="privZone" ${P.zone ? "checked" : ""}><i></i><span>Esconder a \xE1rea da minha casa<small>Some dos mapas p\xFAblicos, do feed e do card compartilhado</small></span></label>
        <div class="priv-loc">${I("mapPin")}<span>${P.lat != null ? `Casa marcada (${P.lat.toFixed(3)}, ${P.lng.toFixed(3)})` : "Casa ainda n\xE3o marcada"}</span></div>
        <div class="row2"><button class="btn ghost" data-act="privHome" data-v="gps">${I("nav")}Usar minha posi\xE7\xE3o</button><button class="btn ghost" data-act="privHome" data-v="last">${I("flag")}In\xEDcio do \xFAltimo treino</button></div>
        <div class="field"><span>Raio escondido</span><div class="choice">${[150, 250, 500, 1e3].map((r) => `<label class="opt"><input type="radio" name="privR" value="${r}" ${P.radius === r ? "checked" : ""}><span>${r < 1e3 ? r + " m" : "1 km"}</span></label>`).join("")}</div></div>
        <label class="switch"><input type="checkbox" id="privEnds" ${P.trimEnds ? "checked" : ""}><i></i><span>Cortar 200 m do in\xEDcio e do fim<small>Prote\xE7\xE3o extra em todos os treinos p\xFAblicos</small></span></label>
      </section>
      ${this.sectionHead("Contato de confian\xE7a")}
      <section class="card form">
        <p class="muted small">Durante o treino, o bot\xE3o ${I("signal", "xs")} envia sua localiza\xE7\xE3o para este contato. Com a conta conectada, ele acompanha em tempo real por um link.</p>
        <label class="field"><span>Nome</span><input data-trust="name" value="${esc(T.name)}" placeholder="Ex.: M\xE3e"></label>
        <label class="field"><span>WhatsApp (com DDD)</span><input data-trust="phone" type="tel" inputmode="tel" value="${esc(T.phone)}" placeholder="27 99999-0000"></label>
      </section>
      ${this.sectionHead("Antitrapa\xE7a")}
      <section class="card kvl">${Object.values(CONFIG.sports)
        .map(
          (s) =>
            `<div><span>${s.name}: limite de velocidade m\xE9dia</span><b class="num">${s.maxKmh} km/h</b></div>`,
        )
        .join(
          "",
        )}<div><span>Trechos em velocidade de ve\xEDculo</span><b>&gt; 25% = n\xE3o conta</b></div></section>
    </main>`);
    },
  };
