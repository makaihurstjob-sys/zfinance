import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react-native";
import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Card } from "@/components/Card";
import { billTypeMeta, theme, type BillType } from "@/constants/theme";
import { formatCurrency } from "@/lib/format";
import { useFinance } from "@/state/finance";
import type { Bill } from "@/types/finance";

const DAYS_OF_WEEK = ["S", "M", "T", "W", "T", "F", "S"];

export default function CalendarScreen() {
  const { bills, deleteBill } = useFinance();
  const [cursor, setCursor] = useState<Date>(() => new Date());
  const [selectedDay, setSelectedDay] = useState<number>(() => new Date().getDate());

  const monthGrid = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const first = new Date(year, month, 1);
    const lastDate = new Date(year, month + 1, 0).getDate();
    const startWeekday = first.getDay();
    const cells: ({ day: number; bills: Bill[] } | null)[] = [];
    for (let i = 0; i < startWeekday; i++) cells.push(null);
    for (let d = 1; d <= lastDate; d++) {
      const dayBills = bills.filter((b) => b.dueDay === d);
      cells.push({ day: d, bills: dayBills });
    }
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [bills, cursor]);

  const selectedBills = useMemo(() => bills.filter((b) => b.dueDay === selectedDay), [bills, selectedDay]);
  const monthTotal = useMemo(() => bills.reduce((s, b) => s + b.amount, 0), [bills]);

  const upcoming = useMemo(() => {
    const now = new Date();
    const today = now.getDate();
    return [...bills]
      .map((b) => {
        const days = (b.dueDay - today + 31) % 31;
        return { bill: b, days };
      })
      .sort((a, b) => a.days - b.days)
      .slice(0, 6);
  }, [bills]);

  const monthLabel = cursor.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const isCurrentMonth = useMemo(() => {
    const now = new Date();
    return cursor.getFullYear() === now.getFullYear() && cursor.getMonth() === now.getMonth();
  }, [cursor]);
  const todayDay = new Date().getDate();

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <View style={styles.headerRow}>
        <Pressable
          style={styles.navBtn}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            const d = new Date(cursor);
            d.setMonth(d.getMonth() - 1);
            setCursor(d);
          }}
        >
          <ChevronLeft color={theme.text} size={20} />
        </Pressable>
        <Text style={styles.monthLabel}>{monthLabel}</Text>
        <Pressable
          style={styles.navBtn}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            const d = new Date(cursor);
            d.setMonth(d.getMonth() + 1);
            setCursor(d);
          }}
        >
          <ChevronRight color={theme.text} size={20} />
        </Pressable>
      </View>

      <Card padded={false}>
        <View style={styles.calBody}>
          <View style={styles.dowRow}>
            {DAYS_OF_WEEK.map((d, i) => (
              <Text key={i} style={styles.dowText}>{d}</Text>
            ))}
          </View>
          <View style={styles.grid}>
            {monthGrid.map((cell, idx) => {
              if (!cell) return <View key={idx} style={styles.cell} />;
              const isToday = isCurrentMonth && cell.day === todayDay;
              const isSelected = cell.day === selectedDay;
              return (
                <Pressable
                  key={idx}
                  style={[styles.cell]}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setSelectedDay(cell.day);
                  }}
                >
                  <View style={[styles.cellInner, isSelected && styles.cellSelected, isToday && !isSelected && styles.cellToday]}>
                    <Text style={[styles.dayText, isSelected && styles.dayTextSelected, isToday && !isSelected && { color: theme.accent }]}>
                      {cell.day}
                    </Text>
                    {cell.bills.length > 0 && (
                      <View style={styles.dotsRow}>
                        {Array.from(new Set(cell.bills.map((b) => b.type))).slice(0, 3).map((t) => (
                          <View key={t} style={[styles.dotSmall, { backgroundColor: billTypeMeta[t].color }]} />
                        ))}
                      </View>
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Card>

      <View style={styles.legend}>
        {(Object.keys(billTypeMeta) as BillType[]).map((t) => (
          <View key={t} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: billTypeMeta[t].color }]} />
            <Text style={styles.legendText}>{billTypeMeta[t].label}</Text>
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>Day {selectedDay}</Text>
          <Pressable style={styles.addBtn} onPress={() => router.push("/add-bill")}>
            <Plus color={theme.accent} size={14} strokeWidth={2.5} />
            <Text style={styles.addText}>Add</Text>
          </Pressable>
        </View>
        {selectedBills.length === 0 ? (
          <Card>
            <Text style={styles.emptyDay}>Nothing due on this day.</Text>
          </Card>
        ) : (
          <Card padded={false}>
            {selectedBills.map((b, idx) => (
              <View key={b.id} style={[styles.billRow, idx !== selectedBills.length - 1 && styles.billBorder]}>
                <View style={[styles.billDot, { backgroundColor: billTypeMeta[b.type].color }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.billName}>{b.name}</Text>
                  <Text style={styles.billType}>{billTypeMeta[b.type].label}</Text>
                </View>
                <Text style={styles.billAmount}>{formatCurrency(b.amount)}</Text>
                <Pressable
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                    deleteBill(b.id);
                  }}
                  style={styles.trashBtn}
                  hitSlop={8}
                >
                  <Trash2 color={theme.textMute} size={16} />
                </Pressable>
              </View>
            ))}
          </Card>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Next 30 Days</Text>
        <Card padded={false}>
          {upcoming.map((u, idx) => (
            <View key={u.bill.id} style={[styles.upRow, idx !== upcoming.length - 1 && styles.billBorder]}>
              <View style={[styles.billDot, { backgroundColor: billTypeMeta[u.bill.type].color }]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.billName}>{u.bill.name}</Text>
                <Text style={styles.billType}>
                  {u.days === 0 ? "Today" : u.days === 1 ? "Tomorrow" : `In ${u.days} days`}
                </Text>
              </View>
              <Text style={styles.billAmount}>{formatCurrency(u.bill.amount)}</Text>
            </View>
          ))}
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Monthly total</Text>
            <Text style={styles.totalValue}>{formatCurrency(monthTotal)}</Text>
          </View>
        </Card>
      </View>
      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  scroll: { padding: 18 },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  navBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: theme.cardElev },
  monthLabel: { color: theme.text, fontSize: 18, fontWeight: "700", letterSpacing: -0.3 },
  calBody: { padding: 12 },
  dowRow: { flexDirection: "row", marginBottom: 6 },
  dowText: { flex: 1, textAlign: "center", color: theme.textMute, fontSize: 11, fontWeight: "700", letterSpacing: 0.5 },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, padding: 3 },
  cellInner: { flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 12, position: "relative" },
  cellSelected: { backgroundColor: theme.accent },
  cellToday: { backgroundColor: theme.accentSoft, borderWidth: 1, borderColor: theme.accentDim },
  dayText: { color: theme.text, fontSize: 14, fontWeight: "600", fontVariant: ["tabular-nums"] },
  dayTextSelected: { color: theme.bg, fontWeight: "800" },
  dotsRow: { flexDirection: "row", gap: 2, position: "absolute", bottom: 5 },
  dotSmall: { width: 4, height: 4, borderRadius: 2 },
  legend: { flexDirection: "row", justifyContent: "center", gap: 14, marginTop: 12, marginBottom: 4 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: { width: 7, height: 7, borderRadius: 4 },
  legendText: { color: theme.textDim, fontSize: 11, fontWeight: "600" },
  section: { marginTop: 22 },
  sectionRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  sectionTitle: { color: theme.text, fontSize: 16, fontWeight: "700" },
  addBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: theme.accentSoft, borderRadius: 999, borderWidth: 1, borderColor: theme.accentDim },
  addText: { color: theme.accent, fontSize: 12, fontWeight: "700" },
  emptyDay: { color: theme.textMute, textAlign: "center", paddingVertical: 12 },
  billRow: { flexDirection: "row", alignItems: "center", padding: 14, gap: 12 },
  billBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border },
  billDot: { width: 8, height: 8, borderRadius: 4 },
  billName: { color: theme.text, fontSize: 14, fontWeight: "600" },
  billType: { color: theme.textMute, fontSize: 11, marginTop: 2 },
  billAmount: { color: theme.text, fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },
  trashBtn: { padding: 4 },
  upRow: { flexDirection: "row", alignItems: "center", padding: 14, gap: 12 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", padding: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border, backgroundColor: theme.accentSoft },
  totalLabel: { color: theme.textDim, fontSize: 13, fontWeight: "600" },
  totalValue: { color: theme.accent, fontSize: 14, fontWeight: "800", fontVariant: ["tabular-nums"] },
});
