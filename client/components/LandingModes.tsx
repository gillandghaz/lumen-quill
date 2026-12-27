"use client";

import { useState } from "react";
import type { Mode } from "@/shared/limits";
import { applyMode } from "./ModeSwitch";

const MODES: { id: Mode; name: string; tag: string; text: string; view: string }[] = [
  { id: "casebook", name: "Casebook", tag: "A desk of case-sheets", text: "Paper sheets on an old city map, a pocket watch and a quill. Your own drawer of case files.", view: "Case files" },
  { id: "salon", name: "Salon", tag: "A lamplit salon", text: "Amber lamps, velvet and gilt. Your notes hang in a gallery of gilded frames.", view: "Gallery" },
  { id: "evidence", name: "Evidence", tag: "The detective's board", text: "Index cards pinned to a board and tied with red thread. Fly into any card in 3D.", view: "Case board" },
  { id: "rose", name: "Rose", tag: "A stage of roses", text: "Crimson velvet, roses and a single spotlight. Your notes turn on a stage.", view: "Stage" },
];

export function LandingModes({ initial }: { initial: Mode }) {
  const [mode, setMode] = useState<Mode>(initial);
  return (
    <section id="modes" className="modes" aria-label="Display modes">
      {MODES.map((m) => (
        <button
          key={m.id}
          type="button"
          className="panel mode-card"
          aria-pressed={mode === m.id}
          onClick={() => {
            setMode(m.id);
            applyMode(m.id);
          }}
        >
          <p className="label">{m.tag}</p>
          <h2>{m.name}</h2>
          <span className={`mode-thumb mode-thumb-${m.id}`} aria-hidden="true" />
          <p className="muted" style={{ margin: 0 }}>{m.text}</p>
          <p className="mode-view-name">Its own view: <em>{m.view}</em></p>
          <p className="mono faint" style={{ margin: "0.75rem 0 0" }}>{mode === m.id ? "Active" : "Tap to preview"}</p>
        </button>
      ))}
    </section>
  );
}
