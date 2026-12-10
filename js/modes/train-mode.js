"use strict";
/* Sector 9: Tren de Datos */

/* ===================== NIVEL 9: TREN DE DATOS ===================== */
class TrainMode extends LevelModeBase {
  constructor(engine, level) {
    super(engine, level);
    const cfg = level.train;
    this.cfg = cfg;
    this.wallX = cfg.wallStart;
    // Origen de tiempo propio: el modo puede crearse a mitad de nivel (acto 2 del S14)
    this.t0 = engine.elapsedTime;
    if (cfg.wallRelative) this.wallX = engine.player.x + cfg.wallStart;
    this.wallSpeed = cfg.wallSpeed;
    this.signs = cfg.signs.map((x) => ({ x, y: 404, w: 64, h: 88 }));
    this.iceTimer = 0;
    this.heli = null;
    this.missiles = [];
    this.targets = [];
    this.missileCd = 2.5;
    this.wallHitCd = 0;
    for (const plat of engine.platforms) {
      if (plat.kind === "wagon") {
        plat.homeY = plat.y;
        plat.cargoTime = 0;
        plat.cargoState = "idle";
        plat.cargoVy = 0;
        plat.destroyTimer = 0;
      }
    }
  }

  getPlayerMods() {
    const p = this.engine.player;
    if (p.grounded && p.standingPlatform) {
      this.iceTimer = p.standingPlatform.wagonType === "ice" ? 0.45 : 0;
    }
    return this.iceTimer > 0 ? { decelMul: 0.07, accelMul: 0.6, maxSpeedMul: 1.55 } : null;
  }

  getHazards() {
    return this.signs;
  }

  /* Deslizamiento bajo las señales (el antiguo gancho de balanceo se sustituyó por
     holo-plataformas flotantes definidas en los datos del nivel) */
  onAbility() {
    const e = this.engine;
    const p = e.player;
    if (p.grounded) {
      if (p.startSlide()) {
        e.sound.playDash();
        e.particles.emit(p.x + p.w / 2, p.y + p.h, 8, { color: "#FDA4AF", speedMin: 40, speedMax: 120, angleMin: Math.PI, angleMax: Math.PI * 2, gravity: 200 });
      }
      return;
    }
    e.sound.playShopError();
  }

  /* Botón contextual táctil: deslizarse bajo las señales de aviso */
  contextAction() {
    return { label: "SLIDE", icon: "⤵" };
  }

  placeAhead() {
    const e = this.engine;
    const p = e.player;
    if (p.sliding) p.endSlide();
    const minX = this.wallX + 260;
    let target = null;
    for (const plat of e.platforms) {
      if (plat.active === false) continue;
      if (plat.kind === "wagon" && (plat.wagonType === "cargo" || plat.wagonType === "bouncy")) continue;
      if (plat.x + plat.w - 60 > minX && (!target || plat.x < target.x)) target = plat;
    }
    if (!target) return false;
    const x = clamp(minX, target.x + 10, target.x + target.w - p.w - 10);
    e.respawnPlayerAt(x, target.y - p.h, 1);
    return true;
  }

  respawnAfterFall() {
    const sr = this.engine.player.safeRespawn;
    if (sr.x > this.wallX + 220) return false; // el punto seguro sigue por delante del muro
    return this.placeAhead();
  }

  destroyWagon(plat) {
    const e = this.engine;
    if (!plat || plat.active === false) return;
    plat.active = false;
    plat.destroyed = true;
    plat.destroyTimer = 4.5;
    for (const en of e.enemies) {
      if (en.alive && en.type === "crawler-01" && en.x + en.w > plat.x && en.x < plat.x + plat.w && Math.abs(en.y + en.h - plat.y) < 6) {
        e.damageEnemy(en, 99, PALETTE.energyOrange, false);
      }
    }
  }

  preUpdate(dt) {
    const e = this.engine;
    const p = e.player;

    // Muro de borrado
    this.wallSpeed = Math.min(this.cfg.wallMax, this.cfg.wallSpeed + (e.elapsedTime - this.t0) * 1.15);
    this.wallX += this.wallSpeed * dt;
    if (this.wallHitCd > 0) this.wallHitCd -= dt;
    if (p.x < this.wallX + 20 && this.wallHitCd <= 0) {
      this.wallHitCd = 1.0;
      if (e.damagePlayer(1, -300, 0.35)) return;
      e.addFloatText(p.x + p.w / 2, p.y - 30, "¡BORRADO! REUBICANDO...", "#FCA5A5");
      this.wallX -= 150;
      this.placeAhead();
    }

    // Vagones: carga que se desprende y vagones destruidos por misiles
    for (const plat of e.platforms) {
      if (plat.kind !== "wagon") continue;
      if (plat.destroyTimer > 0) {
        plat.destroyTimer -= dt;
        if (Math.random() < 0.3) {
          e.particles.emit(plat.x + Math.random() * plat.w, plat.homeY + 10, 1, { color: Math.random() < 0.5 ? PALETTE.energyOrange : "#FDE047", speedMin: 20, speedMax: 80, angleMin: -Math.PI * 0.75, angleMax: -Math.PI * 0.25, gravity: -60 });
        }
        if (plat.destroyTimer <= 0 && !rectsOverlap(p, plat)) {
          plat.active = true;
          plat.destroyed = false;
        }
        continue;
      }
      if (plat.wagonType !== "cargo") continue;
      if (plat.cargoState === "shaking") {
        plat.cargoShake -= dt;
        if (plat.cargoShake <= 0) {
          plat.cargoState = "falling";
          plat.cargoVy = 60;
          e.sound.playFragileBreak();
        }
      } else if (plat.cargoState === "falling") {
        plat.cargoVy += 1100 * dt;
        plat.y += plat.cargoVy * dt;
        if (plat.y > 760) {
          plat.active = false;
          plat.cargoState = "gone";
          plat.cargoRespawn = 6;
        }
      } else if (plat.cargoState === "gone") {
        plat.cargoRespawn -= dt;
        const home = { x: plat.x, y: plat.homeY, w: plat.w, h: plat.h };
        if (plat.cargoRespawn <= 0 && !rectsOverlap(p, home)) {
          plat.y = plat.homeY;
          plat.active = true;
          plat.cargoState = "idle";
          plat.cargoTime = 0;
          e.particles.emit(plat.x + plat.w / 2, plat.y, 12, { color: "#F59E0B", gravity: -40 });
        }
      }
    }

    // Helicóptero dron
    if (!this.heli && p.x > this.cfg.heliStart) {
      this.heli = new HeliDrone(p.x + 600, this.cfg.heliRetireX);
      e.enemies.push(this.heli);
      e.addFloatText(p.x + 300, 160, this.cfg.heliName || "¡HELICÓPTERO DE PURGA!", "#FB7185");
      e.sound.playAlarm();
    }
    const heliOk = this.heli && this.heli.alive;
    if (heliOk && this.heli.state === "high") {
      this.missileCd -= dt;
      if (this.missileCd <= 0) {
        this.missileCd = 3.3;
        const pcx = p.x + p.w / 2;
        let target = null;
        for (const plat of e.platforms) {
          if (plat.kind === "wagon" && plat.active !== false && pcx > plat.x - 30 && pcx < plat.x + plat.w + 30) target = plat;
        }
        if (target) {
          this.targets.push({ plat: target, timer: 1.1 });
          e.sound.playMissileLock();
        }
      }
    }
    for (let i = this.targets.length - 1; i >= 0; i--) {
      const tg = this.targets[i];
      tg.timer -= dt;
      if (!heliOk) {
        this.targets.splice(i, 1);
        continue;
      }
      if (tg.timer <= 0) {
        this.missiles.push({
          x0: this.heli.x + this.heli.w / 2,
          y0: this.heli.y + this.heli.h,
          x1: tg.plat.x + tg.plat.w / 2,
          y1: tg.plat.homeY,
          t: 0,
          dur: 0.45,
          plat: tg.plat
        });
        this.targets.splice(i, 1);
      }
    }
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i];
      m.t += dt;
      if (m.t >= m.dur) {
        this.missiles.splice(i, 1);
        e.particles.emit(m.x1, m.y1, 22, { color: PALETTE.energyOrange, speedMin: 80, speedMax: 280, shape: "geometric" });
        e.particles.emitRing(m.x1, m.y1, 90, "#FB7185", 0.35);
        e.sound.playEnemyDestroy();
        e.screenShake = Math.max(e.screenShake, 0.28);
        this.destroyWagon(m.plat);
        const pcx = p.x + p.w / 2;
        if (Math.abs(pcx - m.x1) < 90 && Math.abs(p.y + p.h - m.y1) < 70) {
          if (e.damagePlayer(pcx < m.x1 ? -1 : 1, -420)) return;
        }
      }
    }
  }

  postPlayerUpdate(dt) {
    const p = this.engine.player;
    if (!p.grounded) this.iceTimer = Math.max(0, this.iceTimer - dt);
    const sp = p.grounded ? p.standingPlatform : null;
    if (sp && sp.wagonType === "cargo" && sp.cargoState === "idle") {
      sp.cargoTime += dt;
      if (sp.cargoTime > 0.85) {
        sp.cargoState = "shaking";
        sp.cargoShake = 0.5;
      }
    }
    // Mantener el deslizamiento mientras haya una señal encima
    if (p.sliding && p.slideTimer < 0.06) {
      const standH = p.standH(); // 44 px, o más en Modo Giga
      const standBox = { x: p.x, y: p.y + p.h - standH, w: p.w, h: standH };
      if (this.signs.some((sg) => rectsOverlap(standBox, sg))) p.slideTimer = 0.08;
    }
  }

  drawBackground(ctx) {
    const e = this.engine;
    const camX = e.cameraX;
    const t = e.elapsedTime;
    const g = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
    g.addColorStop(0, "#1A0B1E");
    g.addColorStop(0.6, "#4A1A2C");
    g.addColorStop(1, "#7C2D12");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Sol de datos en el horizonte
    ctx.save();
    const sunG = ctx.createRadialGradient(780, 330, 10, 780, 330, 190);
    sunG.addColorStop(0, "rgba(253, 186, 116, 0.75)");
    sunG.addColorStop(1, "rgba(253, 186, 116, 0)");
    ctx.fillStyle = sunG;
    ctx.fillRect(560, 120, 440, 420);
    ctx.restore();

    // Ciudad de servidores que pasa a toda velocidad (el tren se mueve)
    const layers = [
      { speed: 0.12, drift: 120, color: "rgba(30, 27, 46, 0.65)", base: 470, hMax: 170, w: 70 },
      { speed: 0.35, drift: 420, color: "rgba(17, 12, 30, 0.85)", base: 520, hMax: 120, w: 54 }
    ];
    for (const L of layers) {
      const off = camX * L.speed + t * L.drift;
      const first = Math.floor(off / L.w) - 1;
      for (let k = first; k < first + CANVAS_WIDTH / L.w + 3; k++) {
        const bx = k * L.w - off;
        const h = 40 + (Math.abs(k * 7919) % 100) / 100 * L.hMax;
        ctx.fillStyle = L.color;
        ctx.fillRect(bx, L.base - h, L.w - 6, h + 120);
        if (L.speed > 0.2 && Math.abs(k) % 3 === 0) {
          ctx.fillStyle = "rgba(251, 113, 133, 0.5)";
          ctx.fillRect(bx + 10, L.base - h + 12, 6, 3);
        }
      }
    }

    // Suelo en perspectiva (Mode 7): vías y traviesas que pasan a toda velocidad bajo el tren
    Renderer25D.drawMode7Floor(ctx, {
      horizonY: 492,
      bottomY: CANVAS_HEIGHT,
      scrollX: camX + t * 900,
      colorA: "#2A0F1C",
      colorB: "#35152A",
      line: "rgba(251, 113, 133, 0.3)",
      dash: "rgba(254, 205, 211, 0.55)",
      fog: "rgba(74, 26, 44, 0.95)",
      depthScale: 110,
      spacing: 64
    });

    // Líneas de velocidad
    ctx.strokeStyle = "rgba(254, 205, 211, 0.18)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 18; i++) {
      const y = 90 + (i * 53) % 440;
      const x = CANVAS_WIDTH - ((t * (900 + (i % 4) * 200) + i * 130) % (CANVAS_WIDTH + 200));
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 90 + (i % 3) * 40, y);
      ctx.stroke();
    }

    // Resplandor rojo de la tormenta de borrado a la izquierda
    const wallSx = this.wallX - camX;
    if (wallSx > -400) {
      const rg = ctx.createLinearGradient(Math.max(0, wallSx), 0, Math.max(0, wallSx) + 260, 0);
      rg.addColorStop(0, "rgba(239, 68, 68, 0.3)");
      rg.addColorStop(1, "rgba(239, 68, 68, 0)");
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    }
    return true;
  }

  drawWagon(ctx, plat, camX, t) {
    const sx = plat.x - camX;
    if (sx + plat.w < -40 || sx > CANVAS_WIDTH + 40) return;
    if (plat.active === false) {
      if (plat.destroyed) {
        ctx.save();
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = "rgba(251, 146, 60, 0.55)";
        ctx.lineWidth = 2;
        drawRoundedRect(ctx, sx, plat.homeY, plat.w, plat.h, 8);
        ctx.stroke();
        ctx.setLineDash([]);
        for (let k = 0; k < plat.w; k += 26) {
          const fh = 10 + Math.abs(Math.sin(t * 12 + k)) * 16;
          ctx.fillStyle = k % 52 === 0 ? "rgba(249, 115, 22, 0.8)" : "rgba(253, 224, 71, 0.75)";
          ctx.beginPath();
          ctx.moveTo(sx + k, plat.homeY + 14);
          ctx.lineTo(sx + k + 10, plat.homeY + 14 - fh);
          ctx.lineTo(sx + k + 20, plat.homeY + 14);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
      return;
    }

    const palette = {
      normal: { body: "#334155", roof: "#E2E8F0", stripe: "#FB7185" },
      ice: { body: "#0E7490", roof: "#E0F2FE", stripe: "#67E8F9" },
      bouncy: { body: "#701A75", roof: "#F5D0FE", stripe: "#E879F9" },
      cargo: { body: "#78350F", roof: "#FDBA74", stripe: "#F59E0B" }
    }[plat.wagonType] || { body: "#334155", roof: "#E2E8F0", stripe: "#FB7185" };

    let dx = 0;
    let dy = 0;
    if (plat.cargoState === "shaking") {
      dx = Math.sin(t * 60) * 3;
      dy = Math.cos(t * 50) * 1.5;
    }
    const x = sx + dx;
    const y = plat.y + dy;
    const w = plat.w;
    const h = plat.h;
    ctx.save();

    // Ruedas y bogies
    for (const bx of [x + 36, x + w - 36]) {
      ctx.fillStyle = "#111827";
      ctx.fillRect(bx - 22, y + h - 4, 44, 8);
      for (const wx of [bx - 12, bx + 12]) {
        ctx.fillStyle = "#1F2937";
        ctx.beginPath();
        ctx.arc(wx, y + h + 5, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#94A3B8";
        ctx.lineWidth = 1.5;
        const ang = t * 30;
        ctx.beginPath();
        ctx.moveTo(wx + Math.cos(ang) * 6, y + h + 5 + Math.sin(ang) * 6);
        ctx.lineTo(wx - Math.cos(ang) * 6, y + h + 5 - Math.sin(ang) * 6);
        ctx.stroke();
      }
    }

    // Enganches
    ctx.fillStyle = "#475569";
    ctx.fillRect(x - 10, y + h - 18, 10, 6);
    ctx.fillRect(x + w, y + h - 18, 10, 6);

    // Carrocería
    drawRoundedRect(ctx, x, y, w, h, 8);
    ctx.fillStyle = palette.body;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#0F172A";
    ctx.stroke();
    drawRoundedRect(ctx, x + 2, y, w - 4, 9, 4);
    ctx.fillStyle = palette.roof;
    ctx.fill();
    ctx.fillStyle = palette.stripe;
    ctx.fillRect(x + 8, y + 18, w - 16, 4);

    if (plat.wagonType === "normal" || plat.wagonType === "ice") {
      for (let wx = x + 18; wx < x + w - 34; wx += 40) {
        ctx.fillStyle = plat.wagonType === "ice" ? "rgba(224, 242, 254, 0.85)" : "rgba(254, 205, 211, 0.75)";
        ctx.fillRect(wx, y + 28, 26, 16);
      }
    }
    if (plat.wagonType === "ice") {
      ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
      for (let k = x + 10; k < x + w - 10; k += 22) {
        ctx.beginPath();
        ctx.moveTo(k, y + 9);
        ctx.lineTo(k + 5, y + 16);
        ctx.lineTo(k + 10, y + 9);
        ctx.closePath();
        ctx.fill();
      }
      if (Math.random() < 0.3) {
        ctx.fillRect(x + Math.random() * w, y - 4 - Math.random() * 6, 2, 2);
      }
    } else if (plat.wagonType === "bouncy") {
      ctx.strokeStyle = "#F0ABFC";
      ctx.lineWidth = 2.5;
      const squash = 1 + Math.sin(t * 10) * 0.15;
      for (let k = x + 20; k < x + w - 20; k += 30) {
        ctx.beginPath();
        ctx.moveTo(k, y);
        for (let z = 1; z <= 4; z++) ctx.lineTo(k + (z % 2 === 0 ? 0 : 8), y - z * 3 * squash);
        ctx.stroke();
      }
      ctx.fillStyle = "#E879F9";
      ctx.fillRect(x + 12, y - 14 * squash, w - 24, 3);
    } else if (plat.wagonType === "cargo") {
      ctx.strokeStyle = "rgba(15, 23, 42, 0.45)";
      ctx.lineWidth = 2;
      for (let k = x + 12; k < x + w - 8; k += 14) {
        ctx.beginPath();
        ctx.moveTo(k, y + 26);
        ctx.lineTo(k, y + h - 6);
        ctx.stroke();
      }
      ctx.fillStyle = "#FACC15";
      ctx.font = "900 12px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("⚠ CARGA", x + w / 2, y + 40);
    }
    ctx.restore();
  }

  drawWorldBack(ctx) {
    const e = this.engine;
    const camX = e.cameraX;
    const t = e.elapsedTime;

    // Vía y traviesas que pasan a toda velocidad
    ctx.save();
    ctx.fillStyle = "rgba(15, 10, 20, 0.9)";
    ctx.fillRect(0, 600, CANVAS_WIDTH, 30);
    ctx.fillStyle = "#57534E";
    const sleeperOff = (camX + t * 900) % 40;
    for (let x = -sleeperOff; x < CANVAS_WIDTH; x += 40) ctx.fillRect(x, 604, 24, 8);
    ctx.fillStyle = "#A8A29E";
    ctx.fillRect(0, 598, CANVAS_WIDTH, 4);
    ctx.restore();

    for (const plat of e.platforms) {
      if (plat.kind === "wagon") this.drawWagon(ctx, plat, camX, t);
    }
  }

  drawWorldFront(ctx) {
    const e = this.engine;
    const camX = e.cameraX;
    const t = e.elapsedTime;

    // Señales de advertencia (obligan a deslizarse)
    for (const sg of this.signs) {
      const sx = sg.x - camX;
      if (sx + sg.w < -40 || sx > CANVAS_WIDTH + 40) continue;
      ctx.save();
      ctx.fillStyle = "#334155";
      ctx.fillRect(sx + 6, 250, 6, sg.y - 250);
      ctx.fillRect(sx + sg.w - 12, 250, 6, sg.y - 250);
      ctx.fillRect(sx - 6, 244, sg.w + 12, 8);
      drawRoundedRect(ctx, sx, sg.y, sg.w, sg.h, 6);
      ctx.fillStyle = "#FACC15";
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      drawRoundedRect(ctx, sx, sg.y, sg.w, sg.h, 6);
      ctx.clip();
      ctx.fillStyle = "#111827";
      for (let k = -sg.h; k < sg.w; k += 18) {
        ctx.beginPath();
        ctx.moveTo(sx + k, sg.y + sg.h);
        ctx.lineTo(sx + k + 9, sg.y + sg.h);
        ctx.lineTo(sx + k + 9 + 30, sg.y + sg.h - 30);
        ctx.lineTo(sx + k + 30, sg.y + sg.h - 30);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = "#111827";
      ctx.font = "900 20px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("⚠", sx + sg.w / 2, sg.y + 30);
      ctx.font = "800 9px 'Segoe UI', sans-serif";
      ctx.fillText("¡AL SUELO!", sx + sg.w / 2, sg.y + 46);
      ctx.fillStyle = Math.sin(t * 10) > 0 ? "#EF4444" : "#7F1D1D";
      ctx.beginPath();
      ctx.arc(sx + sg.w / 2, sg.y - 6, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Miras de misil sobre los vagones
    for (const tg of this.targets) {
      const sx = tg.plat.x + tg.plat.w / 2 - camX;
      const y = tg.plat.homeY - 20;
      const blink = Math.floor(t * 14) % 2 === 0;
      ctx.save();
      ctx.strokeStyle = blink ? "#EF4444" : "#FCA5A5";
      ctx.lineWidth = 3;
      ctx.shadowColor = "#EF4444";
      ctx.shadowBlur = 12;
      const r = 22 + tg.timer * 18;
      ctx.beginPath();
      ctx.arc(sx, y, r, 0, Math.PI * 2);
      ctx.moveTo(sx - r - 8, y);
      ctx.lineTo(sx + r + 8, y);
      ctx.moveTo(sx, y - r - 8);
      ctx.lineTo(sx, y + r + 8);
      ctx.stroke();
      ctx.restore();
    }

    // Misiles
    for (const m of this.missiles) {
      const f = clamp(m.t / m.dur, 0, 1);
      const mx = m.x0 + (m.x1 - m.x0) * f - camX;
      const my = m.y0 + (m.y1 - m.y0) * f * f;
      ctx.save();
      ctx.strokeStyle = "rgba(226, 232, 240, 0.5)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(m.x0 - camX, m.y0);
      ctx.lineTo(mx, my);
      ctx.stroke();
      ctx.fillStyle = "#FB7185";
      ctx.shadowColor = "#EF4444";
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(mx, my, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawWorldTop(ctx) {
    const e = this.engine;
    const wx = this.wallX - e.cameraX;
    if (wx < -30) return;
    ctx.save();
    const left = Math.max(-20, wx - 900);
    if (wx - 240 > left) {
      ctx.fillStyle = "rgba(69, 10, 10, 0.93)";
      ctx.fillRect(left, -20, wx - 240 - left, CANVAS_HEIGHT + 40);
    }
    const g = ctx.createLinearGradient(wx - 260, 0, wx + 24, 0);
    g.addColorStop(0, "rgba(127, 29, 29, 0.95)");
    g.addColorStop(0.8, "rgba(239, 68, 68, 0.75)");
    g.addColorStop(1, "rgba(239, 68, 68, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(wx - 260, -20, 284, CANVAS_HEIGHT + 40);
    const cols = ["#EF4444", "#7F1D1D", "#FCA5A5", "#FB7185"];
    for (let k = 0; k < 80; k++) {
      const px = wx - Math.random() * 220 + (Math.random() < 0.25 ? Math.random() * 40 : 0);
      const py = Math.random() * CANVAS_HEIGHT;
      const s = 4 + Math.random() * 12;
      ctx.fillStyle = cols[k % 4];
      ctx.fillRect(px, py, s, s);
    }
    ctx.restore();
  }

  drawHUD(ctx) {
    const e = this.engine;
    const p = e.player;
    const dist = Math.max(0, (p.x - this.wallX) / 10);
    const x = CANVAS_WIDTH - 300;
    const y = 70;
    const danger = dist < 35;
    drawModePanel(ctx, x, y, 286, 40, danger ? "#EF4444" : "rgba(251, 113, 133, 0.5)");
    ctx.save();
    ctx.font = "800 11px 'Segoe UI', sans-serif";
    ctx.fillStyle = danger && Math.floor(e.elapsedTime * 8) % 2 === 0 ? "#FFFFFF" : "#FCA5A5";
    ctx.fillText(`MURO DE BORRADO: ${dist.toFixed(0)} m`, x + 12, y + 16);
    const ratio = clamp(dist / 120, 0, 1);
    drawRoundedRect(ctx, x + 12, y + 23, 262, 8, 4);
    ctx.fillStyle = "rgba(30, 41, 59, 0.95)";
    ctx.fill();
    ctx.fillStyle = danger ? "#EF4444" : "#FB7185";
    ctx.fillRect(x + 13, y + 24, 260 * ratio, 6);
    ctx.restore();
  }
}
