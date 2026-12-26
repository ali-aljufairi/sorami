import { View } from "react-native"
import { readingSegments, type ReadingSpan } from "@/components/reading-text"
import { Text } from "@/components/ui"

export function RubyText({ text, spans, size }: { text: string; spans: ReadingSpan[]; size: number }) {
  const segments = readingSegments(text, spans, "all", 5)
  if (!segments)
    return (
      <Text ja size={size}>
        {text}
      </Text>
    )
  const small = Math.round(size * 0.5)
  return (
    <View
      accessible
      accessibilityLabel={text}
      accessibilityLanguage="ja-JP"
      style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "flex-end", rowGap: 4 }}
    >
      {segments.map((segment) =>
        segment.text === "\n" ? (
          <View key={segment.offset} style={{ width: "100%" }} />
        ) : (
          <View key={segment.offset} style={{ alignItems: "center" }}>
            <Text ja size={small} tone="mutedForeground" maxFontSizeMultiplier={1.3} numberOfLines={1}>
              {segment.kana ?? " "}
            </Text>
            <Text ja size={size} style={{ lineHeight: Math.round(size * 1.35) }}>
              {segment.text}
            </Text>
          </View>
        ),
      )}
    </View>
  )
}
