import { useState, type ReactNode } from "react"
import { View } from "react-native"
import { CircleAlert, CircleCheck } from "lucide-react-native"
import { AudioButton } from "@/components/audio-button"
import { TextButton } from "@/components/library/translation"
import { Field, Text } from "@/components/ui"
import type { GrammarExample } from "@/hooks/use-grammar"
import { spelling } from "@/lib/library/grammar"
import { useTheme } from "@/lib/theme"
import { ShadowRecording } from "./shadow-recording"

export function SentencePractice({
  examples,
  shadow,
  renderExample,
}: {
  examples: GrammarExample[]
  shadow: boolean
  renderExample: (example: GrammarExample) => ReactNode
}) {
  const [index, setIndex] = useState(0)
  const example = examples[index] ?? examples[0]
  return (
    <View style={{ gap: 10 }}>
      <Text size="sm" weight="semibold" tone="primary" accessibilityLiveRegion="polite">
        Sentence {index + 1} of {examples.length}
      </Text>
      <Sentence key={example.id} example={example} shadow={shadow}>
        {renderExample(example)}
      </Sentence>
      {examples.length > 1 && (
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <TextButton
            title="Previous"
            label="Previous sentence"
            disabled={!index}
            onPress={() => setIndex(index - 1)}
          />
          <TextButton
            title={index + 1 === examples.length ? "Start over" : "Next sentence"}
            onPress={() => setIndex((index + 1) % examples.length)}
          />
        </View>
      )}
    </View>
  )
}

function Sentence({
  example,
  shadow,
  children,
}: {
  example: GrammarExample
  shadow: boolean
  children: ReactNode
}) {
  const [answer, setAnswer] = useState("")
  const [shown, setShown] = useState(shadow)
  const written = !shadow && !!spelling(answer)
  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <AudioButton text={example.japanese} size={28} />
        {shadow && <Text style={{ flex: 1 }}>Speak along with the audio.</Text>}
      </View>
      {!shadow && (
        <Field
          ja
          label="Type what you hear in Japanese"
          defaultValue=""
          multiline
          autoCorrect={false}
          onChangeText={(text) => {
            setShown(false)
            setAnswer(text)
          }}
          style={{ minHeight: 76, fontSize: 18, textAlignVertical: "top" }}
        />
      )}
      <TextButton
        title={shown ? "Hide sentence" : written ? "Check spelling" : "Show sentence"}
        expanded={shown}
        onPress={() => setShown(!shown)}
      />
      {shown && (
        <View style={{ gap: 10, paddingBottom: 6 }}>
          {written && <Result matches={spelling(answer) === spelling(example.japanese)} />}
          <View style={{ flexDirection: "row" }}>{children}</View>
        </View>
      )}
      {shadow && <ShadowRecording />}
    </>
  )
}

function Result({ matches }: { matches: boolean }) {
  const theme = useTheme()
  const Icon = matches ? CircleCheck : CircleAlert
  return (
    <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", gap: 8 }}>
      <Icon size={20} color={matches ? theme.success : theme.destructive} style={{ marginTop: 2 }} />
      <Text weight="semibold" tone={matches ? "success" : "destructive"} style={{ flex: 1 }}>
        {matches ? "Your spelling matches." : "The spelling differs."}
      </Text>
    </View>
  )
}
