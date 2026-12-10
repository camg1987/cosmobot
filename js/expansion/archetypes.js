"use strict";
/* Arquetipos de enemigos de la especificación técnica:
   · KamikazeCircuit ("kamikaze-circuit"): patrulla errática, alerta 0.8 s y embestida; aturdido 2 s
     al chocar (pared, borde o escudo). Aturdido sirve de trampolín (pisotón) o de proyectil (disparo).
   · PrismTurret ("prism-turret"): láser que barre 90° cada 3 s. Invulnerable de frente mientras
     barre; vulnerable por detrás o durante el enfriamiento.
   · PylonBattery ("pylon-battery"): aura hexagonal de 300 px que hace invulnerables a los enemigos
     cercanos. Al destruirla caen todos los escudos (y se abre su compuerta, si tiene).
   · GlitchMimic ("glitch-mimic"): disfrazado de Data-Bit o de plataforma; a 60 px se revela con una
     onda expansiva, huye a saltos y, si lo destruyes, multiplica x2 los Data-Bits durante 12 s.

   El motor asigna a cada enemigo enemy.engine y enemy.platforms al cargar el nivel. */

const ARCH_GRAVITY = 1500;

/* Física de cuerpo simple contra las plataformas activas. Devuelve { wall, landed }. */
function archMoveBody(b, dt, platforms) {
  const res = { wall: false, landed: false };
  b.vy = Math.min(900, b.vy + ARCH_GRAVITY * dt);
  b.x += b.vx * dt;
  if (platforms) {
    for (const pl of platforms) {
      if (pl.active === false || !rectsOverlap(b, pl)) continue;
      if (b.vx > 0) b.x = pl.x - b.w;
      else if (b.vx < 0) b.x = pl.x + pl.w;
      res.wall = true;
    }
  }
  const prevBottom = b.y + b.h;
  b.y += b.vy * dt;
  b.grounded = false;
  if (platforms) {
    for (const pl of platforms) {
      if (pl.active === false || !rectsOverlap(b, pl)) continue;
      if (b.vy >= 0 && prevBottom <= pl.y + 10) {
        b.y = pl.y - b.h;
        b.vy = 0;
        b.grounded = true;
        res.landed = true;
      } else if (b.vy < 0) {
        b.y = pl.y + pl.h;
        b.vy = 0;
      }
    }
  }
  return res;
}

/* ¿Hay suelo delante (dir = ±1)? */
function archGroundAhead(b, platforms, dir) {
  if (!platforms) return true;
  const px = dir > 0 ? b.x + b.w + 6 : b.x - 6;
  const py = b.y + b.h + 8;
  for (const pl of platforms) {
    if (pl.active === false) continue;
    if (px >= pl.x && px <= pl.x + pl.w && py >= pl.y && py <= pl.y + pl.h) return true;
  }
  return false;
}

function archDrawShadow(ctx, cx, y, rx) {
  ctx.fillStyle = "rgba(2, 6, 23, 0.32)";
  ctx.beginPath();
  ctx.ellipse(cx, y, rx, rx * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
}

/* =====================================================================
   CORTOCIRCUITO KAMIKAZE
   ===================================================================== */
class KamikazeCircuit {
  constructor(cfg) {
    this.type = "kamikaze-circuit";
    this.w = 32;
    this.h = 30;
    this.x = cfg.x;
    this.y = cfg.y - this.h;
    this.minX = cfg.minX != null ? cfg.minX : cfg.x - 180;
    this.maxX = cfg.maxX != null ? cfg.maxX : cfg.x + 180;
    this.vx = 0;
    this.vy = 0;
    this.dir = Math.random() < 0.5 ? -1 : 1;
    this.hp = 2;
    this.maxHp = 2;
    this.alive = true;
    this.superValue = 30;
    this.bitValue = 12;
    this.flashTimer = 0;
    this.laserHitCooldown = 0;
    this.state = "patrol";
    this.stateTimer = 0;
    this.wanderTimer = 0.6;
    this.cooldown = 0.8;
    this.t = Math.random() * 5;
    this.grounded = false;
    this.bounceVy = 820;
    this.kickHits = new Set();
  }

  get stompable() {
    return true;
  }

  get contactDamage() {
    return this.state !== "kicked";
  }

  stun(engine, reason) {
    this.state = "stunned";
    this.stateTimer = 2;
    this.vx = -this.dir * 120;
    this.vy = -260;
    if (engine) {
      const cx = this.x + this.w / 2;
      engine.particles.emit(cx, this.y + this.h / 2, 12, { color: "#FDE047", speedMin: 60, speedMax: 200, shape: "geometric", gravity: 600 });
      engine.addFloatText(cx, this.y - 14, reason || "¡ATURDIDO!", "#FDE047");
      if (engine.shakeImpulse) engine.shakeImpulse(this.dir, 0, 0.14);
      else engine.screenShake = Math.max(engine.screenShake, 0.14);
      engine.sound.playBounce();
    }
  }

  /* Pisotón: aturdido = trampolín; si no, cuenta como golpe normal */
  onStomp(engine) {
    if (this.state === "stunned") {
      this.stateTimer = 2;
      this.squash = 0.25;
      engine.particles.emitRing(this.x + this.w / 2, this.y, 46, "#FDE047", 0.3);
      engine.addFloatText(this.x + this.w / 2, this.y - 12, "¡SÚPER REBOTE!", "#FDE047");
      return true;
    }
    if (this.state === "charge") {
      this.stun(engine);
      return true;
    }
    return false;
  }

  /* Tocarlo aturdido no hace daño: lo empujas */
  onTouch(engine) {
    if (this.state !== "stunned") return false;
    const p = engine.player;
    this.vx = (p.x + p.w / 2 < this.x + this.w / 2 ? 1 : -1) * 90;
    return true;
  }

  /* Disparo sobre él aturdido: sale despedido como proyectil */
  onShot(engine, shot) {
    if (this.state !== "stunned") return false;
    this.state = "kicked";
    this.stateTimer = 1.6;
    this.dir = shot.vx >= 0 ? 1 : -1;
    this.vx = this.dir * 640;
    this.vy = -120;
    this.kickHits.clear();
    engine.particles.emit(this.x + this.w / 2, this.y + this.h / 2, 10, { color: "#FFFFFF", speedMin: 80, speedMax: 220, gravity: 0 });
    engine.addFloatText(this.x + this.w / 2, this.y - 12, "¡CHUTE!", PALETTE.neonBlue);
    engine.sound.playShoot();
    return true;
  }

  explode(engine) {
    this.alive = false;
    const cx = this.x + this.w / 2;
    const cy = this.y + this.h / 2;
    engine.particles.emit(cx, cy, 26, { color: "#FDE047", speedMin: 100, speedMax: 320, shape: "geometric", gravity: 700, lifeMin: 0.5, lifeMax: 1.1 });
    engine.particles.emitRing(cx, cy, 90, "#FDE047", 0.35);
    engine.sound.playExplosionBig();
    engine.triggerSplashDamage(cx, cy, 90, 3, this);
    engine.spawnEnemyDataBits(this);
  }

  update(dt, player) {
    if (!this.alive) return;
    const e = this.engine;
    this.t += dt;
    if (this.flashTimer > 0) this.flashTimer -= dt;
    if (this.laserHitCooldown > 0) this.laserHitCooldown -= dt;
    if (this.squash > 0) this.squash -= dt;
    this.stateTimer -= dt;
    if (this.cooldown > 0) this.cooldown -= dt;

    const pcx = player.x + player.w / 2;
    const pcy = player.y + player.h / 2;
    const cx = this.x + this.w / 2;
    const dx = pcx - cx;
    const dist = Math.hypot(dx, pcy - (this.y + this.h / 2));

    if (this.state === "patrol") {
      // Patrulla errática: cambios de rumbo aleatorios y pequeños saltitos
      this.wanderTimer -= dt;
      if (this.wanderTimer <= 0) {
        this.wanderTimer = 0.4 + Math.random() * 0.9;
        if (Math.random() < 0.45) this.dir *= -1;
        if (this.grounded && Math.random() < 0.3) this.vy = -240;
      }
      if (this.x < this.minX) this.dir = 1;
      if (this.x + this.w > this.maxX) this.dir = -1;
      if (this.grounded && !archGroundAhead(this, this.platforms, this.dir)) this.dir *= -1;
      this.vx = this.dir * (70 + Math.sin(this.t * 7) * 30);
      if (this.cooldown <= 0 && dist < 260 && Math.abs(pcy - (this.y + this.h / 2)) < 90) {
        this.state = "alert";
        this.stateTimer = 0.8;
        this.dir = dx >= 0 ? 1 : -1;
        if (e) e.sound.playEnemyHit();
      }
    } else if (this.state === "alert") {
      // Telegrafía: se queda vibrando 0.8 s con un "!" antes de embestir
      this.vx = 0;
      this.dir = dx >= 0 ? 1 : -1;
      if (this.stateTimer <= 0) {
        this.state = "charge";
        this.stateTimer = 1.6;
        this.vx = this.dir * 520;
      }
    } else if (this.state === "charge") {
      this.vx = this.dir * 520;
      if (Math.random() < 0.8 && e) {
        e.particles.emit(this.x + (this.dir > 0 ? 0 : this.w), this.y + this.h * 0.7, 1, { color: "#FDE047", speedMin: 20, speedMax: 80, gravity: 300, lifeMin: 0.2, lifeMax: 0.4 });
      }
      if (this.grounded && !archGroundAhead(this, this.platforms, this.dir)) {
        this.vx = 0;
        this.stun(e, "¡AL BORDE!");
      } else if (this.stateTimer <= 0) {
        this.state = "patrol";
        this.cooldown = 1.2;
      }
    } else if (this.state === "stunned") {
      this.vx *= Math.pow(0.02, dt);
      if (this.stateTimer <= 0) {
        this.state = "patrol";
        this.cooldown = 1.4;
      }
    } else if (this.state === "kicked") {
      this.vx = this.dir * 640;
      if (e) {
        for (const other of e.enemies) {
          if (other === this || !other.alive || other.phased || this.kickHits.has(other)) continue;
          if (rectsOverlap(this, other)) {
            this.kickHits.add(other);
            e.damageEnemy(other, 4, "#FDE047", true, true);
            this.explode(e);
            return;
          }
        }
      }
      if (this.stateTimer <= 0 && e) {
        this.explode(e);
        return;
      }
    }

    const res = archMoveBody(this, dt, this.platforms);
    if (res.wall) {
      if (this.state === "charge") this.stun(e, "¡CRASH!");
      else if (this.state === "kicked" && e) {
        this.explode(e);
        return;
      } else this.dir *= -1;
    }
    // Escudo deflector de la nave o del jugador
    if (player.shieldActive && this.state === "charge" && rectsOverlap(this, player)) this.stun(e, "¡REBOTA EN EL ESCUDO!");
    if (e && this.y > (e.level.pitY || 900) + 200) {
      this.alive = false;
      this.escaped = true;
    }
  }

  /* El motor avisa cuando su embestida golpea al jugador */
  onHitPlayer(engine) {
    if (this.state === "charge") this.stun(engine, "¡BOOM!");
  }

  draw(ctx, cameraX) {
    if (!this.alive) return;
    const sx = this.x - cameraX;
    if (sx < -80 || sx > CANVAS_WIDTH + 80) return;
    const cx = sx + this.w / 2;
    const cy = this.y + this.h / 2;
    const st = this.state;
    const shake = st === "alert" ? Math.sin(this.t * 80) * 2.5 : 0;
    const sq = this.squash > 0 ? 1 + this.squash : 1;

    ctx.save();
    archDrawShadow(ctx, cx, this.y + this.h + 1, 15);
    ctx.translate(cx + shake, this.y + this.h);
    ctx.scale(sq, 1 / sq);
    ctx.translate(0, -this.h / 2);
    if (st === "stunned") ctx.rotate(Math.sin(this.t * 6) * 0.35);
    if (st === "kicked") ctx.rotate(this.t * 22 * this.dir);

    // Cuerpo: estrella eléctrica con núcleo
    const hot = st === "alert" || st === "charge";
    ctx.shadowColor = hot ? "#FF3B30" : "#FDE047";
    ctx.shadowBlur = st === "stunned" ? 4 : 16;
    ctx.fillStyle = this.flashTimer > 0 ? "#FFFFFF" : st === "stunned" ? "#A3A3A3" : hot ? "#FDBA74" : "#FDE047";
    ctx.beginPath();
    const spikes = 9;
    for (let k = 0; k < spikes * 2; k++) {
      const a = (k / (spikes * 2)) * Math.PI * 2 + this.t * (st === "stunned" ? 1 : 5);
      const r = k % 2 === 0 ? 16 + (st === "stunned" ? 0 : Math.random() * 3) : 9;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r * 0.9;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;

    // Cara
    ctx.fillStyle = PALETTE.deepBlue;
    ctx.beginPath();
    ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
    ctx.fill();
    if (st === "stunned") {
      ctx.strokeStyle = "#FDE047";
      ctx.lineWidth = 1.6;
      for (const ex of [-3.5, 3.5]) {
        ctx.beginPath();
        ctx.moveTo(ex - 2, -3);
        ctx.lineTo(ex + 2, 1);
        ctx.moveTo(ex + 2, -3);
        ctx.lineTo(ex - 2, 1);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = hot ? "#FF3B30" : "#FDE047";
      ctx.fillRect(-5 + this.dir * 1.5, -3, 3, 4);
      ctx.fillRect(2 + this.dir * 1.5, -3, 3, 4);
    }
    ctx.restore();

    // Estrellitas de aturdimiento / aviso de alerta
    ctx.save();
    if (st === "stunned") {
      ctx.fillStyle = "#FDE047";
      for (let k = 0; k < 3; k++) {
        const a = this.t * 4 + (k * Math.PI * 2) / 3;
        ctx.fillRect(cx + Math.cos(a) * 16 - 2, this.y - 8 + Math.sin(a) * 4 - 2, 4, 4);
      }
    } else if (st === "alert") {
      ctx.fillStyle = "#FF3B30";
      ctx.font = "900 20px Montserrat, sans-serif";
      ctx.textAlign = "center";
      ctx.shadowColor = "#FF3B30";
      ctx.shadowBlur = 10;
      ctx.fillText("!", cx, this.y - 10 - Math.abs(Math.sin(this.t * 14)) * 4);
    }
    ctx.restore();
  }
}

/* =====================================================================
   TORRETA PRISMA
   ===================================================================== */
class PrismTurret {
  constructor(cfg) {
    this.type = "prism-turret";
    this.noSlices = true; // ya tiene volumen propio (pirámide extruida)
    this.w = 42;
    this.h = 34;
    this.mount = cfg.mount || "floor";
    this.x = cfg.x - this.w / 2;
    this.y = this.mount === "ceiling" ? cfg.y : cfg.y - this.h;
    this.facing = cfg.facing || 1;
    this.hp = 3;
    this.maxHp = 3;
    this.alive = true;
    this.superValue = 40;
    this.bitValue = 20;
    this.flashTimer = 0;
    this.laserHitCooldown = 0;
    this.cycle = (cfg.offset || 0) % 3;
    this.sweepDur = 1.2;
    this.coolDur = 1.8;
    this.range = cfg.range || 720;
    this.beamEnd = null;
    this.t = 0;
    this.deflectFlash = 0;
  }

  get stompable() {
    return true;
  }

  get sweeping() {
    return this.cycle < this.sweepDur;
  }

  get telegraph() {
    return !this.sweeping && this.cycle > this.sweepDur + this.coolDur - 0.45;
  }

  /* Ángulo actual del haz (0 = horizontal hacia delante; gira 90° alejándose de su anclaje) */
  beamAngle() {
    const k = clamp(this.cycle / this.sweepDur, 0, 1);
    const ease = k * k * (3 - 2 * k);
    const vert = this.mount === "ceiling" ? 1 : -1;
    const a = ease * (Math.PI / 2);
    return { dx: Math.cos(a) * this.facing, dy: Math.sin(a) * vert };
  }

  origin() {
    return {
      x: this.x + this.w / 2 + this.facing * 10,
      y: this.mount === "ceiling" ? this.y + this.h - 12 : this.y + 12
    };
  }

  /* Los disparos de frente rebotan en el prisma mientras barre */
  deflects(shot) {
    if (!this.sweeping) return false;
    return shot.vx * this.facing < 0;
  }

  onDeflect(engine, shot) {
    this.deflectFlash = 0.15;
    engine.particles.emit(shot.x + shot.w / 2, shot.y + shot.h / 2, 7, { color: "#F9A8D4", speedMin: 60, speedMax: 180, gravity: 0 });
    engine.sound.playEnemyHit();
  }

  update(dt) {
    if (!this.alive) return;
    this.t += dt;
    if (this.flashTimer > 0) this.flashTimer -= dt;
    if (this.laserHitCooldown > 0) this.laserHitCooldown -= dt;
    if (this.deflectFlash > 0) this.deflectFlash -= dt;
    const prev = this.sweeping;
    this.cycle = (this.cycle + dt) % (this.sweepDur + this.coolDur);
    if (!prev && this.sweeping && this.engine && !this.phased) {
      const p = this.engine.player;
      if (Math.abs(p.x - this.x) < 800 && Math.abs(p.y - this.y) < 500) this.engine.sound.playPulseShot();
    }
    this.beamEnd = this.sweeping ? this.raycast() : null;
  }

  raycast() {
    const o = this.origin();
    const d = this.beamAngle();
    const plats = this.platforms || [];
    let len = this.range;
    for (let s = 14; s < this.range; s += 8) {
      const px = o.x + d.dx * s;
      const py = o.y + d.dy * s;
      let hit = false;
      for (const pl of plats) {
        if (pl.active === false) continue;
        if (px >= pl.x && px <= pl.x + pl.w && py >= pl.y && py <= pl.y + pl.h) {
          hit = true;
          break;
        }
      }
      if (hit) {
        len = s;
        break;
      }
    }
    return { x: o.x + d.dx * len, y: o.y + d.dy * len, len };
  }

  getHazardBoxes() {
    if (!this.sweeping || !this.beamEnd) return [];
    const o = this.origin();
    const d = this.beamAngle();
    const boxes = [];
    for (let s = 20; s < this.beamEnd.len; s += 22) {
      boxes.push({ x: o.x + d.dx * s - 7, y: o.y + d.dy * s - 7, w: 14, h: 14 });
    }
    return boxes;
  }

  draw(ctx, cameraX) {
    if (!this.alive) return;
    const sx = this.x - cameraX;
    if (sx < -760 || sx > CANVAS_WIDTH + 760) return;
    const ceiling = this.mount === "ceiling";
    const baseY = ceiling ? this.y : this.y + this.h;
    const apexY = ceiling ? this.y + this.h : this.y;
    const cx = sx + this.w / 2;
    const o = this.origin();
    const ox = o.x - cameraX;

    ctx.save();
    // Línea de aviso antes del barrido
    if (this.telegraph) {
      ctx.strokeStyle = `rgba(244, 114, 182, ${0.35 + Math.sin(this.t * 40) * 0.25})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(ox, o.y);
      ctx.lineTo(ox + this.facing * 220, o.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Pirámide extruida: cara trasera oscura, cara frontal de cristal
    const back = this.facing > 0 ? sx : sx + this.w;
    const front = this.facing > 0 ? sx + this.w : sx;
    const tipX = cx + this.facing * 6;
    ctx.fillStyle = "#3B0A2A";
    ctx.beginPath();
    ctx.moveTo(back, baseY);
    ctx.lineTo(cx, baseY);
    ctx.lineTo(tipX, apexY);
    ctx.closePath();
    ctx.fill();
    const glass = ctx.createLinearGradient(cx, apexY, front, baseY);
    glass.addColorStop(0, this.flashTimer > 0 ? "#FFFFFF" : "#FBCFE8");
    glass.addColorStop(1, this.deflectFlash > 0 ? "#FFFFFF" : "#BE185D");
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.lineTo(front, baseY);
    ctx.lineTo(tipX, apexY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = this.sweeping ? "#FDF2F8" : "#F472B6";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(back, baseY);
    ctx.lineTo(tipX, apexY);
    ctx.lineTo(front, baseY);
    ctx.moveTo(cx, baseY);
    ctx.lineTo(tipX, apexY);
    ctx.stroke();
    // Zócalo
    ctx.fillStyle = PALETTE.deepBlue;
    ctx.fillRect(sx - 4, ceiling ? baseY - 1 : baseY - 5, this.w + 8, 6);
    // Ojo / cristal emisor
    ctx.fillStyle = this.sweeping ? "#FFFFFF" : this.telegraph ? "#F472B6" : "#64748B";
    ctx.shadowColor = "#F472B6";
    ctx.shadowBlur = this.sweeping ? 16 : 4;
    ctx.beginPath();
    ctx.arc(ox, o.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Indicador de vulnerabilidad durante el enfriamiento
    if (!this.sweeping) {
      ctx.strokeStyle = "rgba(52, 211, 153, 0.75)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, (baseY + apexY) / 2, 26 + Math.sin(this.t * 6) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Haz láser aditivo
    if (this.sweeping && this.beamEnd) {
      const ex = this.beamEnd.x - cameraX;
      const ey = this.beamEnd.y;
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(244, 114, 182, 0.35)";
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(ox, o.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.strokeStyle = "rgba(251, 207, 232, 0.9)";
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = "rgba(244, 114, 182, 0.6)";
      ctx.beginPath();
      ctx.arc(ex, ey, 9 + Math.random() * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";
    }
    ctx.restore();
  }
}

/* =====================================================================
   BATERÍA PILÓN
   ===================================================================== */
class PylonBattery {
  constructor(cfg) {
    this.type = "pylon-battery";
    this.noSlices = true; // cilindro 2.5D propio; su aura no cabe en la capa
    this.w = 36;
    this.h = 64;
    this.mount = cfg.mount || "floor";
    this.x = cfg.x - this.w / 2;
    this.y = this.mount === "ceiling" ? cfg.y : cfg.y - this.h;
    this.gateId = cfg.gateId;
    this.blasterImmune = Boolean(cfg.blasterImmune != null ? cfg.blasterImmune : cfg.gateId);
    this.auraRadius = cfg.auraRadius || 300;
    this.hp = cfg.hp || 4;
    this.maxHp = this.hp;
    this.alive = true;
    this.superValue = 45;
    this.bitValue = 24;
    this.flashTimer = 0;
    this.laserHitCooldown = 0;
    this.t = Math.random() * 4;
    this.linked = [];
    this.contactDamage = true;
    this.airDrop = this.mount === "ceiling";
  }

  get invulnerable() {
    return this.blasterImmune;
  }

  onBlocked(engine) {
    if (this.blockMsgCd > 0) return;
    this.blockMsgCd = 1.2;
    engine.addFloatText(this.x + this.w / 2, this.y - 10, this.gateId ? "INMUNE · LÁNZALE UN BLOQUE" : "INMUNE", "#FDE047");
  }

  centre() {
    return { x: this.x + this.w / 2, y: this.y + this.h / 2 };
  }

  update(dt) {
    if (!this.alive) return;
    this.t += dt;
    if (this.flashTimer > 0) this.flashTimer -= dt;
    if (this.laserHitCooldown > 0) this.laserHitCooldown -= dt;
    if (this.blockMsgCd > 0) this.blockMsgCd -= dt;
  }

  onDeath(engine) {
    const c = this.centre();
    engine.particles.emitRing(c.x, c.y, this.auraRadius, "#FDE047", 0.5);
    // Onda expansiva 2.5D sobre el plano en el que se apoya
    if (engine.fx) {
      const groundY = this.mount === "ceiling" ? this.y : this.y + this.h;
      engine.fx.shockwave(c.x, groundY, { radius: this.auraRadius, color: "#FDE047" });
      engine.fx.shockwave(c.x, groundY, { radius: this.auraRadius * 0.6, color: "#FF2BD6", life: 0.2 });
    }
    engine.particles.emit(c.x, c.y, 30, { color: "#FDE047", speedMin: 120, speedMax: 340, shape: "geometric", gravity: 600, lifeMin: 0.6, lifeMax: 1.2 });
    engine.sound.playExplosionBig();
    if (engine.shakeImpulse) engine.shakeImpulse(0, 1, 0.3);
    if (this.linked.length) engine.addFloatText(c.x, c.y - 50, "¡ESCUDOS ANULADOS!", "#FDE047");
    for (const en of this.linked) if (en.shieldedBy === this) en.shieldedBy = null;
    this.linked = [];
    if (this.gateId != null) {
      const gate = engine.platforms.find((pl) => pl.kind === "gate" && pl.gateId === this.gateId);
      if (gate && gate.active !== false) {
        gate.active = false;
        engine.particles.emit(gate.x + gate.w / 2, gate.y + gate.h / 2, 30, { color: PALETTE.neonBlue, speedMin: 60, speedMax: 260, shape: "geometric" });
        engine.addFloatText(gate.x + gate.w / 2, gate.y - 20, "COMPUERTA ABIERTA", PALETTE.neonBlue);
      }
    }
  }

  drawHex(ctx, x, y, r, rot) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = rot + (i / 6) * Math.PI * 2;
      if (i === 0) ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      else ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.closePath();
  }

  draw(ctx, cameraX) {
    if (!this.alive) return;
    const sx = this.x - cameraX;
    if (sx < -360 || sx > CANVAS_WIDTH + 360) return;
    const c = this.centre();
    const cx = c.x - cameraX;
    const pulse = 0.5 + Math.sin(this.t * 3) * 0.5;

    ctx.save();
    // Aura hexagonal (sólo un tenue panal en el borde para no tapar el juego)
    if (!this.phased) {
      ctx.globalCompositeOperation = "lighter";
      const g = ctx.createRadialGradient(cx, c.y, this.auraRadius * 0.6, cx, c.y, this.auraRadius);
      g.addColorStop(0, "rgba(250, 204, 21, 0)");
      g.addColorStop(1, `rgba(250, 204, 21, ${0.06 + pulse * 0.04})`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, c.y, this.auraRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(253, 224, 71, ${0.18 + pulse * 0.12})`;
      ctx.lineWidth = 1.2;
      this.drawHex(ctx, cx, c.y, this.auraRadius, this.t * 0.2);
      ctx.stroke();

      // Enlaces de energía y burbujas hexagonales sobre los enemigos protegidos
      for (const en of this.linked) {
        if (!en.alive) continue;
        const ex = en.x + en.w / 2 - cameraX;
        const ey = en.y + en.h / 2;
        ctx.strokeStyle = "rgba(253, 224, 71, 0.55)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx, this.y + 8);
        const mx = (cx + ex) / 2;
        const my = Math.min(this.y, ey) - 40;
        ctx.quadraticCurveTo(mx + (Math.random() - 0.5) * 10, my, ex, ey);
        ctx.stroke();
        const r = Math.max(en.w, en.h) * 0.75 + 4;
        ctx.strokeStyle = `rgba(253, 224, 71, ${0.5 + pulse * 0.3})`;
        ctx.fillStyle = "rgba(250, 204, 21, 0.08)";
        this.drawHex(ctx, ex, ey, r, Math.PI / 6);
        ctx.fill();
        ctx.stroke();
        for (let k = 0; k < 3; k++) {
          this.drawHex(ctx, ex + Math.cos(k * 2.1 + this.t) * r * 0.5, ey + Math.sin(k * 2.1 + this.t) * r * 0.5, r * 0.22, 0);
          ctx.stroke();
        }
      }
      ctx.globalCompositeOperation = "source-over";
    }

    // Cilindro 2.5D: cuerpo con degradado lateral, tapas elípticas y bobinas
    const ceiling = this.mount === "ceiling";
    const body = ctx.createLinearGradient(sx, 0, sx + this.w, 0);
    body.addColorStop(0, "#422006");
    body.addColorStop(0.35, this.flashTimer > 0 ? "#FFFFFF" : "#CA8A04");
    body.addColorStop(0.6, "#FDE047");
    body.addColorStop(1, "#713F12");
    ctx.fillStyle = body;
    ctx.fillRect(sx + 4, this.y + 6, this.w - 8, this.h - 12);
    ctx.fillStyle = "#1E293B";
    ctx.beginPath();
    ctx.ellipse(cx, ceiling ? this.y + 4 : this.y + this.h - 4, this.w / 2 + 3, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Bobinas
    for (let k = 0; k < 3; k++) {
      const yy = this.y + 16 + k * 14;
      ctx.strokeStyle = "#0F172A";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, yy, this.w / 2 - 2, 4, 0, 0, Math.PI);
      ctx.stroke();
    }
    // Tapa / borne energético
    const capY = ceiling ? this.y + this.h - 6 : this.y + 6;
    ctx.fillStyle = "#FEF9C3";
    ctx.shadowColor = "#FDE047";
    ctx.shadowBlur = 12 + pulse * 10;
    ctx.beginPath();
    ctx.ellipse(cx, capY, this.w / 2 - 4, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    // Chispas
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    const sy2 = ceiling ? capY + 4 : capY - 4;
    ctx.moveTo(cx, sy2);
    ctx.lineTo(cx + (Math.random() - 0.5) * 16, sy2 + (ceiling ? 8 : -8));
    ctx.lineTo(cx + (Math.random() - 0.5) * 22, sy2 + (ceiling ? 16 : -16));
    ctx.stroke();

    if (this.hp < this.maxHp) {
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      ctx.fillRect(cx - 16, this.y - 10, 32, 4);
      ctx.fillStyle = "#FDE047";
      ctx.fillRect(cx - 15, this.y - 9, 30 * (this.hp / this.maxHp), 2);
    }
    ctx.restore();
  }
}

/* El motor llama a esto cada fotograma: recalcula qué enemigos protege cada Pilón */
function updatePylonShields(enemies) {
  const pylons = [];
  for (const en of enemies) {
    en.shieldedBy = null;
    if (en.type === "pylon-battery" && en.alive && !en.phased) {
      en.linked = [];
      pylons.push(en);
    }
  }
  if (!pylons.length) return;
  for (const en of enemies) {
    if (!en.alive || en.phased || en.type === "pylon-battery" || en.untargetable) continue;
    const ex = en.x + en.w / 2;
    const ey = en.y + en.h / 2;
    for (const py of pylons) {
      const c = py.centre();
      if (Math.hypot(ex - c.x, ey - c.y) <= py.auraRadius) {
        en.shieldedBy = py;
        py.linked.push(en);
        break;
      }
    }
  }
}

/* =====================================================================
   GLITCH-MIMIC
   ===================================================================== */
class GlitchMimic {
  constructor(cfg) {
    this.type = "glitch-mimic";
    this.disguise = cfg.disguise || "bit";
    this.homeX = cfg.x;
    this.homeY = cfg.y;
    if (this.disguise === "platform") {
      this.w = 30;
      this.h = 26;
      this.fakePlat = { x: cfg.x - 50, y: cfg.y, w: 100, h: 18, kind: "solid", mimic: true, noRespawn: true };
      this.x = cfg.x - this.w / 2;
      this.y = cfg.y - this.h;
    } else {
      this.w = 26;
      this.h = 26;
      this.x = cfg.x - this.w / 2;
      this.y = cfg.y - 46;
    }
    this.vx = 0;
    this.vy = 0;
    this.hp = 2;
    this.maxHp = 2;
    this.alive = true;
    this.superValue = 30;
    this.bitValue = 18;
    this.flashTimer = 0;
    this.laserHitCooldown = 0;
    this.state = "disguised";
    this.t = Math.random() * 4;
    this.hopTimer = 0;
    this.shock = 0;
    this.glitch = 0;
    this.glitchTimer = 1.5;
    this.lastBeatGroup = -1;
    this.grounded = false;
    this.airDrop = true;
  }

  get untargetable() {
    return this.state === "disguised";
  }

  get contactDamage() {
    return this.state !== "disguised";
  }

  get stompable() {
    return this.state !== "disguised";
  }

  get lightOff() {
    return this.state === "disguised";
  }

  /* El motor lo llama al cargar: la plataforma falsa forma parte del nivel */
  attach(engine) {
    if (this.fakePlat) engine.platforms.push(this.fakePlat);
  }

  reveal() {
    const e = this.engine;
    this.state = "flee";
    this.shock = 0.45;
    this.hopTimer = 0.35;
    if (this.fakePlat) this.fakePlat.active = false;
    if (!e) return;
    const cx = this.x + this.w / 2;
    const cy = this.y + this.h / 2;
    e.particles.emitRing(cx, cy, 110, "#E879F9", 0.4);
    e.particles.emit(cx, cy, 18, { color: "#E879F9", speedMin: 80, speedMax: 260, shape: "geometric", gravity: 300 });
    e.addFloatText(cx, cy - 30, "¡GLITCH-MIMIC!", "#E879F9");
    e.sound.playExplosionBig();
    if (e.shakeImpulse) e.shakeImpulse(0, -1, 0.2);
    const p = e.player;
    const d = Math.hypot(p.x + p.w / 2 - cx, p.y + p.h / 2 - cy);
    if (d < 110) {
      const dir = p.x + p.w / 2 < cx ? -1 : 1;
      e.damagePlayer(dir, -360);
    }
  }

  onDeath(engine) {
    engine.bitMultiplier = 2;
    engine.bitMultiplierTimer = 12;
    engine.addFloatText(this.x + this.w / 2, this.y - 30, "◈ BITS x2 · 12 s", "#E879F9");
    engine.particles.emitRing(this.x + this.w / 2, this.y + this.h / 2, 80, "#E879F9", 0.35);
  }

  update(dt, player) {
    if (!this.alive) return;
    this.t += dt;
    if (this.flashTimer > 0) this.flashTimer -= dt;
    if (this.laserHitCooldown > 0) this.laserHitCooldown -= dt;
    if (this.shock > 0) this.shock -= dt;
    if (this.glitch > 0) this.glitch -= dt;

    // Aberración RGB cada 1.5 s (en la Fábrica de Ritmo, cada 3 tiempos del compás)
    const mode = this.engine && this.engine.mode;
    if (mode && typeof mode.beat === "number" && mode.beatDur) {
      const group = Math.floor(mode.beat / 3);
      if (group !== this.lastBeatGroup) {
        this.lastBeatGroup = group;
        this.glitch = 0.22;
      }
    } else {
      this.glitchTimer -= dt;
      if (this.glitchTimer <= 0) {
        this.glitchTimer = 1.5;
        this.glitch = 0.22;
      }
    }

    const pcx = player.x + player.w / 2;
    const pcy = player.y + player.h / 2;
    if (this.state === "disguised") {
      let d;
      if (this.fakePlat) {
        const fp = this.fakePlat;
        const nx = clamp(pcx, fp.x, fp.x + fp.w);
        const ny = clamp(pcy, fp.y, fp.y + fp.h);
        d = Math.hypot(pcx - nx, pcy - ny);
      } else {
        d = Math.hypot(pcx - (this.x + this.w / 2), pcy - (this.y + this.h / 2));
      }
      if (d < 60) this.reveal();
      return;
    }

    // Huida a saltos, alejándose de CosmoBot
    const away = pcx < this.x + this.w / 2 ? 1 : -1;
    const far = Math.abs(pcx - (this.x + this.w / 2)) > 650;
    this.hopTimer -= dt;
    if (this.grounded) {
      this.vx *= Math.pow(0.001, dt);
      if (this.hopTimer <= 0) {
        this.hopTimer = far ? 1.1 : 0.45;
        let dir = far ? (Math.random() < 0.5 ? -1 : 1) : away;
        if (!archGroundAhead(this, this.platforms, dir)) dir = -dir * (Math.random() < 0.6 ? 1 : -1);
        this.vx = dir * (far ? 90 : 240);
        this.vy = far ? -260 : -480;
      }
    }
    const e = this.engine;
    if (e) this.x = clamp(this.x, 0, e.level.worldWidth - this.w);
    archMoveBody(this, dt, this.platforms);
    if (e && this.y > (e.level.pitY || 900) + 200) {
      this.alive = false;
      this.escaped = true;
    }
  }

  draw(ctx, cameraX) {
    if (!this.alive) return;
    const sx = this.x - cameraX;
    if (sx < -140 || sx > CANVAS_WIDTH + 140) return;
    ctx.save();
    if (this.state === "disguised") {
      if (this.fakePlat) this.drawFakePlatform(ctx, cameraX);
      else this.drawFakeBit(ctx, sx);
    } else {
      const cx = sx + this.w / 2;
      const cy = this.y + this.h / 2;
      if (this.shock > 0) {
        const k = 1 - this.shock / 0.45;
        ctx.strokeStyle = `rgba(232, 121, 249, ${1 - k})`;
        ctx.lineWidth = 4 * (1 - k) + 1;
        ctx.beginPath();
        ctx.arc(cx, cy, 110 * k, 0, Math.PI * 2);
        ctx.stroke();
      }
      archDrawShadow(ctx, cx, this.y + this.h + 2, 12);
      if (this.glitch > 0) {
        // Aberración cromática: tres copias desplazadas en modo aditivo
        ctx.globalCompositeOperation = "lighter";
        const off = 3 + Math.random() * 4;
        this.drawBody(ctx, cx - off, cy, "#FF0040");
        this.drawBody(ctx, cx + off, cy - 1, "#00FF90");
        this.drawBody(ctx, cx, cy + off * 0.5, "#3060FF");
        ctx.globalCompositeOperation = "source-over";
      } else {
        this.drawBody(ctx, cx, cy, this.flashTimer > 0 ? "#FFFFFF" : "#C026D3");
      }
    }
    ctx.restore();
  }

  drawBody(ctx, cx, cy, color) {
    const squish = this.grounded ? 1 : 1.12;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + this.t * 2;
      const r = 13 + (i % 2 ? 3 : 0);
      const px = cx + Math.cos(a) * r / squish;
      const py = cy + Math.sin(a) * r * squish;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#0F0A1E";
    ctx.fillRect(cx - 7, cy - 4, 5, 6);
    ctx.fillRect(cx + 2, cy - 4, 5, 6);
    ctx.fillStyle = "#F0ABFC";
    ctx.fillRect(cx - 6, cy - 3, 2, 2);
    ctx.fillRect(cx + 3, cy - 3, 2, 2);
    // Boca de píxeles
    ctx.fillStyle = "#0F0A1E";
    for (let k = -2; k <= 2; k++) ctx.fillRect(cx + k * 3 - 1, cy + 5 + (k % 2 ? 1 : 0), 2, 2);
  }

  /* Imita un Data-Bit, con un único píxel delator durante el glitch */
  drawFakeBit(ctx, sx) {
    const cx = sx + this.w / 2;
    const cy = this.y + this.h / 2 + Math.sin(this.t * 3) * 3;
    ctx.translate(cx, cy);
    ctx.rotate(this.t * 1.4);
    ctx.shadowColor = PALETTE.superGold;
    ctx.shadowBlur = 10;
    ctx.fillStyle = PALETTE.superGold;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(8, 0);
    ctx.lineTo(0, 8);
    ctx.lineTo(-8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(-2, -2, 4, 4);
    if (this.glitch > 0) {
      ctx.fillStyle = "#E879F9";
      ctx.fillRect(4, -9, 3, 3);
    }
  }

  drawFakePlatform(ctx, cameraX) {
    const fp = this.fakePlat;
    const t = this.engine && this.engine.level && this.engine.level.theme ? this.engine.level.theme : {};
    const x = fp.x - cameraX + (this.glitch > 0 ? (Math.random() - 0.5) * 4 : 0);
    ctx.fillStyle = t.platformBody || "#1E293B";
    ctx.fillRect(x, fp.y, fp.w, fp.h);
    ctx.fillStyle = t.platformTop || "#F8FAFC";
    ctx.fillRect(x, fp.y, fp.w, 4);
    ctx.fillStyle = t.platformTrim || PALETTE.neonBlue;
    ctx.fillRect(x, fp.y + fp.h - 3, fp.w, 3);
    if (this.glitch > 0) {
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = "rgba(255, 0, 64, 0.35)";
      ctx.fillRect(x - 3, fp.y, fp.w, fp.h);
      ctx.fillStyle = "rgba(0, 255, 144, 0.3)";
      ctx.fillRect(x + 3, fp.y, fp.w, fp.h);
      ctx.globalCompositeOperation = "source-over";
    }
  }
}
