import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import {
  AlertTriangle,
  Bot,
  Calculator,
  Calendar,
  ChevronRight,
  PiggyBank,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "lucide-react-native";
import React, { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { Card } from "@/components/Card";
import { theme } from "@/constants/theme";
import { interestBearingBalance, introAprActiveBalance, introAprMonthsRemaining } from "@/lib/credit";
import { generateInsights, type Insight } from "@/lib/insights";
import { parseNumberInput } from "@/lib/input";
import { computeCreditCardPayoff } from "@/lib/payoff";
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

const COLOR_SWATCHES = ["#22E07A", "#FF4D6D", "#C6FF3D", "#38BDF8", "#A78BFA", "#F59E0B", "#F472B6", "#F8FAFC"];

function severityColor(s: Insight["severity"], colors: { positive: string; negative: string }) {
  if (s === "critical") return colors.negative;
  if (s === "warn") return theme.warning;
  if (s === "good") return colors.positive;
  return theme.info;
}

function isHexColor(value: string) {
  return /^#[0-9a-fA-F]{6}$/.test(value.trim());
}

export default function InsightsScreen() {
  const { accounts, bills, botSeries, receivables, workBlocks, totals, formatMoney, maskMoneyText, privacyMode, uiColors, updateUiColors } = useFinance();
  const insights = useMemo(() => generateInsights(accounts, bills, botSeries, receivables, workBlocks), [accounts, bills, botSeries, receivables, workBlocks]);

  const creditAccounts = useMemo(() => accounts.filter((a) => a.category === "credit"), [accounts]);
  const [selectedDebtId, setSelectedDebtId] = useState<string>(creditAccounts[0]?.id ?? "");
  const [monthlyPayment, setMonthlyPayment] = useState<string>("500");
  const [positiveDraft, setPositiveDraft] = useState<string>(uiColors.positive);
  const [negativeDraft, setNegativeDraft] = useState<string>(uiColors.negative);

  useEffect(() => {
    setPositiveDraft(uiColors.positive);
    setNegativeDraft(uiColors.negative);
  }, [uiColors.negative, uiColors.positive]);

  const selectedDebt = creditAccounts.find((a) => a.id === selectedDebtId) ?? creditAccounts[0];
  const payoff = useMemo(() => {
    if (!selectedDebt) return null;
    const m = parseNumberInput(monthlyPayment);
    if (Number.isNaN(m)) return null;
    return computeCreditCardPayoff(selectedDebt, m);
  }, [selectedDebt, monthlyPayment]);

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <View style={styles.summary}>
        <View style={styles.summaryBox}>
          <Text style={styles.summaryLabel}>Assets</Text>
          <Text style={[styles.summaryValue, { color: privacyMode ? theme.text : uiColors.positive }]}>{formatMoney(totals.assets, { compact: true })}</Text>
        </View>
        <View style={styles.summaryBox}>
          <Text style={styles.summaryLabel}>Debt</Text>
          <Text style={[styles.summaryValue, { color: privacyMode ? theme.text : uiColors.negative }]}>{formatMoney(totals.debts, { compact: true })}</Text>
        </View>
        <View style={styles.summaryBox}>
          <Text style={styles.summaryLabel}>Net</Text>
          <Text style={[styles.summaryValue, { color: theme.accent }]}>{formatMoney(totals.netWorth, { compact: true })}</Text>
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
                  Balance {formatMoney(selectedDebt.currentBalance)} - priority {formatMoney(interestBearingBalance(selectedDebt))} at {selectedDebt.apr ?? 22}% APR
                </Text>
                {introAprActiveBalance(selectedDebt) > 0 && (
                  <Text style={styles.payoffMetaText}>
                    Intro APR {formatMoney(introAprActiveBalance(selectedDebt))} - {introAprMonthsRemaining(selectedDebt)} months left
                  </Text>
                )}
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
                  <Text style={[styles.resultValue, { color: privacyMode ? theme.text : theme.warning }]}>{formatMoney(payoff.totalInterest)}</Text>
                </View>
              </View>
            ) : (
              <Text style={styles.warnText}>Payment too low - it will not cover monthly interest.</Text>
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
            <Text style={styles.emptyText}>No insights yet. Log a few snapshots and bills.</Text>
          </Card>
        )}
        {insights.map((ins) => {
          const Icon = ICONS[ins.icon] ?? Sparkles;
          const c = privacyMode ? theme.textDim : severityColor(ins.severity, uiColors);
          return (
            <Pressable
              key={ins.id}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                router.push({ pathname: "/chat", params: { insightId: ins.id, title: maskMoneyText(ins.title), body: maskMoneyText(ins.body) } });
              }}
              style={({ pressed }) => [{ marginBottom: 10, opacity: pressed ? 0.85 : 1 }]}
            >
              <Card padded={false} style={{ borderColor: c, borderWidth: 1 }}>
                <View style={styles.insightInner}>
                  <View style={[styles.insightIcon, { backgroundColor: `${c}22` }]}>
                    <Icon color={c} size={18} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.insightTitle}>{maskMoneyText(ins.title)}</Text>
                    <Text style={styles.insightBody}>{maskMoneyText(ins.body)}</Text>
                  </View>
                  <ChevronRight color={theme.textMute} size={18} />
                </View>
              </Card>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.section}>
        <View style={styles.simHeader}>
          <Sparkles color={theme.accent} size={16} />
          <Text style={styles.sectionTitle}>Color Controls</Text>
        </View>
        <Text style={styles.sectionSub}>Global positive and negative colors.</Text>
        <Card>
          <ColorControl
            label="Positive"
            value={positiveDraft}
            activeColor={uiColors.positive}
            onChangeText={setPositiveDraft}
            onCommit={(value) => isHexColor(value) && updateUiColors({ positive: value.trim() })}
            onPick={(value) => updateUiColors({ positive: value })}
          />
          <View style={styles.colorDivider} />
          <ColorControl
            label="Negative"
            value={negativeDraft}
            activeColor={uiColors.negative}
            onChangeText={setNegativeDraft}
            onCommit={(value) => isHexColor(value) && updateUiColors({ negative: value.trim() })}
            onPick={(value) => updateUiColors({ negative: value })}
          />
        </Card>
      </View>

      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

function ColorControl({
  label,
  value,
  activeColor,
  onChangeText,
  onCommit,
  onPick,
}: {
  label: string;
  value: string;
  activeColor: string;
  onChangeText: (value: string) => void;
  onCommit: (value: string) => void;
  onPick: (value: string) => void;
}) {
  return (
    <View>
      <View style={styles.colorHeader}>
        <Text style={styles.fieldLabel}>{label}</Text>
        <View style={[styles.colorPreview, { backgroundColor: activeColor }]} />
      </View>
      <View style={styles.swatchRow}>
        {COLOR_SWATCHES.map((color) => {
          const active = color.toLowerCase() === activeColor.toLowerCase();
          return (
            <Pressable
              key={`${label}-${color}`}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onPick(color);
              }}
              style={[styles.swatch, { backgroundColor: color }, active && styles.swatchActive]}
            />
          );
        })}
      </View>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onEndEditing={(event) => onCommit(event.nativeEvent.text)}
        autoCapitalize="characters"
        autoCorrect={false}
        placeholder="#22E07A"
        placeholderTextColor={theme.textMute}
        style={[styles.colorInput, !isHexColor(value) && styles.colorInputInvalid]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  scroll: { padding: 18, paddingBottom: 48 },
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
  payoffMeta: { marginTop: 10, gap: 4 },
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
  colorHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  colorPreview: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: theme.bgElev },
  swatchRow: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 10 },
  swatch: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: theme.border },
  swatchActive: { borderWidth: 3, borderColor: theme.text },
  colorInput: { marginTop: 12, backgroundColor: theme.bgElev, borderRadius: 12, padding: 12, color: theme.text, fontSize: 14, fontWeight: "800", borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border, fontVariant: ["tabular-nums"] },
  colorInputInvalid: { borderColor: theme.warning },
  colorDivider: { height: StyleSheet.hairlineWidth, backgroundColor: theme.border, marginVertical: 16 },
});
