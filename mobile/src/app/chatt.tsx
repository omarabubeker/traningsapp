import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
  type HostInstance,
  type ScrollViewInstance,
} from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import {
  ArrowUp,
  CaretDown,
  CaretRight,
  Lightning,
  NotePencil,
  WarningCircle,
} from "phosphor-react-native";
import {
  groupConversations,
  historySince,
  type Conversation,
  type ConvMessage,
} from "@shared/coachConversation";
import { EmptyState } from "@/components/EmptyState";
import { Markdown } from "@/components/Markdown";
import { Text } from "@/components/Text";
import { coachStatus, QUICK, sendToCoach } from "@/lib/coach";
import { fmtDate } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { useLoad } from "@/lib/useLoad";
import { font, radius, space, useTheme } from "@/theme";

async function loadChat() {
  const [{ data, error }, status] = await Promise.all([
    supabase
      .from("coach_messages")
      .select("id, role, kind, content, created_at, conversation_id")
      .gte("created_at", historySince())
      .order("created_at", { ascending: false })
      .limit(400),
    coachStatus().catch(() => null),
  ]);
  if (error) throw error;
  const { current, previous } = groupConversations(
    ((data ?? []) as ConvMessage[]).reverse(),
  );
  return { current: current?.messages ?? [], previous, status };
}

/** Chatten med coachen. Svaret strömmas in medan det skrivs. */
export default function ChatScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  // q skickas direkt (snabbsvar); draft fylls bara i, så att man själv väljer att skicka.
  const { q, draft } = useLocalSearchParams<{ q?: string; draft?: string }>();
  const { data, error, loading, reload } = useLoad(loadChat);
  // Under och strax efter ett samtal visas den lokala listan; annars det som hämtats.
  const [local, setLocal] = useState<ConvMessage[] | null>(null);
  const [extraPrev, setExtraPrev] = useState<Conversation[]>([]);
  const [forceNew, setForceNew] = useState(false);
  const [input, setInput] = useState(draft ?? "");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [offset, setOffset] = useState(0);
  const root = useRef<HostInstance>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const sentQ = useRef(false);

  const messages = local ?? data?.current ?? [];
  const fetchedIds = new Set((data?.previous ?? []).map((c) => c.id));
  const previous = [
    ...(data?.previous ?? []),
    ...extraPrev.filter((c) => !fetchedIds.has(c.id)),
  ];
  const status = data?.status;
  const paused = status?.quota === "out";
  const offline = status ? !status.configured : false;
  const resets = status
    ? fmtDate(status.resetsOn + "T12:00:00Z", { day: "numeric", month: "long" })
    : "";

  async function send(text: string) {
    const content = text.trim();
    if (!content || busy) return;
    setInput("");
    setFailed(false);
    setQuickOpen(false);
    setBusy(true);
    const now = new Date().toISOString();
    const base = local ?? data?.current ?? [];
    const conv = base.at(-1)?.conversation_id ?? "ny";
    const question: ConvMessage = {
      id: "fraga-" + now,
      role: "user",
      kind: "chat",
      content,
      created_at: now,
      conversation_id: conv,
    };
    const reply: ConvMessage = {
      id: "svar-" + now,
      role: "assistant",
      kind: "chat",
      content: "",
      created_at: now,
      conversation_id: conv,
    };
    setLocal([...base, question, reply]);
    try {
      await sendToCoach(content, forceNew, (acc) =>
        setLocal((m) =>
          (m ?? []).map((x) =>
            x.id === reply.id ? { ...x, content: acc } : x,
          ),
        ),
      );
      setForceNew(false);
    } catch {
      setLocal((m) => (m ?? []).filter((x) => x.id !== reply.id));
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  // Snabbsvar från Coach-fliken skickas direkt när chatten har laddats.
  const sendQuick = useEffectEvent((text: string) => send(text));
  useEffect(() => {
    if (q && data && !sentQ.current) {
      sentQ.current = true;
      sendQuick(q);
    }
  }, [q, data]);

  function newConversation() {
    if (!messages.length || busy) return;
    setExtraPrev((p) => [
      ...p,
      {
        id: messages[0].conversation_id,
        startedAt: messages[0].created_at,
        messages,
      },
    ]);
    setLocal([]);
    setForceNew(true);
    reload();
  }

  return (
    <View
      ref={root}
      style={{ flex: 1, backgroundColor: colors.bg }}
      onLayout={() => root.current?.measureInWindow((_x, y) => setOffset(y))}
    >
      <Stack.Screen
        options={{
          title: t("coach.title"),
          headerRight: messages.length
            ? () => (
                <Pressable
                  onPress={newConversation}
                  disabled={busy}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={t("coach.newChat")}
                >
                  <NotePencil size={24} color={colors.brand} />
                </Pressable>
              )
            : undefined,
        }}
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={offset}
      >
        <ScrollView
          ref={scroll}
          style={{ flex: 1 }}
          contentContainerStyle={{
            padding: space.lg,
            gap: space.md,
            flexGrow: 1,
          }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          onContentSizeChange={() =>
            scroll.current?.scrollToEnd({ animated: true })
          }
        >
          {loading && (
            <ActivityIndicator
              color={colors.muted}
              style={{ marginTop: space.xxl }}
            />
          )}
          {error && !data && (
            <EmptyState
              icon={WarningCircle}
              tone="streak"
              title={t("coach.loadError")}
            />
          )}

          {offline && (
            <Text variant="small" style={{ color: colors.danger }}>
              {t("coach.notConfigured")}
            </Text>
          )}
          {status && status.quota !== "ok" && (
            <Text variant="small" muted style={{ textAlign: "center" }}>
              {t(status.quota === "low" ? "coach.quotaLow" : "coach.quotaOut", {
                date: resets,
              })}
            </Text>
          )}

          {previous.length > 0 && (
            <View style={{ gap: space.sm }}>
              <Pressable
                onPress={() => setShowHistory((v) => !v)}
                accessibilityRole="button"
                accessibilityState={{ expanded: showHistory }}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingVertical: space.xs,
                }}
              >
                {showHistory ? (
                  <CaretDown size={14} color={colors.muted} />
                ) : (
                  <CaretRight size={14} color={colors.muted} />
                )}
                <Text variant="small" muted>
                  {t(
                    previous.length === 1
                      ? "coach.previous_one"
                      : "coach.previous_other",
                    { n: previous.length },
                  )}
                </Text>
              </Pressable>
              {showHistory &&
                [...previous]
                  .reverse()
                  .map((c) => <OldConversation key={c.id} conv={c} />)}
            </View>
          )}

          {data && messages.length === 0 && (
            <Text variant="small" muted style={{ marginTop: space.sm }}>
              {t("coach.empty")}
            </Text>
          )}

          {messages.map((m) => (
            <Bubble key={m.id} m={m} />
          ))}
          {failed && (
            <Text variant="small" style={{ color: colors.danger }}>
              {t("coach.sendError")}
            </Text>
          )}
        </ScrollView>

        {(quickOpen || (data && messages.length === 0)) && !paused && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              paddingHorizontal: space.lg,
              gap: 8,
              paddingBottom: space.sm,
            }}
            style={{ flexGrow: 0 }}
          >
            {QUICK.map((k) => (
              <Pressable
                key={k}
                onPress={() => send(t(`coach.quick.${k}`))}
                disabled={busy || offline}
                accessibilityRole="button"
                style={({ pressed }) => ({
                  borderRadius: radius.pill,
                  borderWidth: 1,
                  borderColor: colors.line,
                  backgroundColor: pressed ? colors.surface2 : colors.surface,
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  opacity: busy || offline ? 0.5 : 1,
                })}
              >
                <Text variant="small">{t(`coach.quick.${k}`)}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-end",
            gap: space.sm,
            paddingHorizontal: space.lg,
            paddingTop: space.sm,
            paddingBottom: space.lg,
            borderTopWidth: 1,
            borderTopColor: colors.line,
            backgroundColor: colors.bg,
          }}
        >
          {messages.length > 0 && !paused && (
            <Pressable
              onPress={() => setQuickOpen((v) => !v)}
              disabled={busy || offline}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={t("coach.quick.today")}
              style={{
                width: 40,
                height: 40,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Lightning
                size={22}
                color={quickOpen ? colors.brand : colors.muted}
                weight={quickOpen ? "fill" : "regular"}
              />
            </Pressable>
          )}
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder={t("coach.placeholder")}
            placeholderTextColor={colors.muted}
            editable={!offline && !paused}
            multiline
            maxLength={4000}
            accessibilityLabel={t("coach.placeholder")}
            style={{
              flex: 1,
              minHeight: 40,
              maxHeight: 120,
              borderRadius: 20,
              borderWidth: 1,
              borderColor: colors.line,
              backgroundColor: colors.surface,
              color: colors.text,
              paddingHorizontal: 14,
              paddingTop: 10,
              paddingBottom: 10,
              fontFamily: font.regular,
              fontSize: 16,
            }}
          />
          <Pressable
            onPress={() => send(input)}
            disabled={busy || !input.trim()}
            accessibilityRole="button"
            accessibilityLabel={t("coach.send")}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: colors.primary,
              opacity: busy || !input.trim() ? 0.4 : 1,
            }}
          >
            {busy ? (
              <ActivityIndicator color={colors.onPrimary} size="small" />
            ) : (
              <ArrowUp size={20} color={colors.onPrimary} weight="bold" />
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function Bubble({ m, compact }: { m: ConvMessage; compact?: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  if (m.role === "user") {
    return (
      <View
        style={{
          alignSelf: "flex-end",
          maxWidth: "85%",
          borderRadius: 18,
          borderBottomRightRadius: 6,
          backgroundColor: colors.brand + "26",
          paddingHorizontal: space.lg,
          paddingVertical: 10,
        }}
      >
        <Text variant={compact ? "small" : "body"} muted={m.kind === "weekly"}>
          {m.kind === "weekly" ? `📋 ${m.content}` : m.content}
        </Text>
      </View>
    );
  }
  return (
    <View
      style={{
        alignSelf: "flex-start",
        maxWidth: "92%",
        borderRadius: 18,
        borderBottomLeftRadius: 6,
        borderWidth: 1,
        borderColor: m.kind === "weekly" ? colors.brand + "66" : colors.line,
        backgroundColor: colors.surface,
        paddingHorizontal: space.lg,
        paddingVertical: 12,
      }}
    >
      {m.content ? (
        <Markdown text={m.content} small={compact} />
      ) : (
        <Text muted>{t("coach.thinking")}</Text>
      )}
    </View>
  );
}

function OldConversation({ conv }: { conv: Conversation }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const first = conv.messages.find((m) => m.role === "user");
  const title =
    first?.kind === "weekly"
      ? t("coach.weekly")
      : (first?.content ?? t("coach.conversation"));
  return (
    <View
      style={{
        borderRadius: 16,
        borderWidth: 1,
        borderColor: colors.line,
        backgroundColor: colors.surface,
        padding: space.md,
        gap: space.sm,
      }}
    >
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={{
          flexDirection: "row",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: space.md,
        }}
      >
        <Text variant="small" numberOfLines={1} style={{ flex: 1 }}>
          {title}
        </Text>
        <Text muted style={{ fontSize: 12 }}>
          {fmtDate(conv.startedAt, { day: "numeric", month: "short" })} ·{" "}
          {t("coach.messages", { n: conv.messages.length })}
        </Text>
      </Pressable>
      {open && conv.messages.map((m) => <Bubble key={m.id} m={m} compact />)}
    </View>
  );
}
