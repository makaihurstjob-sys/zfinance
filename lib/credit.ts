import type { Account } from "@/types/finance";

function parseLocalDate(value: string | undefined): Date | null {
  const raw = value?.trim();
  if (!raw) return null;
  const match = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0, 0);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function addMonthsToToday(months: number): string | undefined {
  if (!Number.isFinite(months) || months <= 0) return undefined;
  const date = new Date();
  date.setMonth(date.getMonth() + Math.ceil(months));
  return date.toISOString().slice(0, 10);
}

export function isIntroAprActive(account: Account, now: Date = new Date()): boolean {
  if (account.category !== "credit") return false;
  if ((account.introAprBalance ?? 0) <= 0) return false;
  const end = parseLocalDate(account.introAprEndDate);
  return Boolean(end && end.getTime() >= now.getTime());
}

export function introAprMonthsRemaining(account: Account, now: Date = new Date()): number {
  if (!isIntroAprActive(account, now)) return 0;
  const end = parseLocalDate(account.introAprEndDate);
  if (!end) return 0;
  const months = (end.getFullYear() - now.getFullYear()) * 12 + (end.getMonth() - now.getMonth());
  return Math.max(0, months + (end.getDate() >= now.getDate() ? 1 : 0));
}

export function introAprActiveBalance(account: Account, now: Date = new Date()): number {
  if (!isIntroAprActive(account, now)) return 0;
  return Math.min(Math.max(0, account.introAprBalance ?? 0), Math.max(0, account.currentBalance));
}

export function interestBearingBalance(account: Account, now: Date = new Date()): number {
  if (account.category !== "credit") return 0;
  return Math.max(0, account.currentBalance - introAprActiveBalance(account, now));
}

export function priorityApr(account: Account, now: Date = new Date()): number {
  if (interestBearingBalance(account, now) <= 0) return 0;
  return account.apr ?? 22;
}
