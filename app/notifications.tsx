import { Stack } from "expo-router";
import * as Haptics from "expo-haptics";
import { Bell, Clock, Send, SlidersHorizontal } from "lucide-react-native";
import React, { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { Card } from "@/components/Card";
import { theme } from "@/constants/theme";
import { parseNumberInput } from "@/lib/input";
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  countScheduledNotifications,
  getNotificationSettings,
  saveNotificationSettings,
  scheduleTestNotification,
  syncDueDateNotifications,
  type NotificationSettings,
  type ReminderDeliveryMode,
} from "@/lib/notifications";
import { useFinance } from "@/state/finance";

function timeLabel(settings: NotificationSettings): string {
  const date = new Date();
  date.setHours(settings.reminderHour, settings.reminderMinute, 0, 0);
  return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

export default function NotificationsScreen() {
  const { accounts } = useFinance();
  const [settings, setSettings] = useState<NotificationSettings>(DEFAULT_NOTIFICATION_SETTINGS);
  const [customDays, setCustomDays] = useState<string>("");
  const [scheduledCount, setScheduledCount] = useState<number>(0);
  const [status, setStatus] = useState<string>("Loading reminders...");

  const creditCards = useMemo(() => accounts.filter((account) => account.category === "credit"), [accounts]);

  useEffect(() => {
    (async () => {
      const saved = await getNotificationSettings();
      setSettings(saved);
      setScheduledCount(await countScheduledNotifications());
      setStatus(saved.enabled ? "Reminders are enabled." : "Reminders are off.");
    })();
  }, []);

  const persistAndSync = async (next: NotificationSettings) => {
    setSettings(next);
    await saveNotificationSettings(next);
    const count = await syncDueDateNotifications(accounts, next);
    setScheduledCount(count);
    setStatus(next.enabled ? `${count} reminders scheduled.` : "Reminders are off.");
  };

  const toggleEnabled = async () => {
    Haptics.selectionAsync().catch(() => {});
    await persistAndSync({ ...settings, enabled: !settings.enabled });
  };

  const setDeliveryMode = async (deliveryMode: ReminderDeliveryMode) => {
    Haptics.selectionAsync().catch(() => {});
    await persistAndSync({ ...settings, deliveryMode });
  };

  const addReminderDay = async () => {
    const value = Math.floor(parseNumberInput(customDays));
    if (Number.isNaN(value) || value < 0) return;
    Haptics.selectionAsync().catch(() => {});
    setCustomDays("");
    await persistAndSync({ ...settings, reminderDays: Array.from(new Set([...settings.reminderDays, value])) });
  };

  const removeReminderDay = async (day: number) => {
    if (settings.reminderDays.length <= 1) return;
    Haptics.selectionAsync().catch(() => {});
    await persistAndSync({ ...settings, reminderDays: settings.reminderDays.filter((item) => item !== day) });
  };

  const testNotification = async () => {
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await scheduleTestNotification();
      const next = { ...settings, enabled: true };
      await saveNotificationSettings(next);
      setSettings(next);
      setStatus("Test notification scheduled for 5 seconds from now.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not schedule test notification.");
    }
  };

  const reschedule = async () => {
    Haptics.selectionAsync().catch(() => {});
    const count = await syncDueDateNotifications(accounts, settings);
    setScheduledCount(count);
    setStatus(settings.enabled ? `${count} reminders scheduled.` : "Reminders are off.");
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <Stack.Screen options={{ title: "Reminders" }} />

      <Card>
        <View style={styles.heroRow}>
          <View style={styles.heroIcon}>
            <Bell color={theme.bg} size={18} strokeWidth={2.6} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>Due Date Reminders</Text>
            <Text style={styles.heroSub}>{status}</Text>
          </View>
        </View>
        <View style={styles.metaGrid}>
          <View style={styles.metaBox}>
            <Text style={styles.metaLabel}>Cards</Text>
            <Text style={styles.metaValue}>{creditCards.length}</Text>
          </View>
          <View style={styles.metaBox}>
            <Text style={styles.metaLabel}>Time</Text>
            <Text style={styles.metaValue}>{timeLabel(settings)}</Text>
          </View>
          <View style={styles.metaBox}>
            <Text style={styles.metaLabel}>Scheduled</Text>
            <Text style={styles.metaValue}>{scheduledCount}</Text>
          </View>
        </View>
        <Pressable onPress={toggleEnabled} style={[styles.primaryBtn, !settings.enabled && styles.primaryBtnMuted]}>
          <Text style={styles.primaryText}>{settings.enabled ? "Turn Reminders Off" : "Enable Reminders"}</Text>
        </Pressable>
      </Card>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Clock color={theme.accent} size={16} />
          <Text style={styles.sectionTitle}>Reminder Timing</Text>
        </View>
        <Card>
          <Text style={styles.fieldLabel}>Days Before Due Date</Text>
          <View style={styles.chips}>
            {[...settings.reminderDays].sort((a, b) => b - a).map((day) => (
              <Pressable key={day} style={styles.chip} onPress={() => removeReminderDay(day)}>
                <Text style={styles.chipText}>{day === 0 ? "Due day" : `${day} days`}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.addRow}>
            <TextInput
              value={customDays}
              onChangeText={setCustomDays}
              keyboardType="number-pad"
              placeholder="Add days"
              placeholderTextColor={theme.textMute}
              style={styles.input}
            />
            <Pressable onPress={addReminderDay} style={styles.addBtn}>
              <Text style={styles.addText}>Add</Text>
            </Pressable>
          </View>
          <Text style={styles.helper}>Defaults are 7 days and 3 days before each credit card payment due date.</Text>
        </Card>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <SlidersHorizontal color={theme.accent} size={16} />
          <Text style={styles.sectionTitle}>Same-Day Behavior</Text>
        </View>
        <Card>
          <View style={styles.modeRow}>
            {[
              { label: "Summary", value: "summary" as const },
              { label: "One Per Hour", value: "staggered" as const },
            ].map((item) => {
              const active = settings.deliveryMode === item.value;
              return (
                <Pressable key={item.value} onPress={() => setDeliveryMode(item.value)} style={[styles.modeBtn, active && styles.modeBtnActive]}>
                  <Text style={[styles.modeText, active && styles.modeTextActive]}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.helper}>
            Summary sends one notification listing everything due. One Per Hour spaces reminders apart when several land on the same day.
          </Text>
        </Card>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Tools</Text>
        <View style={styles.toolRow}>
          <Pressable style={styles.toolBtn} onPress={testNotification}>
            <Send color={theme.bg} size={15} strokeWidth={2.6} />
            <Text style={styles.toolText}>Test Notification</Text>
          </Pressable>
          <Pressable style={[styles.toolBtn, styles.secondaryTool]} onPress={reschedule}>
            <Text style={styles.secondaryToolText}>Reschedule</Text>
          </Pressable>
        </View>
      </View>

      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  scroll: { padding: 18 },
  heroRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  heroIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: theme.accent, alignItems: "center", justifyContent: "center" },
  heroTitle: { color: theme.text, fontSize: 17, fontWeight: "900" },
  heroSub: { color: theme.textDim, fontSize: 12, marginTop: 3 },
  metaGrid: { flexDirection: "row", gap: 8, marginTop: 16 },
  metaBox: { flex: 1, backgroundColor: theme.bgElev, borderRadius: 12, padding: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  metaLabel: { color: theme.textMute, fontSize: 10, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.3 },
  metaValue: { color: theme.text, fontSize: 15, fontWeight: "900", marginTop: 4 },
  primaryBtn: { height: 44, borderRadius: 14, backgroundColor: theme.accent, alignItems: "center", justifyContent: "center", marginTop: 16 },
  primaryBtnMuted: { backgroundColor: theme.cardElev, borderWidth: 1, borderColor: theme.border },
  primaryText: { color: theme.bg, fontSize: 13, fontWeight: "900", textTransform: "uppercase", letterSpacing: 0.3 },
  section: { marginTop: 24 },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  sectionTitle: { color: theme.text, fontSize: 17, fontWeight: "800" },
  fieldLabel: { color: theme.textMute, fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.3 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, backgroundColor: theme.accentSoft, borderRadius: 999, borderWidth: 1, borderColor: theme.accentDim },
  chipText: { color: theme.accent, fontSize: 12, fontWeight: "900" },
  addRow: { flexDirection: "row", gap: 10, marginTop: 12 },
  input: { flex: 1, backgroundColor: theme.bgElev, borderRadius: 12, padding: 12, color: theme.text, fontSize: 14, fontWeight: "800", borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  addBtn: { width: 76, borderRadius: 12, backgroundColor: theme.accent, alignItems: "center", justifyContent: "center" },
  addText: { color: theme.bg, fontSize: 13, fontWeight: "900" },
  helper: { color: theme.textDim, fontSize: 12, lineHeight: 17, marginTop: 12 },
  modeRow: { flexDirection: "row", gap: 8 },
  modeBtn: { flex: 1, height: 42, borderRadius: 13, backgroundColor: theme.cardElev, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: theme.border },
  modeBtnActive: { backgroundColor: theme.accent, borderColor: theme.accent },
  modeText: { color: theme.textDim, fontSize: 12, fontWeight: "900", textTransform: "uppercase", letterSpacing: 0.3 },
  modeTextActive: { color: theme.bg },
  toolRow: { flexDirection: "row", gap: 10, marginTop: 10 },
  toolBtn: { flex: 1, height: 44, borderRadius: 14, backgroundColor: theme.accent, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 7 },
  toolText: { color: theme.bg, fontSize: 12, fontWeight: "900", textTransform: "uppercase", letterSpacing: 0.2 },
  secondaryTool: { backgroundColor: theme.cardElev, borderWidth: 1, borderColor: theme.border },
  secondaryToolText: { color: theme.text, fontSize: 12, fontWeight: "900", textTransform: "uppercase", letterSpacing: 0.2 },
});
