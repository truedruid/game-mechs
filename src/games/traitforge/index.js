import { TraitForgeEngine } from "./engine.js";
import { TraitForgeUI } from "./ui.js";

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
    engine = new TraitForgeEngine(runSeed);
    ui = new TraitForgeUI(containerEl, engine, {
      onNewSeed: (nextSeed) => {
        activeSeed = String(nextSeed || "1337");
        boot(activeSeed);
      }
    });
  }

  const onKeyDown = (ev) => {
    if (cleanedUp || !engine || !ui) return;
    const tag = ev.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (ev.key === "Escape") {
      if (ui.showDeckModal) {
        ui.showDeckModal = false;
        ui.render();
      } else if (engine.selectedCardUid) {
        engine.selectedCardUid = null;
        ui.render();
      }
    }
  };

  window.addEventListener("keydown", onKeyDown);
  boot(activeSeed);

  return () => {
    cleanedUp = true;
    window.removeEventListener("keydown", onKeyDown);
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
