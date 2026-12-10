"use strict";
/* Jefe del segundo bloque (S15 y S20)

   · OverlordGlitch (S15, arena 2.5D): 3 fases según su barra de vida. En cada fase la arena cambia
     de dimensión y de ritmo musical (lo aplica el modo con onBossPhase(fase)). */

function bossShot(eps, x, y, vx, vy, size, color, core = "#FDF2F8") {
  eps.push(new Projectile(x - size / 2, y - size / 2, vx, vy, { owner: "enemy", w: size, h: size, color, coreColor: core }));
}


/* ======================= OVERLORD GLITCH (S15) ======================= */
class OverlordGlitch {
  constructor(cfg) {
    this.type = "overlord-glitch";
    this.arena = cfg.arena; // { x, y, w, h }
    this.w = 132;
    this.h = 132;
    this.x = cfg.arena.x + cfg.arena.w / 2 - this.w / 2;
    this.y = cfg.arena.y - 260; // entra desde arriba
    this.hp = 36;
    this.maxHp = 36;
    // Modo Giga (×5): cada golpe potenciado arranca hasta 6 PV (1/6 de la barra) y los topes de
    // fase siguen exigiendo al menos 6 impactos: nunca cae de un solo disparo
    this.gigaHitCap = 6;
    this.alive = true;
    this.invulnerable = true; // el daño pasa por onShot / onBlocked (con tope por fase)
    this.alwaysActive = true;
    this.noDrops = true;
    this.noSlices = true;
    this.stompable = false;
    this.superValue = 0;
    this.flashTimer = 0;
    this.laserHitCooldown = 0;
    this.t = 0;
    this.phase = 1;
    this.entering = true;
    this.phaseLock = 0;
    this.hitCd = 0;
    this.shotCd = 1.6;
    this.ringCd = 3;
    this.rainCd = 1;
    this.sweep = null;
    this.sweepCd = 3;
    this.glitch = 0;
  }

  phaseFor(hp) {
    return hp > 24 ? 1 : hp > 12 ? 2 : 3;
  }

  hit(engine, dmg, cx, cy) {
    if (this.entering || this.phaseLock > 0) {
      engine.particles.emit(cx, cy, 4, { color: "#A78BFA", speedMin: 40, speedMax: 120, gravity: 0 });
      return;
    }
    // Tope por fase: cada tercio de la barra hay que ganárselo (el Súper no lo borra de golpe)
    const floor = this.phase === 1 ? 24 : this.phase === 2 ? 12 : 0;
    this.hp = Math.max(floor, this.hp - dmg);
    this.flashTimer = 0.1;
    this.glitch = 0.25;
    engine.sound.playEnemyHit();
    engine.particles.emit(cx, cy, 5, { color: "#FF2BD6", speedMin: 50, speedMax: 150, shape: "geometric", gravity: 0 });
    if (this.hp <= 0) {
      engine.fx.popup(this.x + this.w / 2, this.y - 10, "撃破!", { sub: "GEKIHA! · OVERLORD DERROTADO", color: "#FFE14D", size: 40, life: 1 });
      engine.fx.shockwave(this.x + this.w / 2, this.y + this.h / 2, { radius: 320, color: "#FF2BD6", life: 0.35 });
      engine.sound.playExplosionBig();
      this.invulnerable = false;
      engine.damageEnemy(this, 99, PALETTE.superGold, false, true);
      engine.burstBits(this.x + this.w / 2, this.y + this.h / 2, 16, 10);
      engine.shakeImpulse(0, 1, 0.5);
      if (engine.mode && engine.mode.onBossDefeated) engine.mode.onBossDefeated(this);
      return;
    }
    if (this.hp <= floor && floor > 0) this.nextPhase(engine);
  }

  nextPhase(engine) {
    this.phase += 1;
    this.phaseLock = 1.6;
    this.sweep = null;
    const cx = this.x + this.w / 2;
    const cy = this.y + this.h / 2;
    engine.fx.shockwave(cx, cy, { radius: 300, color: this.phase === 2 ? "#4ADE80" : "#F43F5E", life: 0.35 });
    engine.fx.impactFlash(cx, cy, 1);
    engine.fx.popup(cx, cy - 90, this.phase === 2 ? "第二形態!" : "最終形態!", {
      sub: this.phase === 2 ? "FASE 2 · DIMENSIÓN 8-BITS" : "FASE 3 · GRAVEDAD DUAL",
      color: this.phase === 2 ? "#4ADE80" : "#F43F5E",
      size: 36,
      life: 1
    });
    engine.sound.playBossPhase();
    engine.shakeImpulse(0, 1, 0.35);
    engine.hitstopTimer = Math.max(engine.hitstopTimer, 0.12);
    if (engine.mode && engine.mode.onBossPhase) engine.mode.onBossPhase(this.phase, this);
  }

  onShot(engine, shot) {
    this.hit(engine, scaleHitDamage(shot.damage || 1, shot.damageMul, this), shot.x + shot.w / 2, shot.y + shot.h / 2);
    return true;
  }

  onBlocked(engine) {
    // Láser plantar / Súper / embestida Giga: 1 punto (×5 en Modo Giga) cada 0.15 s
    if (this.hitCd > 0) return;
    this.hitCd = 0.15;
    this.hit(engine, scaleHitDamage(1, engine.player.damageMul, this), this.x + this.w / 2, this.y + this.h / 2);
  }

  getHazardBoxes() {
    if (!this.sweep || this.sweep.warn > 0) return [];
    const a = this.arena;
    return [{ x: a.x, y: this.sweep.y - 12, w: a.w, h: 24 }];
  }

  update(dt, player, eps) {
    this.t += dt;
    if (this.flashTimer > 0) this.flashTimer -= dt;
    if (this.hitCd > 0) this.hitCd -= dt;
    if (this.glitch > 0) this.glitch -= dt;
    const a = this.arena;
    if (this.entering) {
      const ty = a.y + 70;
      this.y += (ty - this.y) * Math.min(1, dt * 2);
      if (Math.abs(this.y - ty) < 2) this.entering = false;
      return;
    }
    if (this.phaseLock > 0) {
      this.phaseLock -= dt;
      this.glitch = 0.2;
      return;
    }
    // Movimiento en ocho por la parte central de la arena
    const spd = 0.6 + this.phase * 0.18;
    // Amplitud limitada: con la cámara de arena el jefe siempre queda en pantalla
    const cx = a.x + a.w / 2 + Math.sin(this.t * spd) * Math.min(400, a.w / 2 - 150);
    const cy = a.y + a.h * 0.42 + Math.sin(this.t * spd * 2) * 70;
    this.x += (cx - this.w / 2 - this.x) * Math.min(1, dt * 3);
    this.y += (cy - this.h / 2 - this.y) * Math.min(1, dt * 3);
    const ox = this.x + this.w / 2;
    const oy = this.y + this.h / 2;
    const aim = Math.atan2(player.y + player.h / 2 - oy, player.x + player.w / 2 - ox);

    if (this.phase === 1) {
      // HD + Beat-Sync: anillo de 8 en cada compás y disparo apuntado cada 2 tiempos
      const beat = BEAT_STATE.active ? BEAT_STATE.beatDur : 0.5;
      this.ringCd -= dt;
      if (this.ringCd <= 0) {
        this.ringCd = beat * 4;
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2 + this.t * 0.4;
          bossShot(eps, ox, oy, Math.cos(ang) * 165, Math.sin(ang) * 165, 14, "#00F0FF", "#ECFEFF");
        }
      }
      this.shotCd -= dt;
      if (this.shotCd <= 0) {
        this.shotCd = beat * 2;
        bossShot(eps, ox, oy, Math.cos(aim) * 240, Math.sin(aim) * 240, 14, "#FF2BD6");
      }
    } else if (this.phase === 2) {
      // 8-BITS: lluvia de píxeles + ráfaga triple
      this.rainCd -= dt;
      if (this.rainCd <= 0) {
        this.rainCd = 0.42;
        const rx = a.x + 40 + Math.random() * (a.w - 80);
        bossShot(eps, rx, a.y + 10, 0, 230, 16, "#4ADE80", "#DCFCE7");
      }
      this.shotCd -= dt;
      if (this.shotCd <= 0) {
        this.shotCd = 1.5;
        for (const off of [-0.22, 0, 0.22]) {
          bossShot(eps, ox, oy, Math.cos(aim + off) * 250, Math.sin(aim + off) * 250, 14, "#FACC15");
        }
      }
    } else {
      // Gravedad dual: barridos láser avisados + espiral
      this.sweepCd -= dt;
      if (!this.sweep && this.sweepCd <= 0) {
        const pcy = player.y + player.h / 2;
        this.sweep = { y: clamp(pcy, a.y + 40, a.y + a.h - 40), warn: 0.9, life: 0.4 };
      }
      if (this.sweep) {
        if (this.sweep.warn > 0) {
          this.sweep.warn -= dt;
          if (this.sweep.warn <= 0 && this.engine) {
            this.engine.shakeImpulse(0, 1, 0.18);
            this.engine.sound.playDash();
          }
        } else {
          this.sweep.life -= dt;
          if (this.sweep.life <= 0) {
            this.sweep = null;
            this.sweepCd = 2.4;
          }
        }
      }
      this.shotCd -= dt;
      if (this.shotCd <= 0) {
        this.shotCd = 0.32;
        const ang = this.t * 2.4;
        bossShot(eps, ox, oy, Math.cos(ang) * 180, Math.sin(ang) * 180, 13, "#F43F5E");
        bossShot(eps, ox, oy, Math.cos(ang + Math.PI) * 180, Math.sin(ang + Math.PI) * 180, 13, "#F43F5E");
      }
    }
  }

  draw(ctx, camX) {
    if (!this.alive) return;
    const sx = this.x - camX;
    const y = this.y;
    const w = this.w;
    const h = this.h;
    const t = this.t;
    const a = this.arena;
    const col = this.phase === 1 ? "#00F0FF" : this.phase === 2 ? "#4ADE80" : "#F43F5E";
    ctx.save();
    // Barrido láser
    if (this.sweep) {
      const ax = a.x - camX;
      if (this.sweep.warn > 0) {
        ctx.strokeStyle = `rgba(244, 63, 94, ${0.3 + 0.5 * Math.abs(Math.sin(t * 18))})`;
        ctx.setLineDash([12, 8]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ax, this.sweep.y);
        ctx.lineTo(ax + a.w, this.sweep.y);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = "rgba(244, 63, 94, 0.5)";
        ctx.fillRect(ax, this.sweep.y - 12, a.w, 24);
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(ax, this.sweep.y - 3, a.w, 6);
      }
    }
    const glitchX = this.glitch > 0 ? (Math.random() - 0.5) * 10 : 0;
    const retro = this.phase === 2;
    if (this.flashTimer > 0) ctx.globalAlpha = 0.6;
    // Aberración cromática (copias desplazadas) al recibir daño
    if (this.glitch > 0) {
      ctx.fillStyle = "rgba(255, 43, 214, 0.45)";
      ctx.fillRect(sx - 6 + glitchX, y + 10, w, h - 20);
      ctx.fillStyle = "rgba(0, 240, 255, 0.45)";
      ctx.fillRect(sx + 6 - glitchX, y + 10, w, h - 20);
    }
    // Cartucho flotante (cuerpo del Overlord)
    ctx.fillStyle = retro ? "#14532D" : "#1E1B4B";
    if (retro) ctx.fillRect(sx, y + 18, w, h - 18);
    else {
      drawRoundedRect(ctx, sx, y + 18, w, h - 18, 14);
      ctx.fill();
    }
    ctx.fillStyle = retro ? "#166534" : "#312E81";
    ctx.fillRect(sx + 14, y, w - 28, 26);
    // Contactos dorados
    ctx.fillStyle = "#FACC15";
    for (let i = 0; i < 9; i++) ctx.fillRect(sx + 20 + i * 10.5, y + h - 12, 6, 12);
    // Etiqueta-pantalla con la cara glitch
    ctx.fillStyle = "#020617";
    ctx.fillRect(sx + 16, y + 34, w - 32, 66);
    ctx.fillStyle = col;
    const blink = Math.sin(t * 3) > 0.92 ? 2 : 12;
    ctx.fillRect(sx + 34 + glitchX, y + 50, 18, blink);
    ctx.fillRect(sx + w - 52 - glitchX, y + 50, 18, blink);
    ctx.fillRect(sx + 40, y + 80, w - 80, 4);
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(sx + 40 + i * ((w - 88) / 4), y + 76 - (i % 2) * 4, 8, 4);
    }
    // Líneas de escaneo
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = "#FFFFFF";
    for (let yy = 0; yy < 66; yy += 4) ctx.fillRect(sx + 16, y + 34 + yy + ((t * 40) % 4), w - 32, 1);
    ctx.globalAlpha = 1;
    // Anillo orbital del núcleo (bloqueo de fase)
    if (this.phaseLock > 0 || this.entering) {
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx + w / 2, y + h / 2, w * 0.8 + Math.sin(t * 12) * 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.font = "900 13px 'Yu Gothic', 'Meiryo', sans-serif";
    ctx.fillStyle = col;
    ctx.textAlign = "center";
    ctx.fillText("覇王", sx + w / 2, y + 116);
    ctx.restore();
  }
}

/* Barra de vida de jefe compartida (HUD inferior) */
function drawBossBar(ctx, name, hint, hp, maxHp, color, segments = 1) {
  const bw = 420;
  const bx = (CANVAS_WIDTH - bw) / 2;
  const by = CANVAS_HEIGHT - 34;
  drawModePanel(ctx, bx - 10, by - 20, bw + 20, 38, color);
  ctx.save();
  ctx.font = "800 11px 'Segoe UI', sans-serif";
  ctx.fillStyle = "#F8FAFC";
  ctx.textAlign = "left";
  ctx.fillText(name, bx, by - 6);
  if (hint) {
    ctx.textAlign = "right";
    ctx.fillStyle = "#CBD5E1";
    ctx.font = "600 10px 'Segoe UI', sans-serif";
    ctx.fillText(hint, bx + bw, by - 6);
  }
  ctx.fillStyle = "rgba(30, 41, 59, 0.95)";
  ctx.fillRect(bx, by, bw, 9);
  ctx.fillStyle = color;
  ctx.fillRect(bx, by, bw * clamp(hp / maxHp, 0, 1), 9);
  ctx.fillStyle = "rgba(2, 6, 23, 0.9)";
  for (let i = 1; i < segments; i++) ctx.fillRect(bx + (bw * i) / segments - 1, by - 2, 2, 13);
  ctx.restore();
}
