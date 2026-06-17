import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Calculator, ChevronRight, Plus, Trash2 } from "lucide-react-native";
import React, { useEffect, useMemo, useState } from "react";
import { Alert, Dimensions, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Swipeable } from "react-native-gesture-handler";

import { AreaChart } from "@/components/AreaChart";
import { Card } from "@/components/Card";
import { LUCIDFLEX_SIZES, getLucidFlexRule } from "@/constants/propFirm";
import { theme } from "@/constants/theme";
import { CHART_RANGES, filterChartRange, type ChartRange } from "@/lib/chartRange";
import { formatPct, ymdLong } from "@/lib/format";
import { parseNumberInput } from "@/lib/input";
import { projectLucidFlexPayouts } from "@/lib/payoff";
import { useFinance } from "@/state/finance";
import type { Account, PropFirmAccountSize } from "@/types/finance";

const { width: SCREEN_W } = Dimensions.get("window");
const CHART_W = SCREEN_W - 36;

export default function BotScreen() {
  const { accounts, botSeries, deleteAccount, deleteTradingSnapshot, formatMoney, privacyMode, uiColors } = useFinance();
  const propAccounts = useMemo(
    () => accounts.filter((account) => account.category === "bot" && account.tradingAccountKind === "lucidflex-funded"),
    [accounts]
  );
  const tradingAccounts = useMemo(() => accounts.filter((account) => account.category === "bot"), [accounts]);
  const tradingAccount = propAccounts[0] ?? tradingAccounts[0];
  const [accountSize, setAccountSize] = useState<PropFirmAccountSize>(50000);
  const [accountCount, setAccountCount] = useState<string>("1");
  const [currentEquity, setCurrentEquity] = useState<string>("52640");
  const [cycleProfit, setCycleProfit] = useState<string>("2640");
  const [profitDays, setProfitDays] = useState<string>("3");
  const [payoutsTaken, setPayoutsTaken] = useState<string>("0");
  const [syncedAccountId, setSyncedAccountId] = useState<string | null>(null);
  const [range, setRange] = useState<ChartRange>("3M");

  useEffect(() => {
    const propFirm = tradingAccount?.propFirm;
    if (!tradingAccount || !propFirm || syncedAccountId === tradingAccount.id) return;
    setAccountSize(propFirm.accountSize);
    setAccountCount(String(propFirm.accountCount));
    setCurrentEquity(String(tradingAccount.currentBalance));
    setCycleProfit(String(propFirm.currentCycleProfit ?? Math.max(0, tradingAccount.currentBalance - propFirm.accountSize * propFirm.accountCount)));
    setProfitDays(String(propFirm.profitableDaysComplete ?? 0));
    setPayoutsTaken(String(propFirm.payoutsTaken ?? 0));
    setSyncedAccountId(tradingAccount.id);
  }, [syncedAccountId, tradingAccount]);

  const sortedSeries = useMemo(() => {
    if (tradingAccount) {
      return tradingAccount.snapshots.map((snapshot) => ({ id: snapshot.id, date: snapshot.timestamp, value: snapshot.balance })).sort((a, b) => a.date - b.date);
    }
    return [...botSeries].sort((a, b) => a.date - b.date).map((point) => ({ id: point.id, date: point.date, value: point.value }));
  }, [botSeries, tradingAccount]);

  const chartSeries = useMemo(
    () => filterChartRange(sortedSeries.map((point) => ({ x: point.date, y: point.value })), range),
    [range, sortedSeries]
  );
  const stats = useMemo(() => {
    if (chartSeries.length < 2) return { roi: 0, pnl: 0, current: chartSeries[0]?.y ?? 0, peak: chartSeries[0]?.y ?? 0, drawdown: 0 };
    const first = chartSeries[0].y;
    const last = chartSeries[chartSeries.length - 1].y;
    const peak = Math.max(...chartSeries.map((point) => point.y));
    return {
      roi: first > 0 ? ((last - first) / first) * 100 : 0,
      pnl: last - first,
      current: last,
      peak,
      drawdown: peak > 0 ? ((peak - last) / peak) * 100 : 0,
    };
  }, [chartSeries]);

  const rule = getLucidFlexRule(accountSize);
  const parsedAccountCount = Math.max(1, Math.floor(parseNumberInput(accountCount, 1)));
  const parsedEquity = parseNumberInput(currentEquity, accountSize * parsedAccountCount);
  const parsedCycleProfit = parseNumberInput(cycleProfit, Math.max(0, parsedEquity - accountSize * parsedAccountCount));
  const projection = projectLucidFlexPayouts({
    accountSize,
    accountCount: parsedAccountCount,
    currentEquity: parsedEquity,
    currentCycleProfit: parsedCycleProfit,
    profitableDaysComplete: parseNumberInput(profitDays, 0),
    payoutsTaken: parseNumberInput(payoutsTaken, 0),
    maxLossLimit: rule.maxLossLimit,
    minProfitDays: rule.minProfitDays,
    minDailyProfit: rule.minDailyProfit,
    minPayout: rule.minPayout,
    maxPayout: rule.maxPayout,
    payoutSplit: rule.payoutSplit,
    payoutsToLive: rule.payoutsToLive,
    evalPrice: rule.evalPrice,
    resetFee: rule.resetFee,
  });

  const confirmDeleteTradingAccount = (account: Account) => {
    Alert.alert("Delete trading account", `Remove ${account.name} and all equity snapshots?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          deleteAccount(account.id);
          if (syncedAccountId === account.id) setSyncedAccountId(null);
        },
      },
    ]);
  };

  const confirmDeleteSnapshot = (snapshotId: string, value: number) => {
    if (!tradingAccount) return;
    Alert.alert("Delete equity snapshot", `Remove the ${formatMoney(value)} snapshot from this trading account?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          deleteTradingSnapshot(tradingAccount.id, snapshotId);
          setSyncedAccountId(null);
        },
      },
    ]);
  };

  const renderSnapshotDeleteAction = (snapshotId: string, value: number) => (
    <Pressable style={styles.snapshotSwipeDelete} onPress={() => confirmDeleteSnapshot(snapshotId, value)}>
      <Trash2 color={theme.text} size={18} />
      <Text style={styles.snapshotSwipeText}>Delete</Text>
    </Pressable>
  );

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <View style={styles.heroHeader}>
        <View>
          <Text style={styles.label}>{tradingAccount ? tradingAccount.name : "Trading / Prop Equity"}</Text>
          <Text style={styles.bigNumber}>{formatMoney(stats.current || parsedEquity, { compact: true })}</Text>
        </View>
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            router.push("/add-bot-entry");
          }}
          style={styles.fab}
        >
          <Plus color={theme.bg} size={20} strokeWidth={2.5} />
        </Pressable>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>ROI</Text>
          <Text style={[styles.statValue, { color: privacyMode ? theme.text : stats.roi >= 0 ? uiColors.positive : uiColors.negative }]}>{formatPct(stats.roi)}</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>P&L</Text>
          <Text style={[styles.statValue, { color: privacyMode ? theme.text : stats.pnl >= 0 ? uiColors.positive : uiColors.negative }]}>
            {formatMoney(stats.pnl, { sign: true, compact: true })}
          </Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>Drawdown</Text>
          <Text style={[styles.statValue, { color: stats.drawdown > 5 ? theme.warning : theme.text }]}>{stats.drawdown.toFixed(1)}%</Text>
        </View>
      </View>

      {chartSeries.length > 0 ? (
        <View style={styles.chartWrap}>
          <AreaChart
            data={chartSeries}
            width={CHART_W}
            height={180}
            strokeColor={theme.accent}
            fillFrom="rgba(198,255,61,0.30)"
            fillTo="rgba(198,255,61,0)"
            interactive
            yLabelFormatter={(value) => formatMoney(value)}
          />
        </View>
      ) : (
        <Card style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No equity snapshots yet</Text>
          <Text style={styles.emptyText}>Add a funded account or log today&apos;s equity to start tracking performance.</Text>
        </Card>
      )}

      <View style={styles.rangeRow}>
        {CHART_RANGES.map((item) => {
          const active = item === range;
          return (
            <Pressable
              key={item}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setRange(item);
              }}
              style={[styles.rangeBtn, active && styles.rangeBtnActive]}
            >
              <Text style={[styles.rangeBtnText, active && styles.rangeBtnTextActive]}>{item}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.section}>
        <View style={styles.simHeader}>
          <Calculator color={theme.accent} size={16} />
          <Text style={styles.sectionTitle}>LucidFlex Account Pack</Text>
        </View>
        <Text style={styles.sectionSub}>Project payouts from multiple funded accounts using the LucidFlex ruleset.</Text>

        <Card>
          <Text style={styles.fieldLabel}>Account Size</Text>
          <View style={styles.chips}>
            {LUCIDFLEX_SIZES.map((size) => {
              const item = getLucidFlexRule(size);
              const active = accountSize === size;
              return (
                <Pressable
                  key={size}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setAccountSize(size);
                    setCurrentEquity(String(size * parsedAccountCount));
                    setCycleProfit("0");
                  }}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.inputGrid}>
            <View style={styles.inputCell}>
              <Text style={styles.fieldLabel}>Accounts Bought</Text>
              <TextInput value={accountCount} onChangeText={setAccountCount} keyboardType="number-pad" style={styles.input} placeholder="1" placeholderTextColor={theme.textMute} />
            </View>
            <View style={styles.inputCell}>
              <Text style={styles.fieldLabel}>Current Equity</Text>
              <TextInput value={privacyMode ? "" : currentEquity} onChangeText={setCurrentEquity} keyboardType="decimal-pad" style={styles.input} placeholder={privacyMode ? "***" : String(accountSize * parsedAccountCount)} placeholderTextColor={theme.textMute} />
            </View>
            <View style={styles.inputCell}>
              <Text style={styles.fieldLabel}>Cycle Profit</Text>
              <TextInput value={privacyMode ? "" : cycleProfit} onChangeText={setCycleProfit} keyboardType="decimal-pad" style={styles.input} placeholder={privacyMode ? "***" : "0"} placeholderTextColor={theme.textMute} />
            </View>
            <View style={styles.inputCell}>
              <Text style={styles.fieldLabel}>Profit Days Done</Text>
              <TextInput value={profitDays} onChangeText={setProfitDays} keyboardType="number-pad" style={styles.input} placeholder="0" placeholderTextColor={theme.textMute} />
            </View>
            <View style={styles.inputCell}>
              <Text style={styles.fieldLabel}>Payouts Taken</Text>
              <TextInput value={payoutsTaken} onChangeText={setPayoutsTaken} keyboardType="number-pad" style={styles.input} placeholder="0" placeholderTextColor={theme.textMute} />
            </View>
          </View>

          <View style={styles.resultBox}>
            <View style={styles.resultRow}>
              <Text style={styles.resultLabel}>Eligible Now</Text>
              <Text style={[styles.resultValue, { color: privacyMode ? theme.text : projection.isPayoutEligible ? uiColors.positive : theme.warning }]}>
                {projection.isPayoutEligible ? "Yes" : "Not yet"}
              </Text>
            </View>
            <View style={styles.resultRow}>
              <Text style={styles.resultLabel}>Days Remaining</Text>
              <Text style={styles.resultValue}>{projection.profitableDaysRemaining}</Text>
            </View>
            <View style={styles.resultRow}>
              <Text style={styles.resultLabel}>Max Request Now</Text>
              <Text style={styles.resultValue}>{formatMoney(projection.grossPayoutAvailable)}</Text>
            </View>
            <View style={styles.resultRow}>
              <Text style={styles.resultLabel}>Your 90% Split</Text>
              <Text style={[styles.resultValue, { color: privacyMode ? theme.text : uiColors.positive }]}>{formatMoney(projection.traderPayoutAvailable)}</Text>
            </View>
            <View style={styles.resultRow}>
              <Text style={styles.resultLabel}>Path To Live</Text>
              <Text style={styles.resultValue}>{formatMoney(projection.traderPayoutPathToLive)}</Text>
            </View>
          </View>
        </Card>
      </View>

      {tradingAccounts.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Trading Accounts</Text>
          <Card padded={false}>
            {tradingAccounts.map((account, idx) => (
              <View key={account.id} style={[styles.accountRow, idx !== tradingAccounts.length - 1 && styles.logBorder]}>
                <Pressable
                  onPress={() => router.push({ pathname: "/account/[id]", params: { id: account.id } })}
                  style={styles.accountOpen}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.accountName}>{account.name}</Text>
                    <Text style={styles.accountSub}>
                      {account.snapshots.length} {account.snapshots.length === 1 ? "snapshot" : "snapshots"}
                    </Text>
                  </View>
                  <Text style={styles.accountBalance}>{formatMoney(account.currentBalance, { compact: true })}</Text>
                  <ChevronRight color={theme.textMute} size={16} />
                </Pressable>
                <Pressable
                  onPress={() => confirmDeleteTradingAccount(account)}
                  style={styles.deleteBtn}
                  hitSlop={8}
                >
                  <Trash2 color={theme.negative} size={16} />
                </Pressable>
              </View>
            ))}
          </Card>
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{rule.label} Funded Rules</Text>
        <Card padded={false}>
          <RuleRow label="Max Loss Limit" value={formatMoney(rule.maxLossLimit * parsedAccountCount)} />
          <RuleRow label="DLL" value="None" />
          <RuleRow label="Consistency" value="None" />
          <RuleRow label="Max Size" value={parsedAccountCount > 1 ? `${parsedAccountCount}x ${rule.maxSize}` : rule.maxSize} />
          <RuleRow label="Min Days of Profit" value={`${rule.minProfitDays} of ${formatMoney(rule.minDailyProfit)}`} />
          <RuleRow label="Min Payout" value={formatMoney(rule.minPayout)} />
          <RuleRow label="Max Payout / Request" value={formatMoney(projection.maxGrossPerRequest)} />
          <RuleRow label="Payout Split" value="90% trader" />
          <RuleRow label="Payouts To Live" value={`${projection.requestsRemainingToLive} remaining`} last />
        </Card>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Cost And Risk</Text>
        <Card>
          <View style={styles.resultRow}>
            <Text style={styles.resultLabel}>Starting Equity</Text>
            <Text style={styles.resultValue}>{formatMoney(projection.startingEquity)}</Text>
          </View>
          <View style={styles.resultRow}>
            <Text style={styles.resultLabel}>Max Loss Room</Text>
            <Text style={[styles.resultValue, { color: theme.warning }]}>{formatMoney(projection.totalMaxLossLimit)}</Text>
          </View>
          {projection.totalEvalCost !== undefined && (
            <View style={styles.resultRow}>
              <Text style={styles.resultLabel}>Eval Cost</Text>
              <Text style={styles.resultValue}>{formatMoney(projection.totalEvalCost)}</Text>
            </View>
          )}
          {projection.totalResetCost !== undefined && (
            <View style={styles.resultRow}>
              <Text style={styles.resultLabel}>Reset Fee Exposure</Text>
              <Text style={styles.resultValue}>{formatMoney(projection.totalResetCost)}</Text>
            </View>
          )}
        </Card>
      </View>

      {sortedSeries.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Snapshots</Text>
          <Card padded={false}>
            {[...sortedSeries].reverse().slice(0, 8).map((point, idx) => {
              const prev = sortedSeries[sortedSeries.length - 2 - idx];
              const delta = prev ? point.value - prev.value : 0;
              return (
                <Swipeable
                  key={point.id}
                  enabled={Boolean(tradingAccount)}
                  overshootRight={false}
                  renderRightActions={() => renderSnapshotDeleteAction(point.id, point.value)}
                >
                  <View style={[styles.logRow, idx !== Math.min(7, sortedSeries.length - 1) && styles.logBorder]}>
                    <Text style={styles.logDate}>{ymdLong(point.date)}</Text>
                    <Text style={styles.logValue}>{formatMoney(point.value)}</Text>
                    {prev && (
                      <Text style={[styles.logDelta, { color: privacyMode ? theme.textDim : delta >= 0 ? uiColors.positive : uiColors.negative }]}>
                        {formatMoney(delta, { sign: true, compact: true })}
                      </Text>
                    )}
                    {tradingAccount && (
                      <Pressable onPress={() => confirmDeleteSnapshot(point.id, point.value)} style={styles.snapshotDeleteBtn} hitSlop={10}>
                        <Trash2 color={theme.negative} size={16} />
                      </Pressable>
                    )}
                  </View>
                </Swipeable>
              );
            })}
          </Card>
        </View>
      )}
      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

function RuleRow({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.ruleRow, !last && styles.ruleBorder]}>
      <Text style={styles.ruleLabel}>{label}</Text>
      <Text style={styles.ruleValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  scroll: { padding: 18 },
  heroHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 8 },
  label: { color: theme.textDim, fontSize: 12, fontWeight: "600", letterSpacing: 0.4, textTransform: "uppercase" },
  bigNumber: {
    fontSize: 44,
    fontWeight: "800",
    color: theme.text,
    letterSpacing: -2,
    marginTop: 4,
    fontVariant: ["tabular-nums"],
    ...Platform.select({ ios: { fontFamily: "Helvetica Neue" }, android: { fontFamily: "sans-serif-condensed" } }),
  },
  fab: { width: 40, height: 40, borderRadius: 20, backgroundColor: theme.accent, alignItems: "center", justifyContent: "center" },
  statsRow: { flexDirection: "row", marginTop: 12, backgroundColor: theme.card, borderRadius: 18, padding: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  statBox: { flex: 1, alignItems: "center" },
  statDivider: { width: StyleSheet.hairlineWidth, backgroundColor: theme.border },
  statLabel: { color: theme.textMute, fontSize: 11, fontWeight: "600", letterSpacing: 0.4, textTransform: "uppercase" },
  statValue: { color: theme.text, fontSize: 16, fontWeight: "800", marginTop: 4, fontVariant: ["tabular-nums"] },
  chartWrap: { marginTop: 12 },
  rangeRow: { flexDirection: "row", alignSelf: "center", backgroundColor: theme.cardElev, borderRadius: 999, padding: 4, marginTop: 10 },
  rangeBtn: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 999 },
  rangeBtnActive: { backgroundColor: theme.accent },
  rangeBtnText: { color: theme.textDim, fontSize: 11, fontWeight: "800", letterSpacing: 0.2 },
  rangeBtnTextActive: { color: theme.bg },
  emptyCard: { marginTop: 14 },
  emptyTitle: { color: theme.text, fontSize: 16, fontWeight: "800" },
  emptyText: { color: theme.textDim, fontSize: 13, lineHeight: 18, marginTop: 5 },
  section: { marginTop: 24 },
  simHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionTitle: { color: theme.text, fontSize: 17, fontWeight: "700" },
  sectionSub: { color: theme.textDim, fontSize: 13, marginTop: 4, marginBottom: 12 },
  fieldLabel: { color: theme.textMute, fontSize: 11, fontWeight: "600", letterSpacing: 0.4, textTransform: "uppercase" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, backgroundColor: theme.cardElev, borderRadius: 999, borderWidth: 1, borderColor: theme.border },
  chipActive: { backgroundColor: theme.accent, borderColor: theme.accent },
  chipText: { color: theme.textDim, fontSize: 12, fontWeight: "700" },
  chipTextActive: { color: theme.bg },
  inputGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 14 },
  inputCell: { width: "48%" },
  input: { backgroundColor: theme.bgElev, borderRadius: 12, padding: 12, color: theme.text, fontSize: 15, fontWeight: "800", borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border, marginTop: 6, fontVariant: ["tabular-nums"] },
  resultBox: { marginTop: 16, padding: 14, backgroundColor: theme.bgElev, borderRadius: 14, borderWidth: 1, borderColor: theme.accentDim },
  resultRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 5, gap: 12 },
  resultLabel: { color: theme.textDim, fontSize: 13, fontWeight: "600", flex: 1 },
  resultValue: { color: theme.text, fontSize: 16, fontWeight: "800", fontVariant: ["tabular-nums"], textAlign: "right" },
  ruleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 14, gap: 12 },
  ruleBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border },
  ruleLabel: { color: theme.textDim, fontSize: 13, fontWeight: "600", flex: 1 },
  ruleValue: { color: theme.text, fontSize: 13, fontWeight: "800", textAlign: "right", fontVariant: ["tabular-nums"] },
  logRow: { flexDirection: "row", alignItems: "center", padding: 14 },
  logBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border },
  logDate: { flex: 1, color: theme.textDim, fontSize: 13 },
  logValue: { color: theme.text, fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"], minWidth: 80, textAlign: "right" },
  logDelta: { fontSize: 12, fontWeight: "700", marginLeft: 12, minWidth: 60, textAlign: "right", fontVariant: ["tabular-nums"] },
  snapshotDeleteBtn: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", marginLeft: 6, backgroundColor: "rgba(255,77,109,0.10)" },
  snapshotSwipeDelete: { width: 98, backgroundColor: theme.negative, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 6 },
  snapshotSwipeText: { color: theme.text, fontSize: 13, fontWeight: "900" },
  accountRow: { flexDirection: "row", alignItems: "center", paddingLeft: 14, paddingRight: 10 },
  accountOpen: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 14 },
  accountName: { color: theme.text, fontSize: 14, fontWeight: "800" },
  accountSub: { color: theme.textMute, fontSize: 11, marginTop: 2 },
  accountBalance: { color: theme.text, fontSize: 14, fontWeight: "800", fontVariant: ["tabular-nums"] },
  deleteBtn: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,77,109,0.10)" },
});
