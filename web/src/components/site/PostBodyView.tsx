import { View } from "react-native";
import type { PostBlock } from "@/lib/post-body";
import { colors, radius } from "@/theme/tokens";
import { Heading, T } from "../ui/Typography";

const BODY = { size: 17, color: "rgba(21, 50, 35, 0.85)", leading: 1.6 } as const;

/** Renderiza os blocos do artigo (mesmas regras do site). */
export function PostBodyView({ blocks }: { blocks: PostBlock[] }) {
  return (
    <View style={{ gap: 20 }}>
      {blocks.map((b, i) => {
        if (b.type === "h2")
          return (
            <Heading key={i} size={24} style={{ paddingTop: 12 }}>
              {b.text}
            </Heading>
          );
        if (b.type === "quote")
          return (
            <View
              key={i}
              style={{ borderRadius: radius.xxl, borderLeftWidth: 4, borderLeftColor: colors.primary, backgroundColor: colors.card, paddingHorizontal: 22, paddingVertical: 18 }}
            >
              <T size={20} weight="semibold" leading={1.35}>
                “{b.text}”
              </T>
            </View>
          );
        if (b.type === "list")
          return (
            <View key={i} style={{ gap: 8 }}>
              {b.items.map((it, j) => (
                <View key={j} style={{ flexDirection: "row", gap: 12 }}>
                  <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary, marginTop: 11 }} />
                  <T {...BODY} style={{ flex: 1 }}>
                    {it}
                  </T>
                </View>
              ))}
            </View>
          );
        return (
          <T key={i} {...BODY}>
            {b.text}
          </T>
        );
      })}
    </View>
  );
}
