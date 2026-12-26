import { useRef, type ReactNode } from "react"
import {
  AccessibilityInfo,
  ScrollView,
  type ScrollViewInstance,
  useWindowDimensions,
  View,
} from "react-native"
import { ArrowRight, Check, X } from "lucide-react-native"
import { Button, Progress, Screen, Text } from "@/components/ui"
import { useAutoAdvance } from "@/hooks/use-auto-advance"
import { targetBlank } from "@/lib/practice/passage"
import type { Prompt } from "@/lib/practice/session"
import { useStudySound } from "@/lib/study-sounds"
import { useTheme } from "@/lib/theme"
import { Answers } from "./answers"
import { Feedback } from "./feedback"
import { Passage } from "./passage"
import { CardPrompt, isJapanese, Stem } from "./prompt"

type Props = {
  title: string
  right?: ReactNode
  prompt: Prompt
  index: number
  total: number
  cards?: boolean
  answer?: number
  finishLabel?: string
  passagePosition?: { current: number; total: number }
  onPick: (choice: number) => void
  onNext: () => void
}

function Body({
  prompt,
  cards = false,
  answer,
  passagePosition,
  onPick,
}: Pick<Props, "prompt" | "cards" | "answer" | "passagePosition" | "onPick">) {
  const play = useStudySound()
  const wide = useWindowDimensions().width >= 700
  const scroller = useRef<ScrollViewInstance>(null)
  const viewport = useRef(0)
  const offset = useRef(0)
  const target = prompt.passage ? targetBlank(prompt.passage, prompt.prompt[0]) : undefined

  function pick(choice: number) {
    if (answer !== undefined) return
    const correct = choice === prompt.correct
    play(correct ? "correct" : "wrong")
    AccessibilityInfo.announceForAccessibility(
      correct ? "Correct!" : "The answer is " + prompt.options[prompt.correct] + ".",
    )
    onPick(choice)
  }

  const questions = (
    <ScrollView
      ref={scroller}
      style={{ flex: prompt.passage ? 6 : 1 }}
      contentContainerStyle={{ gap: 16, paddingTop: 12, paddingBottom: 24 }}
      scrollEventThrottle={32}
      onScroll={(event) => {
        offset.current = event.nativeEvent.contentOffset.y
      }}
      onLayout={(event) => {
        viewport.current = event.nativeEvent.layout.height
      }}
    >
      {passagePosition && (
        <Text size="sm" weight="medium" tone="mutedForeground">
          Passage question {passagePosition.current} of {passagePosition.total}
        </Text>
      )}
      {target && <Text weight="bold">Answer blank [{target.number}]</Text>}
      {cards ? <CardPrompt prompt={prompt} /> : !target?.only && <Stem text={prompt.prompt[0]} />}
      <Answers prompt={prompt} answer={answer} plain={cards} onPick={pick} />
      {answer !== undefined && (
        <View
          onLayout={(event) => {
            const y = event.nativeEvent.layout.y - viewport.current * 0.6
            if (y > offset.current) scroller.current?.scrollTo({ y, animated: false })
          }}
        >
          <Feedback prompt={prompt} answer={answer} />
        </View>
      )}
    </ScrollView>
  )
  if (!prompt.passage) return questions
  return (
    <View style={{ flex: 1, flexDirection: wide ? "row" : "column", gap: wide ? 24 : 0 }}>
      <View style={{ flex: wide ? 6 : 5 }}>
        <Passage text={prompt.passage} target={target} />
      </View>
      {questions}
    </View>
  )
}

export function Question({
  title,
  right,
  index,
  total,
  finishLabel = "Save and finish",
  onNext,
  ...body
}: Props) {
  const theme = useTheme()
  const { prompt, answer, cards } = body
  const answered = answer !== undefined
  const success = answer === prompt.correct
  const Icon = success ? Check : X
  useAutoAdvance(success && index < total - 1, onNext)
  return (
    <Screen
      title={title}
      right={right}
      scroll={false}
      footer={
        <View style={{ gap: 10 }}>
          {answered && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Icon size={20} color={success ? theme.success : theme.destructive} />
              <Text
                weight="semibold"
                ja={!success && isJapanese(prompt.options[prompt.correct])}
                tone={success ? "success" : "destructive"}
                numberOfLines={2}
                style={{ flex: 1 }}
              >
                {success ? "Correct!" : "The answer is " + prompt.options[prompt.correct] + "."}
              </Text>
            </View>
          )}
          <Button
            title={index === total - 1 ? finishLabel : cards ? "Next card" : "Next question"}
            disabled={!answered}
            onPress={onNext}
            trailing={answered ? <ArrowRight size={20} color={theme.primaryForeground} /> : undefined}
          />
        </View>
      }
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingTop: 12, paddingBottom: 4 }}>
        <Text size="sm" weight="medium" style={{ fontVariant: ["tabular-nums"] }}>
          {index + 1} of {total}
        </Text>
        <View style={{ flex: 1 }}>
          <Progress value={index + Number(answered)} max={total} label="Questions answered" />
        </View>
      </View>
      <Body key={index} {...body} />
    </Screen>
  )
}
