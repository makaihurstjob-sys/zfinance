import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Clock3, ExternalLink } from "lucide-react-native";
import React, { useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { categoryMeta, theme } from "@/constants/theme";
import { parseNumberInput } from "@/lib/input";
import { openLinkedApp } from "@/lib/linkedApps";
import { useFinance } from "@/state/finance";
import type { Account } from "@/types/finance";

const DAY = 86400000;

function latestBalanceAt(account: Account) {
  return Math.max(account.createdAt, ...account.snapshots.map((snapshot) => snapshot.timestamp));
}

function balanceAgeDays(account: Account, now: number) {
  return Math.max(0, Math.floor((now - latestBalanceAt(account)) / DAY));
}

function updateAgeLabel(days: number) {
  if (days <= 0) return "Updated today";
  if (days === 1) return "Updated yesterday";
  return `${days}d since update`;
}

export default function QuickUpdateScreen() {
  const { accounts, bulkUpdate, privacyMode } = useFinance();
  const [drafts, setDrafts] = useState<Record<string, string>>(() => {
    const d: Record<string, string> = {};
    for (const a of accounts) d[a.id] = privacyMode ? "" : String(a.currentBalance);
    return d;
  });
  const now = Date.now();
  const orderedAccounts = useMemo(
    () =>
      [...accounts].sort((a, b) => {
        const aDays = balanceAgeDays(a, now);
        const bDays = balanceAgeDays(b, now);
        const aNeedsUpdate = aDays >= 3;
        const bNeedsUpdate = bDays >= 3;
        if (aNeedsUpdate !== bNeedsUpdate) return aNeedsUpdate ? -1 : 1;
        return bDays - aDays;
      }),
    [accounts, now]
  );

  const submit = () => {
    const updates: Record<string, number> = {};
    for (const id of Object.keys(drafts)) {
      const v = parseNumberInput(drafts[id]);
      if (!Number.isNaN(v)) updates[id] = v;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    bulkUpdate(updates);
    router.back();
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={Platform.OS === "ios" ? 18 : 0}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
        automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
      >
        <Text style={styles.subtitle}>Log a fresh balance for any account. Empty rows are skipped.</Text>
        {orderedAccounts.map((a) => {
          const meta = categoryMeta[a.category];
          const ageDays = balanceAgeDays(a, now);
          const stale = ageDays >= 3;
          const veryStale = ageDays >= 7;
          return (
            <View key={a.id} style={styles.row}>
              <View style={[styles.dot, { backgroundColor: meta.color }]} />
              <View style={{ flex: 1 }}>
                <View style={styles.nameRow}>
                  <Text style={styles.name} numberOfLines={1}>{a.name}</Text>
                  {stale && (
                    <View style={[styles.stalePill, veryStale && styles.stalePillHot]}>
                      <Clock3 color={veryStale ? theme.warning : theme.textDim} size={12} strokeWidth={2.4} />
                      <Text style={[styles.staleText, veryStale && styles.staleTextHot]}>{veryStale ? "Update now" : "Due"}</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.cat}>{a.linkedApp ? a.linkedApp.name : meta.label} - {updateAgeLabel(ageDays)}</Text>
              </View>
              {a.linkedApp && (
                <Pressable
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    openLinkedApp(a.linkedApp).catch(() => {});
                  }}
                  style={styles.openBtn}
                >
                  <ExternalLink color={theme.accent} size={16} strokeWidth={2.5} />
                </Pressable>
              )}
              <Text style={styles.dollar}>$</Text>
              <TextInput
                value={drafts[a.id] ?? ""}
                onChangeText={(v) => setDrafts((s) => ({ ...s, [a.id]: v }))}
                keyboardType="decimal-pad"
                style={styles.input}
                placeholder="0"
                placeholderTextColor={theme.textMute}
              />
            </View>
          );
        })}
        <Pressable onPress={submit} style={styles.cta}>
          <Text style={styles.ctaText}>Log Balances</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  scroll: { padding: 18, paddingBottom: 160 },
  subtitle: { color: theme.textDim, fontSize: 13, marginBottom: 16 },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 12, gap: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border },
  dot: { width: 8, height: 8, borderRadius: 4 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  name: { color: theme.text, fontSize: 14, fontWeight: "600", flexShrink: 1 },
  cat: { color: theme.textMute, fontSize: 11, marginTop: 2 },
  stalePill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 999, backgroundColor: theme.cardElev, borderWidth: 1, borderColor: theme.border },
  stalePillHot: { backgroundColor: "rgba(255,201,107,0.12)", borderColor: "rgba(255,201,107,0.32)" },
  staleText: { color: theme.textDim, fontSize: 10, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.2 },
  staleTextHot: { color: theme.warning },
  openBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: theme.accentSoft, borderWidth: 1, borderColor: theme.accentDim, alignItems: "center", justifyContent: "center" },
  dollar: { color: theme.textDim, fontSize: 16, fontWeight: "700" },
  input: { width: 110, color: theme.text, fontSize: 16, fontWeight: "700", padding: 8, backgroundColor: theme.card, borderRadius: 10, textAlign: "right", fontVariant: ["tabular-nums"] },
  cta: { backgroundColor: theme.accent, padding: 16, borderRadius: 14, alignItems: "center", marginTop: 24 },
  ctaText: { color: theme.bg, fontWeight: "800", fontSize: 15 },
});
