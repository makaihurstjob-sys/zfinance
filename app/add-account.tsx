import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { CalendarDays } from "lucide-react-native";
import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { DatePickerModal } from "@/components/DatePickerModal";
import { LUCIDFLEX_SIZES, getLucidFlexRule } from "@/constants/propFirm";
import { categoryMeta, theme, type AccountCategory } from "@/constants/theme";
import { parseNumberInput, parseOptionalNumberInput } from "@/lib/input";
import { LINKED_APP_PRESETS, makeLinkedApp } from "@/lib/linkedApps";
import { useFinance } from "@/state/finance";
import type { PropFirmAccountSize, TradingAccountKind } from "@/types/finance";

const ORDER: AccountCategory[] = ["cash", "savings", "investments", "assets", "bot", "credit"];

function monthLabel(value: string): string {
  if (!value) return "";
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

export default function AddAccountScreen() {
  const { addAccount } = useFinance();
  const [name, setName] = useState<string>("");
  const [category, setCategory] = useState<AccountCategory>("cash");
  const [balance, setBalance] = useState<string>("");
  const [apr, setApr] = useState<string>("22");
  const [limit, setLimit] = useState<string>("");
  const [statementBalance, setStatementBalance] = useState<string>("");
  const [minimumPaymentAmount, setMinimumPaymentAmount] = useState<string>("");
  const [introAprEnabled, setIntroAprEnabled] = useState<boolean>(false);
  const [introAprBalance, setIntroAprBalance] = useState<string>("");
  const [introAprBalanceTouched, setIntroAprBalanceTouched] = useState<boolean>(false);
  const [introAprEndDate, setIntroAprEndDate] = useState<string>("");
  const [statementDate, setStatementDate] = useState<string>("");
  const [minimumPaymentDate, setMinimumPaymentDate] = useState<string>("");
  const [linkedName, setLinkedName] = useState<string>("");
  const [linkedAppUrl, setLinkedAppUrl] = useState<string>("");
  const [linkedWebUrl, setLinkedWebUrl] = useState<string>("");
  const [tradingKind, setTradingKind] = useState<TradingAccountKind>("manual");
  const [propSize, setPropSize] = useState<PropFirmAccountSize>(50000);
  const [propCount, setPropCount] = useState<string>("1");
  const [cycleProfit, setCycleProfit] = useState<string>("");
  const [profitDays, setProfitDays] = useState<string>("0");
  const [payoutsTaken, setPayoutsTaken] = useState<string>("0");
  const [datePicker, setDatePicker] = useState<"promo" | "statement" | "payment" | null>(null);

  const handleBalanceChange = (value: string) => {
    setBalance(value);
    if (category === "credit" && introAprEnabled && !introAprBalanceTouched) {
      setIntroAprBalance(value);
    }
  };

  const toggleIntroApr = () => {
    setIntroAprEnabled((value) => {
      const next = !value;
      if (next && !introAprBalanceTouched && !introAprBalance.trim()) {
        setIntroAprBalance(balance);
      }
      return next;
    });
  };

  const submit = () => {
    const accountCount = Math.max(1, Math.floor(parseNumberInput(propCount, 1)));
    const defaultPropEquity = propSize * accountCount;
    const b = parseNumberInput(balance || (category === "bot" && tradingKind === "lucidflex-funded" ? String(defaultPropEquity) : ""));
    if (!name.trim() || Number.isNaN(b)) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    addAccount({
      name: name.trim(),
      category,
      balance: b,
      apr: category === "credit" ? parseNumberInput(apr, 22) : undefined,
      creditLimit: category === "credit" ? parseOptionalNumberInput(limit) : undefined,
      statementBalance: category === "credit" ? parseOptionalNumberInput(statementBalance) : undefined,
      minimumPaymentAmount: category === "credit" ? parseOptionalNumberInput(minimumPaymentAmount) : undefined,
      introAprBalance: category === "credit" && introAprEnabled ? parseOptionalNumberInput(introAprBalance) ?? b : undefined,
      introAprEndDate: category === "credit" && introAprEnabled ? introAprEndDate.trim() || undefined : undefined,
      statementDate: category === "credit" ? statementDate.trim() || undefined : undefined,
      minimumPaymentDate: category === "credit" ? minimumPaymentDate.trim() || undefined : undefined,
      tradingAccountKind: category === "bot" ? tradingKind : undefined,
      propFirm:
        category === "bot" && tradingKind === "lucidflex-funded"
          ? {
              firmName: "Lucid Trading",
              programName: "LucidFlex Funded Account",
              accountSize: propSize,
              accountCount,
              currentCycleProfit: parseOptionalNumberInput(cycleProfit),
              profitableDaysComplete: Math.max(0, Math.floor(parseNumberInput(profitDays, 0))),
              payoutsTaken: Math.max(0, Math.floor(parseNumberInput(payoutsTaken, 0))),
            }
          : undefined,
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
          placeholder={category === "assets" ? "e.g. Gift cards" : category === "bot" ? "e.g. Funded account" : "e.g. Chase Checking"}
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
                  if (c === "bot") setTradingKind("lucidflex-funded");
                }}
                style={[styles.chip, active && { backgroundColor: m.color, borderColor: m.color }]}
              >
                <Text style={[styles.chipText, active && { color: theme.bg }]}>{m.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {category === "bot" && (
          <View>
            <Text style={styles.label}>Trading Setup</Text>
            <View style={styles.chips}>
              {[
                { label: "Funded Prop", value: "lucidflex-funded" as const },
                { label: "Manual Equity", value: "manual" as const },
              ].map((item) => {
                const active = tradingKind === item.value;
                return (
                  <Pressable
                    key={item.value}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setTradingKind(item.value);
                    }}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{item.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {category === "bot" && tradingKind === "lucidflex-funded" && (
          <View style={styles.propPanel}>
            <Text style={styles.panelTitle}>LucidFlex Funded</Text>
            <Text style={styles.helper}>Uses no DLL, no funded consistency rule, 90% payout split, and 5 payouts before live.</Text>
            <View style={styles.chips}>
              {LUCIDFLEX_SIZES.map((size) => {
                const rule = getLucidFlexRule(size);
                const active = propSize === size;
                return (
                  <Pressable
                    key={size}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setPropSize(size);
                    }}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{rule.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.ruleGrid}>
              <View style={styles.ruleBox}>
                <Text style={styles.ruleLabel}>Max Loss</Text>
                <Text style={styles.ruleValue}>${getLucidFlexRule(propSize).maxLossLimit.toLocaleString()}</Text>
              </View>
              <View style={styles.ruleBox}>
                <Text style={styles.ruleLabel}>Max Size</Text>
                <Text style={styles.ruleValue}>{getLucidFlexRule(propSize).maxSize}</Text>
              </View>
              <View style={styles.ruleBox}>
                <Text style={styles.ruleLabel}>Profit Days</Text>
                <Text style={styles.ruleValue}>
                  {getLucidFlexRule(propSize).minProfitDays} of ${getLucidFlexRule(propSize).minDailyProfit}
                </Text>
              </View>
              <View style={styles.ruleBox}>
                <Text style={styles.ruleLabel}>Max Payout</Text>
                <Text style={styles.ruleValue}>${getLucidFlexRule(propSize).maxPayout.toLocaleString()}</Text>
              </View>
            </View>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Accounts Bought</Text>
                <TextInput
                  value={propCount}
                  onChangeText={setPropCount}
                  keyboardType="number-pad"
                  style={styles.input}
                  placeholder="1"
                  placeholderTextColor={theme.textMute}
                />
              </View>
              <View style={{ width: 12 }} />
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Payouts Taken</Text>
                <TextInput
                  value={payoutsTaken}
                  onChangeText={setPayoutsTaken}
                  keyboardType="number-pad"
                  style={styles.input}
                  placeholder="0"
                  placeholderTextColor={theme.textMute}
                />
              </View>
            </View>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Cycle Profit</Text>
                <TextInput
                  value={cycleProfit}
                  onChangeText={setCycleProfit}
                  keyboardType="decimal-pad"
                  style={styles.input}
                  placeholder="0"
                  placeholderTextColor={theme.textMute}
                />
              </View>
              <View style={{ width: 12 }} />
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Profit Days Done</Text>
                <TextInput
                  value={profitDays}
                  onChangeText={setProfitDays}
                  keyboardType="number-pad"
                  style={styles.input}
                  placeholder="0"
                  placeholderTextColor={theme.textMute}
                />
              </View>
            </View>
          </View>
        )}

        <Text style={styles.label}>
          {category === "credit"
            ? "Current Balance Owed"
            : category === "assets"
              ? "Estimated Value"
              : category === "bot" && tradingKind === "lucidflex-funded"
                ? "Current Equity"
                : "Current Balance"}
        </Text>
        <View style={styles.dollarRow}>
          <Text style={styles.dollar}>$</Text>
          <TextInput
            value={balance}
            onChangeText={handleBalanceChange}
            keyboardType="decimal-pad"
            placeholder={category === "bot" && tradingKind === "lucidflex-funded" ? String(propSize * Math.max(1, Math.floor(parseNumberInput(propCount, 1)))) : "0"}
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
            <Text style={styles.label}>Minimum Payment</Text>
            <View style={styles.statementRow}>
              <Text style={styles.statementDollar}>$</Text>
              <TextInput
                value={minimumPaymentAmount}
                onChangeText={setMinimumPaymentAmount}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={theme.textMute}
                style={styles.statementInput}
              />
            </View>
            <View style={styles.toggleRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.toggleTitle}>Intro APR Promo</Text>
                <Text style={styles.helper}>Defaults to the card balance, then keeps that amount out of high-interest payoff priority until the promo month ends.</Text>
              </View>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  toggleIntroApr();
                }}
                style={[styles.switchTrack, introAprEnabled && styles.switchTrackActive]}
              >
                <View style={[styles.switchThumb, introAprEnabled && styles.switchThumbActive]} />
              </Pressable>
            </View>
            {introAprEnabled && (
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Promo Balance</Text>
                  <View style={styles.statementRow}>
                    <Text style={styles.statementDollar}>$</Text>
                    <TextInput
                      value={introAprBalance}
                      onChangeText={(value) => {
                        setIntroAprBalanceTouched(true);
                        setIntroAprBalance(value);
                      }}
                      keyboardType="decimal-pad"
                      placeholder={balance || "0"}
                      placeholderTextColor={theme.textMute}
                      style={styles.statementInput}
                    />
                  </View>
                </View>
                <View style={{ width: 12 }} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Promo Ends</Text>
                  <DateButton value={introAprEndDate} displayValue={monthLabel(introAprEndDate)} placeholder="Pick month" onPress={() => setDatePicker("promo")} />
                </View>
              </View>
            )}
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Statement Date</Text>
                <DateButton value={statementDate} placeholder="Pick date" onPress={() => setDatePicker("statement")} />
              </View>
              <View style={{ width: 12 }} />
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Payment Due Date</Text>
                <DateButton value={minimumPaymentDate} placeholder="Pick date" onPress={() => setDatePicker("payment")} />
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
      <DatePickerModal
        visible={datePicker !== null}
        title={datePicker === "payment" ? "Payment Due Date" : datePicker === "promo" ? "Promo End Month" : "Statement Date"}
        value={datePicker === "payment" ? minimumPaymentDate : datePicker === "promo" ? introAprEndDate : statementDate}
        onClose={() => setDatePicker(null)}
        onSelect={(value) => {
          if (datePicker === "payment") setMinimumPaymentDate(value);
          else if (datePicker === "promo") setIntroAprEndDate(value);
          else setStatementDate(value);
        }}
      />
    </KeyboardAvoidingView>
  );
}

function DateButton({ value, displayValue, placeholder, onPress }: { value: string; displayValue?: string; placeholder: string; onPress: () => void }) {
  return (
    <Pressable style={styles.dateButton} onPress={onPress}>
      <Text style={[styles.dateButtonText, !value && styles.dateButtonPlaceholder]}>{displayValue || value || placeholder}</Text>
      <CalendarDays color={theme.accent} size={17} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  scroll: { padding: 20, gap: 4 },
  label: { color: theme.textMute, fontSize: 11, fontWeight: "600", letterSpacing: 0.4, textTransform: "uppercase", marginTop: 14, marginBottom: 6 },
  input: { backgroundColor: theme.card, borderRadius: 12, padding: 14, color: theme.text, fontSize: 16, fontWeight: "600", borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  dateButton: { minHeight: 50, backgroundColor: theme.card, borderRadius: 12, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  dateButtonText: { color: theme.text, fontSize: 15, fontWeight: "800" },
  dateButtonPlaceholder: { color: theme.textMute, fontWeight: "600" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: theme.cardElev, borderRadius: 999, borderWidth: 1, borderColor: theme.border },
  chipText: { color: theme.text, fontSize: 12, fontWeight: "700" },
  chipActive: { backgroundColor: theme.accent, borderColor: theme.accent },
  chipTextActive: { color: theme.bg },
  helper: { color: theme.textDim, fontSize: 12, lineHeight: 17, marginBottom: 8 },
  propPanel: { backgroundColor: theme.card, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border, padding: 14, marginTop: 14 },
  panelTitle: { color: theme.text, fontSize: 16, fontWeight: "800", marginBottom: 4 },
  ruleGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  ruleBox: { width: "48%", backgroundColor: theme.bgElev, borderRadius: 12, padding: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  ruleLabel: { color: theme.textMute, fontSize: 10, fontWeight: "700", letterSpacing: 0.4, textTransform: "uppercase" },
  ruleValue: { color: theme.text, fontSize: 12, fontWeight: "800", marginTop: 5 },
  dollarRow: { flexDirection: "row", alignItems: "center", backgroundColor: theme.card, borderRadius: 16, paddingHorizontal: 14, gap: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  dollar: { color: theme.textDim, fontSize: 32, fontWeight: "700" },
  bigInput: { flex: 1, color: theme.text, fontSize: 32, fontWeight: "800", padding: 16, fontVariant: ["tabular-nums"] },
  statementRow: { flexDirection: "row", alignItems: "center", backgroundColor: theme.card, borderRadius: 12, paddingHorizontal: 14, gap: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  statementDollar: { color: theme.textDim, fontSize: 22, fontWeight: "700" },
  statementInput: { flex: 1, color: theme.text, fontSize: 20, fontWeight: "800", paddingVertical: 12, fontVariant: ["tabular-nums"] },
  row: { flexDirection: "row" },
  toggleRow: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: theme.card, borderRadius: 14, padding: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border, marginTop: 14 },
  toggleTitle: { color: theme.text, fontSize: 14, fontWeight: "800" },
  switchTrack: { width: 48, height: 28, borderRadius: 14, padding: 3, backgroundColor: theme.cardElev, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  switchTrackActive: { backgroundColor: theme.accent, borderColor: theme.accent },
  switchThumb: { width: 22, height: 22, borderRadius: 11, backgroundColor: theme.textMute },
  switchThumbActive: { transform: [{ translateX: 20 }], backgroundColor: theme.bg },
  cta: { backgroundColor: theme.accent, padding: 16, borderRadius: 14, alignItems: "center", marginTop: 24 },
  ctaText: { color: theme.bg, fontWeight: "800", fontSize: 15, letterSpacing: 0.3 },
});
