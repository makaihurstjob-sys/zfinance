import { router, Stack, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { Pencil, Trash2 } from "lucide-react-native";
import React, { useMemo, useState } from "react";
import { Alert, Dimensions, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { AreaChart } from "@/components/AreaChart";
import { Card } from "@/components/Card";
import { categoryMeta, theme } from "@/constants/theme";
import { formatCurrency, formatRelative } from "@/lib/format";
import { useAccount, useFinance } from "@/state/finance";

const { width: SCREEN_W } = Dimensions.get("window");
const CHART_W = SCREEN_W - 36;

export default function AccountDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const account = useAccount(id);
  const { updateBalance, deleteAccount } = useFinance();
  const [editing, setEditing] = useState<boolean>(false);
  const [draft, setDraft] = useState<string>(account ? String(account.currentBalance) : "");

  const meta = account ? categoryMeta[account.category] : undefined;
  const points = useMemo(
    () => (account ? account.snapshots.map((s) => ({ x: s.timestamp, y: s.balance })) : []),
    [account]
  );

  if (!account || !meta) {
    return (
      <View style={styles.empty}>
        <Stack.Screen options={{ title: "Account" }} />
        <Text style={styles.emptyText}>Account not found.</Text>
      </View>
    );
  }

  const isCredit = account.category === "credit";
  const first = account.snapshots[0]?.balance ?? account.currentBalance;
  const last = account.currentBalance;
  const delta = last - first;
  const stroke = isCredit
    ? delta <= 0
      ? theme.positive
      : theme.negative
    : delta >= 0
      ? theme.positive
      : theme.negative;

  const submit = () => {
    const v = parseFloat(draft);
    if (Number.isNaN(v)) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    updateBalance(account.id, v);
    setEditing(false);
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <Stack.Screen
        options={{
          title: account.name,
          headerRight: () => (
            <Pressable
              onPress={() =>
                Alert.alert("Delete account", "This removes all snapshots. Cannot be undone.", [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "Delete",
                    style: "destructive",
                    onPress: () => {
                      deleteAccount(account.id);
                      router.back();
                    },
                  },
                ])
              }
              hitSlop={10}
            >
              <Trash2 color={theme.negative} size={18} />
            </Pressable>
          ),
        }}
      />
      <View style={styles.headerCard}>
        <View style={[styles.dot, { backgroundColor: meta.color }]} />
        <Text style={styles.cat}>{meta.label}</Text>
      </View>

      <Text style={styles.label}>Current Balance</Text>
      {!editing ? (
        <Pressable
          onPress={() => {
            setDraft(String(account.currentBalance));
            setEditing(true);
          }}
          style={styles.bigRow}
        >
          <Text style={[styles.bigNumber, isCredit && { color: theme.negative }]}>
            {isCredit ? "−" : ""}
            {formatCurrency(account.currentBalance)}
          </Text>
          <Pencil color={theme.textMute} size={18} />
        </Pressable>
      ) : (
        <View style={styles.bigRow}>
          <View style={styles.editRow}>
            <Text style={styles.dollar}>$</Text>
            <TextInput
              autoFocus
              value={draft}
              onChangeText={setDraft}
              keyboardType="decimal-pad"
              style={styles.input}
              onSubmitEditing={submit}
            />
          </View>
          <Pressable onPress={submit} style={styles.saveBtn}>
            <Text style={styles.saveText}>Log</Text>
          </Pressable>
        </View>
      )}
      <Text style={[styles.delta, { color: stroke }]}>
        {formatCurrency(delta, { sign: true })} since first snapshot
      </Text>

      <View style={styles.chartWrap}>
        <AreaChart
          data={points}
          width={CHART_W}
          height={170}
          strokeColor={stroke}
          fillFrom={`${stroke}55`}
          fillTo="rgba(0,0,0,0)"
        />
      </View>

      {isCredit && account.creditLimit && (
        <Card>
          <Text style={styles.cardLabel}>Utilization</Text>
          <Text style={styles.cardValue}>
            {((account.currentBalance / account.creditLimit) * 100).toFixed(1)}%
          </Text>
          <View style={styles.utilBar}>
            <View
              style={[
                styles.utilFill,
                {
                  width: `${Math.min(100, (account.currentBalance / account.creditLimit) * 100)}%`,
                  backgroundColor:
                    account.currentBalance / account.creditLimit > 0.7 ? theme.negative : theme.warning,
                },
              ]}
            />
          </View>
          <Text style={styles.cardSub}>
            ${account.currentBalance.toFixed(0)} of ${account.creditLimit.toFixed(0)} · {account.apr ?? "??"}% APR
          </Text>
        </Card>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>History</Text>
        <Card padded={false}>
          {[...account.snapshots].reverse().map((s, idx, arr) => {
            const prev = arr[idx + 1];
            const d = prev ? s.balance - prev.balance : 0;
            return (
              <View key={s.id} style={[styles.logRow, idx !== arr.length - 1 && styles.logBorder]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.logDate}>{new Date(s.timestamp).toLocaleDateString()}</Text>
                  <Text style={styles.logRel}>{formatRelative(s.timestamp)}</Text>
                </View>
                <Text style={styles.logValue}>{formatCurrency(s.balance)}</Text>
                {prev && (
                  <Text style={[styles.logDelta, { color: d >= 0 ? theme.positive : theme.negative }]}>
                    {formatCurrency(d, { sign: true, compact: true })}
                  </Text>
                )}
              </View>
            );
          })}
        </Card>
      </View>
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  scroll: { padding: 18 },
  headerCard: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  cat: { color: theme.textDim, fontSize: 12, fontWeight: "700", letterSpacing: 0.4, textTransform: "uppercase" },
  label: { color: theme.textMute, fontSize: 12, fontWeight: "600", letterSpacing: 0.4, textTransform: "uppercase" },
  bigRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4 },
  bigNumber: { color: theme.text, fontSize: 44, fontWeight: "800", letterSpacing: -2, fontVariant: ["tabular-nums"] },
  editRow: { flexDirection: "row", alignItems: "center", gap: 6, flex: 1 },
  dollar: { color: theme.textDim, fontSize: 32, fontWeight: "700" },
  input: { flex: 1, color: theme.text, fontSize: 36, fontWeight: "800", padding: 0, fontVariant: ["tabular-nums"] },
  saveBtn: { backgroundColor: theme.accent, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999 },
  saveText: { color: theme.bg, fontWeight: "800", fontSize: 13 },
  delta: { fontSize: 13, fontWeight: "700", marginTop: 6, fontVariant: ["tabular-nums"] },
  chartWrap: { marginTop: 14 },
  cardLabel: { color: theme.textMute, fontSize: 11, fontWeight: "600", letterSpacing: 0.4, textTransform: "uppercase" },
  cardValue: { color: theme.text, fontSize: 28, fontWeight: "800", marginTop: 4, fontVariant: ["tabular-nums"] },
  utilBar: { height: 6, backgroundColor: theme.bgElev, borderRadius: 3, marginTop: 10, overflow: "hidden" },
  utilFill: { height: "100%", borderRadius: 3 },
  cardSub: { color: theme.textDim, fontSize: 12, marginTop: 8 },
  section: { marginTop: 24 },
  sectionTitle: { color: theme.text, fontSize: 16, fontWeight: "700", marginBottom: 10 },
  logRow: { flexDirection: "row", alignItems: "center", padding: 14 },
  logBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border },
  logDate: { color: theme.text, fontSize: 13, fontWeight: "600" },
  logRel: { color: theme.textMute, fontSize: 11, marginTop: 2 },
  logValue: { color: theme.text, fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"], minWidth: 90, textAlign: "right" },
  logDelta: { fontSize: 11, fontWeight: "700", marginLeft: 10, minWidth: 60, textAlign: "right", fontVariant: ["tabular-nums"] },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: theme.bg },
  emptyText: { color: theme.textDim },
});
