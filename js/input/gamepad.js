"use strict";
/* Mando (Gamepad API, mapeo "standard"). Se sondea una vez por fotograma desde GameEngine.update
   y escribe en engine.input igual que el teclado y los controles táctiles (sólo en los cambios de
   estado, para no pisar lo que mantengan pulsado las otras entradas).

   Stick izq. / cruceta: mover · A: saltar (mantener: láser plantar) · X: disparar · Y: Súper
   B: habilidad del sector · RB: dash · LT / RT (gatillos): Fijación Magnética · LB: Giga x5
   Start: entrar al Hub desde el menú / continuar en las pantallas de resumen. */

const GAMEPAD_MAP = {
  jump: [0],
  ability: [1],
  shoot: [2],
  super: [3],
  giga: [4],
  dash: [5],
  magnet: [6, 7],
  start: [9],
  left: [14],
  right: [15]
};

class GamepadInput {
  constructor(engine) {
    this.engine = engine;
    this.prev = {};
    this.connected = false;
  }

  read(gp, list) {
    for (const i of list) {
      const b = gp.buttons[i];
      if (b && (b.pressed || b.value > 0.5)) return true;
    }
    return false;
  }

  releaseAll() {
    const input = this.engine.input;
    if (this.prev.left) input.left = false;
    if (this.prev.right) input.right = false;
    if (this.prev.jump) input.jumpHeld = false;
    if (this.prev.shoot) input.shootHeld = false;
    if (this.prev.ability) input.abilityHeld = false;
    this.prev = {};
  }

  poll() {
    if (!navigator.getGamepads) return;
    let gp = null;
    const pads = navigator.getGamepads();
    for (const p of pads) {
      if (p && p.connected) {
        gp = p;
        break;
      }
    }
    if (!gp) {
      if (this.connected) this.releaseAll();
      this.connected = false;
      return;
    }
    this.connected = true;
    const e = this.engine;
    const input = e.input;
    const ax = gp.axes[0] || 0;
    const now = {
      left: ax < -0.35 || this.read(gp, GAMEPAD_MAP.left),
      right: ax > 0.35 || this.read(gp, GAMEPAD_MAP.right)
    };
    for (const k of ["jump", "ability", "shoot", "super", "giga", "dash", "magnet", "start"]) now[k] = this.read(gp, GAMEPAD_MAP[k]);
    const pressed = (k) => now[k] && !this.prev[k];
    const released = (k) => !now[k] && this.prev[k];
    if (Object.keys(now).some((k) => pressed(k))) e.sound.initContext();

    // Pausa: Start la abre / cierra; con la pausa abierta, A continúa y B equivale a «atrás»
    const pause = window.CosmoPause;
    if (pause && e.paused) {
      if (pressed("start") || (pressed("jump") && pause.isOpen() && !e.isPausedFor("help") && !e.isPausedFor("settings"))) pause.close();
      else if (pressed("ability")) pause.handleBack();
      this.prev = now;
      return;
    }
    if (pause && pressed("start") && pause.canOpen()) {
      pause.open();
      this.releaseAll();
      this.prev = now;
      return;
    }

    // Pantallas de menú / resumen
    if (pressed("start") || pressed("jump")) {
      if (e.state === "main_menu" && pressed("start")) e.enterHub("crt");
      else if (e.state === "completed" || e.state === "gameover") e.advanceOrReplay();
      else if (e.state === "level_intro") e.skipIntro();
    }

    if (now.left !== Boolean(this.prev.left)) input.left = now.left;
    if (now.right !== Boolean(this.prev.right)) input.right = now.right;
    if (pressed("jump") && e.state === "playing") {
      if (!input.jumpHeld) input.jumpJustPressed = true;
      input.jumpHeld = true;
    }
    if (released("jump")) input.jumpHeld = false;
    if (pressed("shoot")) input.shootHeld = true;
    if (released("shoot")) input.shootHeld = false;
    if (pressed("ability")) {
      if (!input.abilityHeld) input.abilityJustPressed = true;
      input.abilityHeld = true;
    }
    if (released("ability")) input.abilityHeld = false;
    if (pressed("super")) input.superJustPressed = true;
    if (pressed("giga")) input.gigaJustPressed = true;
    if (pressed("magnet")) input.magnetJustPressed = true;
    if (pressed("dash")) {
      input.dashJustPressed = true;
      input.dashDir = now.left && !now.right ? -1 : now.right && !now.left ? 1 : 0;
    }
    this.prev = now;
  }
}
