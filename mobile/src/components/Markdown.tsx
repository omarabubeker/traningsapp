import { Fragment, type ReactNode } from "react";
import { View } from "react-native";
import { font } from "@/theme";
import { Text } from "./Text";

/** Fetstil (**…**) inuti en rad. */
function inline(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <Text key={i} style={{ fontFamily: font.bold }}>
        {part.slice(2, -2)}
      </Text>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

/** Minimal Markdown för coachens svar, som webben: rubriker, fetstil, listor och stycken. */
export function Markdown({ text, small }: { text: string; small?: boolean }) {
  const variant = small ? "small" : "body";
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const flush = () => {
    if (!list) return;
    const l = list;
    blocks.push(
      <View key={blocks.length} style={{ gap: 4 }}>
        {l.items.map((it, i) => (
          <View key={i} style={{ flexDirection: "row", gap: 8, paddingLeft: 4 }}>
            <Text variant={variant} style={{ minWidth: l.ordered ? 18 : 10 }}>
              {l.ordered ? `${i + 1}.` : "•"}
            </Text>
            <Text variant={variant} style={{ flex: 1 }}>
              {inline(it)}
            </Text>
          </View>
        ))}
      </View>,
    );
    list = null;
  };
  for (const raw of text.split("\n")) {
    const line = raw.trimEnd();
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/);
    const num = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (bullet || num) {
      const ordered = !!num;
      if (list && list.ordered !== ordered) flush();
      list ??= { ordered, items: [] };
      list.items.push((bullet ?? num)![1]);
      continue;
    }
    flush();
    if (!line.trim()) continue;
    const h = line.match(/^#{1,4}\s+(.*)$/);
    blocks.push(
      <Text key={blocks.length} variant={variant} style={h ? { fontFamily: font.semibold } : undefined}>
        {inline(h ? h[1] : line)}
      </Text>,
    );
  }
  flush();
  return <View style={{ gap: 8 }}>{blocks}</View>;
}
