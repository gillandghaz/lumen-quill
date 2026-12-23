"use client";

import { useEffect, useState } from "react";
import { music, TRACKS, type MusicState } from "@/client/theme/music";
import { useMode } from "@/client/lib/use-mode";

/** Music on/off in the top bar. Off by default; remembered on this device. */
export function MusicToggle() {
  const [s, setS] = useState<MusicState>({ on: false, volume: 0.45 });
  const mode = useMode();
  useEffect(() => { setS(music.get()); return music.subscribe(setS); }, []);
  const label = s.on ? `Music on: ${TRACKS[mode].title}. Turn off` : "Music off. Turn on";
  return (
    <button type="button" className={`music-btn${s.on ? " is-on" : ""}`} aria-pressed={s.on} aria-label={label} title={label} onClick={() => music.toggle()}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path className="mb-note" d="M9 17.5V6.2l10-2.2v11.3" />
        <circle className="mb-head" cx="6.6" cy="17.6" r="2.4" />
        <circle className="mb-head" cx="16.6" cy="15.4" r="2.4" />
        <path className="mb-mute" d="M3.5 3.5l17 17" />
      </svg>
      <span className="mb-bars" aria-hidden="true"><i /><i /><i /></span>
    </button>
  );
}
