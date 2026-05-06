import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { ExternalLink } from "lucide-react-native";
import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { categoryMeta, theme } from "@/constants/theme";
import { openLinkedApp } from "@/lib/linkedApps";
import { useFinance } from "@/state/finance";

export default function QuickUpdateScreen() {
  const { accounts, bulkUpdate, privacyMode } = useFinance();
  const [drafts, setDrafts] = useState<Record<string, string>>(() => {
    const d: Record<string, string> = {};
    for (const a of accounts) d[a.id] = privacyMode ? "" : String(a.currentBalance);
    return d;
  });

  const submit = () => {
    const updates: Record<string, number> = {};
    for (const id of Object.keys(drafts)) {
      const v = parseFloat(drafts[id]);
      if (!Number.isNaN(v)) updates[id] = v;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    bulkUpdate(updates);
    router.back();
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.subtitle}>Log a fresh balance for any account. Empty rows are skipped.</Text>
        {accounts.map((a) => {
          const meta = categoryMeta[a.category];
          return (
            <View key={a.id} style={styles.row}>
              <View style={[styles.dot, { backgroundColor: meta.color }]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{a.name}</Text>
                <Text style={styles.cat}>{a.linkedApp ? a.linkedApp.name : meta.label}</Text>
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
  scroll: { padding: 18 },
  subtitle: { color: theme.textDim, fontSize: 13, marginBottom: 16 },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 12, gap: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border },
  dot: { width: 8, height: 8, borderRadius: 4 },
  name: { color: theme.text, fontSize: 14, fontWeight: "600" },
  cat: { color: theme.textMute, fontSize: 11, marginTop: 2 },
  openBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: theme.accentSoft, borderWidth: 1, borderColor: theme.accentDim, alignItems: "center", justifyContent: "center" },
  dollar: { color: theme.textDim, fontSize: 16, fontWeight: "700" },
  input: { width: 110, color: theme.text, fontSize: 16, fontWeight: "700", padding: 8, backgroundColor: theme.card, borderRadius: 10, textAlign: "right", fontVariant: ["tabular-nums"] },
  cta: { backgroundColor: theme.accent, padding: 16, borderRadius: 14, alignItems: "center", marginTop: 24 },
  ctaText: { color: theme.bg, fontWeight: "800", fontSize: 15 },
});
