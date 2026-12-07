/* JustGo 3.0 · Perfil (topo)
   Topo do perfil próprio: cabeçalho, identidade, números, ações, nível e
   destaques. As abas abaixo (Atividades, Visão geral, Conquistas, Ajustes)
   continuam em UI.profile. */
(() => {
  const SP = (k) => CONFIG.sports[k] || CONFIG.sports.run;

  UI.pfHero = function (acts, lv, L0, handle, city, medals, zones) {
    const P = Store.data.profile,
      km = Game.km(acts),
      streak = Game.streakDays(),
      now = new Date(),
      m0 = new Date(now.getFullYear(), now.getMonth(), 1).getTime(),
      month = acts.filter((a) => a.start >= m0),
      best5 = Object.values(Store.data.records || {}).find((x) => /5\s?k|5 km/i.test(x.label || "")),
      longest = acts.reduce((m, a) => (a.distance > (m ? m.distance : 0) ? a : m), null),
      hl = [
        ["Sequ\xEAncia", streak, streak === 1 ? "dia" : "dias", "go", "progress"],
        ["Este m\xEAs", Fmt.num(Game.km(month), 1), "km", "profTab", "stats"],
        [
          "Territ\xF3rio",
          zones.length ? Zones.areaTxt(Zones.totalArea()) : "0",
          zones.length ? `${zones.length} \xE1rea${zones.length > 1 ? "s" : ""}` : "\xE1reas",
          "go",
          "mapa",
        ],
        best5
          ? ["Melhor 5K", Fmt.time(best5.value), "recorde", "profTab", "achievements"]
          : longest
            ? ["Maior treino", Fmt.km(longest.distance), "km", "profTab", "achievements"]
            : ["Medalhas", medals, `de ${CONFIG.medals.length}`, "profTab", "achievements"],
      ],
      stats = Cloud.loggedIn()
        ? `<button data-act="profTab" data-v="activities"><b class="num">${acts.length}</b><small>treinos</small></button>
           <button data-act="profTab" data-v="stats"><b class="num">${Fmt.num(km, km < 100 ? 1 : 0)}</b><small>km</small></button>
           <button data-act="followList" data-v="followers"><b class="num" id="pfFollowers">–</b><small>seguidores</small></button>
           <button data-act="followList" data-v="following"><b class="num" id="pfFollowing">–</b><small>seguindo</small></button>`
        : `<button data-act="profTab" data-v="activities"><b class="num">${acts.length}</b><small>treinos</small></button>
           <button data-act="profTab" data-v="stats"><b class="num">${Fmt.num(km, km < 100 ? 1 : 0)}</b><small>km</small></button>
           <button data-act="go" data-v="mapa"><b class="num">${zones.length}</b><small>\xE1reas</small></button>
           <button data-act="profTab" data-v="achievements"><b class="num">${medals}</b><small>medalhas</small></button>`;
    return `<header class="ab x-pf-ab"><div class="ab-l"><b class="ab-t">Perfil</b></div><div class="ab-r">
        <button class="ab-ic" data-act="shareProfile" aria-label="Compartilhar perfil">${I("share")}</button>
        <button class="ab-ic" data-act="go" data-v="settings" aria-label="Configura\xE7\xF5es">${I("settings")}</button></div></header>
    <section class="pf3 me x-pf">
      <div class="xp-top">
        <button class="xp-ava" data-act="myPhoto" aria-label="Trocar foto de perfil">${this.avatar("xl")}<span class="xp-lv num" aria-label="N\xEDvel ${lv.l}">${lv.l}</span></button>
        <input type="file" id="photoIn" accept="image/*" hidden>
        <div class="xp-id">
          <h1 class="pf2-name">${esc(P.name || "Atleta")}${UI.vb(Cloud.user && Cloud.user.id, Cloud.me && Cloud.me.username)}</h1>
          <p>${[handle, city ? esc(city) : ""].filter(Boolean).join(" \xB7 ") || "Sem cidade definida"}</p>
        </div>
      </div>
      ${Pref("bio") ? `<p class="xp-bio">${esc(Pref("bio"))}</p>` : `<button class="xp-addbio" data-act="editProfile">Adicionar bio</button>`}
      <div class="xp-stats">${stats}</div>
      <div class="xp-actions">
        <button class="btn" data-act="editProfile">Editar perfil</button>
        <button class="btn" data-act="go" data-v="atleta">Seu atleta</button>
      </div>
      <button class="x-card xp-level" data-act="go" data-v="progress">
        <span class="xp-lvl-t"><b>N\xEDvel ${lv.l} \xB7 ${esc(Game.title(lv.l))}</b><span>Liga ${esc(L0.name)}${Pro.on() ? ' \xB7 <span class="pro-badge">PRO</span>' : ""}</span></span>
        <span class="xw-bar"><i style="width:${lv.pct}%"></i></span>
        <small class="num">${lv.txt} para o n\xEDvel ${lv.l + 1}</small>
      </button>
    </section>
    <div class="x-card xp-hl">${hl
      .map(
        ([lab, big, sub, act, v]) =>
          `<button data-act="${act}" data-v="${v}"><small>${lab}</small><b class="num">${big}</b><span>${sub}</span></button>`,
      )
      .join("")}</div>`;
  };
})();
