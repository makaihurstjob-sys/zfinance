import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import type { Account } from "@/types/finance";

const SETTINGS_KEY = "z.finance.notification-settings.v1";
const SCHEDULED_IDS_KEY = "z.finance.notification-ids.v1";
const CHANNEL_ID = "due-date-reminders";
const DAY = 86400000;

export type ReminderDeliveryMode = "summary" | "staggered";

export type NotificationSettings = {
  enabled: boolean;
  reminderDays: number[];
  reminderHour: number;
  reminderMinute: number;
  deliveryMode: ReminderDeliveryMode;
};

type ReminderItem = {
  accountId: string;
  name: string;
  amount: number;
  dueAt: number;
  reminderAt: number;
  daysBefore: number;
};

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: false,
  reminderDays: [7, 3],
  reminderHour: 13,
  reminderMinute: 0,
  deliveryMode: "summary",
};

function parseCalendarDate(value: string | undefined): Date | null {
  const raw = value?.trim();
  if (!raw) return null;
  const iso = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) {
    const date = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]), 12, 0, 0, 0);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate(), 12, 0, 0, 0);
}

function money(value: number): string {
  return `$${Math.abs(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function reminderDateFor(dueDate: Date, daysBefore: number, hour: number, minute: number): Date {
  const reminder = new Date(dueDate);
  reminder.setDate(reminder.getDate() - daysBefore);
  reminder.setHours(hour, minute, 0, 0);
  return reminder;
}

function nextMonthlyDueDates(anchor: Date, monthsAhead: number): Date[] {
  const now = new Date();
  const out: Date[] = [];
  for (let i = 0; i <= monthsAhead; i += 1) {
    const base = new Date(now.getFullYear(), now.getMonth() + i, 1, 12, 0, 0, 0);
    const day = Math.min(anchor.getDate(), new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate());
    const due = new Date(base.getFullYear(), base.getMonth(), day, 12, 0, 0, 0);
    if (due.getTime() >= now.getTime() - DAY) out.push(due);
  }
  return out;
}

function buildReminderItems(accounts: Account[], settings: NotificationSettings): ReminderItem[] {
  const now = Date.now();
  return accounts.flatMap((account) => {
    if (account.category !== "credit") return [];
    const anchor = parseCalendarDate(account.minimumPaymentDate);
    if (!anchor) return [];
    const amount = account.minimumPaymentAmount ?? account.statementBalance ?? account.currentBalance;
    return nextMonthlyDueDates(anchor, 6).flatMap((dueDate) =>
      settings.reminderDays.map((daysBefore) => ({
        accountId: account.id,
        name: account.name,
        amount,
        dueAt: dueDate.getTime(),
        reminderAt: reminderDateFor(dueDate, daysBefore, settings.reminderHour, settings.reminderMinute).getTime(),
        daysBefore,
      }))
    );
  }).filter((item) => item.reminderAt > now + 30000);
}

function dateKey(ts: number): string {
  const date = new Date(ts);
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

function dueLabel(ts: number): string {
  return new Date(ts).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export async function getNotificationSettings(): Promise<NotificationSettings> {
  const raw = await AsyncStorage.getItem(SETTINGS_KEY);
  if (!raw) return DEFAULT_NOTIFICATION_SETTINGS;
  const parsed = JSON.parse(raw) as Partial<NotificationSettings>;
  return {
    ...DEFAULT_NOTIFICATION_SETTINGS,
    ...parsed,
    reminderDays: parsed.reminderDays?.length ? parsed.reminderDays : DEFAULT_NOTIFICATION_SETTINGS.reminderDays,
  };
}

export async function saveNotificationSettings(settings: NotificationSettings): Promise<void> {
  const clean = {
    ...settings,
    reminderDays: Array.from(new Set(settings.reminderDays.map((day) => Math.max(0, Math.floor(day))))).sort((a, b) => b - a),
  };
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(clean));
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: "Due date reminders",
      importance: Notifications.AndroidImportance.HIGH,
      sound: "default",
    });
  }
  const existing = await Notifications.getPermissionsAsync();
  if (existing.granted) return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

async function cancelManagedNotifications(): Promise<void> {
  const raw = await AsyncStorage.getItem(SCHEDULED_IDS_KEY);
  const ids = raw ? (JSON.parse(raw) as string[]) : [];
  await Promise.all(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined)));
  await AsyncStorage.setItem(SCHEDULED_IDS_KEY, JSON.stringify([]));
}

export async function syncDueDateNotifications(accounts: Account[], settings?: NotificationSettings): Promise<number> {
  const nextSettings = settings ?? (await getNotificationSettings());
  await cancelManagedNotifications();
  if (!nextSettings.enabled) return 0;

  const permission = await requestNotificationPermission();
  if (!permission) return 0;

  const items = buildReminderItems(accounts, nextSettings);
  const identifiers: string[] = [];

  if (nextSettings.deliveryMode === "summary") {
    const groups = new Map<string, ReminderItem[]>();
    for (const item of items) {
      const key = `${dateKey(item.reminderAt)}-${item.daysBefore}`;
      groups.set(key, [...(groups.get(key) ?? []), item]);
    }
    for (const group of groups.values()) {
      const first = group[0];
      const multiple = group.length > 1;
      const total = group.reduce((sum, item) => sum + item.amount, 0);
      const title = multiple
        ? `${group.length} payments due in ${first.daysBefore} days`
        : `${first.name} due in ${first.daysBefore} days`;
      const body = multiple
        ? `${group.map((item) => item.name).join(", ")} are due ${dueLabel(first.dueAt)}. Minimums total ${money(total)}.`
        : `${money(first.amount)} minimum payment due ${dueLabel(first.dueAt)}.`;
      const id = await Notifications.scheduleNotificationAsync({
        content: { title, body, sound: true, data: { kind: "due-date-summary" } },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: first.reminderAt,
          channelId: CHANNEL_ID,
        },
      });
      identifiers.push(id);
    }
  } else {
    const dayCounts = new Map<string, number>();
    for (const item of items) {
      const key = dateKey(item.reminderAt);
      const offset = dayCounts.get(key) ?? 0;
      dayCounts.set(key, offset + 1);
      const reminderAt = item.reminderAt + offset * 3600000;
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: `${item.name} due in ${item.daysBefore} days`,
          body: `${money(item.amount)} minimum payment due ${dueLabel(item.dueAt)}.`,
          sound: true,
          data: { kind: "due-date", accountId: item.accountId },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: reminderAt,
          channelId: CHANNEL_ID,
        },
      });
      identifiers.push(id);
    }
  }

  await AsyncStorage.setItem(SCHEDULED_IDS_KEY, JSON.stringify(identifiers));
  return identifiers.length;
}

export async function scheduleTestNotification(): Promise<void> {
  const permission = await requestNotificationPermission();
  if (!permission) throw new Error("Notifications permission was not granted.");
  await Notifications.scheduleNotificationAsync({
    content: {
      title: "Notification test",
      body: "This is how Z Finance reminders will show up.",
      sound: true,
      data: { kind: "test" },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 5,
      channelId: CHANNEL_ID,
    },
  });
}

export async function countScheduledNotifications(): Promise<number> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  return scheduled.length;
}
