import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { theme } from "@/constants/theme";
import { parseNumberInput } from "@/lib/input";
import { useFinance } from "@/state/finance";

function defaultDate(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function parseDateTime(dateValue: string, timeValue: string): number | null {
  const dateParts = dateValue.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const timeParts = timeValue.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!dateParts || !timeParts) return null;
  const date = new Date(
    Number(dateParts[1]),
    Number(dateParts[2]) - 1,
    Number(dateParts[3]),
    Number(timeParts[1]),
    Number(timeParts[2]),
    0,
    0
  );
  return Number.isNaN(date.getTime()) ? null : date.getTime();
}

export default function AddWorkBlockScreen() {
  const { addWorkBlock } = useFinance();
  const [title, setTitle] = useState<string>("DoorDash");
  const [date, setDate] = useState<string>(defaultDate());
  const [start, setStart] = useState<string>("18:00");
  const [end, setEnd] = useState<string>("21:00");
  const [earnings, setEarnings] = useState<string>("65");

  const submit = () => {
    const startAt = parseDateTime(date, start);
    const endAt = parseDateTime(date, end);
    const estimatedEarnings = parseNumberInput(earnings);
    if (!title.trim() || startAt === null || endAt === null || endAt <= startAt || Number.isNaN(estimatedEarnings)) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    addWorkBlock({ title: title.trim(), startAt, endAt, estimatedEarnings, source: "manual" });
    router.back();
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>Work Type</Text>
        <TextInput value={title} onChangeText={setTitle} placeholder="DoorDash" placeholderTextColor={theme.textMute} style={styles.input} autoFocus />

        <Text style={styles.label}>Date</Text>
        <TextInput value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" placeholderTextColor={theme.textMute} style={styles.input} />

        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Start</Text>
            <TextInput value={start} onChangeText={setStart} placeholder="18:00" placeholderTextColor={theme.textMute} style={styles.input} />
          </View>
          <View style={{ width: 12 }} />
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>End</Text>
            <TextInput value={end} onChangeText={setEnd} placeholder="21:00" placeholderTextColor={theme.textMute} style={styles.input} />
          </View>
        </View>

        <Text style={styles.label}>Estimated Earnings</Text>
        <View style={styles.dollarRow}>
          <Text style={styles.dollar}>$</Text>
          <TextInput value={earnings} onChangeText={setEarnings} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={theme.textMute} style={styles.bigInput} />
        </View>

        <Pressable onPress={submit} style={styles.cta}>
          <Text style={styles.ctaText}>Add Work Block</Text>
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
  row: { flexDirection: "row" },
  dollarRow: { flexDirection: "row", alignItems: "center", backgroundColor: theme.card, borderRadius: 16, paddingHorizontal: 14, gap: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  dollar: { color: theme.textDim, fontSize: 32, fontWeight: "700" },
  bigInput: { flex: 1, color: theme.text, fontSize: 32, fontWeight: "800", padding: 16, fontVariant: ["tabular-nums"] },
  cta: { backgroundColor: theme.accent, padding: 16, borderRadius: 14, alignItems: "center", marginTop: 28 },
  ctaText: { color: theme.bg, fontWeight: "800", fontSize: 15, letterSpacing: 0.3 },
});
