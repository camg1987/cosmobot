"use strict";
/* Código maestro (para probar el juego): abre todos los portales del Hub —sectores, Sector Ω y
   créditos— sin tocar la partida. Se introduce en Ajustes → Partida.

   · Al activarlo se guarda una copia exacta de la partida (en su propia clave de localStorage,
     fuera del guardado y de los códigos de exportación).
   · Al volver a bloquear se restaura esa copia: la partida queda exactamente como estaba antes de
     activarlo (se descarta lo conseguido en modo maestro) y se conservan los ajustes actuales.
   · Progression.isUnlocked y Credits.isUnlocked consultan MasterKey.isActive().

   Para cambiar la contraseña basta con editar MASTER_CODE (mayúsculas, espacios y guiones dan igual). */

const MASTER_CODE = "HYPER-PAPA-50";
const MASTER_STORAGE_KEY = "cosmobot_master_v1";

const MasterKey = (() => {
  let state = read();

  function read() {
    try {
      const raw = localStorage.getItem(MASTER_STORAGE_KEY);
      const data = raw ? JSON.parse(raw) : null;
      return data && data.active ? data : null;
    } catch (_) {
      return null;
    }
  }

  const api = {
    /* Escritura en localStorage (el autotest la sustituye para no tocar el navegador) */
    persist(data) {
      try {
        if (data) localStorage.setItem(MASTER_STORAGE_KEY, JSON.stringify(data));
        else localStorage.removeItem(MASTER_STORAGE_KEY);
      } catch (_) {
        /* sin almacenamiento: el modo dura hasta cerrar el juego */
      }
    },

    normalize(code) {
      return String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    },

    matches(code) {
      return api.normalize(code).length > 0 && api.normalize(code) === api.normalize(MASTER_CODE);
    },

    isActive() {
      return Boolean(state && state.active);
    },

    /* Activa el modo maestro guardando antes una copia de la partida */
    activate(engine) {
      if (api.isActive()) return false;
      state = { active: true, since: new Date().toISOString(), snapshot: JSON.stringify(engine.saveData) };
      api.persist(state);
      return true;
    },

    /* Vuelve a bloquear: restaura la copia (con los ajustes actuales) y devuelve la partida restaurada */
    deactivate(engine) {
      if (!api.isActive()) return null;
      let restored = null;
      try {
        restored = SaveManager.sanitize(JSON.parse(state.snapshot));
      } catch (_) {
        restored = null;
      }
      state = null;
      api.persist(null);
      if (restored) {
        restored.settings = engine.saveData.settings;
        engine.replaceSave(restored);
      } else {
        SaveManager.save(engine.saveData);
      }
      return restored;
    }
  };
  return api;
})();
