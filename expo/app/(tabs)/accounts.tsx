import { router } from "expo-router";
import { ChevronRight, Plus } from "lucide-react-native";
import React, { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Sparkline } from "@/components/AreaChart";
import { Card } from "@/components/Card";
import { categoryMeta, theme, type AccountCategory } from "@/constants/theme";
import { formatCurrency } from "@/lib/format";
import { useFinance } from "@/state/finance";
import type { Account } from "@/types/finance";

const ORDER: AccountCategory[] = ["cash", "savings", "investments", "bot", "credit"];

export default function AccountsScreen() {
  const { accounts } = useFinance();

  const grouped = useMemo(() => {
    const g: Record<AccountCategory, Account[]> = { cash: [], savings: [], investments: [], bot: [], credit: [] };
    for (const a of accounts) g[a.category].push(a);
    return g;
  }, [accounts]);

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <Pressable style={styles.addBtn} onPress={() => router.push("/add-account")}>
        <Plus color={theme.accent} size={16} strokeWidth={2.5} />
        <Text style={styles.addText}>Add Account</Text>
      </Pressable>
      {ORDER.map((cat) => {
        const list = grouped[cat];
        if (list.length === 0) return null;
        const meta = categoryMeta[cat];
        const total = list.reduce((s, a) => s + a.currentBalance, 0);
        return (
          <View key={cat} style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionLeft}>
                <View style={[styles.dot, { backgroundColor: meta.color }]} />
                <Text style={styles.sectionTitle}>{meta.label}</Text>
              </View>
              <Text style={[styles.sectionTotal, cat === "credit" && { color: theme.negative }]}>
                {cat === "credit" ? "−" : ""}
                {formatCurrency(total, { compact: true })}
              </Text>
            </View>
            <Card padded={false}>
              {list.map((a, idx) => (
                <Pressable
                  key={a.id}
                  onPress={() => router.push({ pathname: "/account/[id]", params: { id: a.id } })}
                  style={({ pressed }) => [
                    styles.row,
                    idx !== list.length - 1 && styles.rowBorder,
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.accountName} numberOfLines={1}>{a.name}</Text>
                    <Text style={styles.accountSub}>
                      {a.snapshots.length} {a.snapshots.length === 1 ? "snapshot" : "snapshots"}
                    </Text>
                  </View>
                  <Sparkline
                    data={a.snapshots.map((s) => ({ x: s.timestamp, y: s.balance }))}
                    width={64}
                    height={28}
                    color={meta.color}
                  />
                  <View style={styles.rowRight}>
                    <Text style={[styles.balance, cat === "credit" && { color: theme.negative }]}>
                      {cat === "credit" ? "−" : ""}
                      {formatCurrency(a.currentBalance, { compact: true })}
                    </Text>
                    <ChevronRight color={theme.textMute} size={16} />
                  </View>
                </Pressable>
              ))}
            </Card>
          </View>
        );
      })}

      {accounts.length === 0 && (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No accounts yet</Text>
          <Text style={styles.emptySub}>Add an account to start tracking your net worth.</Text>
        </View>
      )}
      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  scroll: { padding: 18 },
  addBtn: {
    flexDirection: "row",
    alignSelf: "flex-start",
    alignItems: "center",
    gap: 6,
    backgroundColor: theme.accentSoft,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: theme.accentDim,
  },
  addText: { color: theme.accent, fontSize: 13, fontWeight: "700", letterSpacing: 0.2 },
  section: { marginBottom: 22 },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  sectionLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  sectionTitle: { color: theme.text, fontSize: 14, fontWeight: "700", letterSpacing: 0.3, textTransform: "uppercase" },
  sectionTotal: { color: theme.text, fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 14, paddingHorizontal: 14, gap: 10 },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border },
  accountName: { color: theme.text, fontSize: 15, fontWeight: "600" },
  accountSub: { color: theme.textMute, fontSize: 11, marginTop: 2 },
  rowRight: { flexDirection: "row", alignItems: "center", gap: 4, minWidth: 80, justifyContent: "flex-end" },
  balance: { color: theme.text, fontSize: 15, fontWeight: "700", fontVariant: ["tabular-nums"] },
  empty: { alignItems: "center", padding: 40 },
  emptyTitle: { color: theme.text, fontSize: 16, fontWeight: "700" },
  emptySub: { color: theme.textDim, fontSize: 13, marginTop: 6, textAlign: "center" },
});
