import type { Account, Bill, Receivable, WorkBlock } from "@/types/finance";

const DAY = 86400000;
const HOUR = 3600000;

export type OpportunitySuggestion = {
  id: string;
  title: string;
  body: string;
  startAt: number;
  endAt: number;
  estimatedEarnings: number;
  reason: "bills" | "receivables" | "cash" | "momentum";
};

function nextDayOfMonth(day: number, from: Date = new Date()): number {
  const target = new Date(from.getFullYear(), from.getMonth(), Math.min(day, 28), 18, 0, 0, 0);
  if (target.getTime() < from.getTime()) target.setMonth(target.getMonth() + 1);
  return target.getTime();
}

function nextOpenBlock(workBlocks: WorkBlock[], dayOffset: number, startHour: number, hours: number): { startAt: number; endAt: number } {
  const start = new Date(Date.now() + dayOffset * DAY);
  start.setHours(startHour, 0, 0, 0);
  if (start.getTime() < Date.now() + HOUR) start.setDate(start.getDate() + 1);
  let startAt = start.getTime();
  let endAt = startAt + hours * HOUR;
  const overlaps = (block: WorkBlock) => block.status === "planned" && startAt < block.endAt && endAt > block.startAt;
  let guard = 0;
  while (workBlocks.some(overlaps) && guard < 6) {
    startAt += HOUR;
    endAt += HOUR;
    guard += 1;
  }
  return { startAt, endAt };
}

export function activeReceivableTotal(receivables: Receivable[]): number {
  return receivables
    .filter((item) => item.status !== "paid")
    .reduce((sum, item) => sum + Math.max(0, item.amount - item.amountPaid), 0);
}

export function plannedIncomeTotal(workBlocks: WorkBlock[]): number {
  return workBlocks
    .filter((block) => block.status === "planned" && block.startAt >= Date.now())
    .reduce((sum, block) => sum + block.estimatedEarnings, 0);
}

export function generateOpportunitySuggestions(
  accounts: Account[],
  bills: Bill[],
  receivables: Receivable[],
  workBlocks: WorkBlock[]
): OpportunitySuggestion[] {
  const suggestions: OpportunitySuggestion[] = [];
  const today = new Date();
  const upcomingBills = bills
    .map((bill) => ({ bill, dueAt: nextDayOfMonth(bill.dueDay, today) }))
    .filter((item) => item.dueAt - Date.now() <= 14 * DAY)
    .reduce((sum, item) => sum + item.bill.amount, 0);
  const unpaid = activeReceivableTotal(receivables);
  const cash = accounts.filter((account) => account.category === "cash").reduce((sum, account) => sum + account.currentBalance, 0);

  if (upcomingBills > 0) {
    const block = nextOpenBlock(workBlocks, 0, 18, 3);
    suggestions.push({
      id: "cover-upcoming-bills",
      title: "Turn tonight into bill coverage",
      body: "A focused delivery block can help cover near-term bills without touching your baseline cash.",
      estimatedEarnings: Math.min(90, Math.max(45, upcomingBills * 0.08)),
      reason: "bills",
      ...block,
    });
  }

  if (unpaid > 0) {
    const block = nextOpenBlock(workBlocks, 1, 17, 2);
    suggestions.push({
      id: "ask-before-extra-work",
      title: "Ask for owed money first",
      body: "Before adding extra work, send one clean follow-up for money already owed to you.",
      estimatedEarnings: Math.min(unpaid, Math.max(25, unpaid * 0.35)),
      reason: "receivables",
      ...block,
    });
  }

  if (cash < 500 && accounts.length > 0) {
    const block = nextOpenBlock(workBlocks, 0, 19, 2);
    suggestions.push({
      id: "cash-buffer-sprint",
      title: "Small cash buffer sprint",
      body: "Your cash cushion looks thin. A short block can rebuild breathing room fast.",
      estimatedEarnings: 45,
      reason: "cash",
      ...block,
    });
  }

  const weekend = nextOpenBlock(workBlocks, 3, 10, 4);
  suggestions.push({
    id: "weekend-earning-window",
    title: "Reserve a weekend earning window",
    body: "A longer open block gives you a better shot at meaningful income without chopping up the week.",
    estimatedEarnings: 95,
    reason: "momentum",
    ...weekend,
  });

  return suggestions.slice(0, 4);
}

export function formatTimeRange(startAt: number, endAt: number): string {
  const start = new Date(startAt);
  const end = new Date(endAt);
  const day = start.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  const startTime = start.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const endTime = end.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return `${day}, ${startTime} - ${endTime}`;
}
