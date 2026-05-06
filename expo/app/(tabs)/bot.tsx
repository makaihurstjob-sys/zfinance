import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { ChevronDown, Plus, Sparkles } from "lucide-react-native";
import React, { useMemo, useState } from "react";
import { Dimensions, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { AreaChart } from "@/components/AreaChart";
import { Card } from "@/components/Card";
import { theme } from "@/constants/theme";
import { formatCurrency, formatPct, ymdLong } from "@/lib/format";
import { simulateBotInvestment } from "@/lib/payoff";
import { useFinance } from "@/state/finance";

const { width: SCREEN_W } = Dimensions.get("window");
const CHART_W = SCREEN_W - 36;
const DAY = 86400000;

export default function BotScreen() {
  const { botSeries } = useFinance();
  const [principal, setPrincipal] = useState<string>("1000");
  const [daysAgo, setDaysAgo] = useState<number>(60);

  const sorted = useMemo(() => [...botSeries].sort((a, b) => a.date - b.date), [botSeries]);
  const points = useMemo(() => sorted.map((p) => ({ x: p.date, y: p.value })), [sorted]);

  const stats = useMemo(() => {
    if (sorted.length < 2) return { roi: 0, pnl: 0, current: sorted[0]?.value ?? 0, peak: 0, drawdown: 0 };
    const first = sorted[0].value;
    const last = sorted[sorted.length - 1].value;
    const peak = Math.max(...sorted.map((p) => p.value));
    return {
      roi: ((last - first) / first) * 100,
      pnl: last - first,
      current: last,
      peak,
      drawdown: ((peak - last) / peak) * 100,
    };
  }, [sorted]);

  const startDate = useMemo(() => Date.now() - daysAgo * DAY, [daysAgo]);
  const sim = useMemo(() => {
    const p = parseFloat(principal);
    if (Number.isNaN(p)) return null;
    return simulateBotInvestment(sorted, p, startDate);
  }, [sorted, principal, startDate]);

  const presets: { label: string; days: number }[] = [
    { label: "30D", days: 30 },
    { label: "60D", days: 60 },
    { label: "90D", days: 90 },
  ];

  const principalPresets = ["500", "1000", "5000", "10000"];

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <View style={styles.heroHeader}>
        <View>
          <Text style={styles.label}>Trading Bot Equity</Text>
          <Text style={styles.bigNumber}>{formatCurrency(stats.current, { compact: true })}</Text>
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
          <Text style={[styles.statValue, { color: stats.roi >= 0 ? theme.positive : theme.negative }]}>
            {formatPct(stats.roi)}
          </Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>P&L</Text>
          <Text style={[styles.statValue, { color: stats.pnl >= 0 ? theme.positive : theme.negative }]}>
            {formatCurrency(stats.pnl, { sign: true, compact: true })}
          </Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>Drawdown</Text>
          <Text style={[styles.statValue, { color: stats.drawdown > 5 ? theme.warning : theme.text }]}>
            {stats.drawdown.toFixed(1)}%
          </Text>
        </View>
      </View>

      <View style={styles.chartWrap}>
        <AreaChart
          data={points}
          width={CHART_W}
          height={180}
          strokeColor={theme.accent}
          fillFrom="rgba(198,255,61,0.30)"
          fillTo="rgba(198,255,61,0)"
        />
      </View>

      <View style={styles.section}>
        <View style={styles.simHeader}>
          <Sparkles color={theme.accent} size={16} />
          <Text style={styles.sectionTitle}>What-If Simulator</Text>
        </View>
        <Text style={styles.sectionSub}>If I had invested in the bot starting some days ago…</Text>

        <Card>
          <Text style={styles.fieldLabel}>Investment amount</Text>
          <View style={styles.inputRow}>
            <Text style={styles.dollar}>$</Text>
            <TextInput
              value={principal}
              onChangeText={setPrincipal}
              keyboardType="decimal-pad"
              style={styles.input}
              placeholder="1000"
              placeholderTextColor={theme.textMute}
            />
          </View>
          <View style={styles.chips}>
            {principalPresets.map((p) => (
              <Pressable
                key={p}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setPrincipal(p);
                }}
                style={[styles.chip, principal === p && styles.chipActive]}
              >
                <Text style={[styles.chipText, principal === p && styles.chipTextActive]}>${p}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={[styles.fieldLabel, { marginTop: 16 }]}>Starting</Text>
          <Text style={styles.dateText}>{ymdLong(startDate)}</Text>
          <View style={styles.chips}>
            {presets.map((p) => (
              <Pressable
                key={p.days}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setDaysAgo(p.days);
                }}
                style={[styles.chip, daysAgo === p.days && styles.chipActive]}
              >
                <Text style={[styles.chipText, daysAgo === p.days && styles.chipTextActive]}>{p.label}</Text>
              </Pressable>
            ))}
          </View>

          {sim && (
            <View style={styles.resultBox}>
              <View style={styles.resultRow}>
                <Text style={styles.resultLabel}>Today's value</Text>
                <Text style={styles.resultValue}>{formatCurrency(sim.finalValue)}</Text>
              </View>
              <View style={styles.resultRow}>
                <Text style={styles.resultLabel}>Return</Text>
                <Text style={[styles.resultValue, { color: sim.pct >= 0 ? theme.positive : theme.negative }]}>
                  {formatPct(sim.pct)}
                </Text>
              </View>
              <View style={[styles.chartWrap, { marginTop: 12, marginHorizontal: -4 }]}>
                <AreaChart
                  data={sim.series}
                  width={CHART_W - 36}
                  height={120}
                  strokeColor={sim.pct >= 0 ? theme.positive : theme.negative}
                  fillFrom={sim.pct >= 0 ? "rgba(34,224,122,0.25)" : "rgba(255,77,109,0.25)"}
                  fillTo="rgba(0,0,0,0)"
                  showEndDot
                />
              </View>
            </View>
          )}
          {!sim && <Text style={styles.warnText}>Pick a date with at least 2 data points after it.</Text>}
        </Card>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Recent Snapshots</Text>
        <Card padded={false}>
          {[...sorted].reverse().slice(0, 6).map((p, idx) => {
            const prev = sorted[sorted.length - 2 - idx];
            const delta = prev ? p.value - prev.value : 0;
            return (
              <View key={p.id} style={[styles.logRow, idx !== 5 && styles.logBorder]}>
                <Text style={styles.logDate}>{ymdLong(p.date)}</Text>
                <Text style={styles.logValue}>{formatCurrency(p.value)}</Text>
                {prev && (
                  <Text style={[styles.logDelta, { color: delta >= 0 ? theme.positive : theme.negative }]}>
                    {formatCurrency(delta, { sign: true, compact: true })}
                  </Text>
                )}
              </View>
            );
          })}
        </Card>
      </View>
      <View style={{ height: 32 }} />
    </ScrollView>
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
  section: { marginTop: 24 },
  simHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionTitle: { color: theme.text, fontSize: 17, fontWeight: "700" },
  sectionSub: { color: theme.textDim, fontSize: 13, marginTop: 4, marginBottom: 12 },
  fieldLabel: { color: theme.textMute, fontSize: 11, fontWeight: "600", letterSpacing: 0.4, textTransform: "uppercase" },
  inputRow: { flexDirection: "row", alignItems: "center", marginTop: 8, gap: 6 },
  dollar: { color: theme.textDim, fontSize: 28, fontWeight: "700" },
  input: { flex: 1, color: theme.text, fontSize: 28, fontWeight: "800", padding: 0, fontVariant: ["tabular-nums"] },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, backgroundColor: theme.cardElev, borderRadius: 999, borderWidth: 1, borderColor: theme.border },
  chipActive: { backgroundColor: theme.accent, borderColor: theme.accent },
  chipText: { color: theme.textDim, fontSize: 12, fontWeight: "700" },
  chipTextActive: { color: theme.bg },
  dateText: { color: theme.text, fontSize: 16, fontWeight: "700", marginTop: 4 },
  resultBox: { marginTop: 16, padding: 14, backgroundColor: theme.bgElev, borderRadius: 14, borderWidth: 1, borderColor: theme.accentDim },
  resultRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 4 },
  resultLabel: { color: theme.textDim, fontSize: 13, fontWeight: "600" },
  resultValue: { color: theme.text, fontSize: 18, fontWeight: "800", fontVariant: ["tabular-nums"] },
  warnText: { color: theme.textMute, marginTop: 12, fontSize: 12, textAlign: "center" },
  logRow: { flexDirection: "row", alignItems: "center", padding: 14 },
  logBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border },
  logDate: { flex: 1, color: theme.textDim, fontSize: 13 },
  logValue: { color: theme.text, fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"], minWidth: 80, textAlign: "right" },
  logDelta: { fontSize: 12, fontWeight: "700", marginLeft: 12, minWidth: 60, textAlign: "right", fontVariant: ["tabular-nums"] },
});
