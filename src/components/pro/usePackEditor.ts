import { useCallback, useEffect, useRef, useState } from "react";

/* eslint-disable @typescript-eslint/no-explicit-any */

export type SaveState = { kind: "idle" | "saving" | "saved" | "error"; at?: Date; msg?: string };

/** Older packs may list sections as plain strings; editing needs objects. */
function normalize(pack: any) {
  const p = structuredClone(pack ?? {});
  if (Array.isArray(p.sectionOrder)) p.sectionOrder = p.sectionOrder.map((s: any) => (typeof s === "string" ? { name: s, what: "", new: false } : s));
  return p;
}

/**
 * Gabriel's in-place edits of a pack: a draft, autosave 1.5 s after the last
 * change, a visible save state, and the browser's leave-page warning while
 * something is not saved yet.
 */
export function usePackEditor({ base, save, undo }: { base: any; save: (pack: any) => Promise<{ editedAt?: string }>; undo: () => Promise<void> }) {
  const [on, setOn] = useState(false);
  const [draft, setDraft] = useState<any | null>(null);
  const [rev, setRev] = useState(0);
  const [savedRev, setSavedRev] = useState(0);
  const [tick, setTick] = useState(0);
  const [state, setState] = useState<SaveState>({ kind: "idle" });
  const inFlight = useRef(false);
  const draftRef = useRef(draft);
  const revRef = useRef(rev);
  draftRef.current = draft;
  revRef.current = rev;
  const baseRef = useRef(base);
  baseRef.current = base;

  const change = useCallback((fn: (p: any) => any) => {
    setDraft((d: any) => fn(d ?? normalize(baseRef.current)));
    setRev((r) => r + 1);
  }, []);

  const flush = useCallback(async () => {
    if (inFlight.current || !draftRef.current) return;
    inFlight.current = true;
    const r = revRef.current;
    setState({ kind: "saving" });
    try {
      await save(draftRef.current);
      setSavedRev(r);
      setState({ kind: "saved", at: new Date() });
      setTick((t) => t + 1);
    } catch (e) {
      setState({ kind: "error", msg: e instanceof Error ? e.message : "Could not save" });
    } finally {
      inFlight.current = false;
    }
  }, [save]);

  // Autosave: 1.5 s after the last change (a new change restarts the wait).
  useEffect(() => {
    if (rev <= savedRev || inFlight.current) return;
    const t = setTimeout(flush, 1500);
    return () => clearTimeout(t);
  }, [rev, savedRev, tick, flush]);

  const dirty = rev > savedRev || state.kind === "saving";
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const toggle = useCallback(() => {
    setOn((v) => {
      if (v && revRef.current > savedRev) void flush();
      return !v;
    });
  }, [flush, savedRev]);

  const undoAll = useCallback(async () => {
    await undo();
    setDraft(null);
    setRev(0);
    setSavedRev(0);
    setState({ kind: "idle" });
  }, [undo]);

  return { on, toggle, draft, change, state, dirty, retry: flush, undoAll };
}
