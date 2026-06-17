export type Point = { x: number; y: number };

function normalizePoints(points: Point[]): Point[] {
  const byX = new Map<number, Point>();
  for (const point of points) {
    if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
    byX.set(point.x, point);
  }
  return Array.from(byX.values()).sort((a, b) => a.x - b.x);
}

function buildMonotoneLine(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return "";
  let line = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  if (pts.length < 3) {
    for (let i = 1; i < pts.length; i += 1) {
      line += ` L ${pts[i].x.toFixed(2)} ${pts[i].y.toFixed(2)}`;
    }
    return line;
  }

  const dx: number[] = [];
  const slopes: number[] = [];
  for (let i = 0; i < pts.length - 1; i += 1) {
    dx[i] = Math.max(1, pts[i + 1].x - pts[i].x);
    slopes[i] = (pts[i + 1].y - pts[i].y) / dx[i];
  }

  const tangents = pts.map((_, i) => {
    if (i === 0) return slopes[0];
    if (i === pts.length - 1) return slopes[slopes.length - 1];
    const prev = slopes[i - 1];
    const next = slopes[i];
    if (prev === 0 || next === 0 || Math.sign(prev) !== Math.sign(next)) return 0;
    const prevDx = dx[i - 1];
    const nextDx = dx[i];
    const w1 = 2 * nextDx + prevDx;
    const w2 = nextDx + 2 * prevDx;
    return (w1 + w2) / (w1 / prev + w2 / next);
  });

  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const d = dx[i] / 3;
    const minY = Math.min(p0.y, p1.y);
    const maxY = Math.max(p0.y, p1.y);
    const c1x = p0.x + d;
    const c1y = Math.min(maxY, Math.max(minY, p0.y + tangents[i] * d));
    const c2x = p1.x - d;
    const c2y = Math.min(maxY, Math.max(minY, p1.y - tangents[i + 1] * d));
    line += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
  }

  return line;
}

export function buildPath(
  points: Point[],
  width: number,
  height: number,
  padding: number = 4
): { line: string; area: string; pts: { x: number; y: number; ox: number; oy: number }[]; minY: number; maxY: number; zeroY: number | null } {
  const normalized = normalizePoints(points);
  if (normalized.length === 0) {
    return { line: "", area: "", pts: [], minY: 0, maxY: 0, zeroY: null };
  }
  const xs = normalized.map((p) => p.x);
  const ys = normalized.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  let minY = Math.min(...ys);
  let maxY = Math.max(...ys);
  if (minY === maxY) {
    minY -= 1;
    maxY += 1;
  }
  // include zero baseline if range crosses
  const includeZero = minY < 0 && maxY > 0;
  const yRange = maxY - minY;
  const xRange = maxX - minX || 1;
  const w = width - padding * 2;
  const h = height - padding * 2;

  const pts = normalized.map((p) => ({
    x: padding + ((p.x - minX) / xRange) * w,
    y: padding + h - ((p.y - minY) / yRange) * h,
    ox: p.x,
    oy: p.y,
  }));

  const line = buildMonotoneLine(pts);

  const baselineY = includeZero
    ? padding + h - ((0 - minY) / yRange) * h
    : padding + h;
  const area = `${line} L ${pts[pts.length - 1].x.toFixed(2)} ${baselineY.toFixed(2)} L ${pts[0].x.toFixed(2)} ${baselineY.toFixed(2)} Z`;

  return {
    line,
    area,
    pts,
    minY,
    maxY,
    zeroY: includeZero ? baselineY : null,
  };
}
