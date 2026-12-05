import type { WidgetSpec } from "../types/widget";

/** Lowercase alphanumerics only, so "risk score" matches "riskscore". */
export const normalizeName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Text after an unfinished "@" at the end of the draft, e.g. "@risk" → "risk". */
export function mentionQuery(draft: string): string | null {
  const m = /@([^@]*)$/.exec(draft);
  return m ? m[1] : null;
}

/** Widgets whose name matches the typed query. */
export function mentionOptionsFor(query: string, widgets: WidgetSpec[]): WidgetSpec[] {
  const q = normalizeName(query);
  return widgets.filter((w) => normalizeName(w.title).includes(q));
}

/** Find the widget mentioned anywhere in the draft (spaces and case ignored). */
export function findMentioned(draft: string, widgets: WidgetSpec[]): WidgetSpec | null {
  if (!draft.includes("@")) return null;
  const haystack = normalizeName(draft.slice(draft.lastIndexOf("@")));
  const sorted = [...widgets].sort(
    (a, b) => normalizeName(b.title).length - normalizeName(a.title).length,
  );
  return (
    sorted.find((w) => normalizeName(w.title) && haystack.includes(normalizeName(w.title))) ??
    null
  );
}
