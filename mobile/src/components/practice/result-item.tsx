import { useState } from "react"
import { View } from "react-native"
import { Check, X } from "lucide-react-native"
import { ReadingText } from "@/components/reading-text"
import { Button, Text } from "@/components/ui"
import type { Prompt, Score } from "@/lib/practice/session"
import { useTheme } from "@/lib/theme"
import { Explanation } from "./feedback"

export function ResultItem({ prompt, answer }: { prompt: Prompt; answer: Score["results"][number] }) {
  const theme = useTheme()
  const [reading, setReading] = useState(false)
  const Icon = answer.is_correct ? Check : X
  return (
    <View
      style={{
        flexDirection: "row",
        gap: 14,
        paddingVertical: 16,
        borderBottomWidth: 1,
        borderColor: theme.border,
      }}
    >
      <Icon
        size={20}
        color={answer.is_correct ? theme.success : theme.destructive}
        accessibilityLabel={answer.is_correct ? "Correct" : "Incorrect"}
        style={{ marginTop: 6 }}
      />
      <View style={{ flex: 1, gap: 8 }}>
        <View>
          {prompt.prompt.map((part, index) => (
            <ReadingText key={index} text={part} size="lg" weight="semibold" />
          ))}
        </View>
        {!answer.is_correct && (
          <View style={{ gap: 2 }}>
            <Text size="sm" tone="mutedForeground">
              You chose
            </Text>
            <ReadingText text={prompt.options[answer.user_answer]} tone="destructive" />
          </View>
        )}
        <View style={{ gap: 2 }}>
          <Text size="sm" tone="mutedForeground">
            Correct answer
          </Text>
          <ReadingText text={prompt.options[answer.correct_index]} tone="success" />
        </View>
        {!!prompt.explanation && <Explanation text={prompt.explanation} />}
        {!!prompt.passage && (
          <View style={{ alignItems: "flex-start", gap: 8 }}>
            <Button
              variant="ghost"
              title={reading ? "Hide passage" : "Read passage"}
              accessibilityState={{ expanded: reading }}
              onPress={() => setReading(!reading)}
            />
            {reading && <ReadingText text={prompt.passage} />}
          </View>
        )}
      </View>
    </View>
  )
}
