export type Point = { x: number; y: number };

export function buildPath(
  points: Point[],
  width: number,
  height: number,
  padding: number = 4
): { line: string; area: string; pts: { x: number; y: number; ox: number; oy: number }[]; minY: number; maxY: number; zeroY: number | null } {
  if (points.length === 0) {
    return { line: "", area: "", pts: [], minY: 0, maxY: 0, zeroY: null };
  }
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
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

  const pts = points.map((p) => ({
    x: padding + ((p.x - minX) / xRange) * w,
    y: padding + h - ((p.y - minY) / yRange) * h,
    ox: p.x,
    oy: p.y,
  }));

  // smooth using Catmull-Rom-ish cubic
  let line = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const t = 0.18;
    const c1x = p1.x + (p2.x - p0.x) * t;
    const c1y = p1.y + (p2.y - p0.y) * t;
    const c2x = p2.x - (p3.x - p1.x) * t;
    const c2y = p2.y - (p3.y - p1.y) * t;
    line += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }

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
