import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { theme } from "@/constants/theme";
import { parseNumberInput } from "@/lib/input";
import { useFinance } from "@/state/finance";

function parseDate(value: string): number | undefined {
  const raw = value.trim();
  if (!raw) return undefined;
  const parts = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!parts) return undefined;
  const date = new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]), 12, 0, 0, 0);
  return Number.isNaN(date.getTime()) ? undefined : date.getTime();
}

export default function AddReceivableScreen() {
  const { addReceivable } = useFinance();
  const [person, setPerson] = useState<string>("");
  const [amount, setAmount] = useState<string>("");
  const [amountPaid, setAmountPaid] = useState<string>("");
  const [dueDate, setDueDate] = useState<string>("");
  const [contactPhone, setContactPhone] = useState<string>("");
  const [note, setNote] = useState<string>("");

  const submit = () => {
    const value = parseNumberInput(amount);
    if (!person.trim() || Number.isNaN(value) || value <= 0) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    addReceivable({
      person: person.trim(),
      amount: value,
      amountPaid: parseNumberInput(amountPaid, 0),
      dueAt: parseDate(dueDate),
      contactPhone: contactPhone.trim() || undefined,
      note: note.trim() || undefined,
    });
    router.back();
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>Person</Text>
        <TextInput value={person} onChangeText={setPerson} placeholder="e.g. Jordan" placeholderTextColor={theme.textMute} style={styles.input} autoFocus />

        <Text style={styles.label}>Amount Owed</Text>
        <View style={styles.dollarRow}>
          <Text style={styles.dollar}>$</Text>
          <TextInput value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={theme.textMute} style={styles.bigInput} />
        </View>

        <Text style={styles.label}>Already Paid</Text>
        <View style={styles.smallDollarRow}>
          <Text style={styles.smallDollar}>$</Text>
          <TextInput value={amountPaid} onChangeText={setAmountPaid} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={theme.textMute} style={styles.smallMoneyInput} />
        </View>

        <Text style={styles.label}>Due Date</Text>
        <TextInput value={dueDate} onChangeText={setDueDate} placeholder="YYYY-MM-DD, optional" placeholderTextColor={theme.textMute} style={styles.input} />

        <Text style={styles.label}>Text / iMessage Number</Text>
        <TextInput
          value={contactPhone}
          onChangeText={setContactPhone}
          keyboardType="phone-pad"
          placeholder="Optional for prefilled reminders"
          placeholderTextColor={theme.textMute}
          style={styles.input}
        />

        <Text style={styles.label}>Note</Text>
        <TextInput value={note} onChangeText={setNote} placeholder="What was it for?" placeholderTextColor={theme.textMute} style={[styles.input, styles.note]} multiline />

        <Pressable onPress={submit} style={styles.cta}>
          <Text style={styles.ctaText}>Add Money Owed</Text>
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
  note: { minHeight: 86, textAlignVertical: "top" },
  dollarRow: { flexDirection: "row", alignItems: "center", backgroundColor: theme.card, borderRadius: 16, paddingHorizontal: 14, gap: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  dollar: { color: theme.textDim, fontSize: 32, fontWeight: "700" },
  bigInput: { flex: 1, color: theme.text, fontSize: 32, fontWeight: "800", padding: 16, fontVariant: ["tabular-nums"] },
  smallDollarRow: { flexDirection: "row", alignItems: "center", backgroundColor: theme.card, borderRadius: 12, paddingHorizontal: 14, gap: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  smallDollar: { color: theme.textDim, fontSize: 22, fontWeight: "700" },
  smallMoneyInput: { flex: 1, color: theme.text, fontSize: 20, fontWeight: "800", paddingVertical: 12, fontVariant: ["tabular-nums"] },
  cta: { backgroundColor: theme.accent, padding: 16, borderRadius: 14, alignItems: "center", marginTop: 28 },
  ctaText: { color: theme.bg, fontWeight: "800", fontSize: 15, letterSpacing: 0.3 },
});
