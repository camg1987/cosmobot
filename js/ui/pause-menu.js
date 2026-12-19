"use strict";
/* Menú de pausa, ciclo de vida de la app y botón «atrás» de Android.

   PAUSA: Esc / P, botón Start del mando, ⏸ de la barra o de los controles táctiles.
   Opciones: continuar, reiniciar sector, ajustes, controles, Hub y menú principal.

   CICLO DE VIDA (Android / móvil): al pasar a segundo plano (visibilitychange, pagehide o los
   eventos pause/resume de Cordova y Capacitor) la partida se pausa, el audio se suspende, la
   vibración se corta y se guarda. Al volver, el audio se reanuda pero el juego sigue en pausa
   hasta que el jugador pulse «Continuar» (nada de morir mientras la app estaba oculta).

   BOTÓN ATRÁS: en navegador / TWA se intercepta con el historial (popstate); en Cordova con el
   evento backbutton y en Capacitor con App.addListener("backButton"). Cierra el panel abierto,
   pausa la partida o vuelve al menú; en el menú principal sale de la app. */

function initPauseMenu(engine) {
  const $ = (id) => document.getElementById(id);
  const overlay = $("pauseOverlay");
  if (!overlay) return null;

  const visible = (id) => {
    const el = $(id);
    return Boolean(el && el.classList.contains("visible"));
  };

  function fillInfo() {
    const title = $("pauseTitle");
    const sub = $("pauseSub");
    const lv = engine.level;
    if (title) title.textContent = engine.inCredits ? "Créditos Finales" : engine.inHub ? "Hub Orbital" : lv.name;
    if (sub) {
      if (engine.inHub) {
        sub.textContent = `◈ ${engine.saveData.dataBits} Data-Bits · Hardware ${countHardware(engine.saveData)}/${totalHardware()}`;
      } else {
        const rec = Records.get(engine.saveData, lv);
        const parts = [`Tiempo ${formatTime(engine.elapsedTime)}`, `Núcleos ${engine.player.lives}/${engine.player.maxLives}`, `Impactos ${engine.levelHits}`];
        if (rec && rec.time) parts.push(`Récord ${formatTime(rec.time)} (${rec.rank})`);
        if (engine.runMode) parts.unshift(engine.runMode.label);
        sub.textContent = parts.join(" · ");
      }
    }
    const restart = $("btnPauseRestart");
    if (restart) restart.style.display = engine.inHub ? "none" : "";
  }

  const api = {
    isOpen() {
      return overlay.classList.contains("visible");
    },
    canOpen() {
      return engine.inGameplay() && !engine.transition.active;
    },
    open() {
      if (api.isOpen() || !api.canOpen()) return false;
      engine.sound.initContext();
      engine.setPause("menu", true);
      fillInfo();
      overlay.classList.add("visible");
      document.body.classList.add("pause-open");
      Haptics.play("ui");
      const first = $("btnPauseResume");
      if (first) first.focus({ preventScroll: true });
      return true;
    },
    /* silent: se cierra porque se sale de la partida (menú / Hub), no para reanudar */
    close(silent = false) {
      if (!api.isOpen()) {
        engine.setPause("menu", false);
        return;
      }
      overlay.classList.remove("visible");
      document.body.classList.remove("pause-open");
      engine.setPause("menu", false);
      if (!silent) engine.canvas.focus();
    },
    toggle() {
      if (api.isOpen()) api.close();
      else api.open();
    }
  };

  const on = (id, fn) => {
    const b = $(id);
    if (b) b.addEventListener("click", () => {
      engine.sound.initContext();
      fn();
    });
  };
  on("btnPauseResume", () => api.close());
  on("btnPauseRestart", () => {
    api.close(true);
    engine.loadLevel(engine.currentLevelIndex);
    engine.canvas.focus();
  });
  on("btnPauseSettings", () => window.CosmoSettings && window.CosmoSettings.open());
  on("btnPauseHelp", () => window.CosmoHelp && window.CosmoHelp.open());
  on("btnPauseHub", () => {
    api.close(true);
    engine.enterHub("iris");
  });
  on("btnPauseMenu", () => {
    api.close(true);
    engine.openMainMenu();
  });
  on("pauseBtn", () => {
    const tb = $("titleBar");
    if (tb) tb.classList.remove("menu-open");
    api.toggle();
  });

  // Teclado: Esc / P (si hay otro panel encima, ese panel gestiona su propio Esc)
  window.addEventListener("keydown", (e) => {
    if (e.code !== "Escape" && e.code !== "KeyP") return;
    if (e.defaultPrevented) return;
    if (visible("helpOverlay") || visible("settingsOverlay") || visible("extrasOverlay")) return;
    if (e.repeat) return;
    if (api.isOpen()) api.close();
    else if (api.open()) e.preventDefault();
  });

  /* ---------- Ciclo de vida: segundo plano ---------- */
  function goBackground() {
    if (engine.inGameplay()) api.open();
    engine.setPause("background", true);
    engine.sound.suspendForBackground();
    Haptics.stop();
    SaveManager.save(engine.saveData);
  }
  function goForeground() {
    engine.setPause("background", false);
    engine.sound.resumeFromBackground();
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) goBackground();
    else goForeground();
  });
  window.addEventListener("pagehide", () => SaveManager.save(engine.saveData));
  // Cordova / Capacitor (WebView nativo)
  document.addEventListener("pause", goBackground, false);
  document.addEventListener("resume", goForeground, false);

  /* ---------- Botón atrás ---------- */
  function closeTopPanel() {
    if (visible("helpOverlay")) {
      window.CosmoHelp.close();
      return true;
    }
    if (visible("settingsOverlay")) {
      window.CosmoSettings.close();
      return true;
    }
    if (visible("extrasOverlay")) {
      window.CosmoExtras.close();
      return true;
    }
    return false;
  }

  /* Devuelve true si el juego ha gestionado el «atrás»; false = dejar salir de la app */
  function handleBack() {
    if (closeTopPanel()) return true;
    if (api.isOpen()) {
      api.close();
      return true;
    }
    if (engine.state === "shop") {
      const b = $("btnCloseShop");
      if (b) b.click();
      return true;
    }
    if (api.open()) return true;
    if (engine.state === "completed" || engine.state === "gameover") {
      engine.openMainMenu();
      return true;
    }
    const tb = $("titleBar");
    if (tb && tb.classList.contains("menu-open")) {
      tb.classList.remove("menu-open");
      return true;
    }
    return false; // menú principal: salir
  }
  api.handleBack = handleBack;

  // Navegador / TWA: una entrada extra en el historial atrapa el «atrás»
  if (window.history && history.pushState) {
    try {
      history.replaceState({ cosmo: "root" }, "");
      history.pushState({ cosmo: "trap" }, "");
      window.addEventListener("popstate", () => {
        if (handleBack()) {
          history.pushState({ cosmo: "trap" }, "");
        } else {
          history.back(); // en el menú principal: salir de verdad
        }
      });
    } catch (_) {
      /* file:// en algunos WebView no permite pushState */
    }
  }
  // Cordova
  document.addEventListener("backbutton", (e) => {
    e.preventDefault();
    if (!handleBack() && navigator.app && navigator.app.exitApp) navigator.app.exitApp();
  }, false);
  // Capacitor (plugin App)
  try {
    const capApp = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
    if (capApp && capApp.addListener) {
      capApp.addListener("backButton", () => {
        if (!handleBack() && capApp.exitApp) capApp.exitApp();
      });
    }
  } catch (_) {
    /* sin Capacitor */
  }

  window.CosmoPause = api;
  return api;
}
