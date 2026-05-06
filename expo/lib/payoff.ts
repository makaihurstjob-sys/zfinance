/** Returns months to pay off and total interest, or null if payment doesn't exceed monthly interest. */
export function computePayoff(balance: number, apr: number, monthly: number): { months: number; totalInterest: number; payoffDate: Date } | null {
  if (balance <= 0 || monthly <= 0) return null;
  const r = apr / 100 / 12;
  if (r === 0) {
    const months = Math.ceil(balance / monthly);
    const d = new Date();
    d.setMonth(d.getMonth() + months);
    return { months, totalInterest: 0, payoffDate: d };
  }
  if (monthly <= balance * r) return null;
  // n = -log(1 - balance*r/payment) / log(1+r)
  const n = -Math.log(1 - (balance * r) / monthly) / Math.log(1 + r);
  const months = Math.ceil(n);
  const totalPaid = monthly * n;
  const totalInterest = Math.max(0, totalPaid - balance);
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  return { months, totalInterest, payoffDate: d };
}

/**
 * Given a bot equity series, simulate "if I had invested $X starting on date Y,
 * what would it be worth today" by applying the bot's percentage returns from Y
 * forward, scaled to the user's principal.
 */
export function simulateBotInvestment(
  series: { date: number; value: number }[],
  principal: number,
  startDate: number
): { finalValue: number; pct: number; series: { x: number; y: number }[] } | null {
  if (series.length < 2 || principal <= 0) return null;
  const sorted = [...series].sort((a, b) => a.date - b.date);
  // find first point >= startDate
  const idx = sorted.findIndex((p) => p.date >= startDate);
  if (idx === -1 || idx === sorted.length - 1) return null;
  const baseline = sorted[idx].value;
  const out: { x: number; y: number }[] = [];
  for (let i = idx; i < sorted.length; i++) {
    const ratio = sorted[i].value / baseline;
    out.push({ x: sorted[i].date, y: principal * ratio });
  }
  const final = out[out.length - 1].y;
  return { finalValue: final, pct: ((final - principal) / principal) * 100, series: out };
}
