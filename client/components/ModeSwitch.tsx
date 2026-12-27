"use client";

import { useState } from "react";
import { MODE_COOKIE, MODES, type Mode } from "@/shared/limits";
import { playModeTransition } from "@/client/theme/scenery";
import { music } from "@/client/theme/music";

export const MODE_LABEL: Record<Mode, string> = { casebook: "Casebook", salon: "Salon", evidence: "Evidence", rose: "Rose" };

/** Applies a mode instantly (no reload) and remembers it in a non-sensitive cookie for server rendering. */
export function applyMode(mode: Mode): void {
  const root = document.documentElement;
  const swap = () => {
    root.dataset["mode"] = mode;
    // the page content enters again, one piece after another
    root.classList.remove("mode-enter");
    void root.offsetWidth;
    root.classList.add("mode-enter");
    window.setTimeout(() => root.classList.remove("mode-enter"), 1400);
  };
  // Each mode arrives with its own transition (paper sheet, lamps, camera flash, velvet curtains).
  if (root.dataset["mode"] !== mode) void playModeTransition(mode, swap);
  music.follow(mode);
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${MODE_COOKIE}=${mode}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}

export function ModeSwitch({ initial, persist = false, onChange }: { initial: Mode; persist?: boolean; onChange?: (m: Mode) => void }) {
  const [mode, setMode] = useState<Mode>(initial);
  async function choose(m: Mode) {
    setMode(m);
    applyMode(m);
    onChange?.(m);
    if (persist) {
      await fetch("/api/account/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: m }),
        credentials: "same-origin",
      }).catch(() => undefined);
    }
  }
  return (
    <div className="mode-switch" role="group" aria-label="Display mode">
      {MODES.map((m) => (
        <button key={m} type="button" aria-pressed={mode === m} onClick={() => void choose(m)}>
          {MODE_LABEL[m]}
        </button>
      ))}
    </div>
  );
}
