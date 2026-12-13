export class EventBus {
  constructor(maxChainDepth = 6) {
    this.listeners = {};
    this.maxChainDepth = maxChainDepth;
    this.currentDepth = 0;
    this.telemetry = [];
    this.cooldowns = new Map();
    this.traitStats = {};
  }

  on(event, fn) {
    (this.listeners[event] ||= []).push(fn);
    return () => this.off(event, fn);
  }

  off(event, fn) {
    const arr = this.listeners[event];
    if (!arr) return;
    this.listeners[event] = arr.filter(f => f !== fn);
  }

  emit(event, payload = {}) {
    if (this.currentDepth >= this.maxChainDepth) {
      this.log("log-cap", `[CAP] Halted ${event} at depth ${this.maxChainDepth}`);
      return;
    }
    this.currentDepth++;
    try {
      const list = this.listeners[event];
      if (list) {
        for (const fn of list) fn(payload, this);
      }
    } finally {
      this.currentDepth--;
    }
  }

  log(cls, text) {
    this.telemetry.push({ cls, text, ts: Date.now() });
    if (this.telemetry.length > 80) this.telemetry.shift();
  }

  clear() {
    this.listeners = {};
    this.cooldowns.clear();
    this.traitStats = {};
  }

  clearAll() {
    this.clear();
  }

  tickCooldowns(dt) {
    for (const [k, v] of this.cooldowns.entries()) {
      if (v - dt <= 0) this.cooldowns.delete(k);
      else this.cooldowns.set(k, v - dt);
    }
  }
}
