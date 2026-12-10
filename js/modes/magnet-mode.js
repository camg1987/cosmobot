"use strict";
/* Sector 7: Núcleo Magnético */

/* ===================== NIVEL 7: NÚCLEO MAGNÉTICO ===================== */
class MagnetMode extends LevelModeBase {
  constructor(engine, level) {
    super(engine, level);
    this.blocks = (level.magBlocks || []).map((b) => ({
      x: b.x,
      y: b.y,
      w: 34,
      h: 34,
      pol: b.pol,
      restX: b.x,
      restY: b.y,
      state: "free",
      vx: 0,
      vy: 0,
      travel: 0,
      t: Math.random() * 6
    }));
    this.arcs = (level.magArcs || []).map((a) => ({ ...a, cd: 0 }));
    this.flipCooldown = 0;
    this.flipFx = 0;
  }

  /* Bloques que puede enganchar el Rayo Magnético (js/mechanics/magnet-beam.js) */
  getThrowables() {
    return this.blocks;
  }

  /* Botón contextual táctil: la gravedad invertida es la mecánica especial del sector */
  contextAction() {
    return { label: "GRAV", icon: "⇅" };
  }

  polarity() {
    return this.engine.player.gravityDir > 0 ? "north" : "south";
  }

  polColor(pol) {
    return pol === "north" ? "#38BDF8" : "#F43F5E";
  }

  checkPit() {
    const p = this.engine.player;
    return p.y > this.level.pitY || p.y < -160;
  }

  flip() {
    const e = this.engine;
    const p = e.player;
    p.gravityDir *= -1;
    p.vy *= 0.3;
    p.grounded = false;
    p.standingPlatform = null;
    p.hasReleasedJumpSinceTakeoff = true;
    p.isHovering = false;
    this.flipCooldown = 0.2;
    this.flipFx = 0.35;
    e.sound.playGravityFlip(p.gravityDir);
    e.particles.emitRing(p.x + p.w / 2, p.y + p.h / 2, 60, this.polColor(this.polarity()), 0.3);
  }

  onAbility() {
    if (this.flipCooldown > 0) return;
    this.flip();
  }

  preUpdate(dt) {
    const e = this.engine;
    const p = e.player;
    if (this.flipCooldown > 0) this.flipCooldown -= dt;
    if (this.flipFx > 0) this.flipFx -= dt;

    // Compuertas que se desvanecen tras destruir su Pilón
    for (const plat of e.platforms) {
      if (plat.kind === "gate" && plat.fade > 0) plat.fade -= dt;
    }

    // Arcos magnéticos: fuerzan la polaridad al atravesarlos
    for (const a of this.arcs) {
      if (a.cd > 0) {
        a.cd -= dt;
        continue;
      }
      if (rectsOverlap(p, a) && this.polarity() !== a.pol) {
        this.flip();
        a.cd = 0.7;
      }
    }

    // Bloques libres: flotan en su sitio. Enganchar, levitar y lanzar lo hace el Rayo Magnético.
    for (const b of this.blocks) {
      if (b.state !== "free") continue;
      b.t += dt;
      b.x += (b.restX - b.x) * Math.min(1, dt * 3);
      b.y += (b.restY + Math.sin(b.t * 2) * 6 - b.y) * Math.min(1, dt * 3);
    }
  }

  drawBackground(ctx) {
    const e = this.engine;
    const t = e.elapsedTime;
    const camY = e.cameraY;
    const camX = e.cameraX;
    const pol = this.polarity();

    const g = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
    g.addColorStop(0, "#070B1A");
    g.addColorStop(1, "#1A0B24");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Bobinas y líneas de campo magnético (parallax vertical)
    ctx.save();
    ctx.lineWidth = 1.6;
    for (let k = 0; k < 6; k++) {
      const cy = ((k * 220 - camY * 0.3) % 1320 + 1320) % 1320 - 220;
      const cx = CANVAS_WIDTH / 2 - camX * 0.1;
      for (let r = 0; r < 3; r++) {
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.16 - r * 0.04})`;
        ctx.beginPath();
        ctx.ellipse(cx - 170, cy, 140 + r * 60, 60 + r * 22, 0, Math.PI * 0.5, Math.PI * 1.5);
        ctx.stroke();
        ctx.strokeStyle = `rgba(244, 63, 94, ${0.16 - r * 0.04})`;
        ctx.beginPath();
        ctx.ellipse(cx + 170, cy, 140 + r * 60, 60 + r * 22, 0, -Math.PI * 0.5, Math.PI * 0.5);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(30, 27, 46, 0.8)";
      drawRoundedRect(ctx, cx - 60, cy - 18, 120, 36, 10);
      ctx.fill();
      ctx.fillStyle = "rgba(56, 189, 248, 0.5)";
      ctx.fillRect(cx - 56, cy - 14, 52, 28);
      ctx.fillStyle = "rgba(244, 63, 94, 0.5)";
      ctx.fillRect(cx + 4, cy - 14, 52, 28);
    }
    ctx.restore();

    // Partículas magnéticas arrastradas por la polaridad actual
    ctx.fillStyle = pol === "north" ? "rgba(125, 211, 252, 0.6)" : "rgba(253, 164, 175, 0.6)";
    const dir = pol === "north" ? 1 : -1;
    for (let i = 0; i < 40; i++) {
      const x = (i * 137) % CANVAS_WIDTH;
      const y = (((i * 89 + dir * t * (60 + (i % 5) * 20) - camY * 0.5) % CANVAS_HEIGHT) + CANVAS_HEIGHT) % CANVAS_HEIGHT;
      ctx.fillRect(x, y, 2, 6);
    }

    // Tinte de polaridad y destello al invertir
    ctx.fillStyle = pol === "north" ? "rgba(56, 189, 248, 0.05)" : "rgba(244, 63, 94, 0.06)";
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    if (this.flipFx > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${this.flipFx * 0.3})`;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    }
    return true;
  }

  drawWorldBack(ctx) {
    const e = this.engine;
    const camX = e.cameraX;
    const t = e.elapsedTime;

    // Arcos magnéticos
    for (const a of this.arcs) {
      const sx = a.x - camX;
      const col = this.polColor(a.pol);
      ctx.save();
      ctx.fillStyle = "#1E1B2E";
      ctx.fillRect(sx - 4, a.y, 8, a.h);
      ctx.fillRect(sx + a.w - 4, a.y, 8, a.h);
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = (a.pol === "north" ? -1 : 1) * t * 80;
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.moveTo(sx + 6 + k * 12, a.y);
        ctx.lineTo(sx + 6 + k * 12, a.y + a.h);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      ctx.fillStyle = col;
      ctx.font = "900 14px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(a.pol === "north" ? "N" : "S", sx + a.w / 2, a.y + a.h / 2);
      ctx.restore();
    }

    // Compuertas de energía (alimentadas por las Baterías Pilón)
    for (const plat of e.platforms) {
      if (plat.kind !== "gate") continue;
      const sx = plat.x - camX;
      const alpha = plat.active !== false ? 1 : Math.max(0, plat.fade || 0);
      if (alpha <= 0) continue;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "rgba(250, 204, 21, 0.25)";
      ctx.fillRect(sx, plat.y, plat.w, plat.h);
      ctx.beginPath();
      ctx.rect(sx, plat.y, plat.w, plat.h);
      ctx.clip();
      ctx.strokeStyle = "#FDE047";
      ctx.shadowColor = PALETTE.superGold;
      ctx.shadowBlur = 12;
      ctx.lineWidth = 2;
      for (let x = sx - 30 + ((t * 60) % 24); x < sx + plat.w + 30; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x, plat.y);
        ctx.lineTo(x + 14, plat.y + plat.h);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Cables de energía desde cada Pilón hasta su compuerta
    for (const en of e.enemies) {
      if (en.type !== "pylon-battery" || !en.alive) continue;
      const gate = e.platforms.find((pl) => pl.kind === "gate" && pl.gateId === en.gateId && pl.active !== false);
      if (!gate) continue;
      const x0 = en.x + en.w / 2 - camX;
      const y0 = en.mount === "ceiling" ? en.y + en.h : en.y;
      const x1 = gate.x + gate.w / 2 - camX;
      const y1 = gate.y + gate.h / 2;
      ctx.save();
      ctx.strokeStyle = "rgba(253, 224, 71, 0.7)";
      ctx.shadowColor = PALETTE.superGold;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      const segs = 8;
      for (let k = 1; k < segs; k++) {
        const f = k / segs;
        ctx.lineTo(x0 + (x1 - x0) * f + (Math.random() - 0.5) * 12, y0 + (y1 - y0) * f - Math.sin(f * Math.PI) * 40 + (Math.random() - 0.5) * 12);
      }
      ctx.lineTo(x1, y1);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawWorldFront(ctx) {
    const camX = this.engine.cameraX;
    // Sólo los bloques libres: los enganchados / lanzados los dibuja el Rayo Magnético
    for (const b of this.blocks) {
      if (b.state !== "free") continue;
      const sx = b.x - camX;
      if (sx + b.w < -60 || sx > CANVAS_WIDTH + 60) continue;
      drawMagBlock(ctx, b, sx);
    }
  }

  drawWorldTop(ctx) {
    const e = this.engine;
    const p = e.player;
    const col = this.polColor(this.polarity());
    ctx.save();
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.45 + Math.sin(e.elapsedTime * 6) * 0.15;
    ctx.lineWidth = 2;
    ctx.shadowColor = col;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.ellipse(p.x + p.w / 2 - e.cameraX, p.y + p.h / 2, 24, 30, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawHUD(ctx) {
    const pol = this.polarity();
    const col = this.polColor(pol);
    const x = CANVAS_WIDTH - 300;
    const y = 70;
    drawModePanel(ctx, x, y, 286, 38, col);
    ctx.save();
    ctx.font = "800 12px 'Segoe UI', sans-serif";
    ctx.fillStyle = col;
    ctx.fillText(pol === "north" ? "▼ POLARIDAD NORTE (AZUL)" : "▲ POLARIDAD SUR (ROJA)", x + 12, y + 17);
    ctx.font = "600 10px 'Segoe UI', sans-serif";
    ctx.fillStyle = "#CBD5E1";
    const held = this.blocks.find((b) => b.state === "held");
    const msg = held
      ? "Bloque enganchado · F / toca el blanco para lanzarlo"
      : this.blocks.length
        ? "E / ⇅: gravedad · F / toca un bloque: rayo magnético"
        : "E / C / ⇅: invertir gravedad";
    ctx.fillText(msg, x + 12, y + 31);
    ctx.restore();
  }
}

