import { router, Stack, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { ExternalLink, Link2, Pencil, Trash2, X } from "lucide-react-native";
import React, { useMemo, useState } from "react";
import { Alert, Dimensions, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { AreaChart } from "@/components/AreaChart";
import { Card } from "@/components/Card";
import { categoryMeta, theme } from "@/constants/theme";
import { formatRelative } from "@/lib/format";
import { LINKED_APP_PRESETS, makeLinkedApp, openLinkedApp } from "@/lib/linkedApps";
import { useAccount, useFinance } from "@/state/finance";

const { width: SCREEN_W } = Dimensions.get("window");
const CHART_W = SCREEN_W - 36;

export default function AccountDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const account = useAccount(id);
  const { updateBalance, deleteAccount, updateAccountLink, updateCreditCardDetails, formatMoney, privacyMode } = useFinance();
  const [editing, setEditing] = useState<boolean>(false);
  const [draft, setDraft] = useState<string>(account ? String(account.currentBalance) : "");
  const [editingLink, setEditingLink] = useState<boolean>(false);
  const [linkedName, setLinkedName] = useState<string>(account?.linkedApp?.name ?? "");
  const [linkedAppUrl, setLinkedAppUrl] = useState<string>(account?.linkedApp?.appUrl ?? account?.linkedApp?.url ?? "");
  const [linkedWebUrl, setLinkedWebUrl] = useState<string>(account?.linkedApp?.webUrl ?? "");
  const [editingCredit, setEditingCredit] = useState<boolean>(false);
  const [aprDraft, setAprDraft] = useState<string>(account?.apr ? String(account.apr) : "");
  const [limitDraft, setLimitDraft] = useState<string>(account?.creditLimit ? String(account.creditLimit) : "");
  const [statementBalanceDraft, setStatementBalanceDraft] = useState<string>(
    account?.statementBalance ? String(account.statementBalance) : ""
  );
  const [statementDateDraft, setStatementDateDraft] = useState<string>(account?.statementDate ?? "");
  const [minimumPaymentDateDraft, setMinimumPaymentDateDraft] = useState<string>(account?.minimumPaymentDate ?? "");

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

  const saveLinkedApp = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    updateAccountLink(account.id, makeLinkedApp(linkedName, linkedAppUrl, linkedWebUrl));
    setEditingLink(false);
  };

  const clearLinkedApp = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setLinkedName("");
    setLinkedAppUrl("");
    setLinkedWebUrl("");
    updateAccountLink(account.id, undefined);
    setEditingLink(false);
  };

  const saveCreditDetails = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    updateCreditCardDetails(account.id, {
      apr: parseFloat(aprDraft) || undefined,
      creditLimit: parseFloat(limitDraft) || undefined,
      statementBalance: parseFloat(statementBalanceDraft) || undefined,
      statementDate: statementDateDraft.trim() || undefined,
      minimumPaymentDate: minimumPaymentDateDraft.trim() || undefined,
    });
    setEditingCredit(false);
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
            {isCredit && !privacyMode ? "-" : ""}
            {formatMoney(account.currentBalance)}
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
        {formatMoney(delta, { sign: true })} since first snapshot
      </Text>

      <Card padded={false} style={styles.linkCard}>
        {!editingLink ? (
          <View style={styles.linkInner}>
            <View style={styles.linkIcon}>
              <Link2 color={account.linkedApp ? theme.accent : theme.textMute} size={17} strokeWidth={2.5} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.linkLabel}>Open App Shortcut</Text>
              <Text style={styles.linkValue} numberOfLines={1}>
                {account.linkedApp ? account.linkedApp.name : "No app linked"}
              </Text>
            </View>
            {account.linkedApp && (
              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  openLinkedApp(account.linkedApp).catch(() => {});
                }}
                style={styles.openBtn}
              >
                <ExternalLink color={theme.bg} size={16} strokeWidth={2.6} />
              </Pressable>
            )}
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setLinkedName(account.linkedApp?.name ?? "");
                setLinkedAppUrl(account.linkedApp?.appUrl ?? account.linkedApp?.url ?? "");
                setLinkedWebUrl(account.linkedApp?.webUrl ?? "");
                setEditingLink(true);
              }}
              style={styles.iconBtn}
            >
              <Pencil color={theme.textDim} size={16} />
            </Pressable>
          </View>
        ) : (
          <View style={styles.linkEditor}>
            <View style={styles.linkEditorHeader}>
              <Text style={styles.linkEditorTitle}>Link App</Text>
              <Pressable onPress={() => setEditingLink(false)} hitSlop={8}>
                <X color={theme.textMute} size={18} />
              </Pressable>
            </View>
            <View style={styles.linkChips}>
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
                    style={[styles.linkChip, active && styles.linkChipActive]}
                  >
                    <Text style={[styles.linkChipText, active && styles.linkChipTextActive]}>{preset.name}</Text>
                  </Pressable>
                );
              })}
            </View>
            <TextInput
              value={linkedName}
              onChangeText={setLinkedName}
              placeholder="App name"
              placeholderTextColor={theme.textMute}
              style={styles.linkInput}
            />
            <TextInput
              value={linkedAppUrl}
              onChangeText={setLinkedAppUrl}
              autoCapitalize="none"
              keyboardType="url"
              placeholder="App deep link, e.g. robinhood://"
              placeholderTextColor={theme.textMute}
              style={styles.linkInput}
            />
            <TextInput
              value={linkedWebUrl}
              onChangeText={setLinkedWebUrl}
              autoCapitalize="none"
              keyboardType="url"
              placeholder="Fallback website, optional"
              placeholderTextColor={theme.textMute}
              style={styles.linkInput}
            />
            <View style={styles.linkActions}>
              <Pressable onPress={clearLinkedApp} style={styles.clearBtn}>
                <Text style={styles.clearText}>Clear</Text>
              </Pressable>
              <Pressable onPress={saveLinkedApp} style={styles.saveLinkBtn}>
                <Text style={styles.saveLinkText}>Save</Text>
              </Pressable>
            </View>
          </View>
        )}
      </Card>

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
            {formatMoney(account.currentBalance)} of {formatMoney(account.creditLimit)} · {account.apr ?? "??"}% APR
          </Text>
        </Card>
      )}

      {isCredit && (
        <Card style={styles.statementCard}>
          <View style={styles.creditHeader}>
            <Text style={styles.cardLabel}>Statement Details</Text>
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setAprDraft(account.apr ? String(account.apr) : "");
                setLimitDraft(account.creditLimit ? String(account.creditLimit) : "");
                setStatementBalanceDraft(account.statementBalance ? String(account.statementBalance) : "");
                setStatementDateDraft(account.statementDate ?? "");
                setMinimumPaymentDateDraft(account.minimumPaymentDate ?? "");
                setEditingCredit((value) => !value);
              }}
              style={styles.iconBtn}
            >
              <Pencil color={theme.textDim} size={16} />
            </Pressable>
          </View>

          {!editingCredit ? (
            <View style={styles.creditGrid}>
              <View style={styles.creditMeta}>
                <Text style={styles.creditMetaLabel}>Statement Balance</Text>
                <Text style={styles.creditMetaValue}>
                  {account.statementBalance !== undefined ? formatMoney(account.statementBalance) : "Not set"}
                </Text>
              </View>
              <View style={styles.creditMeta}>
                <Text style={styles.creditMetaLabel}>Statement Date</Text>
                <Text style={styles.creditMetaValue}>{account.statementDate ?? "Not set"}</Text>
              </View>
              <View style={styles.creditMeta}>
                <Text style={styles.creditMetaLabel}>Minimum Payment Due</Text>
                <Text style={styles.creditMetaValue}>{account.minimumPaymentDate ?? "Not set"}</Text>
              </View>
            </View>
          ) : (
            <View style={styles.creditEditor}>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.editLabel}>APR %</Text>
                  <TextInput
                    value={aprDraft}
                    onChangeText={setAprDraft}
                    keyboardType="decimal-pad"
                    placeholder="22.99"
                    placeholderTextColor={theme.textMute}
                    style={styles.smallInput}
                  />
                </View>
                <View style={{ width: 10 }} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.editLabel}>Credit Limit</Text>
                  <TextInput
                    value={limitDraft}
                    onChangeText={setLimitDraft}
                    keyboardType="decimal-pad"
                    placeholder="10000"
                    placeholderTextColor={theme.textMute}
                    style={styles.smallInput}
                  />
                </View>
              </View>
              <Text style={styles.editLabel}>Statement Balance</Text>
              <TextInput
                value={statementBalanceDraft}
                onChangeText={setStatementBalanceDraft}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={theme.textMute}
                style={styles.smallInput}
              />
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.editLabel}>Statement Date</Text>
                  <TextInput
                    value={statementDateDraft}
                    onChangeText={setStatementDateDraft}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={theme.textMute}
                    style={styles.smallInput}
                  />
                </View>
                <View style={{ width: 10 }} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.editLabel}>Payment Due</Text>
                  <TextInput
                    value={minimumPaymentDateDraft}
                    onChangeText={setMinimumPaymentDateDraft}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={theme.textMute}
                    style={styles.smallInput}
                  />
                </View>
              </View>
              <Pressable onPress={saveCreditDetails} style={styles.saveDetailsBtn}>
                <Text style={styles.saveDetailsText}>Save Card Details</Text>
              </Pressable>
            </View>
          )}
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
                <Text style={styles.logValue}>{formatMoney(s.balance)}</Text>
                {prev && (
                  <Text style={[styles.logDelta, { color: d >= 0 ? theme.positive : theme.negative }]}>
                    {formatMoney(d, { sign: true, compact: true })}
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
  linkCard: { marginTop: 18 },
  linkInner: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  linkIcon: { width: 34, height: 34, borderRadius: 12, backgroundColor: theme.cardElev, alignItems: "center", justifyContent: "center" },
  linkLabel: { color: theme.textMute, fontSize: 10, fontWeight: "700", letterSpacing: 0.4, textTransform: "uppercase" },
  linkValue: { color: theme.text, fontSize: 14, fontWeight: "700", marginTop: 2 },
  openBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: theme.accent, alignItems: "center", justifyContent: "center" },
  iconBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: theme.cardElev, alignItems: "center", justifyContent: "center" },
  linkEditor: { padding: 14 },
  linkEditorHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  linkEditorTitle: { color: theme.text, fontSize: 15, fontWeight: "800" },
  linkChips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 10 },
  linkChip: { paddingHorizontal: 10, paddingVertical: 6, backgroundColor: theme.cardElev, borderRadius: 999, borderWidth: 1, borderColor: theme.border },
  linkChipActive: { backgroundColor: theme.accent, borderColor: theme.accent },
  linkChipText: { color: theme.text, fontSize: 11, fontWeight: "700" },
  linkChipTextActive: { color: theme.bg },
  linkInput: { backgroundColor: theme.bgElev, borderRadius: 12, padding: 12, color: theme.text, fontSize: 14, fontWeight: "600", borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border, marginTop: 8 },
  linkActions: { flexDirection: "row", gap: 10, marginTop: 12 },
  clearBtn: { flex: 1, height: 42, borderRadius: 13, backgroundColor: theme.cardElev, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: theme.border },
  clearText: { color: theme.text, fontSize: 13, fontWeight: "800" },
  saveLinkBtn: { flex: 1, height: 42, borderRadius: 13, backgroundColor: theme.accent, alignItems: "center", justifyContent: "center" },
  saveLinkText: { color: theme.bg, fontSize: 13, fontWeight: "900", textTransform: "uppercase", letterSpacing: 0.3 },
  chartWrap: { marginTop: 14 },
  statementCard: { marginTop: 18 },
  creditHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cardLabel: { color: theme.textMute, fontSize: 11, fontWeight: "600", letterSpacing: 0.4, textTransform: "uppercase" },
  cardValue: { color: theme.text, fontSize: 28, fontWeight: "800", marginTop: 4, fontVariant: ["tabular-nums"] },
  utilBar: { height: 6, backgroundColor: theme.bgElev, borderRadius: 3, marginTop: 10, overflow: "hidden" },
  utilFill: { height: "100%", borderRadius: 3 },
  cardSub: { color: theme.textDim, fontSize: 12, marginTop: 8 },
  creditGrid: { marginTop: 12, gap: 8 },
  creditMeta: { backgroundColor: theme.bgElev, borderRadius: 12, padding: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  creditMetaLabel: { color: theme.textMute, fontSize: 10, fontWeight: "700", letterSpacing: 0.4, textTransform: "uppercase" },
  creditMetaValue: { color: theme.text, fontSize: 15, fontWeight: "800", marginTop: 4, fontVariant: ["tabular-nums"] },
  creditEditor: { marginTop: 10 },
  editLabel: { color: theme.textMute, fontSize: 10, fontWeight: "700", letterSpacing: 0.4, textTransform: "uppercase", marginTop: 10, marginBottom: 6 },
  smallInput: { backgroundColor: theme.bgElev, borderRadius: 12, padding: 12, color: theme.text, fontSize: 14, fontWeight: "700", borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  row: { flexDirection: "row" },
  saveDetailsBtn: { backgroundColor: theme.accent, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center", marginTop: 14 },
  saveDetailsText: { color: theme.bg, fontSize: 13, fontWeight: "900", letterSpacing: 0.3, textTransform: "uppercase" },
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
