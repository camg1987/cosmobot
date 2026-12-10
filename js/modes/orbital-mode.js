"use strict";
/* Sectores orbitales a pie (S06, S12, S17): sustituyen a los antiguos niveles de nave.

   · Plataformas 2.5D con trampolines de impulso (plataformas con `trampoline` + `bounce`),
     corrientes ascendentes (level.airStreams), plataformas móviles / frágiles y anillos de
     impulso (level.orbital.rings) que lanzan a CosmoBot hacia arriba y adelante.
   · La CosmoPad sólo es decorativa: deja a CosmoBot al empezar el sector (intro) y le espera
     aparcada junto al portal de salida (cierre). */

class OrbitalMode extends LevelModeBase {
  constructor(engine, level) {
    super(engine, level);
    const cfg = level.orbital || {};
    this.cfg = cfg;
    this.t = 0;
    this.noIntroBeam = true; // la CosmoPad hace de transporte de entrada
    this.rings = (cfg.rings || []).map((r) => ({ ...r, r: r.r || 30, cd: 0, flash: 0 }));
    this.tramps = engine.platforms.filter((p) => p.trampoline);
    for (const tp of this.tramps) {
      tp.squash = 0;
      tp.popCd = 0;
    }
    // Campo de estrellas determinista (mismo cielo en cada partida)
    this.stars = [];
    for (let i = 0; i < 90; i++) {
      this.stars.push({
        x: (i * 263.7) % CANVAS_WIDTH,
        y: (i * 151.3) % (CANVAS_HEIGHT * 0.8),
        s: 0.8 + ((i * 7) % 5) * 0.35,
        tw: (i * 1.7) % 6.28,
        depth: 0.02 + ((i * 13) % 7) * 0.008
      });
    }
    // CosmoPad de entrada: baja con CosmoBot encima y se marcha al empezar a jugar
    this.introPad = { x: level.spawn.x + 15, y: level.spawn.y + 58, vx: 0, vy: 0, drop: 1, leaving: false, gone: false, rev: 0.4 };
    // CosmoPad de cierre: aparcada junto al portal de salida
    const goal = level.goal;
    this.goalPad = cfg.goalPad || { x: goal.x - 130, y: goal.y - 52 };
  }

  introUpdate(dt) {
    this.t += dt;
    const e = this.engine;
    const p = e.player;
    const ip = clamp(e.introTimer / e.introDuration, 0, 1);
    // CosmoBot baja montado en la CosmoPad hasta su punto de salida (o la Holo-Bandera)
    if (this.introBaseY == null) this.introBaseY = p.y;
    this.introPad.drop = ip;
    p.y = this.introBaseY - ip * 170;
    p.vy = 0;
    if (Math.random() < 0.5) {
      e.particles.emit(p.x + p.w / 2 - 30, p.y + p.h + 18, 1, {
        color: Math.random() < 0.7 ? "#FF6B00" : "#FDE68A",
        speedMin: 40,
        speedMax: 120,
        angleMin: Math.PI * 0.4,
        angleMax: Math.PI * 0.6,
        gravity: 200,
        lifeMin: 0.2,
        lifeMax: 0.45
      });
    }
  }

  updateIntroPad(dt) {
    const pad = this.introPad;
    if (pad.gone) return;
    pad.drop = 0;
    if (!pad.leaving) {
      const p = this.engine.player;
      if (this.introBaseY != null) p.y = this.introBaseY;
      pad.leaving = true;
      pad.x = p.x + p.w / 2;
      pad.y = p.y + p.h + 16;
      pad.vx = 60;
      pad.vy = -40;
      this.engine.sound.playPadEngine(true);
    }
    pad.vx = Math.min(900, pad.vx + 700 * dt);
    pad.vy = Math.max(-420, pad.vy - 380 * dt);
    pad.x += pad.vx * dt;
    pad.y += pad.vy * dt;
    pad.rev = Math.min(1, pad.rev + dt * 2);
    if (pad.y < this.engine.cameraY - 200 || pad.x > this.engine.cameraX + CANVAS_WIDTH + 300) pad.gone = true;
  }

  preUpdate(dt) {
    const e = this.engine;
    const p = e.player;
    this.t += dt;
    this.updateIntroPad(dt);

    // Anillos de impulso: lanzan hacia arriba (y adelante) y recargan el láser plantar
    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h / 2;
    for (const ring of this.rings) {
      if (ring.cd > 0) ring.cd -= dt;
      if (ring.flash > 0) ring.flash -= dt;
      if (ring.cd <= 0 && Math.hypot(pcx - ring.x, pcy - ring.y) < ring.r + 16) {
        ring.cd = 0.9;
        ring.flash = 0.35;
        p.vy = -(ring.power || 760);
        if (ring.push) p.vx = ring.push;
        p.grounded = false;
        p.standingPlatform = null;
        p.isHovering = false;
        p.hoverEnergy = p.hoverEnergyMax;
        p.hoverDepleted = false;
        p.hasReleasedJumpSinceTakeoff = false;
        p.jumpElapsed = 0;
        e.fx.popup(ring.x, ring.y - 34, "ブースト!", { sub: "BOOST!", color: "#00F0FF", size: 22, tilt: -0.1 });
        e.fx.shockwave(ring.x, ring.y, { radius: 90, color: "#00F0FF" });
        e.sound.playTurbo();
        e.style.add(e, 20);
      }
    }
    for (const tp of this.tramps) {
      if (tp.squash > 0) tp.squash = Math.max(0, tp.squash - dt * 4);
      if (tp.popCd > 0) tp.popCd -= dt;
    }
  }

  /* Trampolines: el rebote lo aplica el jugador (plataforma con `bounce`); aquí sólo el "juice" */
  postPlayerUpdate() {
    const e = this.engine;
    const p = e.player;
    if (p.vy > -500) return;
    for (const tp of this.tramps) {
      const feet = p.y + p.h;
      if (p.x + p.w > tp.x && p.x < tp.x + tp.w && feet > tp.y - 30 && feet < tp.y + 8 && tp.squash < 0.5) {
        tp.squash = 1;
        if (tp.popCd <= 0) {
          tp.popCd = 0.5;
          e.fx.popup(tp.x + tp.w / 2, tp.y - 30, "ボヨン!", { sub: "BOING!", color: "#FDE047", size: 22 });
          e.style.add(e, 12, false);
        }
      }
    }
  }

  addLights(L) {
    const camX = this.engine.cameraX;
    for (const ring of this.rings) {
      const sx = ring.x - camX;
      if (sx > -200 && sx < CANVAS_WIDTH + 200) L.add(sx, ring.y, 120, "#00F0FF", 0.55 + ring.flash, true);
    }
    for (const tp of this.tramps) {
      const sx = tp.x + tp.w / 2 - camX;
      if (sx > -200 && sx < CANVAS_WIDTH + 200) L.add(sx, tp.y, 90, "#FDE047", 0.45 + tp.squash * 0.5, true);
    }
    const gp = this.goalPad;
    const gx = gp.x - camX;
    if (gx > -300 && gx < CANVAS_WIDTH + 300) L.add(gx - 50, gp.y, 110, "#FF6B00", 0.5, true);
  }

  /* Espacio orbital: degradado del tema, estrellas, planeta con anillo y estructuras de la estación */
  drawBackground(ctx) {
    const e = this.engine;
    const th = this.level.theme;
    const camX = e.cameraX;
    const t = e.elapsedTime;
    const g = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
    g.addColorStop(0, th.skyTop);
    g.addColorStop(1, th.skyBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Estrellas con paralaje mínimo y parpadeo
    ctx.fillStyle = "#FFFFFF";
    for (const s of this.stars) {
      const x = (((s.x - camX * s.depth) % CANVAS_WIDTH) + CANVAS_WIDTH) % CANVAS_WIDTH;
      ctx.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(t * 1.3 + s.tw));
      ctx.fillRect(x, s.y, s.s, s.s);
    }
    ctx.globalAlpha = 1;

    // Planeta (con anillo en los sectores que lo piden)
    const pl = this.cfg.planet || { color: "#38BDF8", glow: "rgba(56, 189, 248, 0.25)", r: 150, x: 820, y: 190 };
    const px = pl.x - camX * 0.03;
    ctx.save();
    const halo = ctx.createRadialGradient(px, pl.y, pl.r * 0.8, px, pl.y, pl.r * 1.5);
    halo.addColorStop(0, pl.glow);
    halo.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(px - pl.r * 1.6, pl.y - pl.r * 1.6, pl.r * 3.2, pl.r * 3.2);
    if (pl.ring) {
      ctx.strokeStyle = pl.ring;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.ellipse(px, pl.y, pl.r * 1.75, pl.r * 0.36, -0.22, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    const body = ctx.createRadialGradient(px - pl.r * 0.4, pl.y - pl.r * 0.4, pl.r * 0.1, px, pl.y, pl.r);
    body.addColorStop(0, "#FFFFFF");
    body.addColorStop(0.25, pl.color);
    body.addColorStop(1, "#020617");
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(px, pl.y, pl.r, 0, Math.PI * 2);
    ctx.fill();
    if (pl.ring) {
      ctx.strokeStyle = pl.ring;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.ellipse(px, pl.y, pl.r * 1.75, pl.r * 0.36, -0.22, 0, Math.PI);
      ctx.stroke();
    }
    ctx.restore();

    // Estructuras de la estación (dos capas de paralaje)
    const layers = [
      { speed: 0.12, color: "rgba(30, 41, 59, 0.55)", base: 430, w: 260 },
      { speed: 0.28, color: "rgba(15, 23, 42, 0.8)", base: 500, w: 200 }
    ];
    ctx.save();
    for (const L of layers) {
      const off = camX * L.speed;
      const first = Math.floor(off / L.w) - 1;
      for (let k = first; k < first + CANVAS_WIDTH / L.w + 3; k++) {
        const bx = k * L.w - off;
        const h = 60 + (Math.abs(k * 7919) % 100) * 1.4;
        ctx.fillStyle = L.color;
        ctx.fillRect(bx + 20, L.base - h, 26, h + 200);
        ctx.fillRect(bx, L.base - h, L.w - 40, 10);
        // Celosía de la viga
        ctx.strokeStyle = L.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let z = 0; z < h; z += 24) {
          ctx.moveTo(bx + 20, L.base - h + z);
          ctx.lineTo(bx + 46, L.base - h + z + 24);
        }
        ctx.stroke();
        if (Math.abs(k) % 3 === 0) {
          ctx.fillStyle = Math.sin(t * 3 + k) > 0 ? th.platformTrim : "rgba(255, 107, 0, 0.7)";
          ctx.fillRect(bx + 28, L.base - h - 6, 10, 4);
        }
      }
    }
    ctx.restore();
    return true;
  }

  drawWorldBack(ctx) {
    const e = this.engine;
    const camX = e.cameraX;
    const t = this.t;
    // Anillos de impulso
    for (const ring of this.rings) {
      const sx = ring.x - camX;
      if (sx < -80 || sx > CANVAS_WIDTH + 80) continue;
      ctx.save();
      ctx.translate(sx, ring.y);
      const pulse = 1 + Math.sin(t * 6) * 0.06 + ring.flash;
      ctx.strokeStyle = ring.cd > 0 ? "rgba(0, 240, 255, 0.35)" : "#00F0FF";
      ctx.shadowColor = "#00F0FF";
      ctx.shadowBlur = Renderer25D.quality === "low" ? 0 : 16;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, ring.r * 0.55 * pulse, ring.r * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#E0F2FE";
      ctx.font = "900 14px 'Yu Gothic', 'Meiryo', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("昇", 0, 5);
      // Flecha de dirección
      ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
      ctx.lineWidth = 2;
      const dir = ring.push ? Math.atan2(-(ring.power || 760), ring.push) : -Math.PI / 2;
      ctx.rotate(dir + Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(-7, -ring.r - 4);
      ctx.lineTo(0, -ring.r - 13);
      ctx.lineTo(7, -ring.r - 4);
      ctx.stroke();
      ctx.restore();
    }
    // Trampolines de impulso (enrasados con el suelo)
    for (const tp of this.tramps) {
      const sx = tp.x - camX;
      if (sx + tp.w < -40 || sx > CANVAS_WIDTH + 40) continue;
      const sq = tp.squash;
      ctx.save();
      // Foso con muelles
      ctx.fillStyle = "#0F172A";
      ctx.fillRect(sx, tp.y + 6, tp.w, tp.h - 6);
      ctx.strokeStyle = "#94A3B8";
      ctx.lineWidth = 3;
      for (let k = 0; k < 3; k++) {
        const cx = sx + 14 + k * ((tp.w - 28) / 2);
        ctx.beginPath();
        ctx.moveTo(cx, tp.y + 44);
        for (let z = 1; z <= 5; z++) ctx.lineTo(cx + (z % 2 ? 7 : -7), tp.y + 44 - z * (6.5 - sq * 3));
        ctx.stroke();
      }
      // Lámina elástica
      const padY = tp.y + sq * 9;
      ctx.shadowColor = "#FDE047";
      ctx.shadowBlur = Renderer25D.quality === "low" ? 0 : 10 + sq * 16;
      ctx.fillStyle = "#FDE047";
      drawRoundedRect(ctx, sx - 2, padY, tp.w + 4, 8, 4);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#0F172A";
      for (let x = sx + 4; x < sx + tp.w - 6; x += 14) ctx.fillRect(x, padY + 2, 7, 4);
      ctx.fillStyle = "#FDE047";
      ctx.font = "900 10px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("▲ BOOST", sx + tp.w / 2, tp.y + 30);
      ctx.restore();
    }
  }

  drawWorldFront(ctx) {
    const e = this.engine;
    const camX = e.cameraX;
    const skin = getShipSkin(e.saveData);
    const t = this.t;
    // CosmoPad de entrada (con CosmoBot encima durante la intro)
    const pad = this.introPad;
    if (!pad.gone) {
      const p = e.player;
      const x = pad.leaving ? pad.x : p.x + p.w / 2;
      const y = pad.leaving ? pad.y : p.y + p.h + 16 - pad.drop * 170;
      const sx = x - camX;
      if (sx > -200 && sx < CANVAS_WIDTH + 200) {
        ctx.save();
        ctx.translate(sx, y + Math.sin(t * 2) * 1.5);
        ctx.scale(1.2, 1.2);
        drawCosmoPad(ctx, 0, 0, { skin, time: t, idle: !pad.leaving, rev: pad.leaving ? 1 : pad.rev, tilt: pad.leaving ? -0.18 : 0 });
        ctx.restore();
      }
    }
    // CosmoPad de cierre: aparcada junto al portal
    const gp = this.goalPad;
    const gx = gp.x - camX;
    if (gx > -220 && gx < CANVAS_WIDTH + 220) {
      ctx.save();
      ctx.fillStyle = "rgba(2, 6, 23, 0.4)";
      ctx.beginPath();
      ctx.ellipse(gx, gp.y + 52, 52, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.translate(gx, gp.y + Math.sin(t * 1.8) * 1.4);
      ctx.scale(1.3, 1.3);
      drawCosmoPad(ctx, 0, 0, { skin, time: t, idle: true, rev: 0.2, gear: true });
      ctx.restore();
      ctx.save();
      ctx.fillStyle = "#FF6B00";
      ctx.font = "900 10px 'Yu Gothic', 'Meiryo', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${COSMO_BRAND.padKana} · COSMOPAD · EXTRACCIÓN`, gx, gp.y + 70);
      ctx.restore();
    }
  }
}
