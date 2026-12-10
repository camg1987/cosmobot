"use strict";
/* Enemigos de los sectores 6-10 */


/* ---------------------------- ENEMIGOS NUEVOS ---------------------------- */

/* Dron de estática (Nivel 6, vuelo): cruza la pantalla en onda y dispara */
class ShipDrone {
  constructor(cfg) {
    this.type = "static-drone";
    this.w = 38;
    this.h = 32;
    this.x = cfg.x;
    this.baseY = cfg.y;
    this.y = cfg.y;
    this.vx = -(cfg.speed || 80);
    this.amp = cfg.amp || 50;
    this.t = Math.random() * 6;
    this.hp = 2;
    this.maxHp = 2;
    this.alive = true;
    this.superValue = 30;
    this.airDrop = true;
    this.flashTimer = 0;
    this.laserHitCooldown = 0;
    this.shootCd = 1.2 + Math.random();
  }

  update(dt, player, eps) {
    if (!this.alive) return;
    if (this.flashTimer > 0) this.flashTimer -= dt;
    this.t += dt;
    this.x += this.vx * dt;
    this.y = this.baseY + Math.sin(this.t * 2.2) * this.amp;

    const dx = player.x + player.w / 2 - (this.x + this.w / 2);
    const dy = player.y + player.h / 2 - (this.y + this.h / 2);
    this.shootCd -= dt;
    if (this.shootCd <= 0 && dx < -80 && dx > -760) {
      this.shootCd = 3.2;
      const d = Math.hypot(dx, dy) || 1;
      eps.push(new Projectile(this.x, this.y + this.h / 2 - 6, (dx / d) * 280, (dy / d) * 280, {
        owner: "enemy",
        w: 12,
        h: 12,
        color: PALETTE.energyOrange,
        coreColor: "#FEF08A"
      }));
    }
    if (this.x < player.x - 900) {
      this.alive = false;
      this.escaped = true;
    }
  }

  draw(ctx, cameraX) {
    if (!this.alive) return;
    const sx = this.x - cameraX;
    if (sx < -80 || sx > CANVAS_WIDTH + 80) return;
    const cx = sx + this.w / 2;
    const cy = this.y + this.h / 2;
    ctx.save();

    // Halo de estática chisporroteante
    ctx.strokeStyle = "rgba(250, 204, 21, 0.75)";
    ctx.lineWidth = 1.5;
    ctx.shadowColor = PALETTE.energyOrange;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    for (let k = 0; k <= 12; k++) {
      const a = (k / 12) * Math.PI * 2 + this.t * 3;
      const r = 20 + (k % 2 === 0 ? 5 : -2) + Math.random() * 3;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    const grad = ctx.createRadialGradient(cx - 4, cy - 5, 2, cx, cy, 16);
    grad.addColorStop(0, this.flashTimer > 0 ? "#FFFFFF" : "#64748B");
    grad.addColorStop(1, this.flashTimer > 0 ? "#FFFFFF" : "#0F172A");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.energyOrange;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#334155";
    ctx.shadowBlur = 0;
    ctx.fillRect(cx + 10, cy - 12, 9, 4);
    ctx.fillRect(cx + 10, cy + 8, 9, 4);

    ctx.fillStyle = "#EF4444";
    ctx.shadowColor = "#EF4444";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(cx - 5, cy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FEF08A";
    ctx.beginPath();
    ctx.arc(cx - 6, cy - 1, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/* Cortocircuito (Nivel 6, Turbo-Surf): corre por el río y salta para abordar la nave */
class ShortCircuit {
  constructor(cfg) {
    this.type = "short-circuit";
    this.w = 34;
    this.h = 30;
    this.riverY = cfg.riverY;
    this.baseSpeed = cfg.baseSpeed;
    this.x = cfg.x;
    this.y = cfg.riverY - this.h;
    this.vx = cfg.vx;
    this.vy = 0;
    this.leapVx = 0;
    this.hp = 1;
    this.maxHp = 1;
    this.alive = true;
    this.superValue = 34;
    this.airDrop = true;
    this.flashTimer = 0;
    this.laserHitCooldown = 0;
    this.t = Math.random() * 5;
    this.life = 0;
    this.leapCd = 1.4;
    this.grounded = true;
    this.alertTimer = 0;
    this.stunTimer = 0;
  }

  get contactDamage() {
    return this.stunTimer <= 0;
  }

  update(dt, player) {
    if (!this.alive) return;
    if (this.flashTimer > 0) this.flashTimer -= dt;
    this.t += dt;
    this.life += dt;
    this.leapCd -= dt;

    // Choca contra el escudo deflector: aturdido 2 s (cae al río y se queda atrás, inofensivo)
    if (this.stunTimer <= 0 && player.shieldActive && rectsOverlap(this, { x: player.x - 22, y: player.y - 22, w: player.w + 44, h: player.h + 44 })) {
      this.stunTimer = 2;
      this.alertTimer = 0;
      this.vy = -320;
      this.grounded = false;
      this.leapVx = -160;
      this.vx = this.baseSpeed * 0.55;
      if (this.engine) {
        this.engine.particles.emit(this.x + this.w / 2, this.y + this.h / 2, 12, { color: "#FDE047", speedMin: 60, speedMax: 200, shape: "geometric", gravity: 600 });
        this.engine.addFloatText(this.x + this.w / 2, this.y - 12, "¡ATURDIDO!", "#FDE047");
        this.engine.sound.playBounce();
      }
    }
    if (this.stunTimer > 0) {
      this.stunTimer -= dt;
      this.vx += (this.baseSpeed * 0.55 - this.vx) * Math.min(1, dt * 2);
      this.x += (this.vx + (this.grounded ? 0 : this.leapVx)) * dt;
      if (!this.grounded) {
        this.vy += 1400 * dt;
        this.y += this.vy * dt;
        if (this.y + this.h >= this.riverY) {
          this.y = this.riverY - this.h;
          this.vy = 0;
          this.grounded = true;
        }
      }
      if (this.x < player.x - 800) {
        this.alive = false;
        this.escaped = true;
      }
      return;
    }

    const dx = player.x + player.w / 2 - (this.x + this.w / 2);
    const targetVx = this.baseSpeed + clamp(dx * 1.0, -150, 150);
    this.vx += (targetVx - this.vx) * Math.min(1, dt * 1.6);

    // Solo salta cuando está DELANTE de la nave, y tras 0.8 s de aviso ("!" parpadeante)
    if (this.alertTimer > 0) {
      this.alertTimer -= dt;
      if (this.alertTimer <= 0 && this.grounded) {
        this.vy = -560;
        this.grounded = false;
        this.leapCd = 2.6;
        this.leapVx = clamp(dx * 2.2, -260, 260);
      }
    } else if (this.grounded && this.leapCd <= 0 && dx < -60 && dx > -260) {
      this.alertTimer = 0.8;
      this.leapCd = 99;
    }

    this.x += (this.vx + (this.grounded ? 0 : this.leapVx)) * dt;
    if (!this.grounded) {
      this.vy += 1400 * dt;
      this.y += this.vy * dt;
      if (this.y + this.h >= this.riverY) {
        this.y = this.riverY - this.h;
        this.vy = 0;
        this.grounded = true;
      }
    }

    if (this.life > 8 || this.x < player.x - 800 || this.x > player.x + 1300) {
      this.alive = false;
      this.escaped = true;
    }
  }

  draw(ctx, cameraX) {
    if (!this.alive) return;
    const sx = this.x - cameraX;
    if (sx < -60 || sx > CANVAS_WIDTH + 60) return;
    const cx = sx + this.w / 2;
    const cy = this.y + this.h / 2;
    const stunned = this.stunTimer > 0;
    ctx.save();
    if (this.alertTimer > 0 && Math.floor(this.alertTimer * 10) % 2 === 0) {
      ctx.fillStyle = "#FF3B30";
      ctx.font = "900 22px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("!", cx, this.y - 12);
    }
    if (stunned) {
      ctx.fillStyle = "#FDE047";
      for (let k = 0; k < 3; k++) {
        const a = this.t * 5 + (k * Math.PI * 2) / 3;
        ctx.fillRect(cx + Math.cos(a) * 16 - 2, this.y - 6 + Math.sin(a) * 4 - 2, 4, 4);
      }
    }
    ctx.shadowColor = "#FDE047";
    ctx.shadowBlur = stunned ? 2 : 14;
    ctx.fillStyle = this.flashTimer > 0 ? "#FFFFFF" : stunned ? "#9CA3AF" : this.alertTimer > 0 ? "#FDBA74" : "#FDE047";
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 + this.t * 6;
      const r = k % 2 === 0 ? 17 + Math.random() * 3 : 9;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r * 0.85;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#38BDF8";
    ctx.lineWidth = 1.6;
    for (let k = 0; k < 2; k++) {
      const a = Math.random() * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * 12 + (Math.random() - 0.5) * 6, cy + Math.sin(a) * 12);
      ctx.lineTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 22);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.deepBlue;
    const look = this.vx > this.baseSpeed ? 2 : -2;
    ctx.fillRect(cx - 6 + look, cy - 4, 4, 5);
    ctx.fillRect(cx + 3 + look, cy - 4, 4, 5);
    ctx.restore();
  }
}

/* Puerto Ethernet del Módem Corrupto: sólo vulnerable mientras está abierto */
class ModemPort {
  constructor(core, index) {
    this.core = core;
    this.index = index;
    this.type = "modem-port";
    this.w = 44;
    this.h = 54;
    this.x = 0;
    this.y = 0;
    this.hp = 4;
    this.maxHp = 4;
    this.alive = true;
    this.invulnerable = true;
    this.open = false;
    this.openAnim = 0;
    this.contactDamage = false;
    this.airDrop = true;
    this.bitValue = 12;
    this.superValue = 30;
    this.flashTimer = 0;
    this.laserHitCooldown = 0;
    this.burstTimer = 0;
    this.burstsLeft = 0;
  }

  setOpen(value) {
    this.open = Boolean(value) && this.alive;
    this.invulnerable = !this.open;
  }

  update(dt) {
    if (this.flashTimer > 0) this.flashTimer -= dt;
    if (this.laserHitCooldown > 0) this.laserHitCooldown -= dt;
    this.openAnim += ((this.open ? 1 : 0) - this.openAnim) * Math.min(1, dt * 10);
  }

  draw() {
    /* El núcleo dibuja sus puertos */
  }
}

/* Jefe: Módem Corrupto que bloquea el portal de salida del Nivel 6 */
class ModemCore {
  constructor(x, y) {
    this.type = "modem-core";
    this.targetX = x;
    this.x = x + 420;
    this.y = y;
    this.w = 210;
    this.h = 420;
    this.hp = 999;
    this.maxHp = 999;
    this.alive = true;
    this.invulnerable = true;
    this.noDrops = true;
    this.airDrop = true;
    this.superValue = 0;
    this.flashTimer = 0;
    this.laserHitCooldown = 0;
    this.animTime = 0;
    this.cycleTimer = 1.6;
    this.cycleState = "closed";
    this.antennaCd = 3.0;
    this.entering = true;
    this.defeated = false;
    this.ports = [];
    for (let i = 0; i < 3; i++) this.ports.push(new ModemPort(this, i));
    this.syncPorts();
  }

  portsAlive() {
    return this.ports.filter((p) => p.alive);
  }

  syncPorts() {
    for (const p of this.ports) {
      p.x = this.x - 26;
      p.y = this.y + 70 + p.index * 120;
    }
  }

  fireAt(player, eps, ox, oy, spread, speed, size, color) {
    const dx = player.x + player.w / 2 - ox;
    const dy = player.y + player.h / 2 - oy;
    const base = Math.atan2(dy, dx);
    for (const off of spread) {
      const a = base + off;
      eps.push(new Projectile(ox - size / 2, oy - size / 2, Math.cos(a) * speed, Math.sin(a) * speed, {
        owner: "enemy",
        w: size,
        h: size,
        color,
        coreColor: "#FDF2F8"
      }));
    }
  }

  update(dt, player, eps) {
    if (!this.alive) return;
    this.animTime += dt;
    if (this.flashTimer > 0) this.flashTimer -= dt;
    if (this.entering) {
      this.x += (this.targetX - this.x) * Math.min(1, dt * 2.2);
      if (Math.abs(this.x - this.targetX) < 2) {
        this.x = this.targetX;
        this.entering = false;
      }
      this.syncPorts();
      return;
    }
    this.syncPorts();
    if (this.defeated) return;

    const alive = this.portsAlive();
    if (alive.length === 0) return;
    const rage = alive.length === 1 ? 2 : alive.length === 2 ? 1 : 0;

    this.cycleTimer -= dt;
    if (this.cycleTimer <= 0) {
      if (this.cycleState === "closed") {
        this.cycleState = "open";
        this.cycleTimer = 3.2 - rage * 0.3;
        const pool = alive.slice().sort(() => Math.random() - 0.5);
        const count = rage >= 1 ? Math.min(2, pool.length) : 1;
        for (let i = 0; i < count; i++) {
          pool[i].setOpen(true);
          pool[i].burstTimer = 0.35;
          pool[i].burstsLeft = 1 + rage;
        }
      } else {
        this.cycleState = "closed";
        this.cycleTimer = 1.1 - rage * 0.2;
        for (const p of this.ports) p.setOpen(false);
      }
    }

    for (const port of alive) {
      if (!port.open) continue;
      port.burstTimer -= dt;
      if (port.burstTimer <= 0 && port.burstsLeft > 0) {
        port.burstsLeft -= 1;
        port.burstTimer = 0.9;
        this.fireAt(player, eps, port.x, port.y + port.h / 2, rage >= 1 ? [-0.18, 0.18] : [0], 230, 12, "#F472B6");
      }
    }

    this.antennaCd -= dt;
    if (this.antennaCd <= 0) {
      this.antennaCd = 4.6 - rage * 0.6;
      this.fireAt(player, eps, this.x + 40, this.y - 40, [0], 170, 22, "#E11D48");
    }
  }

  draw(ctx, cameraX) {
    if (!this.alive) return;
    const t = this.animTime;
    const shake = this.defeated ? (Math.random() - 0.5) * 10 : 0;
    const sx = this.x - cameraX + shake;
    const bob = Math.sin(t * 1.4) * 3;
    const sy = this.y + bob;
    if (sx > CANVAS_WIDTH + 40) return;
    ctx.save();

    // Antenas con LEDs parpadeantes
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    [40, 105, 170].forEach((ax, i) => {
      const sway = Math.sin(t * 2 + i) * 6;
      ctx.beginPath();
      ctx.moveTo(sx + ax, sy + 4);
      ctx.lineTo(sx + ax + sway, sy - 70 + i * 10);
      ctx.stroke();
      ctx.save();
      ctx.fillStyle = Math.sin(t * 9 + i * 2) > 0 ? "#F43F5E" : "#7F1D1D";
      ctx.shadowColor = "#F43F5E";
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(sx + ax + sway, sy - 72 + i * 10, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Carcasa principal
    const bodyGrad = ctx.createLinearGradient(sx, sy, sx + this.w, sy + this.h);
    bodyGrad.addColorStop(0, "#334155");
    bodyGrad.addColorStop(0.5, "#1E1B2E");
    bodyGrad.addColorStop(1, "#0F0A1A");
    drawRoundedRect(ctx, sx, sy, this.w, this.h, 18);
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#F472B6";
    ctx.shadowColor = "#F472B6";
    ctx.shadowBlur = 18;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Rejillas de ventilación
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    for (let i = 0; i < 7; i++) {
      ctx.fillRect(sx + 120, sy + 140 + i * 22, 70, 8);
    }

    // Pantalla-cara con ojos glitch furiosos
    drawRoundedRect(ctx, sx + 40, sy + 18, 150, 70, 10);
    ctx.fillStyle = "#020617";
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    drawRoundedRect(ctx, sx + 40, sy + 18, 150, 70, 10);
    ctx.clip();
    const glitchX = Math.random() < 0.15 ? (Math.random() - 0.5) * 14 : 0;
    ctx.fillStyle = this.defeated ? "#FACC15" : "#F43F5E";
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 12;
    ctx.save();
    ctx.translate(sx + 80 + glitchX, sy + 52);
    ctx.rotate(0.3);
    ctx.fillRect(-18, -7, 36, 14);
    ctx.restore();
    ctx.save();
    ctx.translate(sx + 150 + glitchX, sy + 52);
    ctx.rotate(-0.3);
    ctx.fillRect(-18, -7, 36, 14);
    ctx.restore();
    ctx.fillStyle = "rgba(244, 63, 94, 0.18)";
    for (let k = 0; k < 7; k++) ctx.fillRect(sx + 40, sy + 20 + k * 10 + ((t * 40) % 10), 150, 2);
    ctx.restore();

    // Columna de LEDs de actividad
    for (let i = 0; i < 6; i++) {
      const on = Math.sin(t * 14 + i * 1.7) > 0.1;
      ctx.fillStyle = on ? "#34D399" : "#064E3B";
      ctx.fillRect(sx + this.w - 22, sy + 110 + i * 18, 8, 8);
    }

    // Puertos Ethernet (cara izquierda)
    for (const p of this.ports) {
      const px = p.x - cameraX + shake;
      const py = p.y + bob;
      drawRoundedRect(ctx, px - 6, py - 8, p.w + 22, p.h + 16, 8);
      ctx.fillStyle = "#1E1B2E";
      ctx.fill();
      ctx.strokeStyle = "#64748B";
      ctx.lineWidth = 2;
      ctx.stroke();

      if (!p.alive) {
        ctx.fillStyle = "#020617";
        ctx.fillRect(px, py, p.w, p.h);
        ctx.strokeStyle = "#FACC15";
        ctx.lineWidth = 1.5;
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.moveTo(px + Math.random() * p.w, py + Math.random() * p.h);
          ctx.lineTo(px + Math.random() * p.w, py + Math.random() * p.h);
          ctx.stroke();
        }
        continue;
      }

      const o = p.openAnim;
      // Hueco interior del conector RJ45
      ctx.save();
      ctx.fillStyle = o > 0.1 ? "#831843" : "#334155";
      if (o > 0.1) {
        ctx.shadowColor = "#F472B6";
        ctx.shadowBlur = 20 * o;
      }
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + p.w, py);
      ctx.lineTo(px + p.w, py + p.h - 12);
      ctx.lineTo(px + p.w * 0.7, py + p.h - 12);
      ctx.lineTo(px + p.w * 0.7, py + p.h);
      ctx.lineTo(px + p.w * 0.3, py + p.h);
      ctx.lineTo(px + p.w * 0.3, py + p.h - 12);
      ctx.lineTo(px, py + p.h - 12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Pines dorados
      ctx.fillStyle = "#FACC15";
      for (let k = 0; k < 6; k++) ctx.fillRect(px + 6 + k * 6, py + 4, 2.5, 12);

      // Persiana metálica (se retrae al abrirse)
      const shutterH = (1 - o) * (p.h - 12);
      if (shutterH > 1) {
        ctx.fillStyle = "#94A3B8";
        ctx.fillRect(px, py, p.w, shutterH);
        ctx.fillStyle = "#64748B";
        for (let yy = py + 5; yy < py + shutterH; yy += 7) ctx.fillRect(px, yy, p.w, 2);
      }
      if (p.flashTimer > 0) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
        ctx.fillRect(px, py, p.w, p.h);
      }

      // Integridad del puerto
      for (let k = 0; k < p.maxHp; k++) {
        ctx.fillStyle = k < p.hp ? "#F472B6" : "rgba(148, 163, 184, 0.3)";
        ctx.fillRect(px + k * 7.5, py + p.h + 3, 6, 3);
      }
    }

    ctx.restore();
  }
}

/* Helicóptero dron (Nivel 9): sobrevuela el tren, marca vagones con misiles y baja a ametrallar */
class HeliDrone {
  constructor(x, retireX) {
    this.type = "heli-drone";
    this.w = 96;
    this.h = 42;
    this.x = x;
    this.y = -90;
    this.retireX = retireX;
    this.hp = 16;
    this.maxHp = 16;
    this.gigaHitCap = 6; // Modo Giga (×5): ~37% de la barra por impacto, mínimo 3 impactos
    this.alive = true;
    this.superValue = 60;
    this.bitValue = 40;
    this.airDrop = true;
    this.flashTimer = 0;
    this.laserHitCooldown = 0;
    this.animTime = 0;
    this.state = "enter";
    this.stateT = 0;
    this.shootCd = 0;
  }

  setState(s) {
    this.state = s;
    this.stateT = 0;
  }

  update(dt, player, eps) {
    if (!this.alive) return;
    if (this.flashTimer > 0) this.flashTimer -= dt;
    if (this.laserHitCooldown > 0) this.laserHitCooldown -= dt;
    this.animTime += dt;
    this.stateT += dt;

    let targetY = 110;
    if (this.state === "enter") {
      if (this.stateT > 1.6) this.setState("high");
    } else if (this.state === "high") {
      if (this.stateT > 4.8) this.setState("dip");
    } else if (this.state === "dip") {
      targetY = 330;
      this.shootCd -= dt;
      if (this.stateT > 0.7 && this.shootCd <= 0) {
        this.shootCd = 0.42;
        const ox = this.x + 8;
        const oy = this.y + this.h * 0.7;
        const dx = player.x + player.w / 2 - ox;
        const dy = player.y + player.h / 2 - oy;
        const d = Math.hypot(dx, dy) || 1;
        eps.push(new Projectile(ox, oy, (dx / d) * 380, (dy / d) * 380, {
          owner: "enemy",
          w: 10,
          h: 10,
          color: "#FB7185",
          coreColor: PALETTE.white
        }));
      }
      if (this.stateT > 2.7) this.setState("high");
    } else if (this.state === "retire") {
      targetY = -260;
      this.x += 260 * dt;
      if (this.y < -180) {
        this.alive = false;
        this.escaped = true;
        return;
      }
    }

    if (this.state !== "retire") {
      const targetX = player.x + 170;
      this.x += (targetX - this.x) * Math.min(1, dt * 1.8);
      if (player.x > this.retireX) this.setState("retire");
    }
    this.y += (targetY - this.y) * Math.min(1, dt * 2.2);
  }

  draw(ctx, cameraX) {
    if (!this.alive) return;
    const sx = this.x - cameraX;
    if (sx < -140 || sx > CANVAS_WIDTH + 140) return;
    const t = this.animTime;
    const cy = this.y + this.h / 2;
    ctx.save();

    // Foco buscador cuando marca objetivos
    if (this.state === "high") {
      const g = ctx.createLinearGradient(0, cy, 0, cy + 420);
      g.addColorStop(0, "rgba(251, 113, 133, 0.28)");
      g.addColorStop(1, "rgba(251, 113, 133, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(sx + 30, cy + 10);
      ctx.lineTo(sx - 30 + Math.sin(t * 2) * 30, cy + 420);
      ctx.lineTo(sx + 90 + Math.sin(t * 2) * 30, cy + 420);
      ctx.closePath();
      ctx.fill();
    }

    ctx.translate(sx + this.w / 2, cy);
    ctx.rotate(Math.sin(t * 2.4) * 0.06 + (this.state === "dip" ? -0.12 : 0));

    // Cola y rotor trasero
    ctx.fillStyle = "#334155";
    ctx.fillRect(20, -5, 46, 8);
    ctx.fillStyle = "rgba(226, 232, 240, 0.55)";
    ctx.beginPath();
    ctx.ellipse(66, -1, 4, 14 * Math.abs(Math.sin(t * 50)) + 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Fuselaje
    const grad = ctx.createLinearGradient(0, -20, 0, 20);
    grad.addColorStop(0, this.flashTimer > 0 ? "#FFFFFF" : "#FB7185");
    grad.addColorStop(1, this.flashTimer > 0 ? "#FFFFFF" : "#7F1D1D");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(-4, 0, 34, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#1F0A0A";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Cabina con ojo rojo
    ctx.fillStyle = "#020617";
    ctx.beginPath();
    ctx.ellipse(-22, -2, 12, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#EF4444";
    ctx.shadowColor = "#EF4444";
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(-24, -2, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Contenedores de misiles
    ctx.fillStyle = "#1E293B";
    ctx.fillRect(-18, 15, 34, 7);
    ctx.fillStyle = "#FACC15";
    ctx.fillRect(-18, 15, 6, 7);
    ctx.fillRect(10, 15, 6, 7);

    // Rotor principal difuminado
    ctx.fillStyle = "#475569";
    ctx.fillRect(-4, -26, 6, 8);
    ctx.fillStyle = `rgba(226, 232, 240, ${0.35 + Math.abs(Math.sin(t * 40)) * 0.3})`;
    ctx.beginPath();
    ctx.ellipse(-1, -27, 58, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Barra de vida
    ctx.save();
    const ratio = clamp(this.hp / this.maxHp, 0, 1);
    ctx.fillStyle = "rgba(15, 23, 42, 0.8)";
    ctx.fillRect(sx + 8, this.y - 14, 80, 5);
    ctx.fillStyle = "#FB7185";
    ctx.fillRect(sx + 8, this.y - 14, 80 * ratio, 5);
    ctx.restore();
  }
}
