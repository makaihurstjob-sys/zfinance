import * as Haptics from "expo-haptics";
import { ChevronLeft, ChevronRight, X } from "lucide-react-native";
import React, { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { theme } from "@/constants/theme";

const DOW = ["S", "M", "T", "W", "T", "F", "S"];

function parseDate(value: string | undefined): Date {
  const match = value?.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (match) {
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    if (!Number.isNaN(date.getTime())) return date;
  }
  return new Date();
}

function toYmd(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function DatePickerModal({
  visible,
  value,
  title,
  onClose,
  onSelect,
}: {
  visible: boolean;
  value?: string;
  title: string;
  onClose: () => void;
  onSelect: (value: string) => void;
}) {
  const selected = useMemo(() => parseDate(value), [value]);
  const [cursor, setCursor] = useState<Date>(() => new Date(selected.getFullYear(), selected.getMonth(), 1));
  const today = new Date();

  useEffect(() => {
    if (visible) setCursor(new Date(selected.getFullYear(), selected.getMonth(), 1));
  }, [selected, visible]);

  const cells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const first = new Date(year, month, 1);
    const lastDate = new Date(year, month + 1, 0).getDate();
    const out: (number | null)[] = [];
    for (let i = 0; i < first.getDay(); i++) out.push(null);
    for (let day = 1; day <= lastDate; day++) out.push(day);
    while (out.length % 7 !== 0) out.push(null);
    return out;
  }, [cursor]);

  const monthLabel = cursor.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  const moveMonth = (delta: number) => {
    Haptics.selectionAsync().catch(() => {});
    setCursor((current) => new Date(current.getFullYear(), current.getMonth() + delta, 1));
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Pressable onPress={onClose} style={styles.iconBtn}>
              <X color={theme.textMute} size={18} />
            </Pressable>
          </View>
          <View style={styles.monthRow}>
            <Pressable onPress={() => moveMonth(-1)} style={styles.iconBtn}>
              <ChevronLeft color={theme.text} size={18} />
            </Pressable>
            <Text style={styles.monthLabel}>{monthLabel}</Text>
            <Pressable onPress={() => moveMonth(1)} style={styles.iconBtn}>
              <ChevronRight color={theme.text} size={18} />
            </Pressable>
          </View>
          <View style={styles.dowRow}>
            {DOW.map((day, index) => (
              <Text key={`${day}-${index}`} style={styles.dowText}>{day}</Text>
            ))}
          </View>
          <View style={styles.grid}>
            {cells.map((day, index) => {
              if (!day) return <View key={index} style={styles.cell} />;
              const date = new Date(cursor.getFullYear(), cursor.getMonth(), day);
              const isSelected = toYmd(date) === toYmd(selected);
              const isToday = toYmd(date) === toYmd(today);
              return (
                <Pressable
                  key={index}
                  style={styles.cell}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    onSelect(toYmd(date));
                    onClose();
                  }}
                >
                  <View style={[styles.dayCircle, isSelected && styles.daySelected, isToday && !isSelected && styles.dayToday]}>
                    <Text style={[styles.dayText, isSelected && styles.dayTextSelected, isToday && !isSelected && styles.dayTextToday]}>{day}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.62)", alignItems: "center", justifyContent: "center", padding: 20 },
  card: { width: "100%", maxWidth: 360, backgroundColor: theme.card, borderRadius: 18, padding: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  title: { color: theme.text, fontSize: 17, fontWeight: "900" },
  iconBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: theme.cardElev, alignItems: "center", justifyContent: "center" },
  monthRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 14 },
  monthLabel: { color: theme.text, fontSize: 15, fontWeight: "800" },
  dowRow: { flexDirection: "row", marginTop: 14, marginBottom: 5 },
  dowText: { flex: 1, textAlign: "center", color: theme.textMute, fontSize: 11, fontWeight: "800" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, padding: 3 },
  dayCircle: { flex: 1, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  daySelected: { backgroundColor: theme.accent },
  dayToday: { backgroundColor: theme.accentSoft, borderWidth: 1, borderColor: theme.accentDim },
  dayText: { color: theme.text, fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },
  dayTextSelected: { color: theme.bg, fontWeight: "900" },
  dayTextToday: { color: theme.accent },
});
