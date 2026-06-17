export function parseNumberInput(value: string | number | undefined, fallback?: number): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : fallback ?? NaN;
  const raw = value?.trim();
  if (!raw) return fallback ?? NaN;
  const negative = /^\(.*\)$/.test(raw) || raw.includes("-");
  const match = raw.replace(/[,$%_\s]/g, "").match(/\d+(?:\.\d+)?/);
  if (!match) return fallback ?? NaN;
  const parsed = Number(match[0]);
  if (!Number.isFinite(parsed)) return fallback ?? NaN;
  return negative ? -parsed : parsed;
}

export function parseOptionalNumberInput(value: string | number | undefined): number | undefined {
  const parsed = parseNumberInput(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}
