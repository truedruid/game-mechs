import { TraitForgeAbyssEngine } from "./engine.js";
import { TraitForgeAbyssUI } from "./ui.js";

export function mount(containerEl, { seed = "1337" } = {}) {
  let activeSeed = String(seed || "1337");
  let engine = null;
  let ui = null;
  let cleanedUp = false;

  function boot(runSeed) {
    if (cleanedUp) return;
    if (ui) {
      ui.destroy();
      ui = null;
    }
    if (engine) {
      engine.destroy();
      engine = null;
    }
    engine = new TraitForgeAbyssEngine(runSeed);
    ui = new TraitForgeAbyssUI(containerEl, engine, {
      onNewSeed: (nextSeed) => {
        activeSeed = String(nextSeed || "1337");
        boot(activeSeed);
      }
    });
  }

  boot(activeSeed);

  return () => {
    cleanedUp = true;
    if (ui) {
      ui.destroy();
      ui = null;
    }
    if (engine) {
      engine.destroy();
      engine = null;
    }
    if (containerEl) {
      containerEl.innerHTML = "";
    }
  };
}
