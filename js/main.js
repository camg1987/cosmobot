"use strict";
/* Arranque, adaptación responsive (16:9 sin recortes) y bucle principal.
   Los controles táctiles viven en js/input/touch-controls.js y el mando en js/input/gamepad.js. */

/* =======================================================================
   11. ARRANQUE DEL BUCLE PRINCIPAL (60 FPS con deltaTime seguro)
   ======================================================================= */
const canvas = document.getElementById("gameCanvas");
GFX.attach(canvas); // nitidez en pantallas de alta densidad (js/core/gfx.js)
const engine = new GameEngine(canvas);
initZoomControl(engine, canvas); // barra de zoom (js/ui/zoom-control.js)
const touchUI = initTouchControls(engine); // joystick flotante + gestos + botones contextuales
initPauseMenu(engine); // pausa, segundo plano y botón atrás de Android (js/ui/pause-menu.js)
initHelpOverlay(engine); // guía de controles (teclado / mando / táctil)
initSettingsOverlay(engine); // ajustes (js/ui/settings-overlay.js)
initExtrasOverlay(engine); // modos extra, récords y logros (js/ui/extras-overlay.js)
initDebug(engine); // ?debug=1 (js/ui/debug.js)
Achievements.check(engine); // logros que ya se cumplían con guardados anteriores
HardwareRewards.check(engine);

/* PWA: el service worker (sw.js) sólo funciona servido por http(s); en file:// o en un
   WebView que carga ficheros locales simplemente no se registra. */
if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}

/* =======================================================================
   12. ADAPTACIÓN MÓVIL RESPONSIVE (16:9)
   - Mantiene la resolución lógica interna (1120x630) escalando 16:9 sobre #000
   - Usa el alto dinámico real (visualViewport ≈ 100dvh) descontando las zonas seguras
     (notch / barra de gestos) para que nada quede cortado arriba ni abajo
   ======================================================================= */
(function initResponsiveViewport() {
  const wrapper = document.getElementById("canvasWrapper");
  const fullscreenBtn = document.getElementById("fullscreenBtn");
  // Sonda para leer env(safe-area-inset-*) desde JS
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;visibility:hidden;pointer-events:none;top:0;left:0;" +
    "padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);";
  document.body.appendChild(probe);

  function syncResponsiveViewport() {
    const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    const isCoarse = window.matchMedia && window.matchMedia("(hover: none) and (pointer: coarse)").matches;
    const vv = window.visualViewport;
    const vw = vv ? vv.width : window.innerWidth;
    const vh = vv ? vv.height : window.innerHeight;
    const isCompact = isFs || isCoarse || vh <= 620 || vw <= 860;

    document.body.classList.toggle("compact-mode", isCompact);
    document.documentElement.style.setProperty("--app-h", `${Math.round(vh)}px`);
    if (fullscreenBtn) {
      fullscreenBtn.classList.toggle("active", isFs);
      fullscreenBtn.textContent = isFs ? "⛶ Salir" : "⛶ Pantalla";
    }
    if (!wrapper) return;

    if (isCompact) {
      const cs = getComputedStyle(probe);
      const safeX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
      const safeY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
      const availW = Math.max(200, vw - safeX);
      const availH = Math.max(120, vh - safeY);
      const aspect = CANVAS_WIDTH / CANVAS_HEIGHT; // 16:9
      let targetW = availW;
      let targetH = availW / aspect;
      if (targetH > availH) {
        targetH = availH;
        targetW = availH * aspect;
      }
      wrapper.style.width = `${Math.floor(targetW)}px`;
      wrapper.style.height = `${Math.floor(targetH)}px`;
    } else {
      wrapper.style.width = "";
      wrapper.style.height = "";
    }
    // Ancho real del lienzo: el botón ⚙ Menú escala su texto con él (css · .mobile-menu-btn)
    wrapper.style.setProperty("--canvas-w", `${Math.round(wrapper.getBoundingClientRect().width) || CANVAS_WIDTH}px`);
  }

  window.addEventListener("resize", syncResponsiveViewport);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", syncResponsiveViewport);
  window.addEventListener("orientationchange", () => {
    setTimeout(syncResponsiveViewport, 60);
    setTimeout(syncResponsiveViewport, 350); // algunos Android informan del tamaño final tarde
  });
  document.addEventListener("fullscreenchange", syncResponsiveViewport);
  document.addEventListener("webkitfullscreenchange", syncResponsiveViewport);
  syncResponsiveViewport();
})();

let lastTimestamp = performance.now();
// En ?autotest=1 el bucle va por temporizador: los navegadores headless con tiempo virtual no
// disparan requestAnimationFrame de forma continua
const nextFrame = engine.debug && (engine.debug.test || engine.debug.timerLoop)
  ? (fn) => setTimeout(() => fn(performance.now()), 16)
  : (fn) => requestAnimationFrame(fn);
function gameLoop(timestamp) {
  const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.05);
  lastTimestamp = timestamp;

  engine.update(dt);
  engine.render();
  touchUI.sync();

  nextFrame(gameLoop);
}

nextFrame(gameLoop);
