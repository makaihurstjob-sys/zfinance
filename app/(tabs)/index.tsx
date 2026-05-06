import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import {
  ArrowDownRight,
  ArrowUpRight,
  Bot,
  ChevronRight,
  Plus,
  Sparkles,
  TrendingUp,
} from "lucide-react-native";
import React, { useMemo, useState } from "react";
import {
  Dimensions,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AreaChart } from "@/components/AreaChart";
import { Card } from "@/components/Card";
import { categoryMeta, theme } from "@/constants/theme";
import { formatPct } from "@/lib/format";
import { generateInsights } from "@/lib/insights";
import { useFinance } from "@/state/finance";

const { width: SCREEN_W } = Dimensions.get("window");
const CHART_W = SCREEN_W - 36;
const CHART_H = 180;

type Range = "1W" | "1M" | "3M" | "1Y" | "ALL";
const RANGES: Range[] = ["1W", "1M", "3M", "1Y", "ALL"];
const DAY = 86400000;

function rangeToDays(r: Range): number | null {
  switch (r) {
    case "1W":
      return 7;
    case "1M":
      return 30;
    case "3M":
      return 90;
    case "1Y":
      return 365;
    case "ALL":
      return null;
  }
}

export default function DashboardScreen() {
  const { totals, netWorthSeries, accounts, bills, botSeries, formatMoney, maskMoneyText, privacyMode, togglePrivacyMode } = useFinance();
  const [range, setRange] = useState<Range>("3M");

  const filteredSeries = useMemo(() => {
    const days = rangeToDays(range);
    if (!days) return netWorthSeries;
    const cutoff = Date.now() - days * DAY;
    const filtered = netWorthSeries.filter((p) => p.x >= cutoff);
    return filtered.length >= 2 ? filtered : netWorthSeries.slice(-2);
  }, [netWorthSeries, range]);

  const change = useMemo(() => {
    if (filteredSeries.length < 2) return { abs: 0, pct: 0 };
    const first = filteredSeries[0].y;
    const last = filteredSeries[filteredSeries.length - 1].y;
    return { abs: last - first, pct: first === 0 ? 0 : ((last - first) / Math.abs(first)) * 100 };
  }, [filteredSeries]);

  const insights = useMemo(() => generateInsights(accounts, bills, botSeries).slice(0, 2), [accounts, bills, botSeries]);

  const positive = totals.netWorth >= 0;
  const upPeriod = change.abs >= 0;
  const accentColor = positive ? theme.positive : theme.negative;
  const hasAccounts = accounts.length > 0;

  return (
    <View style={styles.root}>
      <Glow />
      <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <View>
              <Text style={styles.brand}>ᙇ</Text>
              <Text style={styles.greeting}>Net Worth</Text>
            </View>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                router.push("/quick-update");
              }}
              style={styles.fab}
            >
              <Plus color={theme.bg} size={22} strokeWidth={2.5} />
            </Pressable>
          </View>

          <Pressable onPress={togglePrivacyMode} hitSlop={8}>
            <Text style={[styles.bigNumber, { color: positive ? theme.text : theme.negative }]} numberOfLines={1} adjustsFontSizeToFit>
              {formatMoney(totals.netWorth)}
            </Text>
          </Pressable>

          <View style={styles.changeRow}>
            <View style={[styles.changePill, { backgroundColor: upPeriod ? "rgba(34,224,122,0.12)" : "rgba(255,77,109,0.12)" }]}>
              {upPeriod ? (
                <ArrowUpRight color={theme.positive} size={14} strokeWidth={2.5} />
              ) : (
                <ArrowDownRight color={theme.negative} size={14} strokeWidth={2.5} />
              )}
              <Text style={[styles.changeText, { color: upPeriod ? theme.positive : theme.negative }]}>
                {formatMoney(change.abs, { sign: true })}
              </Text>
              <Text style={[styles.changePct, { color: upPeriod ? theme.positive : theme.negative }]}>
                {formatPct(change.pct)}
              </Text>
            </View>
            <Text style={styles.rangeLabel}>{range}</Text>
          </View>

          {hasAccounts ? (
            <>
              <View style={styles.chartWrap}>
                <AreaChart
                  data={filteredSeries}
                  width={CHART_W}
                  height={CHART_H}
                  strokeColor={accentColor}
                  fillFrom={positive ? "rgba(34,224,122,0.35)" : "rgba(255,77,109,0.35)"}
                  fillTo="rgba(0,0,0,0)"
                />
              </View>

              <View style={styles.rangeRow}>
                {RANGES.map((r) => {
                  const active = r === range;
                  return (
                    <Pressable
                      key={r}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setRange(r);
                      }}
                      style={[styles.rangeBtn, active && styles.rangeBtnActive]}
                    >
                      <Text style={[styles.rangeBtnText, active && styles.rangeBtnTextActive]}>{r}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.pillsRow}>
                <Card padded={false} style={styles.pillCard}>
                  <View style={styles.pillInner}>
                    <Text style={styles.pillLabel}>Assets</Text>
                    <Text style={[styles.pillValue, { color: theme.positive }]}>{formatMoney(totals.assets, { compact: true })}</Text>
                  </View>
                </Card>
                <Card padded={false} style={styles.pillCard}>
                  <View style={styles.pillInner}>
                    <Text style={styles.pillLabel}>Debt</Text>
                    <Text style={[styles.pillValue, { color: theme.negative }]}>{formatMoney(totals.debts, { compact: true })}</Text>
                  </View>
                </Card>
                <Card padded={false} style={styles.pillCard}>
                  <View style={styles.pillInner}>
                    <Text style={styles.pillLabel}>Net</Text>
                    <Text style={[styles.pillValue, { color: positive ? theme.accent : theme.negative }]}>
                      {formatMoney(totals.netWorth, { compact: true })}
                    </Text>
                  </View>
                </Card>
              </View>
            </>
          ) : (
            <Card padded={false} glow style={styles.setupCard}>
              <View style={styles.setupInner}>
                <View style={styles.setupIcon}>
                  <Sparkles color={theme.bg} size={18} strokeWidth={2.5} />
                </View>
                <Text style={styles.setupTitle}>Build your real baseline</Text>
                <Text style={styles.setupBody}>
                  Add your first account with today&apos;s balance. After that, add bills and update balances weekly to turn the chart on.
                </Text>
                <View style={styles.setupActions}>
                  <Pressable style={styles.setupPrimary} onPress={() => router.push("/add-account")}>
                    <Plus color={theme.bg} size={16} strokeWidth={2.6} />
                    <Text style={styles.setupPrimaryText}>Add Account</Text>
                  </Pressable>
                  <Pressable style={styles.setupSecondary} onPress={() => router.push("/add-bill")}>
                    <Text style={styles.setupSecondaryText}>Add Bill</Text>
                  </Pressable>
                </View>
              </View>
            </Card>
          )}

          {/* Category breakdown */}
          {hasAccounts && <View style={styles.section}>
            <Text style={styles.sectionTitle}>Allocation</Text>
            <Card>
              {(["cash", "savings", "investments", "bot", "credit"] as const).map((cat, idx) => {
                const accs = accounts.filter((a) => a.category === cat);
                const total = accs.reduce((s, a) => s + a.currentBalance, 0);
                if (accs.length === 0) return null;
                const meta = categoryMeta[cat];
                const isLast = idx === 4;
                return (
                  <View key={cat} style={[styles.allocRow, !isLast && styles.allocBorder]}>
                    <View style={[styles.allocDot, { backgroundColor: meta.color }]} />
                    <Text style={styles.allocLabel}>{meta.label}</Text>
                    <Text style={[styles.allocValue, cat === "credit" && { color: theme.negative }]}>
                      {cat === "credit" && !privacyMode ? "-" : ""}
                      {formatMoney(total, { compact: true })}
                    </Text>
                  </View>
                );
              })}
            </Card>
          </View>}

          {/* Insights */}
          {insights.length > 0 && (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Smart Insights</Text>
                <Pressable onPress={() => router.push("/(tabs)/insights")}>
                  <Text style={styles.linkText}>See all</Text>
                </Pressable>
              </View>
              {insights.map((ins) => (
                <Pressable
                  key={ins.id}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    router.push({ pathname: "/chat", params: { insightId: ins.id, title: maskMoneyText(ins.title), body: maskMoneyText(ins.body) } });
                  }}
                  style={styles.insightCard}
                >
                  <Card padded={false} style={{ borderColor: insightSeverityColor(ins.severity), borderWidth: 1 }}>
                    <View style={styles.insightInner}>
                      <View style={[styles.insightIcon, { backgroundColor: `${insightSeverityColor(ins.severity)}22` }]}>
                        <Sparkles color={insightSeverityColor(ins.severity)} size={16} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.insightTitle} numberOfLines={1}>{maskMoneyText(ins.title)}</Text>
                        <Text style={styles.insightBody} numberOfLines={2}>{maskMoneyText(ins.body)}</Text>
                      </View>
                      <ChevronRight color={theme.textMute} size={18} />
                    </View>
                  </Card>
                </Pressable>
              ))}
            </View>
          )}

          {/* Quick links */}
          <View style={styles.section}>
            <View style={styles.quickRow}>
              <Pressable style={[styles.quickCard]} onPress={() => router.push("/(tabs)/bot")}>
                <Card>
                  <Bot color={theme.accent} size={20} />
                  <Text style={styles.quickTitle}>Trading Bot</Text>
                  <Text style={styles.quickSub}>Performance & simulator</Text>
                </Card>
              </Pressable>
              <Pressable style={styles.quickCard} onPress={() => router.push("/(tabs)/calendar")}>
                <Card>
                  <TrendingUp color={theme.info} size={20} />
                  <Text style={styles.quickTitle}>Bills</Text>
                  <Text style={styles.quickSub}>Upcoming this month</Text>
                </Card>
              </Pressable>
            </View>
          </View>

          <View style={{ height: 32 }} />
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

function insightSeverityColor(s: "info" | "good" | "warn" | "critical") {
  if (s === "critical") return theme.negative;
  if (s === "warn") return theme.warning;
  if (s === "good") return theme.positive;
  return theme.info;
}

function Glow() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={["rgba(198,255,61,0.10)", "rgba(198,255,61,0.02)", "transparent"]}
        style={{ position: "absolute", top: -160, left: -120, right: -120, height: 460, borderRadius: 9999 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  scroll: { paddingHorizontal: 18, paddingBottom: 40 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
    marginBottom: 16,
  },
  brand: {
    fontSize: 28,
    color: theme.accent,
    fontWeight: "800",
    letterSpacing: -1,
  },
  greeting: {
    fontSize: 13,
    color: theme.textDim,
    marginTop: 2,
    fontWeight: "500",
    letterSpacing: 0.3,
    textTransform: "uppercase",
  },
  fab: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.accent,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: theme.accent,
    shadowOpacity: 0.4,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 0 },
  },
  bigNumber: {
    fontSize: 56,
    fontWeight: "800",
    letterSpacing: -2.5,
    color: theme.text,
    fontVariant: ["tabular-nums"],
    ...Platform.select({
      ios: { fontFamily: "Helvetica Neue" },
      android: { fontFamily: "sans-serif-condensed" },
    }),
  },
  changeRow: { flexDirection: "row", alignItems: "center", marginTop: 6, gap: 10 },
  changePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  changeText: { fontSize: 13, fontWeight: "700", fontVariant: ["tabular-nums"] },
  changePct: { fontSize: 13, fontWeight: "600", marginLeft: 2, opacity: 0.85 },
  rangeLabel: { color: theme.textMute, fontSize: 11, fontWeight: "600", letterSpacing: 0.5 },
  chartWrap: { marginTop: 12, marginHorizontal: -2 },
  rangeRow: {
    flexDirection: "row",
    alignSelf: "center",
    backgroundColor: theme.cardElev,
    borderRadius: 999,
    padding: 4,
    marginTop: 8,
  },
  rangeBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  rangeBtnActive: { backgroundColor: theme.accent },
  rangeBtnText: { color: theme.textDim, fontSize: 12, fontWeight: "700", letterSpacing: 0.3 },
  rangeBtnTextActive: { color: theme.bg },
  pillsRow: { flexDirection: "row", gap: 10, marginTop: 22 },
  pillCard: { flex: 1 },
  pillInner: { padding: 14 },
  pillLabel: { color: theme.textMute, fontSize: 11, fontWeight: "600", letterSpacing: 0.4, textTransform: "uppercase" },
  pillValue: { fontSize: 17, fontWeight: "800", marginTop: 4, fontVariant: ["tabular-nums"] },
  setupCard: { marginTop: 24 },
  setupInner: { padding: 18 },
  setupIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: theme.accent,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  setupTitle: { color: theme.text, fontSize: 18, fontWeight: "800", letterSpacing: -0.2 },
  setupBody: { color: theme.textDim, fontSize: 13, lineHeight: 19, marginTop: 6 },
  setupActions: { flexDirection: "row", gap: 10, marginTop: 16 },
  setupPrimary: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    backgroundColor: theme.accent,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  setupPrimaryText: { color: theme.bg, fontSize: 13, fontWeight: "900", textTransform: "uppercase", letterSpacing: 0.2 },
  setupSecondary: {
    minWidth: 92,
    height: 44,
    borderRadius: 14,
    backgroundColor: theme.cardElev,
    borderWidth: 1,
    borderColor: theme.border,
    alignItems: "center",
    justifyContent: "center",
  },
  setupSecondaryText: { color: theme.text, fontSize: 13, fontWeight: "800" },
  section: { marginTop: 24 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  sectionTitle: { color: theme.text, fontSize: 17, fontWeight: "700", marginBottom: 10, letterSpacing: -0.2 },
  linkText: { color: theme.accent, fontSize: 13, fontWeight: "600" },
  allocRow: { flexDirection: "row", alignItems: "center", paddingVertical: 12, gap: 12 },
  allocBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border },
  allocDot: { width: 8, height: 8, borderRadius: 4 },
  allocLabel: { flex: 1, color: theme.text, fontSize: 14, fontWeight: "500" },
  allocValue: { color: theme.text, fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },
  insightCard: { marginBottom: 10 },
  insightInner: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  insightIcon: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  insightTitle: { color: theme.text, fontSize: 14, fontWeight: "700" },
  insightBody: { color: theme.textDim, fontSize: 12, marginTop: 2, lineHeight: 16 },
  quickRow: { flexDirection: "row", gap: 10 },
  quickCard: { flex: 1 },
  quickTitle: { color: theme.text, fontWeight: "700", fontSize: 15, marginTop: 8 },
  quickSub: { color: theme.textMute, fontSize: 12, marginTop: 2 },
});
