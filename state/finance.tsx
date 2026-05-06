import createContextHook from "@nkzw/create-context-hook";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useMemo, useState } from "react";

import type { AccountCategory, BillType } from "@/constants/theme";
import { formatCurrency, uid } from "@/lib/format";
import type { Account, Bill, BotPoint, FinanceState, LinkedApp, Snapshot } from "@/types/finance";

const STORAGE_KEY = "z.finance.v2";
const ONBOARDING_KEY = "z.finance.onboarding.v1";
const DAY = 86400000;
const EMPTY_STATE: FinanceState = { accounts: [], bills: [], botSeries: [] };

function seedData(): FinanceState {
  const now = Date.now();
  const start = now - 90 * DAY;
  const mkSnapshots = (start_: number, days: number, startVal: number, drift: number, noise: number): Snapshot[] => {
    const out: Snapshot[] = [];
    let v = startVal;
    for (let i = 0; i <= days; i += 7) {
      v += drift + (Math.random() - 0.5) * noise;
      out.push({ id: uid(), balance: Math.round(v * 100) / 100, timestamp: start_ + i * DAY });
    }
    return out;
  };
  const accounts: Account[] = [
    {
      id: "a-checking",
      name: "Chase Checking",
      category: "cash",
      currentBalance: 4820.55,
      linkedApp: { name: "Chase", appUrl: "chase://", webUrl: "https://secure.chase.com/web/auth/dashboard" },
      createdAt: start,
      snapshots: mkSnapshots(start, 90, 3200, 18, 800),
    },
    {
      id: "a-savings",
      name: "Marcus High-Yield",
      category: "savings",
      currentBalance: 22150,
      createdAt: start,
      snapshots: mkSnapshots(start, 90, 18000, 460, 350),
    },
    {
      id: "a-brokerage",
      name: "Fidelity Brokerage",
      category: "investments",
      currentBalance: 41280,
      linkedApp: { name: "Fidelity", appUrl: "fidelity://", webUrl: "https://digital.fidelity.com/ftgw/digital/portfolio/summary" },
      createdAt: start,
      snapshots: mkSnapshots(start, 90, 32000, 1000, 2400),
    },
    {
      id: "a-crypto",
      name: "Coinbase",
      category: "investments",
      currentBalance: 8740,
      linkedApp: { name: "Coinbase", appUrl: "coinbase://", webUrl: "https://www.coinbase.com/accounts" },
      createdAt: start,
      snapshots: mkSnapshots(start, 90, 7400, 140, 900),
    },
    {
      id: "a-bot",
      name: "Alpha Bot",
      category: "bot",
      currentBalance: 12640,
      createdAt: start,
      snapshots: mkSnapshots(start, 90, 10000, 280, 600),
    },
    {
      id: "a-amex",
      name: "Amex Gold",
      category: "credit",
      currentBalance: 1820.4,
      apr: 21.99,
      creditLimit: 12000,
      statementBalance: 1820.4,
      statementDate: "2026-05-08",
      minimumPaymentDate: "2026-06-02",
      linkedApp: { name: "Amex", appUrl: "amex://", webUrl: "https://global.americanexpress.com/dashboard" },
      createdAt: start,
      snapshots: mkSnapshots(start, 90, 1200, 70, 500).map((s) => ({ ...s, balance: Math.max(0, s.balance) })),
    },
    {
      id: "a-chase-sapphire",
      name: "Chase Sapphire",
      category: "credit",
      currentBalance: 3450.2,
      apr: 24.99,
      creditLimit: 15000,
      statementBalance: 3450.2,
      statementDate: "2026-05-21",
      minimumPaymentDate: "2026-06-15",
      linkedApp: { name: "Chase", appUrl: "chase://", webUrl: "https://secure.chase.com/web/auth/dashboard" },
      createdAt: start,
      snapshots: mkSnapshots(start, 90, 2400, 110, 700).map((s) => ({ ...s, balance: Math.max(0, s.balance) })),
    },
  ];
  // ensure last snapshot equals currentBalance & today
  for (const a of accounts) {
    a.snapshots.push({ id: uid(), balance: a.currentBalance, timestamp: now });
    a.snapshots.sort((x, y) => x.timestamp - y.timestamp);
  }
  const bills: Bill[] = [
    { id: uid(), name: "Rent", amount: 2200, dueDay: 1, type: "bill" },
    { id: uid(), name: "Spotify", amount: 11.99, dueDay: 4, type: "subscription" },
    { id: uid(), name: "Netflix", amount: 22.99, dueDay: 12, type: "subscription" },
    { id: uid(), name: "ChatGPT Plus", amount: 20, dueDay: 18, type: "subscription" },
    { id: uid(), name: "Electric", amount: 124.5, dueDay: 22, type: "bill" },
    { id: uid(), name: "Internet", amount: 79.99, dueDay: 25, type: "bill" },
    { id: uid(), name: "Amex Statement", amount: 1820.4, dueDay: 8, type: "statement", accountId: "a-amex" },
    { id: uid(), name: "Sapphire Statement", amount: 3450.2, dueDay: 21, type: "statement", accountId: "a-chase-sapphire" },
    { id: uid(), name: "iCloud", amount: 9.99, dueDay: 14, type: "subscription" },
    { id: uid(), name: "Gym", amount: 45, dueDay: 5, type: "subscription" },
  ];
  const botSeries: BotPoint[] = [];
  let bv = 10000;
  for (let i = 0; i <= 90; i += 3) {
    bv += 28 + (Math.random() - 0.45) * 180;
    botSeries.push({ id: uid(), date: start + i * DAY, value: Math.round(bv * 100) / 100 });
  }
  botSeries.push({ id: uid(), date: now, value: 12640 });
  return { accounts, bills, botSeries };
}

export const [FinanceProvider, useFinance] = createContextHook(() => {
  const [state, setState] = useState<FinanceState>(EMPTY_STATE);
  const [hydrated, setHydrated] = useState<boolean>(false);
  const [onboardingComplete, setOnboardingComplete] = useState<boolean>(false);
  const [privacyMode, setPrivacyMode] = useState<boolean>(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as FinanceState;
          setState({
            accounts: parsed.accounts ?? [],
            bills: parsed.bills ?? [],
            botSeries: parsed.botSeries ?? [],
          });
        } else {
          setState(EMPTY_STATE);
          await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(EMPTY_STATE));
        }
        const onboarded = await AsyncStorage.getItem(ONBOARDING_KEY);
        setOnboardingComplete(onboarded === "true");
      } catch (e) {
        console.warn("[finance] hydrate failed", e);
        setState(EMPTY_STATE);
      } finally {
        setHydrated(true);
      }
    })();
  }, []);

  const persist = useCallback(async (next: FinanceState) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (e) {
      console.warn("[finance] persist failed", e);
    }
  }, []);

  const update = useCallback(
    (mut: (s: FinanceState) => FinanceState) => {
      setState((prev) => {
        const next = mut(prev);
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const addAccount = useCallback(
    (input: {
      name: string;
      category: AccountCategory;
      balance: number;
      apr?: number;
      creditLimit?: number;
      statementBalance?: number;
      statementDate?: string;
      minimumPaymentDate?: string;
      linkedApp?: LinkedApp;
    }) => {
      const now = Date.now();
      const acc: Account = {
        id: uid(),
        name: input.name,
        category: input.category,
        currentBalance: input.balance,
        apr: input.apr,
        creditLimit: input.creditLimit,
        statementBalance: input.statementBalance,
        statementDate: input.statementDate,
        minimumPaymentDate: input.minimumPaymentDate,
        linkedApp: input.linkedApp,
        createdAt: now,
        snapshots: [{ id: uid(), balance: input.balance, timestamp: now }],
      };
      update((s) => ({ ...s, accounts: [...s.accounts, acc] }));
      return acc.id;
    },
    [update]
  );

  const updateBalance = useCallback(
    (accountId: string, balance: number) => {
      const now = Date.now();
      update((s) => ({
        ...s,
        accounts: s.accounts.map((a) =>
          a.id === accountId
            ? {
                ...a,
                currentBalance: balance,
                snapshots: [...a.snapshots, { id: uid(), balance, timestamp: now }],
              }
            : a
        ),
      }));
    },
    [update]
  );

  const bulkUpdate = useCallback(
    (updates: Record<string, number>) => {
      const now = Date.now();
      update((s) => ({
        ...s,
        accounts: s.accounts.map((a) => {
          const v = updates[a.id];
          if (v === undefined || v === a.currentBalance) return a;
          return {
            ...a,
            currentBalance: v,
            snapshots: [...a.snapshots, { id: uid(), balance: v, timestamp: now }],
          };
        }),
      }));
    },
    [update]
  );

  const deleteAccount = useCallback(
    (accountId: string) => {
      update((s) => ({
        ...s,
        accounts: s.accounts.filter((a) => a.id !== accountId),
        bills: s.bills.filter((b) => b.accountId !== accountId),
      }));
    },
    [update]
  );

  const addBill = useCallback(
    (input: { name: string; amount: number; dueDay: number; type: BillType }) => {
      const bill: Bill = { id: uid(), ...input };
      update((s) => ({ ...s, bills: [...s.bills, bill] }));
    },
    [update]
  );

  const deleteBill = useCallback(
    (id: string) => {
      update((s) => ({ ...s, bills: s.bills.filter((b) => b.id !== id) }));
    },
    [update]
  );

  const addBotEntry = useCallback(
    (date: number, value: number) => {
      update((s) => ({
        ...s,
        botSeries: [...s.botSeries, { id: uid(), date, value }].sort((a, b) => a.date - b.date),
      }));
    },
    [update]
  );

  const updateAccountLink = useCallback(
    (accountId: string, linkedApp: LinkedApp | undefined) => {
      update((s) => ({
        ...s,
        accounts: s.accounts.map((a) => (a.id === accountId ? { ...a, linkedApp } : a)),
      }));
    },
    [update]
  );

  const updateCreditCardDetails = useCallback(
    (
      accountId: string,
      details: {
        apr?: number;
        creditLimit?: number;
        statementBalance?: number;
        statementDate?: string;
        minimumPaymentDate?: string;
      }
    ) => {
      update((s) => ({
        ...s,
        accounts: s.accounts.map((a) => (a.id === accountId ? { ...a, ...details } : a)),
      }));
    },
    [update]
  );

  const resetData = useCallback(() => {
    setState(EMPTY_STATE);
    persist(EMPTY_STATE);
  }, [persist]);

  const completeOnboarding = useCallback(async () => {
    setOnboardingComplete(true);
    try {
      await AsyncStorage.setItem(ONBOARDING_KEY, "true");
    } catch (e) {
      console.warn("[finance] onboarding persist failed", e);
    }
  }, []);

  const togglePrivacyMode = useCallback(() => {
    setPrivacyMode((value) => !value);
  }, []);

  const formatMoney = useCallback(
    (value: number, opts?: { compact?: boolean; sign?: boolean }) => {
      if (privacyMode) return "***";
      return formatCurrency(value, opts);
    },
    [privacyMode]
  );

  const maskMoneyText = useCallback(
    (text: string) => {
      if (!privacyMode) return text;
      return text.replace(/[-+]?\$[\d,.]+[KMB]?|\b\d+(?:\.\d+)?K\b/g, "***");
    },
    [privacyMode]
  );

  const totals = useMemo(() => {
    let assets = 0;
    let debts = 0;
    for (const a of state.accounts) {
      if (a.category === "credit") debts += a.currentBalance;
      else assets += a.currentBalance;
    }
    return { assets, debts, netWorth: assets - debts };
  }, [state.accounts]);

  /** Net worth time series — sample at union of all snapshot timestamps. */
  const netWorthSeries = useMemo(() => {
    const tsSet = new Set<number>();
    for (const a of state.accounts) for (const s of a.snapshots) tsSet.add(s.timestamp);
    const timestamps = Array.from(tsSet).sort((a, b) => a - b);
    return timestamps.map((t) => {
      let nw = 0;
      for (const a of state.accounts) {
        // latest snapshot at or before t (or first if account starts later)
        let bal = 0;
        let found = false;
        for (const s of a.snapshots) {
          if (s.timestamp <= t) {
            bal = s.balance;
            found = true;
          } else break;
        }
        if (!found) continue;
        if (a.category === "credit") nw -= bal;
        else nw += bal;
      }
      return { x: t, y: nw };
    });
  }, [state.accounts]);

  return {
    state,
    hydrated,
    onboardingComplete,
    privacyMode,
    accounts: state.accounts,
    bills: state.bills,
    botSeries: state.botSeries,
    totals,
    netWorthSeries,
    addAccount,
    updateBalance,
    bulkUpdate,
    deleteAccount,
    updateAccountLink,
    updateCreditCardDetails,
    addBill,
    deleteBill,
    addBotEntry,
    resetData,
    completeOnboarding,
    togglePrivacyMode,
    formatMoney,
    maskMoneyText,
  };
});

export function useAccount(id: string | undefined) {
  const { accounts } = useFinance();
  return useMemo(() => accounts.find((a) => a.id === id), [accounts, id]);
}
