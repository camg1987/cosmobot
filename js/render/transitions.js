"use strict";
/* Transiciones entre escenas.
   · "iris": un círculo que se cierra sobre CosmoBot y se vuelve a abrir en la escena nueva.
   · "crt":  la imagen se aplasta en una línea brillante y un punto, como un televisor antiguo
             al apagarse, y se enciende al revés.
   start(tipo, alCambiar) ejecuta alCambiar() en el punto ciego (pantalla en negro). */

class TransitionFX {
  constructor() {
    this.active = false;
    this.type = "iris";
    this.phase = "out";
    this.t = 0;
    this.outDur = 0.45;
    this.inDur = 0.5;
    this.onMid = null;
    this.buffer = document.createElement("canvas");
    this.buffer.width = CANVAS_WIDTH;
    this.buffer.height = CANVAS_HEIGHT;
    this.bctx = this.buffer.getContext("2d");
  }

  start(type, onMid) {
    this.active = true;
    this.type = type;
    this.phase = "out";
    this.t = 0;
    this.onMid = onMid;
  }

  /* Sólo la segunda mitad (abrir): para cuando la escena ya está cargada (p. ej. desde el menú) */
  startIn(type) {
    this.active = true;
    this.type = type;
    this.phase = "in";
    this.t = 0;
    this.onMid = null;
  }

  /* true mientras la pantalla se está cerrando: el motor pausa la simulación */
  get blocking() {
    return this.active && this.phase === "out";
  }

  update(dt) {
    if (!this.active) return;
    this.t += dt;
    if (this.phase === "out" && this.t >= this.outDur) {
      this.phase = "in";
      this.t = 0;
      const cb = this.onMid;
      this.onMid = null;
      if (cb) cb();
    } else if (this.phase === "in" && this.t >= this.inDur) {
      this.active = false;
    }
  }

  /* progreso de cierre: 0 = abierto del todo, 1 = negro total */
  closure() {
    if (this.phase === "out") return clamp(this.t / this.outDur, 0, 1);
    return 1 - clamp(this.t / this.inDur, 0, 1);
  }

  draw(ctx, focusX, focusY) {
    if (!this.active) return;
    const c = this.closure();
    const ease = c * c * (3 - 2 * c);
    ctx.save();
    GFX.screenTransform(ctx);
    if (this.type === "crt") this.drawCRT(ctx, ease);
    else this.drawIris(ctx, ease, focusX, focusY);
    ctx.restore();
  }

  drawIris(ctx, k, fx, fy) {
    const cx = clamp(fx == null ? CANVAS_WIDTH / 2 : fx, 0, CANVAS_WIDTH);
    const cy = clamp(fy == null ? CANVAS_HEIGHT / 2 : fy, 0, CANVAS_HEIGHT);
    const maxR = Math.hypot(Math.max(cx, CANVAS_WIDTH - cx), Math.max(cy, CANVAS_HEIGHT - cy)) + 20;
    const r = maxR * (1 - k);
    ctx.fillStyle = "#020617";
    ctx.beginPath();
    ctx.rect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    // Iris hexagonal (geométrico) que gira mientras se cierra
    const rot = k * Math.PI * 0.5;
    for (let i = 0; i <= 6; i++) {
      const a = rot + (i / 6) * Math.PI * 2;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill("evenodd");
    // Borde de neón sin shadowBlur (en móviles y Canvas por software es muy caro en trazos grandes)
    if (r > 2 && k > 0.02) {
      ctx.strokeStyle = "rgba(0, 240, 255, 0.25)";
      ctx.lineWidth = 14;
      ctx.stroke();
      ctx.strokeStyle = "#00F0FF";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  drawCRT(ctx, k) {
    // Copia la imagen actual y la aplasta verticalmente (y después horizontalmente)
    this.bctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    this.bctx.drawImage(ctx.canvas, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    const sy = Math.max(0.004, 1 - Math.min(1, k / 0.7));
    const sx = k < 0.7 ? 1 : Math.max(0.002, 1 - (k - 0.7) / 0.3);
    const w = CANVAS_WIDTH * sx;
    const h = CANVAS_HEIGHT * sy;
    ctx.globalAlpha = 1;
    ctx.drawImage(this.buffer, (CANVAS_WIDTH - w) / 2, (CANVAS_HEIGHT - h) / 2, w, h);
    // Brillo de fósforo al colapsar
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = `rgba(200, 255, 255, ${Math.min(0.9, k * 1.1)})`;
    ctx.fillRect((CANVAS_WIDTH - w) / 2, CANVAS_HEIGHT / 2 - Math.max(1.5, h / 2), w, Math.max(3, h));
    ctx.globalCompositeOperation = "source-over";
    // Scanlines
    ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
    for (let y = 0; y < CANVAS_HEIGHT; y += 3) ctx.fillRect(0, y, CANVAS_WIDTH, 1);
  }
}
