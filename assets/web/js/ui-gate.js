Object.assign(UI, {
  GOOGLE_G:
    '<svg viewBox="0 0 24 24" class="ic"><path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.8 14.1c-.2-.7-.4-1.4-.4-2.1s.1-1.4.4-2.1V7.1H2.1a11 11 0 0 0 0 9.8l3.7-2.8z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z"/></svg>',
  gateVideo() {},
  gateMap() {
    if (this._gmap) return this._gmap;
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
      S = 44,
      W = 900,
      H = 1300;
    let blocks = "",
      parks = "";
    for (let x = -S; x < W; x += S)
      for (let y = -S; y < H; y += S) {
        const r = rnd(),
          w = S - 10,
          h = S - 10;
        if (r < 0.07) parks += `<rect x="${x + 5}" y="${y + 5}" width="${w}" height="${h}" rx="6"/>`;
        else if (r < 0.9)
          if (rnd() < 0.5) blocks += `<rect x="${x + 5}" y="${y + 5}" width="${w}" height="${h}" rx="4"/>`;
          else {
            const hw = w / 2 - 2;
            blocks += `<rect x="${x + 5}" y="${y + 5}" width="${hw}" height="${h}" rx="3"/><rect x="${x + 9 + hw}" y="${y + 5}" width="${hw}" height="${h}" rx="3"/>`;
          }
      }
    const g = (cx, cy) => `${cx * S} ${cy * S}`,
      route = `M${g(4, 14)} L${g(4, 11)} L${g(7, 11)} L${g(7, 8)} Q${g(7, 7)} ${g(8, 7)} L${g(11, 7)} L${g(11, 5)} L${g(13, 5)} L${g(13, 3)} L${g(10, 3)}`,
      zone = (pts, c, d) =>
        `<polygon class="gz" style="--d:${d}s" points="${pts.map(([a, b]) => `${a * S},${b * S}`).join(" ")}" fill="${c}" fill-opacity=".16" stroke="${c}" stroke-opacity=".7" stroke-width="3" stroke-linejoin="round"/>`;
    return (
      (this._gmap = `<svg class="gmap-svg" viewBox="40 150 600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect x="-400" y="-400" width="1600" height="2000" fill="#0A0F1C"/>
      <g transform="rotate(-14 380 620)">
        <path d="M-200 900 C 160 820, 420 1080, 1100 960" fill="none" stroke="#0E2342" stroke-width="60"/>
        <g fill="#121A2C">${blocks}</g><g fill="#0F2B22">${parks}</g>
        <path d="M-200 ${9 * S} H1200 M${8 * S} -200 V1500 M-200 ${16 * S} H1200" stroke="#1C2742" stroke-width="9"/>
        ${zone(
          [
            [3, 4],
            [6, 4],
            [6, 7],
            [3, 7],
          ],
          "#12B886",
          0,
        )}${zone(
          [
            [9, 8],
            [12, 8],
            [12, 11],
            [9, 11],
          ],
          "#F97316",
          1.2,
        )}${zone(
          [
            [12, 1],
            [15, 1],
            [15, 3],
            [12, 3],
          ],
          "#A78BFA",
          2.4,
        )}${zone(
          [
            [1, 11],
            [3, 11],
            [3, 14],
            [1, 14],
          ],
          "#2F6BFF",
          3.2,
        )}
        <path d="${route}" fill="none" stroke="#2F6BFF" stroke-opacity=".22" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/>
        <path class="groute" d="${route}" pathLength="1000" fill="none" stroke="url(#grt)" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="${4 * S}" cy="${14 * S}" r="10" fill="#fff"/><circle cx="${4 * S}" cy="${14 * S}" r="4.5" fill="#2F6BFF"/>
        <g><circle r="20" fill="#3DE0FF" opacity=".25"><animate attributeName="r" values="10;24;10" dur="1.6s" repeatCount="indefinite"/></circle><circle r="8.5" fill="#fff" stroke="#3DE0FF" stroke-width="4"/>
          <animateMotion dur="9s" repeatCount="indefinite" keyPoints="0;1;1" keyTimes="0;.78;1" calcMode="linear" path="${route}"/></g>
      </g>
      <defs><linearGradient id="grt" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#2F6BFF"/><stop offset="1" stop-color="#3DE0FF"/></linearGradient></defs>
    </svg>`),
      this._gmap
    );
  },
  gateBg(extra = "") {
    return `<div class="gate-bg gmap ${extra}"><div class="gmap-pan">${this.gateMap()}</div></div><div class="gate-shade"></div>`;
  },
  welcome() {
    ((App.tab = "gate"), (App.gateStep = "welcome"));
    const st = Cloud.settings || {},
      sp = ["run", "ride", "swim", "walk", "hike", "board"];
    (this.render(
      `<main class="gate wel">
      ${this.gateBg()}
      <div class="wel-top">${this.brand()}</div>
      <div class="wel-body">
        <div class="wel-sports">${sp.map((k, i) => `<span style="--c:${CONFIG.sports[k].color};--d:${i * 0.07 + 0.2}s">${I(SPORT_IC[k])}</span>`).join("")}</div>
        <h1><span style="--d:.25s">Seu treino.</span><span style="--d:.4s">Sua cidade.</span><span class="hl" style="--d:.55s">Seu jogo.</span></h1>
        <p style="--d:.7s">Grave com GPS, conquiste territ\xF3rios no seu bairro, suba de liga e treine junto com a sua galera.</p>
        <div class="wel-feats" style="--d:.8s"><span>${I("flag")}Territ\xF3rios</span><span>${I("trophy")}Ligas e miss\xF5es</span><span>${I("users")}Amigos</span></div>
        <div class="wel-cta" style="--d:.95s">
          <button class="btn wel-main" data-act="gateAuth" data-v="signup">Criar conta gr\xE1tis ${I("chevronRight")}</button>
          ${st.google !== !1 ? `<button class="btn wel-glass" data-act="loginGoogle">${this.GOOGLE_G}Continuar com Google</button>` : ""}
          <button class="wel-link" data-act="gateAuth" data-v="signin">J\xE1 tem conta? <b>Entrar</b></button>
          <p class="wel-legal">Ao continuar, voc\xEA aceita os <button data-act="legal" data-v="terms">Termos de Uso</button> e a <button data-act="legal" data-v="privacy">Pol\xEDtica de Privacidade</button>.</p>
        </div>
      </div>
    </main>`,
      !1,
    ),
      this.gateVideo());
  },
  authx(mode) {
    ((mode = mode || App.authMode || "signup"),
      (App.authMode = mode),
      (App.tab = "gate"),
      (App.gateStep = "auth"));
    const up = mode === "signup",
      st = Cloud.settings || {};
    (this.render(
      `<main class="gate ax">
      ${this.gateBg("blur")}
      <div class="ax-top"><button class="ax-back" data-act="gateBack" aria-label="Voltar">${I("chevronLeft")}</button>${this.brand()}<span style="width:40px"></span></div>
      <div class="ax-head"><span class="ax-kick">${up ? "Comece gr\xE1tis" : "Bom te ver de novo"}</span><h1>${up ? "Crie sua conta" : "Entre no JustGo"}</h1><p>${up ? "Seus treinos ficam salvos na nuvem e voc\xEA j\xE1 entra no ranking da sua cidade." : "Seus treinos, ligas e amigos est\xE3o te esperando."}</p></div>
      <section class="ax-sheet">
        <div class="ax-seg"><button class="${up ? "" : "on"}" data-act="gateAuth" data-v="signin">Entrar</button><button class="${up ? "on" : ""}" data-act="gateAuth" data-v="signup">Criar conta</button><i style="transform:translateX(${up ? 100 : 0}%)"></i></div>
        ${up ? `<label class="ax-terms"><input type="checkbox" id="authTerms"><span class="ax-box">${I("check")}</span><span>Li e concordo com os <button type="button" data-act="legal" data-v="terms">Termos de Uso</button> e a <button type="button" data-act="legal" data-v="privacy">Pol\xEDtica de Privacidade</button>, e tenho 13 anos ou mais.</span></label>` : ""}
        ${st.google !== !1 ? `<button class="btn ax-google" data-act="loginGoogle">${this.GOOGLE_G}Continuar com Google</button><div class="ax-or"><span>ou com e-mail</span></div>` : ""}
        <form id="authForm" class="ax-form" autocomplete="on" novalidate>
          <label class="ax-field"><span class="ax-ic">${I("mail")}</span><input id="authEmail" type="email" inputmode="email" autocomplete="email" placeholder="Seu e-mail" required></label>
          <label class="ax-field"><span class="ax-ic">${I("lock")}</span><input id="authPass" type="password" autocomplete="${up ? "new-password" : "current-password"}" placeholder="${up ? "Crie uma senha (6+ caracteres)" : "Sua senha"}" minlength="6" required><button type="button" class="ax-eye" data-act="pwToggle" aria-label="Mostrar senha">${I("eyeOff")}</button></label>
          ${up ? '<div class="ax-str" id="pwStr"><i></i><i></i><i></i><i></i><span>Use letras e n\xFAmeros</span></div>' : ""}
          <div class="auth-err" id="authErr" hidden></div>
          <button type="submit" class="btn ax-submit" id="authBtn">${up ? "Criar conta" : "Entrar"}</button>
        </form>
        ${up ? '<p class="ax-note">Seu treino e sua localiza\xE7\xE3o s\xF3 s\xE3o usados para o app funcionar. Veja a Pol\xEDtica de Privacidade.</p>' : '<button class="ax-forgot" data-act="forgot">Esqueci minha senha</button><p class="ax-note">Ao entrar, voc\xEA aceita os <button data-act="legal" data-v="terms">Termos de Uso</button> e a <button data-act="legal" data-v="privacy">Pol\xEDtica de Privacidade</button>.</p>'}
        <p class="ax-switch">${up ? "J\xE1 tem conta?" : "Ainda n\xE3o tem conta?"} <button data-act="gateAuth" data-v="${up ? "signin" : "signup"}">${up ? "Entrar" : "Criar agora"}</button></p>
      </section>
    </main>`,
      !1,
    ),
      this.gateVideo());
    const pw = $("#authPass"),
      bar = $("#pwStr");
    pw &&
      bar &&
      pw.addEventListener("input", () => {
        const v = pw.value,
          s = (v.length >= 6) + (v.length >= 10) + (/\d/.test(v) && /[a-z]/i.test(v)) + /[^a-z0-9]/i.test(v);
        ((bar.dataset.s = v ? s : ""),
          (bar.querySelector("span").textContent = v
            ? s <= 1
              ? "Senha fraca"
              : s === 2
                ? "Senha ok"
                : s === 3
                  ? "Senha forte"
                  : "Senha muito forte"
            : "Use letras e n\xFAmeros"));
      });
  },
  setup(step = 0) {
    ((App.tab = "gate"), (App.gateStep = "setup"), (App.setupStep = step));
    const P = Store.data.profile,
      S =
        App.setupData ||
        (App.setupData = {
          name: (Cloud.me && Cloud.me.name) || (P.name && P.name !== "Atleta" ? P.name : ""),
          user: (Cloud.me && Cloud.me.username) || "",
          city: (Cloud.me && Cloud.me.city) || P.city || Store.data.lastCity || "",
          sports: P.sports && P.sports.length ? [...P.sports] : ["run"],
          exp: P.experience || "iniciante",
          goal: P.goalWeek || 10,
        }),
      steps = ["Perfil", "Esportes"],
      pct = ((Math.min(step, 1) + 1) / steps.length) * 100,
      head = (k, t, p) =>
        `<div class="su-head"><span class="su-kick">${k}</span><h1>${t}</h1><p>${p}</p></div>`;
    let body = "";
    if (step === 0)
      body = `${head("Passo 1 de 2", "Como a galera vai te achar?", "Seu nome e @ aparecem no feed, nos rankings e no mapa de territ\xF3rios.")}
        <div class="su-av"><div class="su-av-c" id="suAv">${esc((S.name || "J")[0].toUpperCase())}</div><small>Voc\xEA coloca sua foto depois, no Perfil</small></div>
        <label class="su-field"><span>Nome</span><input id="suName" value="${esc(S.name)}" placeholder="Como voc\xEA quer ser chamado" autocomplete="name" maxlength="40"></label>
        <label class="su-field"><span>Nome de usu\xE1rio</span><div class="su-at"><b>@</b><input id="suUser" value="${esc(S.user)}" placeholder="ex.: lucas.corre" autocapitalize="off" autocomplete="off" maxlength="20"></div><small id="suUserMsg">Letras, n\xFAmeros, ponto e _</small></label>
        <label class="su-field"><span>Cidade</span><div class="su-at"><b>${I("mapPin", "xs")}</b><input id="suCity" value="${esc(S.city)}" placeholder="ex.: Vit\xF3ria" maxlength="40"></div><small>Para o ranking e os territ\xF3rios da sua regi\xE3o</small></label>`;
    else if (step === 1)
      body = `${head("Passo 2 de 2", "O que voc\xEA pratica?", "Escolha quantos quiser. As miss\xF5es e o In\xEDcio se ajustam a eles.")}
        <div class="su-sports">${Object.entries(CONFIG.sports)
          .map(
            ([k, s]) =>
              `<button class="su-sp ${S.sports.includes(k) ? "on" : ""}" style="--c:${s.color}" data-act="suSport" data-v="${k}"><span>${I(SPORT_IC[k])}</span><b>${s.name}</b><i>${I("check")}</i></button>`,
          )
          .join("")}</div>
        <div class="su-lab">Seu n\xEDvel</div>
        <div class="su-exp">${[
          ["iniciante", "Iniciante", "Estou come\xE7ando"],
          ["intermediario", "Intermedi\xE1rio", "Treino toda semana"],
          ["avancado", "Avan\xE7ado", "Provas e metas altas"],
        ]
          .map(
            ([k, n, d]) =>
              `<button class="${S.exp === k ? "on" : ""}" data-act="suExp" data-v="${k}"><b>${n}</b><small>${d}</small></button>`,
          )
          .join("")}</div>`;
    else {
      const sugg =
        S.exp === "avancado" ? [30, 50, 80] : S.exp === "intermediario" ? [15, 25, 40] : [5, 10, 20];
      body = `${head("Passo 3 de 3", "Qual a sua meta semanal?", "Ela aparece no In\xEDcio com um anel que enche a cada treino. D\xE1 pra mudar quando quiser.")}
        <div class="su-goal"><button class="su-pm" data-act="suGoal" data-v="-1" aria-label="Menos">${I("minus")}</button><div><b class="num" id="suGoalN">${S.goal}</b><span>km por semana</span></div><button class="su-pm" data-act="suGoal" data-v="1" aria-label="Mais">${I("plus")}</button></div>
        <div class="su-chips">${sugg.map((v, i) => `<button class="${S.goal === v ? "on" : ""}" data-act="suGoalSet" data-v="${v}">${v} km<small>${["Leve", "Equilibrada", "Puxada"][i]}</small></button>`).join("")}</div>
        <div class="su-sum">${I("sparkles")}<span>Com ${S.goal} km por semana voc\xEA fecha cerca de <b>${Math.max(1, Math.round(S.goal * 4.3))} km por m\xEAs</b> e j\xE1 come\xE7a com 3 miss\xF5es valendo XP.</span></div>`;
    }
    if (
      (this.render(
        `<main class="gate su">
      <div class="su-top"><button class="ax-back dark" data-act="${step ? "suStep" : "gateLogout"}" data-v="${step - 1}" aria-label="Voltar">${I("chevronLeft")}</button><div class="su-prog"><i style="width:${pct}%"></i></div><span class="su-n">${Math.min(step, 1) + 1}/2</span></div>
      <div class="su-body">${body}</div>
      <div class="su-foot"><div class="auth-err" id="suErr" hidden></div><button class="btn su-next" id="suNext" data-act="suNext">${step < 1 ? "Continuar" : "Come\xE7ar a treinar"} ${I("chevronRight")}</button></div>
    </main>`,
        !1,
      ),
      step === 0)
    ) {
      const n = $("#suName"),
        u = $("#suUser"),
        av = $("#suAv"),
        slug = (s) =>
          s
            .toLowerCase()
            .normalize("NFD")
            .replace(/[̀-ͯ]/g, "")
            .replace(/\s+/g, ".")
            .replace(/[^a-z0-9_.]/g, "")
            .replace(/\.{2,}/g, ".")
            .replace(/^\.|\.$/g, "")
            .slice(0, 20);
      let touched = !!S.user;
      (n.addEventListener("input", () => {
        ((S.name = n.value),
          (av.textContent = (n.value.trim() || "J")[0].toUpperCase()),
          touched || ((u.value = slug(n.value)), (S.user = u.value), this.suCheck()));
      }),
        u.addEventListener("input", () => {
          touched = !0;
          const c = u.value.toLowerCase().replace(/[^a-z0-9_.]/g, "");
          (c !== u.value && (u.value = c), (S.user = c), this.suCheck());
        }),
        $("#suCity").addEventListener("input", (e) => {
          S.city = e.target.value;
        }),
        S.name || setTimeout(() => n.focus(), 350),
        S.user && this.suCheck());
    }
  },
  suCheck() {
    clearTimeout(this._suT);
    const m = $("#suUserMsg"),
      u = (App.setupData || {}).user || "";
    if (m) {
      if (((m.className = ""), u.length < 3)) {
        ((m.textContent = "M\xEDnimo de 3 caracteres"), (App.userOk = !1));
        return;
      }
      ((m.textContent = "Conferindo\u2026"),
        (this._suT = setTimeout(async () => {
          try {
            const { data } = await Cloud.sb.from("profiles").select("id").eq("username", u).maybeSingle();
            if (((App.setupData || {}).user || "") !== u) return;
            const free = !data || (Cloud.user && data.id === Cloud.user.id);
            ((App.userOk = free),
              (m.className = free ? "ok" : "bad"),
              (m.innerHTML = free
                ? `${I("check", "xs")} @${esc(u)} est\xE1 livre`
                : `@${esc(u)} j\xE1 est\xE1 em uso`));
          } catch {
            ((App.userOk = !0), (m.textContent = "Letras, n\xFAmeros, ponto e _"));
          }
        }, 380)));
    }
  },
});
