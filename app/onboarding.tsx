import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import {
  ArrowRight,
  Bot,
  CalendarDays,
  Check,
  CreditCard,
  LineChart,
  Sparkles,
  Wallet,
} from "lucide-react-native";
import React, { useMemo, useState } from "react";
import { Dimensions, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Card } from "@/components/Card";
import { theme } from "@/constants/theme";
import { useFinance } from "@/state/finance";

const { width: SCREEN_W } = Dimensions.get("window");

const STEPS = [
  {
    icon: Wallet,
    color: theme.positive,
    kicker: "Start clean",
    title: "Add the accounts you actually check.",
    body: "Begin with checking, savings, investments, assets, trading or prop equity, and credit cards. Use today's real balance as the first snapshot.",
    bullets: ["Cash and savings are assets", "Credit cards are tracked as debt", "Each update builds your history"],
  },
  {
    icon: CreditCard,
    color: theme.negative,
    kicker: "Debt clarity",
    title: "Put credit cards in as balances owed.",
    body: "For cards, enter the amount currently owed, the APR, and the limit. The app will keep debt separate from assets so net worth stays honest.",
    bullets: ["Balance owed, not available credit", "APR powers payoff estimates", "Limits help with utilization context"],
  },
  {
    icon: CalendarDays,
    color: theme.warning,
    kicker: "Monthly rhythm",
    title: "Add bills and subscriptions next.",
    body: "Use the calendar for anything that repeats monthly: rent, utilities, statements, streaming, software, phone, and insurance.",
    bullets: ["Pick the due day", "Label bills by type", "Review the next 30 days"],
  },
  {
    icon: Bot,
    color: theme.accent,
    kicker: "Trading tracking",
    title: "Log bot and prop firm equity.",
    body: "Use the trading category for bot balances, funded challenge accounts, and live prop accounts. The chart works best when you add clean snapshots over time.",
    bullets: ["Add trading or prop accounts", "Log equity snapshots", "Compare what-if returns"],
  },
  {
    icon: Sparkles,
    color: theme.info,
    kicker: "Use the signal",
    title: "Let insights react to your real numbers.",
    body: "Once accounts, bills, and snapshots are in, the insights screen can spot debt pressure, cash runway, upcoming bills, and trends.",
    bullets: ["Update balances weekly", "Tap insights to ask follow-ups", "Use quick update for the routine"],
  },
] as const;

export default function OnboardingScreen() {
  const { completeOnboarding } = useFinance();
  const [step, setStep] = useState<number>(0);
  const current = STEPS[step];
  const Icon = current.icon;
  const last = step === STEPS.length - 1;

  const miniCards = useMemo(
    () => [
      { label: "Assets", value: "$0", color: theme.positive },
      { label: "Debt", value: "$0", color: theme.negative },
      { label: "Net", value: "$0", color: theme.accent },
    ],
    []
  );

  const finish = async (destination: "account" | "home") => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    await completeOnboarding();
    if (destination === "account") {
      router.replace("/add-account");
    } else {
      router.replace("/(tabs)");
    }
  };

  const next = () => {
    Haptics.selectionAsync().catch(() => {});
    if (last) {
      finish("account").catch(() => {});
      return;
    }
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  return (
    <View style={styles.root}>
      <Glow />
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.topRow}>
            <View>
              <Text style={styles.brand}>á™‡</Text>
              <Text style={styles.kicker}>Real setup</Text>
            </View>
            <Pressable onPress={() => finish("home").catch(() => {})} style={styles.skipBtn}>
              <Text style={styles.skipText}>Skip</Text>
            </Pressable>
          </View>

          <View style={styles.preview}>
            <Card padded={false} glow style={styles.previewCard}>
              <View style={styles.previewHeader}>
                <View>
                  <Text style={styles.previewLabel}>Net Worth</Text>
                  <Text style={styles.previewValue}>$0</Text>
                </View>
                <View style={styles.previewIcon}>
                  <LineChart color={theme.bg} size={20} strokeWidth={2.5} />
                </View>
              </View>
              <View style={styles.previewLine}>
                <View style={[styles.previewSegment, { width: "35%", backgroundColor: theme.positive }]} />
                <View style={[styles.previewSegment, { width: "24%", backgroundColor: theme.info }]} />
                <View style={[styles.previewSegment, { width: "18%", backgroundColor: theme.purple }]} />
                <View style={[styles.previewSegment, { flex: 1, backgroundColor: theme.negative }]} />
              </View>
              <View style={styles.previewStats}>
                {miniCards.map((item) => (
                  <View key={item.label} style={styles.previewStat}>
                    <Text style={styles.previewStatLabel}>{item.label}</Text>
                    <Text style={[styles.previewStatValue, { color: item.color }]}>{item.value}</Text>
                  </View>
                ))}
              </View>
            </Card>
          </View>

          <View style={styles.progressRow}>
            {STEPS.map((item, idx) => (
              <Pressable
                key={item.kicker}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setStep(idx);
                }}
                style={[styles.progressDot, idx === step && { backgroundColor: current.color, flex: 1.8 }]}
              />
            ))}
          </View>

          <View style={styles.stepHeader}>
            <View style={[styles.iconWrap, { backgroundColor: `${current.color}22`, borderColor: `${current.color}55` }]}>
              <Icon color={current.color} size={24} strokeWidth={2.3} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.stepKicker, { color: current.color }]}>{current.kicker}</Text>
              <Text style={styles.title}>{current.title}</Text>
            </View>
          </View>

          <Text style={styles.body}>{current.body}</Text>

          <Card padded={false} style={styles.lessonCard}>
            {current.bullets.map((bullet, idx) => (
              <View key={bullet} style={[styles.lessonRow, idx !== current.bullets.length - 1 && styles.lessonBorder]}>
                <View style={[styles.check, { backgroundColor: `${current.color}22` }]}>
                  <Check color={current.color} size={14} strokeWidth={3} />
                </View>
                <Text style={styles.lessonText}>{bullet}</Text>
              </View>
            ))}
          </Card>
        </ScrollView>

        <View style={styles.footer}>
          {step > 0 && (
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setStep((s) => Math.max(s - 1, 0));
              }}
              style={styles.backBtn}
            >
              <Text style={styles.backText}>Back</Text>
            </Pressable>
          )}
          <Pressable onPress={next} style={[styles.cta, step === 0 && { flex: 1 }]}>
            <Text style={styles.ctaText}>{last ? "Add First Account" : "Next"}</Text>
            <ArrowRight color={theme.bg} size={18} strokeWidth={2.7} />
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

function Glow() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={["rgba(198,255,61,0.12)", "rgba(90,184,255,0.05)", "transparent"]}
        style={styles.glow}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 116 },
  glow: {
    position: "absolute",
    top: -140,
    left: -120,
    right: -120,
    height: 440,
    borderRadius: 9999,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  brand: {
    fontSize: 30,
    color: theme.accent,
    fontWeight: "800",
  },
  kicker: {
    color: theme.textDim,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  skipBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: theme.cardElev,
    borderWidth: 1,
    borderColor: theme.border,
  },
  skipText: { color: theme.textDim, fontSize: 12, fontWeight: "800", letterSpacing: 0.3 },
  preview: { marginBottom: 18 },
  previewCard: { minHeight: 164 },
  previewHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 18,
    paddingBottom: 12,
  },
  previewLabel: {
    color: theme.textDim,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  previewValue: {
    color: theme.text,
    fontSize: 42,
    fontWeight: "800",
    marginTop: 4,
    fontVariant: ["tabular-nums"],
    ...Platform.select({
      ios: { fontFamily: "Helvetica Neue" },
      android: { fontFamily: "sans-serif-condensed" },
    }),
  },
  previewIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: theme.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  previewLine: {
    flexDirection: "row",
    height: 8,
    marginHorizontal: 18,
    borderRadius: 999,
    overflow: "hidden",
    backgroundColor: theme.cardElev,
  },
  previewSegment: { height: 8 },
  previewStats: { flexDirection: "row", padding: 18, gap: 10 },
  previewStat: {
    flex: 1,
    padding: 12,
    borderRadius: 14,
    backgroundColor: theme.bgElev,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.border,
  },
  previewStatLabel: {
    color: theme.textMute,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  previewStatValue: { fontSize: 16, fontWeight: "800", marginTop: 4, fontVariant: ["tabular-nums"] },
  progressRow: {
    flexDirection: "row",
    gap: 7,
    marginBottom: 22,
  },
  progressDot: {
    flex: 1,
    height: 4,
    borderRadius: 999,
    backgroundColor: theme.cardElev,
  },
  stepHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 12,
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  stepKicker: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.5,
    textTransform: "uppercase",
    marginBottom: 4,
  },
  title: {
    color: theme.text,
    fontSize: SCREEN_W < 380 ? 25 : 29,
    lineHeight: SCREEN_W < 380 ? 31 : 35,
    fontWeight: "800",
  },
  body: {
    color: theme.textDim,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "500",
    marginBottom: 16,
  },
  lessonCard: { marginTop: 2 },
  lessonRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  lessonBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border },
  check: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  lessonText: {
    flex: 1,
    color: theme.text,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "700",
  },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 26,
    backgroundColor: "rgba(10,10,15,0.96)",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.border,
  },
  backBtn: {
    minWidth: 96,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.cardElev,
    borderWidth: 1,
    borderColor: theme.border,
  },
  backText: { color: theme.text, fontSize: 14, fontWeight: "800" },
  cta: {
    flex: 1,
    height: 52,
    borderRadius: 16,
    backgroundColor: theme.accent,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  ctaText: {
    color: theme.bg,
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 0.2,
    textTransform: "uppercase",
  },
});
