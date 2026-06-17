import type { Account } from "@/types/finance";

import { introAprActiveBalance } from "@/lib/credit";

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

export function computeCreditCardPayoff(account: Account, monthly: number): { months: number; totalInterest: number; payoffDate: Date } | null {
  if (account.category !== "credit" || account.currentBalance <= 0 || monthly <= 0) return null;
  let interestBalance = Math.max(0, account.currentBalance - introAprActiveBalance(account));
  let promoBalance = introAprActiveBalance(account);
  const promoEnd = account.introAprEndDate ? new Date(`${account.introAprEndDate}T12:00:00`) : null;
  let totalInterest = 0;
  let months = 0;
  const cursor = new Date();

  while (interestBalance + promoBalance > 0.005 && months < 1200) {
    if (promoEnd && cursor.getTime() > promoEnd.getTime() && promoBalance > 0) {
      interestBalance += promoBalance;
      promoBalance = 0;
    }

    const monthlyInterest = interestBalance * ((account.apr ?? 22) / 100 / 12);
    if (monthlyInterest > 0 && monthly <= monthlyInterest) return null;
    interestBalance += monthlyInterest;
    totalInterest += monthlyInterest;

    let remainingPayment = monthly;
    const toInterest = Math.min(interestBalance, remainingPayment);
    interestBalance -= toInterest;
    remainingPayment -= toInterest;
    const toPromo = Math.min(promoBalance, remainingPayment);
    promoBalance -= toPromo;

    months += 1;
    cursor.setMonth(cursor.getMonth() + 1);
  }

  if (months >= 1200) return null;
  return { months, totalInterest, payoffDate: cursor };
}

/**
 * Given a trading equity series, simulate "if I had invested $X starting on date Y,
 * what would it be worth today" by applying the account's percentage returns from Y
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

export type LucidFlexProjectionInput = {
  accountSize: number;
  accountCount: number;
  currentEquity: number;
  currentCycleProfit: number;
  profitableDaysComplete: number;
  payoutsTaken: number;
  maxLossLimit: number;
  minProfitDays: number;
  minDailyProfit: number;
  minPayout: number;
  maxPayout: number;
  payoutSplit: number;
  payoutsToLive: number;
  evalPrice?: number;
  resetFee?: number;
};

export type LucidFlexProjection = {
  startingEquity: number;
  totalEquity: number;
  totalProfit: number;
  totalMaxLossLimit: number;
  totalEvalCost?: number;
  totalResetCost?: number;
  profitableDaysRemaining: number;
  requiredProfitDaysValue: number;
  isPayoutEligible: boolean;
  grossPayoutAvailable: number;
  traderPayoutAvailable: number;
  firmShareAvailable: number;
  requestsRemainingToLive: number;
  grossPayoutPathToLive: number;
  traderPayoutPathToLive: number;
  maxGrossPerRequest: number;
};

export function projectLucidFlexPayouts(input: LucidFlexProjectionInput): LucidFlexProjection {
  const accountCount = Math.max(1, Math.floor(input.accountCount));
  const startingEquity = input.accountSize * accountCount;
  const totalEquity = Math.max(0, input.currentEquity);
  const totalProfit = Math.max(0, totalEquity - startingEquity);
  const cycleProfit = Math.max(0, input.currentCycleProfit);
  const profitableDaysRemaining = Math.max(0, input.minProfitDays - Math.floor(input.profitableDaysComplete));
  const requestsRemainingToLive = Math.max(0, input.payoutsToLive - Math.floor(input.payoutsTaken));
  const maxGrossPerRequest = input.maxPayout * accountCount;
  const profitBasedPayoutCap = totalProfit * 0.5;
  const payoutCap = Math.min(maxGrossPerRequest, profitBasedPayoutCap);
  const isPayoutEligible =
    requestsRemainingToLive > 0 &&
    profitableDaysRemaining === 0 &&
    cycleProfit > 0 &&
    payoutCap >= input.minPayout;
  const grossPayoutAvailable = isPayoutEligible ? payoutCap : 0;

  return {
    startingEquity,
    totalEquity,
    totalProfit,
    totalMaxLossLimit: input.maxLossLimit * accountCount,
    totalEvalCost: input.evalPrice === undefined ? undefined : input.evalPrice * accountCount,
    totalResetCost: input.resetFee === undefined ? undefined : input.resetFee * accountCount,
    profitableDaysRemaining,
    requiredProfitDaysValue: input.minDailyProfit * accountCount,
    isPayoutEligible,
    grossPayoutAvailable,
    traderPayoutAvailable: grossPayoutAvailable * input.payoutSplit,
    firmShareAvailable: grossPayoutAvailable * (1 - input.payoutSplit),
    requestsRemainingToLive,
    grossPayoutPathToLive: maxGrossPerRequest * requestsRemainingToLive,
    traderPayoutPathToLive: maxGrossPerRequest * requestsRemainingToLive * input.payoutSplit,
    maxGrossPerRequest,
  };
}
