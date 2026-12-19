"use strict";
/* Créditos finales jugables (nivel en js/levels/credits.js).
   · CosmoBot se maneja con normalidad; no hay enemigos ni daño ni caídas mortales.
   · Cada estación (título, autor, dedicatoria, reparto, tu viaje, gracias, FIN) se anima al
     entrar en pantalla: letras que caen con rebote, ondas arcoíris, contadores que suben...
   · Fondo propio: cielo synthwave, sol a franjas, aurora, ciudad lejana, estrellas fugaces y la
     CosmoPad cruzando el cielo. Confeti continuo y fuegos artificiales automáticos.
   · E / botón contextual: lanza un fuego artificial desde CosmoBot (o vuelve al Hub en el portal).
   · Orbes musicales: al tocarlos o dispararles suenan notas en escala ascendente. */

const CREDITS_CAST = [
  { pad: true, name: "COSMOPAD", role: "La nave más rápida del circuito" },
  { type: "crawler-01", name: "CRAWLER-01", role: "Patrulla incansable" },
  { type: "hover-eye", name: "HOVER-EYE", role: "Siempre vigilando", fly: true, cfg: { ampY: 0 } },
  { type: "turret-x", name: "TURRET-X", role: "Puntería... mejorable" },
  { type: "kamikaze-circuit", name: "CIRCUITO KAMIKAZE", role: "Sin frenos" },
  { type: "prism-turret", name: "TORRETA PRISMA", role: "Rayos de colores" },
  { type: "pylon-battery", name: "PILA PILÓN", role: "Alto voltaje" },
  { type: "glitch-mimic", name: "GLITCH MÍMICO", role: "¿Seguro que era una pieza?" },
  { type: "spark-hopper", name: "SALTACHISPAS", role: "Nunca se cansa" },
  { type: "bomb-kite", name: "COMETA BOMBARDERA", role: "Vuela con el viento", fly: true },
  { type: "shield-beetle", name: "ESCARABAJO ESCUDO", role: "Ojo con su espalda" },
  { type: "nova-orb", name: "ORBE NOVA", role: "Estrella de 8 puntas", fly: true },
  { overlord: true, name: "OVERLORD GLITCH", role: "El villano (ya reformado)" }
];

const CREDITS_KIDS = [
  { name: "ALEC", skin: "standard", color: "#22D3EE" },
  { name: "KENZO", skin: "solar", color: "#FB923C" },
  { name: "LUKA", skin: "sakura", color: "#F472B6" }
];

const CREDITS_FONT = "'Segoe UI', 'Yu Gothic', 'Meiryo', sans-serif";

class CreditsMode extends LevelModeBase {
  constructor(engine, level) {
    super(engine, level);
    this.noIntroBeam = true;
    this.noIntroSplash = true;
    this.noLighting = true;
    this.t = 0;
    this.rockets = [];
    this.rocketTimer = 1.2;
    this.launchCd = 0;
    this.finSeen = false;
    this.nearPortal = false;
    this.leaving = false;
    this.shooting = [];
    this.padFly = { x: -400, timer: 4 };
    const ST = CREDITS_STATIONS;
    this.cards = [
      { id: "title", x: ST.title },
      { id: "author", x: ST.author },
      { id: "dedication", x: ST.dedication },
      { id: "castHead", x: ST.cast - 60 },
      { id: "journey", x: ST.journey },
      { id: "thanks", x: ST.thanks },
      { id: "fin", x: ST.fin }
    ].map((c) => ({ ...c, reveal: 0, started: false }));
    this.orbs = (level.orbs || []).map((o, i) => ({ ...o, phase: i * 0.7, popped: 0, hue: (i * 37) % 360 }));
    // Reparto: instancias de los enemigos (solo se dibujan)
    this.cast = CREDITS_CAST.map((m, i) => {
      const member = { ...m, x: ST.cast + 180 + i * CREDITS_CAST_GAP, en: null, reveal: 0 };
      if (m.type && typeof createEnemyFromConfig === "function") {
        try {
          member.en = createEnemyFromConfig(Object.assign({ type: m.type, x: 0, y: 0 }, m.cfg || {}));
          member.en.engine = engine;
          member.en.platforms = engine.platforms;
        } catch (_) {
          member.en = null;
        }
      }
      return member;
    });
    // Los tres mini CosmoBots de la dedicatoria
    this.kids = CREDITS_KIDS.map((k, i) => {
      let bot = null;
      try {
        bot = new CosmoBotPlayer({ x: 0, y: 0 }, { skinId: k.skin });
        bot.grounded = true;
      } catch (_) {
        bot = null;
      }
      return { ...k, x: ST.dedication + (i - 1) * 260, bot, hop: 0, vy: 0, heartCd: 0 };
    });
    // Confeti en coordenadas de pantalla
    this.confetti = [];
    for (let i = 0; i < 70; i++) this.confetti.push(this.newConfetti(true));
    // Estadísticas de la partida (se congelan al entrar)
    this.journey = this.buildJourney(engine.saveData);
  }

  /* ---------- Datos ---------- */
  buildJourney(save) {
    const campaign = CAMPAIGN_LENGTH();
    const done = LEVELS.slice(0, campaign).filter((lv, i) => Progression.isCompleted(save, i)).length;
    const recs = save.records || {};
    const sRanks = Object.values(recs).filter((r) => r && r.rank === "S").length;
    const st = save.stats || {};
    return [
      { label: "Sectores completados", value: done, suffix: ` / ${campaign}`, color: "#22D3EE" },
      { label: "Piezas de hardware", value: countHardware(save), suffix: ` / ${totalHardware()}`, color: "#FACC15" },
      { label: "Holo-Puzles", value: typeof Puzzles !== "undefined" ? Puzzles.completedCount(save) : 0, suffix: ` / ${typeof PUZZLES !== "undefined" ? PUZZLES.length : 0}`, color: "#F472B6" },
      { label: "Rangos S", value: sRanks, suffix: "", color: "#FDE047" },
      { label: "Logros", value: typeof Achievements !== "undefined" ? Achievements.count(save) : 0, suffix: ` / ${typeof ACHIEVEMENTS !== "undefined" ? ACHIEVEMENTS.length : 0}`, color: "#A3E635" },
      { label: "Enemigos derrotados", value: Math.floor(st.kills || 0), suffix: "", color: "#FB7185" },
      { label: "Data-Bits ganados", value: Math.floor(st.bits || 0), suffix: " ◈", color: "#38BDF8" },
      { label: "Tiempo de juego", value: Math.round((st.playTime || 0) / 60), suffix: " min", color: "#C084FC" }
    ];
  }

  newConfetti(anywhere) {
    return {
      x: Math.random() * CANVAS_WIDTH,
      y: anywhere ? Math.random() * CANVAS_HEIGHT : -10 - Math.random() * 40,
      vy: 35 + Math.random() * 60,
      vx: (Math.random() - 0.5) * 30,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 6,
      w: 4 + Math.random() * 5,
      h: 2 + Math.random() * 3,
      hue: Math.floor(Math.random() * 360),
      sway: Math.random() * Math.PI * 2
    };
  }

  /* ---------- Reglas del nivel ---------- */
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

  contextAction() {
    if (this.leaving) return null;
    if (this.nearPortal) return { label: "VOLVER AL HUB", icon: "⏎" };
    return { label: "FUEGOS", icon: "🎆" };
  }

  energyLabel() {
    return this.engine.touchMode ? "CRÉDITOS · BOTÓN 🎆 FUEGOS ARTIFICIALES" : "CRÉDITOS · E FUEGOS ARTIFICIALES";
  }

  onAbility() {
    const e = this.engine;
    if (this.leaving) return;
    if (this.nearPortal) {
      this.leaving = true;
      e.sound.playTeleportIn();
      e.particles.emitRing(CREDITS_STATIONS.portal + 62, 460, 140, "#FDE047", 0.5);
      e.enterHub("iris");
      return;
    }
    if (this.launchCd > 0) return;
    this.launchCd = 0.3;
    const p = e.player;
    this.launchRocket(p.x + p.w / 2, p.y, 90 + Math.random() * 120, true);
  }

  launchRocket(x, y, apexY, loud) {
    const hues = [50, 190, 320, 140, 20, 270];
    this.rockets.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 60,
      vy: -520 - Math.random() * 140,
      apex: apexY,
      hue: hues[Math.floor(Math.random() * hues.length)],
      loud,
      shape: Math.random() < 0.25 ? "heart" : Math.random() < 0.5 ? "ring" : "burst"
    });
    if (loud) this.engine.sound.playLaunch();
  }

  burst(r) {
    const e = this.engine;
    const col = `hsl(${r.hue}, 95%, 62%)`;
    const col2 = `hsl(${(r.hue + 40) % 360}, 95%, 75%)`;
    if (r.shape === "heart") {
      // Corazón de chispas (por la dedicatoria)
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        const hx = 16 * Math.pow(Math.sin(a), 3);
        const hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
        const ang = Math.atan2(hy, hx);
        const sp = Math.hypot(hx, hy) * 9;
        e.particles.emit(r.x, r.y, 1, { color: i % 2 ? "#F472B6" : "#FB7185", speedMin: sp, speedMax: sp, angleMin: ang, angleMax: ang, gravity: 40, sizeMin: 2.5, sizeMax: 3.5, lifeMin: 1.1, lifeMax: 1.4 });
      }
    } else {
      const n = r.shape === "ring" ? 40 : 56;
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2;
        const sp = r.shape === "ring" ? 190 : 70 + Math.random() * 200;
        e.particles.emit(r.x, r.y, 1, { color: i % 3 ? col : col2, speedMin: sp, speedMax: sp * 1.08, angleMin: ang, angleMax: ang, gravity: 90, sizeMin: 2, sizeMax: 3.6, lifeMin: 0.9, lifeMax: 1.5 });
      }
    }
    e.particles.emitRing(r.x, r.y, 70, col, 0.35);
    if (r.loud) e.sound.playEnemyDestroy();
  }

  /* ---------- Actualización ---------- */
  preUpdate(dt) {
    const e = this.engine;
    const p = e.player;
    this.t += dt;
    p.lives = Math.max(p.lives, 1);
    if (this.launchCd > 0) this.launchCd -= dt;
    const camX = e.cameraX;
    const pcx = p.x + p.w / 2;

    // Estaciones: empiezan a animarse al entrar en pantalla
    for (const c of this.cards) {
      const sx = c.x - camX;
      if (!c.started && sx > -250 && sx < CANVAS_WIDTH + 150) c.started = true;
      if (c.started) c.reveal += dt;
    }
    for (const m of this.cast) {
      const sx = m.x - camX;
      if (m.reveal > 0 || (sx > -100 && sx < CANVAS_WIDTH - 60)) m.reveal += dt;
    }

    // Primer paso por el FIN: estadística y logro
    if (!this.finSeen && pcx > CREDITS_STATIONS.fin) {
      this.finSeen = true;
      const save = e.saveData;
      save.stats.credits = (save.stats.credits || 0) + 1;
      SaveManager.save(save);
      if (typeof Achievements !== "undefined") Achievements.check(e);
      e.fx.popup(pcx, p.y - 80, "おめでとう!", { sub: "¡ENHORABUENA!", color: "#FDE047", size: 30, life: 1.6 });
      for (let k = 0; k < 5; k++) this.launchRocket(camX + 150 + k * 200, 560, 80 + Math.random() * 120, k === 2);
    }

    // Portal de vuelta
    const ptx = CREDITS_STATIONS.portal;
    this.nearPortal = pcx > ptx - 10 && pcx < ptx + 134;

    // Mini CosmoBots: saltan de alegría cuando CosmoBot se acerca
    for (const k of this.kids) {
      const near = Math.abs(pcx - k.x) < 420;
      if (k.hop <= 0 && k.vy === 0 && near && Math.random() < dt * 2.2) k.vy = -340 - Math.random() * 120;
      if (k.vy !== 0 || k.hop > 0) {
        k.vy += 1300 * dt;
        k.hop -= k.vy * dt;
        if (k.hop <= 0) {
          k.hop = 0;
          k.vy = 0;
        }
      }
      if (k.bot) {
        k.bot.grounded = k.hop <= 0;
        k.bot.facing = pcx < k.x ? -1 : 1;
        k.bot.idleTime = this.t;
      }
      k.heartCd -= dt;
      if (near && k.heartCd <= 0) {
        k.heartCd = 0.35 + Math.random() * 0.3;
        e.addFloatText(k.x + (Math.random() - 0.5) * 50, 430 - k.hop, "♥", k.color);
      }
    }

    // Orbes musicales (al tocarlos o al dispararles)
    for (const o of this.orbs) {
      if (o.popped > 0) {
        o.popped -= dt;
        continue;
      }
      const oy = o.y + Math.sin(this.t * 2.4 + o.phase) * 6;
      let hit = pcx > o.x - 26 && pcx < o.x + 26 && p.y < oy + 18 && p.y + p.h > oy - 18;
      if (!hit) {
        for (const pr of e.projectiles) {
          if (pr.x + (pr.w || 8) > o.x - 16 && pr.x < o.x + 16 && pr.y + (pr.h || 8) > oy - 16 && pr.y < oy + 16) {
            hit = true;
            break;
          }
        }
      }
      if (hit) {
        o.popped = 6;
        e.sound.playPentatonicPickup();
        e.particles.emit(o.x, oy, 14, { color: `hsl(${o.hue}, 95%, 65%)`, speedMin: 60, speedMax: 200, gravity: 120, lifeMin: 0.4, lifeMax: 0.8 });
        e.particles.emitRing(o.x, oy, 40, `hsl(${o.hue}, 95%, 70%)`, 0.25);
      }
    }

    // Fuegos artificiales automáticos (más seguidos en el tramo final)
    const finale = pcx > CREDITS_STATIONS.thanks - 600;
    this.rocketTimer -= dt;
    if (this.rocketTimer <= 0) {
      this.rocketTimer = finale ? 0.45 + Math.random() * 0.5 : 1.3 + Math.random() * 1.4;
      this.launchRocket(camX + 80 + Math.random() * (CANVAS_WIDTH - 160), 600, 70 + Math.random() * 170, false);
    }
    for (const r of this.rockets) {
      r.vy += 260 * dt;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      if (Math.random() < 0.8) {
        e.particles.emit(r.x, r.y + 6, 1, { color: `hsl(${r.hue}, 90%, 70%)`, speedMin: 10, speedMax: 40, angleMin: Math.PI * 0.4, angleMax: Math.PI * 0.6, gravity: 60, lifeMin: 0.2, lifeMax: 0.45, sizeMin: 1.5, sizeMax: 2.5 });
      }
      if (r.y <= r.apex || r.vy >= -40) {
        r.dead = true;
        this.burst(r);
      }
    }
    this.rockets = this.rockets.filter((r) => !r.dead);

    // Confeti
    for (const c of this.confetti) {
      c.y += c.vy * dt;
      c.x += (c.vx + Math.sin(this.t * 2 + c.sway) * 20) * dt;
      c.rot += c.vr * dt;
      if (c.y > CANVAS_HEIGHT + 10) Object.assign(c, this.newConfetti(false));
      if (c.x < -10) c.x += CANVAS_WIDTH + 20;
      if (c.x > CANVAS_WIDTH + 10) c.x -= CANVAS_WIDTH + 20;
    }

    // Estrellas fugaces y CosmoPad cruzando el cielo
    if (Math.random() < dt * 0.6) this.shooting.push({ x: Math.random() * CANVAS_WIDTH, y: Math.random() * 180, life: 0.9 });
    for (const s of this.shooting) {
      s.x += 520 * dt;
      s.y += 180 * dt;
      s.life -= dt;
    }
    this.shooting = this.shooting.filter((s) => s.life > 0);
    const pf = this.padFly;
    if (pf.x > CANVAS_WIDTH + 300) {
      pf.timer -= dt;
      if (pf.timer <= 0) {
        pf.x = -300;
        pf.timer = 9 + Math.random() * 6;
      }
    } else {
      pf.x += 260 * dt;
    }
  }

  addLights() {}

  /* ---------- Fondo ---------- */
  drawBackground(ctx) {
    const e = this.engine;
    const camX = e.cameraX;
    const t = this.t;
    const W = CANVAS_WIDTH;
    const H = CANVAS_HEIGHT;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#050314");
    g.addColorStop(0.45, "#2E1065");
    g.addColorStop(0.75, "#831843");
    g.addColorStop(1, "#F97316");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Estrellas en dos capas con parpadeo
    for (let layer = 0; layer < 2; layer++) {
      const par = layer ? 0.12 : 0.04;
      const span = W + 200;
      for (let i = 0; i < 70; i++) {
        const sx = ((((i * 977 + layer * 311) % span) - camX * par) % span + span) % span - 100;
        const sy = (i * 571 + layer * 97) % 330;
        const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * (1 + (i % 5) * 0.4) + i));
        ctx.globalAlpha = tw * (layer ? 0.9 : 0.6);
        ctx.fillStyle = i % 9 === 0 ? "#FDE047" : "#FFFFFF";
        const sz = layer ? 2 : 1.3;
        ctx.fillRect(sx, sy, sz, sz);
      }
    }
    ctx.globalAlpha = 1;

    // Aurora ondulante
    for (let b = 0; b < 3; b++) {
      ctx.fillStyle = ["rgba(74, 222, 128, 0.12)", "rgba(56, 189, 248, 0.1)", "rgba(244, 114, 182, 0.1)"][b];
      ctx.beginPath();
      const base = 120 + b * 40;
      ctx.moveTo(0, base);
      for (let x = 0; x <= W; x += 40) ctx.lineTo(x, base + Math.sin(x * 0.006 + t * 0.6 + b * 1.7 - camX * 0.0008) * 30);
      for (let x = W; x >= 0; x -= 40) ctx.lineTo(x, base - 70 + Math.sin(x * 0.005 + t * 0.4 + b) * 24);
      ctx.closePath();
      ctx.fill();
    }

    // Estrellas fugaces
    ctx.strokeStyle = "rgba(255, 255, 255, 0.8)";
    ctx.lineWidth = 2;
    for (const s of this.shooting) {
      ctx.globalAlpha = clamp(s.life / 0.9, 0, 1);
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - 60, s.y - 21);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Sol synthwave a franjas (paralaje muy lento)
    const sunX = W * 0.62 - ((camX * 0.03) % (W * 1.4));
    const sunY = 420;
    const R = 150;
    ctx.save();
    ctx.shadowColor = "#F97316";
    ctx.shadowBlur = Renderer25D.quality === "low" ? 0 : 50;
    ctx.beginPath();
    ctx.arc(sunX, sunY, R, Math.PI, 0);
    ctx.closePath();
    const sg = ctx.createLinearGradient(0, sunY - R, 0, sunY);
    sg.addColorStop(0, "#FDE047");
    sg.addColorStop(1, "#F43F5E");
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#831843";
    for (let i = 0; i < 6; i++) {
      const yy = sunY - 70 + i * 13 + ((t * 8) % 13);
      ctx.fillRect(sunX - R, yy, R * 2, 2 + i * 0.9);
    }

    // Ciudad lejana con ventanas que parpadean
    const span = 1800;
    for (let k = 0; k < 60; k++) {
      const bw = 40 + ((k * 37) % 50);
      const bh = 60 + ((k * 53) % 130);
      const bx = ((k * 61 + (k % 7) * 23) % span) * 1 - ((camX * 0.25) % span);
      for (const off of [0, span]) {
        const x = bx + off - 100;
        if (x > W + 60 || x + bw < -60) continue;
        ctx.fillStyle = "#1E0B3B";
        ctx.fillRect(x, 540 - bh, bw, bh);
        for (let wy = 540 - bh + 8; wy < 530; wy += 12) {
          for (let wx = x + 6; wx < x + bw - 6; wx += 10) {
            const on = Math.sin(wx * 12.9 + wy * 78.2 + Math.floor(t * 0.7 + k) * 3.1) > 0.35;
            if (on) {
              ctx.fillStyle = (wx + wy) % 3 ? "rgba(253, 224, 71, 0.55)" : "rgba(34, 211, 238, 0.5)";
              ctx.fillRect(wx, wy, 4, 5);
            }
          }
        }
      }
    }

    // CosmoPad cruzando el cielo con estela
    const pf = this.padFly;
    if (pf.x > -300 && pf.x < W + 300 && typeof drawCosmoPad === "function") {
      const py = 70 + Math.sin(t * 1.5) * 14;
      const tg = ctx.createLinearGradient(pf.x - 220, 0, pf.x - 30, 0);
      tg.addColorStop(0, "rgba(0, 240, 255, 0)");
      tg.addColorStop(1, "rgba(0, 240, 255, 0.55)");
      ctx.fillStyle = tg;
      ctx.fillRect(pf.x - 220, py - 3, 190, 6);
      try {
        ctx.save();
        ctx.translate(pf.x, py);
        ctx.scale(0.8, 0.8);
        drawCosmoPad(ctx, 0, 0, { skin: getShipSkin(e.saveData), time: t, boost: true });
        ctx.restore();
      } catch (_) {
        ctx.restore();
      }
    }
    return true;
  }

  /* ---------- Texto animado ---------- */
  /* Letras que caen con rebote y luego ondulan. reveal: segundos desde que empezó la estación */
  animText(ctx, text, cx, y, size, reveal, opts = {}) {
    const stagger = opts.stagger !== undefined ? opts.stagger : 0.045;
    const delay = opts.delay || 0;
    ctx.save();
    ctx.font = `${opts.weight || 900} ${size}px ${CREDITS_FONT}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    const chars = [...text];
    const widths = chars.map((ch) => ctx.measureText(ch).width + (opts.spacing || 0));
    const total = widths.reduce((a, b) => a + b, 0);
    let x = cx - total / 2;
    const glow = Renderer25D.quality !== "low" && opts.glow !== false;
    chars.forEach((ch, i) => {
      const p = clamp((reveal - delay - i * stagger) / 0.45, 0, 1);
      const w = widths[i];
      if (p > 0 && ch !== " ") {
        const k = 1.70158;
        const q = p - 1;
        const eb = 1 + (k + 1) * q * q * q + k * q * q; // easeOutBack
        const wave = opts.wave ? Math.sin(this.t * 3 + i * 0.45) * opts.wave : 0;
        const dy = (1 - eb) * -80 + wave;
        const col = opts.rainbow ? `hsl(${(this.t * 90 + i * 22) % 360}, 95%, 66%)` : opts.color || "#F8FAFC";
        ctx.save();
        ctx.globalAlpha = p;
        ctx.translate(x + w / 2, y + dy);
        const sc = 0.3 + 0.7 * Math.min(1.2, eb);
        ctx.scale(sc, sc);
        if (glow) {
          ctx.shadowColor = col;
          ctx.shadowBlur = size * 0.45;
        }
        ctx.fillStyle = col;
        ctx.textAlign = "center";
        ctx.fillText(ch, 0, 0);
        if (opts.core !== false) {
          ctx.shadowBlur = 0;
          ctx.globalAlpha = p * 0.55;
          ctx.fillStyle = "#FFFFFF";
          ctx.fillText(ch, 0, 0);
        }
        ctx.restore();
      }
      x += w;
    });
    ctx.restore();
  }

  /* Texto que aparece con fundido y subida suave */
  fadeText(ctx, text, cx, y, size, reveal, delay, color, weight = 700) {
    const p = clamp((reveal - delay) / 0.6, 0, 1);
    if (p <= 0) return;
    ctx.save();
    ctx.globalAlpha = p;
    ctx.font = `${weight} ${size}px ${CREDITS_FONT}`;
    ctx.textAlign = "center";
    ctx.fillStyle = color;
    ctx.fillText(text, cx, y + (1 - p) * 16);
    ctx.restore();
  }

  /* ---------- Mundo ---------- */
  drawWorldBack(ctx) {
    const camX = this.engine.cameraX;
    for (const c of this.cards) {
      const sx = c.x - camX;
      if (sx < -700 || sx > CANVAS_WIDTH + 700 || !c.started) continue;
      const fn = this[`draw_${c.id}`];
      if (fn) fn.call(this, ctx, sx, c.reveal);
    }
    this.drawCast(ctx, camX);
    this.drawKids(ctx, camX);
    this.drawOrbs(ctx, camX);
    this.drawPortal(ctx, CREDITS_STATIONS.portal - camX);
  }

  draw_title(ctx, sx, r) {
    const a = clamp(r / 0.8, 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    if (typeof drawCosmoLogo === "function") {
      try {
        drawCosmoLogo(ctx, sx, 150 + (1 - a) * -40, 58, this.t, { glow: Renderer25D.quality !== "low" });
      } catch (_) { /* opcional */ }
    }
    ctx.restore();
    this.animText(ctx, "エンドロール", sx, 270, 26, r, { delay: 0.6, color: "#FDE047", wave: 2 });
    this.animText(ctx, "CRÉDITOS FINALES", sx, 318, 40, r, { delay: 0.9, rainbow: true, wave: 3 });
    this.fadeText(ctx, "Recorre los créditos a tu ritmo  →", sx, 362, 16, r, 1.8, "#E9D5FF");
    this.fadeText(ctx, this.engine.touchMode ? "Botón 🎆: fuegos artificiales · toca los orbes para hacer música" : "E: fuegos artificiales · toca o dispara a los orbes para hacer música", sx, 388, 13, r, 2.2, "#C4B5FD", 600);
  }

  draw_author(ctx, sx, r) {
    // Rayos giratorios detrás del nombre
    ctx.save();
    ctx.globalAlpha = clamp(r / 1.2, 0, 1) * 0.5;
    ctx.translate(sx, 200);
    ctx.rotate(this.t * 0.25);
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      ctx.fillStyle = i % 2 ? "rgba(253, 224, 71, 0.18)" : "rgba(244, 114, 182, 0.14)";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(420, -40);
      ctx.lineTo(420, 40);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    this.animText(ctx, "UN JUEGO DE", sx, 130, 20, r, { color: "#C4B5FD", stagger: 0.03 });
    this.animText(ctx, "CARLOS MARTÍNEZ GARCÍA", sx, 205, 50, r, { delay: 0.5, color: "#FDE047", wave: 4, stagger: 0.06 });
    this.fadeText(ctx, "Idea · Diseño · Niveles · Arte · Música · Dirección", sx, 255, 18, r, 2.2, "#F5D0FE");
    this.fadeText(ctx, "カルロス · ゲームクリエイター", sx, 285, 15, r, 2.6, "#FDA4AF", 800);
    // Estrellas orbitando
    if (r > 1.5) {
      for (let i = 0; i < 6; i++) {
        const ang = this.t * 1.2 + (i * Math.PI) / 3;
        const x = sx + Math.cos(ang) * 330;
        const y = 190 + Math.sin(ang) * 60;
        ctx.save();
        ctx.fillStyle = ["#FDE047", "#22D3EE", "#F472B6"][i % 3];
        ctx.translate(x, y);
        ctx.rotate(ang * 2);
        this.star(ctx, 9);
        ctx.restore();
      }
    }
  }

  star(ctx, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? r * 0.45 : r;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
  }

  heart(ctx, x, y, s, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.bezierCurveTo(-14, -4, -8, -16, 0, -8);
    ctx.bezierCurveTo(8, -16, 14, -4, 0, 6);
    ctx.fill();
    ctx.restore();
  }

  draw_dedication(ctx, sx, r) {
    // Corazones que suben
    for (let i = 0; i < 14; i++) {
      const life = (this.t * 0.35 + i * 0.137) % 1;
      const x = sx + Math.sin(i * 7.3) * 420 + Math.sin(this.t * 1.5 + i) * 14;
      const y = 520 - life * 470;
      ctx.globalAlpha = Math.sin(life * Math.PI) * 0.7 * clamp(r, 0, 1);
      this.heart(ctx, x, y, 0.8 + (i % 3) * 0.35, ["#F472B6", "#FB7185", "#FDE047"][i % 3]);
    }
    ctx.globalAlpha = 1;
    this.animText(ctx, "DEDICADO A MIS HIJOS", sx, 150, 26, r, { color: "#FBCFE8", stagger: 0.03 });
    this.fadeText(ctx, "Con todo mi cariño, para mis tres pilotos favoritos.", sx, 188, 18, r, 1.0, "#FDF4FF");
    this.fadeText(ctx, "Este circuito es vuestro.  ♥", sx, 214, 18, r, 1.6, "#FDE047", 800);
    // Nombres sobre cada mini CosmoBot
    this.kids.forEach((k, i) => {
      const kx = k.x - this.engine.cameraX;
      this.animText(ctx, k.name, kx, 392 - k.hop * 0.4, 40, r, { delay: 1.8 + i * 0.5, color: k.color, wave: 3, stagger: 0.08 });
    });
  }

  draw_castHead(ctx, sx, r) {
    this.animText(ctx, "REPARTO", sx + 150, 120, 42, r, { rainbow: true, wave: 3 });
    this.animText(ctx, "キャスト", sx + 150, 160, 22, r, { delay: 0.5, color: "#FDE047" });
    this.fadeText(ctx, "Todos han vuelto para despedirse  →", sx + 150, 196, 16, r, 1.0, "#E9D5FF");
  }

  draw_journey(ctx, sx, r) {
    const w = 560;
    const h = 330;
    const x = sx - w / 2;
    const y = 118;
    const a = clamp(r / 0.6, 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    drawRoundedRect(ctx, x, y + (1 - a) * 30, w, h, 18);
    ctx.fillStyle = "rgba(15, 5, 40, 0.78)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = `hsl(${(this.t * 60) % 360}, 90%, 65%)`;
    ctx.stroke();
    // Línea de escaneo holográfica
    const scan = y + ((this.t * 90) % h);
    ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
    ctx.fillRect(x + 4, scan, w - 8, 3);
    ctx.restore();
    this.animText(ctx, "TU VIAJE · 記録", sx, y + 44, 28, r, { delay: 0.3, color: "#FDE047", wave: 2 });
    this.journey.forEach((row, i) => {
      const d = 0.8 + i * 0.25;
      const p = clamp((r - d) / 1.2, 0, 1);
      if (p <= 0) return;
      const ry = y + 86 + i * 30;
      ctx.save();
      ctx.globalAlpha = clamp((r - d) / 0.3, 0, 1);
      ctx.font = `700 16px ${CREDITS_FONT}`;
      ctx.textAlign = "left";
      ctx.fillStyle = "#E9D5FF";
      ctx.fillText(row.label, x + 40, ry);
      ctx.textAlign = "right";
      ctx.font = `900 18px ${CREDITS_FONT}`;
      ctx.fillStyle = row.color;
      const ease = 1 - Math.pow(1 - p, 3);
      ctx.fillText(`${Math.round(row.value * ease).toLocaleString("es-ES")}${row.suffix}`, x + w - 40, ry);
      ctx.fillStyle = "rgba(233, 213, 255, 0.15)";
      ctx.fillRect(x + 40, ry + 9, w - 80, 1);
      ctx.restore();
    });
  }

  draw_thanks(ctx, sx, r) {
    this.animText(ctx, "¡GRACIAS POR JUGAR!", sx, 170, 58, r, { rainbow: true, wave: 6, stagger: 0.05 });
    this.animText(ctx, "ありがとう", sx, 225, 30, r, { delay: 1.0, color: "#FDE047", wave: 3 });
    this.fadeText(ctx, "Los créditos te esperan en el Hub siempre que quieras volver.", sx, 270, 17, r, 1.8, "#F5D0FE");
    this.fadeText(ctx, "¿Rango S en los 50 sectores? ¿Los 15 Holo-Puzles? El circuito sigue abierto.", sx, 296, 15, r, 2.4, "#C4B5FD", 600);
  }

  draw_fin(ctx, sx, r) {
    // Anillos de luz expandiéndose
    for (let k = 0; k < 4; k++) {
      const life = (this.t * 0.5 + k * 0.25) % 1;
      ctx.strokeStyle = `rgba(253, 224, 71, ${(1 - life) * 0.5})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(sx, 210, 60 + life * 320, 20 + life * 110, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // 完 gigante con aberración cromática
    const p = clamp(r / 0.8, 0, 1);
    const sc = 0.4 + 0.6 * (1 - Math.pow(1 - p, 3));
    ctx.save();
    ctx.translate(sx, 230);
    ctx.scale(sc, sc);
    ctx.globalAlpha = p;
    ctx.font = `900 150px ${CREDITS_FONT}`;
    ctx.textAlign = "center";
    const jitter = Math.sin(this.t * 31) > 0.93 ? 6 : 2;
    ctx.fillStyle = "rgba(255, 43, 214, 0.7)";
    ctx.fillText("完", -jitter, 0);
    ctx.fillStyle = "rgba(0, 240, 255, 0.7)";
    ctx.fillText("完", jitter, 0);
    ctx.fillStyle = "#FDF4FF";
    ctx.fillText("完", 0, 0);
    ctx.restore();
    this.animText(ctx, "F I N", sx, 300, 36, r, { delay: 0.6, color: "#FDE047", wave: 2, stagger: 0.12 });
    this.fadeText(ctx, "CosmoBot volverá...", sx, 345, 18, r, 1.8, "#E9D5FF", 800);
    this.fadeText(ctx, "El portal dorado te lleva de vuelta al Hub  →", sx, 372, 14, r, 2.6, "#C4B5FD", 600);
  }

  drawCast(ctx, camX) {
    const G = 540;
    this.cast.forEach((m, i) => {
      const sx = m.x - camX;
      if (sx < -160 || sx > CANVAS_WIDTH + 160) return;
      const p = clamp(m.reveal / 0.6, 0, 1);
      if (p <= 0) return;
      // Pedestal holográfico
      ctx.save();
      ctx.globalAlpha = p;
      const pg = ctx.createLinearGradient(0, G - 180, 0, G);
      pg.addColorStop(0, "rgba(253, 224, 71, 0)");
      pg.addColorStop(1, "rgba(253, 224, 71, 0.22)");
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.moveTo(sx - 30, G - 10);
      ctx.lineTo(sx - 70, G - 190);
      ctx.lineTo(sx + 70, G - 190);
      ctx.lineTo(sx + 30, G - 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#2E1065";
      ctx.fillRect(sx - 40, G - 12, 80, 12);
      ctx.fillStyle = `hsl(${(this.t * 80 + i * 30) % 360}, 90%, 65%)`;
      ctx.fillRect(sx - 40, G - 12, 80, 3);
      ctx.restore();
      // Personaje (aparece desde arriba con rebote)
      const drop = (1 - p) * -120;
      const bob = m.fly ? Math.sin(this.t * 2.5 + i) * 10 : Math.abs(Math.sin(this.t * 3 + i)) * -6;
      ctx.save();
      ctx.globalAlpha = p;
      if (m.pad && typeof drawCosmoPad === "function") {
        try {
          ctx.translate(sx, G - 70 + drop + bob);
          ctx.scale(1.2, 1.2);
          drawCosmoPad(ctx, 0, 0, { skin: getShipSkin(this.engine.saveData), time: this.t, idle: true });
        } catch (_) { /* opcional */ }
      } else if (m.overlord) {
        this.drawOverlord(ctx, sx, G - 100 + drop + bob, 84);
      } else if (m.en) {
        // Enemigo ampliado ×1.8 en su pedestal (los voladores flotan encima)
        try {
          const en = m.en;
          const s = 1.8;
          const cy = (m.fly ? G - 120 : G - 12 - (en.h * s) / 2) + drop + bob;
          ctx.translate(sx, cy);
          ctx.scale(s, s);
          en.x = -en.w / 2;
          en.y = -en.h / 2;
          en.draw(ctx, 0);
        } catch (_) { /* opcional */ }
      }
      ctx.restore();
      // Nombre y papel
      this.animText(ctx, m.name, sx, G - 222, 17, m.reveal, { delay: 0.3, color: "#FDE047", stagger: 0.025, wave: 1.5 });
      this.fadeText(ctx, m.role, sx, G - 201, 12, m.reveal, 0.7, "#E9D5FF", 600);
    });
  }

  drawOverlord(ctx, cx, cy, size) {
    const rows = ["0011111100", "0111111110", "1111111111", "1100110011", "1100110011", "1111111111", "1110000111", "0111111110", "0011001100", "0010000100"];
    const px = size / 10;
    const face = (dx, col, a) => {
      ctx.globalAlpha *= a;
      ctx.fillStyle = col;
      rows.forEach((row, ry) => [...row].forEach((v, rx) => {
        if (v === "1") ctx.fillRect(cx - size / 2 + rx * px + dx, cy - size / 2 + ry * px, px + 0.5, px + 0.5);
      }));
      ctx.globalAlpha /= a;
    };
    const j = Math.sin(this.t * 20) > 0.9 ? 4 : 1.5;
    face(-j, "#FF2BD6", 0.6);
    face(j, "#00F0FF", 0.6);
    face(0, "#1E1B4B", 1);
    ctx.fillStyle = "#FDE047";
    ctx.fillRect(cx - size / 2 + 2 * px, cy - size / 2 + 3 * px, px * 2, px * 2);
    ctx.fillRect(cx - size / 2 + 6 * px, cy - size / 2 + 3 * px, px * 2, px * 2);
  }

  drawKids(ctx, camX) {
    const G = 540;
    for (const k of this.kids) {
      const sx = k.x - camX;
      if (sx < -120 || sx > CANVAS_WIDTH + 120) continue;
      // Pedestal con su color
      ctx.save();
      ctx.fillStyle = "#2E1065";
      drawRoundedRect(ctx, sx - 46, G - 16, 92, 16, 5);
      ctx.fill();
      ctx.fillStyle = k.color;
      ctx.shadowColor = k.color;
      ctx.shadowBlur = Renderer25D.quality === "low" ? 0 : 12;
      ctx.fillRect(sx - 46, G - 16, 92, 3);
      ctx.restore();
      if (!k.bot) continue;
      try {
        const bot = k.bot;
        ctx.save();
        ctx.translate(sx, G - 16 - k.hop);
        ctx.scale(1.7, 1.7);
        bot.x = -bot.w / 2;
        bot.y = -bot.h;
        bot.draw(ctx, 0, [{ x: -200, y: k.hop / 1.7, w: 400, h: 40, active: true }]);
        ctx.restore();
      } catch (_) {
        ctx.restore();
      }
    }
  }

  drawOrbs(ctx, camX) {
    for (const o of this.orbs) {
      if (o.popped > 0) continue;
      const sx = o.x - camX;
      if (sx < -30 || sx > CANVAS_WIDTH + 30) continue;
      const oy = o.y + Math.sin(this.t * 2.4 + o.phase) * 6;
      const col = `hsl(${(o.hue + this.t * 40) % 360}, 95%, 65%)`;
      ctx.save();
      ctx.shadowColor = col;
      ctx.shadowBlur = Renderer25D.quality === "low" ? 0 : 14;
      const g = ctx.createRadialGradient(sx - 3, oy - 3, 1, sx, oy, 12);
      g.addColorStop(0, "#FFFFFF");
      g.addColorStop(1, col);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, oy, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(15, 5, 40, 0.8)";
      ctx.font = `900 12px ${CREDITS_FONT}`;
      ctx.textAlign = "center";
      ctx.fillText("♪", sx, oy + 4);
      ctx.restore();
    }
  }

  drawPortal(ctx, sx) {
    if (sx < -200 || sx > CANVAS_WIDTH + 200) return;
    const w = 124;
    const h = 156;
    const top = 540 - h;
    const t = this.t;
    ctx.save();
    const cx = sx + w / 2;
    const cy = top + h / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(sx + 16, top, w - 32, h);
    ctx.clip();
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, h * 0.6);
    g.addColorStop(0, "#FFFFFF");
    g.addColorStop(0.3, "rgba(253, 224, 71, 0.9)");
    g.addColorStop(1, "rgba(46, 16, 101, 0.95)");
    ctx.fillStyle = g;
    ctx.fillRect(sx, top, w, h);
    for (let k = 0; k < 5; k++) {
      const rr = ((t * 45 + k * 20) % 100) + 4;
      ctx.strokeStyle = `hsla(${(t * 90 + k * 50) % 360}, 95%, 70%, 0.8)`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rr * 0.5, rr, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = "#3B0764";
    ctx.fillRect(sx, top, 16, h);
    ctx.fillRect(sx + w - 16, top, 16, h);
    ctx.fillRect(sx - 8, top - 22, w + 16, 22);
    ctx.fillStyle = "#FDE047";
    ctx.fillRect(sx + 13, top, 3, h);
    ctx.fillRect(sx + w - 16, top, 3, h);
    ctx.fillRect(sx - 8, top - 3, w + 16, 3);
    ctx.font = `900 12px ${CREDITS_FONT}`;
    ctx.textAlign = "center";
    ctx.fillStyle = "#FDE047";
    ctx.fillText("HUB ORBITAL", cx, top - 7);
    if (this.nearPortal) {
      ctx.strokeStyle = "#FDE047";
      ctx.lineWidth = 3;
      ctx.strokeRect(sx - 10, top - 25, w + 20, h + 25);
    }
    ctx.restore();
  }

  /* Confeti por delante de todo */
  drawWorldTop(ctx) {
    ctx.save();
    for (const c of this.confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = `hsl(${c.hue}, 95%, 65%)`;
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h * Math.abs(Math.cos(c.rot * 2)) + 0.5);
      ctx.restore();
    }
    ctx.restore();
  }

  drawHUD(ctx) {
    const e = this.engine;
    const p = e.player;
    const x = CANVAS_WIDTH / 2 - 210;
    const y = 70;
    drawModePanel(ctx, x, y, 420, 34, "rgba(253, 224, 71, 0.6)");
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = `800 12px ${CREDITS_FONT}`;
    ctx.fillStyle = "#FDE68A";
    ctx.fillText("🎬 CRÉDITOS FINALES · エンドロール", CANVAS_WIDTH / 2, y + 15);
    // Barra de progreso del recorrido
    const prog = clamp((p.x + p.w / 2) / CREDITS_STATIONS.portal, 0, 1);
    ctx.fillStyle = "rgba(253, 224, 71, 0.2)";
    ctx.fillRect(x + 20, y + 22, 380, 5);
    ctx.fillStyle = `hsl(${(this.t * 80) % 360}, 95%, 65%)`;
    ctx.fillRect(x + 20, y + 22, 380 * prog, 5);
    if (this.nearPortal) {
      const key = e.touchMode ? "BOTÓN ⏎" : "E";
      const msg = `${key}  VOLVER AL HUB`;
      const w = 280;
      const py = CANVAS_HEIGHT - 70;
      drawModePanel(ctx, CANVAS_WIDTH / 2 - w / 2, py, w, 36, "#FDE047");
      ctx.font = "900 15px 'Segoe UI', sans-serif";
      ctx.fillStyle = "#F8FAFC";
      ctx.fillText(msg, CANVAS_WIDTH / 2, py + 24);
    }
    ctx.restore();
  }
}
