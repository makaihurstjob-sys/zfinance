import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { categoryMeta, theme, type AccountCategory } from "@/constants/theme";
import { LINKED_APP_PRESETS, makeLinkedApp } from "@/lib/linkedApps";
import { useFinance } from "@/state/finance";

const ORDER: AccountCategory[] = ["cash", "savings", "investments", "bot", "credit"];

export default function AddAccountScreen() {
  const { addAccount } = useFinance();
  const [name, setName] = useState<string>("");
  const [category, setCategory] = useState<AccountCategory>("cash");
  const [balance, setBalance] = useState<string>("");
  const [apr, setApr] = useState<string>("22");
  const [limit, setLimit] = useState<string>("");
  const [statementBalance, setStatementBalance] = useState<string>("");
  const [statementDate, setStatementDate] = useState<string>("");
  const [minimumPaymentDate, setMinimumPaymentDate] = useState<string>("");
  const [linkedName, setLinkedName] = useState<string>("");
  const [linkedAppUrl, setLinkedAppUrl] = useState<string>("");
  const [linkedWebUrl, setLinkedWebUrl] = useState<string>("");

  const submit = () => {
    const b = parseFloat(balance);
    if (!name.trim() || Number.isNaN(b)) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    addAccount({
      name: name.trim(),
      category,
      balance: b,
      apr: category === "credit" ? parseFloat(apr) || 22 : undefined,
      creditLimit: category === "credit" ? parseFloat(limit) || undefined : undefined,
      statementBalance: category === "credit" ? parseFloat(statementBalance) || undefined : undefined,
      statementDate: category === "credit" ? statementDate.trim() || undefined : undefined,
      minimumPaymentDate: category === "credit" ? minimumPaymentDate.trim() || undefined : undefined,
      linkedApp: makeLinkedApp(linkedName, linkedAppUrl, linkedWebUrl),
    });
    router.back();
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>Name</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="e.g. Chase Checking"
          placeholderTextColor={theme.textMute}
          style={styles.input}
          autoFocus
        />

        <Text style={styles.label}>Category</Text>
        <View style={styles.chips}>
          {ORDER.map((c) => {
            const m = categoryMeta[c];
            const active = category === c;
            return (
              <Pressable
                key={c}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setCategory(c);
                }}
                style={[styles.chip, active && { backgroundColor: m.color, borderColor: m.color }]}
              >
                <Text style={[styles.chipText, active && { color: theme.bg }]}>{m.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>{category === "credit" ? "Current Balance Owed" : "Current Balance"}</Text>
        <View style={styles.dollarRow}>
          <Text style={styles.dollar}>$</Text>
          <TextInput
            value={balance}
            onChangeText={setBalance}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={theme.textMute}
            style={styles.bigInput}
          />
        </View>

        {category === "credit" && (
          <View>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>APR %</Text>
                <TextInput
                  value={apr}
                  onChangeText={setApr}
                  keyboardType="decimal-pad"
                  style={styles.input}
                  placeholder="22.99"
                  placeholderTextColor={theme.textMute}
                />
              </View>
              <View style={{ width: 12 }} />
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Credit Limit</Text>
                <TextInput
                  value={limit}
                  onChangeText={setLimit}
                  keyboardType="decimal-pad"
                  style={styles.input}
                  placeholder="10000"
                  placeholderTextColor={theme.textMute}
                />
              </View>
            </View>
            <Text style={styles.label}>Statement Balance</Text>
            <View style={styles.statementRow}>
              <Text style={styles.statementDollar}>$</Text>
              <TextInput
                value={statementBalance}
                onChangeText={setStatementBalance}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={theme.textMute}
                style={styles.statementInput}
              />
            </View>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Statement Date</Text>
                <TextInput
                  value={statementDate}
                  onChangeText={setStatementDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={theme.textMute}
                  style={styles.input}
                />
              </View>
              <View style={{ width: 12 }} />
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Payment Due Date</Text>
                <TextInput
                  value={minimumPaymentDate}
                  onChangeText={setMinimumPaymentDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={theme.textMute}
                  style={styles.input}
                />
              </View>
            </View>
          </View>
        )}

        <Text style={styles.label}>Open App Shortcut</Text>
        <Text style={styles.helper}>Optional. Use an app deep link like robinhood://. Website fallback is only used if the app link cannot open.</Text>
        <View style={styles.chips}>
          {LINKED_APP_PRESETS.map((preset) => {
            const active = linkedName === preset.name && linkedAppUrl === preset.appUrl;
            return (
              <Pressable
                key={preset.name}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setLinkedName(preset.name);
                  setLinkedAppUrl(preset.appUrl ?? "");
                  setLinkedWebUrl(preset.webUrl ?? "");
                }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{preset.name}</Text>
              </Pressable>
            );
          })}
        </View>
        <TextInput
          value={linkedName}
          onChangeText={setLinkedName}
          placeholder="App name, e.g. PayPal"
          placeholderTextColor={theme.textMute}
          style={[styles.input, { marginTop: 8 }]}
        />
        <TextInput
          value={linkedAppUrl}
          onChangeText={setLinkedAppUrl}
          autoCapitalize="none"
          keyboardType="url"
          placeholder="App deep link, e.g. robinhood://"
          placeholderTextColor={theme.textMute}
          style={[styles.input, { marginTop: 8 }]}
        />
        <TextInput
          value={linkedWebUrl}
          onChangeText={setLinkedWebUrl}
          autoCapitalize="none"
          keyboardType="url"
          placeholder="Fallback website, optional"
          placeholderTextColor={theme.textMute}
          style={[styles.input, { marginTop: 8 }]}
        />

        <Pressable onPress={submit} style={styles.cta}>
          <Text style={styles.ctaText}>Add Account</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  scroll: { padding: 20, gap: 4 },
  label: { color: theme.textMute, fontSize: 11, fontWeight: "600", letterSpacing: 0.4, textTransform: "uppercase", marginTop: 14, marginBottom: 6 },
  input: { backgroundColor: theme.card, borderRadius: 12, padding: 14, color: theme.text, fontSize: 16, fontWeight: "600", borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: theme.cardElev, borderRadius: 999, borderWidth: 1, borderColor: theme.border },
  chipText: { color: theme.text, fontSize: 12, fontWeight: "700" },
  chipActive: { backgroundColor: theme.accent, borderColor: theme.accent },
  chipTextActive: { color: theme.bg },
  helper: { color: theme.textDim, fontSize: 12, lineHeight: 17, marginBottom: 8 },
  dollarRow: { flexDirection: "row", alignItems: "center", backgroundColor: theme.card, borderRadius: 16, paddingHorizontal: 14, gap: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  dollar: { color: theme.textDim, fontSize: 32, fontWeight: "700" },
  bigInput: { flex: 1, color: theme.text, fontSize: 32, fontWeight: "800", padding: 16, fontVariant: ["tabular-nums"] },
  statementRow: { flexDirection: "row", alignItems: "center", backgroundColor: theme.card, borderRadius: 12, paddingHorizontal: 14, gap: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  statementDollar: { color: theme.textDim, fontSize: 22, fontWeight: "700" },
  statementInput: { flex: 1, color: theme.text, fontSize: 20, fontWeight: "800", paddingVertical: 12, fontVariant: ["tabular-nums"] },
  row: { flexDirection: "row" },
  cta: { backgroundColor: theme.accent, padding: 16, borderRadius: 14, alignItems: "center", marginTop: 24 },
  ctaText: { color: theme.bg, fontWeight: "800", fontSize: 15, letterSpacing: 0.3 },
});
