import { router, Stack, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { CalendarDays, ExternalLink, Link2, Pencil, Trash2, X } from "lucide-react-native";
import React, { useMemo, useState } from "react";
import { Alert, Dimensions, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { AreaChart } from "@/components/AreaChart";
import { Card } from "@/components/Card";
import { DatePickerModal } from "@/components/DatePickerModal";
import { getLucidFlexRule } from "@/constants/propFirm";
import { categoryMeta, theme } from "@/constants/theme";
import { CHART_RANGES, filterChartRange, type ChartRange } from "@/lib/chartRange";
import { interestBearingBalance, introAprActiveBalance, isIntroAprActive } from "@/lib/credit";
import { formatRelative } from "@/lib/format";
import { parseNumberInput, parseOptionalNumberInput } from "@/lib/input";
import { LINKED_APP_PRESETS, makeLinkedApp, openLinkedApp } from "@/lib/linkedApps";
import { useAccount, useFinance } from "@/state/finance";

const { width: SCREEN_W } = Dimensions.get("window");
const CHART_W = SCREEN_W - 36;

function promoEndMonthLabel(value: string | undefined): string {
  const raw = value?.trim();
  if (!raw) return "end month not set";
  const date = new Date(`${raw}T12:00:00`);
  if (Number.isNaN(date.getTime())) return raw;
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

export default function AccountDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const account = useAccount(id);
  const { updateBalance, deleteAccount, updateAccountLink, updateCreditCardDetails, formatMoney, privacyMode, uiColors } = useFinance();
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
  const [minimumPaymentAmountDraft, setMinimumPaymentAmountDraft] = useState<string>(
    account?.minimumPaymentAmount ? String(account.minimumPaymentAmount) : ""
  );
  const [introAprEnabledDraft, setIntroAprEnabledDraft] = useState<boolean>(Boolean(account?.introAprBalance && account?.introAprEndDate));
  const [introAprBalanceDraft, setIntroAprBalanceDraft] = useState<string>(account?.introAprBalance ? String(account.introAprBalance) : "");
  const [introAprBalanceTouched, setIntroAprBalanceTouched] = useState<boolean>(Boolean(account?.introAprBalance));
  const [introAprEndDateDraft, setIntroAprEndDateDraft] = useState<string>(account?.introAprEndDate ?? "");
  const [statementDateDraft, setStatementDateDraft] = useState<string>(account?.statementDate ?? "");
  const [minimumPaymentDateDraft, setMinimumPaymentDateDraft] = useState<string>(account?.minimumPaymentDate ?? "");
  const [datePicker, setDatePicker] = useState<"promo" | "statement" | "payment" | null>(null);
  const [range, setRange] = useState<ChartRange>("3M");

  const meta = account ? categoryMeta[account.category] : undefined;
  const points = useMemo(() => (account ? account.snapshots.map((s) => ({ x: s.timestamp, y: s.balance })) : []), [account]);
  const chartPoints = useMemo(
    () => filterChartRange(points, range),
    [points, range]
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
  const promoActive = isIntroAprActive(account);
  const activePromoBalance = introAprActiveBalance(account);
  const priorityBalance = interestBearingBalance(account);
  const propRule = account.propFirm ? getLucidFlexRule(account.propFirm.accountSize) : undefined;
  const first = account.snapshots[0]?.balance ?? account.currentBalance;
  const last = account.currentBalance;
  const delta = last - first;
  const rawStroke = isCredit
    ? delta <= 0
      ? uiColors.positive
      : uiColors.negative
    : delta >= 0
      ? uiColors.positive
      : uiColors.negative;
  const stroke = privacyMode ? theme.textDim : rawStroke;

  const submit = () => {
    const v = parseNumberInput(draft);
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
      apr: parseOptionalNumberInput(aprDraft),
      creditLimit: parseOptionalNumberInput(limitDraft),
      statementBalance: parseOptionalNumberInput(statementBalanceDraft),
      minimumPaymentAmount: parseOptionalNumberInput(minimumPaymentAmountDraft),
      introAprBalance: introAprEnabledDraft ? parseOptionalNumberInput(introAprBalanceDraft) : undefined,
      introAprEndDate: introAprEnabledDraft ? introAprEndDateDraft.trim() || undefined : undefined,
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
          <Text style={[styles.bigNumber, isCredit && !privacyMode && { color: uiColors.negative }]}>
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
          data={chartPoints}
          width={CHART_W}
          height={170}
          strokeColor={stroke}
          fillFrom={`${stroke}55`}
          fillTo="rgba(0,0,0,0)"
          interactive
          yLabelFormatter={(value) => formatMoney(value)}
        />
      </View>
      <View style={styles.rangeRow}>
        {CHART_RANGES.map((item) => {
          const active = item === range;
          return (
            <Pressable
              key={item}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setRange(item);
              }}
              style={[styles.rangeBtn, active && styles.rangeBtnActive]}
            >
              <Text style={[styles.rangeBtnText, active && styles.rangeBtnTextActive]}>{item}</Text>
            </Pressable>
          );
        })}
      </View>

      {account.propFirm && propRule && (
        <Card style={styles.statementCard}>
          <Text style={styles.cardLabel}>Funded Account Rules</Text>
          <View style={styles.creditGrid}>
            <View style={styles.creditMeta}>
              <Text style={styles.creditMetaLabel}>Program</Text>
              <Text style={styles.creditMetaValue}>{account.propFirm.programName}</Text>
            </View>
            <View style={styles.creditMeta}>
              <Text style={styles.creditMetaLabel}>Account Pack</Text>
              <Text style={styles.creditMetaValue}>
                {account.propFirm.accountCount} x {propRule.label}
              </Text>
            </View>
            <View style={styles.creditMeta}>
              <Text style={styles.creditMetaLabel}>Max Loss Limit</Text>
              <Text style={styles.creditMetaValue}>{formatMoney(propRule.maxLossLimit * account.propFirm.accountCount)}</Text>
            </View>
            <View style={styles.creditMeta}>
              <Text style={styles.creditMetaLabel}>Min Profit Days</Text>
              <Text style={styles.creditMetaValue}>
                {propRule.minProfitDays} of {formatMoney(propRule.minDailyProfit)}
              </Text>
            </View>
            <View style={styles.creditMeta}>
              <Text style={styles.creditMetaLabel}>Payout</Text>
              <Text style={styles.creditMetaValue}>
                90% split, max {formatMoney(propRule.maxPayout * account.propFirm.accountCount)}
              </Text>
            </View>
          </View>
        </Card>
      )}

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
                    privacyMode ? theme.textDim : account.currentBalance / account.creditLimit > 0.7 ? uiColors.negative : theme.warning,
                },
              ]}
            />
          </View>
          <Text style={styles.cardSub}>
            {formatMoney(account.currentBalance)} of {formatMoney(account.creditLimit)} · {account.apr ?? "??"}% APR
          </Text>
          {promoActive && (
            <Text style={styles.cardSub}>
              {formatMoney(activePromoBalance)} at intro APR until {promoEndMonthLabel(account.introAprEndDate)}. Prioritize {formatMoney(priorityBalance)} first.
            </Text>
          )}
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
                setMinimumPaymentAmountDraft(account.minimumPaymentAmount ? String(account.minimumPaymentAmount) : "");
                setIntroAprEnabledDraft(Boolean(account.introAprBalance && account.introAprEndDate));
                setIntroAprBalanceDraft(account.introAprBalance ? String(account.introAprBalance) : "");
                setIntroAprBalanceTouched(Boolean(account.introAprBalance));
                setIntroAprEndDateDraft(account.introAprEndDate ?? "");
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
                <Text style={styles.creditMetaLabel}>Minimum Payment</Text>
                <Text style={styles.creditMetaValue}>
                  {account.minimumPaymentAmount !== undefined ? formatMoney(account.minimumPaymentAmount) : "Not set"}
                </Text>
              </View>
              <View style={styles.creditMeta}>
                <Text style={styles.creditMetaLabel}>Intro APR Promo</Text>
                <Text style={styles.creditMetaValue}>
                  {promoActive ? `${formatMoney(activePromoBalance)} until ${promoEndMonthLabel(account.introAprEndDate)}` : "Not active"}
                </Text>
              </View>
              <View style={styles.creditMeta}>
                <Text style={styles.creditMetaLabel}>Payoff Priority</Text>
                <Text style={styles.creditMetaValue}>
                  {priorityBalance > 0 ? `${formatMoney(priorityBalance)} at ${account.apr ?? 22}% APR` : "Promo balance only"}
                </Text>
              </View>
              <View style={styles.creditMeta}>
                <Text style={styles.creditMetaLabel}>Statement Date</Text>
                <Text style={styles.creditMetaValue}>{account.statementDate ?? "Not set"}</Text>
              </View>
              <View style={styles.creditMeta}>
                <Text style={styles.creditMetaLabel}>Payment Due Date</Text>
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
              <Text style={styles.editLabel}>Minimum Payment</Text>
              <TextInput
                value={minimumPaymentAmountDraft}
                onChangeText={setMinimumPaymentAmountDraft}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={theme.textMute}
                style={styles.smallInput}
              />
              <View style={styles.toggleRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.toggleTitle}>Intro APR Promo</Text>
                  <Text style={styles.toggleSub}>Defaults to the card balance, then stays out of high-interest payoff priority until the promo month ends.</Text>
                </View>
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setIntroAprEnabledDraft((value) => {
                      const next = !value;
                      if (next && !introAprBalanceTouched && !introAprBalanceDraft.trim()) {
                        setIntroAprBalanceDraft(String(account.currentBalance));
                      }
                      return next;
                    });
                  }}
                  style={[styles.switchTrack, introAprEnabledDraft && styles.switchTrackActive]}
                >
                  <View style={[styles.switchThumb, introAprEnabledDraft && styles.switchThumbActive]} />
                </Pressable>
              </View>
              {introAprEnabledDraft && (
                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.editLabel}>Promo Balance</Text>
                    <TextInput
                      value={introAprBalanceDraft}
                      onChangeText={(value) => {
                        setIntroAprBalanceTouched(true);
                        setIntroAprBalanceDraft(value);
                      }}
                      keyboardType="decimal-pad"
                      placeholder={String(account.currentBalance)}
                      placeholderTextColor={theme.textMute}
                      style={styles.smallInput}
                    />
                  </View>
                  <View style={{ width: 10 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.editLabel}>Promo Ends</Text>
                    <DateButton value={introAprEndDateDraft} displayValue={introAprEndDateDraft ? promoEndMonthLabel(introAprEndDateDraft) : ""} placeholder="Pick month" onPress={() => setDatePicker("promo")} compact />
                  </View>
                </View>
              )}
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.editLabel}>Statement Date</Text>
                  <DateButton value={statementDateDraft} placeholder="Pick date" onPress={() => setDatePicker("statement")} compact />
                </View>
                <View style={{ width: 10 }} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.editLabel}>Payment Due</Text>
                  <DateButton value={minimumPaymentDateDraft} placeholder="Pick date" onPress={() => setDatePicker("payment")} compact />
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
                  <Text style={[styles.logDelta, { color: privacyMode ? theme.textDim : d >= 0 ? uiColors.positive : uiColors.negative }]}>
                    {formatMoney(d, { sign: true, compact: true })}
                  </Text>
                )}
              </View>
            );
          })}
        </Card>
      </View>
      <DatePickerModal
        visible={datePicker !== null}
        title={datePicker === "payment" ? "Payment Due Date" : datePicker === "promo" ? "Promo End Month" : "Statement Date"}
        value={datePicker === "payment" ? minimumPaymentDateDraft : datePicker === "promo" ? introAprEndDateDraft : statementDateDraft}
        onClose={() => setDatePicker(null)}
        onSelect={(value) => {
          if (datePicker === "payment") setMinimumPaymentDateDraft(value);
          else if (datePicker === "promo") setIntroAprEndDateDraft(value);
          else setStatementDateDraft(value);
        }}
      />
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

function DateButton({ value, displayValue, placeholder, onPress, compact }: { value: string; displayValue?: string; placeholder: string; onPress: () => void; compact?: boolean }) {
  return (
    <Pressable style={[styles.dateButton, compact && styles.dateButtonCompact]} onPress={onPress}>
      <Text style={[styles.dateButtonText, !value && styles.dateButtonPlaceholder]} numberOfLines={1}>{displayValue || value || placeholder}</Text>
      <CalendarDays color={theme.accent} size={16} />
    </Pressable>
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
  rangeRow: { flexDirection: "row", alignSelf: "center", backgroundColor: theme.cardElev, borderRadius: 999, padding: 4, marginTop: 10 },
  rangeBtn: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 999 },
  rangeBtnActive: { backgroundColor: theme.accent },
  rangeBtnText: { color: theme.textDim, fontSize: 11, fontWeight: "800", letterSpacing: 0.2 },
  rangeBtnTextActive: { color: theme.bg },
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
  dateButton: { minHeight: 50, backgroundColor: theme.bgElev, borderRadius: 12, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  dateButtonCompact: { minHeight: 43 },
  dateButtonText: { color: theme.text, fontSize: 14, fontWeight: "800" },
  dateButtonPlaceholder: { color: theme.textMute, fontWeight: "600" },
  row: { flexDirection: "row" },
  toggleRow: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: theme.bgElev, borderRadius: 12, padding: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border, marginTop: 12 },
  toggleTitle: { color: theme.text, fontSize: 13, fontWeight: "800" },
  toggleSub: { color: theme.textDim, fontSize: 11, marginTop: 3 },
  switchTrack: { width: 48, height: 28, borderRadius: 14, padding: 3, backgroundColor: theme.cardElev, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  switchTrackActive: { backgroundColor: theme.accent, borderColor: theme.accent },
  switchThumb: { width: 22, height: 22, borderRadius: 11, backgroundColor: theme.textMute },
  switchThumbActive: { transform: [{ translateX: 20 }], backgroundColor: theme.bg },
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
