"use strict";
/* Sector 10: Dimensión Espejo */

/* ===================== NIVEL 10: DIMENSIÓN ESPEJO ===================== */
class MirrorMode extends LevelModeBase {
  constructor(engine, level) {
    super(engine, level);
    this.dim = "hd";
    this.switchFx = 0;
    this.cooldown = 0;
    this.pushSfxCd = 0;
    this.pylons = ((level.mirror && level.mirror.pylons) || []).map((c) => ({
      x: c.x - 24,
      y: c.y - 48,
      w: 48,
      h: 48,
      homeX: c.x - 24,
      homeY: c.y - 48,
      vy: 0,
      socketed: false,
      kind: "pushblock",
      customDraw: true,
      noRespawn: true,
      active: false,
      isPylon: true,
      deltaX: 0,
      deltaY: 0
    }));
    for (const pl of this.pylons) engine.platforms.push(pl);
    this.off = document.createElement("canvas");
    this.off.width = CANVAS_WIDTH / 4;
    this.off.height = CANVAS_HEIGHT / 4;
    this.offCtx = this.off.getContext("2d");
    this.applyDim();
  }

  applyDim() {
    const e = this.engine;
    for (const plat of e.platforms) {
      if (plat.dim) plat.active = plat.dim === this.dim;
    }
    for (const pl of this.pylons) pl.active = this.dim === "retro" || pl.socketed;
    for (const en of e.enemies) {
      if (en.dim) en.phased = en.dim !== this.dim;
    }
    e.sound.altVoice = this.dim === "retro";
    // Cartucho 8-BITS: renderizado plano (sin extrusión 2.5D, sin luces ni inclinación de cámara)
    Renderer25D.enabled = this.dim !== "retro";
  }

  sphereOf(pl) {
    return { cx: pl.x + pl.w / 2, cy: pl.y + pl.h / 2, r: 80 };
  }

  insideSphere(box, sp) {
    const nx = clamp(sp.cx, box.x, box.x + box.w);
    const ny = clamp(sp.cy, box.y, box.y + box.h);
    return Math.hypot(nx - sp.cx, ny - sp.cy) < sp.r;
  }

  getPlayerMods() {
    return this.dim === "retro" ? { rigid: true, noHover: true, gravityMul: 1.15, jumpMul: 1.02 } : null;
  }

  energyLabel() {
    return this.dim === "retro" ? "LÁSER PLANTAR: NO DISPONIBLE EN 8-BITS" : null;
  }

  /* Botón contextual táctil: cambio de cartucho 8-BITS ⇄ 2.5D */
  contextAction() {
    return this.dim === "hd" ? { label: "8-BITS", icon: "▦" } : { label: "2.5D", icon: "◈" };
  }

  onAbility() {
    const e = this.engine;
    const p = e.player;
    if (this.cooldown > 0) return;
    const next = this.dim === "hd" ? "retro" : "hd";
    let blocked = false;
    for (const plat of e.platforms) {
      const willBeActive = plat.isPylon ? next === "retro" && !plat.socketed : plat.dim === next;
      if (willBeActive && rectsOverlap(p, plat)) blocked = true;
    }
    if (next === "hd") {
      for (const pl of this.pylons) {
        if (!pl.socketed && this.insideSphere(p, this.sphereOf(pl))) blocked = true;
      }
    }
    if (blocked) {
      e.addFloatText(p.x + p.w / 2, p.y - 20, "¡COLISIÓN DIMENSIONAL!", "#FCA5A5");
      e.sound.playShopError();
      this.cooldown = 0.2;
      return;
    }
    this.dim = next;
    this.applyDim();
    this.switchFx = 0.4;
    this.cooldown = 0.3;
    e.sound.playDimensionSwitch(next === "retro");
    e.screenShake = Math.max(e.screenShake, 0.12);
    if (next === "retro") p.isHovering = false;
    e.particles.emitRing(p.x + p.w / 2, p.y + p.h / 2, 90, next === "retro" ? "#4ADE80" : "#A78BFA", 0.35);
    e.addFloatText(p.x + p.w / 2, p.y - 24, next === "retro" ? "MODO 8-BITS" : "MODO HD", next === "retro" ? "#4ADE80" : "#C4B5FD");
  }

  preUpdate(dt) {
    const e = this.engine;
    const p = e.player;
    const input = e.input;
    if (this.cooldown > 0) this.cooldown -= dt;
    if (this.switchFx > 0) this.switchFx -= dt;
    if (this.pushSfxCd > 0) this.pushSfxCd -= dt;

    for (const pl of this.pylons) {
      pl.deltaX = 0;
      pl.deltaY = 0;
      if (pl.socketed) continue;

      // Empujar el bloque (sólo en 8-BITS)
      if (this.dim === "retro" && p.grounded) {
        const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        const vOverlap = p.y < pl.y + pl.h - 4 && p.y + p.h > pl.y + 4;
        const touching = dir > 0
          ? Math.abs(p.x + p.w - pl.x) < 5
          : dir < 0
            ? Math.abs(pl.x + pl.w - p.x) < 5
            : false;
        if (dir !== 0 && vOverlap && touching) {
          const step = dir * 125 * dt;
          pl.x += step;
          const probe = { x: pl.x, y: pl.y + 2, w: pl.w, h: pl.h - 4 };
          const hit = e.platforms.some((o) => o !== pl && o.active !== false && rectsOverlap(probe, o));
          if (hit) {
            pl.x -= step;
          } else {
            pl.deltaX = step;
            if (this.pushSfxCd <= 0) {
              this.pushSfxCd = 0.25;
              e.sound.playTone(110, 0.08, "square", 0.08);
            }
          }
        }
      }

      // Encaje en zócalo: si el bloque queda centrado sobre un zócalo, cae dentro
      for (const sock of e.platforms) {
        if (!sock.socket) continue;
        if (Math.abs(pl.x + pl.w / 2 - (sock.x + sock.w / 2)) < 7 && pl.y + pl.h <= sock.y + 2) {
          pl.x = sock.x + (sock.w - pl.w) / 2;
          pl.falling = true;
        }
      }

      // Gravedad del bloque
      pl.vy = Math.min(900, pl.vy + 1400 * dt);
      pl.y += pl.vy * dt;
      for (const o of e.platforms) {
        if (o === pl || o.active === false) continue;
        if (rectsOverlap(pl, o) && pl.vy > 0) {
          pl.y = o.y - pl.h;
          pl.vy = 0;
          if (o.socket && !pl.socketed) {
            pl.socketed = true;
            pl.active = true;
            pl.x = o.x + (o.w - pl.w) / 2;
            e.addFloatText(pl.x + pl.w / 2, pl.y - 30, "¡PILÓN ENCAJADO! ESCUDO DESACTIVADO", PALETTE.superGold);
            e.sound.playShopBuy();
            e.addBits(10);
            e.screenShake = Math.max(e.screenShake, 0.2);
          }
        }
      }
      if (pl.y > this.level.pitY) {
        pl.x = pl.homeX;
        pl.y = pl.homeY;
        pl.vy = 0;
        e.addFloatText(pl.x + pl.w / 2, pl.y - 20, "PILÓN REINICIADO", "#CBD5E1");
      }

      // Escudo esférico en HD: bloquea a CosmoBot y a sus disparos
      if (this.dim === "hd") {
        const sp = this.sphereOf(pl);
        if (this.insideSphere(p, sp)) {
          const dir = p.x + p.w / 2 < sp.cx ? -1 : 1;
          const ny = clamp(sp.cy, p.y, p.y + p.h);
          const half = Math.sqrt(Math.max(0, sp.r * sp.r - (ny - sp.cy) * (ny - sp.cy)));
          p.x = dir < 0 ? sp.cx - half - p.w - 1 : sp.cx + half + 1;
          p.vx = dir * 120;
          if (e.damagePlayer(dir, -260)) return;
        }
        for (const shot of e.projectiles) {
          if (shot.active && Math.hypot(shot.x + shot.w / 2 - sp.cx, shot.y + shot.h / 2 - sp.cy) < sp.r) {
            shot.active = false;
          }
        }
      }
    }
  }

  drawBackground(ctx) {
    const e = this.engine;
    const camX = e.cameraX;
    const t = e.elapsedTime;
    if (this.dim === "retro") {
      // 8-BITS: paleta limitada, bloques grandes, sin degradados
      ctx.fillStyle = "#1B1035";
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.fillStyle = "#C3F7FF";
      for (let i = 0; i < 30; i++) {
        const x = Math.floor(((i * 173 - camX * 0.05) % CANVAS_WIDTH + CANVAS_WIDTH) % CANVAS_WIDTH / 8) * 8;
        const y = Math.floor(((i * 61) % 300) / 8) * 8;
        if ((Math.floor(t * 2) + i) % 5 !== 0) ctx.fillRect(x, y, 8, 8);
      }
      const mOff = camX * 0.2;
      ctx.fillStyle = "#3B1F6B";
      for (let k = Math.floor(mOff / 240) - 1; k < Math.floor(mOff / 240) + 7; k++) {
        const mx = k * 240 - mOff;
        for (let step = 0; step < 6; step++) {
          const hw = 120 - step * 20;
          ctx.fillRect(mx + 120 - hw, 470 - step * 32 - 32, hw * 2, 32);
        }
      }
      ctx.fillStyle = "#7B5CD6";
      for (let k = Math.floor(camX * 0.4 / 160) - 1; k < Math.floor(camX * 0.4 / 160) + 9; k++) {
        const cx = k * 160 - camX * 0.4;
        ctx.fillRect(cx, 120 + (Math.abs(k) % 3) * 40, 64, 16);
        ctx.fillRect(cx + 16, 104 + (Math.abs(k) % 3) * 40, 32, 16);
      }
      return true;
    }

    // HD: profundidad, luz volumétrica y bokeh
    const g = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
    g.addColorStop(0, "#0B1026");
    g.addColorStop(0.6, "#24124A");
    g.addColorStop(1, "#3B1F6B");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.save();
    for (let k = 0; k < 4; k++) {
      const rx = 200 + k * 260 - (camX * 0.05) % 260;
      const rg = ctx.createLinearGradient(rx, 0, rx + 140, CANVAS_HEIGHT);
      rg.addColorStop(0, "rgba(196, 181, 253, 0.16)");
      rg.addColorStop(1, "rgba(196, 181, 253, 0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx + 70, 0);
      ctx.lineTo(rx + 240, CANVAS_HEIGHT);
      ctx.lineTo(rx + 100, CANVAS_HEIGHT);
      ctx.closePath();
      ctx.fill();
    }
    for (let i = 0; i < 26; i++) {
      const x = ((i * 191 - camX * (0.1 + (i % 3) * 0.08)) % (CANVAS_WIDTH + 100) + CANVAS_WIDTH + 100) % (CANVAS_WIDTH + 100) - 50;
      const y = (i * 97) % 420 + Math.sin(t + i) * 8;
      const r = 6 + (i % 4) * 5;
      const bg = ctx.createRadialGradient(x, y, 0, x, y, r);
      bg.addColorStop(0, i % 2 === 0 ? "rgba(167, 139, 250, 0.35)" : "rgba(103, 232, 249, 0.3)");
      bg.addColorStop(1, "rgba(167, 139, 250, 0)");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Rejilla en perspectiva
    ctx.strokeStyle = "rgba(167, 139, 250, 0.18)";
    ctx.lineWidth = 1;
    const gOff = (camX * 0.6) % 80;
    for (let x = -gOff - 400; x < CANVAS_WIDTH + 400; x += 80) {
      ctx.beginPath();
      ctx.moveTo(CANVAS_WIDTH / 2 + (x - CANVAS_WIDTH / 2) * 0.3, 430);
      ctx.lineTo(x, CANVAS_HEIGHT);
      ctx.stroke();
    }
    ctx.restore();
    return true;
  }

  drawWorldBack(ctx) {
    const e = this.engine;
    const camX = e.cameraX;
    const t = e.elapsedTime;
    for (const plat of e.platforms) {
      if (!plat.dim) continue;
      const sx = plat.x - camX;
      if (sx + plat.w < -30 || sx > CANVAS_WIDTH + 30) continue;
      const isRetro = plat.dim === "retro";
      ctx.save();
      if (plat.active === false) {
        // Fantasma de la otra dimensión para planificar el cambio
        ctx.globalAlpha = 0.35;
        ctx.setLineDash(isRetro ? [8, 8] : [3, 5]);
        ctx.strokeStyle = isRetro ? "#4ADE80" : "#C4B5FD";
        ctx.lineWidth = 2;
        ctx.strokeRect(sx, plat.y, plat.w, plat.h);
      } else if (isRetro) {
        // Ladrillos pixelados
        for (let bx = 0; bx < plat.w; bx += 24) {
          for (let by = 0; by < plat.h; by += 12) {
            const off = (by / 12) % 2 === 0 ? 0 : 12;
            ctx.fillStyle = ((bx + by) / 12) % 2 === 0 ? "#22C55E" : "#16A34A";
            ctx.fillRect(sx + bx - off, plat.y + by, 22, 10);
          }
        }
        ctx.fillStyle = "#BBF7D0";
        ctx.fillRect(sx, plat.y, plat.w, 3);
      } else {
        // Cristal HD con brillo
        const cg = ctx.createLinearGradient(sx, plat.y, sx, plat.y + plat.h);
        cg.addColorStop(0, "rgba(237, 233, 254, 0.95)");
        cg.addColorStop(1, "rgba(139, 92, 246, 0.75)");
        ctx.shadowColor = "#A78BFA";
        ctx.shadowBlur = 16;
        drawRoundedRect(ctx, sx, plat.y, plat.w, plat.h, 7);
        ctx.fillStyle = cg;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.8)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        const sweep = ((t * 120 + plat.x) % (plat.w + 60)) - 30;
        ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
        ctx.fillRect(sx + sweep, plat.y + 2, 10, plat.h - 4);
      }
      ctx.restore();
    }

    // Zócalos de Pilón
    for (const plat of e.platforms) {
      if (!plat.socket) continue;
      const sx = plat.x - camX;
      ctx.save();
      ctx.fillStyle = "#0F172A";
      ctx.fillRect(sx, plat.y - 48, plat.w, plat.h + 48);
      ctx.strokeStyle = `rgba(250, 204, 21, ${0.5 + Math.sin(t * 6) * 0.3})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(sx + 1, plat.y - 47, plat.w - 2, 47);
      ctx.restore();
    }
  }

  drawWorldFront(ctx) {
    const e = this.engine;
    const camX = e.cameraX;
    const t = e.elapsedTime;
    for (const pl of this.pylons) {
      const sx = pl.x - camX;
      if (sx + pl.w < -120 || sx > CANVAS_WIDTH + 120) continue;
      ctx.save();
      if (this.dim === "retro" || pl.socketed) {
        // Bloque 8-BITS empujable
        ctx.fillStyle = pl.socketed ? "#A16207" : "#FACC15";
        ctx.fillRect(sx, pl.y, pl.w, pl.h);
        ctx.fillStyle = pl.socketed ? "#713F12" : "#CA8A04";
        ctx.fillRect(sx, pl.y + pl.h - 8, pl.w, 8);
        ctx.fillRect(sx + pl.w - 8, pl.y, 8, pl.h);
        ctx.fillStyle = "#1B1035";
        // Letra "P" pixelada
        const px = sx + 16;
        const py = pl.y + 10;
        ctx.fillRect(px, py, 6, 28);
        ctx.fillRect(px, py, 16, 6);
        ctx.fillRect(px + 12, py, 6, 16);
        ctx.fillRect(px, py + 12, 16, 6);
        if (!pl.socketed && this.dim === "retro") {
          ctx.fillStyle = "#FDE68A";
          ctx.fillRect(sx - 14, pl.y + 20, 8, 8);
          ctx.fillRect(sx + pl.w + 6, pl.y + 20, 8, 8);
        }
      } else {
        // HD: Batería Pilón con escudo esférico complejo
        const sp = this.sphereOf(pl);
        const cx = sp.cx - camX;
        const sg = ctx.createRadialGradient(cx, sp.cy, 10, cx, sp.cy, sp.r);
        sg.addColorStop(0, "rgba(250, 204, 21, 0.05)");
        sg.addColorStop(0.75, "rgba(167, 139, 250, 0.18)");
        sg.addColorStop(1, "rgba(250, 204, 21, 0.45)");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(cx, sp.cy, sp.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(253, 224, 71, 0.85)";
        ctx.shadowColor = PALETTE.superGold;
        ctx.shadowBlur = 16;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "rgba(196, 181, 253, 0.45)";
        ctx.lineWidth = 1;
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.ellipse(cx, sp.cy, sp.r * Math.abs(Math.cos(t * 0.8 + k)), sp.r, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(cx, sp.cy, sp.r, sp.r * Math.abs(Math.sin(t * 0.6 + k)), 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        const bg = ctx.createLinearGradient(sx, 0, sx + pl.w, 0);
        bg.addColorStop(0, "#1E293B");
        bg.addColorStop(0.5, "#94A3B8");
        bg.addColorStop(1, "#0F172A");
        drawRoundedRect(ctx, sx + 6, pl.y, pl.w - 12, pl.h, 8);
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.strokeStyle = PALETTE.superGold;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = PALETTE.superGold;
        ctx.fillRect(sx + 14, pl.y + 16, (pl.w - 28) * (0.6 + Math.sin(t * 3) * 0.3), 14);
      }
      ctx.restore();
    }
  }

  postProcess(ctx) {
    const canvas = ctx.canvas;
    if (this.dim === "retro" && this.offCtx) {
      const oc = this.offCtx;
      oc.imageSmoothingEnabled = false;
      oc.clearRect(0, 0, this.off.width, this.off.height);
      oc.drawImage(canvas, 0, 0, canvas.width, canvas.height, 0, 0, this.off.width, this.off.height);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.off, 0, 0, this.off.width, this.off.height, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.restore();
      ctx.save();
      ctx.fillStyle = "rgba(0, 0, 0, 0.16)";
      for (let y = 0; y < CANVAS_HEIGHT; y += 4) ctx.fillRect(0, y, CANVAS_WIDTH, 2);
      ctx.strokeStyle = "#4ADE80";
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, CANVAS_WIDTH - 8, CANVAS_HEIGHT - 8);
      ctx.restore();
    } else {
      // HD: viñeta suave para dar profundidad
      ctx.save();
      const vg = ctx.createRadialGradient(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2, CANVAS_HEIGHT * 0.35, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2, CANVAS_WIDTH * 0.7);
      vg.addColorStop(0, "rgba(0, 0, 0, 0)");
      vg.addColorStop(1, "rgba(11, 16, 38, 0.45)");
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.restore();
    }

    // Glitch de transición entre dimensiones
    if (this.switchFx > 0) {
      const k = this.switchFx / 0.4;
      for (let i = 0; i < 9; i++) {
        const y = Math.floor(Math.random() * CANVAS_HEIGHT);
        const h = 6 + Math.floor(Math.random() * 28);
        const off = (Math.random() - 0.5) * 70 * k;
        const S = GFX.scaleOf(ctx); // el búfer real puede ser mayor que 1120x630 (nitidez)
        ctx.drawImage(canvas, 0, y * S, canvas.width, h * S, off, y, CANVAS_WIDTH, h);
      }
      ctx.save();
      ctx.fillStyle = `rgba(255, 255, 255, ${k * 0.25})`;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.restore();
    }
  }

  drawHUD(ctx) {
    const retro = this.dim === "retro";
    const x = CANVAS_WIDTH - 300;
    const y = 70;
    drawModePanel(ctx, x, y, 286, 40, retro ? "#4ADE80" : "#A78BFA");
    ctx.save();
    // Cartucho selector
    ctx.fillStyle = retro ? "#4ADE80" : "#A78BFA";
    ctx.fillRect(x + 12, y + 8, 26, 24);
    ctx.fillStyle = "#0F172A";
    ctx.fillRect(x + 16, y + 12, 18, 9);
    for (let k = 0; k < 4; k++) ctx.fillRect(x + 15 + k * 5, y + 25, 3, 5);
    ctx.font = "900 13px 'Segoe UI', sans-serif";
    ctx.fillStyle = retro ? "#4ADE80" : "#C4B5FD";
    ctx.fillText(retro ? "DIMENSIÓN 8-BITS" : "DIMENSIÓN HD", x + 48, y + 18);
    ctx.font = "600 10px 'Segoe UI', sans-serif";
    ctx.fillStyle = "#CBD5E1";
    ctx.fillText(retro ? "Física rígida · Pilones empujables" : "Física fluida · Láser plantar activo", x + 48, y + 32);
    ctx.restore();
  }
}

