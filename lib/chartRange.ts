import type { Point } from "@/lib/chart";

export type ChartRange = "1D" | "1W" | "1M" | "3M" | "1Y" | "ALL";

const MINUTE = 60000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const CHART_RANGES: ChartRange[] = ["1D", "1W", "1M", "3M", "1Y", "ALL"];

function rangeToMs(range: ChartRange): number | null {
  switch (range) {
    case "1D":
      return DAY;
    case "1W":
      return 7 * DAY;
    case "1M":
      return 30 * DAY;
    case "3M":
      return 90 * DAY;
    case "1Y":
      return 365 * DAY;
    case "ALL":
      return null;
  }
}

function bucketMs(range: ChartRange, span: number): number {
  switch (range) {
    case "1D":
      return 5 * MINUTE;
    case "1W":
      return HOUR;
    case "1M":
      return 6 * HOUR;
    case "3M":
      return DAY;
    case "1Y":
      return 7 * DAY;
    case "ALL":
      if (span > 5 * 365 * DAY) return 30 * DAY;
      if (span > 2 * 365 * DAY) return 14 * DAY;
      return 7 * DAY;
  }
}

export function filterChartRange(points: Point[], range: ChartRange): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x);
  if (sorted.length <= 2) return sorted;

  const now = Date.now();
  const rangeMs = rangeToMs(range);
  const filtered = rangeMs === null ? sorted : sorted.filter((point) => point.x >= now - rangeMs);
  const source = filtered.length >= 2 ? filtered : sorted.slice(-Math.min(2, sorted.length));
  if (source.length <= 2) return source;

  const span = source[source.length - 1].x - source[0].x;
  const bucket = bucketMs(range, span);
  const buckets = new Map<number, Point>();
  for (const point of source) {
    const key = Math.floor(point.x / bucket) * bucket;
    buckets.set(key, point);
  }
  const out = Array.from(buckets.values()).sort((a, b) => a.x - b.x);
  return out.length >= 2 ? out : source;
}
