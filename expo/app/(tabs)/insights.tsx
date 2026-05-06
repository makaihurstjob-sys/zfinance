import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import {
  AlertTriangle,
  Bot,
  Calendar,
  ChevronRight,
  PiggyBank,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Calculator,
} from "lucide-react-native";
import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { Card } from "@/components/Card";
import { theme } from "@/constants/theme";
import { formatCurrency } from "@/lib/format";
import { generateInsights, type Insight } from "@/lib/insights";
import { computePayoff } from "@/lib/payoff";
import { useFinance } from "@/state/finance";

const ICONS = {
  alert: AlertTriangle,
  sparkles: Sparkles,
  "trending-up": TrendingUp,
  "trending-down": TrendingDown,
  calendar: Calendar,
  piggy: PiggyBank,
  bot: Bot,
} as const;

function severityColor(s: Insight["severity"]) {
  if (s === "critical") return theme.negative;
  if (s === "warn") return theme.warning;
  if (s === "good") return theme.positive;
  return theme.info;
}

export default function InsightsScreen() {
  const { accounts, bills, botSeries, totals } = useFinance();
  const insights = useMemo(() => generateInsights(accounts, bills, botSeries), [accounts, bills, botSeries]);

  const creditAccounts = useMemo(() => accounts.filter((a) => a.category === "credit"), [accounts]);
  const [selectedDebtId, setSelectedDebtId] = useState<string>(creditAccounts[0]?.id ?? "");
  const [monthlyPayment, setMonthlyPayment] = useState<string>("500");

  const selectedDebt = creditAccounts.find((a) => a.id === selectedDebtId) ?? creditAccounts[0];
  const payoff = useMemo(() => {
    if (!selectedDebt) return null;
    const m = parseFloat(monthlyPayment);
    if (Number.isNaN(m)) return null;
    return computePayoff(selectedDebt.currentBalance, selectedDebt.apr ?? 22, m);
  }, [selectedDebt, monthlyPayment]);

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <View style={styles.summary}>
        <View style={styles.summaryBox}>
          <Text style={styles.summaryLabel}>Assets</Text>
          <Text style={[styles.summaryValue, { color: theme.positive }]}>{formatCurrency(totals.assets, { compact: true })}</Text>
        </View>
        <View style={styles.summaryBox}>
          <Text style={styles.summaryLabel}>Debt</Text>
          <Text style={[styles.summaryValue, { color: theme.negative }]}>{formatCurrency(totals.debts, { compact: true })}</Text>
        </View>
        <View style={styles.summaryBox}>
          <Text style={styles.summaryLabel}>Net</Text>
          <Text style={[styles.summaryValue, { color: theme.accent }]}>{formatCurrency(totals.netWorth, { compact: true })}</Text>
        </View>
      </View>

      {creditAccounts.length > 0 && (
        <View style={styles.section}>
          <View style={styles.simHeader}>
            <Calculator color={theme.accent} size={16} />
            <Text style={styles.sectionTitle}>Debt Payoff Calculator</Text>
          </View>
          <Card>
            <Text style={styles.fieldLabel}>Account</Text>
            <View style={styles.chips}>
              {creditAccounts.map((a) => (
                <Pressable
                  key={a.id}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setSelectedDebtId(a.id);
                  }}
                  style={[styles.chip, selectedDebt?.id === a.id && styles.chipActive]}
                >
                  <Text style={[styles.chipText, selectedDebt?.id === a.id && styles.chipTextActive]}>{a.name}</Text>
                </Pressable>
              ))}
            </View>
            {selectedDebt && (
              <View style={styles.payoffMeta}>
                <Text style={styles.payoffMetaText}>
                  Balance {formatCurrency(selectedDebt.currentBalance)} · {selectedDebt.apr ?? 22}% APR
                </Text>
              </View>
            )}
            <Text style={[styles.fieldLabel, { marginTop: 14 }]}>Monthly payment</Text>
            <View style={styles.inputRow}>
              <Text style={styles.dollar}>$</Text>
              <TextInput
                value={monthlyPayment}
                onChangeText={setMonthlyPayment}
                keyboardType="decimal-pad"
                style={styles.input}
                placeholder="500"
                placeholderTextColor={theme.textMute}
              />
            </View>
            {payoff ? (
              <View style={styles.resultBox}>
                <View style={styles.resultRow}>
                  <Text style={styles.resultLabel}>Payoff</Text>
                  <Text style={styles.resultValue}>
                    {payoff.payoffDate.toLocaleDateString("en-US", { month: "short", year: "numeric" })}
                  </Text>
                </View>
                <View style={styles.resultRow}>
                  <Text style={styles.resultLabel}>Months</Text>
                  <Text style={styles.resultValue}>{payoff.months}</Text>
                </View>
                <View style={styles.resultRow}>
                  <Text style={styles.resultLabel}>Total interest</Text>
                  <Text style={[styles.resultValue, { color: theme.warning }]}>{formatCurrency(payoff.totalInterest)}</Text>
                </View>
              </View>
            ) : (
              <Text style={styles.warnText}>Payment too low — won't cover monthly interest.</Text>
            )}
          </Card>
        </View>
      )}

      <View style={styles.section}>
        <View style={styles.simHeader}>
          <Sparkles color={theme.accent} size={16} />
          <Text style={styles.sectionTitle}>AI Insights</Text>
        </View>
        <Text style={styles.sectionSub}>Tap any to chat with the advisor.</Text>
        {insights.length === 0 && (
          <Card>
            <Text style={styles.emptyText}>No insights yet — log a few snapshots and bills.</Text>
          </Card>
        )}
        {insights.map((ins) => {
          const Icon = ICONS[ins.icon] ?? Sparkles;
          const c = severityColor(ins.severity);
          return (
            <Pressable
              key={ins.id}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                router.push({ pathname: "/chat", params: { insightId: ins.id, title: ins.title, body: ins.body } });
              }}
              style={({ pressed }) => [{ marginBottom: 10, opacity: pressed ? 0.85 : 1 }]}
            >
              <Card padded={false} style={{ borderColor: c, borderWidth: 1 }}>
                <View style={styles.insightInner}>
                  <View style={[styles.insightIcon, { backgroundColor: `${c}22` }]}>
                    <Icon color={c} size={18} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.insightTitle}>{ins.title}</Text>
                    <Text style={styles.insightBody}>{ins.body}</Text>
                  </View>
                  <ChevronRight color={theme.textMute} size={18} />
                </View>
              </Card>
            </Pressable>
          );
        })}
      </View>

      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  scroll: { padding: 18 },
  summary: { flexDirection: "row", backgroundColor: theme.card, borderRadius: 18, padding: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  summaryBox: { flex: 1, alignItems: "center" },
  summaryLabel: { color: theme.textMute, fontSize: 11, fontWeight: "600", letterSpacing: 0.4, textTransform: "uppercase" },
  summaryValue: { fontSize: 18, fontWeight: "800", marginTop: 6, fontVariant: ["tabular-nums"] },
  section: { marginTop: 24 },
  simHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
  sectionTitle: { color: theme.text, fontSize: 17, fontWeight: "700" },
  sectionSub: { color: theme.textDim, fontSize: 13, marginBottom: 12 },
  fieldLabel: { color: theme.textMute, fontSize: 11, fontWeight: "600", letterSpacing: 0.4, textTransform: "uppercase" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, backgroundColor: theme.cardElev, borderRadius: 999, borderWidth: 1, borderColor: theme.border },
  chipActive: { backgroundColor: theme.accent, borderColor: theme.accent },
  chipText: { color: theme.textDim, fontSize: 12, fontWeight: "700" },
  chipTextActive: { color: theme.bg },
  payoffMeta: { marginTop: 10 },
  payoffMetaText: { color: theme.textDim, fontSize: 13 },
  inputRow: { flexDirection: "row", alignItems: "center", marginTop: 8, gap: 6 },
  dollar: { color: theme.textDim, fontSize: 28, fontWeight: "700" },
  input: { flex: 1, color: theme.text, fontSize: 28, fontWeight: "800", padding: 0, fontVariant: ["tabular-nums"] },
  resultBox: { marginTop: 16, padding: 14, backgroundColor: theme.bgElev, borderRadius: 14, borderWidth: 1, borderColor: theme.accentDim, gap: 6 },
  resultRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  resultLabel: { color: theme.textDim, fontSize: 13, fontWeight: "600" },
  resultValue: { color: theme.text, fontSize: 18, fontWeight: "800", fontVariant: ["tabular-nums"] },
  warnText: { color: theme.warning, marginTop: 12, fontSize: 12 },
  insightInner: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  insightIcon: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  insightTitle: { color: theme.text, fontSize: 14, fontWeight: "700" },
  insightBody: { color: theme.textDim, fontSize: 12, marginTop: 4, lineHeight: 16 },
  emptyText: { color: theme.textMute, textAlign: "center" },
});
