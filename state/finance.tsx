import createContextHook from "@nkzw/create-context-hook";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useMemo, useState } from "react";

import { theme, type AccountCategory, type BillType } from "@/constants/theme";
import { formatCurrency, uid } from "@/lib/format";
import type { Account, Bill, BotPoint, FinanceState, LinkedApp, PropFirmAccount, Receivable, Snapshot, TradingAccountKind, UiColors, WorkBlock } from "@/types/finance";

const STORAGE_KEY = "z.finance.v2";
const ONBOARDING_KEY = "z.finance.onboarding.v1";
const UI_COLORS_KEY = "z.finance.uiColors.v1";
const PRIVACY_MODE_KEY = "z.finance.privacyMode.v1";
const DAY = 86400000;
const EMPTY_STATE: FinanceState = { accounts: [], bills: [], botSeries: [], paidCalendarEventIds: [], receivables: [], workBlocks: [] };
const DEFAULT_UI_COLORS: UiColors = { positive: theme.positive, negative: theme.negative };

function sanitizeUiColors(value: Partial<UiColors> | null | undefined): UiColors {
  const valid = /^#[0-9a-fA-F]{6}$/;
  return {
    positive: value?.positive && valid.test(value.positive) ? value.positive : DEFAULT_UI_COLORS.positive,
    negative: value?.negative && valid.test(value.negative) ? value.negative : DEFAULT_UI_COLORS.negative,
  };
}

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
      id: "a-assets",
      name: "Gift Cards & Other Assets",
      category: "assets",
      currentBalance: 650,
      createdAt: start,
      snapshots: mkSnapshots(start, 90, 520, 8, 80),
    },
    {
      id: "a-bot",
      name: "LucidFlex 50K Funded",
      category: "bot",
      currentBalance: 52640,
      tradingAccountKind: "lucidflex-funded",
      propFirm: {
        firmName: "Lucid Trading",
        programName: "LucidFlex Funded Account",
        accountSize: 50000,
        accountCount: 1,
        currentCycleProfit: 2640,
        profitableDaysComplete: 3,
        payoutsTaken: 0,
      },
      createdAt: start,
      snapshots: mkSnapshots(start, 90, 50000, 280, 600),
    },
    {
      id: "a-amex",
      name: "Amex Gold",
      category: "credit",
      currentBalance: 1820.4,
      apr: 21.99,
      creditLimit: 12000,
      statementBalance: 1820.4,
      minimumPaymentAmount: 65,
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
      minimumPaymentAmount: 110,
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
  return { accounts, bills, botSeries, paidCalendarEventIds: [], receivables: [], workBlocks: [] };
}

export const [FinanceProvider, useFinance] = createContextHook(() => {
  const [state, setState] = useState<FinanceState>(EMPTY_STATE);
  const [hydrated, setHydrated] = useState<boolean>(false);
  const [onboardingComplete, setOnboardingComplete] = useState<boolean>(false);
  const [privacyMode, setPrivacyMode] = useState<boolean>(false);
  const [uiColors, setUiColors] = useState<UiColors>(DEFAULT_UI_COLORS);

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
            paidCalendarEventIds: parsed.paidCalendarEventIds ?? [],
            receivables: parsed.receivables ?? [],
            workBlocks: parsed.workBlocks ?? [],
          });
        } else {
          setState(EMPTY_STATE);
          await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(EMPTY_STATE));
        }
        const onboarded = await AsyncStorage.getItem(ONBOARDING_KEY);
        setOnboardingComplete(onboarded === "true");
        const storedPrivacyMode = await AsyncStorage.getItem(PRIVACY_MODE_KEY);
        setPrivacyMode(storedPrivacyMode === "true");
        const storedUiColors = await AsyncStorage.getItem(UI_COLORS_KEY);
        if (storedUiColors) {
          try {
            setUiColors(sanitizeUiColors(JSON.parse(storedUiColors) as Partial<UiColors>));
          } catch {
            setUiColors(DEFAULT_UI_COLORS);
          }
        }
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
      minimumPaymentAmount?: number;
      introAprBalance?: number;
      introAprEndDate?: string;
      statementDate?: string;
      minimumPaymentDate?: string;
      linkedApp?: LinkedApp;
      tradingAccountKind?: TradingAccountKind;
      propFirm?: PropFirmAccount;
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
        minimumPaymentAmount: input.minimumPaymentAmount,
        introAprBalance: input.introAprBalance,
        introAprEndDate: input.introAprEndDate,
        statementDate: input.statementDate,
        minimumPaymentDate: input.minimumPaymentDate,
        tradingAccountKind: input.tradingAccountKind,
        propFirm: input.propFirm,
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
        paidCalendarEventIds: s.paidCalendarEventIds.filter((id) => !id.includes(`-${accountId}-`)),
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
      update((s) => ({
        ...s,
        bills: s.bills.filter((b) => b.id !== id),
        paidCalendarEventIds: s.paidCalendarEventIds.filter((eventId) => !eventId.startsWith(`bill-${id}-`)),
      }));
    },
    [update]
  );

  const markCalendarEventPaid = useCallback(
    (eventId: string) => {
      update((s) => {
        if (s.paidCalendarEventIds.includes(eventId)) return s;
        return { ...s, paidCalendarEventIds: [...s.paidCalendarEventIds, eventId] };
      });
    },
    [update]
  );

  const unmarkCalendarEventPaid = useCallback(
    (eventId: string) => {
      update((s) => ({ ...s, paidCalendarEventIds: s.paidCalendarEventIds.filter((id) => id !== eventId) }));
    },
    [update]
  );

  const addBotEntry = useCallback(
    (date: number, value: number) => {
      update((s) => ({
        ...s,
        accounts: s.accounts.map((a) => {
          const firstTradingAccount = s.accounts.find((account) => account.category === "bot");
          if (a.id !== firstTradingAccount?.id) return a;
          return {
            ...a,
            currentBalance: value,
            propFirm: a.propFirm
              ? {
                  ...a.propFirm,
                  currentCycleProfit: Math.max(0, value - a.propFirm.accountSize * a.propFirm.accountCount),
                }
              : a.propFirm,
            snapshots: [...a.snapshots, { id: uid(), balance: value, timestamp: date }],
          };
        }),
        botSeries: [...s.botSeries, { id: uid(), date, value }].sort((a, b) => a.date - b.date),
      }));
    },
    [update]
  );

  const deleteTradingSnapshot = useCallback(
    (accountId: string, snapshotId: string) => {
      update((s) => ({
        ...s,
        accounts: s.accounts.map((a) => {
          if (a.id !== accountId) return a;
          const snapshots = a.snapshots.filter((snapshot) => snapshot.id !== snapshotId).sort((x, y) => x.timestamp - y.timestamp);
          const latest = snapshots[snapshots.length - 1];
          const currentBalance = latest?.balance ?? 0;
          return {
            ...a,
            currentBalance,
            propFirm: a.propFirm
              ? {
                  ...a.propFirm,
                  currentCycleProfit: Math.max(0, currentBalance - a.propFirm.accountSize * a.propFirm.accountCount),
                }
              : a.propFirm,
            snapshots,
          };
        }),
      }));
    },
    [update]
  );

  const addReceivable = useCallback(
    (input: { person: string; amount: number; amountPaid?: number; lentAt?: number; dueAt?: number; note?: string; contactPhone?: string }) => {
      const now = Date.now();
      const amountPaid = Math.max(0, input.amountPaid ?? 0);
      const receivable: Receivable = {
        id: uid(),
        person: input.person,
        amount: input.amount,
        amountPaid,
        contact: input.contactPhone?.trim() ? { phone: input.contactPhone.trim() } : undefined,
        payments: amountPaid > 0 ? [{ id: uid(), amount: Math.min(amountPaid, input.amount), paidAt: now, note: "Initial payment" }] : [],
        lentAt: input.lentAt ?? now,
        dueAt: input.dueAt,
        note: input.note,
        status: amountPaid >= input.amount ? "paid" : amountPaid > 0 ? "partial" : "owed",
        createdAt: now,
      };
      update((s) => ({ ...s, receivables: [...s.receivables, receivable] }));
      return receivable.id;
    },
    [update]
  );

  const recordReceivablePayment = useCallback(
    (id: string, amount: number, note?: string) => {
      const paymentAmount = Math.max(0, amount);
      if (paymentAmount <= 0) return;
      update((s) => ({
        ...s,
        receivables: s.receivables.map((item) => {
          if (item.id !== id) return item;
          const nextPaid = Math.min(item.amount, item.amountPaid + paymentAmount);
          const appliedAmount = nextPaid - item.amountPaid;
          if (appliedAmount <= 0) return item;
          return {
            ...item,
            amountPaid: nextPaid,
            payments: [...(item.payments ?? []), { id: uid(), amount: appliedAmount, paidAt: Date.now(), note }],
            status: nextPaid >= item.amount ? "paid" : "partial",
          };
        }),
      }));
    },
    [update]
  );

  const updateReceivable = useCallback(
    (id: string, details: Partial<Receivable>) => {
      update((s) => ({
        ...s,
        receivables: s.receivables.map((item) => {
          if (item.id !== id) return item;
          const next = { ...item, ...details };
          const remaining = next.amount - next.amountPaid;
          const status = remaining <= 0 ? "paid" : next.amountPaid > 0 ? "partial" : next.status;
          return { ...next, status };
        }),
      }));
    },
    [update]
  );

  const deleteReceivable = useCallback(
    (id: string) => {
      update((s) => ({ ...s, receivables: s.receivables.filter((item) => item.id !== id) }));
    },
    [update]
  );

  const addWorkBlock = useCallback(
    (input: { title: string; startAt: number; endAt: number; estimatedEarnings: number; source?: WorkBlock["source"] }) => {
      const block: WorkBlock = {
        id: uid(),
        title: input.title,
        startAt: input.startAt,
        endAt: input.endAt,
        estimatedEarnings: input.estimatedEarnings,
        source: input.source ?? "manual",
        status: "planned",
        createdAt: Date.now(),
      };
      update((s) => ({ ...s, workBlocks: [...s.workBlocks, block].sort((a, b) => a.startAt - b.startAt) }));
      return block.id;
    },
    [update]
  );

  const updateWorkBlock = useCallback(
    (id: string, details: Partial<WorkBlock>) => {
      update((s) => ({
        ...s,
        workBlocks: s.workBlocks.map((item) => (item.id === id ? { ...item, ...details } : item)).sort((a, b) => a.startAt - b.startAt),
      }));
    },
    [update]
  );

  const deleteWorkBlock = useCallback(
    (id: string) => {
      update((s) => ({ ...s, workBlocks: s.workBlocks.filter((item) => item.id !== id) }));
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
        minimumPaymentAmount?: number;
        introAprBalance?: number;
        introAprEndDate?: string;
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

  const updatePropFirmDetails = useCallback(
    (accountId: string, details: Partial<PropFirmAccount>) => {
      update((s) => ({
        ...s,
        accounts: s.accounts.map((a) => {
          if (a.id !== accountId || !a.propFirm) return a;
          return { ...a, propFirm: { ...a.propFirm, ...details } };
        }),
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
    setPrivacyMode((value) => {
      const next = !value;
      AsyncStorage.setItem(PRIVACY_MODE_KEY, next ? "true" : "false").catch((e) => {
        console.warn("[finance] privacy persist failed", e);
      });
      return next;
    });
  }, []);

  const updateUiColors = useCallback(async (next: Partial<UiColors>) => {
    setUiColors((prev) => {
      const value = sanitizeUiColors({ ...prev, ...next });
      AsyncStorage.setItem(UI_COLORS_KEY, JSON.stringify(value)).catch((e) => {
        console.warn("[finance] ui color persist failed", e);
      });
      return value;
    });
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
    const receivables = state.receivables
      .filter((item) => item.status !== "paid")
      .reduce((sum, item) => sum + Math.max(0, item.amount - item.amountPaid), 0);
    for (const a of state.accounts) {
      if (a.category === "credit") debts += a.currentBalance;
      else assets += a.currentBalance;
    }
    assets += receivables;
    return { assets, debts, receivables, netWorth: assets - debts };
  }, [state.accounts, state.receivables]);

  /** Net worth time series — sample at union of all snapshot timestamps. */
  const netWorthSeries = useMemo(() => {
    const tsSet = new Set<number>();
    for (const a of state.accounts) for (const s of a.snapshots) tsSet.add(s.timestamp);
    const timestamps = Array.from(tsSet).sort((a, b) => a - b);
    const receivableTotal = state.receivables
      .filter((item) => item.status !== "paid")
      .reduce((sum, item) => sum + Math.max(0, item.amount - item.amountPaid), 0);
    return timestamps.map((t) => {
      let nw = receivableTotal;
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
  }, [state.accounts, state.receivables]);

  return {
    state,
    hydrated,
    onboardingComplete,
    privacyMode,
    uiColors,
    accounts: state.accounts,
    bills: state.bills,
    botSeries: state.botSeries,
    paidCalendarEventIds: state.paidCalendarEventIds,
    receivables: state.receivables,
    workBlocks: state.workBlocks,
    totals,
    netWorthSeries,
    addAccount,
    updateBalance,
    bulkUpdate,
    deleteAccount,
    deleteTradingSnapshot,
    updateAccountLink,
    updateCreditCardDetails,
    updatePropFirmDetails,
    addBill,
    deleteBill,
    markCalendarEventPaid,
    unmarkCalendarEventPaid,
    addReceivable,
    updateReceivable,
    recordReceivablePayment,
    deleteReceivable,
    addWorkBlock,
    updateWorkBlock,
    deleteWorkBlock,
    addBotEntry,
    resetData,
    completeOnboarding,
    togglePrivacyMode,
    updateUiColors,
    formatMoney,
    maskMoneyText,
  };
});

export function useAccount(id: string | undefined) {
  const { accounts } = useFinance();
  return useMemo(() => accounts.find((a) => a.id === id), [accounts, id]);
}
