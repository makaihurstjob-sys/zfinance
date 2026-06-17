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

export type TradingAccountKind = "manual" | "lucidflex-funded";

export type PropFirmAccountSize = 25000 | 50000 | 100000 | 150000;

export type PropFirmAccount = {
  firmName: string;
  programName: string;
  accountSize: PropFirmAccountSize;
  accountCount: number;
  currentCycleProfit?: number;
  profitableDaysComplete?: number;
  payoutsTaken?: number;
};

export type Account = {
  id: string;
  name: string;
  category: AccountCategory;
  currentBalance: number;
  apr?: number;
  creditLimit?: number;
  statementBalance?: number;
  minimumPaymentAmount?: number;
  introAprBalance?: number;
  introAprEndDate?: string;
  statementDate?: string;
  minimumPaymentDate?: string;
  tradingAccountKind?: TradingAccountKind;
  propFirm?: PropFirmAccount;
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

export type ReceivableStatus = "owed" | "asked" | "partial" | "paid";

export type ReceivableContact = {
  name?: string;
  phone?: string;
  contactId?: string;
};

export type ReceivablePayment = {
  id: string;
  amount: number;
  paidAt: number;
  note?: string;
};

export type Receivable = {
  id: string;
  person: string;
  amount: number;
  amountPaid: number;
  contact?: ReceivableContact;
  payments?: ReceivablePayment[];
  lentAt: number;
  dueAt?: number;
  note?: string;
  status: ReceivableStatus;
  createdAt: number;
};

export type WorkBlockStatus = "planned" | "done" | "skipped";

export type WorkBlock = {
  id: string;
  title: string;
  startAt: number;
  endAt: number;
  estimatedEarnings: number;
  source: "manual" | "coach" | "google-calendar";
  status: WorkBlockStatus;
  createdAt: number;
};

export type BotPoint = {
  id: string;
  date: number;
  value: number;
};

export type UiColors = {
  positive: string;
  negative: string;
};

export type FinanceState = {
  accounts: Account[];
  bills: Bill[];
  botSeries: BotPoint[];
  paidCalendarEventIds: string[];
  receivables: Receivable[];
  workBlocks: WorkBlock[];
};
