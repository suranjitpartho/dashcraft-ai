export function formatValue(value: unknown): string {
  if (typeof value === "number" && !Number.isInteger(value)) {
    return value.toFixed(2);
  }
  return String(value ?? "");
}

export function formatAxisTick(value: unknown): string {
  const n = Number(value);
  if (Number.isFinite(n) && Math.abs(n) >= 1000) {
    const abs = Math.abs(n);
    const sign = n < 0 ? "-" : "";
    const suffix = abs >= 1e9 ? "B" : abs >= 1e6 ? "M" : abs >= 1e3 ? "k" : "";
    const scaled = abs >= 1e9 ? abs / 1e9 : abs >= 1e6 ? abs / 1e6 : abs / 1e3;
    const trimmed = Number.isInteger(scaled) ? scaled.toString() : scaled.toFixed(1);
    return `${sign}${trimmed}${suffix}`;
  }
  return formatValue(value);
}

export function formatCategoryTick(value: unknown): string {
  const s = String(value ?? "");
  return s.length > 22 ? `${s.slice(0, 21)}…` : s;
}
