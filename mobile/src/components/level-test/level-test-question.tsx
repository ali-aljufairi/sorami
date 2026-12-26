import { useEffect } from "react"
import { AccessibilityInfo, Pressable, View } from "react-native"
import { Button, Progress, Screen, Text } from "@/components/ui"
import {
  useAnswerLevelTest,
  type LevelTestAnswer,
  type LevelTestQuestion,
  type LevelTestState,
} from "@/hooks/use-level-test"
import { radius, useTheme } from "@/lib/theme"
import { QuestionText } from "./question-text"

const unsure = "I don’t know"

export function LevelTestQuestionView({
  test,
  question,
  onFinish,
}: {
  test: LevelTestState
  question: LevelTestQuestion
  onFinish: (id: number) => void
}) {
  const theme = useTheme()
  const answer = useAnswerLevelTest(test.id)
  const { number, total } = test
  const sending = answer.isPending || answer.isSuccess

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`Question ${number}. ${question.prompt}`)
  }, [number, question.prompt])

  function send(input: LevelTestAnswer) {
    if (sending) return
    answer.mutate(input, {
      onSuccess: (state) => {
        if (state.result) onFinish(state.id)
      },
    })
  }

  function choice(label: string, position: number, input: LevelTestAnswer) {
    return (
      <Pressable
        key={position}
        accessibilityRole="button"
        accessibilityLabel={`${position}. ${label}`}
        accessibilityState={{ disabled: sending }}
        disabled={sending}
        onPress={() => send(input)}
        android_ripple={{ color: theme.sky + "44" }}
        style={({ pressed }) => ({
          minHeight: 58,
          paddingHorizontal: 14,
          paddingVertical: 10,
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          borderWidth: 1,
          borderRadius: radius,
          borderColor: pressed ? theme.primary : theme.input,
          backgroundColor: pressed ? theme.secondary : theme.card,
          opacity: sending ? 0.6 : 1,
        })}
      >
        <Text size="sm" weight="medium" tone="mutedForeground" style={{ minWidth: 12 }}>
          {position}
        </Text>
        <Text size={label === unsure ? "lg" : 19} ja={label !== unsure} style={{ flex: 1 }}>
          {label}
        </Text>
      </Pressable>
    )
  }

  return (
    <Screen
      title="Level test"
      footer={
        answer.isError && (
          <View style={{ gap: 10 }}>
            <Text size="sm" tone="destructive" accessibilityRole="alert">
              Your answer wasn’t saved.
            </Text>
            <Button title="Try again" onPress={() => send(answer.variables)} />
          </View>
        )
      }
    >
      <View style={{ gap: 20 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <Text size="sm" weight="medium" style={{ fontVariant: ["tabular-nums"] }}>
            Question {number}
          </Text>
          <View style={{ flex: 1 }}>
            <Progress value={number - 1} max={total} label="Questions answered" />
          </View>
        </View>
        {question.passage && (
          <Text ja size={18}>
            {question.passage}
          </Text>
        )}
        <View style={{ gap: 6 }}>
          {question.target && <Text>How do you read the underlined word?</Text>}
          <QuestionText
            accessibilityRole="header"
            prompt={question.prompt}
            target={question.target}
            size={23}
            weight="semibold"
          />
        </View>
        <View accessibilityRole="list" accessibilityLabel="Answer choices" style={{ gap: 10 }}>
          {question.choices.map((label, i) => choice(label, i + 1, { number, choice: i }))}
          {choice(unsure, question.choices.length + 1, { number, unsure: true })}
        </View>
      </View>
    </Screen>
  )
}
