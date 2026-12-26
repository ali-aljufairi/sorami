import { View } from "react-native"
import { AudioButton } from "@/components/audio-button"
import { ReadingText } from "@/components/reading-text"
import { Text } from "@/components/ui"
import type { Prompt } from "@/lib/practice/session"
import { radius, useTheme } from "@/lib/theme"

export const isJapanese = (text: string) => /[\u3040-\u30ff\u3400-\u9fff]/.test(text)

export function CardPrompt({ prompt }: { prompt: Prompt }) {
  const theme = useTheme()
  return (
    <View
      style={{
        backgroundColor: theme.blue,
        minHeight: 168,
        paddingHorizontal: 16,
        paddingVertical: 18,
        gap: 12,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <View accessible accessibilityRole="header" style={{ alignSelf: "stretch", gap: 4 }}>
        {prompt.prompt.map((part, i) => (
          <Text
            key={i}
            ja={isJapanese(part)}
            center
            weight={i ? "medium" : "bold"}
            size={i ? 22 : part.length < 4 ? 68 : part.length < 12 ? 36 : 24}
            maxFontSizeMultiplier={1.3}
            style={{ color: "#ffffff" }}
          >
            {part}
          </Text>
        ))}
      </View>
      {prompt.audio && (
        <View style={{ backgroundColor: theme.sun, borderRadius: radius }}>
          <AudioButton
            key={prompt.id}
            text={prompt.audio.text}
            audioPath={prompt.audio.path}
            color={theme.ink}
          />
        </View>
      )}
    </View>
  )
}

export function Stem({ text }: { text: string }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={text}>
      <ReadingText text={text} size={23} weight="semibold" />
    </View>
  )
}
