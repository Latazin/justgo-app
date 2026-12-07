/* JustGo 3.0 · Shell
   Cabeçalho (.ab) e barra de abas (.tb) do app. Fonte única: nenhuma outra
   parte do código deve desenhar cabeçalho ou barra inferior. */
(() => {
  const NAV = V8.NAV;
  const tab = (v, label) =>
    `<button class="tb-i" data-act="${v === "profile" ? "navProfile" : "go"}" data-v="${v}" aria-label="${label}">` +
    `<svg class="o" viewBox="0 0 24 24" aria-hidden="true">${NAV[v][0]}</svg>` +
    `<svg class="f" viewBox="0 0 24 24" aria-hidden="true">${NAV[v][1]}</svg>` +
    `<span>${label}</span></button>`;

  V8.navHtml = function () {
    return (
      `<div class="tb">` +
      tab("home", "In\xEDcio") +
      tab("mapa", "Mapa") +
      `<button class="tb-go" data-act="go" data-v="record" aria-label="Gravar treino"><span>GO</span></button>` +
      tab("social", "Social") +
      tab("profile", "Perfil") +
      `</div>`
    );
  };

  /* Cabeçalho das abas principais.
     opts.brand: mostra o logotipo no lugar do título. */
  UI.header = function (title, extra = "", opts = {}) {
    const D = Store.data,
      s = Game.streakDays(),
      login = Cloud.configured() && Cloud.ready && !Cloud.loggedIn(),
      shield = Game.shieldUsedThisWeek,
      left = opts.brand ? this.brand() : "",
      chips =
        `<button class="ab-chip" data-act="go" data-v="progress" aria-label="Ofensiva: ${s} ${s === 1 ? "dia" : "dias"}">${I(shield ? "shield" : "flame")}<b class="num">${s}</b></button>` +
        `<button class="ab-chip" data-act="sub" data-v="progress:shop" aria-label="${D.coins} moedas">${I("coin")}<b class="num">${D.coins}</b></button>`,
      bell = Cloud.loggedIn()
        ? `<button class="ab-ic bell" data-act="go" data-v="notifs" aria-label="Notifica\xE7\xF5es">${I("bell")}<i class="bell-dot" id="bellBadge" ${Cloud.unread ? "" : "hidden"}>${Cloud.unread > 9 ? "9+" : Cloud.unread || ""}</i></button>`
        : "",
      right = login
        ? `<button class="ab-login" data-act="go" data-v="account">Entrar</button>`
        : `${bell}<button class="ab-ava" data-act="go" data-v="profile" aria-label="Perfil">${this.avatar("xs")}</button>`;
    Cloud.loggedIn() && setTimeout(() => Cloud.refreshNotifs(), 0);
    return (
      `<header class="ab${opts.brand ? " is-brand" : ""}"><div class="ab-l">${left}</div><div class="ab-r">${extra}${chips}${right}</div></header>` +
      (!opts.brand && title
        ? `<div class="ab-title"><h1>${title}</h1>${opts.sub ? `<p>${opts.sub}</p>` : ""}</div>`
        : "")
    );
  };

  /* Cabeçalho de telas internas, com voltar. */
  UI.back = function (to, title, right = "") {
    return `<header class="ab sub"><div class="ab-l"><button class="ab-back back" data-act="go" data-v="${to}" aria-label="Voltar">${I("chevronLeft")}</button><b class="ab-t">${title}</b></div><div class="ab-r">${right}</div></header>`;
  };

  UI.brand = function () {
    return `<span class="ab-brand">${MARK("sm")}<span>JustGo</span></span>`;
  };
})();
