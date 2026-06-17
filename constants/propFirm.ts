import type { PropFirmAccountSize } from "@/types/finance";

export type LucidFlexRule = {
  accountSize: PropFirmAccountSize;
  label: string;
  maxLossLimit: number;
  dailyLossLimit: null;
  consistencyRule: null;
  scalingPlan: boolean;
  maxSize: string;
  minProfitDays: number;
  minDailyProfit: number;
  payoutSplit: number;
  minPayout: number;
  maxPayout: number;
  payoutsToLive: number;
  payoutProcessingDays: number;
  bufferRequired: false;
  evalPrice?: number;
  resetFee?: number;
  profitTarget?: number;
  evalDrawdownType?: "EOD";
  evalConsistencyPct?: number;
};

export const LUCIDFLEX_RULES: Record<PropFirmAccountSize, LucidFlexRule> = {
  25000: {
    accountSize: 25000,
    label: "25K Flex",
    maxLossLimit: 1000,
    dailyLossLimit: null,
    consistencyRule: null,
    scalingPlan: true,
    maxSize: "2 Mini OR 20 Micros",
    minProfitDays: 5,
    minDailyProfit: 100,
    payoutSplit: 0.9,
    minPayout: 500,
    maxPayout: 1000,
    payoutsToLive: 5,
    payoutProcessingDays: 2,
    bufferRequired: false,
  },
  50000: {
    accountSize: 50000,
    label: "50K Flex",
    maxLossLimit: 2000,
    dailyLossLimit: null,
    consistencyRule: null,
    scalingPlan: true,
    maxSize: "4 Mini OR 40 Micros",
    minProfitDays: 5,
    minDailyProfit: 150,
    payoutSplit: 0.9,
    minPayout: 500,
    maxPayout: 2000,
    payoutsToLive: 5,
    payoutProcessingDays: 2,
    bufferRequired: false,
    evalPrice: 98,
    resetFee: 95,
    profitTarget: 3000,
    evalDrawdownType: "EOD",
    evalConsistencyPct: 50,
  },
  100000: {
    accountSize: 100000,
    label: "100K Flex",
    maxLossLimit: 3000,
    dailyLossLimit: null,
    consistencyRule: null,
    scalingPlan: true,
    maxSize: "6 Mini OR 60 Micros",
    minProfitDays: 5,
    minDailyProfit: 200,
    payoutSplit: 0.9,
    minPayout: 500,
    maxPayout: 2500,
    payoutsToLive: 5,
    payoutProcessingDays: 2,
    bufferRequired: false,
  },
  150000: {
    accountSize: 150000,
    label: "150K Flex",
    maxLossLimit: 4500,
    dailyLossLimit: null,
    consistencyRule: null,
    scalingPlan: true,
    maxSize: "10 Mini OR 100 Micros",
    minProfitDays: 5,
    minDailyProfit: 250,
    payoutSplit: 0.9,
    minPayout: 500,
    maxPayout: 3000,
    payoutsToLive: 5,
    payoutProcessingDays: 2,
    bufferRequired: false,
  },
};

export const LUCIDFLEX_SIZES = [25000, 50000, 100000, 150000] as const;

export function getLucidFlexRule(accountSize: PropFirmAccountSize): LucidFlexRule {
  return LUCIDFLEX_RULES[accountSize];
}
