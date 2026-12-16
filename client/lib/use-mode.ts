"use client";

import { useEffect, useState } from "react";
import { toMode, type Mode } from "@/shared/limits";

/** The mode currently on <html data-mode>, kept in sync when it changes (Preferences, landing preview). */
export function useMode(initial?: Mode): Mode {
  const [mode, setMode] = useState<Mode>(initial ?? "casebook");
  useEffect(() => {
    const root = document.documentElement;
    const read = () => setMode(toMode(root.dataset["mode"]));
    read();
    const mo = new MutationObserver(read);
    mo.observe(root, { attributes: true, attributeFilter: ["data-mode"] });
    return () => mo.disconnect();
  }, []);
  return mode;
}
