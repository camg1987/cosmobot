"use strict";
/* Progresión lineal de la campaña (se persiste dentro del guardado de SaveManager).

   Regla: en una partida nueva sólo está abierto el Sector 01. El Sector N se desbloquea al
   completar el Sector N-1. Se guardan los ids completados (saveData.completedLevels, marcas
   CLEARED del Hub) y el índice del sector más alto desbloqueado (saveData.maxUnlockedLevel).
   Los índices son posiciones en LEVELS (0 = S01); sólo se consulta LEVELS al llamar a las
   funciones, así que este fichero puede cargarse antes que los datos de niveles.

   Sector secreto Ω (js/levels/level-secret.js): va al final de LEVELS con secret: true, NO forma
   parte de la cadena lineal y se abre al reunir piezas de hardware (HardwareRewards). */

/* Id del Sector Ω: 99 desde el guardado v3 (antes 21; los sectores S21-S30 usan ahora 21-30) */
const SECRET_LEVEL_ID = 99;
const LEGACY_SECRET_LEVEL_ID = 21;

/* Nº de sectores de la campaña (los secretos van siempre al final de LEVELS) */
function CAMPAIGN_LENGTH() {
  let n = 0;
  while (n < LEVELS.length && !LEVELS[n].secret) n++;
  return n;
}

function secretLevelIndex() {
  return LEVELS.findIndex((lv) => lv.secret);
}

const Progression = {
  /* ¿Se ha completado el sector de índice `index`? */
  isCompleted(save, index) {
    const lv = LEVELS[index];
    return Boolean(lv && (save.completedLevels || []).includes(lv.id));
  },

  /* ¿Puede entrar CosmoBot en el sector de índice `index`? */
  isUnlocked(save, index) {
    if (index < 0 || index >= LEVELS.length) return false;
    if (typeof MasterKey !== "undefined" && MasterKey.isActive()) return true; // código maestro (js/core/master-key.js)
    if (LEVELS[index].secret) return typeof HardwareRewards !== "undefined" && HardwareRewards.secretUnlocked(save);
    if (index === 0) return true;
    return index <= (save.maxUnlockedLevel || 0) || this.isCompleted(save, index - 1);
  },

  /* Etiqueta corta del sector (S01, S02... y SΩ el secreto) */
  tag(index) {
    const lv = LEVELS[index];
    if (lv && lv.secret) return "SΩ";
    return `S${String(lv ? lv.id : index + 1).padStart(2, "0")}`;
  },

  /* Recalcula el máximo desbloqueado a partir de la cadena de sectores completados
     (también migra guardados antiguos, cuando los sectores se elegían libremente) */
  sync(save) {
    const n = CAMPAIGN_LENGTH();
    let max = 0;
    while (max + 1 < n && this.isCompleted(save, max)) max++;
    save.maxUnlockedLevel = clamp(Math.max(save.maxUnlockedLevel || 0, max), 0, Math.max(0, n - 1));
    return save.maxUnlockedLevel;
  },

  /* Marca el sector como completado. Devuelve el índice recién desbloqueado o -1. */
  markCompleted(save, index) {
    const lv = LEVELS[index];
    if (!lv) return -1;
    if (!save.completedLevels) save.completedLevels = [];
    if (!save.completedLevels.includes(lv.id)) save.completedLevels.push(lv.id);
    if (lv.secret) return -1;
    const n = CAMPAIGN_LENGTH();
    const next = index + 1;
    const wasLocked = next < n && !this.isUnlocked(save, next);
    if (next < n) save.maxUnlockedLevel = Math.max(save.maxUnlockedLevel || 0, next);
    return wasLocked ? next : -1;
  }
};
