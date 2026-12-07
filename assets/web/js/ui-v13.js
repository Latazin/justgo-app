(() => {
  const ax0 = UI.authx.bind(UI);
  UI.authx = function (...a) {
    const r = ax0(...a),
      m = $("main.gate.ax");
    return (m && m.classList.add("ax13"), r);
  };
})();
