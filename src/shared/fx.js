export class FXEngine {
  constructor(containerEl, targetCanvas = null) {
    this.container = containerEl;
    this.targetCanvas = targetCanvas;
    this.beams = [];
    this.particles = [];
    this.rings = [];
    this.texts = [];
    this.shake = 0;
    this.lastTime = performance.now();
    this._rafId = null;
    this._destroyed = false;
    this._flashTimer = null;

    if (this.container) {
      const computedPos = window.getComputedStyle(this.container).position;
      if (computedPos === "static") {
        this._prevPosition = this.container.style.position;
        this.container.style.position = "relative";
      } else {
        this._prevPosition = null;
      }

      this.flashEl = document.createElement("div");
      this.flashEl.style.cssText =
        "position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity 90ms ease-out;z-index:30;";
      this.container.appendChild(this.flashEl);

      this.canvas = document.createElement("canvas");
      this.canvas.style.cssText =
        "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:31;";
      this.container.appendChild(this.canvas);
      this.ctx = this.canvas.getContext("2d");

      this._resize = () => {
        if (!this.container || !this.canvas) return;
        const rect = this.container.getBoundingClientRect();
        this.canvas.width = Math.max(1, Math.round(rect.width));
        this.canvas.height = Math.max(1, Math.round(rect.height));
      };

      window.addEventListener("resize", this._resize);
      if (typeof ResizeObserver !== "undefined") {
        this._ro = new ResizeObserver(this._resize);
        this._ro.observe(this.container);
      }
      this._resize();
    } else {
      this.canvas = null;
      this.ctx = null;
      this.flashEl = null;
    }

    this._rafId = requestAnimationFrame((t) => this._loop(t));
  }

  addShake(amount) {
    this.shake = Math.min(24, this.shake + amount);
  }

  flashScreen(color = "#ffffff", alpha = 0.35) {
    if (!this.flashEl || this._destroyed) return;
    this.flashEl.style.background = color;
    this.flashEl.style.opacity = String(alpha);
    clearTimeout(this._flashTimer);
    this._flashTimer = setTimeout(() => {
      if (this.flashEl && !this._destroyed) this.flashEl.style.opacity = "0";
    }, 90);
  }

  spawnBeam(x, y, color, tier = 3) {
    this.beams.push({
      x,
      y,
      color,
      width: 14 + tier * 8,
      life: 1.0,
      decay: tier >= 5 ? 0.009 : 0.018
    });
    this.rings.push({ x, y, r: 8, maxR: 50 + tier * 24, color, life: 1.0 });

    const count = 10 + tier * 9;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 2 + Math.random() * (3 + tier * 1.4);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 2.5,
        size: 2 + Math.random() * 3.5,
        color,
        life: 1.0
      });
    }

    if (tier >= 4) this.addShake(tier * 2.2);
    if (tier >= 5) this.flashScreen(color, tier >= 6 ? 0.45 : 0.25);
  }

  spawnRing(x, y, maxR = 60, color = "#38bdf8") {
    this.rings.push({ x, y, r: 8, maxR, color, life: 1.0 });
  }

  spawnFloatText(x, y, text, color = "#fde047") {
    this.texts.push({ x, y, text, color, life: 1.0, vy: -1.4 });
  }

  _loop(now) {
    if (this._destroyed) return;
    const dt = Math.min(3, Math.max(0.25, (now - this.lastTime) / 16.6667));
    this.lastTime = now;

    if (this.ctx && this.canvas) {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

      for (let i = this.beams.length - 1; i >= 0; i--) {
        const b = this.beams[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, b.life);
        const grad = ctx.createLinearGradient(b.x - b.width, 0, b.x + b.width, 0);
        grad.addColorStop(0, "transparent");
        grad.addColorStop(0.35, b.color);
        grad.addColorStop(0.5, "#ffffff");
        grad.addColorStop(0.65, b.color);
        grad.addColorStop(1, "transparent");
        ctx.fillStyle = grad;
        ctx.fillRect(b.x - b.width, 0, b.width * 2, b.y + 18);
        ctx.restore();
        b.life -= b.decay * dt;
        if (b.life <= 0) this.beams.splice(i, 1);
      }

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.r += (r.maxR - r.r) * (1 - Math.pow(0.84, dt));
        r.life -= 0.035 * dt;
        ctx.save();
        ctx.globalAlpha = Math.max(0, r.life);
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        if (r.life <= 0) this.rings.splice(i, 1);
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 0.16 * dt;
        p.life -= 0.024 * dt;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size);
        ctx.restore();
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      for (let i = this.texts.length - 1; i >= 0; i--) {
        const t = this.texts[i];
        t.y += t.vy * dt;
        t.life -= 0.018 * dt;
        ctx.save();
        ctx.globalAlpha = Math.max(0, t.life);
        ctx.font = "900 15px Inter, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.strokeStyle = "#000";
        ctx.lineWidth = 4;
        ctx.strokeText(t.text, t.x, t.y);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, t.x, t.y);
        ctx.restore();
        if (t.life <= 0) this.texts.splice(i, 1);
      }
    }

    const shakeEl = this.targetCanvas || this.container;
    if (shakeEl) {
      if (this.shake > 0.3) {
        const dx = (Math.random() - 0.5) * this.shake;
        const dy = (Math.random() - 0.5) * this.shake;
        shakeEl.style.transform = `translate(${dx}px, ${dy}px)`;
        this.shake *= Math.pow(0.84, dt);
      } else {
        this.shake = 0;
        shakeEl.style.transform = "";
      }
    }

    this._rafId = requestAnimationFrame((t) => this._loop(t));
  }

  destroy() {
    this._destroyed = true;
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    clearTimeout(this._flashTimer);
    if (this._resize) window.removeEventListener("resize", this._resize);
    if (this._ro) {
      this._ro.disconnect();
      this._ro = null;
    }
    const shakeEl = this.targetCanvas || this.container;
    if (shakeEl) shakeEl.style.transform = "";
    if (this.container && this._prevPosition !== null) {
      this.container.style.position = this._prevPosition;
    }
    if (this.canvas && this.canvas.parentNode) this.canvas.parentNode.removeChild(this.canvas);
    if (this.flashEl && this.flashEl.parentNode) this.flashEl.parentNode.removeChild(this.flashEl);
    this.beams = [];
    this.particles = [];
    this.rings = [];
    this.texts = [];
    this.canvas = null;
    this.ctx = null;
    this.flashEl = null;
  }
}