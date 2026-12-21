"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, errorText } from "@/client/lib/api";
import { useMode } from "@/client/lib/use-mode";
import { renderModeView, type ViewNote } from "@/client/theme/modeviews";

interface Page { items: ViewNote[]; page: number; pages: number; total: number }

/** The current mode's own view of the newest notes (Case files, Gallery, Case board or Stage). */
export function ModeViewTab() {
  const mode = useMode();
  const router = useRouter();
  const host = useRef<HTMLDivElement>(null);
  const [notes, setNotes] = useState<ViewNote[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    api<Page>("/api/notes?page=1").then((p) => setNotes(p.items)).catch((e) => setErr(errorText(e)));
  }, []);
  useEffect(() => {
    if (!host.current || !notes) return;
    return renderModeView(host.current, mode, notes, (id) => router.push(`/notes/${encodeURIComponent(id)}`));
  }, [mode, notes, router]);
  if (err) return <p className="error">{err}</p>;
  if (!notes) return <div className="stack" aria-busy="true"><div className="skeleton tall" /></div>;
  return <div ref={host} className="modeview" />;
}
