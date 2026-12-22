// Keyboard + mouse input. Keys are tracked as held state; one-shot
// actions (item, pause, mute, confirm) fire through callbacks.

export class Input {
  constructor(canvas, hooks) {
    this.hooks = hooks;
    this.keys = new Set();
    this.mouseX = 0.5;
    this.mouseDown = false;
    this.canvas = canvas;

    window.addEventListener("keydown", (e) => {
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
      if (!e.repeat) {
        if (k === "e" || k === " ") hooks.onItem();
        if (k === "p" || k === "escape") hooks.onPause();
        if (k === "m") hooks.onMute();
        if (k === "enter") hooks.onConfirm();
      }
      this.keys.add(k);
      hooks.onAnyInput();
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener("blur", () => this.keys.clear());

    canvas.addEventListener("mousemove", (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = (e.clientX - r.left) / r.width;
      this.mouseY = (e.clientY - r.top) / r.height;
    });
    canvas.addEventListener("mousedown", (e) => {
      this.mouseDown = true;
      const r = canvas.getBoundingClientRect();
      hooks.onClick((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
      hooks.onAnyInput();
    });
    window.addEventListener("mouseup", () => { this.mouseDown = false; });
    canvas.addEventListener("touchstart", (e) => {
      const t = e.touches[0];
      const r = canvas.getBoundingClientRect();
      hooks.onClick((t.clientX - r.left) / r.width, (t.clientY - r.top) / r.height);
      hooks.onAnyInput();
    }, { passive: true });
  }

  // Held-state snapshot for the physics step. Mouse steering: hold the
  // button and lean left/right of centre; the kart always accelerates
  // while the mouse is held, so mouse-only play works.
  state() {
    const k = this.keys;
    const mouseSteer = this.mouseDown ? (this.mouseX < 0.42 ? -1 : this.mouseX > 0.58 ? 1 : 0) : 0;
    return {
      left: k.has("arrowleft") || k.has("a") || mouseSteer < 0,
      right: k.has("arrowright") || k.has("d") || mouseSteer > 0,
      up: k.has("arrowup") || k.has("w") || this.mouseDown,
      down: k.has("arrowdown") || k.has("s"),
      drift: k.has("shift"),
    };
  }
}
