import { Stack, useLocalSearchParams } from "expo-router";
import { Send, Sparkles } from "lucide-react-native";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { theme } from "@/constants/theme";
import { useFinance } from "@/state/finance";

type Msg = { role: "user" | "assistant"; content: string };

const TOOLKIT_URL = process.env.EXPO_PUBLIC_TOOLKIT_URL;
const SECRET = process.env.EXPO_PUBLIC_RORK_TOOLKIT_SECRET_KEY;
const MODEL = "anthropic/claude-haiku-4.5";

export default function ChatScreen() {
  const params = useLocalSearchParams<{ insightId?: string; title?: string; body?: string }>();
  const { accounts, totals, bills, botSeries, receivables, workBlocks, maskMoneyText } = useFinance();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const scrollRef = useRef<ScrollView | null>(null);
  const startedRef = useRef<boolean>(false);

  const systemPrompt = useMemo(() => {
    const summary = {
      netWorth: totals.netWorth,
      assets: totals.assets,
      debts: totals.debts,
      accounts: accounts.map((a) => ({
        name: a.name,
        category: a.category,
        balance: a.currentBalance,
        apr: a.apr,
        creditLimit: a.creditLimit,
        statementBalance: a.statementBalance,
        minimumPaymentAmount: a.minimumPaymentAmount,
        statementDate: a.statementDate,
        minimumPaymentDate: a.minimumPaymentDate,
      })),
      monthlyBillsTotal: bills.reduce((s, b) => s + b.amount, 0),
      bills: bills.map((b) => ({ name: b.name, amount: b.amount, dueDay: b.dueDay, type: b.type })),
      receivables: receivables.map((item) => ({
        person: item.person,
        remaining: Math.max(0, item.amount - item.amountPaid),
        dueAt: item.dueAt,
        status: item.status,
      })),
      plannedWork: workBlocks.map((block) => ({
        title: block.title,
        startAt: block.startAt,
        endAt: block.endAt,
        estimatedEarnings: block.estimatedEarnings,
        status: block.status,
      })),
      botCurrent: botSeries[botSeries.length - 1]?.value ?? null,
      botStart: botSeries[0]?.value ?? null,
    };
    return `You are ᙇ, a sharp, concise personal finance advisor inside a premium dark mobile app.

Style: 2-4 short paragraphs, action-oriented, occasional bullet points, no fluff, no disclaimers about consulting professionals unless legally required, never use markdown headings.

User's full financial snapshot (all USD):
${JSON.stringify(summary, null, 2)}

Reference these numbers directly when relevant. Be specific.`;
  }, [accounts, totals, bills, receivables, workBlocks, botSeries]);

  const sendMessage = async (history: Msg[]) => {
    if (!TOOLKIT_URL || !SECRET) {
      setMessages((m) => [...m, { role: "assistant", content: "AI unavailable: missing toolkit credentials." }]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${TOOLKIT_URL}/v2/vercel/v1/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${SECRET}`,
        },
        body: JSON.stringify({
          model: MODEL,
          messages: [{ role: "system", content: systemPrompt }, ...history],
          max_tokens: 600,
        }),
      });
      if (!res.ok) {
        const t = await res.text();
        console.warn("[chat] non-200", res.status, t.slice(0, 200));
        setMessages((m) => [...m, { role: "assistant", content: `Hmm, the advisor stumbled (${res.status}). Try again in a moment.` }]);
        return;
      }
      const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      const reply = data.choices?.[0]?.message?.content ?? "No response.";
      setMessages((m) => [...m, { role: "assistant", content: reply }]);
    } catch (e) {
      console.warn("[chat] error", e);
      setMessages((m) => [...m, { role: "assistant", content: "Network hiccup. Try again." }]);
    } finally {
      setLoading(false);
    }
  };

  // Auto-prime with insight
  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    if (params.title || params.body) {
      const seed: Msg = {
        role: "user",
        content: `${params.title ?? "Help me understand this insight"}\n\n${params.body ?? ""}\n\nWhat should I do about this?`,
      };
      setMessages([seed]);
      sendMessage([seed]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSend = () => {
    const text = input.trim();
    if (!text || loading) return;
    const next: Msg[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setInput("");
    sendMessage(next);
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={90}
    >
      <Stack.Screen options={{ title: "Advisor" }} />
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scroll}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
      >
        <View style={styles.banner}>
          <Sparkles color={theme.accent} size={14} />
          <Text style={styles.bannerText}>Context: your accounts, bills, and bot snapshot</Text>
        </View>

        {messages.map((m, i) => (
          <View key={i} style={[styles.msgRow, m.role === "user" ? styles.userRow : styles.botRow]}>
            <View style={[styles.bubble, m.role === "user" ? styles.userBubble : styles.botBubble]}>
              <Text style={[styles.msgText, m.role === "user" && { color: theme.bg }]}>{maskMoneyText(m.content)}</Text>
            </View>
          </View>
        ))}
        {loading && (
          <View style={[styles.msgRow, styles.botRow]}>
            <View style={[styles.bubble, styles.botBubble, styles.typing]}>
              <ActivityIndicator color={theme.accent} size="small" />
            </View>
          </View>
        )}
      </ScrollView>

      <View style={styles.inputBar}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Ask anything…"
          placeholderTextColor={theme.textMute}
          style={styles.input}
          multiline
          maxLength={500}
          onSubmitEditing={handleSend}
        />
        <Pressable
          onPress={handleSend}
          disabled={loading || !input.trim()}
          style={[styles.sendBtn, (!input.trim() || loading) && { opacity: 0.4 }]}
        >
          <Send color={theme.bg} size={18} strokeWidth={2.5} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  scroll: { padding: 16, gap: 8 },
  banner: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: theme.accentSoft, borderColor: theme.accentDim, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, alignSelf: "center", marginBottom: 8 },
  bannerText: { color: theme.accent, fontSize: 11, fontWeight: "700" },
  msgRow: { flexDirection: "row" },
  userRow: { justifyContent: "flex-end" },
  botRow: { justifyContent: "flex-start" },
  bubble: { maxWidth: "85%", padding: 12, borderRadius: 16 },
  userBubble: { backgroundColor: theme.accent, borderBottomRightRadius: 4 },
  botBubble: { backgroundColor: theme.card, borderBottomLeftRadius: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  typing: { paddingVertical: 14, paddingHorizontal: 18 },
  msgText: { color: theme.text, fontSize: 14, lineHeight: 20 },
  inputBar: { flexDirection: "row", gap: 8, padding: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border, backgroundColor: theme.bg, alignItems: "flex-end" },
  input: { flex: 1, backgroundColor: theme.card, borderRadius: 18, padding: 12, color: theme.text, fontSize: 14, maxHeight: 120, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  sendBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: theme.accent, alignItems: "center", justifyContent: "center" },
});
