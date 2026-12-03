import React, { createContext, useContext, useLayoutEffect, useRef } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";

/* eslint-disable @typescript-eslint/no-explicit-any */

// Gabriel edits the pack in place on the admin view. The buyer view never
// provides this context, so every component below renders plain text there.

export type Path = (string | number)[];

export interface EditApi {
  on: boolean;
  /** Apply a change to the pack (the caller keeps the draft and saves it). */
  change: (fn: (pack: any) => any) => void;
}

export const EditCtx = createContext<EditApi>({ on: false, change: () => {} });
export const useEdit = () => useContext(EditCtx);

/** Copy of obj with path set to v (creates objects on the way). */
export function setIn(obj: any, path: Path, v: any): any {
  if (!path.length) return v;
  const [k, ...rest] = path;
  const base = Array.isArray(obj) ? [...obj] : { ...(obj ?? {}) };
  (base as any)[k] = setIn(obj?.[k as any], rest, v);
  return base;
}
export const getIn = (obj: any, path: Path) => path.reduce((o, k) => (o == null ? o : o[k as any]), obj);

/** List helpers on the array at path. */
export const listOps = {
  remove: (pack: any, path: Path, i: number) => setIn(pack, path, (getIn(pack, path) ?? []).filter((_: any, j: number) => j !== i)),
  move: (pack: any, path: Path, i: number, d: -1 | 1) => {
    const a = [...(getIn(pack, path) ?? [])];
    const j = i + d;
    if (j < 0 || j >= a.length) return pack;
    [a[i], a[j]] = [a[j], a[i]];
    return setIn(pack, path, a);
  },
  add: (pack: any, path: Path, item: any) => setIn(pack, path, [...(getIn(pack, path) ?? []), item]),
};

/** True when a field should render: always while editing, otherwise only with text. */
export function useShow() {
  const { on } = useEdit();
  return (v: any) => on || (typeof v === "string" ? v.trim() !== "" : v != null);
}

interface EdProps {
  path: Path;
  value: any;
  placeholder?: string;
  /** Single line (Enter does nothing) instead of a growing text box. */
  line?: boolean;
  label?: string;
  className?: string;
}

/** A piece of written text: plain text for the buyer, a text box for Gabriel. */
export function Ed({ path, value, placeholder, line, label, className = "" }: EdProps) {
  const { on, change } = useEdit();
  const ref = useRef<HTMLTextAreaElement>(null);
  const text = value == null ? "" : String(value);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [text, on]);
  if (!on) return <>{text}</>;
  return (
    <textarea ref={ref} className={`pr-ed ${line ? "line" : ""} ${className}`} value={text} rows={1} spellCheck
      placeholder={placeholder ?? "Type here, or leave empty to hide it"} aria-label={label ?? placeholder ?? path.join(" ")}
      onKeyDown={line ? (e) => { if (e.key === "Enter") e.preventDefault(); } : undefined}
      onChange={(e) => { const v = line ? e.target.value.replace(/\n/g, " ") : e.target.value; change((p) => setIn(p, path, v)); }} />
  );
}

/** A choice (status, score): shows `children` for the buyer, a select for Gabriel. */
export function EdSelect({ path, value, options, label, children }: { path: Path; value: any; options: { v: string | number; t: string }[]; label: string; children: React.ReactNode }) {
  const { on, change } = useEdit();
  if (!on) return <>{children}</>;
  const num = typeof options[0]?.v === "number";
  return (
    <select className="pr-edsel" aria-label={label} value={value ?? ""} onChange={(e) => change((p) => setIn(p, path, num ? Number(e.target.value) : e.target.value))}>
      {options.map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}
    </select>
  );
}

/** A yes/no switch, only while editing. */
export function EdCheck({ path, value, label, values = [true, false] }: { path: Path; value: boolean; label: string; values?: [any, any] }) {
  const { on, change } = useEdit();
  if (!on) return null;
  return (
    <label className="pr-edcheck"><input type="checkbox" checked={!!value} onChange={(e) => change((p) => setIn(p, path, e.target.checked ? values[0] : values[1]))} /> {label}</label>
  );
}

/** Move up / move down / remove for one item of a list, only while editing. */
export function ItemTools({ path, i, n, move = true, what = "item" }: { path: Path; i: number; n: number; move?: boolean; what?: string }) {
  const { on, change } = useEdit();
  if (!on) return null;
  return (
    <div className="pr-tools" role="group" aria-label={`Edit this ${what}`}>
      {move && <button type="button" disabled={i === 0} onClick={() => change((p) => listOps.move(p, path, i, -1))} aria-label={`Move this ${what} up`}><ArrowUp aria-hidden="true" /></button>}
      {move && <button type="button" disabled={i === n - 1} onClick={() => change((p) => listOps.move(p, path, i, 1))} aria-label={`Move this ${what} down`}><ArrowDown aria-hidden="true" /></button>}
      <button type="button" className="rm" onClick={() => { if (window.confirm(`Remove this ${what} from the pack?`)) change((p) => listOps.remove(p, path, i)); }}><Trash2 aria-hidden="true" /> Remove</button>
    </div>
  );
}

/** "Add a ..." button at the end of a list, only while editing. */
export function AddItem({ path, item, label }: { path: Path; item: any; label: string }) {
  const { on, change } = useEdit();
  if (!on) return null;
  return <button type="button" className="pr-add" onClick={() => change((p) => listOps.add(p, path, item))}><Plus aria-hidden="true" /> {label}</button>;
}
