"use strict";
/* Protagonista: CosmoBot */

/* =======================================================================
   8. PROTAGONISTA: COSMOBOT (Con barra de Súper Ataque)
   ======================================================================= */
/* Tamaño base de la hitbox (de pie). El Modo Giga la escala con resize(). */
const COSMO_SIZE = { w: 30, h: 44 };

class CosmoBotPlayer {
  constructor(spawn, config = {}) {
    this.w = COSMO_SIZE.w;
    this.h = COSMO_SIZE.h;
    this.reset(spawn, config);
  }

  reset(spawn, config = {}) {
    this.x = spawn.x;
    this.y = spawn.y;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.grounded = false;
    this.standingPlatform = null;

    this.maxLives = config.maxLives || 3;
    this.lives = this.maxLives;
    this.invulnDuration = config.invulnDuration || PHYSICS.invulnDuration; // depende de la dificultad
    this.hoverEnergyMax = config.hoverEnergyMax || PHYSICS.hoverEnergyMax;
    this.hoverRechargePerSec = config.hoverRechargePerSec || PHYSICS.hoverRechargePerSec;
    this.equippedWeapon = config.equippedWeapon || "blaster";
    this.weaponStats = config.weaponStats || null; // arma con las mejoras de la Armería (getWeaponStats)
    this.plasmaShield = 0;                         // cargas del consumible Escudo de Plasma
    this.skin = SKINS[config.skinId] || SKINS.standard;

    this.hoverEnergy = this.hoverEnergyMax;
    this.isHovering = false;
    this.hoverDepleted = false;
    this.groundRechargeTimer = 0;
    this.jumpElapsed = 0;
    this.hasReleasedJumpSinceTakeoff = false;

    // Barra de Súper Ataque (0..100)
    this.superEnergy = 0;
    this.superMax = PHYSICS.superMax;

    this.fireCooldown = 0;
    this.invulnTimer = 0;
    this.hurtSparkTimer = 0;
    this.walkCycle = 0;
    this.idleTime = 0;
    this.hoverPulse = 0;
    this.recoilTimer = 0;
    this.scaleX = 1;
    this.scaleY = 1;
    this.scaleVelX = 0;           // velocidades del muelle de squash & stretch
    this.scaleVelY = 0;
    this.coyoteTimer = 0;         // Coyote Time: aún puedes saltar 90 ms después de dejar el suelo
    this.jumpBufferTimer = 0;     // Jump Buffering: un salto pulsado 100 ms antes de aterrizar cuenta
    this.antennaAngle = 0;
    this.antennaVel = 0;
    // Identidad CosmoBot: bobina de la antena (muelle vertical), mareo al recibir daño y latido del núcleo
    this.coilStretch = 0;
    this.coilVel = 0;
    this.dizzyTimer = 0;
    this.beatPhase = 0;
    this.prevVy = 0;

    // Estela de movimiento (Trail) + eventos de impacto para cámara
    this.trail = [];
    this.trailTimer = 0;
    this.lastShotShake = 0;
    this.lastShotDir = 1;
    this.justLandedHard = false;

    // Expansión S6-S10: gravedad invertible, dash, deslizamiento, escudo y modificadores
    this.gravityDir = 1;          // 1 = normal (Norte/Azul), -1 = invertida (Sur/Rojo)
    this.mods = null;             // Modificadores de física que aplica el modo del nivel
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.dashDir = 1;
    this.airDashUsed = false;
    this.slideTimer = 0;
    this.shieldActive = false;

    // Modo Giga-CosmoBot (lo gobierna GigaCore): escala de la hitbox, escala visual con muelle,
    // multiplicador de daño y parpadeo de aviso de la armadura
    this.sizeScale = 1;
    this.bodyScale = 1;
    this.bodyScaleVel = 0;
    this.damageMul = 1;
    this.gigaActive = false;
    this.gigaBlink = false;
    this.justLanded = false;

    this.safeRespawn = { x: spawn.x, y: spawn.y, g: 1 };
  }

  /* Temporizadores compartidos (se usan también cuando un modo controla al jugador) */
  tickTimers(dt) {
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.hurtSparkTimer > 0) this.hurtSparkTimer -= dt;
    if (this.recoilTimer > 0) this.recoilTimer -= dt;
    this.hoverPulse += dt * 22;
    this.idleTime += dt;
    this.stepSquash(dt);
    this.stepCosmo(dt, null);
  }

  /* Antena-bobina con física de muelle (se comprime al subir, se estira al caer y rebota al aterrizar),
     temporizador de mareo y fase del latido del núcleo (sigue el compás de la música si suena). */
  stepCosmo(dt, sound) {
    const h = Math.min(dt, 1 / 30);
    const dVy = this.vy - this.prevVy;
    this.prevVy = this.vy;
    const target = clamp(this.vy * 0.0009, -0.38, 0.5);
    this.coilVel += ((target - this.coilStretch) * 170 - this.coilVel * 9) * h;
    // Los cambios bruscos de velocidad (salto, aterrizaje) sacuden la bobina
    this.coilVel += clamp(dVy * 0.004, -1.6, 1.6);
    this.coilStretch = clamp(this.coilStretch + this.coilVel * h, -0.5, 0.75);
    if (this.dizzyTimer > 0) this.dizzyTimer -= dt;
    const mb = sound && sound.getMusicBeat ? sound.getMusicBeat() : null;
    this.beatPhase = mb != null ? mb - Math.floor(mb) : (this.idleTime * 2) % 1;
  }

  /* Squash & Stretch con física de muelle (spring): los impulsos de salto, aterrizaje o dash
     deforman a CosmoBot y el muelle la devuelve a su forma con un pequeño rebote elástico.
     En el aire se estira un poco según la velocidad vertical. */
  stepSquash(dt) {
    let targetY = 1;
    let targetX = 1;
    if (!this.grounded && !this.isHovering && this.dashTimer <= 0) {
      const stretch = Math.min(0.1, Math.abs(this.vy) / 4200);
      targetY = 1 + stretch;
      targetX = 1 - stretch * 0.6;
    }
    const K = 360; // rigidez
    const D = 15;  // amortiguación (subamortiguado → rebote)
    const h = Math.min(dt, 1 / 30);
    this.scaleVelY += ((targetY - this.scaleY) * K - this.scaleVelY * D) * h;
    this.scaleVelX += ((targetX - this.scaleX) * K - this.scaleVelX * D) * h;
    this.scaleY = clamp(this.scaleY + this.scaleVelY * h, 0.55, 1.5);
    this.scaleX = clamp(this.scaleX + this.scaleVelX * h, 0.55, 1.5);
  }

  /* Dash horizontal (Fábrica de Ritmo): 1 en el aire hasta tocar suelo */
  startDash() {
    if (this.dashCooldown > 0 || this.dashTimer > 0 || this.slideTimer > 0) return false;
    if (!this.grounded && this.airDashUsed) return false;
    this.dashStartEvent = true; // el motor lo consume (onomatopeya + estilo)
    this.dashTimer = 0.17;
    this.dashCooldown = 0.42;
    this.dashDir = this.facing;
    if (!this.grounded) this.airDashUsed = true;
    this.isHovering = false;
    this.scaleX = 1.34;
    this.scaleY = 0.76;
    this.scaleVelX = 0;
    this.scaleVelY = 0;
    return true;
  }

  /* Altura de pie con la escala actual (el deslizamiento la reduce a la mitad) */
  standH() {
    return Math.round(COSMO_SIZE.h * this.sizeScale);
  }

  /* Deslizamiento bajo señales (Tren de Datos) */
  startSlide() {
    if (!this.grounded || this.sliding || this.gravityDir < 0) return false;
    const half = Math.round(this.standH() / 2);
    this.sliding = true;
    this.slideTimer = 0.55;
    this.y += this.h - half;
    this.h = half;
    return true;
  }

  endSlide() {
    if (!this.sliding) return;
    this.sliding = false;
    this.slideTimer = 0;
    this.y -= this.standH() - this.h;
    this.h = this.standH();
  }

  /* Cambia la escala de la hitbox conservando los pies (el techo con gravedad invertida) y el
     centro. Antes de crecer comprueba techo y paredes: si no cabe, prueba pequeños desplazamientos
     laterales y, si tampoco hay hueco, no cambia nada y devuelve false (GigaCore lo reintenta). */
  resize(scale, platforms) {
    if (this.sliding) this.endSlide();
    const w = Math.round(COSMO_SIZE.w * scale);
    const h = Math.round(COSMO_SIZE.h * scale);
    const g = this.gravityDir || 1;
    const y = g > 0 ? this.y + this.h - h : this.y;
    const left = this.x + this.w / 2 - w / 2;
    const growing = w > this.w || h > this.h;
    const offsets = growing ? [0, -8, 8, -16, 16, -26, 26] : [0];
    const box = { x: 0, y, w, h };
    for (const off of offsets) {
      box.x = Math.max(0, left + off);
      let blocked = false;
      if (growing) {
        for (const plat of platforms) {
          if (plat.active !== false && rectsOverlap(box, plat)) {
            blocked = true;
            break;
          }
        }
      }
      if (blocked) continue;
      this.x = box.x;
      this.y = y;
      this.w = w;
      this.h = h;
      this.sizeScale = scale;
      return true;
    }
    return false;
  }

  addSuperCharge(amount, sound) {
    const prevReady = this.superEnergy >= this.superMax;
    this.superEnergy = Math.min(this.superMax, this.superEnergy + amount);
    if (!prevReady && this.superEnergy >= this.superMax) {
      sound.playSuperReady();
    }
  }

  getHoverLaserBox(platforms) {
    if (!this.isHovering) return null;
    let reach = PHYSICS.hoverLaserReach;
    const beamLeft = this.x + 5;
    const beamW = this.w - 10;

    // Gravedad invertida: el láser plantar apunta hacia arriba (los pies miran al techo)
    if (this.gravityDir < 0) {
      const headY = this.y;
      for (const plat of platforms) {
        if (plat.active === false) continue;
        const overlapsX = beamLeft < plat.x + plat.w && beamLeft + beamW > plat.x;
        if (overlapsX && plat.y + plat.h <= headY) {
          reach = Math.min(reach, headY - (plat.y + plat.h));
        }
      }
      if (reach <= 4) return null;
      return { x: beamLeft, y: headY - reach, w: beamW, h: reach };
    }

    const feetY = this.y + this.h;
    for (const plat of platforms) {
      if (plat.active === false) continue;
      const overlapsX = beamLeft < plat.x + plat.w && beamLeft + beamW > plat.x;
      if (overlapsX && plat.y >= feetY) {
        reach = Math.min(reach, plat.y - feetY);
      }
    }

    if (reach <= 4) return null;
    return { x: beamLeft, y: feetY, w: beamW, h: reach };
  }

  update(dt, input, platforms, particles, projectiles, sound, airStreams = [], pitY = 655) {
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.hurtSparkTimer > 0) {
      this.hurtSparkTimer -= dt;
      if (Math.random() < 0.55) {
        particles.emitSparks(this.x + this.w / 2, this.y + this.h / 2, 2);
      }
    }
    if (this.recoilTimer > 0) this.recoilTimer -= dt;
    this.hoverPulse += dt * 22;
    this.idleTime += dt;

    // Squash & stretch con muelle
    this.stepSquash(dt);

    // Física de resorte para la antena de CosmoBot
    const targetAnt = clamp(-this.vx * 0.0018 + (this.vy * 0.0007), -0.65, 0.65);
    this.antennaVel += (targetAnt - this.antennaAngle) * 120 * dt;
    this.antennaVel *= Math.exp(-8 * dt);
    this.antennaAngle += this.antennaVel * dt;
    this.stepCosmo(dt, sound);

    // Acompañar plataforma móvil (horizontal o vertical)
    if (this.grounded && this.standingPlatform && this.standingPlatform.kind === "moving") {
      this.x += this.standingPlatform.deltaX;
      this.y += this.standingPlatform.deltaY;
    }

    // Modificadores del modo de nivel (hielo, overdrive, física 8-bits, gravedad invertida...)
    const m = this.mods || {};
    const g = this.gravityDir || 1;
    const maxSpeed = PHYSICS.maxSpeedX * (m.maxSpeedMul || 1);
    if (this.dashCooldown > 0) this.dashCooldown -= dt;
    if (this.grounded) this.airDashUsed = false;

    // Movimiento horizontal
    let moveInput = 0;
    if (input.left) moveInput -= 1;
    if (input.right) moveInput += 1;

    if (this.dashTimer > 0) {
      // Dash: velocidad fija, sin gravedad
      this.dashTimer -= dt;
      this.vx = this.dashDir * 640 * (m.maxSpeedMul || 1);
      this.vy = 0;
    } else if (this.sliding) {
      // Deslizamiento: impulso decreciente en la dirección de la mirada
      this.slideTimer -= dt;
      this.vx = this.facing * (250 + 200 * clamp(this.slideTimer / 0.55, 0, 1)) * (m.maxSpeedMul || 1);
      if (this.slideTimer <= 0 || !this.grounded) this.endSlide();
    } else if (m.rigid) {
      // Física 8-BITS: velocidad instantánea, sin inercia
      if (moveInput !== 0) this.facing = moveInput;
      this.vx = moveInput * maxSpeed;
    } else if (moveInput !== 0) {
      this.facing = moveInput;
      const accel = PHYSICS.moveAccel * (m.accelMul || 1) * (this.grounded ? 1 : PHYSICS.airControl);
      this.vx += moveInput * accel * dt;
      this.vx = clamp(this.vx, -maxSpeed, maxSpeed);
    } else {
      const decel = PHYSICS.moveDecel * (m.decelMul || 1) * (this.grounded ? 1 : 0.45);
      if (Math.abs(this.vx) <= decel * dt) {
        this.vx = 0;
      } else {
        this.vx -= Math.sign(this.vx) * decel * dt;
      }
    }

    // Controles "forgiving": Coyote Time (90 ms) + Jump Buffering (100 ms)
    if (this.grounded) this.coyoteTimer = 0.09;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    if (input.jumpJustPressed) this.jumpBufferTimer = 0.1;
    else this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    const canJumpNow = this.grounded || this.coyoteTimer > 0;
    // Salto "perfecto": pulsado en el aire y ejecutado al tocar suelo gracias al buffer
    if (input.jumpJustPressed) this.jumpPressedAirborne = !canJumpNow;

    // Salto inicial (con estiramiento squash & stretch)
    if (this.jumpBufferTimer > 0 && canJumpNow && this.sliding) {
      this.endSlide();
    }
    if (this.jumpBufferTimer > 0 && canJumpNow && this.dashTimer <= 0) {
      if (this.jumpPressedAirborne && !input.jumpJustPressed) this.perfectJumpEvent = true;
      this.jumpPressedAirborne = false;
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
      this.vy = PHYSICS.jumpVelocity * (m.jumpMul || 1) * g;
      this.grounded = false;
      this.standingPlatform = null;
      this.jumpElapsed = 0;
      this.hasReleasedJumpSinceTakeoff = !input.jumpHeld; // salto con buffer: soltado antes de aterrizar
      this.isHovering = false;
      this.scaleX = 0.78;
      this.scaleY = 1.26;
      this.scaleVelX = 0;
      this.scaleVelY = 0;
      sound.playJump();

      particles.emit(this.x + this.w / 2, this.y + this.h, 7, {
        color: PALETTE.neonBlue,
        speedMin: 40,
        speedMax: 120,
        angleMin: Math.PI * 1.1,
        angleMax: Math.PI * 1.9,
        gravity: 100
      });
    }

    if (!this.grounded) {
      this.jumpElapsed += dt;
      if (!input.jumpHeld) {
        this.hasReleasedJumpSinceTakeoff = true;
      }
    }

    // Detectar corriente de aire ascendente (Nivel 5)
    let activeAirStream = null;
    if (airStreams && airStreams.length > 0) {
      for (const stream of airStreams) {
        if (rectsOverlap(this, stream)) {
          activeAirStream = stream;
          break;
        }
      }
    }

    // Láser plantar (en corrientes ascendentes no gasta energía láser)
    const canActivateHover =
      !m.noHover &&
      this.dashTimer <= 0 &&
      !this.grounded &&
      input.jumpHeld &&
      !this.hoverDepleted &&
      this.hoverEnergy > 0 &&
      (this.vy * g >= -25 || this.hasReleasedJumpSinceTakeoff || this.jumpElapsed > 0.24);

    if (canActivateHover) {
      this.isHovering = true;
      if (!activeAirStream) {
        this.hoverEnergy = Math.max(0, this.hoverEnergy - PHYSICS.hoverDrainPerSec * dt);
        if (this.hoverEnergy <= 0) {
          this.isHovering = false;
          this.hoverDepleted = true;
        }
      }
    } else {
      this.isHovering = false;
    }

    if (activeAirStream) {
      this.hoverDepleted = false;
    }

    sound.setHoverActive(this.isHovering);

    if (activeAirStream) {
      const targetUpVy = -(activeAirStream.liftSpeed || 430);
      this.vy = Math.max(targetUpVy, this.vy - 2600 * dt);
      this.grounded = false;
      this.standingPlatform = null;

      if (Math.random() < 0.45) {
        particles.emit(this.x + Math.random() * this.w, this.y + this.h, 1, {
          color: PALETTE.neonBlue,
          speedMin: 120,
          speedMax: 220,
          sizeMin: 1.5,
          sizeMax: 3,
          lifeMin: 0.16,
          lifeMax: 0.28,
          angleMin: -Math.PI * 0.6,
          angleMax: -Math.PI * 0.4,
          gravity: -80
        });
      }
    } else if (this.dashTimer > 0) {
      // Dash: suspendido en el aire
    } else if (this.isHovering) {
      // Velocidad "de caída" relativa a la gravedad actual (funciona también invertida)
      let fallV = this.vy * g;
      if (fallV > PHYSICS.hoverMaxFallSpeed) {
        fallV = Math.max(PHYSICS.hoverMaxFallSpeed, fallV - 2400 * dt);
      } else {
        fallV += PHYSICS.gravity * 0.12 * dt;
      }
      this.vy = fallV * g;

      if (Math.random() < 0.65) {
        particles.emit(this.x + 8 + Math.random() * 14, g > 0 ? this.y + this.h + 4 : this.y - 4, 1, {
          color: PALETTE.neonBlue,
          speedMin: 60,
          speedMax: 130,
          sizeMin: 1.5,
          sizeMax: 3,
          lifeMin: 0.12,
          lifeMax: 0.22,
          angleMin: g > 0 ? Math.PI * 0.4 : -Math.PI * 0.6,
          angleMax: g > 0 ? Math.PI * 0.6 : -Math.PI * 0.4,
          gravity: 40 * g
        });
      }
    } else {
      this.vy += PHYSICS.gravity * (m.gravityMul || 1) * g * dt;
      if (g > 0) this.vy = Math.min(this.vy, 760);
      else this.vy = Math.max(this.vy, -760);
    }

    // Colisiones X
    this.x += this.vx * dt;
    if (this.x < 0) {
      this.x = 0;
      this.vx = 0;
    }

    for (const plat of platforms) {
      if (plat.active === false) continue;
      if (rectsOverlap(this, plat)) {
        if (this.vx > 0) {
          this.x = plat.x - this.w;
          this.vx = 0;
        } else if (this.vx < 0) {
          this.x = plat.x + plat.w;
          this.vx = 0;
        }
      }
    }

    // Colisiones Y
    const wasGrounded = this.grounded;
    const prevVy = this.vy;
    this.grounded = false;
    this.standingPlatform = null;
    this.y += this.vy * dt;

    for (const plat of platforms) {
      if (plat.active === false) continue;
      if (rectsOverlap(this, plat)) {
        const movingWithGravity = this.vy * g >= 0;
        if (movingWithGravity) {
          // Aterrizaje (en el suelo, o en el techo si la gravedad está invertida)
          this.y = g > 0 ? plat.y - this.h : plat.y + plat.h;
          this.vy = 0;
          this.grounded = true;
          this.standingPlatform = plat;
        } else {
          // Golpe de cabeza
          this.y = g > 0 ? plat.y + plat.h : plat.y - this.h;
          this.vy = 0;
        }
      }
    }

    // Vagones / superficies elásticas: rebote automático al aterrizar
    if (this.grounded && this.standingPlatform && this.standingPlatform.bounce && this.dashTimer <= 0) {
      if (this.sliding) this.endSlide();
      this.vy = -this.standingPlatform.bounce * g;
      this.grounded = false;
      this.standingPlatform = null;
      this.jumpElapsed = 0;
      this.hasReleasedJumpSinceTakeoff = false;
      this.scaleX = 0.75;
      this.scaleY = 1.3;
      if (sound.playBounce) sound.playBounce();
      particles.emit(this.x + this.w / 2, this.y + this.h, 10, {
        color: "#E879F9",
        speedMin: 60,
        speedMax: 200,
        angleMin: Math.PI * 1.1,
        angleMax: Math.PI * 1.9,
        gravity: 200
      });
    }

    // Activar desmoronamiento de plataforma frágil al pisarla (1s)
    if (
      this.grounded &&
      this.standingPlatform &&
      this.standingPlatform.kind === "fragile" &&
      this.standingPlatform.fragileState === "idle"
    ) {
      this.standingPlatform.fragileState = "shaking";
      this.standingPlatform.fragileTimer = 1.0;
    }

    // Compresión divertida al aterrizar + chispas/polvo en los pies
    this.justLandedHard = false;
    this.justLanded = false;
    if (!wasGrounded && this.grounded && prevVy * g > 150) {
      this.justLanded = true;
      // Aplastamiento proporcional a la velocidad de impacto (el muelle hace el rebote)
      const impact = clamp((prevVy * g) / 720, 0.25, 1);
      this.scaleX = 1 + 0.32 * impact;
      this.scaleY = 1 - 0.32 * impact;
      this.scaleVelX = 0;
      this.scaleVelY = 0;
      if (prevVy * g > 510) {
        this.justLandedHard = true;
      }
      particles.emit(this.x + this.w / 2, g > 0 ? this.y + this.h : this.y, 6, {
        color: PALETTE.metalLight,
        speedMin: 35,
        speedMax: 110,
        sizeMin: 1.5,
        sizeMax: 3,
        lifeMin: 0.14,
        lifeMax: 0.24,
        angleMin: Math.PI * 1.05,
        angleMax: Math.PI * 1.95,
        gravity: 160
      });
    }

    // Estela de movimiento (3-4 siluetas cian/oro al usar láseres o salto rápido)
    for (let i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].life -= dt;
      if (this.trail[i].life <= 0) this.trail.splice(i, 1);
    }
    // Dash / turbo (trailBoost lo activa el modo, p. ej. Overdrive): estela de 5 fotogramas seguidos
    const fastTrail = this.dashTimer > 0 || this.trailBoost;
    const wantsTrail = fastTrail || this.isHovering || (!this.grounded && Math.hypot(this.vx, this.vy) > 310) ||
      (this.gigaActive && (!this.grounded || Math.abs(this.vx) > 60));
    if (wantsTrail) {
      this.trailTimer -= dt;
      if (this.trailTimer <= 0) {
        this.trailTimer = fastTrail ? 1 / 60 : 0.045;
        this.trail.push({
          x: this.x,
          y: this.y,
          facing: this.facing,
          scaleX: this.scaleX,
          scaleY: this.scaleY,
          life: fastTrail ? 5 / 60 + 0.04 : 0.18,
          maxLife: fastTrail ? 5 / 60 + 0.04 : 0.18
        });
        if (this.trail.length > 5) this.trail.shift();
      }
    } else {
      this.trailTimer = 0;
    }

    // Polvo sutil al correr rápido
    if (this.grounded && Math.abs(this.vx) > 170 && Math.random() < 0.25) {
      particles.emit(
        this.facing > 0 ? this.x + 4 : this.x + this.w - 4,
        this.y + this.h - 2,
        1,
        {
          color: PALETTE.neonBlue,
          speedMin: 20,
          speedMax: 65,
          sizeMin: 1.2,
          sizeMax: 2.4,
          lifeMin: 0.12,
          lifeMax: 0.2,
          angleMin: -Math.PI * 0.85,
          angleMax: -Math.PI * 0.15,
          gravity: 60
        }
      );
    }

    // Guardar respawn seguro (en plataformas sólidas y lejos de pinchos)
    if (
      this.grounded &&
      this.standingPlatform &&
      this.standingPlatform.kind !== "moving" &&
      this.standingPlatform.kind !== "fragile" &&
      !this.standingPlatform.noRespawn &&
      !this.sliding
    ) {
      const safeMargin = 22;
      if (
        this.standingPlatform.w >= this.w + safeMargin * 2 &&
        this.x >= this.standingPlatform.x + safeMargin &&
        this.x + this.w <= this.standingPlatform.x + this.standingPlatform.w - safeMargin &&
        this.standingPlatform.y < pitY - 95
      ) {
        this.safeRespawn = {
          x: this.x,
          y: g > 0 ? this.standingPlatform.y - this.h : this.standingPlatform.y + this.standingPlatform.h,
          g
        };
      }
    }

    // Recarga del láser plantar en el suelo tras 0.5s (mejorada con Batería de Propulsión)
    if (this.grounded) {
      if (!wasGrounded) this.groundRechargeTimer = 0;
      if (this.hoverEnergy < this.hoverEnergyMax) {
        this.groundRechargeTimer += dt;
        if (this.groundRechargeTimer >= PHYSICS.hoverRechargeDelay) {
          this.hoverEnergy = Math.min(
            this.hoverEnergyMax,
            this.hoverEnergy + this.hoverRechargePerSec * dt
          );
          if (this.hoverEnergy > 0) this.hoverDepleted = false;
        }
      } else {
        this.hoverDepleted = false;
      }
    } else {
      this.groundRechargeTimer = 0;
    }

    // Animación de caminar (paso más dinámico y energético)
    if (this.grounded && Math.abs(this.vx) > 18) {
      this.walkCycle += dt * (Math.abs(this.vx) * 0.068);
    } else if (this.grounded) {
      this.walkCycle = 0;
    }

    // Disparo según arma equipada en la Armería
    const weapon = this.weaponStats || WEAPONS[this.equippedWeapon] || WEAPONS.blaster;
    if (input.shootHeld && !m.noShoot && this.fireCooldown <= 0 && projectiles.length < weapon.maxProjectiles) {
      const s = this.sizeScale;
      const firstShot = projectiles.length;
      const muzzleX = this.facing > 0 ? this.x + this.w + 2 : this.x - 14;
      const muzzleY = this.sliding ? this.y + 6 * s : g > 0 ? this.y + 20 * s : this.y + this.h - 26 * s;

      if (weapon.id === "tribeam") {
        const angles = [-0.15, 0, 0.15];
        for (const ang of angles) {
          const vx = Math.cos(ang) * weapon.speed * this.facing;
          const vy = Math.sin(ang) * weapon.speed;
          projectiles.push(
            new Projectile(muzzleX, muzzleY, vx, vy, {
              owner: "player",
              w: 14,
              h: 5,
              color: weapon.color,
              damage: weapon.damage,
              weaponType: weapon.id
            })
          );
        }
        sound.playTriShot();
      } else if (weapon.id === "heavyplasma") {
        projectiles.push(
          new Projectile(this.facing > 0 ? this.x + this.w : this.x - 20, muzzleY - 5, this.facing * weapon.speed, 0, {
            owner: "player",
            w: 20,
            h: 16,
            color: weapon.color,
            coreColor: "#FEF08A",
            damage: weapon.damage,
            splashRadius: weapon.splashRadius,
            pierceShield: weapon.pierceShield,
            weaponType: weapon.id
          })
        );
        sound.playHeavyShot();
      } else if (weapon.id === "pulse") {
        projectiles.push(
          new Projectile(this.facing > 0 ? this.x + this.w : this.x - 28, muzzleY + 1, this.facing * weapon.speed, 0, {
            owner: "player",
            w: 30,
            h: 5,
            color: weapon.color,
            coreColor: PALETTE.white,
            damage: weapon.damage,
            weaponType: weapon.id
          })
        );
        sound.playPulseShot();
      } else {
        projectiles.push(
          new Projectile(muzzleX, muzzleY, this.facing * weapon.speed, 0, {
            owner: "player",
            color: weapon.color,
            damage: weapon.damage,
            weaponType: weapon.id
          })
        );
        sound.playShoot();
      }
      // Modo Giga: disparos más grandes, veloces y con daño ×5 (y cuerpo grave en el sonido)
      if (this.damageMul > 1) {
        for (let i = firstShot; i < projectiles.length; i++) projectiles[i].empower(this.damageMul);
        sound.playGigaShot();
      }

      this.fireCooldown = weapon.cooldown;
      this.recoilTimer = weapon.id === "pulse" ? 0.035 : weapon.id === "heavyplasma" ? 0.14 : 0.09;
      if (weapon.shake > 0) {
        this.lastShotShake = weapon.shake;
        this.lastShotDir = -this.facing;
      }

      particles.emit(this.facing > 0 ? this.x + this.w + 4 : this.x - 4, muzzleY + 3, weapon.id === "heavyplasma" ? 9 : 5, {
        color: weapon.color,
        speedMin: 50,
        speedMax: 160,
        sizeMin: 1.5,
        sizeMax: weapon.id === "heavyplasma" ? 4.2 : 3,
        lifeMin: 0.08,
        lifeMax: 0.18,
        angleMin: this.facing > 0 ? -0.55 : Math.PI - 0.55,
        angleMax: this.facing > 0 ? 0.55 : Math.PI + 0.55,
        gravity: 0
      });
    }
  }

  takeDamage(knockDir, particles, sound, upwardBoost = -290) {
    if (this.invulnTimer > 0 || this.shieldActive) return false;
    this.lives = Math.max(0, this.lives - 1);
    this.invulnTimer = this.invulnDuration || PHYSICS.invulnDuration;
    this.hurtSparkTimer = 0.5;
    this.dizzyTimer = 1.15;
    this.dashTimer = 0;
    this.vy = upwardBoost * (this.gravityDir || 1);
    this.vx = knockDir * 220;
    this.scaleX = 1.24;
    this.scaleY = 0.78;
    this.isHovering = false;
    sound.setHoverActive(false);
    sound.playDamage();

    // Ráfaga intensa de chispas eléctricas + humo/energía naranja
    particles.emitSparks(this.x + this.w / 2, this.y + this.h / 2, 28);
    particles.emit(this.x + this.w / 2, this.y + this.h / 2, 12, {
      color: PALETTE.energyOrange,
      speedMin: 80,
      speedMax: 220,
      sizeMin: 2,
      sizeMax: 4.5
    });
    return true;
  }

  drawArticulatedLeg(ctx, hipX, hipY, thighAngle, kneeAngle, shade, isHovering) {
    const skin = this.skin || SKINS.standard;
    ctx.save();
    ctx.translate(hipX, hipY);
    ctx.rotate(thighAngle);

    // Muslo
    drawRoundedRect(ctx, -3.5, 0, 7, 7, 2.5);
    ctx.fillStyle = shade;
    ctx.fill();
    ctx.stroke();

    // Articulación de rodilla -> Pantorrilla y Bota propulsora
    ctx.translate(0, 5.5);
    ctx.rotate(kneeAngle);

    drawRoundedRect(ctx, -4.5, 0, 10.5, 7.5, 3);
    ctx.fillStyle = skin.bodyTop;
    ctx.fill();
    ctx.stroke();

    // Suela: naranja neón (acento CosmoBot) en reposo, cian al activar el láser plantar
    ctx.fillStyle = isHovering ? skin.laserColor : skin.accent || skin.visorGlow;
    ctx.fillRect(-3.5, 6, 8.5, 2);
    // Ribete cian en la caña de la bota
    ctx.fillStyle = skin.visorGlow;
    ctx.fillRect(-3.5, 1.6, 1.6, 3.4);
    ctx.restore();
  }

  /* Envoltorio de dibujo: gravedad invertida (espejo vertical) y deslizamiento (aplastado) */
  draw(ctx, cameraX, platforms) {
    if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 16) % 2 === 0) {
      return;
    }
    const flipped = (this.gravityDir || 1) < 0;
    const standH = this.standH();
    const sliding = this.sliding && this.h !== standH;
    if (!flipped && !sliding) {
      this.drawBody(ctx, cameraX, platforms);
      return;
    }

    const saved = { y: this.y, h: this.h, sx: this.scaleX, sy: this.scaleY };
    ctx.save();
    if (sliding) {
      this.y -= standH - this.h;
      this.h = standH;
      this.scaleX *= 1.3;
      this.scaleY *= 0.52;
    }
    if (flipped) {
      const cy = this.y + this.h / 2;
      ctx.translate(0, cy * 2);
      ctx.scale(1, -1);
      this._noShadow = true;
    }
    this.drawBody(ctx, cameraX, platforms);
    this._noShadow = false;
    ctx.restore();
    this.y = saved.y;
    this.h = saved.h;
    this.scaleX = saved.sx;
    this.scaleY = saved.sy;
  }

  drawBody(ctx, cameraX, platforms) {
    const giga = this.gigaActive;
    // En Modo Giga la armadura sustituye a la skin (y parpadea durante el aviso final)
    const skin = giga ? (this.gigaBlink ? GIGA_SKINS.warn : GIGA_SKINS.armor) : this.skin || SKINS.standard;
    const bs = this.bodyScale; // escala visual: crece / encoge con muelle (GigaCore.stepVisual)
    const sx = this.x - cameraX;
    const sy = this.y;

    // Estela de siluetas semitransparentes (Trail)
    if (this.trail && this.trail.length > 0) {
      for (const ghost of this.trail) {
        const alpha = clamp(ghost.life / ghost.maxLife, 0, 1) * 0.38;
        const gx = ghost.x - cameraX + this.w / 2;
        const gy = ghost.y + this.h;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(gx, gy);
        ctx.scale(ghost.facing * ghost.scaleX * bs, ghost.scaleY * bs);
        ctx.translate(0, -COSMO_SIZE.h);
        ctx.fillStyle = skin.laserColor;
        ctx.shadowColor = skin.laserColor;
        ctx.shadowBlur = 10;
        drawRoundedRect(ctx, -12, 0, 24, 19, 8);
        ctx.fill();
        drawRoundedRect(ctx, -10, 17, 20, 16, 6);
        ctx.fill();
        drawRoundedRect(ctx, -8, 31, 7, 13, 3);
        ctx.fill();
        drawRoundedRect(ctx, 1, 31, 7, 13, 3);
        ctx.fill();
        ctx.restore();
      }
    }
    const isRunning = this.grounded && Math.abs(this.vx) > 20;
    const bob = isRunning
      ? Math.abs(Math.sin(this.walkCycle)) * -3.5
      : this.grounded
        ? Math.sin(this.idleTime * 4) * 1.1
        : 0;

    // Sombra proyectada en la plataforma inferior (sensación de profundidad 3D)
    let shadowPlatformY = null;
    const centerWorldX = this.x + this.w / 2;
    const feetWorldY = this.y + this.h;
    for (const plat of platforms) {
      if (plat.active === false) continue;
      if (centerWorldX >= plat.x - 6 && centerWorldX <= plat.x + plat.w + 6 && plat.y >= feetWorldY - 2) {
        if (shadowPlatformY === null || plat.y < shadowPlatformY) {
          shadowPlatformY = plat.y;
        }
      }
    }
    if (shadowPlatformY !== null && !this._noShadow) {
      const distY = shadowPlatformY - feetWorldY;
      if (distY < 240) {
        const sFactor = clamp(1 - distY / 240, 0.2, 1);
        ctx.save();
        ctx.fillStyle = `rgba(2, 6, 23, ${0.36 * sFactor})`;
        ctx.beginPath();
        ctx.ellipse(sx + this.w / 2, shadowPlatformY + 1, 15 * sFactor * bs, 3.8 * sFactor * bs, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Haces del Láser Plantar + anillos de plasma concéntricos
    const laserBox = this.getHoverLaserBox(platforms);
    if (laserBox) {
      const beamLeftX = sx + 6;
      const beamRightX = sx + this.w - 12;
      const beamH = laserBox.h;
      const pulseW = 5 + Math.sin(this.hoverPulse) * 1.4;
      const isGoldSkin = skin.id === "carbon_gold";

      ctx.save();
      ctx.shadowColor = skin.laserColor;
      ctx.shadowBlur = 16;

      for (const bx of [beamLeftX, beamRightX]) {
        const grad = ctx.createLinearGradient(bx, sy + this.h, bx, sy + this.h + beamH);
        grad.addColorStop(0, isGoldSkin ? "rgba(250, 204, 21, 0.95)" : "rgba(0, 240, 255, 0.95)");
        grad.addColorStop(0.55, isGoldSkin ? "rgba(250, 204, 21, 0.55)" : "rgba(0, 240, 255, 0.55)");
        grad.addColorStop(1, isGoldSkin ? "rgba(250, 204, 21, 0.05)" : "rgba(0, 240, 255, 0.05)");

        ctx.fillStyle = grad;
        ctx.fillRect(bx - (pulseW - 5) / 2, sy + this.h - 2, pulseW, beamH + 2);

        ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
        ctx.fillRect(bx + 1.5, sy + this.h - 2, 2, beamH * 0.78);
      }

      // Anillos elípticos de empuje 3D bajo las botas
      for (let r = 0; r < 2; r++) {
        const ringPhase = ((this.idleTime * 3.8 + r * 0.5) % 1);
        const ringY = sy + this.h + 4 + ringPhase * Math.min(34, beamH * 0.65);
        ctx.strokeStyle = isGoldSkin
          ? `rgba(254, 240, 138, ${(1 - ringPhase) * 0.75})`
          : `rgba(186, 230, 253, ${(1 - ringPhase) * 0.7})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(sx + this.w / 2, ringY, 10 + ringPhase * 9, 3.2 + ringPhase * 1.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Aura sutil cuando el Súper Ataque está al 100%
    if (this.superEnergy >= this.superMax) {
      ctx.save();
      ctx.strokeStyle = PALETTE.superGold;
      ctx.shadowColor = PALETTE.superGold;
      ctx.shadowBlur = 14;
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.45 + Math.sin(this.hoverPulse * 0.4) * 0.25;
      ctx.beginPath();
      ctx.ellipse(sx + this.w / 2, sy + this.h / 2 + bob, 22 * bs, 27 * bs, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (giga) this.drawGigaAura(ctx, sx + this.w / 2, sy + this.h / 2 + bob, skin);

    // Arcos eléctricos alrededor de CosmoBot justo al recibir daño
    if (this.hurtSparkTimer > 0) {
      ctx.save();
      ctx.strokeStyle = "#FEF08A";
      ctx.shadowColor = PALETTE.energyOrange;
      ctx.shadowBlur = 12;
      ctx.lineWidth = 1.8;
      for (let a = 0; a < 3; a++) {
        const ang = Math.random() * Math.PI * 2;
        const r1 = 14;
        const r2 = 24 + Math.random() * 8;
        const cx = sx + this.w / 2;
        const cy = sy + this.h / 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
        ctx.lineTo(
          cx + Math.cos(ang + 0.25) * ((r1 + r2) / 2),
          cy + Math.sin(ang + 0.25) * ((r1 + r2) / 2)
        );
        ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.save();
    const centerX = sx + this.w / 2;
    const feetPivotY = sy + this.h;
    const coreColor = this.superEnergy >= this.superMax ? PALETTE.superGold : skin.visorGlow;

    // Aplicamos squash & stretch desde los pies + inclinación dinámica al correr
    ctx.translate(centerX, feetPivotY);
    ctx.scale(this.facing * this.scaleX * bs, this.scaleY * bs);
    const leanAngle = isRunning
      ? (Math.abs(this.vx) / PHYSICS.maxSpeedX) * 0.14
      : !this.grounded
        ? clamp(this.vy * 0.0002, -0.1, 0.1)
        : 0;
    ctx.rotate(leanAngle);
    ctx.translate(0, -COSMO_SIZE.h + bob);

    ctx.strokeStyle = skin.outline;
    ctx.lineWidth = 1.6;

    // --- Aletas propulsoras dorsales (se despliegan en salto / láser plantar) ---
    const finAngle = this.isHovering
      ? -0.75 + Math.sin(this.hoverPulse * 1.3) * 0.25
      : !this.grounded
        ? -0.45
        : isRunning
          ? -0.2 + Math.sin(this.walkCycle) * 0.15
          : -0.05;
    ctx.save();
    ctx.translate(-9, 20);
    ctx.rotate(finAngle);
    ctx.fillStyle = skin.bodyBottom;
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(-10, -7);
    ctx.lineTo(-7, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Punta de la aleta en naranja neón
    ctx.fillStyle = skin.accent || PALETTE.energyOrange;
    ctx.beginPath();
    ctx.moveTo(-10, -7);
    ctx.lineTo(-7.2, -5.2);
    ctx.lineTo(-8.6, -2.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // --- Brazo trasero articulado (2 segmentos balanceándose con energía) ---
    const backArmSwing = isRunning
      ? -Math.sin(this.walkCycle) * 0.85
      : !this.grounded
        ? -0.95 + Math.sin(this.idleTime * 14) * 0.2
        : Math.sin(this.idleTime * 3) * 0.08;
    ctx.save();
    ctx.translate(-8, 20);
    ctx.rotate(backArmSwing);
    drawRoundedRect(ctx, -3, 0, 5.5, 8, 2.5);
    ctx.fillStyle = skin.limbShade;
    ctx.fill();
    ctx.stroke();
    ctx.translate(0, 7);
    ctx.rotate(-0.45);
    drawRoundedRect(ctx, -2.5, 0, 5, 6.5, 2.2);
    ctx.fillStyle = skin.bodyTop;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    if (giga) this.drawGigaPauldron(ctx, -8, 19, skin, false);

    // --- Piernas articuladas (muslo + rodilla + bota) ---
    let leg1Thigh = 0, leg1Knee = 0, leg2Thigh = 0, leg2Knee = 0;
    if (isRunning) {
      leg1Thigh = Math.sin(this.walkCycle) * 0.72;
      leg1Knee = Math.max(0, -Math.sin(this.walkCycle)) * 0.75;
      leg2Thigh = -Math.sin(this.walkCycle) * 0.72;
      leg2Knee = Math.max(0, Math.sin(this.walkCycle)) * 0.75;
    } else if (this.isHovering) {
      leg1Thigh = -0.25 + Math.sin(this.hoverPulse * 1.1) * 0.22;
      leg1Knee = 0.35;
      leg2Thigh = 0.25 - Math.sin(this.hoverPulse * 1.1) * 0.22;
      leg2Knee = 0.35;
    } else if (!this.grounded) {
      leg1Thigh = -0.45;
      leg1Knee = 0.65;
      leg2Thigh = 0.3;
      leg2Knee = 0.25;
    } else {
      leg1Thigh = -0.06;
      leg2Thigh = 0.06;
    }

    // Pierna trasera
    this.drawArticulatedLeg(ctx, -3, 30.5, leg1Thigh, leg1Knee, skin.limbShade, this.isHovering);
    // Pierna delantera
    this.drawArticulatedLeg(ctx, 2, 30.5, leg2Thigh, leg2Knee, skin.bodyTop, this.isHovering);

    // --- Cinta holográfica dorsal (bufanda energética animada con velocidad) ---
    ctx.save();
    const speedRatio = clamp(Math.abs(this.vx) / PHYSICS.maxSpeedX, 0, 1);
    const flutter = this.idleTime * (6 + speedRatio * 10);
    const trailLen = 10 + speedRatio * 14 + (this.isHovering ? 6 : 0);
    const trailLift = clamp(this.vy * 0.014, -7, 7);
    ctx.strokeStyle = coreColor;
    ctx.shadowColor = coreColor;
    ctx.shadowBlur = 8;
    ctx.lineWidth = 3.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-7, 18.5);
    ctx.quadraticCurveTo(
      -7 - trailLen * 0.55,
      18 + Math.sin(flutter) * 3.5 + trailLift * 0.5,
      -7 - trailLen,
      19 + Math.cos(flutter * 1.2) * 4.5 + trailLift
    );
    ctx.stroke();
    ctx.restore();

    // --- Torso con sombreado volumétrico 3D ---
    const torsoGrad = ctx.createLinearGradient(-10, 17, 10, 33);
    torsoGrad.addColorStop(0, skin.bodyTop);
    torsoGrad.addColorStop(0.68, skin.bodyMid);
    torsoGrad.addColorStop(1, skin.bodyBottom);
    drawRoundedRect(ctx, -10, 17, 20, 16, 6);
    ctx.fillStyle = torsoGrad;
    ctx.fill();
    ctx.stroke();

    // Trazos cian eléctrico del chasis cerámico (cinturón y hombrera)
    ctx.save();
    ctx.fillStyle = skin.visorGlow;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(-9, 29.2, 18, 1.6);
    ctx.fillRect(-9.2, 19.5, 1.6, 7);
    ctx.restore();
    if (giga) this.drawGigaChestPlate(ctx, skin);

    // Núcleo energético naranja: late con el compás de la música
    const beat = Math.pow(1 - clamp(this.beatPhase || 0, 0, 1), 3);
    const chestCore = this.superEnergy >= this.superMax ? PALETTE.superGold : skin.accent || PALETTE.energyOrange;
    ctx.save();
    ctx.fillStyle = "#1A0F08";
    ctx.beginPath();
    ctx.arc(2, 24, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = chestCore;
    ctx.shadowBlur = 8 + beat * 12;
    ctx.fillStyle = chestCore;
    ctx.beginPath();
    ctx.arc(2, 24, 2.8 + beat * 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 237, 213, 0.95)";
    ctx.beginPath();
    ctx.arc(1.3, 23.2, 1 + beat * 0.5, 0, Math.PI * 2);
    ctx.fill();
    if (beat > 0.25) {
      ctx.strokeStyle = chestCore;
      ctx.globalAlpha = beat * 0.7;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(2, 24, 4.6 + (1 - beat) * 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // --- Cabeza con volumen 3D, ligera inclinación y antena con resorte ---
    ctx.save();
    const headBob = isRunning ? Math.sin(this.walkCycle * 2) * 0.8 : 0;
    const headTilt = isRunning ? Math.sin(this.walkCycle) * 0.06 : 0;
    ctx.translate(0, 17 + headBob);
    ctx.rotate(headTilt);
    ctx.translate(0, -17);

    const headGrad = ctx.createLinearGradient(-12, 0, 12, 19);
    headGrad.addColorStop(0, skin.bodyTop);
    headGrad.addColorStop(0.7, skin.bodyMid);
    headGrad.addColorStop(1, skin.bodyBottom);
    drawRoundedRect(ctx, -12, 0, 24, 19, 8);
    ctx.fillStyle = headGrad;
    ctx.fill();
    ctx.stroke();

    // Disco lateral (oreja) con anillo cian
    ctx.save();
    ctx.fillStyle = skin.bodyBottom;
    ctx.beginPath();
    ctx.arc(-8, 10, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = skin.visorGlow;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(-8, 10, 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Antena-bobina luminosa con física de muelle: se inclina con la velocidad y se
    // comprime / estira con los saltos; la punta brilla más en el aire.
    ctx.save();
    ctx.translate(-1, 0.5);
    ctx.rotate(this.antennaAngle);
    const coilLen = 9.5 * (1 + (this.coilStretch || 0));
    const turns = 3.5;
    ctx.fillStyle = skin.bodyBottom;
    ctx.fillRect(-2.2, -2.2, 4.4, 2.6);
    ctx.strokeStyle = skin.visorGlow;
    ctx.shadowColor = skin.visorGlow;
    ctx.shadowBlur = 6;
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    for (let k = 0; k <= 22; k++) {
      const u = k / 22;
      const cxk = Math.sin(u * turns * Math.PI * 2) * 2.4;
      const cyk = -2 - u * coilLen;
      if (k === 0) ctx.moveTo(cxk, cyk);
      else ctx.lineTo(cxk, cyk);
    }
    ctx.stroke();
    const tipGlow = this.grounded ? 0.65 + beat * 0.35 : 1;
    ctx.shadowColor = skin.accent || PALETTE.energyOrange;
    ctx.shadowBlur = 8 + tipGlow * 8;
    ctx.fillStyle = skin.accent || PALETTE.energyOrange;
    ctx.beginPath();
    ctx.arc(0, -3.2 - coilLen, 2.5 + (this.grounded ? 0 : 0.5), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 255, 255, ${0.5 + tipGlow * 0.45})`;
    ctx.beginPath();
    ctx.arc(-0.7, -3.9 - coilLen, 0.95, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Visor frontal oscuro (más ancho) con marco cian y reflejo cristalino 3D
    drawRoundedRect(ctx, -6, 3.5, 17, 12, 4.5);
    if (giga) {
      // Visor incandescente dorado / naranja
      const vg = ctx.createLinearGradient(-6, 3.5, 11, 15.5);
      vg.addColorStop(0, "#FFE7A3");
      vg.addColorStop(1, skin.visorGlow);
      ctx.save();
      ctx.fillStyle = vg;
      ctx.shadowColor = skin.laserColor;
      ctx.shadowBlur = 16;
      ctx.fill();
      ctx.restore();
    } else {
      ctx.fillStyle = "#04070F";
      ctx.fill();
    }
    ctx.save();
    ctx.strokeStyle = skin.visorGlow;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    const sweepX = ((this.idleTime * 16) % 24) - 8;
    ctx.save();
    ctx.beginPath();
    drawRoundedRect(ctx, -6, 3.5, 17, 12, 4.5);
    ctx.clip();
    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    ctx.beginPath();
    ctx.moveTo(sweepX, 4);
    ctx.lineTo(sweepX + 5, 4);
    ctx.lineTo(sweepX + 1, 15);
    ctx.lineTo(sweepX - 4, 15);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Ojos digitales expresivos (parpadeo en reposo, entrecerrados al disparar, X al dañarse)
    ctx.save();
    // Sobre el visor incandescente del Modo Giga los ojos son rendijas oscuras
    const eyeColor = giga ? "#2A0800" : skin.visorGlow;
    ctx.shadowColor = skin.visorGlow;
    ctx.shadowBlur = 8;
    ctx.fillStyle = eyeColor;
    ctx.strokeStyle = eyeColor;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const eyeState = this.dizzyTimer > 0 || this.hurtSparkTimer > 0
      ? "dizzy"
      : this.dashTimer > 0 || (this.sliding && this.h !== this.standH())
        ? "focus"
        : !this.grounded && !this.isHovering && this.vy * (this.gravityDir || 1) < 60
          ? "happy"
          : "normal";

    if (eyeState === "dizzy") {
      // Mareado: espirales LED girando + estrellitas orbitando la cabeza
      ctx.strokeStyle = skin.accent || PALETTE.energyOrange;
      ctx.shadowColor = ctx.strokeStyle;
      ctx.lineWidth = 1.1;
      const spin = this.idleTime * 9;
      for (const ex of [0.6, 6.6]) {
        ctx.beginPath();
        for (let k = 0; k <= 14; k++) {
          const a = spin + k * 0.62;
          const r = 0.25 + k * 0.17;
          const px = ex + Math.cos(a) * r;
          const py = 9.4 + Math.sin(a) * r;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.fillStyle = "#FDE68A";
      ctx.shadowColor = "#FDE68A";
      for (let k = 0; k < 3; k++) {
        const a = this.idleTime * 5 + (k * Math.PI * 2) / 3;
        const px = 1 + Math.cos(a) * 11;
        const py = -4 + Math.sin(a) * 3;
        ctx.beginPath();
        for (let q = 0; q < 8; q++) {
          const rr = q % 2 === 0 ? 2 : 0.8;
          const aa = (q * Math.PI) / 4;
          if (q === 0) ctx.moveTo(px + Math.cos(aa) * rr, py + Math.sin(aa) * rr);
          else ctx.lineTo(px + Math.cos(aa) * rr, py + Math.sin(aa) * rr);
        }
        ctx.closePath();
        ctx.fill();
      }
    } else if (eyeState === "focus") {
      // Concentrado (dash): rendijas inclinadas hacia el centro, como cejas fruncidas
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(-1.4, 7.8);
      ctx.lineTo(2.6, 9.6);
      ctx.moveTo(4.6, 9.6);
      ctx.lineTo(8.8, 7.8);
      ctx.stroke();
      ctx.globalAlpha = 0.55;
      ctx.fillRect(-1, 10.8, 3.4, 1.2);
      ctx.fillRect(5, 10.8, 3.4, 1.2);
    } else if (eyeState === "happy") {
      // Feliz (salto): ojos en arco ^ ^
      ctx.lineWidth = 1.8;
      for (const ex of [0.6, 6.6]) {
        ctx.beginPath();
        ctx.moveTo(ex - 2, 10.6);
        ctx.quadraticCurveTo(ex, 6, ex + 2, 10.6);
        ctx.stroke();
      }
    } else {
      const blinking = this.grounded && !isRunning && (this.idleTime % 3.6) > 3.48;
      const eyeHeight = blinking
        ? 1.4
        : this.recoilTimer > 0 || this.isHovering
          ? 4.2
          : 5.5;
      const eyeY = blinking ? 9 : 6.8;
      drawRoundedRect(ctx, -1, eyeY, 3.2, eyeHeight, 1.5);
      ctx.fill();
      drawRoundedRect(ctx, 5, eyeY, 3.2, eyeHeight, 1.5);
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();

    // --- Brazo Blaster delantero articulado ---
    const armAimAngle = this.recoilTimer > 0
      ? -0.22
      : isRunning
        ? Math.sin(this.walkCycle) * 0.14
        : 0;
    const recoilOffset = this.recoilTimer > 0 ? -3 : 0;
    ctx.save();
    ctx.translate(4, 21.5);
    ctx.rotate(armAimAngle);
    drawRoundedRect(ctx, recoilOffset, -2.5, 13.5, 7, 3);
    ctx.fillStyle = skin.limbShade;
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = (WEAPONS[this.equippedWeapon] || WEAPONS.blaster).color;
    ctx.fillRect(11 + recoilOffset, -1, 3, 4);
    ctx.restore();
    if (giga) this.drawGigaPauldron(ctx, 4, 19, skin, true);

    ctx.restore();
  }

  /* ---------- Chasis del Modo Giga-CosmoBot (coordenadas locales del cuerpo base 30×44) ---------- */

  /* Aura energética constante: halo radial pulsante y lenguas de fuego alrededor del chasis */
  drawGigaAura(ctx, cx, cy, skin) {
    const t = this.idleTime;
    const r = this.h * 0.95;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const halo = ctx.createRadialGradient(cx, cy, r * 0.12, cx, cy, r);
    halo.addColorStop(0, Renderer25D.withAlpha(skin.visorGlow, 0.5));
    halo.addColorStop(0.6, Renderer25D.withAlpha(skin.laserColor, 0.22));
    halo.addColorStop(1, Renderer25D.withAlpha(skin.laserColor, 0));
    ctx.globalAlpha = 0.8 + Math.sin(t * 10) * 0.2;
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.8, r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = skin.laserColor;
    for (let k = 0; k < 7; k++) {
      const a = -Math.PI / 2 + (k - 3) * 0.45;
      const flick = 0.55 + 0.45 * Math.sin(t * 15 + k * 1.7);
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const bx = cx + ca * r * 0.42;
      const by = cy + sa * r * 0.5;
      const len = r * (0.3 + 0.35 * flick);
      ctx.globalAlpha = 0.3 + 0.3 * flick;
      ctx.beginPath();
      ctx.moveTo(bx - sa * 6, by + ca * 6);
      ctx.quadraticCurveTo(bx + ca * len * 0.6 + sa * 4, by + sa * len * 0.6, bx + ca * len, by + sa * len - 6);
      ctx.lineTo(bx + sa * 6, by - ca * 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  /* Hombrera mecha ancha (front = la del brazo blaster, por delante del torso) */
  drawGigaPauldron(ctx, x, y, skin, front) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(-9, 3);
    ctx.lineTo(-6.5, -5);
    ctx.lineTo(6, -7.5);
    ctx.lineTo(10.5, -1);
    ctx.lineTo(8.5, 6);
    ctx.lineTo(-5, 7.5);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, -7.5, 0, 7.5);
    grad.addColorStop(0, skin.bodyTop);
    grad.addColorStop(1, front ? skin.bodyMid : skin.bodyBottom);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = skin.visorGlow;
    ctx.shadowColor = skin.visorGlow;
    ctx.shadowBlur = 8;
    ctx.fillRect(-5, 0.6, 12.5, 1.8);
    ctx.restore();
  }

  /* Peto blindado sobre el torso (el núcleo se dibuja encima) */
  drawGigaChestPlate(ctx, skin) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-11.5, 17.5);
    ctx.lineTo(11.5, 17.5);
    ctx.lineTo(9.5, 29);
    ctx.lineTo(0, 33.5);
    ctx.lineTo(-9.5, 29);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, 17.5, 0, 33.5);
    grad.addColorStop(0, skin.bodyTop);
    grad.addColorStop(0.55, skin.bodyMid);
    grad.addColorStop(1, skin.bodyBottom);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = skin.laserColor;
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-8, 28.5);
    ctx.lineTo(0, 32);
    ctx.lineTo(8, 28.5);
    ctx.stroke();
    ctx.restore();
  }
}

