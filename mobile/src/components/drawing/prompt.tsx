import { View } from "react-native"
import type { WritingPrompt } from "@/hooks/use-drawing"
import { useTheme } from "@/lib/theme"
import { Translation } from "@/components/study-hub/translation"
import { Facts, Text } from "@/components/ui"
import { StrokeGuide } from "./stroke-guide"

const white = { color: "#ffffff" }

export function DrawingPrompt({ prompt, paused }: { prompt: WritingPrompt; paused: boolean }) {
  const theme = useTheme()
  if (prompt.mode === "kanji")
    return (
      <View style={{ backgroundColor: theme.blue, paddingHorizontal: 16, paddingVertical: 10, gap: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 18 }}>
          <Text ja size={64} maxFontSizeMultiplier={1.2} accessibilityRole="header" style={white}>
            {prompt.text}
          </Text>
          <View style={{ flexShrink: 1 }}>
            <Translation text={prompt.meanings?.join(", ")} size="lg" weight="semibold" style={white} />
            {!!prompt.onyomi && (
              <Text ja size="sm" style={white}>
                音読み　{prompt.onyomi}
              </Text>
            )}
            {!!prompt.kunyomi && (
              <Text ja size="sm" style={white}>
                訓読み　{prompt.kunyomi}
              </Text>
            )}
            <Facts
              size="sm"
              style={white}
              items={[
                !!prompt.jlpt && "JLPT N" + prompt.jlpt,
                !!prompt.stroke_count &&
                  prompt.stroke_count + (prompt.stroke_count === 1 ? " stroke" : " strokes"),
              ]}
            />
          </View>
        </View>
        <StrokeGuide paths={prompt.paths} paused={paused} />
      </View>
    )
  return (
    <View style={{ backgroundColor: theme.blue, padding: 16, gap: 4 }}>
      <Text ja center size={prompt.mode === "word" ? 38 : 24} accessibilityRole="header" style={white}>
        {prompt.text}
      </Text>
      {!!prompt.romaji && (
        <Text center style={{ color: theme.ice }}>
          {prompt.romaji}
        </Text>
      )}
      <Translation text={prompt.english} size={17} center style={white} />
      {prompt.mode === "sentence" && !!prompt.word && (
        <Text center style={white}>
          Focus word　
          <Text ja weight="semibold" style={white}>
            {prompt.word}
          </Text>
        </Text>
      )}
    </View>
  )
}
