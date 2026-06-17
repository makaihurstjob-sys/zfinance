export const theme = {
  bg: "#0A0A0F",
  bgElev: "#13131A",
  card: "#16161E",
  cardElev: "#1C1C26",
  border: "rgba(255,255,255,0.06)",
  borderStrong: "rgba(255,255,255,0.12)",
  text: "#F5F5F7",
  textDim: "#9A9AA8",
  textMute: "#5A5A6A",
  accent: "#C6FF3D",
  accentDim: "rgba(198,255,61,0.15)",
  accentSoft: "rgba(198,255,61,0.08)",
  positive: "#22E07A",
  negative: "#FF4D6D",
  warning: "#FFB547",
  info: "#5AB8FF",
  purple: "#B98BFF",
  pink: "#FF6FB1",
} as const;

export const categoryMeta: Record<
  AccountCategory,
  { label: string; color: string; icon: string }
> = {
  cash: { label: "Cash", color: "#22E07A", icon: "wallet" },
  savings: { label: "Savings", color: "#5AB8FF", icon: "piggy" },
  investments: { label: "Investments", color: "#B98BFF", icon: "trending" },
  assets: { label: "Assets", color: "#FFB547", icon: "box" },
  bot: { label: "Trading / Prop", color: "#C6FF3D", icon: "bot" },
  credit: { label: "Credit Cards", color: "#FF4D6D", icon: "card" },
};

export type AccountCategory =
  | "cash"
  | "savings"
  | "investments"
  | "assets"
  | "bot"
  | "credit";

export const billTypeMeta: Record<
  BillType,
  { label: string; color: string }
> = {
  bill: { label: "Bill", color: "#FFB547" },
  subscription: { label: "Subscription", color: "#B98BFF" },
  statement: { label: "Statement", color: "#FF6FB1" },
};

export type BillType = "bill" | "subscription" | "statement";
