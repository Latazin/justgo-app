const Zones = {
  SPORTS: ["run", "ride", "walk", "hike", "skate", "board"],
  CLOSE_M: 45,
  END_CLOSE_M: 150,
  GAP_M: 60,
  SHAPE: 0.015,
  MIN_LOOP_M: 300,
  MIN_AREA: 2e3,
  STEAL: 0.5,
  RADIUS_KM: 15,
  xy(p, o) {
    const k = Math.cos((o[0] * Math.PI) / 180);
    return [(p[1] - o[1]) * 111320 * k, (p[0] - o[0]) * 110574];
  },
  area(poly) {
    if (!poly || poly.length < 3) return 0;
    const o = poly[0],
      P = poly.map((p) => this.xy(p, o));
    let s = 0;
    for (let i = 0; i < P.length; i++) {
      const [x1, y1] = P[i],
        [x2, y2] = P[(i + 1) % P.length];
      s += x1 * y2 - x2 * y1;
    }
    return Math.abs(s) / 2;
  },
  bbox(poly) {
    let a = 90,
      b = -90,
      c = 180,
      d = -180;
    return (
      poly.forEach(([la, ln]) => {
        ((a = Math.min(a, la)), (b = Math.max(b, la)), (c = Math.min(c, ln)), (d = Math.max(d, ln)));
      }),
      [a, b, c, d]
    );
  },
  center(poly) {
    const [a, b, c, d] = this.bbox(poly);
    return [(a + b) / 2, (c + d) / 2];
  },
  inside(pt, poly) {
    let c = !1;
    const [y, x] = pt;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [yi, xi] = poly[i],
        [yj, xj] = poly[j];
      yi > y != yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi && (c = !c);
    }
    return c;
  },
  samples(poly, n = 14) {
    const [a, b, c, d] = this.bbox(poly),
      out = [];
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const p = [a + ((b - a) * (i + 0.5)) / n, c + ((d - c) * (j + 0.5)) / n];
        this.inside(p, poly) && out.push(p);
      }
    return out.length ? out : [this.center(poly)];
  },
  overlap(A, B) {
    const list = Array.isArray(B[0][0]) ? B : [B],
      S = this.samples(A);
    return S.filter((p) => list.some((poly) => this.inside(p, poly))).length / S.length;
  },
  segDist(p, a, b) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      L = dx * dx + dy * dy,
      u = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0;
    return Math.hypot(p[0] - (a[0] + u * dx), p[1] - (a[1] + u * dy));
  },
  simplify(poly, max = 90) {
    const step = Math.max(1, Math.ceil(poly.length / max));
    return poly.filter((_, i) => i % step === 0).map((p) => [+p[0].toFixed(6), +p[1].toFixed(6)]);
  },
  clean(points, sport) {
    const vmax = { ride: 26, skate: 14, board: 14 }[sport] || 9,
      src = (points || []).filter((p) => p && p[0] != null),
      out = [];
    let rej = 0;
    for (let i = 0; i < src.length; i++) {
      const p = src[i],
        q = out[out.length - 1];
      if (!q || p[4]) {
        (out.push(p), (rej = 0));
        continue;
      }
      const d = Geo.dist(q, p),
        dt = Math.max(1, ((p[2] || 0) - (q[2] || 0)) / 1e3);
      if (p[2] && q[2] && d > 40 && d / dt > vmax) {
        ++rej >= 3 && (out.pop(), out.push(p), (rej = 0));
        continue;
      }
      rej = 0;
      const n = src[i + 1];
      (n && !n[4] && d > 60 && Geo.dist(p, n) > 60 && Geo.dist(q, n) < Math.min(d, Geo.dist(p, n)) * 0.35) ||
        out.push(p);
    }
    return out;
  },
  loops(points, sport) {
    const src = this.clean(points, sport).map((p, i, a) =>
      i && a[i][5] && !p[4] ? [p[0], p[1], p[2], p[3], 1] : p,
    );
    if (src.length < 8) return [];
    const P = [src[0]],
      seg = [0];
    let sId = 0;
    for (let i = 1; i < src.length; i++) {
      if (src[i][4]) {
        (sId++, P.push(src[i]), seg.push(sId));
        continue;
      }
      Geo.dist(P[P.length - 1], src[i]) >= 8 && (P.push(src[i]), seg.push(sId));
    }
    if (P.length < 8) return [];
    const o = P[0],
      X = P.map((p) => this.xy(p, o)),
      D = [0];
    for (let i = 1; i < X.length; i++)
      D.push(
        D[i - 1] + (seg[i] === seg[i - 1] ? Math.hypot(X[i][0] - X[i - 1][0], X[i][1] - X[i - 1][1]) : 0),
      );
    let x0 = 1 / 0,
      x1 = -1 / 0,
      y0 = 1 / 0,
      y1 = -1 / 0;
    X.forEach(([x, y]) => {
      ((x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y)));
    });
    const c = Math.max(5, Math.max(x1 - x0, y1 - y0) / 1600),
      pad = 6,
      w = Math.ceil((x1 - x0) / c) + 2 * pad,
      h = Math.ceil((y1 - y0) / c) + 2 * pad,
      G = new Uint8Array(w * h),
      gx = (x) => (x - x0) / c + pad,
      gy = (y) => (y - y0) / c + pad,
      stamp = (fx, fy) => {
        const cx = Math.round(fx),
          cy = Math.round(fy);
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const X_ = cx + dx,
              Y_ = cy + dy;
            X_ >= 0 && Y_ >= 0 && X_ < w && Y_ < h && (G[Y_ * w + X_] = 1);
          }
      },
      line = (a, b) => {
        const ax = gx(a[0]),
          ay = gy(a[1]),
          bx = gx(b[0]),
          by = gy(b[1]),
          n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 2));
        for (let k = 0; k <= n; k++) stamp(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n);
      };
    for (let i = 1; i < X.length; i++) seg[i] === seg[i - 1] && line(X[i - 1], X[i]);
    const H = new Map(),
      key = (x, y) => Math.floor(x / this.CLOSE_M) + "," + Math.floor(y / this.CLOSE_M);
    for (let i = 0; i < X.length; i++) {
      const [x, y] = X[i],
        kx = Math.floor(x / this.CLOSE_M),
        ky = Math.floor(y / this.CLOSE_M);
      let best = -1,
        bd = 1 / 0;
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++) {
          const L = H.get(kx + dx + "," + (ky + dy));
          if (L)
            for (const j of L) {
              if (seg[j] !== seg[i] || D[i] - D[j] < this.MIN_LOOP_M) continue;
              const d = Math.hypot(x - X[j][0], y - X[j][1]);
              d <= this.CLOSE_M && d < bd && ((bd = d), (best = j));
            }
        }
      if (
        (best >= 0 && bd > c && line(X[i], X[best]),
        best < 0 && (i === X.length - 1 || seg[i + 1] !== seg[i]))
      ) {
        let bj = -1,
          bdd = 1 / 0;
        for (let j = 0; j < i; j++) {
          if (seg[j] !== seg[i] || D[i] - D[j] < this.MIN_LOOP_M) continue;
          const d = Math.hypot(x - X[j][0], y - X[j][1]);
          d <= this.END_CLOSE_M && d < bdd && ((bdd = d), (bj = j));
        }
        bj >= 0 && line(X[i], X[bj]);
      }
      const k = key(x, y);
      (H.has(k) || H.set(k, []), H.get(k).push(i));
    }
    const out = new Uint8Array(w * h),
      Q = new Int32Array(w * h);
    let qh = 0,
      qt = 0;
    const push = (i) => {
      !out[i] && !G[i] && ((out[i] = 1), (Q[qt++] = i));
    };
    for (let x = 0; x < w; x++) (push(x), push((h - 1) * w + x));
    for (let y = 0; y < h; y++) (push(y * w), push(y * w + w - 1));
    for (; qh < qt;) {
      const i = Q[qh++],
        x = i % w;
      (x > 0 && push(i - 1), x < w - 1 && push(i + 1), i >= w && push(i - w), i < w * (h - 1) && push(i + w));
    }
    const F = new Uint8Array(w * h);
    let any = !1;
    for (let i = 0; i < w * h; i++) !out[i] && !G[i] && ((F[i] = 1), (any = !0));
    if (!any) return [];
    const filled = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) filled[i] = out[i] ? 0 : 1;
    const R = 2,
      morph = (A, isMin) => {
        const T = new Uint8Array(w * h),
          B = new Uint8Array(w * h);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            let v = isMin ? 1 : 0;
            for (let d = -R; d <= R && (isMin ? v : !v); d++) {
              const X_ = x + d,
                a = X_ < 0 || X_ >= w ? 0 : A[y * w + X_];
              v = isMin ? v & a : v | a;
            }
            T[y * w + x] = v;
          }
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            let v = isMin ? 1 : 0;
            for (let d = -R; d <= R && (isMin ? v : !v); d++) {
              const Y_ = y + d,
                a = Y_ < 0 || Y_ >= h ? 0 : T[Y_ * w + x];
              v = isMin ? v & a : v | a;
            }
            B[y * w + x] = v;
          }
        return B;
      },
      M = morph(morph(filled, !0), !1),
      lab = new Int32Array(w * h),
      res = [];
    let nl = 0;
    for (let s = 0; s < w * h; s++) {
      if (!M[s] || lab[s]) continue;
      nl++;
      let qh2 = 0,
        qt2 = 0,
        n = 0,
        inner = 0;
      for (Q[qt2++] = s, lab[s] = nl; qh2 < qt2;) {
        const i = Q[qh2++],
          x = i % w;
        (n++, F[i] && inner++);
        const nb = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w];
        for (const j of nb) j >= 0 && j < w * h && M[j] && !lab[j] && ((lab[j] = nl), (Q[qt2++] = j));
      }
      if (inner * c * c < this.MIN_AREA) continue;
      const poly = this.trace(lab, nl, s, w, h).map(([px, py]) => {
        const mx = (px - pad) * c + x0,
          my = (py - pad) * c + y0,
          k = Math.cos((o[0] * Math.PI) / 180);
        return [o[0] + my / 110574, o[1] + mx / (111320 * k)];
      });
      if (poly.length < 4) continue;
      const a = this.area(poly),
        per = poly.reduce((s_, p, i) => s_ + Geo.dist(p, poly[(i + 1) % poly.length]), 0);
      a < this.MIN_AREA ||
        a / (per * per) < this.SHAPE ||
        res.push({ poly: this.simplify(poly), area: Math.round(a) });
    }
    return res.sort((x, y) => y.area - x.area);
  },
  trace(lab, id, s, w, h) {
    const at = (x2, y2) => x2 >= 0 && y2 >= 0 && x2 < w && y2 < h && lab[y2 * w + x2] === id,
      dirs = [
        [1, 0],
        [1, 1],
        [0, 1],
        [-1, 1],
        [-1, 0],
        [-1, -1],
        [0, -1],
        [1, -1],
      ];
    let x = s % w,
      y = (s / w) | 0;
    const sx = x,
      sy = y,
      pts = [[x, y]];
    let d = 6,
      guard = 0;
    do {
      let found = !1;
      for (let k = 0; k < 8; k++) {
        const nd = (d + 6 + k) % 8,
          nx = x + dirs[nd][0],
          ny = y + dirs[nd][1];
        if (at(nx, ny)) {
          ((x = nx), (y = ny), (d = nd), (found = !0));
          break;
        }
      }
      if (!found) break;
      pts.push([x, y]);
    } while ((x !== sx || y !== sy) && ++guard < 2e5);
    const rdp = (A, eps) => {
        if (A.length < 3) return A;
        let mi = 0,
          md = 0;
        const [ax, ay] = A[0],
          [bx, by] = A[A.length - 1],
          L = Math.hypot(bx - ax, by - ay) || 1;
        for (let i = 1; i < A.length - 1; i++) {
          const dd = Math.abs((bx - ax) * (ay - A[i][1]) - (ax - A[i][0]) * (by - ay)) / L;
          dd > md && ((md = dd), (mi = i));
        }
        return md > eps
          ? rdp(A.slice(0, mi + 1), eps)
              .slice(0, -1)
              .concat(rdp(A.slice(mi), eps))
          : [A[0], A[A.length - 1]];
      },
      half = Math.floor(pts.length / 2);
    return rdp(pts.slice(0, half + 1), 0.8)
      .slice(0, -1)
      .concat(rdp(pts.slice(half), 0.8))
      .slice(0, -1);
  },
  nearHome(poly) {
    const P = Store.data.privacy;
    return !!(P.zone && P.lat != null && poly.some((p) => Geo.dist(p, [P.lat, P.lng]) < P.radius));
  },
  diagnose(act) {
    if (!act || !act.points || act.points.length < 8)
      return { ok: !1, why: "Este treino n\xE3o tem percurso de GPS." };
    if (!this.SPORTS.includes(act.sport))
      return { ok: !1, why: "Esse esporte n\xE3o conquista territ\xF3rio." };
    if (act.flagged) return { ok: !1, why: "Treino marcado como suspeito (velocidade fora do normal)." };
    const L = this.loops(act.points, act.sport);
    if (L.length) return { ok: !0, loops: L, area: L.reduce((s, l) => s + l.area, 0), priv: !!act.private };
    const P = act.points.filter((p) => p && p[0] != null),
      gap = Math.round(Geo.dist(P[0], P[P.length - 1]));
    return gap > this.END_CLOSE_M
      ? {
          ok: !1,
          why: `O treino terminou a ${gap >= 1e3 ? Fmt.km(gap) + " km" : gap + " m"} de onde come\xE7ou e o caminho n\xE3o se fechou. Para conquistar, termine a menos de ${this.END_CLOSE_M} m do in\xEDcio ou passe de novo por um trecho que j\xE1 percorreu.`,
        }
      : { ok: !1, why: "A volta ficou pequena ou fina demais (ida e volta pela mesma rua n\xE3o conta)." };
  },
  mine() {
    return Store.data.zones || (Store.data.zones = []);
  },
  totalArea(list) {
    return (list || this.mine()).reduce((s, z) => s + (z.area || 0), 0);
  },
  km2(m2) {
    return Fmt.num(m2 / 1e6, m2 < 1e5 ? 3 : 2);
  },
  areaTxt(m2) {
    return m2 < 1e5 ? `${Math.round(m2).toLocaleString("pt-BR")} m\xB2` : `${this.km2(m2)} km\xB2`;
  },
  hook(act, r) {
    if (
      ((act.zc = 5), !this.SPORTS.includes(act.sport) || act.flagged || !act.points || act.points.length < 8)
    )
      return;
    const L = this.loops(act.points, act.sport);
    if (!L.length) return;
    Store.data.zones = this.mine().filter((z) => z.act !== act.id);
    const Z = this.mine();
    let nNew = 0,
      aNew = 0;
    (L.forEach((l) => {
      const same = Z.find((z) => this.overlap(l.poly, z.poly) > 0.8 && this.overlap(z.poly, l.poly) > 0.8);
      if (same) {
        ((same.at = act.start), (same.act = act.id));
        return;
      }
      (Z.push({ id: uid(), poly: l.poly, area: l.area, at: act.start, act: act.id, v: 5 }),
        nNew++,
        (aNew += l.area));
    }),
      (act.loops = L.length),
      (act.loopArea = L.reduce((s, l) => s + l.area, 0)),
      (r.zones = { loops: L, nNew, aNew }));
  },
  async claim(act, loops) {
    if (!Cloud.loggedIn() || !Cloud.me || act.private || act.flagged || !loops || !loops.length) return null;
    const P = Store.data.privacy,
      me = Cloud.user.id,
      name = Cloud.me.name || "Atleta",
      ok = loops.filter((l) => act.pubNearHome || !this.nearHome(l.poly));
    if (!ok.length) return { stolen: [], created: [], privacy: !0 };
    const c = this.center(ok[0].poly),
      near = await Cloud.zonesNear(c[0], c[1], 4),
      stolen = [],
      created = [];
    for (const l of ok) {
      for (const z of near)
        if (!(z.owner === me || z._taken) && this.overlap(z.poly, l.poly) >= this.STEAL) {
          if ((await Cloud.stealZone(z.id, name)) === !1) {
            z._shield = !0;
            continue;
          }
          ((z._taken = !0), (z.owner = me), stolen.push(z));
        }
      const minePolys = near.filter((z) => z.owner === me).map((z) => z.poly);
      if (minePolys.length && this.overlap(l.poly, minePolys) >= 0.7) continue;
      const zc = this.center(l.poly),
        row = await Cloud.addZone(
          { poly: l.poly, area: l.area, lat: zc[0], lng: zc[1], activity_id: act.id },
          name,
        );
      row && (near.push(row), created.push(row));
    }
    return { stolen, created };
  },
};
(Game.hooks.push((act, r) => Zones.hook(act, r)),
  (Zones.cleanup = async function () {
    const D = Store.data;
    if (D.zfix === 3) return;
    const byAct = {};
    D.activities.forEach((a) => (byAct[a.id] = a));
    const valid = {},
      okFor = (aid) => {
        if (!(aid in valid)) {
          const a = byAct[aid];
          valid[aid] = a && a.points ? this.loops(a.points, a.sport) : null;
        }
        return valid[aid];
      },
      bad = (poly, aid) => {
        const L = okFor(aid);
        return L && !L.some((l) => this.overlap(poly, l.poly) > 0.6);
      },
      before = this.mine().length;
    D.zones = this.mine().filter((z) => !(z.act && bad(z.poly, z.act)));
    let removed = before - D.zones.length;
    if (
      (D.activities.forEach((a) => {
        valid[a.id] &&
          ((a.loops = valid[a.id].length), (a.loopArea = valid[a.id].reduce((s, l) => s + l.area, 0)));
      }),
      Cloud.loggedIn() && Cloud.user)
    )
      try {
        const { data } = await Cloud.sb
          .from("zones")
          .select("id,poly,activity_id")
          .eq("owner", Cloud.user.id)
          .limit(500);
        for (const z of data || [])
          z.activity_id &&
            byAct[z.activity_id] &&
            bad(z.poly, z.activity_id) &&
            (await Cloud.sb.from("zones").delete().eq("id", z.id), removed++);
      } catch (e) {
        console.warn(e);
        return;
      }
    else if (Cloud.configured && Cloud.configured()) {
      Store.save();
      return;
    }
    ((D.zfix = 3),
      Store.save(),
      removed &&
        FX.toast(
          `Territ\xF3rio corrigido: ${removed} \xE1rea${removed > 1 ? "s" : ""} que n\xE3o fechava${removed > 1 ? "m" : ""} circuito ${removed > 1 ? "foram removidas" : "foi removida"}.`,
        ));
  }),
  (Zones.recheck = async function () {
    const D = Store.data,
      since = Date.now() - 30 * 864e5,
      todo = D.activities.filter(
        (a) =>
          a.start >= since &&
          a.zc !== 5 &&
          this.SPORTS.includes(a.sport) &&
          !a.flagged &&
          a.points &&
          a.points.length >= 8,
      );
    if (!todo.length) return;
    let got = 0,
      area = 0;
    for (const act of todo.sort((x, y) => x.start - y.start)) {
      const r = {};
      if ((this.hook(act, r), r.zones && r.zones.loops.length && !act.private))
        try {
          const c = await this.claim(act, r.zones.loops);
          c &&
            ((got += c.created.length + c.stolen.length),
            (area += c.created.reduce((x, z) => x + (z.area || 0), 0)));
        } catch (e) {
          console.warn(e);
        }
    }
    (Store.save(),
      setTimeout(() => this.sync().catch(() => {}), 1500),
      got &&
        FX.toast(
          `Territ\xF3rio: ${got} \xE1rea${got > 1 ? "s" : ""} conquistada${got > 1 ? "s" : ""} em treinos recentes${area ? ` (${this.areaTxt(area)})` : ""}`,
        ));
  }),
  (Zones.pendingOf = function (cloud) {
    const me = Cloud.user && Cloud.user.id,
      acts = {};
    Store.data.activities.forEach((a) => (acts[a.id] = a));
    const out = [];
    return (
      this.mine().forEach((z) => {
        if (
          (z.v || 0) < 5 ||
          cloud.some((o) => o.owner === me && this.overlap(z.poly, o.poly) >= 0.6) ||
          cloud.some(
            (o) =>
              o.owner !== me &&
              this.overlap(z.poly, o.poly) >= 0.6 &&
              Date.parse(o.captured_at) > (z.at || 0),
          )
        )
          return;
        const a = acts[z.act],
          why =
            a && a.private
              ? "private"
              : a && a.flagged
                ? "flagged"
                : this.nearHome(z.poly) && !(a && a.pubNearHome)
                  ? "home"
                  : "pending";
        out.push({ ...z, why });
      }),
      out
    );
  }),
  (Zones.sync = async function () {
    if (!Cloud.loggedIn() || !Cloud.me || this._syncing) return 0;
    this._syncing = !0;
    let up = 0;
    try {
      const L = this.mine();
      if (!L.length) return 0;
      const c = this.center(L[L.length - 1].poly),
        near = await Cloud.zonesNear(c[0], c[1], this.RADIUS_KM);
      for (const z of this.pendingOf(near).filter((x) => x.why === "pending")) {
        const zc = this.center(z.poly),
          row = await Cloud.addZone(
            { poly: z.poly, area: z.area, lat: zc[0], lng: zc[1], activity_id: z.act || null },
            Cloud.me.name || "Atleta",
          );
        if (!row) break;
        (near.push(row), up++);
      }
      up
        ? (FX.toast(`Territ\xF3rio enviado para o mapa: ${up} \xE1rea${up > 1 ? "s" : ""}`),
          App.tab === "mapa" && ((UI._zonesCloud = null), UI.mapa()))
        : Cloud.zoneErr &&
          FX.toast("N\xE3o consegui enviar sua \xE1rea para o mapa: " + Cloud.zoneErr.slice(0, 90));
    } catch (e) {
      console.warn(e);
    } finally {
      this._syncing = !1;
    }
    return up;
  }));
