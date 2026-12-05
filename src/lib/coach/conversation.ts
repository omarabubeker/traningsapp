import "server-only";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { KEEP_DAYS, NEW_CONVERSATION_AFTER_MS } from "@shared/coachConversation";

export { groupConversations, historySince, KEEP_DAYS, NEW_CONVERSATION_AFTER_MS, type Conversation, type ConvMessage } from "@shared/coachConversation";

/** Pågående samtal, eller ett nytt om det gått länge sedan senaste meddelandet. */
export async function currentConversation(supabase: SupabaseClient, forceNew = false): Promise<string> {
  if (forceNew) return randomUUID();
  const { data: last } = await supabase
    .from("coach_messages")
    .select("conversation_id, created_at")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!last || Date.now() - Date.parse(last.created_at) > NEW_CONVERSATION_AFTER_MS) return randomUUID();
  return last.conversation_id as string;
}

export async function pruneOldMessages(supabase: SupabaseClient) {
  const cutoff = new Date(Date.now() - KEEP_DAYS * 864e5).toISOString();
  await supabase.from("coach_messages").delete().lt("created_at", cutoff);
}
