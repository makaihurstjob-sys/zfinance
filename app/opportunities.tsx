import { router, Stack } from "expo-router";
import * as Haptics from "expo-haptics";
import { CalendarPlus, Check, CircleDollarSign, Clock, MessageCircle, Plus, Trash2 } from "lucide-react-native";
import React, { useMemo, useState } from "react";
import { Alert, Linking, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from "react-native";

import { Card } from "@/components/Card";
import { theme } from "@/constants/theme";
import { parseNumberInput } from "@/lib/input";
import { activeReceivableTotal, formatTimeRange, generateOpportunitySuggestions, plannedIncomeTotal } from "@/lib/opportunities";
import { useFinance } from "@/state/finance";
import type { Receivable, WorkBlock } from "@/types/finance";

function dateLabel(ts: number | undefined): string {
  if (!ts) return "No due date";
  return new Date(ts).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function OpportunitiesScreen() {
  const {
    accounts,
    bills,
    receivables,
    workBlocks,
    addWorkBlock,
    updateReceivable,
    recordReceivablePayment,
    deleteReceivable,
    updateWorkBlock,
    deleteWorkBlock,
    formatMoney,
    privacyMode,
    uiColors,
  } = useFinance();
  const [partialItem, setPartialItem] = useState<Receivable | null>(null);
  const [partialAmount, setPartialAmount] = useState<string>("");

  const activeReceivables = useMemo(() => receivables.filter((item) => item.status !== "paid"), [receivables]);
  const suggestions = useMemo(
    () => generateOpportunitySuggestions(accounts, bills, receivables, workBlocks),
    [accounts, bills, receivables, workBlocks]
  );
  const plannedBlocks = useMemo(
    () => workBlocks.filter((block) => block.status === "planned" && block.endAt >= Date.now()).slice(0, 5),
    [workBlocks]
  );

  const owedTotal = activeReceivableTotal(receivables);
  const plannedIncome = plannedIncomeTotal(workBlocks);

  const sendReceivableMessage = async (item: Receivable) => {
    const remaining = Math.max(0, item.amount - item.amountPaid);
    const context = item.note ? ` for ${item.note}` : "";
    const message = `Hey ${item.person}, just checking in on the ${formatMoney(remaining)} still owed${context}.`;
    const phone = item.contact?.phone?.trim();

    try {
      Haptics.selectionAsync().catch(() => {});
      if (phone) {
        const separator = Platform.OS === "ios" ? "&" : "?";
        await Linking.openURL(`sms:${phone}${separator}body=${encodeURIComponent(message)}`);
      } else {
        await Share.share({ message });
      }
      updateReceivable(item.id, { status: "asked" });
    } catch {
      Alert.alert("Could not open message", "Add a phone number to this owed-money item, or use the share sheet to send the reminder.");
    }
  };

  const planSuggestion = (suggestion: (typeof suggestions)[number]) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    addWorkBlock({
      title: suggestion.reason === "receivables" ? "Money follow-up + DoorDash" : "DoorDash",
      startAt: suggestion.startAt,
      endAt: suggestion.endAt,
      estimatedEarnings: suggestion.estimatedEarnings,
      source: "coach",
    });
  };

  const openPartialPayment = (item: Receivable) => {
    Haptics.selectionAsync().catch(() => {});
    setPartialItem(item);
    setPartialAmount("");
  };

  const submitPartialPayment = () => {
    if (!partialItem) return;
    const value = parseNumberInput(partialAmount);
    if (Number.isNaN(value) || value <= 0) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    recordReceivablePayment(partialItem.id, value, "Partial payment");
    setPartialItem(null);
    setPartialAmount("");
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <Stack.Screen options={{ title: "Opportunity Coach" }} />

      <View style={styles.summaryRow}>
        <Card padded={false} style={styles.summaryCard}>
          <View style={styles.summaryInner}>
            <Text style={styles.summaryLabel}>Owed To You</Text>
            <Text style={[styles.summaryValue, { color: privacyMode ? theme.text : uiColors.positive }]}>{formatMoney(owedTotal)}</Text>
          </View>
        </Card>
        <Card padded={false} style={styles.summaryCard}>
          <View style={styles.summaryInner}>
            <Text style={styles.summaryLabel}>Planned Income</Text>
            <Text style={[styles.summaryValue, { color: privacyMode ? theme.text : uiColors.positive }]}>{formatMoney(plannedIncome)}</Text>
          </View>
        </Card>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>Money Owed</Text>
          <Pressable style={styles.addBtn} onPress={() => router.push("/add-receivable" as never)}>
            <Plus color={theme.accent} size={14} strokeWidth={2.5} />
            <Text style={styles.addText}>Add</Text>
          </Pressable>
        </View>
        {activeReceivables.length === 0 ? (
          <Card>
            <Text style={styles.emptyText}>No money owed is being tracked yet.</Text>
          </Card>
        ) : (
          <Card padded={false}>
            {activeReceivables.map((item, idx) => (
              <ReceivableRow
                key={item.id}
                item={item}
                last={idx === activeReceivables.length - 1}
                formatMoney={formatMoney}
                privacyMode={privacyMode}
                positiveColor={uiColors.positive}
                onMessage={() => sendReceivableMessage(item)}
                onPartial={() => openPartialPayment(item)}
                onPaid={() => recordReceivablePayment(item.id, Math.max(0, item.amount - item.amountPaid), "Paid in full")}
                onDelete={() =>
                  Alert.alert("Delete owed money", `Remove ${item.person} from money owed?`, [
                    { text: "Cancel", style: "cancel" },
                    { text: "Delete", style: "destructive", onPress: () => deleteReceivable(item.id) },
                  ])
                }
              />
            ))}
          </Card>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Suggestions</Text>
        {suggestions.map((suggestion) => (
          <Card key={suggestion.id} style={styles.suggestionCard}>
            <View style={styles.suggestionHeader}>
              <View style={styles.suggestionIcon}>
                <Clock color={theme.bg} size={16} strokeWidth={2.6} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.suggestionTitle}>{suggestion.title}</Text>
                <Text style={styles.suggestionTime}>{formatTimeRange(suggestion.startAt, suggestion.endAt)}</Text>
              </View>
              <Text style={[styles.suggestionMoney, { color: privacyMode ? theme.text : uiColors.positive }]}>{formatMoney(suggestion.estimatedEarnings)}</Text>
            </View>
            <Text style={styles.suggestionBody}>{suggestion.body}</Text>
            <Pressable style={styles.planBtn} onPress={() => planSuggestion(suggestion)}>
              <CalendarPlus color={theme.bg} size={15} strokeWidth={2.6} />
              <Text style={styles.planText}>Plan This Block</Text>
            </Pressable>
          </Card>
        ))}
      </View>

      <View style={styles.section}>
        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>Planned Work</Text>
          <Pressable style={styles.addBtn} onPress={() => router.push("/add-work-block" as never)}>
            <Plus color={theme.accent} size={14} strokeWidth={2.5} />
            <Text style={styles.addText}>Add</Text>
          </Pressable>
        </View>
        {plannedBlocks.length === 0 ? (
          <Card>
            <Text style={styles.emptyText}>No income blocks planned yet.</Text>
          </Card>
        ) : (
          <Card padded={false}>
            {plannedBlocks.map((block, idx) => (
              <WorkBlockRow
                key={block.id}
                block={block}
                last={idx === plannedBlocks.length - 1}
                formatMoney={formatMoney}
                privacyMode={privacyMode}
                positiveColor={uiColors.positive}
                onDone={() => updateWorkBlock(block.id, { status: "done" })}
                onDelete={() => deleteWorkBlock(block.id)}
              />
            ))}
          </Card>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Google Calendar</Text>
        <Card>
          <Text style={styles.googleTitle}>Ready for calendar sync</Text>
          <Text style={styles.googleBody}>
            The app now has the places to read work gaps and create planned income blocks. Next we connect Google Calendar auth so suggestions can use your real schedule.
          </Text>
          <View style={styles.googlePill}>
            <Text style={styles.googlePillText}>Google Calendar only</Text>
          </View>
        </Card>
      </View>

      <Modal visible={Boolean(partialItem)} transparent animationType="fade" onRequestClose={() => setPartialItem(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Partial Payment</Text>
            <Text style={styles.modalSub}>
              {partialItem ? `${partialItem.person} owes ${formatMoney(Math.max(0, partialItem.amount - partialItem.amountPaid))}` : ""}
            </Text>
            <View style={styles.partialInputRow}>
              <Text style={styles.partialDollar}>$</Text>
              <TextInput
                value={partialAmount}
                onChangeText={setPartialAmount}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={theme.textMute}
                style={styles.partialInput}
                autoFocus
              />
            </View>
            <View style={styles.modalActions}>
              <Pressable style={styles.modalCancel} onPress={() => setPartialItem(null)}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.modalSave} onPress={submitPartialPayment}>
                <Text style={styles.modalSaveText}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

function ReceivableRow({
  item,
  last,
  formatMoney,
  privacyMode,
  positiveColor,
  onMessage,
  onPartial,
  onPaid,
  onDelete,
}: {
  item: Receivable;
  last: boolean;
  formatMoney: (value: number, opts?: { compact?: boolean; sign?: boolean }) => string;
  privacyMode: boolean;
  positiveColor: string;
  onMessage: () => void;
  onPartial: () => void;
  onPaid: () => void;
  onDelete: () => void;
}) {
  const remaining = Math.max(0, item.amount - item.amountPaid);
  const lastPayment = item.payments?.[item.payments.length - 1];
  return (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{item.person}</Text>
        <Text style={styles.rowSub}>
          {dateLabel(item.dueAt)} - {item.status === "asked" ? "Asked" : item.status === "partial" ? "Partial" : "Owed"}
        </Text>
        {lastPayment ? <Text style={styles.noteText} numberOfLines={1}>Last paid {formatMoney(lastPayment.amount)}</Text> : null}
        {item.note ? <Text style={styles.noteText} numberOfLines={1}>{item.note}</Text> : null}
      </View>
      <View style={styles.rowActions}>
        <Text style={[styles.rowMoney, { color: privacyMode ? theme.text : positiveColor }]}>{formatMoney(remaining)}</Text>
        <View style={styles.iconRow}>
          <Pressable style={styles.iconBtn} onPress={onMessage}>
            <MessageCircle color={theme.info} size={14} />
          </Pressable>
          <Pressable style={styles.iconBtn} onPress={onPartial}>
            <CircleDollarSign color={theme.accent} size={14} />
          </Pressable>
          <Pressable style={styles.iconBtn} onPress={onPaid}>
            <Check color={theme.positive} size={14} />
          </Pressable>
          <Pressable style={styles.iconBtn} onPress={onDelete}>
            <Trash2 color={theme.textMute} size={14} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function WorkBlockRow({
  block,
  last,
  formatMoney,
  privacyMode,
  positiveColor,
  onDone,
  onDelete,
}: {
  block: WorkBlock;
  last: boolean;
  formatMoney: (value: number, opts?: { compact?: boolean; sign?: boolean }) => string;
  privacyMode: boolean;
  positiveColor: string;
  onDone: () => void;
  onDelete: () => void;
}) {
  return (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{block.title}</Text>
        <Text style={styles.rowSub}>{formatTimeRange(block.startAt, block.endAt)}</Text>
      </View>
      <View style={styles.rowActions}>
        <Text style={[styles.rowMoney, { color: privacyMode ? theme.text : positiveColor }]}>{formatMoney(block.estimatedEarnings)}</Text>
        <View style={styles.iconRow}>
          <Pressable style={styles.iconBtn} onPress={onDone}>
            <Check color={theme.positive} size={14} />
          </Pressable>
          <Pressable style={styles.iconBtn} onPress={onDelete}>
            <Trash2 color={theme.textMute} size={14} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  scroll: { padding: 18 },
  summaryRow: { flexDirection: "row", gap: 10 },
  summaryCard: { flex: 1 },
  summaryInner: { padding: 14 },
  summaryLabel: { color: theme.textMute, fontSize: 10, fontWeight: "700", letterSpacing: 0.4, textTransform: "uppercase" },
  summaryValue: { color: theme.text, fontSize: 19, fontWeight: "900", marginTop: 5, fontVariant: ["tabular-nums"] },
  section: { marginTop: 24 },
  sectionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  sectionTitle: { color: theme.text, fontSize: 17, fontWeight: "700", letterSpacing: -0.2 },
  addBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: theme.accentSoft, borderRadius: 999, borderWidth: 1, borderColor: theme.accentDim },
  addText: { color: theme.accent, fontSize: 12, fontWeight: "800" },
  emptyText: { color: theme.textMute, textAlign: "center", paddingVertical: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border },
  rowTitle: { color: theme.text, fontSize: 14, fontWeight: "800" },
  rowSub: { color: theme.textMute, fontSize: 11, marginTop: 3 },
  noteText: { color: theme.textDim, fontSize: 11, marginTop: 3 },
  rowActions: { alignItems: "flex-end" },
  rowMoney: { color: theme.positive, fontSize: 15, fontWeight: "900", fontVariant: ["tabular-nums"] },
  iconRow: { flexDirection: "row", gap: 6, marginTop: 8 },
  iconBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: theme.cardElev, alignItems: "center", justifyContent: "center", borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  suggestionCard: { marginBottom: 10 },
  suggestionHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  suggestionIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: theme.accent, alignItems: "center", justifyContent: "center" },
  suggestionTitle: { color: theme.text, fontSize: 15, fontWeight: "800" },
  suggestionTime: { color: theme.textMute, fontSize: 11, marginTop: 2 },
  suggestionMoney: { color: theme.accent, fontSize: 16, fontWeight: "900", fontVariant: ["tabular-nums"] },
  suggestionBody: { color: theme.textDim, fontSize: 13, lineHeight: 18, marginTop: 12 },
  planBtn: { height: 40, borderRadius: 13, backgroundColor: theme.accent, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 7, marginTop: 14 },
  planText: { color: theme.bg, fontSize: 12, fontWeight: "900", letterSpacing: 0.3, textTransform: "uppercase" },
  googleTitle: { color: theme.text, fontSize: 15, fontWeight: "800" },
  googleBody: { color: theme.textDim, fontSize: 13, lineHeight: 18, marginTop: 6 },
  googlePill: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: theme.cardElev, borderWidth: 1, borderColor: theme.border, marginTop: 12 },
  googlePillText: { color: theme.info, fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.3 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.62)", alignItems: "center", justifyContent: "center", padding: 20 },
  modalCard: { width: "100%", maxWidth: 360, backgroundColor: theme.card, borderRadius: 18, padding: 18, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  modalTitle: { color: theme.text, fontSize: 18, fontWeight: "900" },
  modalSub: { color: theme.textDim, fontSize: 12, marginTop: 4 },
  partialInputRow: { flexDirection: "row", alignItems: "center", backgroundColor: theme.bgElev, borderRadius: 14, paddingHorizontal: 14, gap: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border, marginTop: 16 },
  partialDollar: { color: theme.textDim, fontSize: 26, fontWeight: "800" },
  partialInput: { flex: 1, color: theme.text, fontSize: 28, fontWeight: "900", paddingVertical: 12, fontVariant: ["tabular-nums"] },
  modalActions: { flexDirection: "row", gap: 10, marginTop: 16 },
  modalCancel: { flex: 1, height: 42, borderRadius: 13, backgroundColor: theme.cardElev, alignItems: "center", justifyContent: "center", borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  modalCancelText: { color: theme.textDim, fontSize: 13, fontWeight: "900" },
  modalSave: { flex: 1, height: 42, borderRadius: 13, backgroundColor: theme.accent, alignItems: "center", justifyContent: "center" },
  modalSaveText: { color: theme.bg, fontSize: 13, fontWeight: "900" },
});
