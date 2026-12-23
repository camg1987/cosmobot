"use strict";
/* Progreso persistente (localStorage), armas, skins, consumibles y costes de tienda.

   Guardado versionado (SAVE_VERSION): cada versión nueva añade una migración en
   SaveManager.migrate(). La partida se guarda en SAVE_STORAGE_KEY y, al completar sectores,
   se copia también en SAVE_BACKUP_KEY. Los guardados de NovaBot (clave antigua) se migran solos.
   SaveManager.exportCode() / importCode() permiten copiar la partida como texto (Ajustes). */

/* =======================================================================
   1B. PROGRESIÓN PERSISTENTE (localStorage), TIENDA, ARMAS Y SKINS
   ======================================================================= */
const SAVE_VERSION = 3;
const SAVE_STORAGE_KEY = "cosmobot_hyper_circuit_save_v2";
const SAVE_BACKUP_KEY = "cosmobot_hyper_circuit_save_backup";
const SAVE_LEGACY_KEYS = ["novabot_circuit_runner_save_v1"];
const SAVE_EXPORT_PREFIX = "COSMO2:";

const WEAPONS = {
  blaster: {
    id: "blaster",
    name: "Blaster Estándar",
    desc: "Disparo único rápido, alcance equilibrado. Daño 1.",
    cost: 0,
    damage: 1,
    cooldown: 0.22,
    speed: 605,
    maxProjectiles: 4,
    color: PALETTE.neonBlue,
    shake: 0
  },
  tribeam: {
    id: "tribeam",
    name: "Dispersor Tri-Beam",
    desc: "Dispara 3 rayos en abanico cerrado. Ideal contra Hover-Eyes.",
    cost: 150,
    damage: 1,
    cooldown: 0.34,
    speed: 585,
    maxProjectiles: 9,
    color: "#34D399",
    shake: 0.04
  },
  heavyplasma: {
    id: "heavyplasma",
    name: "Cañón Plasma Pesado",
    desc: "Proyectil pesado que perfora escudos y explota en área. Daño 3.",
    cost: 300,
    damage: 3,
    cooldown: 0.56,
    speed: 470,
    maxProjectiles: 3,
    splashRadius: 72,
    pierceShield: true,
    color: PALETTE.energyOrange,
    shake: 0.14
  },
  pulse: {
    id: "pulse",
    name: "Láser Continuo de Pulso",
    desc: "Haz ultra-veloz de alta cadencia y retroceso mínimo. Daño 1.",
    cost: 450,
    damage: 1,
    cooldown: 0.11,
    speed: 960,
    maxProjectiles: 8,
    color: "#A5F3FC",
    shake: 0.025
  }
};

/* Mejoras por arma (Armería): Nv.1-3 → −8 % de recarga y +1 proyectil en pantalla por nivel,
   +5 % de velocidad; el Nv.3 añade +1 de daño. */
const WEAPON_UPGRADE_COSTS = [120, 240, 420];
const WEAPON_MAX_LEVEL = WEAPON_UPGRADE_COSTS.length;

function getWeaponStats(id, level = 0) {
  const base = WEAPONS[id] || WEAPONS.blaster;
  const lvl = clamp(Math.floor(level) || 0, 0, WEAPON_MAX_LEVEL);
  if (!lvl) return base;
  const extraShots = base.id === "tribeam" ? 3 : 1;
  return Object.assign({}, base, {
    cooldown: base.cooldown * (1 - 0.08 * lvl),
    maxProjectiles: base.maxProjectiles + extraShots * lvl,
    speed: base.speed * (1 + 0.05 * lvl),
    damage: base.damage + (lvl >= WEAPON_MAX_LEVEL ? 1 : 0),
    level: lvl
  });
}

/* unlock: cómo se consigue la skin si no es de serie
   · { type: "critical" }            superar un sector en Modo 1 Vida
   · { type: "achievement", id }     obtener ese logro (js/core/achievements.js)
   · { type: "cost", cost }          comprarla en la Armería */
const SKINS = {
  standard: {
    id: "standard",
    name: "CosmoBot Cerámico",
    desc: "Chasis blanco cerámico con trazos cian eléctrico y núcleo naranja neón.",
    bodyTop: "#FFFFFF",
    bodyMid: "#F5F3EF",
    bodyBottom: "#D4D0C8",
    limbShade: "#E7E4DE",
    visorGlow: "#00F0FF",
    laserColor: "#00F0FF",
    accent: "#FF6B00",
    outline: "#0B1220"
  },
  carbon_gold: {
    id: "carbon_gold",
    name: "Carbono & Oro",
    desc: "Blindaje negro carbono con neón dorado. Se desbloquea en Modo 1 Vida.",
    unlock: { type: "critical", label: "Supera 1 nivel en Modo 1 Vida" },
    bodyTop: "#374151",
    bodyMid: "#1F2937",
    bodyBottom: "#111827",
    limbShade: "#1F2937",
    visorGlow: "#FACC15",
    laserColor: "#FACC15",
    accent: "#FF6B00",
    outline: "#030712"
  },
  solar: {
    id: "solar",
    name: "Llamarada Solar",
    desc: "Cerámica marfil con visor ámbar y propulsores de plasma rojo.",
    unlock: { type: "cost", cost: 600 },
    bodyTop: "#FFF7ED",
    bodyMid: "#FFEDD5",
    bodyBottom: "#FDBA74",
    limbShade: "#FED7AA",
    visorGlow: "#FB923C",
    laserColor: "#F97316",
    accent: "#DC2626",
    outline: "#431407"
  },
  aurora: {
    id: "aurora",
    name: "Aurora Polar",
    desc: "Placas verde hielo con visor esmeralda. Logro «Intocable».",
    unlock: { type: "achievement", id: "untouchable", label: "Logro «Intocable»" },
    bodyTop: "#ECFEFF",
    bodyMid: "#CFFAFE",
    bodyBottom: "#99F6E4",
    limbShade: "#A7F3D0",
    visorGlow: "#34D399",
    laserColor: "#2DD4BF",
    accent: "#818CF8",
    outline: "#042F2E"
  },
  sakura: {
    id: "sakura",
    name: "Sakura Neón",
    desc: "Rosa cerezo con neón magenta de Neo-Tokio. Logro «Ronin de Neón».",
    unlock: { type: "achievement", id: "neotokyo", label: "Logro «Ronin de Neón»" },
    bodyTop: "#FFF1F2",
    bodyMid: "#FFE4E6",
    bodyBottom: "#FDA4AF",
    limbShade: "#FECDD3",
    visorGlow: "#FF2BD6",
    laserColor: "#F472B6",
    accent: "#A855F7",
    outline: "#4C0519"
  },
  glitch: {
    id: "glitch",
    name: "Glitch Violeta",
    desc: "Chasis corrupto violeta con visor verde terminal. Logro «Chatarrero».",
    unlock: { type: "achievement", id: "collector", label: "Logro «Chatarrero»" },
    bodyTop: "#4C1D95",
    bodyMid: "#3B0764",
    bodyBottom: "#2E1065",
    limbShade: "#3B0764",
    visorGlow: "#4ADE80",
    laserColor: "#A3E635",
    accent: "#E879F9",
    outline: "#020617"
  },
  prototype: {
    id: "prototype",
    name: "Prototipo Ω",
    desc: "El chasis original del archivo prohibido: cromo negro y neón blanco. Logro «Archivista».",
    unlock: { type: "achievement", id: "secret_clear", label: "Logro «Archivista»" },
    bodyTop: "#E5E7EB",
    bodyMid: "#9CA3AF",
    bodyBottom: "#4B5563",
    limbShade: "#6B7280",
    visorGlow: "#FFFFFF",
    laserColor: "#E0E7FF",
    accent: "#00F0FF",
    outline: "#000000"
  }
};

const UPGRADE_COSTS = {
  maxLives: [100, 250],       // Lv0->1 (4 vidas), Lv1->2 (5 vidas)
  hover: [80, 160, 280],      // +25% duración & recarga rápida por nivel
  magnet: [80, 180]           // Radio imán Data-Bits
};

/* Consumibles: se compran por unidades y se gastan solos al empezar un sector (si están armados) */
const CONSUMABLES = {
  shield: {
    id: "shield",
    name: "Escudo de Plasma",
    desc: "Burbuja que absorbe el primer impacto del sector (no protege del vacío).",
    cost: 60,
    max: 5
  },
  supercell: {
    id: "supercell",
    name: "Célula Súper",
    desc: "Empiezas el sector con la barra del Mega Ataque Especial llena.",
    cost: 45,
    max: 5
  }
};

/* Mejora avanzada de la pestaña Chasis: desbloquea el Modo Giga-CosmoBot (tecla G) */
const GIGA_CORE_ITEM = {
  name: "Núcleo Giga-Transformación",
  cost: 900
};

const SaveManager = {
  defaults() {
    return {
      version: SAVE_VERSION,
      dataBits: 0,
      upgrades: { maxLivesLevel: 0, hoverLevel: 0, magnetLevel: 0 },
      unlockedWeapons: ["blaster"],
      equippedWeapon: "blaster",
      weaponLevels: {},           // { tribeam: 2, ... } mejoras de la Armería por arma
      unlockedSkins: ["standard"],
      equippedSkin: "standard",
      consumables: { shield: 0, supercell: 0 },
      armedConsumables: { shield: true, supercell: true },
      criticalCoreMode: false,
      gigaCoreOwned: false,       // Núcleo Giga-Transformación comprado
      infiniteSuper: false,       // huevo de pascua del Hub: Súper Ataque que no se gasta (js/ui/easter-egg.js)
      hardware: {},               // { "6": ["chip", "stick"], ... } piezas ocultas por sector
      hardwareRewards: [],        // hitos de hardware ya cobrados (js/core/achievements.js)
      puzzleRewards: [],          // ids de los Holo-Puzles completos ya cobrados (js/core/puzzles.js)
      equippedShipSkin: "standard",
      cameraZoom: 1,              // zoom de cámara elegido en la barra de zoom
      completedLevels: [],        // ids de los sectores completados (marcas ✓ del Hub)
      maxUnlockedLevel: 0,        // índice (0 = S01) del sector más alto desbloqueado en el Hub
      autoFire: false,            // disparo automático (toggle AUTO-FIRE de los controles táctiles)
      records: {},                // { "1": { time, rank, hw, clears, bits, noHit } }
      achievements: {},           // { id: fecha ISO de obtención }
      stats: { kills: 0, clears: 0, deaths: 0, bits: 0, giga: 0, supers: 0, stomps: 0, playTime: 0, credits: 0 },
      tutorialDone: false,
      daily: { last: "", streak: 0, best: {} },
      bossRushBest: 0,
      settings: typeof Settings !== "undefined" ? Settings.defaults() : {}
    };
  },

  /* Lee un objeto ya parseado y devuelve un guardado limpio (valores fuera de rango corregidos) */
  sanitize(parsed) {
    const base = this.defaults();
    if (!parsed || typeof parsed !== "object") return base;
    parsed = this.migrate(parsed);
    const num = (v, min, max, fb = 0) => clamp(Number.isFinite(Number(v)) ? Number(v) : fb, min, max);
    base.dataBits = Math.floor(num(parsed.dataBits, 0, 1e9));
    if (parsed.upgrades) {
      base.upgrades.maxLivesLevel = num(parsed.upgrades.maxLivesLevel, 0, 2);
      base.upgrades.hoverLevel = num(parsed.upgrades.hoverLevel, 0, 3);
      base.upgrades.magnetLevel = num(parsed.upgrades.magnetLevel, 0, 2);
    }
    if (Array.isArray(parsed.unlockedWeapons)) {
      base.unlockedWeapons = Array.from(new Set(["blaster", ...parsed.unlockedWeapons.filter((w) => WEAPONS[w])]));
    }
    if (parsed.equippedWeapon && base.unlockedWeapons.includes(parsed.equippedWeapon)) {
      base.equippedWeapon = parsed.equippedWeapon;
    }
    if (parsed.weaponLevels && typeof parsed.weaponLevels === "object") {
      for (const id of Object.keys(WEAPONS)) {
        const lv = num(parsed.weaponLevels[id], 0, WEAPON_MAX_LEVEL);
        if (lv) base.weaponLevels[id] = Math.floor(lv);
      }
    }
    if (Array.isArray(parsed.unlockedSkins)) {
      base.unlockedSkins = Array.from(new Set(["standard", ...parsed.unlockedSkins.filter((s) => SKINS[s])]));
    }
    if (parsed.equippedSkin && base.unlockedSkins.includes(parsed.equippedSkin)) {
      base.equippedSkin = parsed.equippedSkin;
    }
    if (parsed.consumables && typeof parsed.consumables === "object") {
      for (const id of Object.keys(CONSUMABLES)) base.consumables[id] = Math.floor(num(parsed.consumables[id], 0, CONSUMABLES[id].max));
    }
    if (parsed.armedConsumables && typeof parsed.armedConsumables === "object") {
      for (const id of Object.keys(CONSUMABLES)) {
        if (parsed.armedConsumables[id] !== undefined) base.armedConsumables[id] = Boolean(parsed.armedConsumables[id]);
      }
    }
    base.criticalCoreMode = Boolean(parsed.criticalCoreMode);
    base.gigaCoreOwned = Boolean(parsed.gigaCoreOwned);
    base.infiniteSuper = Boolean(parsed.infiniteSuper);
    if (parsed.hardware && typeof parsed.hardware === "object") {
      for (const key of Object.keys(parsed.hardware)) {
        const list = parsed.hardware[key];
        if (Array.isArray(list)) {
          base.hardware[key] = Array.from(new Set(list.filter((t) => HARDWARE_TYPES[t])));
        }
      }
    }
    if (Array.isArray(parsed.hardwareRewards)) {
      base.hardwareRewards = Array.from(new Set(parsed.hardwareRewards.map(Number).filter((n) => Number.isFinite(n))));
    }
    if (Array.isArray(parsed.puzzleRewards)) {
      const known = typeof PUZZLES !== "undefined" ? PUZZLES.map((p) => p.id).concat(PUZZLE_MURAL_ID) : null;
      base.puzzleRewards = Array.from(new Set(parsed.puzzleRewards.filter((id) => typeof id === "string" && (!known || known.includes(id)))));
    }
    if (Array.isArray(parsed.completedLevels)) {
      base.completedLevels = Array.from(new Set(parsed.completedLevels.map(Number).filter((n) => n >= 1 && n <= 99)));
    }
    if (Number.isFinite(Number(parsed.maxUnlockedLevel))) {
      base.maxUnlockedLevel = Math.max(0, Math.floor(Number(parsed.maxUnlockedLevel)));
    }
    base.autoFire = Boolean(parsed.autoFire);
    if (parsed.cameraZoom !== undefined) {
      base.cameraZoom = clamp(Number(parsed.cameraZoom) || 1, USER_ZOOM.min, USER_ZOOM.max);
    }
    if (parsed.equippedShipSkin && SHIP_SKINS[parsed.equippedShipSkin]) {
      base.equippedShipSkin = parsed.equippedShipSkin;
    }
    if (parsed.records && typeof parsed.records === "object") {
      for (const key of Object.keys(parsed.records)) {
        const r = parsed.records[key];
        if (!r || typeof r !== "object") continue;
        base.records[key] = {
          time: r.time > 0 ? Number(r.time) : 0,
          rank: RANKS.includes(r.rank) ? r.rank : "",
          hw: Math.floor(num(r.hw, 0, 99)),
          clears: Math.floor(num(r.clears, 0, 1e6)),
          bits: Math.floor(num(r.bits, 0, 1e9)),
          noHit: Boolean(r.noHit)
        };
      }
    }
    if (parsed.achievements && typeof parsed.achievements === "object") {
      for (const id of Object.keys(parsed.achievements)) {
        if (typeof parsed.achievements[id] === "string") base.achievements[id] = parsed.achievements[id];
      }
    }
    if (parsed.stats && typeof parsed.stats === "object") {
      for (const k of Object.keys(base.stats)) base.stats[k] = num(parsed.stats[k], 0, 1e12);
    }
    base.tutorialDone = Boolean(parsed.tutorialDone);
    if (parsed.daily && typeof parsed.daily === "object") {
      base.daily.last = typeof parsed.daily.last === "string" ? parsed.daily.last : "";
      base.daily.streak = Math.floor(num(parsed.daily.streak, 0, 1e5));
      if (parsed.daily.best && typeof parsed.daily.best === "object") {
        const keys = Object.keys(parsed.daily.best).slice(-30); // sólo los últimos 30 días
        for (const k of keys) if (Number(parsed.daily.best[k]) > 0) base.daily.best[k] = Number(parsed.daily.best[k]);
      }
    }
    base.bossRushBest = num(parsed.bossRushBest, 0, 1e6);
    if (typeof Settings !== "undefined") base.settings = Settings.sanitize(parsed.settings);
    return base;
  },

  /* Migraciones entre versiones del guardado (se aplican en cadena) */
  migrate(data) {
    const v = Number(data.version) || 1;
    if (v < 2) {
      // v1 (NovaBot): sin récords, logros ni ajustes; la sanitización rellena los valores nuevos
      data.version = 2;
    }
    if (v < 3) {
      // v3: el Sector Ω pasa del id 21 al 99 (los ids 21-30 son ahora los sectores S21-S30).
      // En un guardado v2 el id 21 sólo podía ser el secreto: se traslada su marca, récord y fantasma.
      const OLD = 21;
      const NEW = 99;
      if (Array.isArray(data.completedLevels)) {
        data.completedLevels = data.completedLevels.map((id) => (Number(id) === OLD ? NEW : id));
      }
      if (data.records && typeof data.records === "object" && data.records[String(OLD)]) {
        if (!data.records[String(NEW)]) data.records[String(NEW)] = data.records[String(OLD)];
        delete data.records[String(OLD)];
      }
      if (data.hardware && typeof data.hardware === "object") delete data.hardware[String(OLD)];
      try {
        const ghost = localStorage.getItem(`cosmobot_ghost_${OLD}`);
        if (ghost && !localStorage.getItem(`cosmobot_ghost_${NEW}`)) localStorage.setItem(`cosmobot_ghost_${NEW}`, ghost);
        localStorage.removeItem(`cosmobot_ghost_${OLD}`);
      } catch (_) {
        /* sin acceso a localStorage: el fantasma se pierde, no pasa nada */
      }
      data.version = 3;
    }
    return data;
  },

  readRaw(key) {
    try {
      return localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  },

  load() {
    let raw = this.readRaw(SAVE_STORAGE_KEY);
    if (!raw) {
      // Primera vez con la versión 2: migra el guardado antiguo de NovaBot si existe
      for (const key of SAVE_LEGACY_KEYS) {
        raw = this.readRaw(key);
        if (raw) break;
      }
    }
    if (!raw) raw = this.readRaw(SAVE_BACKUP_KEY);
    if (!raw) return this.defaults();
    try {
      return this.sanitize(JSON.parse(raw));
    } catch (_) {
      // Guardado dañado: intenta la copia de seguridad
      try {
        const backup = this.readRaw(SAVE_BACKUP_KEY);
        if (backup) return this.sanitize(JSON.parse(backup));
      } catch (__) {
        /* sin copia válida */
      }
      return this.defaults();
    }
  },

  save(data) {
    try {
      data.version = SAVE_VERSION;
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(data));
    } catch (_) {
      /* Ignorar errores de cuota/privacidad */
    }
  },

  /* Copia de seguridad (se llama al completar un sector) */
  backup(data) {
    try {
      localStorage.setItem(SAVE_BACKUP_KEY, JSON.stringify(data));
    } catch (_) {
      /* sin espacio: no pasa nada */
    }
  },

  /* Código de texto con toda la partida: COSMO2:<base64 de JSON>.<suma de control> */
  exportCode(data) {
    const json = JSON.stringify(data);
    const b64 = btoa(unescape(encodeURIComponent(json)));
    return `${SAVE_EXPORT_PREFIX}${b64}.${this.checksum(b64)}`;
  },

  /* Devuelve el guardado limpio o lanza un Error con un mensaje para el jugador */
  importCode(code) {
    const text = String(code || "").replace(/\s+/g, "");
    if (!text.startsWith(SAVE_EXPORT_PREFIX)) throw new Error("El código no es de CosmoBot (debe empezar por COSMO2:)");
    const body = text.slice(SAVE_EXPORT_PREFIX.length);
    const dot = body.lastIndexOf(".");
    if (dot < 0) throw new Error("Código incompleto");
    const b64 = body.slice(0, dot);
    if (this.checksum(b64) !== body.slice(dot + 1)) throw new Error("El código está dañado o incompleto (suma de control)");
    let parsed;
    try {
      parsed = JSON.parse(decodeURIComponent(escape(atob(b64))));
    } catch (_) {
      throw new Error("No se pudo leer el código");
    }
    return this.sanitize(parsed);
  },

  checksum(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  }
};

/* Fantasmas de contrarreloj: se guardan aparte (pueden ocupar decenas de KB) */
const GhostStore = {
  key(levelId) {
    return `cosmobot_ghost_${levelId}`;
  },
  load(levelId) {
    try {
      const raw = localStorage.getItem(this.key(levelId));
      if (!raw) return null;
      const g = JSON.parse(raw);
      return g && Array.isArray(g.f) && g.f.length ? g : null;
    } catch (_) {
      return null;
    }
  },
  save(levelId, ghost) {
    try {
      localStorage.setItem(this.key(levelId), JSON.stringify(ghost));
    } catch (_) {
      /* sin espacio para el fantasma: se ignora */
    }
  },
  clearAll() {
    try {
      const keys = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith("cosmobot_ghost_")) keys.push(k);
      }
      keys.forEach((k) => localStorage.removeItem(k));
    } catch (_) {
      /* nada */
    }
  }
};
