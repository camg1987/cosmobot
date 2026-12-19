"use strict";
/* Registro: qué modo usa cada nivel (level.mode) */

function createLevelMode(engine, level) {
  switch (level.mode) {
    case "orbital":
      return new OrbitalMode(engine, level);
    case "magnet":
      return new MagnetMode(engine, level);
    case "beat":
      return new BeatMode(engine, level);
    case "train":
      return new TrainMode(engine, level);
    case "mirror":
      return new MirrorMode(engine, level);
    case "credits":
      return new CreditsMode(engine, level);
    case "hub":
      return new HubMode(engine, level);
    case "shibuya":
      return new ShibuyaMode(engine, level);
    case "temple":
      return new PendulumTempleMode(engine, level);
    case "composite":
      return new CompositeMode(engine, level);
    default:
      return null;
  }
}
