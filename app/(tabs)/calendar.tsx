import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Check, ChevronLeft, ChevronRight, Plus, RotateCcw, Trash2 } from "lucide-react-native";
import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Swipeable } from "react-native-gesture-handler";

import { Card } from "@/components/Card";
import { billTypeMeta, theme, type BillType } from "@/constants/theme";
import { useFinance } from "@/state/finance";
import type { Account, Bill, Receivable, WorkBlock } from "@/types/finance";

const DAYS_OF_WEEK = ["S", "M", "T", "W", "T", "F", "S"];
const DAY = 86400000;

type CalendarEvent = {
  id: string;
  name: string;
  subtitle: string;
  amount: number;
  day: number;
  type: BillType | "payment" | "work" | "receivable";
  source: "bill" | "credit" | "work" | "receivable";
  bill?: Bill;
  workBlock?: WorkBlock;
  receivable?: Receivable;
  date?: Date;
};

function parseCalendarDate(value: string | undefined): Date | null {
  const raw = value?.trim();
  if (!raw) return null;
  const iso = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) {
    const year = Number(iso[1]);
    const month = Number(iso[2]) - 1;
    const day = Number(iso[3]);
    const parsed = new Date(year, month, day);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

function diffDays(from: Date, to: Date): number {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime();
  const end = new Date(to.getFullYear(), to.getMonth(), to.getDate()).getTime();
  return Math.round((end - start) / DAY);
}

function eventColor(type: CalendarEvent["type"]): string {
  if (type === "payment") return theme.negative;
  if (type === "work") return theme.accent;
  if (type === "receivable") return theme.positive;
  return billTypeMeta[type].color;
}

function creditPaymentAmount(account: Account): number {
  return account.minimumPaymentAmount ?? account.statementBalance ?? account.currentBalance;
}

function clampDay(year: number, month: number, day: number): number {
  return Math.min(day, new Date(year, month + 1, 0).getDate());
}

function monthlyOccurrence(anchor: Date, cursor: Date): Date {
  const day = clampDay(cursor.getFullYear(), cursor.getMonth(), anchor.getDate());
  return new Date(cursor.getFullYear(), cursor.getMonth(), day);
}

function billOccurrenceForMonth(dueDay: number, cursor: Date): Date {
  const day = clampDay(cursor.getFullYear(), cursor.getMonth(), dueDay);
  return new Date(cursor.getFullYear(), cursor.getMonth(), day);
}

function calendarEventId(source: "bill" | "payment", itemId: string, date: Date): string {
  return `${source}-${itemId}-${date.getFullYear()}-${date.getMonth()}`;
}

function nextMonthlyOccurrence(anchor: Date, from: Date): Date {
  const cursor = new Date(from.getFullYear(), from.getMonth(), 1);
  let occurrence = monthlyOccurrence(anchor, cursor);
  if (diffDays(from, occurrence) < 0) {
    cursor.setMonth(cursor.getMonth() + 1);
    occurrence = monthlyOccurrence(anchor, cursor);
  }
  return occurrence;
}

function creditEventsForMonth(accounts: Account[], cursor: Date): CalendarEvent[] {
  return accounts.flatMap((account) => {
    if (account.category !== "credit") return [];
    const events: CalendarEvent[] = [];
    const statementDate = parseCalendarDate(account.statementDate);
    if (statementDate) {
      const date = monthlyOccurrence(statementDate, cursor);
      events.push({
        id: `statement-${account.id}-${cursor.getFullYear()}-${cursor.getMonth()}`,
        name: `${account.name} statement`,
        subtitle: "Statement date",
        amount: 0,
        day: date.getDate(),
        type: "statement",
        source: "credit",
        date,
      });
    }
    const paymentDate = parseCalendarDate(account.minimumPaymentDate);
    if (paymentDate) {
      const date = monthlyOccurrence(paymentDate, cursor);
      events.push({
        id: `payment-${account.id}-${cursor.getFullYear()}-${cursor.getMonth()}`,
        name: `${account.name} payment`,
        subtitle: "Minimum payment due",
        amount: creditPaymentAmount(account),
        day: date.getDate(),
        type: "payment",
        source: "credit",
        date,
      });
    }
    return events;
  });
}

function creditEventsInNext30(accounts: Account[]): { event: CalendarEvent; days: number }[] {
  const now = new Date();
  return accounts.flatMap((account) => {
    if (account.category !== "credit") return [];
    const events: { event: CalendarEvent; days: number }[] = [];
    const statementDate = parseCalendarDate(account.statementDate);
    if (statementDate) {
      const date = nextMonthlyOccurrence(statementDate, now);
      const days = diffDays(now, date);
      if (days >= 0 && days <= 30) {
        events.push({
          days,
          event: {
            id: `statement-${account.id}-${date.getFullYear()}-${date.getMonth()}`,
            name: `${account.name} statement`,
            subtitle: "Statement date",
            amount: 0,
            day: date.getDate(),
            type: "statement",
            source: "credit",
            date,
          },
        });
      }
    }
    const paymentDate = parseCalendarDate(account.minimumPaymentDate);
    if (paymentDate) {
      const date = nextMonthlyOccurrence(paymentDate, now);
      const days = diffDays(now, date);
      if (days >= 0 && days <= 30) {
        events.push({
          days,
          event: {
            id: `payment-${account.id}-${date.getFullYear()}-${date.getMonth()}`,
            name: `${account.name} payment`,
            subtitle: "Minimum payment due",
            amount: creditPaymentAmount(account),
            day: date.getDate(),
            type: "payment",
            source: "credit",
            date,
          },
        });
      }
    }
    return events;
  });
}

function workEventsForMonth(workBlocks: WorkBlock[], cursor: Date): CalendarEvent[] {
  return workBlocks
    .filter((block) => block.status === "planned")
    .filter((block) => {
      const date = new Date(block.startAt);
      return date.getFullYear() === cursor.getFullYear() && date.getMonth() === cursor.getMonth();
    })
    .map((block) => {
      const date = new Date(block.startAt);
      return {
        id: `work-${block.id}`,
        name: block.title,
        subtitle: "Planned income block",
        amount: block.estimatedEarnings,
        day: date.getDate(),
        type: "work" as const,
        source: "work" as const,
        workBlock: block,
        date,
      };
    });
}

function receivableEventsForMonth(receivables: Receivable[], cursor: Date): CalendarEvent[] {
  return receivables
    .filter((item) => item.status !== "paid" && item.dueAt !== undefined)
    .filter((item) => {
      const date = new Date(item.dueAt!);
      return date.getFullYear() === cursor.getFullYear() && date.getMonth() === cursor.getMonth();
    })
    .map((item) => {
      const date = new Date(item.dueAt!);
      return {
        id: `receivable-${item.id}`,
        name: `${item.person} owes you`,
        subtitle: item.status === "asked" ? "Follow-up sent" : "Ask for money back",
        amount: Math.max(0, item.amount - item.amountPaid),
        day: date.getDate(),
        type: "receivable" as const,
        source: "receivable" as const,
        receivable: item,
        date,
      };
    });
}

function workEventsInNext30(workBlocks: WorkBlock[]): { event: CalendarEvent; days: number }[] {
  const now = new Date();
  return workBlocks
    .filter((block) => block.status === "planned")
    .map((block) => {
      const date = new Date(block.startAt);
      return {
        days: diffDays(now, date),
        event: {
          id: `work-${block.id}`,
          name: block.title,
          subtitle: "Planned income block",
          amount: block.estimatedEarnings,
          day: date.getDate(),
          type: "work" as const,
          source: "work" as const,
          workBlock: block,
          date,
        },
      };
    })
    .filter((item) => item.days >= 0 && item.days <= 30);
}

function receivableEventsInNext30(receivables: Receivable[]): { event: CalendarEvent; days: number }[] {
  const now = new Date();
  return receivables
    .filter((item) => item.status !== "paid" && item.dueAt !== undefined)
    .map((item) => {
      const date = new Date(item.dueAt!);
      return {
        days: diffDays(now, date),
        event: {
          id: `receivable-${item.id}`,
          name: `${item.person} owes you`,
          subtitle: item.status === "asked" ? "Follow-up sent" : "Ask for money back",
          amount: Math.max(0, item.amount - item.amountPaid),
          day: date.getDate(),
          type: "receivable" as const,
          source: "receivable" as const,
          receivable: item,
          date,
        },
      };
    })
    .filter((item) => item.days >= 0 && item.days <= 30);
}

export default function CalendarScreen() {
  const {
    accounts,
    bills,
    paidCalendarEventIds,
    receivables,
    workBlocks,
    deleteBill,
    markCalendarEventPaid,
    unmarkCalendarEventPaid,
    updateWorkBlock,
    deleteWorkBlock,
    recordReceivablePayment,
    formatMoney,
    privacyMode,
    uiColors,
  } = useFinance();
  const [cursor, setCursor] = useState<Date>(() => new Date());
  const [selectedDay, setSelectedDay] = useState<number>(() => new Date().getDate());

  const allMonthEvents = useMemo<CalendarEvent[]>(() => {
    const recurringBills = bills.map((bill) => {
      const date = billOccurrenceForMonth(bill.dueDay, cursor);
      return {
        id: calendarEventId("bill", bill.id, date),
        name: bill.name,
        subtitle: billTypeMeta[bill.type].label,
        amount: bill.amount,
        day: date.getDate(),
        type: bill.type,
        source: "bill" as const,
        bill,
        date,
      };
    });
    return [
      ...recurringBills,
      ...creditEventsForMonth(accounts, cursor),
      ...workEventsForMonth(workBlocks, cursor),
      ...receivableEventsForMonth(receivables, cursor),
    ];
  }, [accounts, bills, cursor, receivables, workBlocks]);

  const monthEvents = useMemo<CalendarEvent[]>(
    () => allMonthEvents.filter((event) => !paidCalendarEventIds.includes(event.id)),
    [allMonthEvents, paidCalendarEventIds]
  );

  const monthGrid = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const first = new Date(year, month, 1);
    const lastDate = new Date(year, month + 1, 0).getDate();
    const startWeekday = first.getDay();
    const cells: ({ day: number; events: CalendarEvent[] } | null)[] = [];
    for (let i = 0; i < startWeekday; i++) cells.push(null);
    for (let d = 1; d <= lastDate; d++) {
      cells.push({ day: d, events: monthEvents.filter((event) => event.day === d) });
    }
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [cursor, monthEvents]);

  const selectedEvents = useMemo(
    () => monthEvents.filter((event) => event.day === selectedDay),
    [monthEvents, selectedDay]
  );

  const selectedDoneEvents = useMemo(
    () => allMonthEvents.filter((event) => event.day === selectedDay && paidCalendarEventIds.includes(event.id)),
    [allMonthEvents, paidCalendarEventIds, selectedDay]
  );

  const monthTotal = useMemo(
    () => monthEvents.filter((event) => event.type !== "statement" && event.type !== "work" && event.type !== "receivable").reduce((sum, event) => sum + event.amount, 0),
    [monthEvents]
  );

  const upcoming = useMemo(() => {
    const now = new Date();
    const recurring = bills.map((bill) => {
      const cursorDate = new Date(now.getFullYear(), now.getMonth(), 1);
      let date = billOccurrenceForMonth(bill.dueDay, cursorDate);
      if (diffDays(now, date) < 0) {
        cursorDate.setMonth(cursorDate.getMonth() + 1);
        date = billOccurrenceForMonth(bill.dueDay, cursorDate);
      }
      const days = diffDays(now, date);
      return {
        days,
        event: {
          id: calendarEventId("bill", bill.id, date),
          name: bill.name,
          subtitle: billTypeMeta[bill.type].label,
          amount: bill.amount,
          day: date.getDate(),
          type: bill.type,
          source: "bill" as const,
          bill,
          date,
        } satisfies CalendarEvent,
      };
    });
    return [...recurring, ...creditEventsInNext30(accounts), ...workEventsInNext30(workBlocks), ...receivableEventsInNext30(receivables)]
      .filter((item) => item.days >= 0 && item.days <= 30)
      .filter((item) => !paidCalendarEventIds.includes(item.event.id))
      .sort((a, b) => a.days - b.days)
      .slice(0, 6);
  }, [accounts, bills, paidCalendarEventIds, receivables, workBlocks]);

  const monthLabel = cursor.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const isCurrentMonth = useMemo(() => {
    const now = new Date();
    return cursor.getFullYear() === now.getFullYear() && cursor.getMonth() === now.getMonth();
  }, [cursor]);
  const todayDay = new Date().getDate();
  const isPayable = (event: CalendarEvent) => event.source === "bill" || event.type === "payment";
  const payEvent = (event: CalendarEvent) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    markCalendarEventPaid(event.id);
  };
  const renderPaidAction = (event: CalendarEvent) => (
    <Pressable style={styles.paidAction} onPress={() => payEvent(event)}>
      <Check color={theme.bg} size={18} strokeWidth={3} />
      <Text style={styles.paidActionText}>Paid</Text>
    </Pressable>
  );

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
                  style={styles.cell}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setSelectedDay(cell.day);
                  }}
                >
                  <View style={[styles.cellInner, isSelected && styles.cellSelected, isToday && !isSelected && styles.cellToday]}>
                    <Text style={[styles.dayText, isSelected && styles.dayTextSelected, isToday && !isSelected && { color: theme.accent }]}>
                      {cell.day}
                    </Text>
                    {cell.events.length > 0 && (
                      <View style={styles.dotsRow}>
                        {Array.from(new Set(cell.events.map((event) => event.type))).slice(0, 3).map((type) => (
                          <View key={type} style={[styles.dotSmall, { backgroundColor: eventColor(type) }]} />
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
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: theme.negative }]} />
          <Text style={styles.legendText}>Payment Due</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: theme.accent }]} />
          <Text style={styles.legendText}>Work</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: theme.positive }]} />
          <Text style={styles.legendText}>Owed</Text>
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>Day {selectedDay}</Text>
          <Pressable style={styles.addBtn} onPress={() => router.push("/add-bill")}>
            <Plus color={theme.accent} size={14} strokeWidth={2.5} />
            <Text style={styles.addText}>Add</Text>
          </Pressable>
        </View>
        {selectedEvents.length === 0 ? (
          <Card>
            <Text style={styles.emptyDay}>Nothing due on this day.</Text>
          </Card>
        ) : (
          <Card padded={false}>
            {selectedEvents.map((event, idx) => (
              <Swipeable
                key={event.id}
                enabled={isPayable(event)}
                overshootLeft={false}
                renderLeftActions={() => renderPaidAction(event)}
              >
                <View style={[styles.billRow, idx !== selectedEvents.length - 1 && styles.billBorder]}>
                  <View style={[styles.billDot, { backgroundColor: eventColor(event.type) }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.billName}>{event.name}</Text>
                    <Text style={styles.billType}>{event.subtitle}</Text>
                  </View>
                  <Text style={[styles.billAmount, event.type === "work" || event.type === "receivable" ? { color: privacyMode ? theme.text : uiColors.positive } : null]}>
                    {event.type === "statement" ? "" : formatMoney(event.amount)}
                  </Text>
                  {isPayable(event) && (
                    <Pressable
                      onPress={() => payEvent(event)}
                      style={styles.trashBtn}
                      hitSlop={8}
                    >
                      <Check color={theme.positive} size={16} />
                    </Pressable>
                  )}
                  {event.source === "bill" && event.bill && (
                    <Pressable
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                        deleteBill(event.bill!.id);
                      }}
                      style={styles.trashBtn}
                      hitSlop={8}
                    >
                      <Trash2 color={theme.textMute} size={16} />
                    </Pressable>
                  )}
                  {event.source === "work" && event.workBlock && (
                    <>
                      <Pressable
                        onPress={() => {
                          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
                          updateWorkBlock(event.workBlock!.id, { status: "done" });
                        }}
                        style={styles.trashBtn}
                        hitSlop={8}
                      >
                        <Check color={theme.positive} size={16} />
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                          deleteWorkBlock(event.workBlock!.id);
                        }}
                        style={styles.trashBtn}
                        hitSlop={8}
                      >
                        <Trash2 color={theme.textMute} size={16} />
                      </Pressable>
                    </>
                  )}
                  {event.source === "receivable" && event.receivable && (
                    <Pressable
                      onPress={() => {
                        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
                        recordReceivablePayment(event.receivable!.id, Math.max(0, event.receivable!.amount - event.receivable!.amountPaid), "Paid in full");
                      }}
                      style={styles.trashBtn}
                      hitSlop={8}
                    >
                      <Check color={theme.positive} size={16} />
                    </Pressable>
                  )}
                </View>
              </Swipeable>
            ))}
          </Card>
        )}
      </View>

      {selectedDoneEvents.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Finished</Text>
          <Card padded={false}>
            {selectedDoneEvents.map((event, idx) => (
              <View key={event.id} style={[styles.billRow, idx !== selectedDoneEvents.length - 1 && styles.billBorder]}>
                <View style={[styles.billDot, { backgroundColor: theme.textMute }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.doneName}>{event.name}</Text>
                  <Text style={styles.billType}>{event.subtitle}</Text>
                </View>
                <Text style={styles.doneAmount}>{event.type === "statement" ? "" : formatMoney(event.amount)}</Text>
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    unmarkCalendarEventPaid(event.id);
                  }}
                  style={styles.undoBtn}
                  hitSlop={8}
                >
                  <RotateCcw color={theme.accent} size={15} />
                  <Text style={styles.undoText}>Undo</Text>
                </Pressable>
              </View>
            ))}
          </Card>
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Next 30 Days</Text>
        <Card padded={false}>
          {upcoming.map((item, idx) => (
            <View key={`${item.event.id}-${idx}`} style={[styles.upRow, idx !== upcoming.length - 1 && styles.billBorder]}>
              <View style={[styles.billDot, { backgroundColor: eventColor(item.event.type) }]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.billName}>{item.event.name}</Text>
                <Text style={styles.billType}>
                  {item.days === 0 ? "Today" : item.days === 1 ? "Tomorrow" : `In ${item.days} days`} · {item.event.subtitle}
                </Text>
              </View>
              {item.event.type !== "statement" && (
                <Text style={[styles.billAmount, item.event.type === "work" || item.event.type === "receivable" ? { color: privacyMode ? theme.text : uiColors.positive } : null]}>
                  {formatMoney(item.event.amount)}
                </Text>
              )}
            </View>
          ))}
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Monthly total</Text>
            <Text style={styles.totalValue}>{formatMoney(monthTotal)}</Text>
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
  legend: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 12, marginTop: 12, marginBottom: 4 },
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
  paidAction: { width: 94, backgroundColor: theme.positive, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 6 },
  paidActionText: { color: theme.bg, fontSize: 13, fontWeight: "900" },
  billBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border },
  billDot: { width: 8, height: 8, borderRadius: 4 },
  billName: { color: theme.text, fontSize: 14, fontWeight: "600" },
  doneName: { color: theme.textDim, fontSize: 14, fontWeight: "700", textDecorationLine: "line-through" },
  billType: { color: theme.textMute, fontSize: 11, marginTop: 2 },
  billAmount: { color: theme.text, fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },
  doneAmount: { color: theme.textMute, fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },
  trashBtn: { padding: 4 },
  undoBtn: { height: 30, paddingHorizontal: 9, borderRadius: 15, flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: theme.accentSoft, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.accentDim },
  undoText: { color: theme.accent, fontSize: 11, fontWeight: "900" },
  upRow: { flexDirection: "row", alignItems: "center", padding: 14, gap: 12 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", padding: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border, backgroundColor: theme.accentSoft },
  totalLabel: { color: theme.textDim, fontSize: 13, fontWeight: "600" },
  totalValue: { color: theme.accent, fontSize: 14, fontWeight: "800", fontVariant: ["tabular-nums"] },
});
