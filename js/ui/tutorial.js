"use strict";
/* Tutorial guiado del Sector 01 (Bahía de Calibración).

   La primera vez (o mientras Ajustes → Tutorial esté activo y no se haya completado) aparece un
   panel con el paso actual: moverse, saltar, planear con el láser plantar, disparar, dash y
   Súper. Cada paso se completa al hacerlo de verdad; el texto se adapta a teclado, mando o
   táctil. Al terminar se guarda saveData.tutorialDone y se concede el logro «Calibrado». */

const TUTORIAL_STEPS = [
  {
    id: "move",
    title: "MUÉVETE",
    text: { key: "A / D o ← →", pad: "Stick izquierdo", touch: "Mitad izquierda: arrastra ◀ ▶" },
    done: (e, s) => Math.abs(e.player.x - s.spawnX) > 140
  },
  {
    id: "jump",
    title: "SALTA",
    text: { key: "Espacio / W / ↑", pad: "Botón A", touch: "Toca la mitad derecha" },
    done: (e) => e.player.vy < -250
  },
  {
    id: "hover",
    title: "PLANEA CON EL LÁSER PLANTAR",
    text: { key: "Mantén Espacio en el aire", pad: "Mantén A en el aire", touch: "Mantén el dedo en el aire" },
    done: (e, s) => s.hoverTime > 0.45
  },
  {
    id: "shoot",
    title: "DISPARA",
    text: { key: "J / Z o clic", pad: "Botón X", touch: "Botón FIRE (o activa AUTO-FIRE)" },
    done: (e) => e.projectiles.length > 0
  },
  {
    id: "dash",
    title: "ESQUIVA CON DASH",
    text: { key: "Q / L", pad: "Botón RB", touch: "Desliza ◀ o ▶ en la mitad derecha" },
    done: (e) => e.player.dashTimer > 0
  },
  {
    id: "super",
    title: "MEGA ATAQUE ESPECIAL",
    text: { key: "Carga la barra eliminando enemigos y pulsa K / X", pad: "Carga la barra y pulsa Y", touch: "Carga la barra y toca SUPER ★" },
    done: (e) => e.superBeams.length > 0 || e.player.x > 3000
  }
];

class TutorialSystem {
  constructor(engine) {
    this.engine = engine;
    this.active = false;
    this.step = 0;
    this.flash = 0;     // destello al completar un paso
    this.state = null;
  }

  shouldRun() {
    const e = this.engine;
    const s = e.saveData;
    return !e.inHub && !e.runMode && e.level && e.level.id === 1 && s.settings.tutorial && !s.tutorialDone;
  }

  onLevelLoaded() {
    this.active = this.shouldRun();
    this.step = 0;
    this.flash = 0;
    const p = this.engine.player;
    this.state = { spawnX: p ? p.x : 0, hoverTime: 0 };
  }

  inputKind() {
    const e = this.engine;
    if (e.touchMode) return "touch";
    if (e.gamepad && e.gamepad.connected) return "pad";
    return "key";
  }

  update(dt) {
    if (!this.active) return;
    const e = this.engine;
    if (this.flash > 0) this.flash -= dt;
    if (e.player.isHovering) this.state.hoverTime += dt;
    const st = TUTORIAL_STEPS[this.step];
    if (st && st.done(e, this.state)) {
      this.step += 1;
      this.flash = 0.6;
      e.sound.playHitConfirm(true);
      Haptics.play("tap");
      if (this.step >= TUTORIAL_STEPS.length) this.finish();
    }
  }

  finish() {
    const e = this.engine;
    this.active = false;
    e.saveData.tutorialDone = true;
    SaveManager.save(e.saveData);
    e.fx.popup(e.player.x + e.player.w / 2, e.player.y - 40, "カンペキ!", { sub: "¡CALIBRADO!", color: "#4ADE80", size: 30 });
    Achievements.check(e);
  }

  skip() {
    if (!this.active) return;
    this.finish();
  }

  drawHUD(ctx) {
    if (!this.active || this.engine.state !== "playing") return;
    const st = TUTORIAL_STEPS[this.step];
    if (!st) return;
    const kind = this.inputKind();
    const w = 440;
    const h = 62;
    const x = CANVAS_WIDTH / 2 - w / 2;
    const y = 72;   // arriba, justo bajo la barra del HUD (no tapa al robot ni los controles táctiles)
    ctx.save();
    drawRoundedRect(ctx, x, y, w, h, 12);
    ctx.fillStyle = "rgba(2, 6, 23, 0.84)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = this.flash > 0 ? "#4ADE80" : "#00F0FF";
    ctx.stroke();
    ctx.textAlign = "left";
    ctx.font = "900 11px 'Segoe UI', sans-serif";
    ctx.fillStyle = "#00F0FF";
    ctx.fillText(`TUTORIAL ${this.step + 1}/${TUTORIAL_STEPS.length}`, x + 14, y + 18);
    ctx.font = "900 17px 'Segoe UI', sans-serif";
    ctx.fillStyle = "#F8FAFC";
    ctx.fillText(st.title, x + 14, y + 39);
    ctx.font = "800 12px 'Segoe UI', sans-serif";
    ctx.fillStyle = "#FACC15";
    ctx.fillText(st.text[kind], x + 14, y + 55);
    // Puntos de progreso
    for (let i = 0; i < TUTORIAL_STEPS.length; i++) {
      ctx.beginPath();
      ctx.arc(x + w - 18 - (TUTORIAL_STEPS.length - 1 - i) * 14, y + 16, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = i < this.step ? "#4ADE80" : i === this.step ? "#00F0FF" : "rgba(148, 163, 184, 0.4)";
      ctx.fill();
    }
    ctx.textAlign = "right";
    ctx.font = "700 9px 'Segoe UI', sans-serif";
    ctx.fillStyle = "#64748B";
    ctx.fillText(kind === "touch" ? "Ajustes → Tutorial para ocultarlo" : "T: saltar tutorial", x + w - 12, y + 55);
    ctx.restore();
  }
}
