// src/shared/ui.js — Clean ESM UI helpers (no window.VB global pollution)

export function createDomHelpers(rootEl) {
  return {
    q(selector) {
      return rootEl ? rootEl.querySelector(selector) : null;
    },
    qa(selector) {
      return rootEl ? Array.from(rootEl.querySelectorAll(selector)) : [];
    },
    el(tag, attrs = {}, html = "") {
      const node = document.createElement(tag);
      for (const [k, v] of Object.entries(attrs)) {
        if (k === "className") node.className = v;
        else if (k === "style" && typeof v === "string") node.style.cssText = v;
        else node.setAttribute(k, v);
      }
      if (html) node.innerHTML = html;
      return node;
    }
  };
}