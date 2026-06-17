import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput } from "react-native";

import { theme } from "@/constants/theme";
import { parseNumberInput } from "@/lib/input";
import { useFinance } from "@/state/finance";

export default function AddBotEntryScreen() {
  const { addBotEntry } = useFinance();
  const [value, setValue] = useState<string>("");

  const submit = () => {
    const v = parseNumberInput(value);
    if (Number.isNaN(v)) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    addBotEntry(Date.now(), v);
    router.back();
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.subtitle}>Log today&apos;s trading or prop account equity. Each entry feeds the chart and simulator.</Text>
        <Text style={styles.label}>Today&apos;s equity</Text>
        <Pressable style={styles.dollarRow} onPress={() => {}}>
          <Text style={styles.dollar}>$</Text>
          <TextInput
            value={value}
            onChangeText={setValue}
            keyboardType="decimal-pad"
            placeholder="12500"
            placeholderTextColor={theme.textMute}
            style={styles.bigInput}
            autoFocus
          />
        </Pressable>
        <Pressable onPress={submit} style={styles.cta}>
          <Text style={styles.ctaText}>Log Entry</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  scroll: { padding: 20 },
  subtitle: { color: theme.textDim, fontSize: 14, marginBottom: 18 },
  label: { color: theme.textMute, fontSize: 11, fontWeight: "600", letterSpacing: 0.4, textTransform: "uppercase", marginBottom: 8 },
  dollarRow: { flexDirection: "row", alignItems: "center", backgroundColor: theme.card, borderRadius: 16, paddingHorizontal: 14, gap: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  dollar: { color: theme.textDim, fontSize: 36, fontWeight: "700" },
  bigInput: { flex: 1, color: theme.text, fontSize: 36, fontWeight: "800", padding: 18, fontVariant: ["tabular-nums"] },
  cta: { backgroundColor: theme.accent, padding: 16, borderRadius: 14, alignItems: "center", marginTop: 28 },
  ctaText: { color: theme.bg, fontWeight: "800", fontSize: 15 },
});
