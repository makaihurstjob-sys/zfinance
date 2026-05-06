import type { AccountCategory, BillType } from "@/constants/theme";

export type Snapshot = {
  id: string;
  balance: number;
  timestamp: number;
};

export type LinkedApp = {
  name: string;
  appUrl?: string;
  webUrl?: string;
  url?: string;
};

export type Account = {
  id: string;
  name: string;
  category: AccountCategory;
  currentBalance: number;
  apr?: number;
  creditLimit?: number;
  statementBalance?: number;
  statementDate?: string;
  minimumPaymentDate?: string;
  linkedApp?: LinkedApp;
  createdAt: number;
  snapshots: Snapshot[];
};

export type Bill = {
  id: string;
  name: string;
  amount: number;
  dueDay: number;
  type: BillType;
  accountId?: string;
};

export type BotPoint = {
  id: string;
  date: number;
  value: number;
};

export type FinanceState = {
  accounts: Account[];
  bills: Bill[];
  botSeries: BotPoint[];
};
