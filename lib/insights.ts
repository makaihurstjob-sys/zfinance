import type { Account, Bill, BotPoint, Receivable, WorkBlock } from "@/types/finance";

import { interestBearingBalance, introAprActiveBalance, priorityApr } from "@/lib/credit";

export type Insight = {
  id: string;
  title: string;
  body: string;
  severity: "info" | "good" | "warn" | "critical";
  icon: "alert" | "sparkles" | "trending-up" | "trending-down" | "calendar" | "piggy" | "bot";
};

const DAY = 86400000;

export function generateInsights(accounts: Account[], bills: Bill[], bot: BotPoint[], receivables: Receivable[] = [], workBlocks: WorkBlock[] = []): Insight[] {
  const out: Insight[] = [];

  // High credit utilization
  for (const a of accounts) {
    if (a.category === "credit" && a.creditLimit && a.creditLimit > 0) {
      const util = a.currentBalance / a.creditLimit;
      if (util > 0.4) {
        out.push({
          id: `util-${a.id}`,
          title: `${a.name} utilization is ${(util * 100).toFixed(0)}%`,
          body: `Carrying $${a.currentBalance.toFixed(0)} on a $${a.creditLimit.toFixed(0)} limit hurts your score. ${introAprActiveBalance(a) > 0 ? `$${introAprActiveBalance(a).toFixed(0)} is on intro APR, so attack the interest-bearing part first.` : `It is also racking up interest at ${a.apr ?? "??"}% APR.`}`,
          severity: util > 0.7 ? "critical" : "warn",
          icon: "alert",
        });
      }
    }
  }

  // Idle cash
  const cash = accounts.filter((a) => a.category === "cash").reduce((s, a) => s + a.currentBalance, 0);
  if (cash > 8000) {
    out.push({
      id: "idle-cash",
      title: "You have idle cash earning nothing",
      body: `$${cash.toFixed(0)} is sitting in checking. Moving the excess above a 1-month buffer into a HYSA at ~5% APY could earn you real money.`,
      severity: "info",
      icon: "piggy",
    });
  }

  // Cash trend
  const cashAccounts = accounts.filter((a) => a.category === "cash");
  for (const a of cashAccounts) {
    if (a.snapshots.length >= 2) {
      const first = a.snapshots[0].balance;
      const last = a.snapshots[a.snapshots.length - 1].balance;
      const delta = last - first;
      if (delta < -500) {
        out.push({
          id: `cash-down-${a.id}`,
          title: `${a.name} is trending down`,
          body: `Down $${Math.abs(delta).toFixed(0)} since the first snapshot. Want help spotting where the money's going?`,
          severity: "warn",
          icon: "trending-down",
        });
      } else if (delta > 1000) {
        out.push({
          id: `cash-up-${a.id}`,
          title: `${a.name} is trending up`,
          body: `Up $${delta.toFixed(0)} since the first snapshot. Nice. Consider routing the surplus into investments.`,
          severity: "good",
          icon: "trending-up",
        });
      }
    }
  }

  // Bot performance
  if (bot.length >= 2) {
    const first = bot[0].value;
    const last = bot[bot.length - 1].value;
    const pct = ((last - first) / first) * 100;
    if (pct > 5) {
      out.push({
        id: "bot-up",
        title: `Trading equity up ${pct.toFixed(1)}%`,
        body: `Your trading or prop equity has moved from $${first.toFixed(0)} to $${last.toFixed(0)}. Want to model what doubling allocation would have done?`,
        severity: "good",
        icon: "bot",
      });
    } else if (pct < -3) {
      out.push({
        id: "bot-down",
        title: `Trading equity down ${pct.toFixed(1)}%`,
        body: `This trading equity curve is in drawdown. Want to review the timing of recent snapshots and decide whether to pause, reduce, or hold?`,
        severity: "warn",
        icon: "trending-down",
      });
    }
  }

  // Big bills coming up in next 7 days
  const today = new Date();
  const dom = today.getDate();
  const upcoming = bills
    .filter((b) => {
      const days = (b.dueDay - dom + 31) % 31;
      return days <= 7;
    })
    .reduce((s, b) => s + b.amount, 0);
  if (upcoming > 1500) {
    out.push({
      id: "big-bills",
      title: `$${upcoming.toFixed(0)} in bills hit this week`,
      body: `You've got ${(upcoming / 1000).toFixed(1)}K in payments due over the next 7 days. Confirm your checking has enough liquidity.`,
      severity: "warn",
      icon: "calendar",
    });
  }

  const owed = receivables
    .filter((item) => item.status !== "paid")
    .reduce((sum, item) => sum + Math.max(0, item.amount - item.amountPaid), 0);
  if (owed > 0) {
    out.push({
      id: "money-owed",
      title: `$${owed.toFixed(0)} is owed to you`,
      body: `That is money to recover before adding extra work. Send a quick follow-up or set a due date so it stays visible.`,
      severity: "good",
      icon: "sparkles",
    });
  }

  const planned = workBlocks
    .filter((block) => block.status === "planned" && block.startAt >= Date.now())
    .reduce((sum, block) => sum + block.estimatedEarnings, 0);
  if (planned > 0) {
    out.push({
      id: "planned-income",
      title: `$${planned.toFixed(0)} in planned income blocks`,
      body: `Those blocks are on your calendar now. Mark them done after you work them so the coach can keep momentum honest.`,
      severity: "info",
      icon: "calendar",
    });
  }

  // High-interest debt
  const highApr = accounts.filter((a) => a.category === "credit" && priorityApr(a) >= 20 && interestBearingBalance(a) > 500);
  if (highApr.length > 0) {
    const total = highApr.reduce((s, a) => s + interestBearingBalance(a), 0);
    out.push({
      id: "high-apr",
      title: `$${total.toFixed(0)} sitting at 20%+ APR`,
      body: `That's bleeding money. Avalanche method (highest APR first) would clear it fastest. Want a payoff plan?`,
      severity: "critical",
      icon: "alert",
    });
  }

  return out;
}
