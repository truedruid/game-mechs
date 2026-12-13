import { WEAPON_DEFS } from "../../shared/data.js";
import { mulberry32 } from "../../shared/rng.js";

export function mount(containerEl, { seed = "1337" } = {}) {
  const numSeed = String(seed).split("").reduce((a, c) => (a * 33 + c.charCodeAt(0)) >>> 0, 5381);
  const rng = mulberry32(numSeed);
  const defs = Object.values(WEAPON_DEFS);
  const sample = defs[Math.floor(rng() * defs.length)];

  containerEl.innerHTML = `
    <div style="padding:28px;border:1px solid #2a364f;border-radius:12px;background:#111622;color:#e6edf3;max-width:720px;">
      <div style="font-size:18px;font-weight:800;color:#38bdf8;margin-bottom:8px;">Forge Defense — Future Lab Slot</div>
      <div style="font-size:13px;color:#94a3b8;line-height:1.6;margin-bottom:14px;">
        Stub slot wired to shared <code>rng.js</code>, <code>shop.js</code>, and <code>homestead.js</code> defense structures.
      </div>
      <div style="font-size:12px;color:#fde047;">Seed: <strong>${String(seed)}</strong> · Featured Turret: ${sample.icon} ${sample.name} (${sample.element})</div>
    </div>
  `;

  return () => {
    containerEl.innerHTML = "";
  };
}
