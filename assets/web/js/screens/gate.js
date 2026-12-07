/* JustGo 3.0 · Boas-vindas
   Primeira tela para quem não entrou. Login e cadastro continuam em
   UI.authx (ui-gate.js), com o visual de ds.css. */
(() => {
  const LOOP = "M84 196C58 156 66 96 124 78S250 54 288 98s16 104-40 124-122 22-164-26Z";
  const art = () => `<svg class="xg-art" viewBox="0 0 360 280" role="img" aria-label="Exemplo: um circuito fechado vira uma \xE1rea sua no mapa">
      <g class="st"><path d="M0 52h360M0 118h360M0 184h360M0 250h360M58 0v280M150 0v280M242 0v280M318 0v280"/></g>
      <path class="zone" d="${LOOP}"/>
      <path class="route" d="${LOOP}"/>
      <circle class="start" cx="84" cy="196" r="8"/>
      <g transform="translate(186 176)"><rect x="-70" y="-17" width="140" height="34" rx="8" class="tag"/><text y="6">Sua \xE1rea \xB7 0,42 km\xB2</text></g>
    </svg>`;

  /* Telas de entrada sem fundo decorativo. */
  UI.gateBg = () => "";

  UI.welcome = function () {
    App.tab = "gate";
    App.gateStep = "welcome";
    const st = Cloud.settings || {};
    this.render(
      `<main class="gate xg">
      <header class="xg-top">${this.brand()}</header>
      <section class="xg-hero">
        <div class="xg-card">${art()}</div>
        <h1>Seu treino vira territ\xF3rio.</h1>
        <p>Corra ou pedale, feche um circuito e a \xE1rea de dentro fica no seu nome no mapa da cidade. Suba de liga e dispute com a sua galera.</p>
      </section>
      <section class="xg-act">
        <button class="btn primary" data-act="gateAuth" data-v="signup">Criar conta gr\xE1tis</button>
        ${st.google !== !1 ? `<button class="btn" data-act="loginGoogle">${this.GOOGLE_G}Continuar com Google</button>` : ""}
        <button class="xg-in" data-act="gateAuth" data-v="signin">J\xE1 tem conta? <b>Entrar</b></button>
        <p class="xg-legal">Ao continuar, voc\xEA aceita os <button data-act="legal" data-v="terms">Termos de Uso</button> e a <button data-act="legal" data-v="privacy">Pol\xEDtica de Privacidade</button>.</p>
      </section>
    </main>`,
      !1,
    );
  };
})();
