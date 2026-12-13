import { VB_CONFIG } from "../../shared/config.js";
import { createPRNG } from "../../shared/prng.js";

export function mount(containerEl, { seed = "1337" } = {}) {
  const prng = createPRNG(typeof seed === "number" ? seed : seed.split("").reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 1));
  const preview = VB_CONFIG.TIERS.slice(1).map(t => `${t.icon} T${t.tier} ${t.name}`).join(" · ");

  containerEl.innerHTML = `
    <div style="padding:28px;border:1px solid #2a364f;border-radius:12px;background:#111622;color:#e6edf3;max-width:720px;">
      <div style="font-size:18px;font-weight:800;color:#c084fc;margin-bottom:8px;">VaalPit — Future Lab Slot</div>
      <div style="font-size:13px;color:#94a3b8;line-height:1.6;margin-bottom:14px;">
        Stub slot wired to shared <code>config.js</code>, <code>prng.js</code>, <code>mechanics-board.js</code>, and <code>mechanics-forge.js</code>.
      </div>
      <div style="font-size:12px;color:#fde047;margin-bottom:8px;">Seed: <strong>${String(seed)}</strong> · Roll Preview: ${prng.int(1, 6)} + ${prng.int(1, 6)}</div>
      <div style="font-size:12px;color:#cbd5e1;">${preview}</div>
    </div>
  `;

  return () => {
    containerEl.innerHTML = "";
  };
}
