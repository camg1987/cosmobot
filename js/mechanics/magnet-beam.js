"use strict";
/* Rayo Magnético de CosmoBot (telequinesis): sustituye al antiguo "atraer por polaridad + J".

   · Los objetos lanzables los aporta el modo de nivel con getThrowables() (hoy: los bloques
     magnéticos de MagnetMode / PendulumTempleMode / zonas de gravedad del CompositeMode).
     Cada objeto es { x, y, w, h, pol, state: "free" | "held" | "fired", restX, restY, ... }.
   · Teclado / mando: F (o gatillo) engancha el objeto más cercano en rango; lo eleva junto a
     CosmoBot, apunta solo al blanco válido más cercano (retícula neón) y al volver a pulsar lo
     dispara directo al blanco.
   · Táctil: tocar el objeto lo engancha; tocar un objetivo (o deslizar desde el objeto hacia él)
     lo lanza con trayectoria asistida (auto-aim magnético ligero).
   El motor llama a update(dt) cada fotograma de juego y a draw()/addLights() al pintar. */

const MAGNET_BEAM = {
  grabRange: 300,      // px de mundo: alcance de la fijación con teclado / mando
  touchRange: 620,     // px de mundo: alcance al tocar un objeto en pantalla
  touchPickRadius: 74, // px de mundo alrededor del objeto que cuentan como "tocarlo"
  targetRange: 780,    // distancia máxima a la que se busca un blanco
  targetPickRadius: 150,
  holdLift: 66,        // altura de levitación sobre el centro de CosmoBot
  throwSpeed: 900,
  homing: 5.5,         // fuerza del auto-aim durante el vuelo (1/s)
  assistCone: 0.62,    // rad: cono de ayuda al lanzar deslizando
  maxTravel: 1400,
  damage: 3
};

const MAG_POL_COLORS = { north: "#38BDF8", south: "#F43F5E" };

/* Dibujo compartido de un bloque magnético (MagnetMode pinta los libres, el rayo los demás) */
function drawMagBlock(ctx, b, sx, opts = {}) {
  const col = MAG_POL_COLORS[b.pol] || "#00F0FF";
  ctx.save();
  if (opts.glow) {
    ctx.shadowColor = opts.glowColor || PALETTE.white;
    ctx.shadowBlur = opts.glow;
  } else {
    ctx.shadowColor = col;
    ctx.shadowBlur = 12;
  }
  const grad = ctx.createLinearGradient(sx, b.y, sx + b.w, b.y + b.h);
  grad.addColorStop(0, "#E2E8F0");
  grad.addColorStop(1, "#475569");
  drawRoundedRect(ctx, sx, b.y, b.w, b.h, 6);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = col;
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = col;
  ctx.fillRect(sx + 4, b.y + b.h / 2 - 3, b.w - 8, 6);
  ctx.fillStyle = PALETTE.deepBlue;
  ctx.font = "900 13px 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(b.pol === "south" ? "S" : "N", sx + b.w / 2, b.y + 13);
  ctx.restore();
}

class MagnetBeam {
  constructor(engine) {
    this.engine = engine;
    this.held = null;
    this.fired = [];
    this.target = null;
    this.retargetTimer = 0;
    this.feedbackCd = 0;
    this.t = 0;
    this.grabFx = 0;
  }

  reset() {
    this.held = null;
    this.fired.length = 0;
    this.target = null;
    this.grabFx = 0;
  }

  isHolding() {
    return Boolean(this.held);
  }

  throwables() {
    const m = this.engine.mode;
    return (m && m.getThrowables && m.getThrowables()) || [];
  }

  playerCenter() {
    const p = this.engine.player;
    return { x: p.x + p.w / 2, y: p.y + p.h / 2 };
  }

  /* Objeto libre más cercano a (x, y) dentro de `range` */
  nearestFree(x, y, range) {
    let best = null;
    let bestD = range;
    for (const b of this.throwables()) {
      if (b.state !== "free") continue;
      const d = Math.hypot(b.x + b.w / 2 - x, b.y + b.h / 2 - y);
      if (d < bestD) {
        best = b;
        bestD = d;
      }
    }
    return best;
  }

  isValidTarget(en) {
    if (!en || !en.alive || en.phased || en.untargetable || en.escaped) return false;
    const e = this.engine;
    const cx = en.x + en.w / 2;
    const cy = en.y + en.h / 2;
    // Sólo blancos visibles (con un pequeño margen)
    return cx > e.cameraX - 120 && cx < e.cameraX + CANVAS_WIDTH + 120 && cy > e.cameraY - 120 && cy < e.cameraY + CANVAS_HEIGHT + 120;
  }

  /* Blanco válido más prometedor. Con (hintX, hintY) busca el más cercano a ese punto
     (lo que el jugador ha tocado); sin pista prioriza los Pilones que abren compuertas. */
  findTarget(hintX, hintY) {
    const e = this.engine;
    const pc = this.playerCenter();
    let best = null;
    let bestScore = Infinity;
    for (const en of e.enemies) {
      if (!this.isValidTarget(en)) continue;
      const cx = en.x + en.w / 2;
      const cy = en.y + en.h / 2;
      const dPlayer = Math.hypot(cx - pc.x, cy - pc.y);
      if (dPlayer > MAGNET_BEAM.targetRange) continue;
      let score;
      if (hintX != null) {
        const dHint = Math.hypot(cx - hintX, cy - hintY) - Math.max(en.w, en.h) * 0.4;
        if (dHint > MAGNET_BEAM.targetPickRadius) continue;
        score = dHint;
      } else {
        score = dPlayer * (en.type === "pylon-battery" && en.gateId != null ? 0.45 : 1);
      }
      if (score < bestScore) {
        bestScore = score;
        best = en;
      }
    }
    return best;
  }

  /* Blanco dentro de un cono alrededor de una dirección (ayuda al deslizar) */
  targetInCone(fromX, fromY, dirX, dirY) {
    const len = Math.hypot(dirX, dirY) || 1;
    const ux = dirX / len;
    const uy = dirY / len;
    let best = null;
    let bestScore = Infinity;
    for (const en of this.engine.enemies) {
      if (!this.isValidTarget(en)) continue;
      const dx = en.x + en.w / 2 - fromX;
      const dy = en.y + en.h / 2 - fromY;
      const d = Math.hypot(dx, dy);
      if (d < 1 || d > MAGNET_BEAM.targetRange) continue;
      const ang = Math.acos(clamp((dx * ux + dy * uy) / d, -1, 1));
      if (ang > MAGNET_BEAM.assistCone) continue;
      const score = d * (1 + ang * 2.2) * (en.type === "pylon-battery" ? 0.6 : 1);
      if (score < bestScore) {
        bestScore = score;
        best = en;
      }
    }
    return best;
  }

  grab(b) {
    const e = this.engine;
    b.state = "held";
    b.vx = 0;
    b.vy = 0;
    this.held = b;
    this.grabFx = 0.35;
    this.target = this.findTarget();
    this.retargetTimer = 0.12;
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    e.sound.playMagnetGrab();
    e.particles.emitRing(cx, cy, 46, "#00F0FF", 0.3);
    e.fx.popup(cx, b.y - 22, "マグネ!", { sub: "MAGNET!", color: "#00F0FF", size: 20, life: 0.6 });
    e.style.add(e, 10, false);
  }

  /* Lanza el objeto enganchado: hacia `target`, o en la dirección (dirX, dirY) */
  throwHeld(target, dirX, dirY) {
    const e = this.engine;
    const b = this.held;
    if (!b) return false;
    const bx = b.x + b.w / 2;
    const by = b.y + b.h / 2;
    let vx;
    let vy;
    if (target) {
      const dx = target.x + target.w / 2 - bx;
      const dy = target.y + target.h / 2 - by;
      const d = Math.hypot(dx, dy) || 1;
      vx = (dx / d) * MAGNET_BEAM.throwSpeed;
      vy = (dy / d) * MAGNET_BEAM.throwSpeed;
    } else {
      const d = Math.hypot(dirX || 0, dirY || 0);
      const ux = d > 0.001 ? dirX / d : e.player.facing || 1;
      const uy = d > 0.001 ? dirY / d : 0;
      vx = ux * MAGNET_BEAM.throwSpeed;
      vy = uy * MAGNET_BEAM.throwSpeed;
    }
    b.state = "fired";
    b.vx = vx;
    b.vy = vy;
    b.travel = 0;
    b.homingTarget = target || null;
    this.fired.push(b);
    this.held = null;
    this.target = null;
    if (Math.abs(vx) > 40) e.player.facing = vx > 0 ? 1 : -1;
    e.player.fireCooldown = Math.max(e.player.fireCooldown, 0.3);
    e.sound.playMagnetThrow();
    e.shakeImpulse(vx, vy, 0.12);
    e.fx.popup(bx, by - 24, "シュート!", { sub: "SHOOT!", color: "#FACC15", size: 22, tilt: -0.12, life: 0.55 });
    e.particles.emit(bx, by, 12, { color: "#FACC15", speedMin: 60, speedMax: 200, gravity: 0, lifeMin: 0.15, lifeMax: 0.35 });
    return true;
  }

  feedback(text) {
    const e = this.engine;
    if (this.feedbackCd > 0) return;
    this.feedbackCd = 0.8;
    e.sound.playShopError();
    e.addFloatText(e.player.x + e.player.w / 2, e.player.y - 24, text, "#94A3B8");
  }

  /* Tecla F / gatillo: engancha el más cercano o lanza el que está levitando */
  toggle() {
    if (this.held) {
      this.throwHeld(this.target || this.findTarget());
      return;
    }
    const pc = this.playerCenter();
    const b = this.nearestFree(pc.x, pc.y, MAGNET_BEAM.grabRange);
    if (b) this.grab(b);
    else this.feedback(this.throwables().length ? "RAYO MAGNÉTICO: ACÉRCATE A UN BLOQUE" : "RAYO MAGNÉTICO: SIN OBJETOS");
  }

  /* Toque en pantalla (coordenadas de mundo). Devuelve "grab" | "throw" | "swipe" | null:
     null = el toque no era para el rayo y lo gestionan los gestos normales. */
  touchStart(wx, wy) {
    if (this.engine.state !== "playing") return null;
    if (!this.held) {
      const pc = this.playerCenter();
      const b = this.nearestFree(wx, wy, MAGNET_BEAM.touchPickRadius);
      if (b && Math.hypot(b.x + b.w / 2 - pc.x, b.y + b.h / 2 - pc.y) <= MAGNET_BEAM.touchRange) {
        this.grab(b);
        return "grab";
      }
      return null;
    }
    const b = this.held;
    if (Math.hypot(b.x + b.w / 2 - wx, b.y + b.h / 2 - wy) <= MAGNET_BEAM.touchPickRadius) return "swipe";
    const target = this.findTarget(wx, wy);
    if (target) {
      this.throwHeld(target);
      return "throw";
    }
    return null;
  }

  /* Deslizamiento desde el objeto enganchado: lanza en esa dirección con auto-aim ligero */
  swipeThrow(dirX, dirY) {
    const b = this.held;
    if (!b) return false;
    const target = this.targetInCone(b.x + b.w / 2, b.y + b.h / 2, dirX, dirY);
    return this.throwHeld(target, dirX, dirY);
  }

  update(dt) {
    const e = this.engine;
    this.t += dt;
    if (this.feedbackCd > 0) this.feedbackCd -= dt;
    if (this.grabFx > 0) this.grabFx -= dt;
    const p = e.player;
    const g = p.gravityDir || 1;

    // Objeto levitando junto a CosmoBot
    const b = this.held;
    if (b) {
      if (b.state !== "held" || !this.throwables().includes(b)) {
        this.held = null;
        this.target = null;
      } else {
        const pc = this.playerCenter();
        const tx = pc.x + (p.facing || 1) * 8 - b.w / 2;
        const ty = pc.y - g * MAGNET_BEAM.holdLift - b.h / 2 + Math.sin(this.t * 5) * 4;
        const k = Math.min(1, dt * 14);
        b.x += (tx - b.x) * k;
        b.y += (ty - b.y) * k;
        b.t = (b.t || 0) + dt;
        // Escudo: absorbe los disparos enemigos que lo tocan
        for (let i = e.enemyProjectiles.length - 1; i >= 0; i--) {
          const ep = e.enemyProjectiles[i];
          if (rectsOverlap(ep, b)) {
            e.enemyProjectiles.splice(i, 1);
            e.particles.emit(ep.x, ep.y, 6, { color: "#00F0FF", gravity: 0 });
          }
        }
        this.retargetTimer -= dt;
        if (this.retargetTimer <= 0 || (this.target && !this.isValidTarget(this.target))) {
          this.retargetTimer = 0.12;
          this.target = this.findTarget();
        }
        // Partículas magnéticas orbitando el objeto
        if (Math.random() < 0.6) {
          const a = Math.random() * Math.PI * 2;
          e.particles.emit(b.x + b.w / 2 + Math.cos(a) * 26, b.y + b.h / 2 + Math.sin(a) * 26, 1, {
            color: Math.random() < 0.6 ? "#00F0FF" : "#FACC15",
            speedMin: 10,
            speedMax: 40,
            gravity: 0,
            sizeMin: 1.4,
            sizeMax: 2.6,
            lifeMin: 0.18,
            lifeMax: 0.36
          });
        }
      }
    }

    // Objetos lanzados: vuelo con auto-aim ligero hacia su blanco
    for (let i = this.fired.length - 1; i >= 0; i--) {
      const f = this.fired[i];
      if (f.state !== "fired") {
        this.fired.splice(i, 1);
        continue;
      }
      const tg = f.homingTarget;
      if (tg && tg.alive && !tg.phased) {
        const dx = tg.x + tg.w / 2 - (f.x + f.w / 2);
        const dy = tg.y + tg.h / 2 - (f.y + f.h / 2);
        const d = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, dt * MAGNET_BEAM.homing);
        f.vx += ((dx / d) * MAGNET_BEAM.throwSpeed - f.vx) * k;
        f.vy += ((dy / d) * MAGNET_BEAM.throwSpeed - f.vy) * k;
      }
      const sx = f.vx * dt;
      const sy = f.vy * dt;
      f.x += sx;
      f.y += sy;
      f.travel += Math.hypot(sx, sy);
      let stop = f.travel > MAGNET_BEAM.maxTravel;
      if (!stop) {
        for (const plat of e.platforms) {
          if (plat.active !== false && rectsOverlap(f, plat)) {
            stop = true;
            f.x -= sx;
            f.y -= sy;
            break;
          }
        }
      }
      if (!stop) {
        for (const en of e.enemies) {
          if (!en.alive || en.phased || en.untargetable) continue;
          if (rectsOverlap(f, en)) {
            e.damageEnemy(en, MAGNET_BEAM.damage, MAG_POL_COLORS[f.pol] || "#00F0FF", true, true);
            e.fx.shockwave(f.x + f.w / 2, f.y + f.h / 2, { radius: 90, color: "#FACC15" });
            stop = true;
            break;
          }
        }
      }
      if (Math.random() < 0.8) {
        e.particles.emit(f.x + f.w / 2, f.y + f.h / 2, 1, { color: Math.random() < 0.5 ? "#00F0FF" : "#FACC15", speedMin: 10, speedMax: 40, gravity: 0, lifeMin: 0.15, lifeMax: 0.3 });
      }
      if (stop) {
        f.state = "free";
        f.vx = 0;
        f.vy = 0;
        f.homingTarget = null;
        f.restX = clamp(f.x, 40, Math.max(40, e.level.worldWidth - 80));
        f.restY = f.y;
        e.particles.emit(f.x + f.w / 2, f.y + f.h / 2, 10, { color: MAG_POL_COLORS[f.pol] || "#00F0FF", shape: "geometric" });
        e.sound.playEnemyHit();
        this.fired.splice(i, 1);
      }
    }
  }

  /* Haz, objetos enganchados / lanzados, retícula y pista de fijación (coordenadas de mundo) */
  draw(ctx, camX) {
    const e = this.engine;
    const p = e.player;
    const t = this.t;
    const b = this.held;

    if (b) {
      const hx = p.x + p.w / 2 + (p.facing || 1) * 10 - camX;
      const hy = p.y + p.h * 0.42;
      const bx = b.x + b.w / 2 - camX;
      const by = b.y + b.h / 2;
      ctx.save();
      // Haz magnético: dos hebras onduladas cian / dorado
      for (let s = 0; s < 2; s++) {
        ctx.strokeStyle = s === 0 ? "rgba(0, 240, 255, 0.85)" : "rgba(250, 204, 21, 0.75)";
        ctx.shadowColor = s === 0 ? "#00F0FF" : "#FACC15";
        ctx.shadowBlur = Renderer25D.quality === "low" ? 0 : 12;
        ctx.lineWidth = s === 0 ? 3 : 1.8;
        ctx.beginPath();
        const segs = 10;
        for (let k = 0; k <= segs; k++) {
          const f = k / segs;
          const x = hx + (bx - hx) * f;
          const y = hy + (by - hy) * f;
          const nx = -(by - hy);
          const ny = bx - hx;
          const nl = Math.hypot(nx, ny) || 1;
          const w = Math.sin(f * Math.PI) * Math.sin(t * 18 + f * 9 + s * 2.4) * 7;
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x + (nx / nl) * w, y + (ny / nl) * w);
        }
        ctx.stroke();
      }
      // Anillos de levitación
      ctx.shadowBlur = 0;
      ctx.strokeStyle = `rgba(0, 240, 255, ${0.45 + Math.sin(t * 8) * 0.2})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(bx, by, 30 + Math.sin(t * 6) * 3, 10, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (this.grabFx > 0) {
        ctx.globalAlpha = this.grabFx / 0.35;
        ctx.strokeStyle = "#FFFFFF";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(bx, by, 40 * (1.4 - this.grabFx), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      drawMagBlock(ctx, b, b.x - camX, { glow: 22 + Math.sin(t * 20) * 6, glowColor: "#00F0FF" });
      if (this.target) this.drawReticle(ctx, this.target, camX);
      else {
        ctx.save();
        ctx.fillStyle = "#E2E8F0";
        ctx.font = "800 10px 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(e.touchMode ? "DESLIZA PARA LANZAR" : "F: LANZAR", bx, b.y - 10);
        ctx.restore();
      }
    } else {
      // Pista: objeto enganchable en rango
      const pc = this.playerCenter();
      const near = this.nearestFree(pc.x, pc.y, e.touchMode ? MAGNET_BEAM.touchRange * 0.7 : MAGNET_BEAM.grabRange);
      if (near) {
        const nx = near.x + near.w / 2 - camX;
        ctx.save();
        ctx.strokeStyle = `rgba(0, 240, 255, ${0.5 + Math.sin(t * 7) * 0.3})`;
        ctx.setLineDash([5, 5]);
        ctx.lineDashOffset = -t * 30;
        ctx.lineWidth = 2;
        ctx.strokeRect(near.x - camX - 7, near.y - 7, near.w + 14, near.h + 14);
        ctx.setLineDash([]);
        ctx.fillStyle = "#00F0FF";
        ctx.font = "900 10px 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(e.touchMode ? "TOCA · IMÁN" : "F · IMÁN", nx, near.y - 13);
        ctx.restore();
      }
    }

    for (const f of this.fired) {
      drawMagBlock(ctx, f, f.x - camX, { glow: 24, glowColor: "#FACC15" });
    }
  }

  drawReticle(ctx, en, camX) {
    const t = this.t;
    const cx = en.x + en.w / 2 - camX;
    const cy = en.y + en.h / 2;
    const r = Math.max(en.w, en.h) * 0.55 + 12 + Math.sin(t * 9) * 3;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = "#FACC15";
    ctx.shadowColor = "#FACC15";
    ctx.shadowBlur = Renderer25D.quality === "low" ? 0 : 14;
    ctx.lineWidth = 2.4;
    ctx.rotate(t * 1.6);
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.arc(0, 0, r, k * (Math.PI / 2) + 0.2, k * (Math.PI / 2) + 1.2);
      ctx.stroke();
    }
    ctx.rotate(-t * 1.6);
    ctx.strokeStyle = "#00F0FF";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r - 10, 0);
    ctx.lineTo(-r + 6, 0);
    ctx.moveTo(r + 10, 0);
    ctx.lineTo(r - 6, 0);
    ctx.moveTo(0, -r - 10);
    ctx.lineTo(0, -r + 6);
    ctx.moveTo(0, r + 10);
    ctx.lineTo(0, r - 6);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#FACC15";
    ctx.font = "900 10px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(this.engine.touchMode ? "TOCA EL BLANCO" : "F: DISPARAR", 0, -r - 14);
    ctx.restore();
  }

  addLights(L, camX) {
    if (this.held) {
      const b = this.held;
      L.add(b.x + b.w / 2 - camX, b.y + b.h / 2, 120, "#00F0FF", 0.75, true);
    }
    for (const f of this.fired) L.add(f.x + f.w / 2 - camX, f.y + f.h / 2, 110, "#FACC15", 0.7, true);
  }
}
