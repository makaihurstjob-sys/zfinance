import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { billTypeMeta, theme, type BillType } from "@/constants/theme";
import { useFinance } from "@/state/finance";

export default function AddBillScreen() {
  const { addBill } = useFinance();
  const [name, setName] = useState<string>("");
  const [amount, setAmount] = useState<string>("");
  const [day, setDay] = useState<string>(String(new Date().getDate()));
  const [type, setType] = useState<BillType>("bill");

  const submit = () => {
    const a = parseFloat(amount);
    const d = parseInt(day, 10);
    if (!name.trim() || Number.isNaN(a) || Number.isNaN(d) || d < 1 || d > 31) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    addBill({ name: name.trim(), amount: a, dueDay: d, type });
    router.back();
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>Name</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="e.g. Spotify"
          placeholderTextColor={theme.textMute}
          style={styles.input}
          autoFocus
        />

        <Text style={styles.label}>Type</Text>
        <View style={styles.chips}>
          {(Object.keys(billTypeMeta) as BillType[]).map((t) => {
            const m = billTypeMeta[t];
            const active = type === t;
            return (
              <Pressable
                key={t}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setType(t);
                }}
                style={[styles.chip, active && { backgroundColor: m.color, borderColor: m.color }]}
              >
                <Text style={[styles.chipText, active && { color: theme.bg }]}>{m.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Amount</Text>
        <View style={styles.dollarRow}>
          <Text style={styles.dollar}>$</Text>
          <TextInput
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={theme.textMute}
            style={styles.bigInput}
          />
        </View>

        <Text style={styles.label}>Day of month (1–31)</Text>
        <TextInput
          value={day}
          onChangeText={setDay}
          keyboardType="number-pad"
          style={styles.input}
          placeholder="15"
          placeholderTextColor={theme.textMute}
          maxLength={2}
        />

        <Pressable onPress={submit} style={styles.cta}>
          <Text style={styles.ctaText}>Add</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  scroll: { padding: 20 },
  label: { color: theme.textMute, fontSize: 11, fontWeight: "600", letterSpacing: 0.4, textTransform: "uppercase", marginTop: 14, marginBottom: 6 },
  input: { backgroundColor: theme.card, borderRadius: 12, padding: 14, color: theme.text, fontSize: 16, fontWeight: "600", borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: theme.cardElev, borderRadius: 999, borderWidth: 1, borderColor: theme.border },
  chipText: { color: theme.text, fontSize: 12, fontWeight: "700" },
  dollarRow: { flexDirection: "row", alignItems: "center", backgroundColor: theme.card, borderRadius: 16, paddingHorizontal: 14, gap: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  dollar: { color: theme.textDim, fontSize: 32, fontWeight: "700" },
  bigInput: { flex: 1, color: theme.text, fontSize: 32, fontWeight: "800", padding: 16, fontVariant: ["tabular-nums"] },
  cta: { backgroundColor: theme.accent, padding: 16, borderRadius: 14, alignItems: "center", marginTop: 28 },
  ctaText: { color: theme.bg, fontWeight: "800", fontSize: 15 },
});
