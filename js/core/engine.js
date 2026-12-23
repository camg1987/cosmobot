"use strict";
/* Motor principal: GameEngine, tienda, cámara */

/* =======================================================================
   10. MOTOR PRINCIPAL DEL JUEGO (GameEngine + Tienda, Cámara y Juice)
   ======================================================================= */
class GameEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.sound = new SoundManager();

    this.saveData = SaveManager.load();
    Progression.sync(this.saveData); // progresión lineal (migra guardados antiguos)
    this.currentLevelIndex = 0;
    this.shopTab = "chassis"; // "chassis" | "weapons"
    this.shopReturnState = "main_menu";

    this.particles = new ParticleSystem();
    this.platforms = [];
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.superBeams = [];
    this.enemies = [];
    this.dataBits = [];
    this.floatTexts = [];
    this.hardwarePieces = [];
    this.levelHardwareFound = [];
    this.mode = null;

    this.cameraX = 0;
    this.cameraY = 0;
    this.cameraLookAhead = 0;
    this.cameraZoom = 1;
    // Zoom elegido por el jugador (barra de zoom). zoomCurrent se acerca suavemente a userZoom.
    this.userZoom = clamp(Number(this.saveData.cameraZoom) || 1, USER_ZOOM.min, USER_ZOOM.max);
    this.zoomCurrent = this.userZoom;
    this.zoomFocus = null;
    this.zoomView = { x: 0, y: 0, z: 1 };
    this.onZoomChanged = null; // lo asigna la barra de zoom (js/ui/zoom-control.js)
    this.elapsedTime = 0;
    this.menuTime = 0;
    this.screenShake = 0;
    this.hitstopTimer = 0;
    this.introTimer = 0;
    // Cámara cinematográfica (look-ahead en X/Y, inclinación y dolly zoom)
    this.cameraLookY = 0;
    this.cameraTilt = 0;
    this.shakeDir = { x: 0, y: 0 };
    this.shakeTime = 0;
    // Iluminación dinámica y transiciones
    this.lighting = new LightingSystem();
    this.transition = new TransitionFX();
    // Dirección de arte arcade (onomatopeyas, ondas, líneas de velocidad) y rango de estilo
    this.fx = new ArcadeFX();
    this.style = new StyleMeter();
    this.checkpoints = new CheckpointSystem(); // Holo-Banderas y actos (S11-S15)
    this.giga = new GigaCore();                // Modo Giga-CosmoBot (1 uso por nivel)
    this.magnet = new MagnetBeam(this);        // Rayo Magnético (enganchar y lanzar objetos)
    this.gamepad = new GamepadInput(this);     // Gamepad API (convive con teclado y táctil)
    this.touchMode = false;                    // lo activa js/input/touch-controls.js
    this.autoFireActive = false;               // AUTO-FIRE disparando ahora mismo
    // Pausa por motivos ("menu", "help", "settings", "background"...): ver setPause / paused
    this.pauseReasons = new Set();
    this.runMode = null;                       // modo extra activo (js/modes/run-modes.js) o null
    this.levelHits = 0;                        // impactos recibidos en este intento (rango)
    this.ghost = new GhostSystem(this);        // fantasma de contrarreloj (graba y reproduce)
    this.tutorial = new TutorialSystem(this);  // tutorial guiado del Sector 01
    this.debug = null;                         // js/ui/debug.js (?debug=1)
    this.levelCheckpoint = null;          // { levelIndex, index, x, y, g, act, camX, camY }
    this.nearPlatforms = [];              // plataformas cercanas a la cámara (culling de físicas)
    this.cullStats = { enemies: 0, enemiesActive: 0, platforms: 0, platformsNear: 0, particlesCulled: 0 };
    // Bonus del Glitch-Mimic
    this.bitMultiplier = 1;
    this.bitMultiplierTimer = 0;
    this.introDuration = 2.1;
    this.levelBitsEarned = 0;

    this.state = "main_menu"; // "main_menu" | "shop" | "level_intro" | "playing" | "completed" | "gameover"

    this.input = {
      left: false,
      right: false,
      jumpHeld: false,
      jumpJustPressed: false,
      shootHeld: false,
      superJustPressed: false,
      gigaJustPressed: false,
      down: false,
      abilityHeld: false,
      abilityJustPressed: false,
      dashJustPressed: false,   // Dash / esquiva (táctil: swipe horizontal · teclado: Q / L)
      dashDir: 0,               // -1 / 1: dirección pedida por el gesto (0 = hacia donde mira)
      magnetJustPressed: false  // Fijación Magnética (F / gatillo del mando)
    };

    this.level = LEVELS[0];
    this.player = new CosmoBotPlayer(this.level.spawn, this.getPlayerBuildConfig());

    this.applySettings();
    this.bindEvents();
    this.bindUIEvents();
    this.refreshMenuUI();
    this.syncOverlayScreens();
  }

  /* ---------- Pausa ---------- */
  get paused() {
    return this.pauseReasons.size > 0;
  }

  /* Compatibilidad: engine.paused = true/false equivale al motivo "legacy" */
  set paused(v) {
    this.setPause("legacy", v);
  }

  setPause(reason, on) {
    const was = this.paused;
    if (on) this.pauseReasons.add(reason);
    else this.pauseReasons.delete(reason);
    if (!was && this.paused) {
      // Al congelar: suelta el propulsor (su zumbido seguiría sonando) y las teclas pulsadas
      this.sound.setHoverActive(false);
      this.input.left = this.input.right = false;
      this.input.jumpHeld = this.input.shootHeld = this.input.abilityHeld = false;
    }
  }

  isPausedFor(reason) {
    return this.pauseReasons.has(reason);
  }

  /* ¿Se está jugando un sector o el Hub (no menús ni resúmenes)? */
  inGameplay() {
    return this.state === "playing" || this.state === "level_intro";
  }

  /* Aplica los ajustes guardados a audio, gráficos, vibración, accesibilidad y táctil */
  applySettings() {
    const s = this.saveData.settings || (this.saveData.settings = Settings.defaults());
    this.sound.applyVolumes(s);
    GFX.configure(s);
    Haptics.configure(s);
    A11Y.shakeMul = s.reduceShake ? 0.25 : 1;
    A11Y.flash = !s.reduceFlash;
    A11Y.contrast = Boolean(s.highContrast);
    const root = document.documentElement;
    root.style.setProperty("--touch-scale", String(s.touchScale));
    root.style.setProperty("--touch-opacity", String(s.touchOpacity));
    document.body.classList.toggle("touch-lefty", Boolean(s.touchLefty));
    document.body.classList.toggle("reduce-motion", Boolean(s.reduceShake));
    document.body.classList.toggle("high-contrast", Boolean(s.highContrast));
  }

  saveSettings() {
    SaveManager.save(this.saveData);
    this.applySettings();
  }

  /* Tabla de dificultad vigente (js/core/config.js): el Modo Asistido usa los valores originales */
  difficulty() {
    const s = this.saveData && this.saveData.settings;
    return s && s.assist ? DIFFICULTY_ASSIST : DIFFICULTY;
  }

  /* Velocidad de patrulla según la dificultad (no en la Fábrica de Ritmo: va al compás) */
  tuneEnemyConfig(cfg) {
    const mul = this.difficulty().enemySpeedMul;
    if (mul === 1 || this.level.mode === "beat" || !Number.isFinite(cfg.speed)) return cfg;
    return Object.assign({}, cfg, { speed: cfg.speed * mul });
  }

  /* PV según la dificultad; se aplica una sola vez, también a enemigos creados a mitad de nivel */
  tuneEnemy(enemy) {
    enemy._diffTuned = true;
    if (!Number.isFinite(enemy.hp)) return;
    const hp = tunedEnemyHp(enemy.hp, this.difficulty());
    if (hp === enemy.hp) return;
    const full = !Number.isFinite(enemy.maxHp) || enemy.hp >= enemy.maxHp;
    enemy.hp = hp;
    if (full || hp > enemy.maxHp) enemy.maxHp = hp;
  }

  getPlayerBuildConfig() {
    const save = this.saveData;
    const upg = save.upgrades;
    const assist = save.settings && save.settings.assist ? 2 : 0;
    const baseLives = 3 + upg.maxLivesLevel + assist;
    const oneLife = save.criticalCoreMode || (this.runMode && this.runMode.modifier === "critical");
    const weaponId = save.equippedWeapon;
    return {
      maxLives: oneLife ? 1 : baseLives,
      invulnDuration: this.difficulty().invulnDuration,
      hoverEnergyMax: PHYSICS.hoverEnergyMax * (1 + upg.hoverLevel * 0.25),
      hoverRechargePerSec: PHYSICS.hoverRechargePerSec * (1 + upg.hoverLevel * 0.2),
      equippedWeapon: weaponId,
      weaponStats: getWeaponStats(weaponId, (save.weaponLevels || {})[weaponId] || 0),
      skinId: save.equippedSkin
    };
  }

  /* Consumibles armados: se gastan al empezar un sector (no en el Hub ni al reaparecer) */
  applyConsumables() {
    const save = this.saveData;
    const used = [];
    if (save.armedConsumables.shield && save.consumables.shield > 0) {
      save.consumables.shield -= 1;
      this.player.plasmaShield = 1;
      used.push("ESCUDO");
    }
    if (save.armedConsumables.supercell && save.consumables.supercell > 0 && !(this.runMode && this.runMode.modifier === "nosuper")) {
      save.consumables.supercell -= 1;
      this.player.superEnergy = this.player.superMax;
      used.push("CÉLULA SÚPER");
    }
    if (used.length) {
      SaveManager.save(save);
      this.addFloatText(this.player.x + this.player.w / 2, this.player.y - 30, `+ ${used.join(" · ")}`, "#A5F3FC");
    }
  }

  getMagnetRadius() {
    const lvl = this.saveData.upgrades.magnetLevel;
    return lvl === 0 ? 75 : lvl === 1 ? 145 : 230;
  }



  /* fromCheckpoint = true: reaparece en la última Holo-Bandera activada de este nivel (si existe) */
  loadLevel(index, skipIntro = false, fromCheckpoint = false) {
    const cp = fromCheckpoint && this.levelCheckpoint && this.levelCheckpoint.levelIndex === index ? this.levelCheckpoint : null;
    this.levelCheckpoint = cp;
    // index = -1 carga el Hub orbital; CREDITS_INDEX (-2), los créditos finales (se tratan como el Hub)
    this.inHub = index < 0;
    this.inCredits = index === CREDITS_INDEX;
    if (this.inHub) skipIntro = true;
    // Al volver al Hub, CosmoBot aparece delante del portal del último sector (o los créditos)
    if (index !== -1) this.hubReturnLevel = index;
    this.currentLevelIndex = index;
    this.level = this.inCredits ? CREDITS_LEVEL : this.inHub ? HUB_LEVEL : LEVELS[index];
    this.platforms = createPlatformsForLevel(this.level);
    this.player = new CosmoBotPlayer(this.level.spawn, this.getPlayerBuildConfig());
    this.giga.reset(); // cada carga o reinicio de nivel devuelve el uso del Modo Giga
    this.enemies = this.level.enemies.map((cfg) => {
      const enemy = createEnemyFromConfig(this.inHub ? cfg : this.tuneEnemyConfig(cfg));
      if (cfg.dim) enemy.dim = cfg.dim;
      return enemy;
    });
    for (const en of this.enemies) {
      en.engine = this;
      en.platforms = this.platforms;
      if (en.attach) en.attach(this);
      if (!this.inHub) this.tuneEnemy(en);
    }
    // Ningún enemigo nace dentro de un bloque sólido; las patrullas no salen de su superficie
    SpawnSafety.apply(this);
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.superBeams = [];
    this.dataBits = [];
    this.floatTexts = [];
    this.particles = new ParticleSystem();
    this.particles.platforms = this.platforms; // las esquirlas rebotan en el suelo
    this.lighting.setPreset(lightingPresetFor(this.level));
    Renderer25D.enabled = true;
    this.cameraTilt = 0;
    this.cameraLookY = 0;
    this.shakeDir = { x: 0, y: 0 };
    this.bitMultiplier = 1;
    this.bitMultiplierTimer = 0;
    const ownedHw = (this.saveData.hardware && this.saveData.hardware[String(this.level.id)]) || [];
    this.hardwarePieces = (this.level.hardware || []).map((cfg) => new HardwarePiece(cfg, ownedHw.includes(cfg.type)));
    this.levelHardwareFound = [];
    BEAT_STATE.active = false;
    this.sound.altVoice = false;
    this.input.abilityJustPressed = false;
    this.input.dashJustPressed = false;
    this.input.magnetJustPressed = false;
    this.magnet.reset();

    const maxCamX = Math.max(0, this.level.worldWidth - CANVAS_WIDTH);
    const maxCamY = Math.max(0, (this.level.worldHeight || CANVAS_HEIGHT) - CANVAS_HEIGHT);
    this.cameraX = clamp(this.level.spawn.x - CANVAS_WIDTH * 0.36, 0, maxCamX);
    this.cameraY = clamp(this.level.spawn.y - CANVAS_HEIGHT * 0.54, 0, maxCamY);
    this.cameraLookAhead = 0;
    this.cameraZoom = 1;
    this.zoomFocus = null; // recentrar el zoom en la nueva posición de CosmoBot

    this.elapsedTime = 0;
    this.levelBitsEarned = 0;
    this.screenShake = 0;
    this.hitstopTimer = 0;
    this.introTimer = skipIntro ? 0 : this.introDuration;
    this.state = skipIntro ? "playing" : "level_intro";

    this.sound.setHoverActive(false);
    this.sound.setMood(this.level.musicMood);
    this.mode = createLevelMode(this, this.level);
    this.fx.reset(this.level, this.inHub);
    this.style.reset();
    this.checkpoints.reset(this, this.level, skipIntro);
    if (cp) this.applyCheckpoint(cp);

    // Intento nuevo: impactos, consumibles, fantasma, tutorial y modo extra
    this.levelHits = 0;
    this.runFromCheckpoint = Boolean(cp); // desde una Holo-Bandera el tiempo no cuenta como récord
    if (this.inHub) {
      this.runMode = null;
      this.ghost.stop();
    } else {
      if (!cp && !(this.runMode && this.runMode.allowConsumables === false)) this.applyConsumables();
      this.ghost.begin(this.level, Boolean(cp));
    }
    if (this.runMode && this.runMode.onLevelLoaded) this.runMode.onLevelLoaded(this, cp);
    this.tutorial.onLevelLoaded();
    if (!skipIntro && !(this.mode && this.mode.noIntroBeam)) {
      this.sound.playTeleportIn();
    }

    const badge = document.getElementById("levelBadge");
    if (badge) badge.textContent = this.level.name;

    this.syncOverlayScreens();
  }

  /* Reaparición en una Holo-Bandera: coloca a CosmoBot y la cámara, y deja que el modo restaure su estado */
  applyCheckpoint(cp) {
    const p = this.player;
    p.x = cp.x;
    p.y = cp.y;
    p.gravityDir = cp.g || 1;
    p.safeRespawn = { x: cp.x, y: cp.y, g: cp.g || 1 };
    const maxCamX = Math.max(0, this.level.worldWidth - CANVAS_WIDTH);
    const maxCamY = Math.max(0, (this.level.worldHeight || CANVAS_HEIGHT) - CANVAS_HEIGHT);
    this.cameraX = clamp(cp.x - CANVAS_WIDTH * 0.36, 0, maxCamX);
    this.cameraY = clamp(cp.y - CANVAS_HEIGHT * 0.54, 0, maxCamY);
    this.checkpoints.restore(this, cp);
    if (this.mode && this.mode.restoreCheckpoint) this.mode.restoreCheckpoint(cp);
  }




  /* Huevo de pascua del Hub (js/ui/easter-egg.js): Súper Ataque que no se gasta.
     Los retos "Sin Súper" lo siguen bloqueando. */
  hasInfiniteSuper() {
    return Boolean(this.saveData.infiniteSuper) && !(this.runMode && this.runMode.modifier === "nosuper");
  }

  triggerSuperAttack() {
    if (this.player.superEnergy < this.player.superMax) return;
    if (this.superCooldown > 0 && this.hasInfiniteSuper()) return;
    if (this.runMode && this.runMode.modifier === "nosuper") {
      this.addFloatText(this.player.x + this.player.w / 2, this.player.y - 20, "RETO: SIN SÚPER", "#FCA5A5");
      this.sound.playShopError();
      return;
    }
    this.saveData.stats.supers += 1;
    Haptics.play("super");
    // Con el Súper infinito el núcleo sigue lleno; una breve espera evita encadenar rayos en el mismo instante
    const infinite = this.hasInfiniteSuper();
    this.player.superEnergy = infinite ? this.player.superMax : 0;
    if (infinite) this.superCooldown = 0.6;
    this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.55);
    this.player.vx *= 0.25;
    this.screenShake = 0.38;
    this.hitstopTimer = 0.04;
    this.sound.playSuperAttack();

    this.superBeams.push(new SuperBeam(this.player));
    this.particles.emit(
      this.player.x + (this.player.facing > 0 ? this.player.w + 8 : -8),
      this.player.y + this.player.h / 2,
      24,
      {
        color: PALETTE.superGold,
        speedMin: 80,
        speedMax: 280,
        sizeMin: 2.5,
        sizeMax: 6,
        gravity: 40
      }
    );
  }

  /* Dash / esquiva global (swipe horizontal táctil, Q / L, RB del mando) */
  triggerDash(dir) {
    const p = this.player;
    if (this.mode && this.mode.controlsPlayer) return;
    if (dir) p.facing = dir;
    if (p.startDash()) {
      this.sound.playDash();
      this.particles.emit(p.x + p.w / 2, p.y + p.h / 2, 10, { color: "#38BDF8", speedMin: 60, speedMax: 160, gravity: 0 });
    }
  }

  setAutoFire(on) {
    this.saveData.autoFire = Boolean(on);
    SaveManager.save(this.saveData);
  }

  /* AUTO-FIRE: ¿hay un enemigo visible delante de CosmoBot, a la altura del cañón y sin muros? */
  enemyInLineOfSight() {
    const p = this.player;
    const dir = p.facing || 1;
    const px = p.x + p.w / 2;
    const eyeY = p.y + p.h * 0.45;
    for (const en of this.enemies) {
      if (!en.alive || en.phased || en.untargetable || en.escaped) continue;
      const ex = en.x + en.w / 2;
      const dx = (ex - px) * dir;
      if (dx < 8 || dx > CANVAS_WIDTH * 0.8) continue;
      if (eyeY < en.y - 20 || eyeY > en.y + en.h + 20) continue;
      if (ex < this.cameraX - 10 || ex > this.cameraX + CANVAS_WIDTH + 10) continue;
      const l = Math.min(px, ex);
      const r = Math.max(px, ex);
      let blocked = false;
      for (const plat of this.nearPlatforms) {
        if (plat.active === false || eyeY < plat.y || eyeY > plat.y + plat.h) continue;
        if (plat.x < r && plat.x + plat.w > l) {
          blocked = true;
          break;
        }
      }
      if (!blocked) return true;
    }
    return false;
  }

  /* Botón contextual táctil: acción especial disponible ahora mismo ({ label, icon } o null) */
  contextAction() {
    if (this.state !== "playing" || !this.mode) return null;
    return this.mode.contextAction();
  }


  /* Borra las pulsaciones de un solo fotograma */
  clearJustPressed() {
    const i = this.input;
    i.jumpJustPressed = false;
    i.superJustPressed = false;
    i.gigaJustPressed = false;
    i.abilityJustPressed = false;
    i.dashJustPressed = false;
    i.magnetJustPressed = false;
  }

  /* ---------- Utilidades compartidas por los modos de nivel ---------- */
  addFloatText(x, y, text, color = PALETTE.white) {
    this.floatTexts.push({ x, y, text, color, life: 1.4, maxLife: 1.4 });
    if (this.floatTexts.length > 14) this.floatTexts.shift();
  }

  // Multiplicador total de Data-Bits: modo Núcleo Crítico x2 y bonus del Glitch-Mimic x2
  bitMult() {
    return (this.saveData.criticalCoreMode ? 2 : 1) * (this.bitMultiplierTimer > 0 ? this.bitMultiplier : 1) * this.feverMult();
  }

  /* Reto diario «Fiebre de Bits»: ×3 */
  feverMult() {
    return this.runMode && this.runMode.modifier === "fever" ? 3 : 1;
  }

  addBits(amount) {
    const mult = this.bitMult();
    const value = amount * mult;
    this.levelBitsEarned += value;
    this.saveData.dataBits += value;
    this.saveData.stats.bits += value;
    this.sound.playCoinPickup();
  }

  burstBits(x, y, count, perOrb) {
    const mult = this.bitMult();
    for (let i = 0; i < count; i++) {
      this.dataBits.push(new DataBit(x + (Math.random() - 0.5) * 60, y + (Math.random() - 0.5) * 40, perOrb * mult, false));
    }
  }

  // Daño al jugador desde los modos. Devuelve true si la partida terminó.
  damagePlayer(knockDir, upwardBoost, shake = 0.22) {
    if (this.giga.absorbHit(this)) return false; // súper-armadura Giga: sin daño ni retroceso
    if (this.absorbWithShield()) return false;   // consumible Escudo de Plasma
    if (this.player.takeDamage(knockDir, this.particles, this.sound, upwardBoost)) {
      this.levelHits += 1;
      Haptics.play("damage");
      // Reto diario «Cristal»: cada impacto cuesta dos núcleos
      if (this.runMode && this.runMode.modifier === "glass") this.player.lives = Math.max(0, this.player.lives - 1);
      this.shakeImpulse(knockDir, -0.4, shake);
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.06); // 3-4 fotogramas de congelación
      this.fx.impactFlash(this.player.x + this.player.w / 2, this.player.y + this.player.h / 2, 0.7);
      this.style.hit();
      if (this.player.lives <= 0) {
        this.handleGameOver();
        return true;
      }
    }
    return false;
  }

  /* Escudo de Plasma: absorbe un impacto (no el vacío). Devuelve true si lo absorbió. */
  absorbWithShield() {
    const p = this.player;
    if (!p.plasmaShield || p.invulnTimer > 0) return false;
    p.plasmaShield -= 1;
    p.invulnTimer = PHYSICS.invulnDuration * 0.6;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    this.particles.emitRing(cx, cy, 60, "#A5F3FC", 0.35);
    this.particles.emit(cx, cy, 18, { color: "#A5F3FC", speedMin: 80, speedMax: 220, gravity: 0, shape: "geometric" });
    this.fx.popup(cx, p.y - 24, "バリア!", { sub: "SHIELD!", color: "#A5F3FC", size: 22 });
    this.sound.playHitConfirm(true);
    this.shakeImpulse(0, -1, 0.12);
    Haptics.play("shield");
    return true;
  }

  respawnPlayerAt(x, y, g = 1) {
    const p = this.player;
    p.x = x;
    p.y = y;
    p.vx = 0;
    p.vy = 0;
    p.gravityDir = g;
    p.isHovering = false;
    p.grounded = false;
    p.standingPlatform = null;
    p.hoverEnergy = p.hoverEnergyMax;
    p.hoverDepleted = false;
    if (p.sliding) p.endSlide();
    p.dashTimer = 0;
    p.invulnTimer = Math.max(p.invulnTimer, PHYSICS.invulnDuration);
    this.particles.emit(x + p.w / 2, y + p.h / 2, 14, { color: PALETTE.neonBlue, speedMin: 60, speedMax: 180 });
  }

  countDefeated() {
    // Excluye partes del jefe y enemigos que escaparon de la pantalla
    const counted = this.enemies.filter((e) => e.type !== "modem-core" && !e.escaped);
    const defeated = counted.filter((e) => !e.alive).length;
    return { defeated, total: counted.length };
  }

  spawnEnemyDataBits(enemy) {
    if (enemy.noDrops) return;
    const mult = this.saveData.criticalCoreMode ? 2 : 1;
    const isAir = enemy.airDrop !== undefined ? enemy.airDrop : enemy.type === "hover-eye" || enemy.type === "turret-x";
    if (enemy.bitValue) {
      const orbs = 3;
      for (let i = 0; i < orbs; i++) {
        this.dataBits.push(new DataBit(enemy.x + enemy.w / 2 - 7, enemy.y + enemy.h / 2 - 7, Math.ceil((enemy.bitValue * mult) / orbs), !isAir));
      }
      return;
    }
    const totalDrop = (enemy.type === "crawler-01" ? 5 : 10) * mult;
    const orbCount = enemy.type === "crawler-01" ? 2 : 3;
    const perOrb = Math.ceil(totalDrop / orbCount);

    for (let i = 0; i < orbCount; i++) {
      this.dataBits.push(
        new DataBit(enemy.x + enemy.w / 2 - 7, enemy.y + enemy.h / 2 - 7, perOrb, !isAir)
      );
    }
  }

  damageEnemy(enemy, damage = 1, color = PALETTE.energyOrange, grantCharge = true, force = false) {
    if (!enemy.alive || enemy.phased) return;
    if (enemy.untargetable) return;
    // Escudo hexagonal de una Batería Pilón: bloquea cualquier daño mientras el Pilón viva
    if (enemy.shieldedBy && enemy.shieldedBy.alive) {
      const ex = enemy.x + enemy.w / 2;
      const ey = enemy.y + enemy.h / 2;
      this.particles.emit(ex, ey, 5, { color: "#FDE047", speedMin: 40, speedMax: 120, gravity: 0, lifeMin: 0.15, lifeMax: 0.3 });
      if (!enemy.shieldMsgCd || enemy.shieldMsgCd < this.elapsedTime) {
        enemy.shieldMsgCd = this.elapsedTime + 1.5;
        this.addFloatText(ex, enemy.y - 12, "ESCUDO PILÓN", "#FDE047");
      }
      this.sound.playEnemyHit();
      return;
    }
    if (enemy.invulnerable && !force) {
      if (enemy.onBlocked) enemy.onBlocked(this);
      else {
        this.particles.emit(enemy.x + enemy.w / 2, enemy.y + enemy.h / 2, 4, { color: "#94A3B8", speedMin: 30, speedMax: 90, gravity: 0 });
      }
      return;
    }
    enemy.hp -= damage;
    enemy.flashTimer = 0.11;

    const cx = enemy.x + enemy.w / 2;
    const cy = enemy.y + enemy.h / 2;

    if (enemy.hp <= 0) {
      enemy.alive = false;
      this.sound.playEnemyDestroy();
      this.saveData.stats.kills += 1;
      Haptics.play((enemy.maxHp || 1) >= 6 ? "heavyKill" : "kill");
      // Hitstop de 3-4 fotogramas (más largo en enemigos pesados) y sacudida en la dirección del golpe
      const heavy = (enemy.maxHp || 1) >= 3;
      this.hitstopTimer = heavy ? 0.066 : 0.05;
      const pdx = cx - (this.player.x + this.player.w / 2);
      const pdy = cy - (this.player.y + this.player.h / 2);
      this.shakeImpulse(pdx, pdy, heavy ? 0.22 : 0.14);
      // Onomatopeya, destello de impacto y estilo
      if (heavy) {
        this.fx.popup(cx, cy - 20, "ドン!", { sub: "DON!", color: "#FF2BD6", size: 34 });
        this.fx.impactFlash(cx, cy, 1);
        this.sound.playImpactDon();
      } else {
        this.fx.popup(cx, cy - 16, "バン!", { sub: "BAN!", color: "#FACC15", size: 24 });
      }
      if (!this.player.grounded) this.sound.playHitConfirm(false); // golpe aéreo confirmado
      this.style.add(this, heavy ? 85 : 45 + (this.player.grounded ? 0 : 20));

      if (grantCharge) {
        this.player.addSuperCharge((enemy.superValue || 34) * this.difficulty().superChargeMul, this.sound);
      }

      this.spawnEnemyDataBits(enemy);
      if (enemy.onDeath) enemy.onDeath(this);

      // Explosión geométrica: esquirlas con gravedad que rebotan en las plataformas
      this.particles.emit(cx, cy, 14, {
        color,
        speedMin: 80,
        speedMax: 260,
        sizeMin: 3,
        sizeMax: 6.5,
        lifeMin: 0.7,
        lifeMax: 1.3,
        gravity: 900,
        angleMin: Math.PI * 1.05,
        angleMax: Math.PI * 1.95,
        shape: "geometric"
      });
      this.particles.emit(cx, cy, 10, {
        color: PALETTE.neonBlue,
        speedMin: 55,
        speedMax: 180,
        sizeMin: 2.5,
        sizeMax: 5,
        shape: "geometric"
      });
      if (this.giga.active) this.giga.killBurst(this, cx, cy); // explosión ampliada
    } else {
      this.sound.playEnemyHit();
      this.hitstopTimer = 0.018;
      if ((enemy.maxHp || 1) >= 10) Haptics.play("bossHit");
      this.particles.emit(cx, cy, 7, {
        color,
        speedMin: 45,
        speedMax: 145,
        sizeMin: 2.5,
        sizeMax: 4.5,
        shape: "geometric"
      });
    }
  }

  /* damageMul: multiplicador Giga del disparo que explota (1 si no viene de CosmoBot potenciado) */
  triggerSplashDamage(x, y, radius, damage, excludeEnemy, damageMul = 1) {
    this.particles.emitRing(x, y, radius, PALETTE.energyOrange, 0.28);
    this.screenShake = Math.max(this.screenShake, 0.22);
    for (const enemy of this.enemies) {
      if (!enemy.alive || enemy === excludeEnemy || enemy.phased) continue;
      const ex = enemy.x + enemy.w / 2;
      const ey = enemy.y + enemy.h / 2;
      if (Math.hypot(ex - x, ey - y) <= radius + enemy.w * 0.5) {
        this.damageEnemy(enemy, scaleHitDamage(damage, damageMul, enemy), PALETTE.energyOrange, true);
      }
    }
  }

  /* Eventos de "game feel" arcade del jugador: salto perfecto, dash, aterrizaje fuerte y
     velocidad (líneas de velocidad). Se llama una vez por fotograma tras mover a CosmoBot. */
  /* Frustum culling de físicas: sólo las plataformas cerca de la cámara entran en las colisiones
     de CosmoBot y de las partículas (los niveles 11-15 tienen 2-3 veces más geometría). */
  refreshNearPlatforms() {
    const all = this.platforms;
    const near = this.nearPlatforms;
    near.length = 0;
    if (!CULLING.enabled) {
      for (const plat of all) near.push(plat);
    } else {
      const m = CULLING.physicsMargin;
      const p = this.player;
      const minX = Math.min(this.cameraX, p.x - CANVAS_WIDTH / 2) - m;
      const maxX = Math.max(this.cameraX + CANVAS_WIDTH, p.x + CANVAS_WIDTH / 2) + m;
      const minY = Math.min(this.cameraY, p.y - CANVAS_HEIGHT / 2) - m;
      const maxY = Math.max(this.cameraY + CANVAS_HEIGHT, p.y + CANVAS_HEIGHT / 2) + m;
      for (const plat of all) {
        if (plat.x + plat.w < minX || plat.x > maxX || plat.y + plat.h < minY || plat.y > maxY) continue;
        near.push(plat);
      }
    }
    this.particles.platforms = near;
    this.cullStats.platforms = all.length;
    this.cullStats.platformsNear = near.length;
  }

  /* ¿Está el enemigo dentro de la ventana de simulación (cámara ± margen)? */
  enemyInUpdateWindow(en) {
    if (!CULLING.enabled || en.alwaysActive) return true;
    const mx = CULLING.updateMarginX;
    const my = CULLING.updateMarginY;
    return !(
      en.x + en.w < this.cameraX - mx ||
      en.x > this.cameraX + CANVAS_WIDTH + mx ||
      en.y + en.h < this.cameraY - my ||
      en.y > this.cameraY + CANVAS_HEIGHT + my
    );
  }

  updateArcade() {
    const p = this.player;
    const fx = this.fx;
    const g = p.gravityDir || 1;
    const px = p.x + p.w / 2;
    const feetY = g > 0 ? p.y + p.h : p.y;
    if (p.perfectJumpEvent) {
      p.perfectJumpEvent = false;
      fx.popup(px, feetY - 8 * g, "ジャスト!", { sub: "JUST!", color: "#4ADE80", size: 20, tilt: -0.1 });
      this.sound.playHitConfirm(true);
      this.style.add(this, 35);
    }
    if (p.dashStartEvent) {
      p.dashStartEvent = false;
      fx.popup(px - (p.facing || 1) * 34, p.y + p.h * 0.3, "シュッ!", { sub: "SHU!", color: "#38BDF8", size: 24, tilt: -0.22 * (p.facing || 1), vy: -20 });
      this.style.add(this, 25);
    }
    if (p.justLandedHard) {
      fx.shockwave(px, feetY, { radius: 120, color: "#00F0FF" });
      fx.popup(px, feetY - 26 * g, "ズン!", { sub: "ZUN!", color: "#A78BFA", size: 20 });
    }

    // Líneas de velocidad: velocidad máxima, dash, Overdrive o turbo de la nave
    const maxX = PHYSICS.maxSpeedX * ((p.mods && p.mods.maxSpeedMul) || 1);
    const ratio = Math.abs(p.vx) / maxX;
    let sp = ratio > 0.92 ? ((ratio - 0.92) / 0.08) * 0.4 : 0;
    if (p.dashTimer > 0) sp = Math.max(sp, 0.75);
    if (p.trailBoost) sp = Math.max(sp, 0.7);
    if (this.mode && this.mode.turboTimer > 0) sp = Math.max(sp, 1);
    if (this.mode && this.mode.speedLines) sp = Math.max(sp, this.mode.speedLines);
    if (!Renderer25D.enabled) sp *= 0.5;
    fx.speedTarget = Math.min(1, sp);
  }


  update(dt) {
    GFX.sampleFrame(dt);
    this.gamepad.poll(); // mando (si hay uno conectado): escribe en this.input como el teclado
    if (this.debug) this.debug.update(dt);
    if (this.paused) {
      // Pausa, guía de controles o ajustes abiertos: todo congelado
      this.clearJustPressed();
      return;
    }
    this.particles.update(dt);
    this.updateUserZoom(dt);
    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - dt);
    }
    this.shakeTime += dt;

    // Transición iris / CRT: mientras la pantalla se cierra, la simulación espera
    this.transition.update(dt);
    if (this.transition.blocking) {
      this.clearJustPressed();
      return;
    }

    if (this.state === "main_menu" || this.state === "shop") {
      this.menuTime += dt;
      this.sound.setHoverActive(false);
      this.clearJustPressed();
      return;
    }

    this.updateFloatTexts(dt);

    if (this.state === "level_intro") {
      this.introTimer -= dt;
      if (this.mode) this.mode.introUpdate(dt);
      this.updateCamera(dt);
      if (Math.random() < 0.65 && !(this.mode && this.mode.noIntroBeam)) {
        this.particles.emit(
          this.player.x + Math.random() * this.player.w,
          this.player.y + Math.random() * this.player.h,
          1,
          { color: PALETTE.neonBlue, speedMin: 30, speedMax: 90, gravity: -90 }
        );
      }
      if (this.introTimer <= 0) {
        this.state = "playing";
      }
      this.clearJustPressed();
      return;
    }

    if (this.state !== "playing") {
      this.sound.setHoverActive(false);
      this.clearJustPressed();
      return;
    }

    // Hitstop: congela la simulación unos milisegundos tras un impacto potente
    // (la transformación Giga tiene el suyo propio: congela la acción pero no sus efectos)
    const gigaFreeze = this.giga.freezeTimer > 0;
    if (this.hitstopTimer > 0 || gigaFreeze) {
      if (gigaFreeze) this.giga.updateFreeze(dt, this);
      else this.hitstopTimer -= dt;
      this.clearJustPressed();
      return;
    }

    this.fx.update(dt, this);
    this.style.update(dt, this.player);

    // Calidad automática (60 FPS también en móviles): baja sin luces ni volúmenes si hace falta
    QualityManager.sample(dt);
    this.lighting.enabled = QualityManager.level > 0;
    if (this.bitMultiplierTimer > 0) {
      this.bitMultiplierTimer -= dt;
      if (this.bitMultiplierTimer <= 0) this.bitMultiplier = 1;
    }

    this.elapsedTime += dt;
    this.saveData.stats.playTime += dt;
    if (this.runMode && this.runMode.update) this.runMode.update(this, dt);
    if (this.superCooldown > 0) this.superCooldown -= dt;
    if (this.hasInfiniteSuper()) this.player.superEnergy = this.player.superMax;
    updatePlatforms(this.platforms, dt, this.particles, this.sound);

    const mode = this.mode;
    if (mode) {
      mode.preUpdate(dt);
      if (this.state !== "playing") return;
    }

    if (this.input.superJustPressed) {
      this.triggerSuperAttack();
      this.input.superJustPressed = false;
    }

    if (this.input.abilityJustPressed) {
      if (mode) mode.onAbility();
      else this.sound.playShopError();
    }

    this.refreshNearPlatforms();
    if (this.input.gigaJustPressed) {
      this.input.gigaJustPressed = false;
      const before = this.giga.state;
      this.giga.tryActivate(this);
      if (before !== this.giga.state && this.giga.state === "active") {
        this.saveData.stats.giga += 1;
        Haptics.play("giga");
        Achievements.check(this);
      }
    }
    if (this.input.dashJustPressed) {
      this.input.dashJustPressed = false;
      this.triggerDash(this.input.dashDir);
      this.input.dashDir = 0;
    }
    if (this.input.magnetJustPressed) {
      this.input.magnetJustPressed = false;
      this.magnet.toggle();
    }
    if (!(mode && mode.controlsPlayer)) {
      this.player.mods = mode ? mode.getPlayerMods() : null;
      // AUTO-FIRE: dispara solo mientras haya un enemigo en línea de visión
      const manualShoot = this.input.shootHeld;
      this.autoFireActive = Boolean(this.saveData.autoFire) && !this.inHub && this.enemyInLineOfSight();
      if (this.autoFireActive) this.input.shootHeld = true;
      this.player.update(
        dt,
        this.input,
        this.nearPlatforms,
        this.particles,
        this.projectiles,
        this.sound,
        this.level.airStreams || [],
        this.level.pitY
      );
      this.input.shootHeld = manualShoot;
    }
    if (mode) mode.postPlayerUpdate(dt);
    this.ghost.record(dt);
    this.tutorial.update(dt);
    this.magnet.update(dt);
    this.giga.update(dt, this);
    this.updateArcade();
    this.input.jumpJustPressed = false;
    this.input.abilityJustPressed = false;

    if (this.player.lastShotShake > 0) {
      this.screenShake = Math.max(this.screenShake, this.player.lastShotShake);
      this.player.lastShotShake = 0;
    }
    if (this.player.justLandedHard) {
      this.screenShake = Math.max(this.screenShake, 0.08);
    }

    if (this.player.x + this.player.w > this.level.worldWidth) {
      this.player.x = this.level.worldWidth - this.player.w;
      this.player.vx = 0;
    }

    // Actualizar Data-Bits coleccionables con imán
    const magnetRadius = this.getMagnetRadius() + (mode ? mode.magnetBonus || 0 : 0);
    for (let i = this.dataBits.length - 1; i >= 0; i--) {
      const bit = this.dataBits[i];
      bit.update(dt, this.player, this.platforms, magnetRadius);
      if (bit.collected) {
        const bonus = (this.bitMultiplierTimer > 0 ? this.bitMultiplier : 1) * this.feverMult();
        this.style.add(this, 4, false);
        this.levelBitsEarned += bit.value * bonus;
        this.saveData.dataBits += bit.value * bonus;
        this.saveData.stats.bits += bit.value * bonus;
        this.sound.playCoinPickup();
        this.particles.emit(bit.x + 7, bit.y + 7, 6, {
          color: PALETTE.superGold,
          speedMin: 30,
          speedMax: 100,
          sizeMin: 1.5,
          sizeMax: 3,
          gravity: -40
        });
        this.dataBits.splice(i, 1);
      }
    }

    // Actualizar Súper Ataque activo
    for (let i = this.superBeams.length - 1; i >= 0; i--) {
      const beam = this.superBeams[i];
      beam.update(dt, this.player);
      if (!beam.active) {
        this.superBeams.splice(i, 1);
        continue;
      }

      for (const enemy of this.enemies) {
        if (enemy.alive && !enemy.phased && rectsOverlap(beam, enemy)) {
          this.damageEnemy(enemy, enemy.invulnerable ? 0 : 99, PALETTE.superGold, false);
        }
      }

      for (let j = this.enemyProjectiles.length - 1; j >= 0; j--) {
        const ep = this.enemyProjectiles[j];
        if (rectsOverlap(beam, ep)) {
          this.particles.emit(ep.x, ep.y, 6, { color: PALETTE.neonBlue, gravity: 0 });
          this.enemyProjectiles.splice(j, 1);
        }
      }
    }

    // Caída en foso
    const fellInPit = mode ? mode.checkPit() : this.player.y > this.level.pitY;
    if (fellInPit) {
      this.player.lives = Math.max(0, this.player.lives - 1);
      this.levelHits += 1;
      Haptics.play("fall");
      this.sound.setHoverActive(false);
      this.sound.playDamage();

      if (this.player.lives <= 0) {
        this.handleGameOver();
        return;
      }

      if (this.player.sliding) this.player.endSlide();
      const handled = mode ? mode.respawnAfterFall() : false;
      if (!handled) {
        this.player.x = this.player.safeRespawn.x;
        this.player.y = this.player.safeRespawn.y;
        this.player.gravityDir = this.player.safeRespawn.g || 1;
      }
      this.player.dashTimer = 0;
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.isHovering = false;
      this.player.grounded = false;
      this.player.standingPlatform = null;
      this.player.hoverEnergy = this.player.hoverEnergyMax;
      this.player.hoverDepleted = false;
      this.player.invulnTimer = PHYSICS.invulnDuration;
      this.player.hurtSparkTimer = 0.45;
      this.screenShake = Math.max(this.screenShake, 0.22);

      this.particles.emitSparks(this.player.x + this.player.w / 2, this.player.y + this.player.h / 2, 22);
      this.particles.emit(this.player.x + this.player.w / 2, this.player.y + this.player.h / 2, 12, {
        color: PALETTE.neonBlue,
        speedMin: 60,
        speedMax: 180
      });
    }

    // Daño por pinchos de plasma
    if (this.level.hazards) {
      for (const hz of this.level.hazards) {
        if (rectsOverlap(this.player, hz)) {
          const knockDir = this.player.vx >= 0 ? -1 : 1;
          if (this.damagePlayer(knockDir, -410, 0.22)) return;
        }
      }
    }

    // Peligros propios del modo (pistones, láseres de ritmo, señales...)
    const modeHazards = mode ? mode.getHazards() : null;
    if (modeHazards) {
      for (const hz of modeHazards) {
        if (rectsOverlap(this.player, hz)) {
          const knockDir = this.player.x + this.player.w / 2 < hz.x + hz.w / 2 ? -1 : 1;
          if (this.damagePlayer(knockDir, -380)) return;
        }
      }
    }

    // Daño por barreras láser intermitentes
    if (this.level.laserBarriers) {
      for (const b of this.level.laserBarriers) {
        const state = getLaserBarrierState(b, this.elapsedTime);
        if (state.active && rectsOverlap(this.player, b)) {
          const knockDir = this.player.x + this.player.w / 2 < b.x + b.w / 2 ? -1 : 1;
          if (this.damagePlayer(knockDir, undefined, 0.24)) return;
        }
      }
    }

    // Proyectiles del jugador
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const shot = this.projectiles[i];
      shot.update(dt, this.platforms, this.cameraX, this.cameraY);

      if (shot.active) {
        for (const enemy of this.enemies) {
          if (enemy.alive && !enemy.phased && !enemy.untargetable && rectsOverlap(shot, enemy)) {
            shot.active = false;
            // Torreta Prisma: de frente el prisma desvía el disparo
            if (enemy.deflects && enemy.deflects(shot)) {
              if (enemy.onDeflect) enemy.onDeflect(this, shot);
              break;
            }
            // Cortocircuito aturdido: el disparo lo chuta como proyectil
            if (enemy.onShot && enemy.onShot(this, shot)) break;
            this.damageEnemy(enemy, scaleHitDamage(shot.damage || 1, shot.damageMul, enemy), shot.color || PALETTE.energyOrange, true);
            if (shot.splashRadius > 0) {
              this.triggerSplashDamage(shot.x + shot.w / 2, shot.y + shot.h / 2, shot.splashRadius, 2, enemy, shot.damageMul);
            }
            break;
          }
        }
      } else if (shot.splashRadius > 0) {
        this.triggerSplashDamage(shot.x + shot.w / 2, shot.y + shot.h / 2, shot.splashRadius, 2, null, shot.damageMul);
      }

      if (!shot.active) {
        this.particles.emit(shot.x + shot.w / 2, shot.y + shot.h / 2, 5, {
          color: shot.color || PALETTE.neonBlue,
          speedMin: 30,
          speedMax: 100,
          sizeMin: 1.5,
          sizeMax: 3,
          lifeMin: 0.1,
          lifeMax: 0.2,
          gravity: 0
        });
        this.projectiles.splice(i, 1);
      }
    }

    // Proyectiles enemigos
    const shotMul = this.difficulty().enemyShotSpeedMul;
    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const shot = this.enemyProjectiles[i];
      // Dificultad: los disparos rectos nuevos salen más rápidos (las bombas con caída no)
      if (!shot._diffTuned) {
        shot._diffTuned = true;
        if (shotMul !== 1 && shot.constructor === Projectile) {
          shot.vx *= shotMul;
          shot.vy *= shotMul;
        }
      }
      shot.update(dt, this.platforms, this.cameraX, this.cameraY);

      if (shot.active && rectsOverlap(shot, this.player)) {
        shot.active = false;
        const knockDir = shot.vx >= 0 ? 1 : -1;
        if (this.damagePlayer(knockDir, undefined, 0.22)) return;
      }

      if (!shot.active) {
        this.particles.emit(shot.x + shot.w / 2, shot.y + shot.h / 2, 5, {
          color: PALETTE.energyOrange,
          speedMin: 30,
          speedMax: 95,
          sizeMin: 1.5,
          sizeMax: 3,
          lifeMin: 0.1,
          lifeMax: 0.2,
          gravity: 0
        });
        this.enemyProjectiles.splice(i, 1);
      }
    }

    // Enemigos y daño por láser plantar / contacto
    updatePylonShields(this.enemies);
    let activeEnemies = 0;
    const fireMul = this.level.mode === "beat" ? 1 : this.difficulty().enemyFireRateMul;
    const hoverLaserBox = this.player.getHoverLaserBox(this.platforms);
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      // Frustum culling: los enemigos lejos de la cámara no piensan ni colisionan
      if (!this.enemyInUpdateWindow(enemy)) continue;
      activeEnemies++;
      if (!enemy.engine) {
        // Enemigos creados en mitad del nivel (oleadas, jefes): también conocen el motor
        enemy.engine = this;
        enemy.platforms = this.platforms;
      }
      if (!enemy._diffTuned && !this.inHub) this.tuneEnemy(enemy);
      // Dificultad: cuando un enemigo reinicia su recarga de ataque, la acorta
      const cdShoot = enemy.shootCooldown;
      const cdGen = enemy.cooldown;
      enemy.update(dt, this.player, this.enemyProjectiles);
      if (fireMul !== 1) {
        if (Number.isFinite(cdShoot) && enemy.shootCooldown - cdShoot > 0.2) enemy.shootCooldown *= fireMul;
        if (Number.isFinite(cdGen) && enemy.cooldown - cdGen > 0.2) enemy.cooldown *= fireMul;
      }
      if (!enemy.alive || enemy.phased) continue;

      if (hoverLaserBox && enemy.laserHitCooldown <= 0 && rectsOverlap(hoverLaserBox, enemy)) {
        enemy.laserHitCooldown = 0.35;
        this.damageEnemy(enemy, scaleHitDamage(1, this.player.damageMul, enemy), PALETTE.neonBlue, true);
        if (!enemy.alive) continue;
      }

      // Rayos u otras zonas de daño propias del enemigo
      if (enemy.getHazardBoxes) {
        for (const box of enemy.getHazardBoxes()) {
          if (rectsOverlap(this.player, box)) {
            const knockDir = this.player.x + this.player.w / 2 < box.x + box.w / 2 ? -1 : 1;
            if (this.damagePlayer(knockDir, -380)) return;
          }
        }
      }

      if (enemy.contactDamage !== false && rectsOverlap(this.player, enemy)) {
        const p = this.player;
        const g = p.gravityDir || 1;
        if (enemy.stompable && p.vy * g > 0) {
          // Pisotón: cae sobre el enemigo en el sentido de su gravedad
          const prevFeet = g > 0 ? p.y + p.h - p.vy * dt : p.y - p.vy * dt;
          const surface = g > 0 ? enemy.y : enemy.y + enemy.h;
          if ((g > 0 && prevFeet <= surface + 12) || (g < 0 && prevFeet >= surface - 12)) {
            // Algunos enemigos reaccionan al pisotón (p. ej. Cortocircuito aturdido = trampolín)
            const special = enemy.onStomp ? enemy.onStomp(this) : false;
            if (!special) {
              this.damageEnemy(enemy, 99, PALETTE.superGold, true, true);
              this.saveData.stats.stomps += 1;
            }
            p.vy = -(special ? enemy.bounceVy || 460 : 460) * g;
            p.grounded = false;
            p.scaleX = 1.3;
            p.scaleY = 0.72;
            this.sound.playBounce();
            if (!special) this.addFloatText(enemy.x + enemy.w / 2, enemy.y - 10, "¡PISOTÓN!", PALETTE.superGold);
            this.fx.popup(enemy.x + enemy.w / 2, enemy.y - 24, special ? "ボヨン!" : "ポン!", { sub: special ? "BOYON!" : "PON!", color: special ? "#FDE047" : "#4ADE80", size: special ? 28 : 24 });
            this.sound.playHitConfirm(false);
            this.style.add(this, special ? 50 : 40);
            continue;
          }
        }
        if (enemy.onTouch && enemy.onTouch(this)) continue;
        if (this.giga.active) {
          // Súper-armadura: en vez de recibir daño, CosmoBot aplasta o aparta al enemigo
          this.giga.ram(this, enemy);
          continue;
        }
        const knockDir = p.x + p.w / 2 < enemy.x + enemy.w / 2 ? -1 : 1;
        const wasInvuln = p.invulnTimer > 0;
        if (this.damagePlayer(knockDir, -290)) return;
        if (!wasInvuln && enemy.onHitPlayer) enemy.onHitPlayer(this);
      }
    }

    this.cullStats.enemies = this.enemies.length;
    this.cullStats.enemiesActive = activeEnemies;

    // Holo-Banderas (checkpoints) y cambio de acto
    this.checkpoints.update(dt, this);
    if (this.state !== "playing") return;

    // Piezas de Hardware ocultas
    for (const hw of this.hardwarePieces) {
      hw.update(dt);
      if (hw.collected || !rectsOverlap(this.player, hw)) continue;
      hw.collected = true;
      this.collectHardware(hw);
    }

    // Portal de meta (bloqueado por el modo hasta cumplir su objetivo)
    if (mode && mode.isGoalLocked()) {
      if (mode) mode.postUpdate(dt);
      this.updateCamera(dt);
      return;
    }

    const goalBox = {
      x: this.level.goal.x,
      y: this.level.goal.y - this.level.goal.h,
      w: this.level.goal.w,
      h: this.level.goal.h
    };
    if (rectsOverlap(this.player, goalBox)) {
      this.particles.emit(this.player.x + this.player.w / 2, this.player.y + this.player.h / 2, 26, {
        color: PALETTE.neonBlue,
        speedMin: 80,
        speedMax: 240
      });
      this.handleLevelCompleted();
      return;
    }

    if (mode) mode.postUpdate(dt);
    this.updateCamera(dt);
  }

  collectHardware(hw) {
    const info = HARDWARE_TYPES[hw.type] || HARDWARE_TYPES.chip;
    const cx = hw.x + hw.w / 2;
    const cy = hw.y + hw.h / 2;
    this.particles.emit(cx, cy, 24, { color: info.color, speedMin: 60, speedMax: 220, shape: "geometric", gravity: -40 });
    this.particles.emitRing(cx, cy, 70, info.color, 0.35);
    this.screenShake = Math.max(this.screenShake, 0.12);
    if (hw.owned) {
      this.addBits(5);
      this.addFloatText(cx, cy - 20, `${info.name} (ya obtenida) +◈5`, "#CBD5E1");
      return;
    }
    const key = String(this.level.id);
    if (!this.saveData.hardware) this.saveData.hardware = {};
    const list = this.saveData.hardware[key] || [];
    if (!list.includes(hw.type)) list.push(hw.type);
    this.saveData.hardware[key] = list;
    this.levelHardwareFound.push(hw.type);
    this.fx.popup(cx, cy - 34, "ゲット!", { sub: "GET!", color: info.color, size: 26 });
    this.style.add(this, 70);
    this.sound.playHardware();
    this.addFloatText(cx, cy - 20, `¡${info.name.toUpperCase()}!`, info.color);
    Haptics.play("hardware");
    SaveManager.save(this.saveData);
    // Cada pieza es también una pieza de Holo-Puzle (js/core/puzzles.js)
    Puzzles.onPieceCollected(this, this.level.id, hw.type, cx, cy);
    HardwareRewards.check(this);
    Achievements.check(this);
  }

  updateFloatTexts(dt) {
    for (let i = this.floatTexts.length - 1; i >= 0; i--) {
      const ft = this.floatTexts[i];
      ft.life -= dt;
      ft.y -= 34 * dt;
      if (ft.life <= 0) this.floatTexts.splice(i, 1);
    }
  }

  drawFloatTexts(ctx) {
    if (!this.floatTexts.length) return;
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "900 15px 'Segoe UI', sans-serif";
    for (const ft of this.floatTexts) {
      const a = clamp(ft.life / ft.maxLife, 0, 1);
      const sx = ft.x - this.cameraX;
      ctx.globalAlpha = Math.min(1, a * 1.6);
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(2, 6, 23, 0.85)";
      ctx.strokeText(ft.text, sx, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, sx, ft.y);
    }
    ctx.restore();
  }

  drawHardwareHUD(ctx) {
    if (!this.hardwarePieces.length) return;
    const x = 14;
    const y = 70;
    const w = 34 * this.hardwarePieces.length + 16;
    drawRoundedRect(ctx, x, y, w, 38, 9);
    ctx.fillStyle = "rgba(15, 23, 42, 0.84)";
    ctx.fill();
    ctx.strokeStyle = "rgba(250, 204, 21, 0.4)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    this.hardwarePieces.forEach((hw, i) => {
      const got = hw.collected || hw.owned;
      drawHardwareIcon(ctx, hw.type, x + 25 + i * 34, y + 19, 22, got ? 1 : 0.22);
    });
  }

  /* Fuentes de luz de la escena (coordenadas mundo-pantalla: x − cameraX, y de mundo) */
  collectLights() {
    const L = this.lighting;
    L.begin();
    const camX = this.cameraX;
    const hex = (c, fb) => (/^#[0-9a-f]{6}$/i.test(c || "") ? c : fb);
    const visible = (sx) => sx > -320 && sx < CANVAS_WIDTH + 320;
    const p = this.player;
    const px = p.x + p.w / 2 - camX;
    const py = p.y + p.h / 2;
    const skin = p.skin || SKINS.standard;
    L.add(px, py, 240, hex(skin.laserColor, "#7DD3FC"), 0.8, false);
    if (p.dashTimer > 0 || p.trailBoost) L.add(px, py, 150, "#FFFFFF", 0.55, true);
    if (p.isHovering) L.add(px, p.y + p.h + 40, 120, hex(skin.laserColor, "#00F0FF"), 0.7, true);
    this.giga.addLights(L, p, camX);
    for (const s of this.projectiles) {
      const sx = s.x + s.w / 2 - camX;
      if (visible(sx)) L.add(sx, s.y + s.h / 2, 95, hex(s.color, "#7DD3FC"), 0.75, true);
    }
    for (const s of this.enemyProjectiles) {
      const sx = s.x + s.w / 2 - camX;
      if (visible(sx)) L.add(sx, s.y + s.h / 2, 85, hex(s.color, "#FB923C"), 0.7, true);
    }
    for (const b of this.superBeams) {
      L.add(b.x + b.w / 2 - camX, b.y + b.h / 2, 420, "#FACC15", 0.8, false);
    }
    for (const en of this.enemies) {
      if (!en.alive || en.phased || en.lightOff) continue;
      const info = ENEMY_LIGHTS[en.type];
      if (!info) continue;
      const sx = en.x + en.w / 2 - camX;
      if (!visible(sx) || en.y + en.h < this.cameraY - 320 || en.y > this.cameraY + CANVAS_HEIGHT + 320) continue;
      const flicker = en.type === "kamikaze-circuit" || en.type === "short-circuit" ? 0.85 + Math.random() * 0.3 : 1;
      L.add(sx, en.y + en.h / 2, info.r, info.color, info.i * flicker, true);
    }
    for (const bit of this.dataBits) {
      const sx = bit.x + 7 - camX;
      if (visible(sx)) L.add(sx, bit.y + 7, 55, "#FACC15", 0.45, false);
    }
    for (const hw of this.hardwarePieces) {
      if (hw.collected) continue;
      const sx = hw.x + hw.w / 2 - camX;
      const info = HARDWARE_TYPES[hw.type];
      if (visible(sx) && info) L.add(sx, hw.y + hw.h / 2, 90, hex(info.color, "#FACC15"), 0.55, true);
    }
    const goal = this.level.goal;
    if (goal && !(this.mode && this.mode.isGoalLocked())) {
      const sx = goal.x + goal.w / 2 - camX;
      if (visible(sx)) L.add(sx, goal.y + goal.h / 2, 260, "#00F0FF", 0.75, true);
    }
    this.checkpoints.addLights(L, camX);
    this.magnet.addLights(L, camX);
    if (this.mode && this.mode.addLights) this.mode.addLights(L);
  }

  /* Insignia del bonus x2 del Glitch-Mimic */
  drawBitMultiplierBadge(ctx) {
    if (this.bitMultiplierTimer <= 0) return;
    const x = CANVAS_WIDTH / 2 - 70;
    const y = 74;
    ctx.save();
    drawRoundedRect(ctx, x, y, 140, 30, 9);
    ctx.fillStyle = "rgba(46, 16, 101, 0.88)";
    ctx.fill();
    ctx.strokeStyle = "#E879F9";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#F5D0FE";
    ctx.font = "900 14px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`◈ BITS x${this.bitMultiplier} · ${Math.ceil(this.bitMultiplierTimer)} s`, CANVAS_WIDTH / 2, y + 20);
    ctx.fillStyle = "#E879F9";
    ctx.fillRect(x + 8, y + 25, 124 * clamp(this.bitMultiplierTimer / 12, 0, 1), 2);
    ctx.restore();
  }

  render() {
    const ctx = this.ctx;
    GFX.beginFrame(ctx); // matriz base = escala de nitidez (js/core/gfx.js)

    if (this.state === "main_menu" || this.state === "shop") {
      drawTitleMenuScene(ctx, this.menuTime, this.saveData.equippedSkin);
      this.transition.draw(ctx);
      this.drawOverlaysTop(ctx);
      return;
    }

    const mode = this.mode;
    const camX = this.cameraX;
    const camY = this.cameraY;
    ctx.save();

    // Sacudida direccional: oscila a lo largo del eje del impacto con un poco de ruido
    if (this.screenShake > 0) {
      const amp = this.screenShake * 15 * A11Y.shakeMul; // Ajustes → menos temblor
      const d = this.shakeDir;
      const directional = Math.abs(d.x) + Math.abs(d.y) > 0;
      const osc = Math.sin(this.shakeTime * CAMERA_FX.shakeFrequency);
      const noise = directional ? 0.35 : 1;
      ctx.translate(
        (directional ? d.x * osc * amp : 0) + (Math.random() - 0.5) * amp * noise,
        (directional ? d.y * osc * amp : 0) + (Math.random() - 0.5) * amp * noise
      );
    } else if (this.shakeDir.x || this.shakeDir.y) {
      this.shakeDir = { x: 0, y: 0 };
    }

    // Zoom del jugador: amplía el rectángulo calculado en updateUserZoom (el HUD no se amplía)
    const zv = this.zoomView;
    if (zv && zv.z > 1.001) {
      ctx.scale(zv.z, zv.z);
      ctx.translate(-zv.x, -zv.y);
    }

    // 1. Fondo en espacio de pantalla (planos lejanos) + niebla atmosférica
    if (!(mode && mode.drawBackground(ctx))) {
      drawBackground(ctx, this.level, camX, this.elapsedTime, camY);
    }
    if (!(mode && mode.noAtmosphere)) Renderer25D.drawAtmosphere(ctx, this.level);

    // 2. Mundo (Z = 1): inclinación de cámara + dolly zoom centrados en pantalla
    ctx.save();
    const tilt = this.cameraTilt;
    const cz = this.cameraZoom;
    if (Math.abs(tilt) > 0.0004 || Math.abs(cz - 1) > 0.0005) {
      ctx.translate(CANVAS_WIDTH * 0.5, CANVAS_HEIGHT * 0.5);
      ctx.rotate(tilt);
      ctx.scale(cz, cz);
      ctx.translate(-CANVAS_WIDTH * 0.5, -CANVAS_HEIGHT * 0.5);
    }
    ctx.translate(0, -camY);
    drawWorldHints(ctx, this.level.hints, camX);
    drawAirStreams(ctx, this.level.airStreams, camX, this.elapsedTime);
    if (mode) mode.drawWorldBack(ctx);

    // Orden del pintor: volúmenes extruidos → caras frontales → rim light
    Renderer25D.drawPlatformVolumes(ctx, this.level, this.platforms, camX, camY);
    drawPlatforms(ctx, this.level, this.platforms, camX, this.elapsedTime, camY);
    Renderer25D.drawRimLights(ctx, this.level, this.platforms, camX, camY);
    drawLaserBarriers(ctx, this.level.laserBarriers, camX, this.elapsedTime);
    drawHazards(ctx, this.level.hazards, camX, this.elapsedTime);
    if (!(mode && mode.isGoalLocked())) {
      drawGoalPortal(ctx, this.level.goal, camX, this.elapsedTime, this.level.theme.style !== "orbital");
    }
    this.checkpoints.draw(ctx, camX, camY, this.elapsedTime);

    for (const hw of this.hardwarePieces) hw.draw(ctx, camX);
    for (const bit of this.dataBits) bit.draw(ctx, camX);

    const dmx = CULLING.drawMarginX;
    const dmy = CULLING.drawMarginY;
    for (const enemy of this.enemies) {
      // Frustum culling de dibujo (el margen cubre rayos largos como el de la Torreta Prisma)
      if (CULLING.enabled && !enemy.alwaysActive && (enemy.x + enemy.w < camX - dmx || enemy.x > camX + CANVAS_WIDTH + dmx || enemy.y + enemy.h < camY - dmy || enemy.y > camY + CANVAS_HEIGHT + dmy)) continue;
      if (enemy.phased) {
        // Enemigo de la otra dimensión: silueta tenue
        ctx.save();
        ctx.globalAlpha = 0.18;
        enemy.draw(ctx, camX);
        ctx.restore();
        continue;
      }
      // Capa trasera oscurecida (volumen) y después el enemigo
      const ex = enemy.x + enemy.w / 2 - camX;
      if (enemy.alive && !enemy.noSlices && enemy.w < 150 && ex > -120 && ex < CANVAS_WIDTH + 120 && !enemy.untargetable) {
        Renderer25D.drawSlices(ctx, ex, enemy.y + enemy.h / 2, camY, (c) => enemy.draw(c, camX));
      }
      enemy.draw(ctx, camX);
    }
    if (mode) mode.drawWorldFront(ctx);

    // Haz vertical de teletransporte al inicio de cada nivel
    if (this.state === "level_intro" && !(mode && mode.noIntroBeam)) {
      const beamProgress = clamp(this.introTimer / this.introDuration, 0, 1);
      const px = this.player.x - camX + this.player.w / 2;
      const beamW = 8 + beamProgress * 34;
      ctx.save();
      ctx.globalAlpha = beamProgress * 0.85;
      ctx.fillStyle = PALETTE.neonBlue;
      ctx.shadowColor = PALETTE.neonBlue;
      ctx.shadowBlur = 22;
      ctx.fillRect(px - beamW / 2, camY - 40, beamW, this.player.y + this.player.h - camY + 40);
      ctx.fillStyle = PALETTE.white;
      ctx.fillRect(px - beamW * 0.18, camY - 40, beamW * 0.36, this.player.y + this.player.h - camY + 40);
      ctx.restore();
    }

    if (!(mode && mode.drawPlayer(ctx))) {
      const p = this.player;
      p._noShadow = true;
      Renderer25D.drawSlices(ctx, p.x + p.w / 2 - camX, p.y + p.h / 2, camY, (c) => p.draw(c, camX, this.platforms));
      p._noShadow = false;
      p.draw(ctx, camX, this.platforms);
    }
    this.ghost.draw(ctx, camX);
    this.drawPlasmaShield(ctx, camX);
    if (mode) mode.drawWorldTop(ctx);

    // 3. Iluminación dinámica (multiply + halos aditivos)
    if (this.lighting.enabled && Renderer25D.enabled && !(mode && mode.noLighting)) {
      this.collectLights();
      this.lighting.apply(ctx, ctx.getTransform());
    }

    // 4. Emisivos por encima de la luz: disparos, rayos, partículas y textos
    for (const shot of this.projectiles) shot.draw(ctx, camX);
    for (const shot of this.enemyProjectiles) shot.draw(ctx, camX);
    for (const beam of this.superBeams) beam.draw(ctx, camX);
    this.magnet.draw(ctx, camX); // haz magnético, objetos levitando / lanzados y retícula
    this.particles.draw(ctx, camX, camY);
    this.cullStats.particlesCulled = this.particles.culled || 0;
    if (A11Y.contrast) this.drawContrastOutlines(ctx, camX);
    if (this.debug) this.debug.drawWorld(ctx, camX);
    this.drawFloatTexts(ctx);
    this.fx.drawWorld(ctx, camX);
    ctx.restore();

    // 5. Primer plano (Z = 1.35): pasa por delante de CosmoBot
    if (!(mode && mode.noForeground)) {
      Renderer25D.drawForeground(ctx, this.level, camX, camY, this.elapsedTime);
    }
    ctx.restore();

    if (mode) mode.postProcess(ctx);

    // Líneas de velocidad y destello de impacto (pantalla), por debajo del HUD
    const czr = this.cameraZoom;
    const zvr = this.zoomView;
    this.fx.drawScreen(ctx, (x, y) => {
      let sx = (x - camX - CANVAS_WIDTH / 2) * czr + CANVAS_WIDTH / 2;
      let sy = (y - camY - CANVAS_HEIGHT / 2) * czr + CANVAS_HEIGHT / 2;
      if (zvr && zvr.z > 1.001) {
        sx = (sx - zvr.x) * zvr.z;
        sy = (sy - zvr.y) * zvr.z;
      }
      return { x: sx, y: sy };
    });

    const counts = this.countDefeated();
    drawHUD(ctx, this.player, this.level, counts.total - counts.defeated, counts.total, this.elapsedTime, {
      criticalMode: this.saveData.criticalCoreMode,
      totalDataBits: this.saveData.dataBits,
      levelBits: 0,
      energyLabel: mode ? mode.energyLabel() : null
    });
    if (this.saveData.gigaCoreOwned && !this.inHub) drawGigaHUD(ctx, this.giga, this.elapsedTime);
    this.drawHardwareHUD(ctx);
    this.drawBitMultiplierBadge(ctx);
    if (!this.inHub) this.style.draw(ctx, this.elapsedTime);
    this.checkpoints.drawHUD(ctx, this);
    if (mode) mode.drawHUD(ctx);
    this.tutorial.drawHUD(ctx);
    if (this.runMode && this.runMode.drawHUD) this.runMode.drawHUD(this, ctx);

    if (this.state === "level_intro" && !(mode && mode.noIntroSplash)) {
      drawLevelIntroSplash(ctx, this.level, this.introTimer, this.introDuration, this.saveData.criticalCoreMode);
    }

    // Transición iris centrada en CosmoBot (posición en pantalla)
    if (this.transition.active) {
      const p = this.player;
      const fx = (p.x + p.w / 2 - camX - CANVAS_WIDTH / 2) * this.cameraZoom + CANVAS_WIDTH / 2;
      const fy = (p.y + p.h / 2 - camY - CANVAS_HEIGHT / 2) * this.cameraZoom + CANVAS_HEIGHT / 2;
      this.transition.draw(ctx, fx, fy);
    }
    this.drawOverlaysTop(ctx);
  }

  /* Capa superior de pantalla: contador de FPS (Ajustes) y panel de depuración */
  drawOverlaysTop(ctx) {
    if (this.saveData.settings.showFps || this.debug) GFX.drawFps(ctx);
    if (this.debug) this.debug.drawScreen(ctx);
  }

  /* Burbuja del consumible Escudo de Plasma alrededor de CosmoBot */
  drawPlasmaShield(ctx, camX) {
    const p = this.player;
    if (!p || !p.plasmaShield) return;
    const cx = p.x + p.w / 2 - camX;
    const cy = p.y + p.h / 2;
    const r = Math.max(p.w, p.h) * 0.72;
    const t = this.elapsedTime;
    ctx.save();
    ctx.globalAlpha = 0.18 + Math.sin(t * 5) * 0.05;
    ctx.fillStyle = "#A5F3FC";
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.75;
    ctx.strokeStyle = "#E0FFFF";
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 6]);
    ctx.lineDashOffset = -t * 30;
    ctx.stroke();
    ctx.restore();
  }

  /* Alto contraste: contorno blanco y negro alrededor de todo lo que hace daño */
  drawContrastOutlines(ctx, camX) {
    const boxes = [];
    for (const s of this.enemyProjectiles) if (s.active !== false) boxes.push(s);
    if (this.level.hazards) for (const h of this.level.hazards) boxes.push(h);
    if (this.level.laserBarriers) {
      for (const b of this.level.laserBarriers) if (getLaserBarrierState(b, this.elapsedTime).active) boxes.push(b);
    }
    const mh = this.mode ? this.mode.getHazards() : null;
    if (mh) for (const h of mh) boxes.push(h);
    for (const en of this.enemies) {
      if (!en.alive || en.phased) continue;
      if (en.getHazardBoxes) for (const b of en.getHazardBoxes()) boxes.push(b);
    }
    ctx.save();
    for (const b of boxes) {
      const x = b.x - camX;
      if (x + b.w < -20 || x > CANVAS_WIDTH + 20) continue;
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#000000";
      ctx.strokeRect(x - 2, b.y - 2, b.w + 4, b.h + 4);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#FFFFFF";
      ctx.strokeRect(x - 2, b.y - 2, b.w + 4, b.h + 4);
    }
    // Enemigos: marca magenta (se distingue del naranja y del cian en daltonismo)
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#FF2BD6";
    for (const en of this.enemies) {
      if (!en.alive || en.phased || en.untargetable) continue;
      const x = en.x - camX;
      if (x + en.w < -20 || x > CANVAS_WIDTH + 20) continue;
      ctx.strokeRect(x - 3, en.y - 3, en.w + 6, en.h + 6);
    }
    ctx.restore();
  }
}
