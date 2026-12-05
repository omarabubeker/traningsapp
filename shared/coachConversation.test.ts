import { describe, expect, it } from "vitest";
import { groupConversations, nextMonthStartIso, type ConvMessage } from "./coachConversation";

const msg = (id: string, conv: string, at: string, role: ConvMessage["role"] = "user"): ConvMessage => ({ id, role, kind: "chat", content: id, created_at: at, conversation_id: conv });

describe("groupConversations", () => {
  const now = Date.parse("2026-12-05T12:00:00Z");

  it("räknar det senaste samtalet som pågående om det är färskt", () => {
    const r = groupConversations([msg("a", "c1", "2026-12-01T08:00:00Z"), msg("b", "c2", "2026-12-05T10:00:00Z"), msg("c", "c2", "2026-12-05T10:01:00Z", "assistant")], now);
    expect(r.current?.id).toBe("c2");
    expect(r.current?.messages.map((m) => m.id)).toEqual(["b", "c"]);
    expect(r.previous.map((c) => c.id)).toEqual(["c1"]);
  });

  it("lägger allt i historiken när senaste meddelandet är gammalt", () => {
    const r = groupConversations([msg("a", "c1", "2026-12-04T20:00:00Z")], now);
    expect(r.current).toBeNull();
    expect(r.previous).toHaveLength(1);
  });
});

describe("nextMonthStartIso", () => {
  it("ger första dagen i nästa månad, även över årsskiftet", () => {
    expect(nextMonthStartIso(new Date("2026-12-05T12:00:00Z"))).toBe("2027-01-01");
    expect(nextMonthStartIso(new Date("2026-03-31T23:00:00Z"))).toBe("2026-04-01");
  });
});
