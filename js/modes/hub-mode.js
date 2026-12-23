"use strict";
/* Hub Orbital: CosmoBot camina entre los portales de los 50 sectores (único punto de entrada).
   · Progresión lineal (js/core/progression.js): sólo S01 abierto al empezar; el Sector N se
     abre al completar el N-1. Los portales bloqueados se ven apagados tras una barrera
     holográfica roja/ámbar con candado (LOCKED // REQUIERE S0X); al intentar entrar suena un
     error grave y aparece el aviso "COMPLETA EL SECTOR ANTERIOR".
   · Los abiertos mantienen el vórtice neón; los completados muestran CLEARED y las piezas de
     Hardware recogidas en ese sector.
   · E / botón contextual cerca de un portal abierto: transición iris y carga del sector.
   · E / botón contextual en la terminal: abre la Armería y vuelve al Hub al cerrarla. */

class HubMode extends LevelModeBase {
  constructor(engine, level) {
    super(engine, level);
    this.noIntroBeam = true;
    this.noIntroSplash = true;
    this.portals = level.portals.map((p) => ({ ...p, glow: 0 }));
    this.terminal = level.terminal;
    this.near = null;
    this.nearTerminal = false;
    this.entering = false;
    this.t = 0;
    this.lockMsg = null; // { text, sub, timer } aviso de portal bloqueado
    this.lockCd = 0;
    // CosmoPad aparcada en la plataforma de aterrizaje
    this.pad = { cx: HUB_PAD.x + HUB_PAD.w / 2, cy: HUB_PAD.y - 44, scale: 1.55, rev: 0, near: false, onTop: false, humTimer: 0, cooldown: 0 };
    // Nodos de salto entre alas
    this.jumpPads = (level.jumpPads || []).map((p) => ({ ...p, glow: 0, flash: 0 }));
    this.nearJump = null;
    this.jumping = false;
    // Huevo de pascua (js/ui/easter-egg.js): saltos seguidos sobre la plataforma bajo el logotipo
    this.egg = { count: 0, glitch: 0 };
    this.placeAtReturnPortal();
  }

  /* Al volver de un sector (o de los créditos), CosmoBot aparece delante de ese portal */
  placeAtReturnPortal() {
    const e = this.engine;
    const idx = e.hubReturnLevel;
    if (idx === undefined || idx === null) return;
    const pt = this.portals.find((p) => p.level === idx);
    if (!pt) return;
    const p = e.player;
    p.x = pt.x + pt.w / 2 - p.w / 2;
    p.y = pt.y - p.h;
    this.snapCamera();
  }

  snapCamera() {
    const e = this.engine;
    const p = e.player;
    const maxCamX = Math.max(0, this.level.worldWidth - CANVAS_WIDTH);
    e.cameraX = clamp(p.x + p.w / 2 - CANVAS_WIDTH / 2, 0, maxCamX);
    const maxCamY = Math.max(0, (this.level.worldHeight || CANVAS_HEIGHT) - CANVAS_HEIGHT);
    e.cameraY = clamp(p.y - CANVAS_HEIGHT * 0.54, 0, maxCamY);
    e.cameraLookAhead = 0;
  }

  jumpNode(wing) {
    return HUB_JUMP_NODES.find((n) => n.wing === wing);
  }

  /* Salto de ala: transición, y CosmoBot aparece sobre la plataforma de la misma dirección
     en el ala de destino (así se pueden encadenar saltos) */
  jumpTo(pad) {
    const e = this.engine;
    if (this.jumping || e.transition.active) return;
    const dest = this.jumpPads.find((q) => q.wing === pad.to && q.dir === pad.dir) || this.jumpPads.find((q) => q.wing === pad.to);
    if (!dest) return;
    this.jumping = true;
    const node = this.jumpNode(pad.to);
    const col = node ? node.color : "#00F0FF";
    pad.flash = 1;
    e.sound.playTeleportIn();
    Haptics.play("shield");
    e.particles.emitRing(pad.x + pad.w / 2, pad.y - 20, 90, col, 0.4);
    e.transition.start("iris", () => {
      const p = e.player;
      e.respawnPlayerAt(dest.x + dest.w / 2 - p.w / 2, dest.y - p.h);
      p.grounded = true;
      this.snapCamera();
      dest.flash = 1;
      e.particles.emitRing(dest.x + dest.w / 2, dest.y - 20, 90, col, 0.4);
      if (node) e.addFloatText(dest.x + dest.w / 2, dest.y - 120, `ALA ${node.name.toUpperCase()} · ${node.range}`, col);
      this.jumping = false;
    });
  }

  /* CosmoPad aparcada: chispas y ronroneo del motor si CosmoBot pasa cerca; acelerón,
     llamarada y "ブォン!" si salta encima (lomo de la nave o plataforma de aterrizaje). */
  updatePad(dt) {
    const e = this.engine;
    const p = e.player;
    const pad = this.pad;
    const pcx = p.x + p.w / 2;
    pad.near = Math.abs(pcx - pad.cx) < 190 && p.y > 360;
    const sp = p.standingPlatform;
    const onTop = p.grounded && !!sp && (sp.padTop || sp.landingPad);
    if (pad.cooldown > 0) pad.cooldown -= dt;
    if (onTop && !pad.onTop && pad.cooldown <= 0) {
      pad.rev = 1;
      pad.cooldown = 0.7;
      e.sound.playPadEngine(true);
      e.shakeImpulse(0, 1, 0.12);
      e.addFloatText(pad.cx, pad.cy - 70, "ブォン! VROOM!", "#FF6B00");
      const rearX = pad.cx - 38 * pad.scale;
      e.particles.emitSparks(rearX, pad.cy, 16);
      e.particles.emit(rearX, pad.cy, 14, {
        color: "#FF6B00",
        speedMin: 90,
        speedMax: 260,
        angleMin: Math.PI * 0.8,
        angleMax: Math.PI * 1.2,
        sizeMin: 2,
        sizeMax: 4,
        lifeMin: 0.3,
        lifeMax: 0.7
      });
      e.particles.emitRing(pad.cx, pad.cy + 20, 70, "#00F0FF", 0.35);
    }
    pad.onTop = onTop;
    if (pad.near) {
      pad.humTimer -= dt;
      if (pad.humTimer <= 0) {
        pad.humTimer = 1.1;
        if (!onTop) e.sound.playPadEngine(false);
      }
      pad.rev = Math.max(pad.rev, 0.18);
      // Chispas sueltas de los propulsores en reposo
      if (Math.random() < 0.18 + pad.rev * 0.5) {
        e.particles.emit(pad.cx - 46 * pad.scale, pad.cy + (Math.random() < 0.5 ? -15 : 15) * pad.scale, 1, {
          color: Math.random() < 0.7 ? "#FF6B00" : "#FDE68A",
          speedMin: 40,
          speedMax: 140,
          angleMin: Math.PI * 0.85,
          angleMax: Math.PI * 1.15,
          gravity: 220,
          lifeMin: 0.25,
          lifeMax: 0.55
        });
      }
    } else {
      pad.humTimer = 0;
    }
    pad.rev = Math.max(0, pad.rev - dt * 0.7);
  }

  isGoalLocked() {
    return true;
  }

  checkPit() {
    return this.engine.player.y > this.level.pitY;
  }

  respawnAfterFall() {
    const e = this.engine;
    e.respawnPlayerAt(this.level.spawn.x, this.level.spawn.y);
    e.player.lives = e.player.maxLives;
    return true;
  }

  sectorColor(i) {
    if (i === CREDITS_INDEX) return "#FDE047";
    const lv = LEVELS[i];
    const trim = lv && lv.theme ? lv.theme.platformTrim : "#00F0FF";
    return /^#[0-9a-f]{6}$/i.test(trim || "") ? trim : "#00F0FF";
  }

  isCompleted(i) {
    if (i === CREDITS_INDEX) return false;
    return Progression.isCompleted(this.engine.saveData, i);
  }

  isLocked(i) {
    if (i === CREDITS_INDEX) return !Credits.isUnlocked(this.engine.saveData);
    return !Progression.isUnlocked(this.engine.saveData, i);
  }

  /* Texto del requisito de un portal bloqueado (sector anterior o piezas de hardware para el Ω) */
  requirementText(i) {
    if (i === CREDITS_INDEX) return `COMPLETA ${Progression.tag(CAMPAIGN_LENGTH() - 1)}`;
    const lv = LEVELS[i];
    if (lv && lv.secret) return `HARDWARE ${countHardware(this.engine.saveData)}/${HardwareRewards.secretRequirement()}`;
    return `REQUIERE ${Progression.tag(i - 1)}`;
  }

  /* Botón contextual táctil: sólo frente a un portal ABIERTO (o la terminal de la Armería) */
  contextAction() {
    if (this.entering || this.jumping) return null;
    if (this.nearJump) return { label: "SALTAR", icon: this.nearJump.dir < 0 ? "◀" : "▶" };
    if (this.near && !this.isLocked(this.near.level)) return { label: "ENTRAR", icon: "⏎" };
    if (!this.near && this.nearTerminal) return { label: "ARMERÍA", icon: "⚙" };
    return null;
  }

  /* Intento de entrar en un portal bloqueado: error grave + aviso en pantalla */
  denyPortal(pt) {
    const e = this.engine;
    if (this.lockCd > 0) return;
    this.lockCd = 0.45;
    const secret = LEVELS[pt.level] && LEVELS[pt.level].secret;
    e.sound.playLockedError();
    e.shakeImpulse(1, 0, 0.12);
    this.lockMsg = pt.credits
      ? { text: "CRÉDITOS SELLADOS", sub: `LOCKED // ${this.requirementText(pt.level)} PARA VERLOS`, timer: 1.8 }
      : secret
      ? { text: "ARCHIVO SELLADO: FALTA HARDWARE", sub: `LOCKED // ${this.requirementText(pt.level)} PIEZAS`, timer: 1.8 }
      : { text: "COMPLETA EL SECTOR ANTERIOR", sub: `LOCKED // ${this.requirementText(pt.level)}`, timer: 1.8 };
    pt.denyFx = 0.5;
    e.particles.emit(pt.x + pt.w / 2, pt.y - pt.h / 2, 14, { color: "#F59E0B", speedMin: 60, speedMax: 180, gravity: 0, lifeMin: 0.2, lifeMax: 0.45 });
    Haptics.play("denied");
  }

  preUpdate(dt) {
    const e = this.engine;
    const p = e.player;
    this.t += dt;
    p.lives = Math.max(p.lives, 1);
    if (this.lockCd > 0) this.lockCd -= dt;
    if (this.lockMsg) {
      this.lockMsg.timer -= dt;
      if (this.lockMsg.timer <= 0) this.lockMsg = null;
    }
    const pcx = p.x + p.w / 2;
    this.near = null;
    for (const pt of this.portals) {
      if (pt.denyFx > 0) pt.denyFx -= dt;
      const inside = pcx > pt.x - 8 && pcx < pt.x + pt.w + 8 && p.y + p.h > pt.y - pt.h && p.y + p.h <= pt.y + 8;
      pt.glow += ((inside ? 1 : 0) - pt.glow) * Math.min(1, dt * 8);
      if (inside) this.near = pt;
      // Chispas del portal (sólo los abiertos)
      if (!this.isLocked(pt.level) && Math.random() < 0.08 && Math.abs(pt.x - e.cameraX - CANVAS_WIDTH / 2) < CANVAS_WIDTH) {
        e.particles.emit(pt.x + pt.w / 2 + (Math.random() - 0.5) * pt.w * 0.6, pt.y - 20, 1, {
          color: this.sectorColor(pt.level),
          speedMin: 20,
          speedMax: 60,
          angleMin: Math.PI * 1.3,
          angleMax: Math.PI * 1.7,
          gravity: -30,
          lifeMin: 0.6,
          lifeMax: 1.1
        });
      }
    }
    this.nearJump = null;
    const feet = p.y + p.h;
    for (const jp of this.jumpPads) {
      if (jp.flash > 0) jp.flash = Math.max(0, jp.flash - dt * 1.6);
      const on = pcx > jp.x - 6 && pcx < jp.x + jp.w + 6 && feet > jp.y - 40 && feet <= jp.y + 8;
      jp.glow += ((on ? 1 : 0) - jp.glow) * Math.min(1, dt * 8);
      if (on) this.nearJump = jp;
      if (Math.random() < 0.12 && Math.abs(jp.x - e.cameraX - CANVAS_WIDTH / 2) < CANVAS_WIDTH) {
        const node = this.jumpNode(jp.to);
        e.particles.emit(jp.x + 6 + Math.random() * (jp.w - 12), jp.y - 4, 1, {
          color: node ? node.color : "#00F0FF",
          speedMin: 30,
          speedMax: 80,
          angleMin: Math.PI * 1.45,
          angleMax: Math.PI * 1.55,
          gravity: -20,
          lifeMin: 0.5,
          lifeMax: 0.9
        });
      }
    }
    if (this.nearJump) this.near = null;
    const tm = this.terminal;
    this.nearTerminal = !this.nearJump && pcx > tm.x - 12 && pcx < tm.x + tm.w + 12;
    this.updatePad(dt);
    this.updateEasterEgg(dt);
  }

  /* Huevo de pascua: EASTER_EGG_JUMPS aterrizajes seguidos en la plataforma flotante que hay
     justo debajo del logotipo holográfico (x 1740), sin pisar otra superficie entre medias.
     Cada aterrizaje hace parpadear el logotipo y suena una nota más aguda (pista sutil). */
  updateEasterEgg(dt) {
    const e = this.engine;
    const p = e.player;
    const egg = this.egg;
    egg.glitch = Math.max(0, egg.glitch - dt * 2.5);
    if (typeof CosmoEasterEgg === "undefined" || this.entering || this.jumping || !p.grounded || !p.standingPlatform) return;
    const pl = p.standingPlatform;
    const isEggPlatform = pl.y === 410 && pl.x <= 1800 && pl.x + pl.w >= 1800;
    if (!isEggPlatform) {
      egg.count = 0;
      return;
    }
    if (!p.justLanded) return;
    egg.count += 1;
    egg.glitch = 1;
    if (egg.count >= 2) e.sound.playTone(440 * Math.pow(2, (egg.count * 2) / 12), 0.12, "triangle", 0.06);
    if (egg.count >= EASTER_EGG_JUMPS) {
      egg.count = 0;
      e.particles.emitRing(1800, 205, 160, "#FACC15", 0.6);
      e.screenShake = 0.3;
      CosmoEasterEgg.discover(e);
    }
  }

  onAbility() {
    const e = this.engine;
    if (this.entering || this.jumping) return;
    if (this.nearJump) {
      this.jumpTo(this.nearJump);
    } else if (this.near) {
      if (this.isLocked(this.near.level)) this.denyPortal(this.near);
      else this.enterPortal(this.near);
    } else if (this.nearTerminal) {
      e.sound.playShopBuy();
      e.openShop("hub");
    } else {
      e.addFloatText(e.player.x + e.player.w / 2, e.player.y - 20, "Acércate a un portal", "#94A3B8");
    }
  }

  enterPortal(pt) {
    const e = this.engine;
    if (this.isLocked(pt.level)) {
      this.denyPortal(pt);
      return;
    }
    this.entering = true;
    e.sound.playTeleportIn();
    e.particles.emitRing(pt.x + pt.w / 2, pt.y - pt.h / 2, 120, this.sectorColor(pt.level), 0.45);
    e.transition.start("iris", () => e.loadLevel(pt.level, false));
  }

  addLights(L) {
    const camX = this.engine.cameraX;
    for (const pt of this.portals) {
      const sx = pt.x + pt.w / 2 - camX;
      if (sx < -300 || sx > CANVAS_WIDTH + 300) continue;
      if (this.isLocked(pt.level)) L.add(sx, pt.y - pt.h / 2, 120, "#F59E0B", 0.35 + (pt.denyFx > 0 ? pt.denyFx : 0), true);
      else L.add(sx, pt.y - pt.h / 2, 210 + pt.glow * 60, this.sectorColor(pt.level), 0.75 + pt.glow * 0.25, true);
    }
    for (const jp of this.jumpPads) {
      const sx = jp.x + jp.w / 2 - camX;
      if (sx < -200 || sx > CANVAS_WIDTH + 200) continue;
      const node = this.jumpNode(jp.to);
      L.add(sx, jp.y - 30, 110 + jp.glow * 50, node ? node.color : "#00F0FF", 0.55 + jp.glow * 0.3 + jp.flash * 0.4, true);
    }
    const tm = this.terminal;
    L.add(tm.x + tm.w / 2 - camX, tm.y - tm.h + 24, 150, "#FACC15", 0.7, true);
    // CosmoPad: propulsores naranja (más intensos al acelerar) y panel holográfico cian
    const pad = this.pad;
    const px = pad.cx - camX;
    if (px > -300 && px < CANVAS_WIDTH + 300) {
      L.add(px - 40 * pad.scale, pad.cy, 110 + pad.rev * 120, "#FF6B00", 0.55 + pad.rev * 0.45, true);
      L.add(px, pad.cy - 40, 120, "#00F0FF", 0.5, true);
    }
    const lx = 1800 - camX;
    if (lx > -500 && lx < CANVAS_WIDTH + 500) L.add(lx, 205, 300, "#00F0FF", 0.5, true);
  }

  drawWorldBack(ctx) {
    const e = this.engine;
    const camX = e.cameraX;
    const vp = Renderer25D.vanishingPoint(e.cameraY);
    this.drawWing2(ctx, camX);
    this.drawHubLogo(ctx, camX);
    for (const pt of this.portals) {
      const sx = pt.x - camX;
      if (sx + pt.w < -160 || sx > CANVAS_WIDTH + 160) continue;
      this.drawPortal(ctx, pt, sx, vp);
    }
    for (const jp of this.jumpPads) {
      const sx = jp.x - camX;
      if (sx + jp.w < -120 || sx > CANVAS_WIDTH + 120) continue;
      this.drawJumpPad(ctx, jp, sx);
    }
    this.drawTerminal(ctx, this.terminal.x - camX, vp);
  }

  /* Plataforma de salto: disco en el suelo, haz holográfico del color del ala de destino,
     flecha de dirección y rótulo con el ala y sus sectores */
  drawJumpPad(ctx, jp, sx) {
    const t = this.t;
    const node = this.jumpNode(jp.to);
    const col = node ? node.color : "#00F0FF";
    const cx = sx + jp.w / 2;
    const y = jp.y;
    const beamH = 84;
    const lit = Math.min(1, jp.glow + jp.flash);
    ctx.save();
    // Haz vertical
    const g = ctx.createLinearGradient(0, y, 0, y - beamH);
    g.addColorStop(0, Renderer25D.withAlpha(col, 0.38 + lit * 0.3));
    g.addColorStop(1, Renderer25D.withAlpha(col, 0));
    ctx.fillStyle = g;
    ctx.fillRect(sx + 6, y - beamH, jp.w - 12, beamH);
    // Anillos que suben
    ctx.strokeStyle = Renderer25D.withAlpha(col, 0.6 + lit * 0.3);
    ctx.lineWidth = 1.5;
    for (let k = 0; k < 3; k++) {
      const f = ((t * (0.8 + lit * 1.2) + k / 3) % 1);
      ctx.globalAlpha = 1 - f;
      ctx.beginPath();
      ctx.ellipse(cx, y - 4 - f * beamH, (jp.w / 2 - 6) * (1 - f * 0.3), 4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Base: disco metálico con borde de neón
    ctx.fillStyle = "#1E293B";
    ctx.beginPath();
    ctx.ellipse(cx, y - 2, jp.w / 2, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = Renderer25D.withAlpha(col, 0.5 + 0.3 * Math.sin(t * 5) + lit * 0.2);
    ctx.beginPath();
    ctx.ellipse(cx, y - 3, jp.w / 2 - 10, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Flecha de dirección flotante
    const bob = Math.sin(t * 3 + jp.x) * 3;
    const ay = y - beamH - 14 + bob;
    const d = jp.dir;
    ctx.fillStyle = col;
    ctx.shadowColor = col;
    ctx.shadowBlur = Renderer25D.quality === "low" ? 0 : 10;
    ctx.beginPath();
    ctx.moveTo(cx + d * 14, ay);
    ctx.lineTo(cx - d * 8, ay - 11);
    ctx.lineTo(cx - d * 8, ay + 11);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    // Rótulo: ala de destino y sus sectores
    ctx.textAlign = "center";
    ctx.font = "900 10px 'Segoe UI', sans-serif";
    ctx.fillStyle = "#F8FAFC";
    const wrap = (jp.dir > 0 && jp.to < jp.wing) || (jp.dir < 0 && jp.to > jp.wing);
    const label = node ? node.name.toUpperCase() : `ALA ${jp.to}`;
    ctx.fillText(jp.dir < 0 ? `◀ ${label}${wrap ? " ↺" : ""}` : `${wrap ? "↺ " : ""}${label} ▶`, cx, ay - 20);
    ctx.font = "800 9px 'Segoe UI', sans-serif";
    ctx.fillStyle = col;
    if (node) ctx.fillText(node.range, cx, ay - 32);
    ctx.restore();
  }

  /* Logotipo holográfico CosmoBot en el centro del ala 1 (dos proyectores en el suelo) */
  drawHubLogo(ctx, camX) {
    const cx = 1800 - camX;
    if (cx < -520 || cx > CANVAS_WIDTH + 520) return;
    const cy = 205;
    const t = this.t;
    ctx.save();
    // Haces de los proyectores
    for (const side of [-1, 1]) {
      const px = cx + side * 300;
      const g = ctx.createLinearGradient(px, 540, cx + side * 210, cy);
      g.addColorStop(0, "rgba(0, 240, 255, 0.28)");
      g.addColorStop(1, "rgba(0, 240, 255, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(px - 8, 540);
      ctx.lineTo(cx + side * 260, cy - 70);
      ctx.lineTo(cx + side * 150, cy + 80);
      ctx.lineTo(px + 8, 540);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#1E293B";
      ctx.fillRect(px - 12, 528, 24, 12);
      ctx.fillStyle = side < 0 ? "#00F0FF" : "#FF6B00";
      ctx.fillRect(px - 8, 526, 16, 3);
    }
    // Parpadeo holográfico ocasional
    const glitch = this.egg ? this.egg.glitch : 0;
    const flicker = Math.sin(t * 23) > 0.96 || (glitch > 0 && Math.sin(t * 60) > 0) ? 0.55 : 1;
    if (glitch > 0) ctx.translate((Math.random() - 0.5) * 10 * glitch, 0);
    ctx.globalAlpha = 0.92 * flicker;
    drawCosmoLogo(ctx, cx, cy, 60, t, { glow: Renderer25D.quality !== "low" });
    ctx.restore();
  }

  /* Plataforma de aterrizaje y CosmoPad aparcada (por delante de las plataformas, detrás de CosmoBot) */
  drawWorldFront(ctx) {
    const e = this.engine;
    const pad = this.pad;
    const sx = pad.cx - e.cameraX;
    if (sx < -260 || sx > CANVAS_WIDTH + 260) return;
    const t = this.t;
    ctx.save();
    // Marcas de aterrizaje: anillo naranja y balizas cian que recorren el borde
    const topY = HUB_PAD.y;
    ctx.strokeStyle = "rgba(255, 107, 0, 0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(sx, topY + 3, 70, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
    const n = 7;
    for (let k = 0; k < n; k++) {
      const bx = HUB_PAD.x - e.cameraX + 10 + (k * (HUB_PAD.w - 20)) / (n - 1);
      const on = Math.floor(t * 6) % n === k || pad.rev > 0.5;
      ctx.fillStyle = on ? "#00F0FF" : "rgba(0, 240, 255, 0.25)";
      ctx.fillRect(bx - 3, topY + 12, 6, 3);
    }
    ctx.font = "900 10px 'Yu Gothic', 'Meiryo', sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#FF6B00";
    ctx.fillText(`${COSMO_BRAND.padKana} · COSMOPAD · BAY-01`, sx, topY + 26);
    // Sombra de la nave sobre la plataforma
    ctx.fillStyle = "rgba(2, 6, 23, 0.45)";
    ctx.beginPath();
    ctx.ellipse(sx + 6, topY + 1, 60, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // La nave, con un ligero balanceo en reposo y temblor al acelerar
    const shake = pad.rev > 0.3 ? (Math.random() - 0.5) * pad.rev * 2.4 : 0;
    ctx.translate(sx + shake, pad.cy + Math.sin(t * 1.8) * 1.2);
    ctx.scale(pad.scale, pad.scale);
    drawCosmoPad(ctx, 0, 0, { skin: getShipSkin(e.saveData), time: t, idle: true, rev: pad.rev, gear: true });
    ctx.restore();
  }

  /* Ala Neo-Tokio: haz del ascensor de luz y rótulo de la pasarela */
  drawWing2(ctx, camX) {
    const e = this.engine;
    const t = this.t;
    const el = e.platforms.find((p) => p.elevator);
    if (el) {
      const sx = el.x - camX;
      if (sx > -200 && sx < CANVAS_WIDTH + 200) {
        ctx.save();
        const g = ctx.createLinearGradient(sx, 0, sx + el.w, 0);
        g.addColorStop(0, "rgba(255, 43, 214, 0)");
        g.addColorStop(0.5, `rgba(255, 43, 214, ${0.22 + 0.08 * Math.sin(t * 4)})`);
        g.addColorStop(1, "rgba(255, 43, 214, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(sx, 120, el.w, 420);
        ctx.strokeStyle = "rgba(255, 43, 214, 0.6)";
        ctx.lineWidth = 2;
        for (let k = 0; k < 4; k++) {
          const yy = 540 - ((t * 90 + k * 105) % 420);
          ctx.beginPath();
          ctx.moveTo(sx + 10, yy);
          ctx.lineTo(sx + el.w - 10, yy);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    const deckX = 3600 - camX;
    if (deckX < CANVAS_WIDTH + 100 && deckX + 3300 > -100) {
      ctx.save();
      ctx.font = "900 20px 'Yu Gothic', 'Meiryo', sans-serif";
      ctx.fillStyle = "#FF2BD6";
      ctx.fillText("ネオ東京ウィング · S11-S20", deckX + 20, 356);
      ctx.fillStyle = "rgba(255, 43, 214, 0.35)";
      ctx.fillRect(deckX, 324, 3300, 6);
      ctx.restore();
    }
    // Alas 3-5: rótulo y franja de color a lo largo de su tramo de pasarela
    const wings = [
      { x: HUB_WING3.x, end: HUB_WING4.x, color: "#FACC15", band: "rgba(250, 204, 21, 0.35)", label: "地平線ウィング · S21-S30" },
      { x: HUB_WING4.x, end: HUB_WING5.x, color: "#A3E635", band: "rgba(163, 230, 53, 0.35)", label: "日食ウィング · S31-S40" },
      { x: HUB_WING5.x, end: this.level.worldWidth, color: "#38BDF8", band: "rgba(56, 189, 248, 0.35)", label: "創世ウィング · S41-S50" }
    ];
    for (const w of wings) {
      const wx = w.x - camX;
      const wlen = w.end - w.x;
      if (wx > CANVAS_WIDTH + 100 || wx + wlen < -100) continue;
      ctx.save();
      ctx.font = "900 20px 'Yu Gothic', 'Meiryo', sans-serif";
      ctx.fillStyle = w.color;
      ctx.fillText(w.label, wx + 20, 356);
      ctx.fillStyle = w.band;
      ctx.fillRect(wx, 324, wlen, 6);
      ctx.restore();
    }
  }

  /* Portal dorado de los créditos: arco más alto con estrellas, carrete de película y vórtice arcoíris */
  drawCreditsPortal(ctx, pt, sx, vp) {
    const locked = this.isLocked(pt.level);
    const t = this.t;
    const top = pt.y - pt.h;
    const pillar = 18;
    const lintel = 26;
    const gold = locked ? "#78716C" : "#FDE047";
    const base = locked ? "#111827" : "#3B0764";
    const cx = sx + pt.w / 2;
    const cy = top + pt.h / 2;
    const iw = pt.w - pillar * 2;
    ctx.save();
    if (Renderer25D.enabled && Renderer25D.quality !== "low") {
      const d = RENDER_25D.platformDepth * 1.6;
      Renderer25D.drawBoxVolume(ctx, sx, top, pillar, pt.h, vp, d, base, gold);
      Renderer25D.drawBoxVolume(ctx, sx + pt.w - pillar, top, pillar, pt.h, vp, d, base, gold);
      Renderer25D.drawBoxVolume(ctx, sx - 10, top - lintel, pt.w + 20, lintel, vp, d, base, gold);
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(sx + pillar, top, iw, pt.h);
    ctx.clip();
    if (locked) {
      ctx.fillStyle = "rgba(2, 6, 23, 0.94)";
      ctx.fillRect(sx + pillar, top, iw, pt.h);
      ctx.strokeStyle = `rgba(245, 158, 11, ${0.35 + (pt.denyFx > 0 ? pt.denyFx : 0)})`;
      ctx.lineWidth = 2;
      const off = (t * 26) % 18;
      for (let k = -pt.h; k < iw + pt.h; k += 18) {
        ctx.beginPath();
        ctx.moveTo(sx + pillar + k + off, top);
        ctx.lineTo(sx + pillar + k + off - pt.h, top + pt.h);
        ctx.stroke();
      }
    } else {
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, pt.h * 0.6);
      g.addColorStop(0, "#FFFFFF");
      g.addColorStop(0.3, "rgba(253, 224, 71, 0.9)");
      g.addColorStop(1, "rgba(59, 7, 100, 0.95)");
      ctx.fillStyle = g;
      ctx.fillRect(sx + pillar, top, iw, pt.h);
      for (let k = 0; k < 5; k++) {
        const r = ((t * 45 + k * 20) % 100) + 4;
        ctx.strokeStyle = `hsla(${(t * 90 + k * 50) % 360}, 95%, 70%, ${0.6 + pt.glow * 0.4})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, r * 0.5, r, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
    // Arco frontal con remaches dorados
    ctx.fillStyle = base;
    ctx.fillRect(sx, top, pillar, pt.h);
    ctx.fillRect(sx + pt.w - pillar, top, pillar, pt.h);
    ctx.fillRect(sx - 10, top - lintel, pt.w + 20, lintel);
    ctx.fillStyle = gold;
    ctx.fillRect(sx + pillar - 3, top, 3, pt.h);
    ctx.fillRect(sx + pt.w - pillar, top, 3, pt.h);
    ctx.fillRect(sx - 10, top - 3, pt.w + 20, 3);
    for (let k = 0; k < 6; k++) {
      ctx.fillRect(sx + 6, top + 12 + k * 24, 6, 6);
      ctx.fillRect(sx + pt.w - 12, top + 12 + k * 24, 6, 6);
    }
    ctx.textAlign = "center";
    ctx.font = "900 13px 'Segoe UI', sans-serif";
    ctx.fillStyle = locked ? "#94A3B8" : "#FFFFFF";
    ctx.fillText("🎬 CRÉDITOS", cx, top - lintel + 18);
    ctx.font = "900 11px 'Yu Gothic', 'Meiryo', sans-serif";
    ctx.fillStyle = gold;
    ctx.fillText("エンドロール", cx, top - lintel - 10);
    // Estrellas girando alrededor del arco
    if (!locked) {
      for (let i = 0; i < 5; i++) {
        const a = t * 1.4 + (i * Math.PI * 2) / 5;
        const x = cx + Math.cos(a) * (pt.w * 0.75);
        const y = cy - 20 + Math.sin(a) * (pt.h * 0.62);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a * 2);
        ctx.fillStyle = ["#FDE047", "#22D3EE", "#F472B6", "#A3E635", "#FB923C"][i];
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const rr = k % 2 ? 3 : 7;
          const aa = (k * Math.PI) / 5;
          ctx.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    } else {
      ctx.font = "900 9px 'Segoe UI', sans-serif";
      ctx.fillStyle = "#FCA5A5";
      ctx.fillText("LOCKED", cx, cy + 18);
      ctx.fillStyle = "#FDE68A";
      ctx.fillText(this.requirementText(pt.level), cx, cy + 30);
      ctx.font = "900 26px 'Segoe UI', sans-serif";
      ctx.fillText("🔒", cx, cy - 4);
    }
    if (pt.glow > 0.05) {
      ctx.globalAlpha = pt.glow;
      ctx.strokeStyle = locked ? "#F59E0B" : "#FDE047";
      ctx.lineWidth = 3;
      ctx.strokeRect(sx - 13, top - lintel - 3, pt.w + 26, pt.h + lintel + 3);
    }
    ctx.restore();
  }

  drawPortal(ctx, pt, sx, vp) {
    if (pt.credits) {
      this.drawCreditsPortal(ctx, pt, sx, vp);
      return;
    }
    const lv = LEVELS[pt.level];
    const locked = this.isLocked(pt.level);
    const cleared = !locked && this.isCompleted(pt.level);
    const col = locked ? "#64748B" : this.sectorColor(pt.level);
    const top = pt.y - pt.h;
    const pillar = 18;
    const lintel = 22;
    const base = locked ? "#111827" : "#1E293B";
    const d = RENDER_25D.platformDepth * 1.6;
    const t = this.t;

    ctx.save();
    // Volumen extruido del arco (pilares + dintel) hacia el punto de fuga
    if (Renderer25D.enabled && Renderer25D.quality !== "low") {
      Renderer25D.drawBoxVolume(ctx, sx, top, pillar, pt.h, vp, d, base, col);
      Renderer25D.drawBoxVolume(ctx, sx + pt.w - pillar, top, pillar, pt.h, vp, d, base, col);
      Renderer25D.drawBoxVolume(ctx, sx - 6, top - lintel, pt.w + 12, lintel, vp, d, base, col);
    }

    const cx = sx + pt.w / 2;
    const cy = top + pt.h / 2;
    const iw = pt.w - pillar * 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(sx + pillar, top, iw, pt.h);
    ctx.clip();
    if (locked) {
      // Portal apagado tras una barrera holográfica roja / ámbar
      ctx.fillStyle = "rgba(2, 6, 23, 0.94)";
      ctx.fillRect(sx + pillar, top, iw, pt.h);
      const deny = pt.denyFx > 0 ? pt.denyFx / 0.5 : 0;
      ctx.fillStyle = `rgba(239, 68, 68, ${0.12 + deny * 0.3 + Math.sin(t * 3) * 0.04})`;
      ctx.fillRect(sx + pillar, top, iw, pt.h);
      ctx.strokeStyle = `rgba(245, 158, 11, ${0.4 + deny * 0.5})`;
      ctx.lineWidth = 2;
      const off = (t * 26) % 18;
      for (let k = -pt.h; k < iw + pt.h; k += 18) {
        ctx.beginPath();
        ctx.moveTo(sx + pillar + k + off, top);
        ctx.lineTo(sx + pillar + k + off - pt.h, top + pt.h);
        ctx.stroke();
      }
      // Línea de escaneo
      const scan = top + ((t * 70) % pt.h);
      ctx.fillStyle = "rgba(252, 165, 165, 0.45)";
      ctx.fillRect(sx + pillar, scan, iw, 2);
    } else {
      // Vórtice con el color del sector
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, pt.h * 0.6);
      g.addColorStop(0, "#FFFFFF");
      g.addColorStop(0.25, Renderer25D.withAlpha(col, 0.85));
      g.addColorStop(1, "rgba(2, 6, 23, 0.9)");
      ctx.fillStyle = g;
      ctx.fillRect(sx + pillar, top, iw, pt.h);
      ctx.strokeStyle = Renderer25D.withAlpha(col, 0.55 + pt.glow * 0.4);
      ctx.lineWidth = 2;
      for (let k = 0; k < 4; k++) {
        const r = ((t * 40 + k * 22) % 88) + 6;
        ctx.beginPath();
        ctx.ellipse(cx, cy, r * 0.55, r, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Caras frontales del arco
    ctx.fillStyle = base;
    ctx.fillRect(sx, top, pillar, pt.h);
    ctx.fillRect(sx + pt.w - pillar, top, pillar, pt.h);
    ctx.fillRect(sx - 6, top - lintel, pt.w + 12, lintel);
    ctx.fillStyle = locked ? "rgba(245, 158, 11, 0.55)" : col;
    ctx.fillRect(sx + pillar - 3, top, 3, pt.h);
    ctx.fillRect(sx + pt.w - pillar, top, 3, pt.h);
    ctx.fillRect(sx - 6, top - 3, pt.w + 12, 3);

    // Placa con el número y el nombre del sector
    ctx.textAlign = "center";
    ctx.fillStyle = locked ? "#94A3B8" : "#F8FAFC";
    ctx.font = "900 13px 'Segoe UI', sans-serif";
    ctx.fillText(Progression.tag(pt.level), cx, top - lintel + 15);
    ctx.font = "800 11px 'Segoe UI', sans-serif";
    ctx.fillStyle = locked ? "#64748B" : Renderer25D.withAlpha(col, 0.95);
    ctx.fillText(lv.shortName.toUpperCase(), cx, top - lintel - 10);

    if (locked) {
      // Candado holográfico y requisito
      const ly = cy - 8;
      ctx.strokeStyle = "#F59E0B";
      ctx.fillStyle = "#F59E0B";
      ctx.shadowColor = "#EF4444";
      ctx.shadowBlur = Renderer25D.quality === "low" ? 0 : 12;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, ly - 8, 11, Math.PI, Math.PI * 2);
      ctx.stroke();
      drawRoundedRect(ctx, cx - 16, ly - 8, 32, 26, 5);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#0F172A";
      ctx.beginPath();
      ctx.arc(cx, ly + 3, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - 1.5, ly + 4, 3, 8);
      ctx.font = "900 9px 'Segoe UI', sans-serif";
      ctx.fillStyle = "#FCA5A5";
      ctx.fillText("LOCKED", cx, ly + 38);
      ctx.fillStyle = "#FDE68A";
      ctx.fillText(this.requirementText(pt.level), cx, ly + 50);
    } else if (lv.hardware && lv.hardware.length) {
      // Piezas de Hardware del sector (iluminadas las recogidas)
      const owned = (this.engine.saveData.hardware && this.engine.saveData.hardware[String(lv.id)]) || [];
      lv.hardware.forEach((hw, k) => {
        drawHardwareIcon(ctx, hw.type, cx + (k - 1) * 26, top - lintel - 32, 18, owned.includes(hw.type) ? 1 : 0.22);
      });
      if (cleared) {
        ctx.font = "800 9px 'Segoe UI', sans-serif";
        ctx.fillStyle = "#FDE68A";
        ctx.fillText(`HW ${owned.length}/${lv.hardware.length}`, cx, top - lintel - 48);
      }
    }

    // Sector completado: marca ✓ y rótulo CLEARED
    if (cleared) {
      ctx.fillStyle = "#22C55E";
      ctx.beginPath();
      ctx.arc(sx + pt.w - 4, top - lintel + 2, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(sx + pt.w - 9, top - lintel + 2);
      ctx.lineTo(sx + pt.w - 5, top - lintel + 6);
      ctx.lineTo(sx + pt.w + 2, top - lintel - 3);
      ctx.stroke();
      drawRoundedRect(ctx, cx - 34, top + 8, 68, 17, 5);
      ctx.fillStyle = "rgba(20, 83, 45, 0.9)";
      ctx.fill();
      ctx.strokeStyle = "#22C55E";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = "#BBF7D0";
      ctx.font = "900 10px 'Segoe UI', sans-serif";
      ctx.fillText("✓ CLEARED", cx, top + 20);

      // Récord del sector: rango y mejor tiempo
      const rec = Records.get(this.engine.saveData, lv);
      if (rec && rec.time) {
        drawRoundedRect(ctx, cx - 44, top + 30, 88, 30, 6);
        ctx.fillStyle = "rgba(2, 6, 23, 0.85)";
        ctx.fill();
        ctx.strokeStyle = RANK_COLORS[rec.rank] || "#CBD5E1";
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.font = "900 17px 'Segoe UI', sans-serif";
        ctx.fillStyle = RANK_COLORS[rec.rank] || "#CBD5E1";
        ctx.fillText(rec.rank || "-", cx - 28, top + 52);
        ctx.font = "800 10px 'Segoe UI', sans-serif";
        ctx.fillStyle = "#E2E8F0";
        ctx.fillText(formatTime(rec.time), cx + 10, top + 43);
        ctx.fillStyle = "#94A3B8";
        ctx.font = "700 8px 'Segoe UI', sans-serif";
        ctx.fillText(rec.noHit ? "SIN DAÑO ✓" : `×${rec.clears}`, cx + 10, top + 55);
      }
    }

    // Resalte cuando CosmoBot está delante
    if (pt.glow > 0.05) {
      ctx.globalAlpha = pt.glow;
      ctx.strokeStyle = locked ? "#F59E0B" : col;
      ctx.lineWidth = 3;
      ctx.strokeRect(sx - 9, top - lintel - 3, pt.w + 18, pt.h + lintel + 3);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  drawTerminal(ctx, sx, vp) {
    const tm = this.terminal;
    if (sx + tm.w < -60 || sx > CANVAS_WIDTH + 60) return;
    const top = tm.y - tm.h;
    ctx.save();
    if (Renderer25D.enabled && Renderer25D.quality !== "low") {
      Renderer25D.drawBoxVolume(ctx, sx, top, tm.w, tm.h, vp, RENDER_25D.platformDepth * 1.4, "#334155", "#FACC15");
    }
    ctx.fillStyle = "#1E293B";
    drawRoundedRect(ctx, sx, top, tm.w, tm.h, 8);
    ctx.fill();
    ctx.fillStyle = "#020617";
    ctx.fillRect(sx + 10, top + 10, tm.w - 20, 40);
    ctx.fillStyle = "#FACC15";
    ctx.font = "900 12px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("ARMERÍA", sx + tm.w / 2, top + 28);
    ctx.fillStyle = `rgba(250, 204, 21, ${0.4 + Math.sin(this.t * 4) * 0.3})`;
    ctx.fillText("◈ " + this.engine.saveData.dataBits, sx + tm.w / 2, top + 44);
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = ["#F43F5E", "#22C55E", "#38BDF8"][k];
      ctx.fillRect(sx + 18 + k * 22, top + 62, 14, 8);
    }
    if (this.nearTerminal) {
      ctx.strokeStyle = "#FACC15";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(sx - 4, top - 4, tm.w + 8, tm.h + 4);
    }
    ctx.restore();
  }

  drawHUD(ctx) {
    const e = this.engine;
    const total = totalHardware();
    const campaign = CAMPAIGN_LENGTH();
    const done = LEVELS.slice(0, campaign).filter((lv, i) => Progression.isCompleted(e.saveData, i)).length;
    const x = CANVAS_WIDTH / 2 - 230;
    const y = 70;
    drawModePanel(ctx, x, y, 460, 34, "rgba(0, 240, 255, 0.45)");
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "800 12px 'Segoe UI', sans-serif";
    ctx.fillStyle = "#E2E8F0";
    const maxTag = Progression.tag(Progression.sync(e.saveData));
    ctx.fillText(`HUB ORBITAL · Completados ${done}/${campaign} · Abierto hasta ${maxTag} · Hardware ${countHardware(e.saveData)}/${total}`, CANVAS_WIDTH / 2, y + 21);
    if (MasterKey.isActive()) {
      // Aviso del código maestro (todo abierto; se vuelve a bloquear en Ajustes → Partida)
      drawModePanel(ctx, CANVAS_WIDTH / 2 - 150, y + 40, 300, 24, "#FACC15");
      ctx.font = "900 11px 'Segoe UI', sans-serif";
      ctx.fillStyle = `rgba(253, 224, 71, ${0.75 + Math.sin(this.t * 4) * 0.25})`;
      ctx.fillText("🔓 MODO MAESTRO · TODOS LOS PORTALES ABIERTOS", CANVAS_WIDTH / 2, y + 56);
    }

    const touch = e.touchMode;
    const key = touch ? "BOTÓN ⏎" : "E";
    let prompt = null;
    let color = "#FACC15";
    if (this.nearJump) {
      const node = this.jumpNode(this.nearJump.to);
      const name = node ? `ALA ${node.name.toUpperCase()} · ${node.range}` : `ALA ${this.nearJump.to}`;
      prompt = `${touch ? "BOTÓN " + (this.nearJump.dir < 0 ? "◀" : "▶") : "E"}  SALTAR A ${name}`;
      color = node ? node.color : "#00F0FF";
    } else if (this.near && this.near.credits) {
      if (this.isLocked(this.near.level)) {
        prompt = `🔒 CRÉDITOS FINALES · LOCKED // ${this.requirementText(this.near.level)}`;
        color = "#F59E0B";
      } else {
        prompt = `${key}  VER LOS CRÉDITOS FINALES 🎬`;
        color = "#FDE047";
      }
    } else if (this.near) {
      const lv = LEVELS[this.near.level];
      const tag = Progression.tag(this.near.level);
      if (this.isLocked(this.near.level)) {
        prompt = `🔒 ${tag} ${lv.shortName} · LOCKED // ${this.requirementText(this.near.level)}`;
        color = "#F59E0B";
      } else {
        prompt = `${key}  ENTRAR · ${tag} ${lv.shortName}${this.isCompleted(this.near.level) ? " · CLEARED ✓" : ""}`;
        color = this.sectorColor(this.near.level);
      }
    } else if (this.nearTerminal) {
      prompt = `${touch ? "BOTÓN ⚙" : "E"}  ABRIR ARMERÍA`;
    }
    if (prompt) {
      const w = Math.max(260, prompt.length * 8.5);
      const py = CANVAS_HEIGHT - 70;
      drawModePanel(ctx, CANVAS_WIDTH / 2 - w / 2, py, w, 36, color);
      ctx.font = "900 15px 'Segoe UI', sans-serif";
      ctx.fillStyle = "#F8FAFC";
      ctx.fillText(prompt, CANVAS_WIDTH / 2, py + 24);
    }

    // Aviso de portal bloqueado
    const m = this.lockMsg;
    if (m) {
      const a = clamp(m.timer / 0.3, 0, 1);
      const shake = m.timer > 1.5 ? Math.sin(m.timer * 80) * 4 : 0;
      ctx.globalAlpha = a;
      const w = 470;
      const py = CANVAS_HEIGHT / 2 - 70;
      drawRoundedRect(ctx, CANVAS_WIDTH / 2 - w / 2 + shake, py, w, 64, 12);
      ctx.fillStyle = "rgba(69, 10, 10, 0.92)";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#F59E0B";
      ctx.stroke();
      ctx.font = "900 20px 'Segoe UI', sans-serif";
      ctx.fillStyle = "#FDE68A";
      ctx.fillText(`🔒 ${m.text}`, CANVAS_WIDTH / 2 + shake, py + 29);
      ctx.font = "800 12px 'Segoe UI', sans-serif";
      ctx.fillStyle = "#FCA5A5";
      ctx.fillText(m.sub, CANVAS_WIDTH / 2 + shake, py + 50);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  energyLabel() {
    return this.engine.touchMode ? "HUB · BOTÓN CONTEXTUAL PARA INTERACTUAR" : "HUB · E PARA INTERACTUAR";
  }
}
