"use strict";
/* Guía de controles: teclado / mando y gestos táctiles (incluido el Rayo Magnético).
   Se abre desde "❓ Controles" de la barra (o del menú ⚙ en móvil) y desde el botón "?" de los
   controles táctiles. Mientras está abierta, la partida queda en pausa. */

function initHelpOverlay(engine) {
  const overlay = document.getElementById("helpOverlay");
  if (!overlay) return null;
  const api = {
    open() {
      engine.sound.initContext();
      engine.setPause("help", true);
      overlay.classList.add("visible");
      document.body.classList.add("help-open");
      const titleBar = document.getElementById("titleBar");
      if (titleBar) titleBar.classList.remove("menu-open");
    },
    close() {
      engine.setPause("help", false);
      overlay.classList.remove("visible");
      document.body.classList.remove("help-open");
      engine.canvas.focus();
    }
  };
  for (const id of ["helpBtn", "menuHelpBtn"]) {
    const b = document.getElementById(id);
    if (b) b.addEventListener("click", () => api.open());
  }
  const close = document.getElementById("btnCloseHelp");
  if (close) close.addEventListener("click", () => api.close());
  window.addEventListener("keydown", (e) => {
    if (overlay.classList.contains("visible") && (e.code === "Escape" || e.code === "Enter")) {
      api.close();
      e.preventDefault(); // el resto de paneles ignoran esta pulsación
    }
  });
  window.CosmoHelp = api;
  return api;
}
