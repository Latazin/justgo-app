const Spots = {
  VOTES: 5,
  list: null,
  live: {},
  cur: null,
  lastPing: 0,
  lastCheck: 0,
  on() {
    return Pref("spotsOn") !== !1;
  },
  async load(force) {
    if (!Cloud.loggedIn || !Cloud.loggedIn()) return [];
    if (this.list && !force && Date.now() - this._at < 6e5) return this.list;
    try {
      const { data, error } = await Cloud.sb.from("spots").select("*").limit(2e3);
      if (error) throw error;
      ((this.list = data || []), (this._at = Date.now()));
      try {
        const { data: v } = await Cloud.sb.from("spot_votes").select("spot_id").eq("user_id", Cloud.user.id);
        this.voted = new Set((v || []).map((x) => x.spot_id));
      } catch {
        this.voted = new Set();
      }
    } catch (e) {
      ((this.err = e), (this.list = this.list || []));
    }
    return this.list;
  },
  async loadLive(lat, lng) {
    try {
      const { data, error } = await Cloud.sb.rpc("spot_live", { la: lat, ln: lng, km: 60 });
      if (error) throw error;
      ((this.live = {}),
        (data || []).forEach((r) => (this.live[r.spot_id] = r)),
        (this._liveAt = Date.now()));
    } catch {
      this.live = this.live || {};
    }
    return this.live;
  },
  onPos(lat, lng) {
    if (!this.on() || !Cloud.loggedIn || !Cloud.loggedIn() || Cloud.demo) return;
    const now = Date.now();
    now - this.lastCheck < 3e4 || ((this.lastCheck = now), this.check(lat, lng).catch(() => {}));
  },
  async check(lat, lng) {
    const L2 = await this.load();
    if (!L2.length) return;
    const Pz = Store.data.privacy;
    if (Pz && Pz.zone && Pz.lat != null && Geo.dist([lat, lng], [Pz.lat, Pz.lng]) < (Pz.radius || 300))
      return this.leave();
    let best = null,
      bd = 1 / 0;
    if (
      (L2.forEach((s) => {
        if (s.status !== "official") return;
        const d = Geo.dist([lat, lng], [s.lat, s.lng]);
        (s.poly && s.poly.length > 2
          ? Zones.inside([lat, lng], s.poly) || this.edgeDist([lat, lng], s.poly) < 30
          : d <= (s.radius_m || 500)) &&
          d < bd &&
          ((best = s), (bd = d));
      }),
      best)
    ) {
      if (this.cur !== best.id || Date.now() - this.lastPing > 18e4) {
        const sp = App.tracker ? App.tracker.sport : null;
        (await Cloud.sb.rpc("spot_ping", { sid: best.id, sp }),
          this.cur !== best.id && App.tracker && FX.toast(`\u{1F4CD} Voc\xEA est\xE1 no ponto ${best.name}`),
          (this.cur = best.id),
          (this.lastPing = Date.now()));
      }
    } else this.cur && (await this.leave());
  },
  async leave() {
    if (this.cur) {
      ((this.cur = null), (this.lastPing = 0));
      try {
        await Cloud.sb.rpc("spot_ping", { sid: null, sp: null });
      } catch {}
    }
  },
  async draw(map, group) {
    if (!map || !group) return;
    const c = UI.mapCenter || Geo.home(),
      [L0] = await Promise.all([this.load(), this.loadLive(c[0], c[1])]);
    !UI.bigMap ||
      UI.bigMap !== map ||
      (group.clearLayers(),
      L0.filter((s) => Geo.dist([s.lat, s.lng], c) < 6e4).forEach((s) => {
        const lv = this.live[s.id],
          n = lv ? lv.total : 0,
          fr = lv ? lv.friends || [] : [],
          pend = s.status !== "official",
          faces = fr
            .slice(0, 3)
            .map((f) => `<span class="sp-face">${UI.avatarOf(f.name, null, null, "xs", f.photo)}</span>`)
            .join(""),
          html = `<div class="spot-pin ${pend ? "pend" : ""} ${n ? "live" : ""}"><span class="sp-dot">${pend ? I("plus", "xs") : I("mapPin", "xs")}</span><span class="sp-name">${esc(s.name)}</span>${n ? `<span class="sp-n">${n}</span>` : ""}${pend ? `<span class="sp-v">${s.votes}/${this.VOTES}</span>` : ""}${faces ? `<span class="sp-faces">${faces}</span>` : ""}</div>`;
        L.marker([s.lat, s.lng], {
          icon: L.divIcon({ className: "spot-ic", html, iconSize: null, iconAnchor: [14, 14] }),
          zIndexOffset: n ? 1e3 : 0,
        })
          .on("click", () => this.sheet(s.id))
          .addTo(group);
        const col = pend ? "#1F6BFF" : "#12B886";
        s.poly && s.poly.length > 2
          ? L.polygon(s.poly, {
              color: col,
              weight: 2,
              fillColor: col,
              fillOpacity: n ? 0.14 : 0.07,
              dashArray: pend ? "5 7" : null,
              interactive: !1,
            }).addTo(group)
          : !pend &&
            n &&
            L.circle([s.lat, s.lng], {
              radius: s.radius_m || 500,
              color: "#12B886",
              weight: 1.5,
              fillColor: "#12B886",
              fillOpacity: 0.08,
              dashArray: "4 6",
              interactive: !1,
            }).addTo(group);
      }));
  },
  async sheet(id) {
    const s = (this.list || []).find((x) => x.id === id);
    if (!s) return;
    const lv = this.live[s.id] || { total: 0, sports: [], friends: [] },
      pend = s.status !== "official",
      cnt = {};
    (lv.sports || []).forEach((k) => (cnt[k] = (cnt[k] || 0) + 1));
    const verbs = {
        run: "correndo",
        ride: "pedalando",
        walk: "caminhando",
        hike: "na trilha",
        skate: "de patins",
        board: "de skate",
        paddle: "remando",
        swim: "nadando",
      },
      parts = Object.entries(cnt)
        .map(([k, v2]) => `${v2} ${verbs[k] || "treinando"}`)
        .join(" \xB7 "),
      others = lv.total - (lv.friends || []).length - (this.cur === s.id ? 1 : 0),
      voted = this.voted && this.voted.has(s.id);
    if (
      (await FX.modal(`<div class="spot-sheet"><div class="ss-ic ${pend ? "pend" : lv.total ? "live" : ""}">${I(pend ? "flag" : "mapPin")}</div>
      <h3>${esc(s.name)}</h3><small class="muted">${[s.city, s.state].filter(Boolean).map(esc).join(" \xB7 ")}${pend ? " \xB7 sugest\xE3o da comunidade" : ""}</small>
      ${
        pend
          ? `<div class="ss-vote"><b class="num">${s.votes}/${this.VOTES}</b><span>votos para virar ponto oficial</span><div class="ss-bar"><i style="width:${Math.min(100, (s.votes / this.VOTES) * 100)}%"></i></div></div>`
          : `<div class="ss-now ${lv.total ? "on" : ""}"><b class="num">${lv.total}</b><span>${lv.total === 1 ? "pessoa aqui agora" : "pessoas aqui agora"}</span>${parts ? `<small>${parts}</small>` : ""}</div>
        ${(lv.friends || []).length ? `<div class="ss-fr"><span class="eyebrow">Amigos aqui</span>${lv.friends.map((f) => `<div class="ss-f">${UI.avatarOf(f.name, null, null, "sm", f.photo)}<b>${esc(f.name || "Amigo")}</b><small>${verbs[f.sport] || "treinando"}</small></div>`).join("")}</div>` : ""}
        ${others > 0 ? `<p class="muted small">${(lv.friends || []).length ? `E mais ${others}` : others} ${others === 1 ? "pessoa" : "pessoas"} que voc\xEA n\xE3o segue. Por seguran\xE7a, s\xF3 amigos aparecem com nome.</p>` : ""}
        ${this.cur === s.id ? `<p class="ss-me">${I("check", "xs")} Voc\xEA aparece aqui agora</p>` : ""}`
      }</div>
      ${pend ? `<div class="row2"><button class="btn ghost" data-m="no">Fechar</button><button class="btn primary" data-m="vote" ${voted ? "disabled" : ""}>${voted ? "Voc\xEA j\xE1 votou" : `${I("check", "xs")} Concordo`}</button></div>` : '<button class="btn ghost" data-m="no">Fechar</button>'}`)) ===
      "vote"
    )
      try {
        const { data, error } = await Cloud.sb.rpc("spot_vote", { sid: s.id });
        if (error) throw error;
        (this.voted.add(s.id),
          (s.votes = data),
          data >= this.VOTES
            ? ((s.status = "official"), FX.toast(`\u{1F389} ${s.name} virou ponto oficial!`))
            : FX.toast(`Voto registrado: ${data}/${this.VOTES}`),
          UI.mapaDraw());
      } catch {
        FX.toast("N\xE3o deu para votar agora.");
      }
  },
  LEVEL: 50,
  async suggest() {
    if (!Cloud.loggedIn()) return FX.toast("Entre na conta para sugerir pontos.");
    const lv = Game.level(Store.data.xp || 0);
    if (lv < this.LEVEL)
      return FX.modal(
        `<div class="m-ic">\u{1F4CD}</div><h3>Sugerir pontos \xE9 do n\xEDvel ${this.LEVEL}</h3><p class="muted">Quem chega ao n\xEDvel ${this.LEVEL} j\xE1 conhece bem a cidade e pode colocar lugares no mapa para a galera votar. Voc\xEA est\xE1 no n\xEDvel <b>${lv}</b>: continue treinando!</p><div class="lv-bar"><i style="width:${Math.round((lv / this.LEVEL) * 100)}%"></i></div><div class="row2"><button class="btn primary" data-m="ok">Bora treinar</button></div>`,
      );
    const p = await Geo.locate(!1).catch(() => null),
      c = p ? [p[0], p[1]] : UI.bigMap ? [UI.bigMap.getCenter().lat, UI.bigMap.getCenter().lng] : Geo.home();
    this.drawUI(c, !!p);
  },
  circle(c, r, n = 28) {
    const k = Math.cos((c[0] * Math.PI) / 180),
      out = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI;
      out.push([c[0] + (r * Math.sin(a)) / 110574, c[1] + (r * Math.cos(a)) / (111320 * k)]);
    }
    return out;
  },
  edgeDist(pt, poly) {
    const o = pt,
      X = poly.map((q) => Zones.xy(q, o));
    let m = 1 / 0;
    for (let i = 0; i < X.length; i++) m = Math.min(m, Zones.segDist([0, 0], X[i], X[(i + 1) % X.length]));
    return m;
  },
  areaTxt(m2) {
    return m2 < 1e4 ? `${Math.round(m2).toLocaleString("pt-BR")} m\xB2` : `${Fmt.num(m2 / 1e4, 1)} ha`;
  },
  drawUI(me, hasMe) {
    const old = $("#spotDraw");
    old && old.remove();
    const el = document.createElement("div");
    ((el.id = "spotDraw"),
      (el.className = "sd"),
      (el.innerHTML = `<div id="sdMap" class="sd-map"></div><svg class="sd-ink" id="sdInk"><path d=""/></svg>
      <div class="sd-top"><button class="sd-x" data-sd="close" aria-label="Fechar">${I("x")}</button><div class="sd-hint" id="sdHint"><b>Encontre o lugar no mapa</b><span>Arraste at\xE9 ele e toque em Circular \xE1rea</span></div></div>
      <button class="sd-draw" data-sd="draw">${I("edit")}<span>Circular \xE1rea</span></button>
      <div class="sd-panel">
        <div class="sd-area"><span class="sd-dot"></span><span id="sdArea">Nenhuma \xE1rea ainda</span><button class="sd-reset" data-sd="reset">Refazer</button></div>
        <label class="sd-field"><span>Nome do lugar</span><input id="sdName" maxlength="60" placeholder="Ex.: Caco de Vidro" autocomplete="off"></label>
        <button class="btn primary sd-send" data-sd="send">Enviar sugest\xE3o</button>
        <p class="sd-note">${I("users", "xs")} Vai para vota\xE7\xE3o: com 5 votos vira ponto oficial.</p>
      </div>`),
      document.body.appendChild(el));
    const map = UI.map("sdMap", { attr: !1 });
    if (!map) return (el.remove(), FX.toast("N\xE3o deu para abrir o mapa."));
    map.setView(me, hasMe ? 16 : 14);
    const youIc = L.divIcon({
      className: "sd-you",
      html: "<i></i>",
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    });
    hasMe && L.marker(me, { icon: youIc, interactive: !1, zIndexOffset: 1e3 }).addTo(map);
    let poly = null,
      shape = null,
      drawing = !1;
    const show = () => {
      if ((shape && shape.remove(), (shape = null), el.classList.toggle("has", !!poly), !poly)) {
        $("#sdArea").textContent = "Nenhuma \xE1rea ainda";
        return;
      }
      ((shape = L.polygon(poly, {
        color: "#1F6BFF",
        weight: 3,
        fillColor: "#1F6BFF",
        fillOpacity: 0.16,
        dashArray: drawing ? "6 8" : null,
        interactive: !1,
      }).addTo(map)),
        ($("#sdArea").textContent = `\xC1rea do ponto \xB7 ${this.areaTxt(Zones.area(poly))}`));
    };
    (show(), setTimeout(() => map.invalidateSize(), 60));
    const ink = $("#sdInk"),
      path = ink.querySelector("path"),
      btn = el.querySelector(".sd-draw"),
      hint = $("#sdHint"),
      mode = (on) => {
        ((drawing = on),
          el.classList.toggle("drawing", on),
          (btn.querySelector("span").textContent = on ? "Cancelar" : "Circular \xE1rea"),
          (hint.innerHTML = on
            ? "<b>Desenhe com o dedo</b><span>Fa\xE7a uma volta em torno do lugar todo</span>"
            : poly
              ? "<b>\xC1rea marcada</b><span>D\xEA um nome e envie para vota\xE7\xE3o</span>"
              : "<b>Encontre o lugar no mapa</b><span>Arraste at\xE9 ele e toque em Circular \xE1rea</span>"),
          on
            ? (map.dragging.disable(), map.touchZoom.disable())
            : (map.dragging.enable(), map.touchZoom.enable(), path.setAttribute("d", "")));
      };
    let pts = [];
    const pos = (e) => {
      const r = ink.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    (ink.addEventListener("pointerdown", (e) => {
      drawing &&
        (e.preventDefault(),
        ink.setPointerCapture(e.pointerId),
        (pts = [pos(e)]),
        path.setAttribute("d", `M${pts[0][0]},${pts[0][1]}`));
    }),
      ink.addEventListener("pointermove", (e) => {
        if (!drawing || !pts.length) return;
        const q = pos(e),
          l = pts[pts.length - 1];
        Math.hypot(q[0] - l[0], q[1] - l[1]) < 4 ||
          (pts.push(q), path.setAttribute("d", "M" + pts.map((x) => x.join(",")).join(" L") + " Z"));
      }),
      ink.addEventListener("pointerup", () => {
        if (!drawing || pts.length < 8) {
          pts = [];
          return;
        }
        const step = Math.max(1, Math.ceil(pts.length / 80)),
          np = pts
            .filter((_, i) => i % step === 0)
            .map(([x, y]) => {
              const ll = map.containerPointToLatLng([x, y]);
              return [ll.lat, ll.lng];
            });
        pts = [];
        const a = Zones.area(np);
        if (a < 600) {
          (FX.toast("\xC1rea muito pequena. Fa\xE7a uma volta maior em torno do lugar."),
            path.setAttribute("d", ""));
          return;
        }
        if (a > 3e6) {
          (FX.toast("\xC1rea grande demais. Circule s\xF3 o lugar do ponto."), path.setAttribute("d", ""));
          return;
        }
        ((poly = np),
          mode(!1),
          show(),
          map.fitBounds(L.polygon(poly).getBounds(), { padding: [70, 70] }),
          Native.haptic && Native.haptic("light"));
      }));
    const close = () => {
      try {
        map.remove();
      } catch {}
      el.remove();
    };
    el.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-sd]");
      if (!b) return;
      const v = b.dataset.sd;
      if (v === "close") return close();
      if (v === "draw") return mode(!drawing);
      if (v === "reset") {
        ((poly = null), show(), mode(!0));
        return;
      }
      if (v === "send") {
        const name = ($("#sdName").value || "").trim();
        if (!poly) return (mode(!0), FX.toast("Primeiro circule o lugar no mapa."));
        if (name.length < 3)
          return ($("#sdName").focus(), FX.toast("D\xEA um nome para o lugar (ex.: Caco de Vidro)."));
        ((b.disabled = !0), (b.textContent = "Enviando\u2026"));
        try {
          const pg = poly.map((q) => [+q[0].toFixed(6), +q[1].toFixed(6)]),
            ctr = Zones.center(poly);
          let { error } = await Cloud.sb.rpc("spot_suggest2", {
            n: name,
            la: ctr[0],
            ln: ctr[1],
            ct: (Cloud.me && Cloud.me.city) || null,
            st: null,
            pg,
          });
          if (
            (error &&
              /spot_suggest2|function/i.test(error.message || "") &&
              ({ error } = await Cloud.sb.rpc("spot_suggest", {
                n: name,
                la: ctr[0],
                ln: ctr[1],
                ct: (Cloud.me && Cloud.me.city) || null,
                st: null,
              })),
            error)
          )
            throw error;
          (close(),
            (this.list = null),
            UI.mapaDraw && UI.mapaDraw(),
            FX.modal(
              `<div class="m-done">${I("check")}</div><h3>Sugest\xE3o enviada!</h3><p class="muted"><b>${esc(name)}</b> j\xE1 aparece no mapa. Chame a galera para votar: com 5 votos vira ponto oficial.</p><div class="row2"><button class="btn primary" data-m="ok">Beleza</button></div>`,
            ));
        } catch (err) {
          ((b.disabled = !1), (b.textContent = "Enviar sugest\xE3o"));
          const m = String((err && err.message) || "");
          FX.toast(
            /ja existe/.test(m)
              ? "J\xE1 existe um ponto muito perto daqui."
              : /limite/.test(m)
                ? "Voc\xEA j\xE1 sugeriu 3 pontos hoje. Tente amanh\xE3."
                : /nivel/.test(m)
                  ? `Sugerir pontos \xE9 a partir do n\xEDvel ${this.LEVEL}.`
                  : "N\xE3o deu para enviar agora. Tente de novo.",
          );
        }
      }
    });
  },
};
