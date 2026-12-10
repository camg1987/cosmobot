"use strict";
/* Controles táctiles híbridos (Android / móvil): gestos + botones contextuales.

   · Mitad IZQUIERDA: joystick flotante. El punto exacto del toque es el centro; deslizar en
     horizontal mueve a CosmoBot (zona muerta de 15 px). El anillo neón desaparece al soltar.
   · Mitad DERECHA: gestos evaluados en touchmove en cuanto superan 35 px (sin esperar al final):
       - Tocar y mantener: salta al instante y mantiene el propulsor (láser plantar) en el aire.
       - Deslizar izquierda / derecha: Dash / esquiva en esa dirección.
       - Deslizar hacia arriba: Mega Ataque Especial (si la barra está cargada).
       - Toque con dos dedos: Giga-Transformación (x5) si está disponible.
   · Botones (sólo los necesarios): FIRE (mantener) + toggle AUTO-FIRE, botón contextual
     (oculto salvo frente a un portal abierto del Hub o con una mecánica especial activa) y
     GIGA x5 (sólo si se compró y aún queda su carga en este nivel).
   · Rayo Magnético: tocar un objeto lanzable lo engancha; tocar un blanco (o deslizar desde el
     objeto hacia él) lo lanza con auto-aim ligero.
   Cada dedo se sigue por su Touch.identifier en e.changedTouches: mover con el pulgar izquierdo y
   saltar / disparar / deslizar con el derecho funciona a la vez. El teclado y el mando no cambian. */

const TOUCH_CFG = {
  deadzone: 15,        // px: zona muerta del joystick
  joyMax: 56,          // px: radio útil del anillo (más allá, el centro sigue al dedo)
  swipe: 35,           // px: umbral de gesto
  twoFingerWindow: 260 // ms entre los dos dedos para el toque doble
};

function initTouchControls(engine) {
  const $ = (id) => document.getElementById(id);
  const pad = $("touchPad");
  const ring = $("joyRing");
  const knob = $("joyKnob");
  const btnShoot = $("tbtnShoot");
  const btnCtx = $("tbtnContext");
  const ctxIcon = $("tbtnContextIcon");
  const ctxLabel = $("tbtnContextLabel");
  const btnGiga = $("tbtnGiga");
  const btnSuper = $("tbtnSuper");
  const autoBtn = $("autoFireBtn");
  const toggleBtn = $("touchToggleBtn");
  if (!pad) return { sync() {} };

  const input = engine.input;
  const touches = new Map(); // identifier → { kind, sx, sy, cx, cy, t0, swiped, holdsJump }
  const counts = { jump: 0, shoot: 0, ability: 0 };
  let joyId = null;
  const ui = { ctxKey: "", giga: null, superReady: null, auto: null, firing: null, visible: null };

  const isTouchDevice =
    "ontouchstart" in window ||
    navigator.maxTouchPoints > 0 ||
    (window.matchMedia && window.matchMedia("(hover: none) and (pointer: coarse)").matches);
  let visible = isTouchDevice;
  let userSetPref = false;

  // Vibración centralizada (Ajustes → Vibración e intensidad): js/core/haptics.js
  const vibrate = (ms = 15) => Haptics.pulse(ms);

  function setVisible(v) {
    visible = v;
    engine.touchMode = v;
    document.body.classList.toggle("touch-visible", v);
    pad.setAttribute("aria-hidden", v ? "false" : "true");
    if (toggleBtn) {
      toggleBtn.textContent = v ? "🎮 Táctil: ON" : "🎮 Táctil: OFF";
      toggleBtn.classList.toggle("active", v);
    }
    if (!v) resetAll(false);
  }

  /* ---------- Acciones ---------- */
  function jumpDown() {
    if (counts.jump++ === 0) {
      if (!input.jumpHeld) input.jumpJustPressed = true;
      input.jumpHeld = true;
    }
  }
  function jumpUp() {
    counts.jump = Math.max(0, counts.jump - 1);
    if (counts.jump === 0) input.jumpHeld = false;
  }
  function shootDown() {
    if (counts.shoot++ === 0) input.shootHeld = true;
    btnShoot.classList.add("pressed");
  }
  function shootUp() {
    counts.shoot = Math.max(0, counts.shoot - 1);
    if (counts.shoot === 0) {
      input.shootHeld = false;
      btnShoot.classList.remove("pressed");
    }
  }
  function abilityDown() {
    if (counts.ability++ === 0) {
      if (!input.abilityHeld) input.abilityJustPressed = true;
      input.abilityHeld = true;
    }
    btnCtx.classList.add("pressed");
  }
  function abilityUp() {
    counts.ability = Math.max(0, counts.ability - 1);
    if (counts.ability === 0) {
      input.abilityHeld = false;
      btnCtx.classList.remove("pressed");
    }
  }
  function superPress() {
    input.superJustPressed = true;
    vibrate(30);
  }
  function gigaPress() {
    input.gigaJustPressed = true;
    vibrate(30);
  }

  /* ---------- Joystick flotante ---------- */
  function showJoy(t) {
    const r = pad.getBoundingClientRect();
    ring.style.left = `${t.clientX - r.left}px`;
    ring.style.top = `${t.clientY - r.top}px`;
    knob.style.transform = "translate(-50%, -50%)";
    ring.classList.add("visible");
  }
  function moveJoy(st, t) {
    let dx = t.clientX - st.cx;
    const dy = t.clientY - st.cy;
    // Más allá del anillo el centro sigue al dedo (cambio de sentido instantáneo)
    if (Math.abs(dx) > TOUCH_CFG.joyMax) {
      st.cx = t.clientX - Math.sign(dx) * TOUCH_CFG.joyMax;
      dx = Math.sign(dx) * TOUCH_CFG.joyMax;
      const r = pad.getBoundingClientRect();
      ring.style.left = `${st.cx - r.left}px`;
    }
    input.left = dx < -TOUCH_CFG.deadzone;
    input.right = dx > TOUCH_CFG.deadzone;
    const ky = clamp(dy, -TOUCH_CFG.joyMax * 0.6, TOUCH_CFG.joyMax * 0.6);
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${ky}px))`;
    ring.classList.toggle("active", input.left || input.right);
  }
  function endJoy() {
    joyId = null;
    input.left = false;
    input.right = false;
    ring.classList.remove("visible", "active");
  }

  /* ---------- Gestos ---------- */
  function onStart(e) {
    engine.sound.initContext();
    const half = pad.getBoundingClientRect();
    const midX = half.left + half.width / 2;
    for (const t of e.changedTouches) {
      if (touches.has(t.identifier)) continue;
      const btn = t.target && t.target.closest ? t.target.closest("[data-touch]") : null;
      if (btn) {
        const kind = btn.getAttribute("data-touch");
        touches.set(t.identifier, { kind });
        vibrate();
        if (kind === "shoot") shootDown();
        else if (kind === "context") abilityDown();
        else if (kind === "giga") gigaPress();
        else if (kind === "super") superPress();
        else if (kind === "autofire") toggleAutoFire();
        else if (kind === "help" && window.CosmoHelp) window.CosmoHelp.open();
        else if (kind === "pause" && window.CosmoPause) {
          resetAll(false);
          window.CosmoPause.open();
        }
        continue;
      }
      if (engine.state === "level_intro") {
        engine.skipIntro();
        touches.set(t.identifier, { kind: "none" });
        continue;
      }
      if (engine.state !== "playing") {
        touches.set(t.identifier, { kind: "none" });
        continue;
      }
      // Rayo Magnético: tocar el objeto (engancha) o el blanco (lanza)
      const w = engine.screenToWorld(t.clientX, t.clientY);
      const mag = engine.magnet.touchStart(w.x, w.y);
      if (mag === "swipe") {
        touches.set(t.identifier, { kind: "magnet", sx: t.clientX, sy: t.clientY, swiped: false });
        continue;
      }
      if (mag) {
        vibrate(20);
        touches.set(t.identifier, { kind: "none" });
        continue;
      }
      // Modo zurdo (Ajustes → Táctil): el joystick pasa a la mitad derecha
      const lefty = Boolean(engine.saveData.settings.touchLefty);
      if (lefty ? t.clientX >= midX : t.clientX < midX) {
        if (joyId === null) {
          joyId = t.identifier;
          touches.set(t.identifier, { kind: "joy", cx: t.clientX, cy: t.clientY });
          showJoy(t);
        } else {
          touches.set(t.identifier, { kind: "none" });
        }
        continue;
      }
      // Zona derecha: salto inmediato (+ propulsor mientras se mantenga)
      const now = performance.now();
      const st = { kind: "gesture", sx: t.clientX, sy: t.clientY, t0: now, swiped: false, holdsJump: true };
      // Segundo dedo casi a la vez: Giga-Transformación
      for (const other of touches.values()) {
        if (other.kind === "gesture" && !other.swiped && now - other.t0 < TOUCH_CFG.twoFingerWindow) {
          gigaPress();
          other.swiped = true; // ese par ya no cuenta como swipe
          st.swiped = true;
          break;
        }
      }
      touches.set(t.identifier, st);
      jumpDown();
    }
    e.preventDefault();
  }

  function onMove(e) {
    for (const t of e.changedTouches) {
      const st = touches.get(t.identifier);
      if (!st) continue;
      if (st.kind === "joy") {
        moveJoy(st, t);
      } else if (st.kind === "gesture" && !st.swiped) {
        const dx = t.clientX - st.sx;
        const dy = t.clientY - st.sy;
        if (Math.hypot(dx, dy) < TOUCH_CFG.swipe) continue;
        st.swiped = true;
        if (st.holdsJump) {
          st.holdsJump = false;
          jumpUp(); // un swipe no mantiene el propulsor
        }
        if (Math.abs(dx) > Math.abs(dy)) {
          input.dashJustPressed = true;
          input.dashDir = dx > 0 ? 1 : -1;
          vibrate();
        } else if (dy < 0) {
          input.superJustPressed = true;
          vibrate(25);
        }
      } else if (st.kind === "magnet" && !st.swiped) {
        const dx = t.clientX - st.sx;
        const dy = t.clientY - st.sy;
        if (Math.hypot(dx, dy) >= TOUCH_CFG.swipe) {
          st.swiped = true;
          if (engine.magnet.swipeThrow(dx, dy)) vibrate(20);
        }
      }
    }
    e.preventDefault();
  }

  function onEnd(e) {
    for (const t of e.changedTouches) {
      const st = touches.get(t.identifier);
      if (!st) continue;
      touches.delete(t.identifier);
      if (st.kind === "joy") endJoy();
      else if (st.kind === "gesture" && st.holdsJump) jumpUp();
      else if (st.kind === "shoot") shootUp();
      else if (st.kind === "context") abilityUp();
      else if (st.kind === "magnet" && !st.swiped && e.type === "touchend") {
        // Toque sobre el objeto enganchado: lo lanza al blanco de la retícula
        if (engine.magnet.isHolding()) engine.magnet.toggle();
      }
    }
    e.preventDefault();
  }

  function resetAll(clearKeyboard) {
    touches.clear();
    counts.jump = 0;
    counts.shoot = 0;
    counts.ability = 0;
    endJoy();
    input.jumpHeld = false;
    input.shootHeld = false;
    input.abilityHeld = false;
    btnShoot.classList.remove("pressed");
    btnCtx.classList.remove("pressed");
    if (clearKeyboard) input.down = false;
  }

  function toggleAutoFire() {
    engine.setAutoFire(!engine.saveData.autoFire);
    sync();
  }

  pad.addEventListener("touchstart", onStart, { passive: false });
  pad.addEventListener("touchmove", onMove, { passive: false });
  pad.addEventListener("touchend", onEnd, { passive: false });
  pad.addEventListener("touchcancel", onEnd, { passive: false });
  pad.addEventListener("contextmenu", (e) => e.preventDefault());

  // Ratón (táctil activado en un PC): los botones también responden al clic
  const mouseBtn = (el, down, up) => {
    if (!el) return;
    el.addEventListener("mousedown", (e) => {
      e.stopPropagation();
      engine.sound.initContext();
      down();
    });
    if (up) {
      el.addEventListener("mouseup", up);
      el.addEventListener("mouseleave", () => {
        if (el.classList.contains("pressed")) up();
      });
    }
  };
  mouseBtn(btnShoot, shootDown, shootUp);
  mouseBtn(btnCtx, abilityDown, abilityUp);
  mouseBtn(btnGiga, gigaPress);
  mouseBtn(btnSuper, superPress);
  mouseBtn(autoBtn, toggleAutoFire);
  mouseBtn($("touchHelpBtn"), () => window.CosmoHelp && window.CosmoHelp.open());
  mouseBtn($("touchPauseBtn"), () => window.CosmoPause && window.CosmoPause.open());

  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      engine.sound.initContext();
      userSetPref = true;
      setVisible(!visible);
      engine.canvas.focus();
    });
  }

  // El primer toque de pantalla activa los controles táctiles (salvo que el jugador los apagara)
  window.addEventListener("touchstart", () => {
    engine.sound.initContext();
    if (!visible && !userSetPref) setVisible(true);
  }, { passive: true });

  // Seguridad: liberar entradas si la app pasa a segundo plano o pierde el foco
  window.addEventListener("blur", () => resetAll(true));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) resetAll(true);
  });

  // Sin scroll, zoom por gesto ni menú contextual sobre el área de juego
  document.addEventListener("touchmove", (e) => {
    if (e.target.closest && (e.target.closest("#touchPad") || e.target === engine.canvas)) e.preventDefault();
  }, { passive: false });
  for (const ev of ["gesturestart", "gesturechange", "gestureend"]) {
    document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
  }

  /* Sincroniza los botones contextuales con el estado del juego (sólo toca el DOM si cambia) */
  function sync() {
    const action = engine.contextAction();
    const key = action ? `${action.icon}|${action.label}` : "";
    if (key !== ui.ctxKey) {
      ui.ctxKey = key;
      btnCtx.classList.toggle("shown", Boolean(action));
      if (action) {
        ctxIcon.textContent = action.icon;
        ctxLabel.textContent = action.label;
      } else if (counts.ability) {
        counts.ability = 1;
        abilityUp();
      }
    }
    const playing = engine.state === "playing" || engine.state === "level_intro";
    const giga = Boolean(engine.saveData.gigaCoreOwned) && playing && !engine.inHub && engine.giga.state === "ready";
    if (giga !== ui.giga) {
      ui.giga = giga;
      btnGiga.classList.toggle("shown", giga);
    }
    // SUPER: solo con la barra llena (desaparece al usarlo)
    const p = engine.player;
    const superReady = engine.state === "playing" && !engine.inHub && Boolean(p) && p.superEnergy >= p.superMax;
    if (superReady !== ui.superReady) {
      ui.superReady = superReady;
      if (btnSuper) btnSuper.classList.toggle("shown", superReady);
    }
    const auto = Boolean(engine.saveData.autoFire);
    if (auto !== ui.auto) {
      ui.auto = auto;
      autoBtn.textContent = auto ? "AUTO-FIRE: ON" : "AUTO-FIRE: OFF";
      autoBtn.classList.toggle("active", auto);
    }
    const firing = auto && engine.autoFireActive;
    if (firing !== ui.firing) {
      ui.firing = firing;
      autoBtn.classList.toggle("firing", firing);
    }
  }

  setVisible(visible);
  sync();
  return { sync, setVisible, reset: () => resetAll(true) };
}
