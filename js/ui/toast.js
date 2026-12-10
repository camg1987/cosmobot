"use strict";
/* Avisos emergentes (logros, hitos de hardware, guardado...). Toast.show(título, texto, tipo).
   Van en cola: se muestran de uno en uno (como mucho dos a la vez) en la esquina superior
   derecha, para no tapar los resúmenes. Se crean bajo demanda: no necesitan marcado en el HTML. */

const Toast = {
  _box: null,
  _queue: [],
  _showing: 0,

  box() {
    if (this._box && document.body.contains(this._box)) return this._box;
    const host = document.getElementById("canvasWrapper") || document.body;
    const box = document.createElement("div");
    box.className = "toast-stack";
    box.setAttribute("aria-live", "polite");
    host.appendChild(box);
    this._box = box;
    return box;
  },

  /* kind: "achievement" | "reward" | "secret" | "info" | "error" */
  show(title, text = "", kind = "info", ms = 3200) {
    this._queue.push({ title, text, kind, ms });
    if (this._queue.length > 8) this._queue.shift();
    this._pump();
  },

  _pump() {
    if (this._showing >= 2 || !this._queue.length) return;
    const { title, text, kind, ms } = this._queue.shift();
    const box = this.box();
    const el = document.createElement("div");
    el.className = `toast toast-${kind}`;
    const t = document.createElement("strong");
    t.textContent = title;
    el.appendChild(t);
    if (text) {
      const s = document.createElement("span");
      s.textContent = text;
      el.appendChild(s);
    }
    box.appendChild(el);
    this._showing++;
    requestAnimationFrame(() => el.classList.add("in"));
    // El siguiente aviso entra un poco después aunque haya hueco (lectura escalonada)
    setTimeout(() => this._pump(), 700);
    setTimeout(() => {
      el.classList.remove("in");
      setTimeout(() => {
        el.remove();
        this._showing--;
        this._pump();
      }, 320);
    }, ms);
  }
};
