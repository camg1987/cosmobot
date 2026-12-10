"use strict";
/* Partículas, Data-Bits y Súper Ataque */

/* =======================================================================
   5. SISTEMA DE PARTÍCULAS Y SÚPER ATAQUE (Mega Rayo Cosmo)
   ======================================================================= */
class ParticleSystem {
  constructor() {
    this.items = [];
    this.pool = [];        // object pooling: las partículas muertas se reutilizan (sin basura para el GC)
    this.platforms = null; // el motor lo asigna: chispas y fragmentos rebotan contra plataformas
    this.maxItems = 650;   // límite estricto de partículas activas
  }

  /* Saca una partícula del pool (o crea una si el pool está vacío). null si se alcanzó el límite. */
  alloc() {
    if (this.items.length >= this.maxItems) return null;
    const o = this.pool.pop() || {};
    this.items.push(o);
    return o;
  }

  set(o, x, y, vx, vy, size, life, color, gravity, shape, rot, rotSpeed, bounce) {
    o.x = x;
    o.y = y;
    o.vx = vx;
    o.vy = vy;
    o.size = size;
    o.life = life;
    o.maxLife = life;
    o.color = color;
    o.gravity = gravity;
    o.shape = shape;
    o.rot = rot;
    o.rotSpeed = rotSpeed;
    o.bounce = bounce;
    o.bounces = 0;
  }

  emit(x, y, count, options = {}) {
    const {
      color = PALETTE.neonBlue,
      speedMin = 40,
      speedMax = 180,
      sizeMin = 2,
      sizeMax = 5,
      lifeMin = 0.25,
      lifeMax = 0.55,
      angleMin = 0,
      angleMax = Math.PI * 2,
      gravity = 260,
      shape = "circle",
      bounce = shape === "geometric" && gravity > 100
    } = options;

    if (this.items.length > this.maxItems * 0.85) count = Math.min(count, 2);
    for (let i = 0; i < count; i++) {
      const o = this.alloc();
      if (!o) return;
      const angle = angleMin + Math.random() * (angleMax - angleMin);
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      const life = lifeMin + Math.random() * (lifeMax - lifeMin);
      const resolvedShape = shape === "geometric" ? (i % 2 === 0 ? "triangle" : "square") : shape;
      this.set(o, x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, sizeMin + Math.random() * (sizeMax - sizeMin),
        life, color, gravity, resolvedShape, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 14, bounce);
    }
  }

  emitRing(x, y, maxRadius = 64, color = PALETTE.energyOrange, life = 0.28) {
    const o = this.alloc();
    if (o) this.set(o, x, y, 0, 0, maxRadius, life, color, 0, "ring", 0, 0, false);
  }

  /* Ráfaga de chispas eléctricas cuando CosmoBot recibe daño */
  emitSparks(x, y, count = 26) {
    const sparkColors = ["#FEF08A", "#FACC15", "#FF6B00", "#FFFFFF", "#00F0FF"];
    for (let i = 0; i < count; i++) {
      const o = this.alloc();
      if (!o) return;
      const angle = -Math.PI * 0.95 + Math.random() * (Math.PI * 1.9);
      const speed = 150 + Math.random() * 290;
      const life = 0.22 + Math.random() * 0.38;
      this.set(o, x + (Math.random() - 0.5) * 14, y + (Math.random() - 0.5) * 18, Math.cos(angle) * speed,
        Math.sin(angle) * speed - 85, 2 + Math.random() * 2.5, life, sparkColors[i % sparkColors.length], 680, "spark", 0, 0, true);
    }
  }

  update(dt) {
    const items = this.items;
    for (let i = items.length - 1; i >= 0; i--) {
      const p = items[i];
      p.life -= dt;
      if (p.life <= 0) {
        // Borrado O(1): el último ocupa su hueco y la partícula vuelve al pool
        items[i] = items[items.length - 1];
        items.pop();
        this.pool.push(p);
        continue;
      }
      p.vy += p.gravity * dt;
      const prevY = p.y;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.rotSpeed * dt;
      if (p.bounce && this.platforms && p.bounces < 4) this.collide(p, prevY);
    }
  }

  /* Rebote físico de chispas y fragmentos: pierden energía en cada impacto y frenan al rodar */
  collide(p, prevY) {
    for (const plat of this.platforms) {
      if (plat.active === false || plat.kind === "gate") continue;
      if (p.x < plat.x || p.x > plat.x + plat.w || p.y < plat.y || p.y > plat.y + plat.h) continue;
      if (p.vy > 0 && prevY <= plat.y + 1) {
        p.y = plat.y - 0.5;
        p.vy = -p.vy * 0.42;
        p.vx *= 0.72;
        p.rotSpeed *= 0.6;
      } else if (p.vy < 0 && prevY >= plat.y + plat.h - 1) {
        p.y = plat.y + plat.h + 0.5;
        p.vy = -p.vy * 0.3;
      } else {
        p.vx = -p.vx * 0.5;
      }
      p.bounces += 1;
      if (Math.abs(p.vy) < 30) p.vy = 0;
      return;
    }
  }

  draw(ctx, cameraX, cameraY = null) {
    // Frustum culling: las partículas fuera de la vista no se dibujan
    const m = CULLING.particleMargin;
    const minX = cameraX - m;
    const maxX = cameraX + CANVAS_WIDTH + m;
    const minY = cameraY == null ? -1e9 : cameraY - m;
    const maxY = cameraY == null ? 1e9 : cameraY + CANVAS_HEIGHT + m;
    this.culled = 0;
    for (const p of this.items) {
      if (p.x < minX || p.x > maxX || p.y < minY || p.y > maxY) {
        this.culled++;
        continue;
      }
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      const sx = p.x - cameraX;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = p.shape === "spark" ? 12 : 8;

      if (p.shape === "ring") {
        const progress = 1 - alpha;
        const radius = 8 + p.size * progress;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3.5 * alpha;
        ctx.beginPath();
        ctx.arc(sx, p.y, radius, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === "triangle") {
        const s = p.size * (0.45 + alpha * 0.7);
        ctx.translate(sx, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.88, s * 0.72);
        ctx.lineTo(-s * 0.88, s * 0.72);
        ctx.closePath();
        ctx.fill();
      } else if (p.shape === "square") {
        const s = p.size * (0.45 + alpha * 0.75);
        ctx.translate(sx, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-s * 0.65, -s * 0.65, s * 1.3, s * 1.3);
      } else if (p.shape === "spark") {
        const speed = Math.hypot(p.vx, p.vy) || 1;
        const len = Math.min(18, 6 + speed * 0.032) * alpha + 2;
        const nx = p.vx / speed;
        const ny = p.vy / speed;

        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size * 0.85;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(sx, p.y);
        ctx.lineTo(sx - nx * len, p.y - ny * len);
        ctx.stroke();

        // Punta blanca incandescente de la chispa
        ctx.fillStyle = PALETTE.white;
        ctx.beginPath();
        ctx.arc(sx, p.y, 1.3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(sx, p.y, p.size * alpha + 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

/* Orbes coleccionables Data-Bits con atracción magnética hacia CosmoBot */
class DataBit {
  constructor(x, y, value = 5, groundedDrop = true) {
    this.x = x;
    this.y = y;
    this.w = 14;
    this.h = 14;
    this.value = value;
    this.vx = (Math.random() - 0.5) * 140;
    this.vy = groundedDrop ? -(150 + Math.random() * 110) : (Math.random() - 0.5) * 60;
    this.groundedDrop = groundedDrop;
    this.age = Math.random() * 6;
    this.collected = false;
    this.magnetized = false;
  }

  update(dt, player, platforms, magnetRadius) {
    if (this.collected) return;
    this.age += dt;

    const cx = this.x + this.w / 2;
    const cy = this.y + this.h / 2;
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;
    const dx = px - cx;
    const dy = py - cy;
    const dist = Math.hypot(dx, dy);

    if (dist < magnetRadius) {
      this.magnetized = true;
    }

    if (this.magnetized && dist > 1) {
      const pullSpeed = 480 + Math.max(0, magnetRadius - dist) * 1.4;
      this.x += (dx / dist) * pullSpeed * dt;
      this.y += (dy / dist) * pullSpeed * dt;
    } else if (this.groundedDrop) {
      this.vy += 680 * dt;
      this.vx *= Math.exp(-3.5 * dt);
      this.x += this.vx * dt;
      this.y += this.vy * dt;

      for (const plat of platforms) {
        if (plat.active === false) continue;
        if (rectsOverlap(this, plat) && this.vy >= 0) {
          this.y = plat.y - this.h;
          this.vy = -this.vy * 0.35;
          if (Math.abs(this.vy) < 35) this.vy = 0;
        }
      }
    } else {
      // Orbe aéreo flotante (de Hover-Eyes / Turrets)
      this.vx *= Math.exp(-4 * dt);
      this.vy *= Math.exp(-4 * dt);
      this.x += this.vx * dt;
      this.y += this.vy * dt + Math.sin(this.age * 5) * 14 * dt;
    }

    if (dist < 24) {
      this.collected = true;
    }
  }

  draw(ctx, cameraX) {
    if (this.collected) return;
    const sx = this.x - cameraX + this.w / 2;
    const sy = this.y + this.h / 2 + Math.sin(this.age * 7) * 2.5;
    const pulse = 1 + Math.sin(this.age * 10) * 0.12;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(pulse, pulse);
    ctx.shadowColor = this.value >= 6 ? PALETTE.superGold : PALETTE.neonBlue;
    ctx.shadowBlur = 12;

    // Rombo exterior brillante
    ctx.fillStyle = this.value >= 6 ? PALETTE.superGold : PALETTE.neonBlue;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(6, 0);
    ctx.lineTo(0, 7);
    ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fill();

    // Núcleo blanco
    ctx.fillStyle = PALETTE.white;
    ctx.beginPath();
    ctx.moveTo(0, -3.5);
    ctx.lineTo(3, 0);
    ctx.lineTo(0, 3.5);
    ctx.lineTo(-3, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

/* Súper Ataque: Mega Rayo de Sobrecarga CosmoBot perforante */
class SuperBeam {
  constructor(player) {
    this.dir = player.facing;
    this.duration = 0.45;
    this.maxDuration = 0.45;
    this.length = 920;
    this.h = 46;
    this.y = player.y + player.h / 2 - this.h / 2;
    this.x = this.dir > 0 ? player.x + player.w : player.x - this.length;
    this.w = this.length;
    this.active = true;
  }

  update(dt, player) {
    this.duration -= dt;
    if (this.duration <= 0) {
      this.active = false;
      return;
    }
    // Sigue suavemente la posición vertical del blaster de CosmoBot
    this.y = player.y + player.h / 2 - this.h / 2;
    this.x = this.dir > 0 ? player.x + player.w - 4 : player.x - this.length + 4;
  }

  draw(ctx, cameraX) {
    if (!this.active) return;
    const lifeRatio = clamp(this.duration / this.maxDuration, 0, 1);
    const sx = this.x - cameraX;
    const cy = this.y + this.h / 2;
    const beamHeight = this.h * (0.55 + Math.sin(lifeRatio * Math.PI) * 0.55);

    ctx.save();
    ctx.globalAlpha = Math.min(1, lifeRatio * 1.6);

    // Halo exterior azul neón + dorado
    ctx.shadowColor = PALETTE.neonBlue;
    ctx.shadowBlur = 26;
    ctx.fillStyle = "rgba(0, 240, 255, 0.55)";
    drawRoundedRect(ctx, sx, cy - beamHeight / 2, this.w, beamHeight, 18);
    ctx.fill();

    // Banda intermedia eléctrica
    ctx.fillStyle = PALETTE.neonBlue;
    drawRoundedRect(ctx, sx, cy - beamHeight * 0.34, this.w, beamHeight * 0.68, 12);
    ctx.fill();

    // Núcleo incandescente blanco puro
    ctx.fillStyle = PALETTE.white;
    drawRoundedRect(ctx, sx, cy - beamHeight * 0.16, this.w, beamHeight * 0.32, 6);
    ctx.fill();

    // Esfera de energía en la boca del cañón
    const originX = this.dir > 0 ? sx : sx + this.w;
    ctx.fillStyle = PALETTE.white;
    ctx.beginPath();
    ctx.arc(originX, cy, beamHeight * 0.42, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

