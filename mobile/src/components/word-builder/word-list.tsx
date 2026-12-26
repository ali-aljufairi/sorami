import { View } from "react-native"
import { useTheme } from "@/lib/theme"
import type { WordBuilderValidWord } from "@/types/api"
import { Translation } from "@/components/study-hub/translation"
import { Heading, Text } from "@/components/ui"

export function WordList({ words }: { words: WordBuilderValidWord[] }) {
  const theme = useTheme()
  if (!words.length) return null
  return (
    <View style={{ marginTop: 24 }}>
      <Heading size="lg" style={{ marginBottom: 8 }}>
        Words you found
      </Heading>
      {words.map((word) => (
        <View
          key={word.kanji}
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            columnGap: 14,
            borderTopWidth: 1,
            borderColor: theme.border,
            paddingVertical: 10,
          }}
        >
          <Text ja size={20} weight="bold">
            {word.kanji}
          </Text>
          <Text ja>{word.kana}</Text>
          <Translation text={word.english} style={{ flexShrink: 1 }} />
        </View>
      ))}
    </View>
  )
}
