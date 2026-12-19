"use strict";
/* Panel de Ajustes (⚙ del menú principal, de la barra superior o del menú de pausa).

   Pestañas: Audio (volúmenes) · Gráficos (calidad, nitidez, FPS) · Accesibilidad (temblor,
   destellos, alto contraste, modo asistido, tutorial y vibración) · Táctil (tamaño, opacidad,
   modo zurdo) · Partida (exportar / importar el guardado, borrar fantasmas, reiniciar).
   Cada cambio se guarda al instante en saveData.settings y se aplica con engine.applySettings().
   Mientras está abierto durante una partida, el juego queda en pausa. */

function initSettingsOverlay(engine) {
  const $ = (id) => document.getElementById(id);
  const overlay = $("settingsOverlay");
  const body = $("settingsBody");
  const tabs = $("settingsTabs");
  if (!overlay || !body) return null;
  let tab = "audio";

  const S = () => engine.saveData.settings;
  const set = (key, value) => {
    S()[key] = value;
    engine.saveSettings();
  };

  /* ---------- Constructores de filas ---------- */
  function row(label, hint, control) {
    const r = document.createElement("div");
    r.className = "set-row";
    const l = document.createElement("div");
    l.className = "set-label";
    l.innerHTML = `<b>${label}</b>${hint ? `<small>${hint}</small>` : ""}`;
    r.appendChild(l);
    r.appendChild(control);
    return r;
  }

  function slider(key, label, hint, min, max, step, fmt) {
    const wrap = document.createElement("div");
    wrap.className = "set-slider";
    const input = document.createElement("input");
    input.type = "range";
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(S()[key]);
    const out = document.createElement("output");
    out.textContent = fmt(S()[key]);
    input.addEventListener("input", () => {
      const v = Number(input.value);
      out.textContent = fmt(v);
      set(key, v);
    });
    input.addEventListener("change", () => {
      if (key === "sfxVol" || key === "masterVol") engine.sound.playCoinPickup();
      Haptics.play("ui");
    });
    wrap.appendChild(input);
    wrap.appendChild(out);
    return row(label, hint, wrap);
  }

  function toggle(key, label, hint, onChange) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "set-toggle";
    const paint = () => {
      const on = Boolean(S()[key]);
      b.classList.toggle("on", on);
      b.textContent = on ? "ON" : "OFF";
      b.setAttribute("aria-pressed", on ? "true" : "false");
    };
    paint();
    b.addEventListener("click", () => {
      set(key, !S()[key]);
      paint();
      Haptics.play("ui");
      if (onChange) onChange(S()[key]);
    });
    return row(label, hint, b);
  }

  function choice(key, label, hint, options) {
    const wrap = document.createElement("div");
    wrap.className = "set-choice";
    const paint = () => {
      for (const btn of wrap.children) btn.classList.toggle("on", btn.dataset.value === S()[key]);
    };
    for (const [value, text] of options) {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.value = value;
      b.textContent = text;
      b.addEventListener("click", () => {
        set(key, value);
        paint();
        Haptics.play("ui");
      });
      wrap.appendChild(b);
    }
    paint();
    return row(label, hint, wrap);
  }

  function button(label, hint, text, cls, onClick) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `shop-action-btn ${cls || ""}`;
    b.textContent = text;
    b.addEventListener("click", onClick);
    return row(label, hint, b);
  }

  const pct = (v) => `${Math.round(v * 100)} %`;

  /* ---------- Pestañas ---------- */
  function render() {
    body.innerHTML = "";
    if (tabs) for (const b of tabs.children) b.classList.toggle("active", b.dataset.tab === tab);
    const add = (el) => body.appendChild(el);

    if (tab === "audio") {
      add(slider("masterVol", "Volumen general", null, 0, 1, 0.05, pct));
      add(slider("musicVol", "Música", "M activa / silencia la música", 0, 1, 0.05, pct));
      add(slider("sfxVol", "Efectos de sonido", null, 0, 1, 0.05, pct));
    } else if (tab === "video") {
      add(choice("quality", "Calidad gráfica", "Automática baja la calidad sola si el móvil no llega a 60 FPS. Baja: sin sombras difusas ni luces.", [
        ["auto", "Auto"], ["high", "Alta"], ["medium", "Media"], ["low", "Baja"]
      ]));
      add(choice("resolution", "Nitidez (pantallas de alta densidad)", "Más nitidez = más trabajo para la GPU. Auto: hasta ×2.", [
        ["auto", "Auto"], ["max", "Máxima"], ["balanced", "Equilibrada"], ["low", "Rendimiento"]
      ]));
      add(toggle("showFps", "Mostrar FPS", "Contador de rendimiento en la esquina inferior derecha"));
    } else if (tab === "access") {
      add(toggle("reduceShake", "Menos temblor de pantalla", "Reduce la sacudida de cámara al 25 %"));
      add(toggle("reduceFlash", "Menos destellos", "Sin destellos de impacto ni separación RGB"));
      add(toggle("highContrast", "Alto contraste", "Contorno blanco/negro en peligros y disparos enemigos y marca magenta en los enemigos (ayuda con daltonismo)"));
      add(toggle("assist", "Modo asistido", "+2 núcleos de vida en todos los sectores. Se indica en el resumen del sector."));
      add(toggle("tutorial", "Tutorial del Sector 01", "Guía paso a paso mientras no se complete", (on) => {
        if (on) engine.saveData.tutorialDone = false;
        SaveManager.save(engine.saveData);
      }));
      add(toggle("haptics", "Vibración", Haptics.supported ? "Al recibir daño, golpes fuertes, Giga, logros..." : "Este dispositivo no admite vibración"));
      add(slider("hapticStrength", "Intensidad de vibración", null, 0.3, 1.5, 0.1, pct));
    } else if (tab === "touch") {
      add(slider("touchScale", "Tamaño de los botones", null, 0.75, 1.4, 0.05, pct));
      add(slider("touchOpacity", "Opacidad de los controles", null, 0.35, 1, 0.05, pct));
      add(toggle("touchLefty", "Modo zurdo", "Botones a la izquierda y joystick a la derecha"));
      const note = document.createElement("p");
      note.className = "set-note";
      note.textContent = "Los controles táctiles se activan solos al tocar la pantalla; también desde «🎮 Táctil» en la barra superior.";
      add(note);
    } else if (tab === "save") {
      renderSaveTab(add);
    }
  }

  /* Código maestro (js/core/master-key.js): abre todos los portales para probar y se vuelve a bloquear */
  function renderMasterKey(add) {
    if (typeof MasterKey === "undefined") return;
    if (MasterKey.isActive()) {
      add(button("🔓 Modo maestro ACTIVO", "Todos los portales están abiertos (sectores, Sector Ω y créditos). Al volver a bloquear, la partida vuelve exactamente a como estaba antes de activarlo: lo conseguido en modo maestro se descarta.", "🔒 Volver a bloquear", "danger", () => {
        if (!window.confirm("¿Volver a bloquear? La partida vuelve a como estaba al activar el modo maestro.")) return;
        MasterKey.deactivate(engine);
        engine.sound.playShopBuy();
        Toast.show("🔒 Portales bloqueados", "Tu partida vuelve a estar como antes del modo maestro", "info");
        render();
      }));
      return;
    }
    const wrap = document.createElement("div");
    wrap.className = "set-choice";
    const input = document.createElement("input");
    input.type = "password";
    input.className = "set-code master-code";
    input.placeholder = "Código maestro";
    input.autocomplete = "off";
    input.spellcheck = false;
    const go = document.createElement("button");
    go.type = "button";
    go.textContent = "🔑 Aplicar";
    const apply = () => {
      if (!MasterKey.matches(input.value)) {
        input.value = "";
        engine.sound.playShopError();
        Haptics.play("denied");
        Toast.show("🔑 Código incorrecto", "", "error");
        return;
      }
      MasterKey.activate(engine);
      engine.sound.playHardware();
      Toast.show("🔓 MODO MAESTRO ACTIVADO", "Todos los portales del Hub están abiertos", "reward");
      render();
    };
    go.addEventListener("click", apply);
    input.addEventListener("keydown", (ev) => {
      ev.stopPropagation(); // que las teclas no muevan a CosmoBot
      if (ev.key === "Enter") apply();
    });
    wrap.appendChild(input);
    wrap.appendChild(go);
    add(row("Código maestro", "Para probar: abre todos los portales sin tocar tu partida (se puede volver a bloquear)", wrap));
  }

  function renderSaveTab(add) {
    const save = engine.saveData;
    const info = document.createElement("p");
    info.className = "set-note";
    info.textContent = `Partida v${SAVE_VERSION} · ◈ ${save.dataBits} · ${save.completedLevels.length} sectores · ${Achievements.count(save)}/${ACHIEVEMENTS.length} logros · ${Math.round(save.stats.playTime / 60)} min jugados`;
    add(info);
    renderMasterKey(add);

    const area = document.createElement("textarea");
    area.className = "set-code";
    area.rows = 3;
    area.spellcheck = false;
    area.placeholder = "Pega aquí un código COSMO2:… para importar una partida";
    add(area);

    add(button("Exportar partida", "Copia este código y guárdalo: sirve para pasar la partida a otro dispositivo o como copia de seguridad", "📤 Generar código", "", () => {
      const code = SaveManager.exportCode(engine.saveData);
      area.value = code;
      area.focus();
      area.select();
      const done = () => Toast.show("📤 Código copiado", "Guárdalo en un lugar seguro", "info");
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(done).catch(() => Toast.show("📤 Código generado", "Cópialo del cuadro de texto", "info"));
      } else {
        try {
          document.execCommand("copy");
          done();
        } catch (_) {
          Toast.show("📤 Código generado", "Cópialo del cuadro de texto", "info");
        }
      }
    }));

    add(button("Importar partida", "Sustituye la partida actual por la del código (se guarda una copia de seguridad antes)", "📥 Importar código", "buy", () => {
      let data;
      try {
        data = SaveManager.importCode(area.value);
      } catch (err) {
        Toast.show("📥 No se pudo importar", err.message, "error");
        engine.sound.playShopError();
        return;
      }
      if (!window.confirm(`¿Sustituir tu partida actual por la importada? (◈ ${data.dataBits}, ${data.completedLevels.length} sectores)`)) return;
      SaveManager.backup(engine.saveData);
      engine.replaceSave(data);
      Toast.show("📥 Partida importada", `◈ ${data.dataBits} · ${data.completedLevels.length} sectores`, "reward");
      render();
    }));

    add(button("Borrar fantasmas", "Elimina las grabaciones de contrarreloj (no toca los récords)", "👻 Borrar", "", () => {
      if (!window.confirm("¿Borrar todos los fantasmas de contrarreloj?")) return;
      GhostStore.clearAll();
      Toast.show("👻 Fantasmas borrados", "", "info");
    }));

    add(button("Reiniciar progreso", "Empieza de cero. Se guarda una copia de seguridad antes (Importar no la usa: expórtala primero si la quieres conservar)", "⚠ Borrar partida", "danger", () => {
      if (!window.confirm("¿Borrar TODO el progreso? Esta acción no se puede deshacer desde el juego.")) return;
      if (!window.confirm("Última confirmación: ¿empezar una partida nueva?")) return;
      SaveManager.backup(engine.saveData);
      const fresh = SaveManager.defaults();
      fresh.settings = engine.saveData.settings; // los ajustes se conservan
      engine.replaceSave(fresh);
      Toast.show("Partida reiniciada", "Los ajustes se han conservado", "info");
      render();
    }));
  }

  if (tabs) {
    tabs.addEventListener("click", (e) => {
      const b = e.target.closest("[data-tab]");
      if (!b) return;
      tab = b.dataset.tab;
      render();
    });
  }

  const api = {
    open(which) {
      engine.sound.initContext();
      if (which) tab = which;
      engine.setPause("settings", true);
      render();
      overlay.classList.add("visible");
      document.body.classList.add("settings-open");
      const tb = $("titleBar");
      if (tb) tb.classList.remove("menu-open");
    },
    close() {
      overlay.classList.remove("visible");
      document.body.classList.remove("settings-open");
      engine.setPause("settings", false);
      if (!(window.CosmoPause && window.CosmoPause.isOpen())) engine.canvas.focus();
    },
    isOpen() {
      return overlay.classList.contains("visible");
    }
  };

  const close = $("btnCloseSettings");
  if (close) close.addEventListener("click", () => api.close());
  for (const id of ["btnOpenSettings", "settingsBtn"]) {
    const b = $(id);
    if (b) b.addEventListener("click", () => api.open());
  }
  window.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.code !== "Escape" || !api.isOpen()) return;
    if (document.getElementById("helpOverlay").classList.contains("visible")) return;
    api.close();
    e.preventDefault();
  });

  window.CosmoSettings = api;
  return api;
}
