const Explore = {
  DLAT: 18e-5,
  CLASSES: [
    "trunk",
    "primary",
    "secondary",
    "tertiary",
    "minor",
    "path",
    "pedestrian",
    "living_street",
    "track",
  ],
  _grid: null,
  _sig: "",
  dlng(lat) {
    return this.DLAT / Math.cos((lat * Math.PI) / 180);
  },
  key(lat, lng, dl) {
    return Math.floor(lat / this.DLAT) + ":" + Math.floor(lng / dl);
  },
  grid(lat0) {
    const A = Store.data.activities.filter(
        (a) => a.points && a.points.length > 1 && a.sport !== "swim" && !a.flagged,
      ),
      sig = A.length + ":" + (A[A.length - 1] ? A[A.length - 1].id : "");
    if (this._grid && this._sig === sig) return this._grid;
    const G = new Set(),
      dl = this.dlng(lat0),
      mark = (la, ln) => {
        const y = Math.floor(la / this.DLAT),
          x = Math.floor(ln / dl);
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) G.add(y + i + ":" + (x + j));
      };
    return (
      A.forEach((a) => {
        const P = a.points;
        for (let i = 1; i < P.length; i++) {
          const p = P[i - 1],
            q = P[i];
          if (q[4]) continue;
          const d = Geo.dist(p, q),
            n = Math.max(1, Math.ceil(d / 10));
          if (!(d > 400))
            for (let k = 0; k <= n; k++) mark(p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n);
        }
      }),
      (this._grid = G),
      (this._sig = sig),
      (this._dl = dl),
      G
    );
  },
  roads(gl) {
    const src = Object.entries(gl.getStyle().sources || {}),
      vec = src.find(([, s]) => s.type === "vector");
    let F = [];
    if (vec)
      F = gl
        .querySourceFeatures(vec[0], { sourceLayer: "transportation" })
        .filter((f) => this.CLASSES.includes(f.properties.class));
    else {
      const g = src.find(([, s]) => s.type === "geojson");
      g &&
        (F = gl
          .querySourceFeatures(g[0])
          .filter((f) => ["street", "major", "path"].includes(f.properties.k)));
    }
    const lines = [];
    return (
      F.forEach((f) => {
        const g = f.geometry;
        g.type === "LineString"
          ? lines.push(g.coordinates)
          : g.type === "MultiLineString" && g.coordinates.forEach((c) => lines.push(c));
      }),
      lines
    );
  },
  compute(gl, bounds) {
    const c = bounds.getCenter(),
      G = this.grid(c.lat),
      dl = this._dl,
      inB = (lng, lat) =>
        lat >= bounds.getSouth() &&
        lat <= bounds.getNorth() &&
        lng >= bounds.getWest() &&
        lng <= bounds.getEast(),
      yes = [],
      no = [],
      seen = new Set();
    let lenY = 0,
      lenN = 0;
    this.roads(gl).forEach((line) => {
      let cur = null,
        curOk = null;
      const flush = () => {
        (cur && cur.length > 1 && (curOk ? yes : no).push(cur), (cur = null));
      };
      for (let i = 1; i < line.length; i++) {
        const [x0, y0] = line[i - 1],
          [x1, y1] = line[i],
          d = Geo.dist([y0, x0], [y1, x1]),
          n = Math.max(1, Math.ceil(d / 15));
        for (let k = 0; k < n; k++) {
          const ax = x0 + ((x1 - x0) * k) / n,
            ay = y0 + ((y1 - y0) * k) / n,
            bx = x0 + ((x1 - x0) * (k + 1)) / n,
            by = y0 + ((y1 - y0) * (k + 1)) / n,
            mx = (ax + bx) / 2,
            my = (ay + by) / 2;
          if (!inB(mx, my)) {
            flush();
            continue;
          }
          const sk = Math.round(mx * 2e4) + "," + Math.round(my * 2e4),
            dup = seen.has(sk);
          seen.add(sk);
          const ok = G.has(this.key(my, mx, dl)),
            len = d / n;
          (dup || (ok ? (lenY += len) : (lenN += len)),
            cur && curOk !== ok && flush(),
            cur || ((cur = [[ax, ay]]), (curOk = ok)),
            cur.push([bx, by]));
        }
      }
      flush();
    });
    const tot = lenY + lenN;
    return {
      yes: { type: "Feature", geometry: { type: "MultiLineString", coordinates: yes } },
      no: { type: "Feature", geometry: { type: "MultiLineString", coordinates: no } },
      km: lenY / 1e3,
      total: tot / 1e3,
      pct: tot ? (lenY / tot) * 100 : 0,
    };
  },
  show(m, on) {
    const gl = m && m._gl && m._gl.getMaplibreMap && m._gl.getMaplibreMap();
    if (!gl) {
      on && FX.toast("Seu aparelho n\xE3o desenhou o mapa detalhado: esta camada precisa dele.");
      return;
    }
    const off = () => {
      (["jg-exp-no", "jg-exp-yes"].forEach((id) => {
        gl.getLayer(id) && gl.removeLayer(id);
      }),
        ["jg-exp-no", "jg-exp-yes"].forEach((id) => {
          gl.getSource(id) && gl.removeSource(id);
        }));
    };
    if ((this._mv && (m.off("moveend", this._mv), (this._mv = null)), !on)) {
      (off(), this.panel(null));
      return;
    }
    const run = () => {
      if (!gl.isStyleLoaded()) return gl.once("idle", run);
      if (m.getZoom() < 13.5) {
        (off(), this.panel({ far: !0 }));
        return;
      }
      const r = this.compute(gl, gl.getBounds()),
        up = (id, data, color, w, dash) => {
          if (gl.getSource(id)) gl.getSource(id).setData(data);
          else {
            gl.addSource(id, { type: "geojson", data });
            const before = (gl.getStyle().layers.find((l) => l.type === "symbol") || {}).id;
            gl.addLayer(
              {
                id,
                type: "line",
                source: id,
                layout: { "line-cap": "round", "line-join": "round" },
                paint: {
                  "line-color": color,
                  "line-width": ["interpolate", ["linear"], ["zoom"], 13, w * 0.6, 17, w * 1.8],
                  "line-opacity": dash ? 0.7 : 0.95,
                  ...(dash ? { "line-dasharray": dash } : {}),
                },
              },
              before,
            );
          }
        };
      (up("jg-exp-no", r.no, "#F97316", 3, [1.2, 1]), up("jg-exp-yes", r.yes, "#1F6BFF", 4), this.panel(r));
    };
    ((this._mv = () => {
      (clearTimeout(this._t), (this._t = setTimeout(run, 350)));
    }),
      m.on("moveend", this._mv),
      m.getZoom() < 14 ? m.setZoom(14.5) : run(),
      setTimeout(run, 1200));
  },
  panel(r) {
    let el = $("#expPanel");
    if (!r) {
      el && el.remove();
      return;
    }
    if (!el) {
      const w = $(".map-wrap");
      if (!w) return;
      ((el = document.createElement("div")),
        (el.id = "expPanel"),
        (el.className = "exp-panel"),
        w.appendChild(el));
    }
    el.innerHTML = r.far
      ? `${I("search", "xs")} Aproxime o mapa para ver as ruas que voc\xEA j\xE1 percorreu`
      : `<div class="exp-ring" style="--p:${r.pct.toFixed(1)}"><b class="num">${Math.round(r.pct)}%</b></div><div class="grow"><b>das ruas desta \xE1rea</b><small>${Fmt.num(r.km)} de ${Fmt.num(r.total)} km \xB7 <i class="dot y"></i>j\xE1 feitas <i class="dot n"></i>nunca</small></div>`;
  },
};
