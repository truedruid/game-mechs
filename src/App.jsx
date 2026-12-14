import { useEffect, useRef, useState } from "react";
import { mount as mountElementalBreeders } from "./games/elemental-breeders/index.js";
import { mount as mountTraitForge } from "./games/traitforge/index.js";
import { mount as mountTraitForgeAbyss } from "./games/traitforge-abyss/index.js";
import { mount as mountVaalPit } from "./games/vaalpit/index.js";
import { mount as mountForgeDefense } from "./games/forge-defense/index.js";

const GAMES = [
  { id: "traitforge", label: "TraitForge", badge: "LIVE", mount: mountTraitForge },
  { id: "traitforge-abyss", label: "TraitForge: Abyss", badge: "LIVE", mount: mountTraitForgeAbyss },
  { id: "elemental-breeders", label: "Elemental Breeders", badge: "LIVE", mount: mountElementalBreeders },
  { id: "vaalpit", label: "VaalPit", badge: "STUB", mount: mountVaalPit },
  { id: "forge-defense", label: "Forge Defense", badge: "STUB", mount: mountForgeDefense }
];

const SESSION_STORAGE_KEY = "game_lab_session_seconds_v1";

function getInitialGameId() {
  try {
    const param = new URLSearchParams(window.location.search).get("game");
    if (param && GAMES.some((g) => g.id === param)) {
      return param;
    }
  } catch {
    // Ignore URL parsing issues
  }
  return "traitforge";
}

function loadSessionSeconds() {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveSessionSeconds(map) {
  try {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota / privacy errors
  }
}

function formatDuration(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

async function copyToClipboard(text) {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export default function App() {
  const [activeId, setActiveId] = useState(getInitialGameId);
  const [seed, setSeed] = useState("1337");
  const [runsCount, setRunsCount] = useState(1);
  const [sessionMap, setSessionMap] = useState(loadSessionSeconds);
  const [copiedTag, setCopiedTag] = useState(null);
  const hostRef = useRef(null);
  const copyTimerRef = useRef(null);

  const secondsPlayed = sessionMap[activeId] || 0;

  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get("game") !== activeId) {
        url.searchParams.set("game", activeId);
        window.history.replaceState({}, "", url.toString());
      }
    } catch {
      // Ignore history API restrictions
    }
  }, [activeId]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      setSessionMap((prev) => {
        const next = {
          ...prev,
          [activeId]: (prev[activeId] || 0) + 1
        };
        saveSessionSeconds(next);
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeId]);

  useEffect(() => {
    const el = hostRef.current;
    const game = GAMES.find((g) => g.id === activeId);
    if (!el || !game) return undefined;

    const cleanup = game.mount(el, { seed: seed.trim() || "1337" });
    return () => {
      if (typeof cleanup === "function") cleanup();
    };
  }, [activeId, seed, runsCount]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleSelectGame = (id) => {
    if (id === activeId) return;
    setActiveId(id);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("game", id);
      window.history.replaceState({}, "", url.toString());
    } catch {
      // Ignore history API restrictions
    }
  };

  const randomizeSeed = () => {
    const next = String(Math.floor(1000 + Math.random() * 900000));
    setSeed(next);
  };

  const triggerCopyFeedback = (tag) => {
    setCopiedTag(tag);
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopiedTag(null), 1500);
  };

  const handleCopySeed = async () => {
    const activeSeed = seed.trim() || "1337";
    const ok = await copyToClipboard(activeSeed);
    if (ok) triggerCopyFeedback("seed");
  };

  const handleCopyMetrics = async () => {
    const payload = {
      gameId: activeId,
      seed: seed.trim() || "1337",
      runsCount,
      secondsPlayed
    };
    const ok = await copyToClipboard(JSON.stringify(payload, null, 2));
    if (ok) triggerCopyFeedback("metrics");
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#080b12",
        color: "#e6edf3",
        fontFamily: "Inter, system-ui, -apple-system, sans-serif",
        padding: "14px 18px"
      }}
    >
      <header
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "12px",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: "14px",
          paddingBottom: "12px",
          borderBottom: "1px solid #1e293b"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          <strong style={{ fontSize: "16px", letterSpacing: "0.02em", color: "#f8fafc" }}>
            GAME LAB
          </strong>
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            {GAMES.map((g) => {
              const active = g.id === activeId;
              return (
                <button
                  key={g.id}
                  onClick={() => handleSelectGame(g.id)}
                  style={{
                    background: active ? "#1d4ed8" : "#111827",
                    color: active ? "#ffffff" : "#94a3b8",
                    border: `1px solid ${active ? "#3b82f6" : "#263147"}`,
                    borderRadius: "8px",
                    padding: "6px 12px",
                    fontSize: "12px",
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "6px"
                  }}
                >
                  <span>{g.label}</span>
                  <span
                    style={{
                      fontSize: "10px",
                      padding: "1px 5px",
                      borderRadius: "4px",
                      background: g.badge === "LIVE" ? "rgba(34,197,94,0.2)" : "rgba(148,163,184,0.16)",
                      color: g.badge === "LIVE" ? "#4ade80" : "#94a3b8"
                    }}
                  >
                    {g.badge}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <span
            data-testid="runs-badge"
            style={{
              background: "#0f172a",
              color: "#cbd5e1",
              border: "1px solid #263147",
              borderRadius: "6px",
              padding: "4px 8px",
              fontSize: "12px",
              fontWeight: 600,
              fontFamily: "ui-monospace, monospace"
            }}
          >
            Runs: {runsCount}
          </span>
          <span
            data-testid="session-badge"
            style={{
              background: "#0f172a",
              color: "#93c5fd",
              border: "1px solid #263147",
              borderRadius: "6px",
              padding: "4px 8px",
              fontSize: "12px",
              fontWeight: 600,
              fontFamily: "ui-monospace, monospace"
            }}
          >
            Session: {formatDuration(secondsPlayed)}
          </span>
          <label style={{ fontSize: "12px", color: "#94a3b8", display: "flex", alignItems: "center", gap: "6px" }}>
            Seed
            <input
              type="text"
              value={seed}
              onChange={(e) => setSeed(e.target.value)}
              style={{
                width: "96px",
                background: "#0f172a",
                color: "#f8fafc",
                border: "1px solid #334155",
                borderRadius: "6px",
                padding: "4px 8px",
                fontSize: "12px",
                fontFamily: "ui-monospace, monospace"
              }}
            />
          </label>
          <button
            onClick={handleCopySeed}
            style={{
              background: "#1e293b",
              color: copiedTag === "seed" ? "#4ade80" : "#e2e8f0",
              border: "1px solid #334155",
              borderRadius: "6px",
              padding: "5px 10px",
              fontSize: "12px",
              fontWeight: 600,
              cursor: "pointer"
            }}
          >
            {copiedTag === "seed" ? "Seed Copied" : "Copy Seed"}
          </button>
          <button
            onClick={randomizeSeed}
            style={{
              background: "#1e293b",
              color: "#e2e8f0",
              border: "1px solid #334155",
              borderRadius: "6px",
              padding: "5px 10px",
              fontSize: "12px",
              fontWeight: 600,
              cursor: "pointer"
            }}
          >
            Random Seed
          </button>
          <button
            onClick={() => setRunsCount((n) => n + 1)}
            style={{
              background: "#1e293b",
              color: "#fde047",
              border: "1px solid #475569",
              borderRadius: "6px",
              padding: "5px 10px",
              fontSize: "12px",
              fontWeight: 600,
              cursor: "pointer"
            }}
          >
            Restart Run
          </button>
          <button
            onClick={handleCopyMetrics}
            style={{
              background: "#1e293b",
              color: copiedTag === "metrics" ? "#4ade80" : "#cbd5e1",
              border: "1px solid #334155",
              borderRadius: "6px",
              padding: "5px 10px",
              fontSize: "12px",
              fontWeight: 600,
              cursor: "pointer"
            }}
          >
            {copiedTag === "metrics" ? "Metrics Copied" : "Copy Debug/Metrics"}
          </button>
        </div>
      </header>

      <main ref={hostRef} />
    </div>
  );
}
