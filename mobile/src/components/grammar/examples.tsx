import { useState } from "react"
import { View } from "react-native"
import { AudioButton } from "@/components/audio-button"
import { TextButton, useTranslations } from "@/components/library/translation"
import { ReadingText, useFuriganaMode } from "@/components/reading-text"
import { Heading, Text, UnderlineTabs } from "@/components/ui"
import type { GrammarExample } from "@/hooks/use-grammar"
import { readingSpans, type GrammarReading } from "@/lib/library/grammar"
import { useTheme } from "@/lib/theme"
import { RubyText } from "./ruby-text"
import { SentencePractice } from "./sentence-practice"

const modes = [
  { value: "examples", label: "Examples" },
  { value: "shadowing", label: "Shadowing" },
  { value: "dictation", label: "Dictation" },
] as const

export function Examples({ examples, readings }: { examples: GrammarExample[]; readings: GrammarReading[] }) {
  const theme = useTheme()
  const [mode, setMode] = useState<(typeof modes)[number]["value"]>("examples")
  const [furigana] = useFuriganaMode()
  const [override, setOverride] = useState<boolean>()
  const { visible: translate, show } = useTranslations()
  const showReadings = override ?? furigana !== "off"

  function renderExample(example: GrammarExample) {
    return (
      <View style={{ flex: 1, gap: 4 }}>
        {showReadings && readings.length > 0 && (override || furigana === "all") ? (
          <RubyText text={example.japanese} spans={readingSpans(example.japanese, readings)} size={20} />
        ) : (
          <ReadingText text={example.japanese} spans={example.spans} hidden={!showReadings} size={20} />
        )}
        {translate && !!example.english && <Text tone="mutedForeground">{example.english}</Text>}
      </View>
    )
  }

  return (
    <View style={{ borderTopWidth: 1, borderColor: theme.border, paddingVertical: 18 }}>
      <Heading size="lg">Sentence practice</Heading>
      <UnderlineTabs label="Sentence practice" options={modes} value={mode} onChange={setMode} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 22 }}>
        {readings.length > 0 && (
          <TextButton
            title={showReadings ? "Hide readings" : "Show readings"}
            onPress={() => setOverride(!showReadings)}
          />
        )}
        {examples.some((example) => example.english) && (
          <TextButton title={translate ? "Hide English" : "Show English"} onPress={() => show(!translate)} />
        )}
      </View>
      {mode === "examples" ? (
        examples.map((example) => (
          <View
            key={example.id}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              paddingVertical: 12,
              borderTopWidth: 1,
              borderColor: theme.border,
            }}
          >
            {renderExample(example)}
            <AudioButton text={example.japanese} />
          </View>
        ))
      ) : (
        <SentencePractice
          key={mode}
          examples={examples}
          shadow={mode === "shadowing"}
          renderExample={renderExample}
        />
      )}
    </View>
  )
}
