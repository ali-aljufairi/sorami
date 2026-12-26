import { useEffect, useRef } from "react"
import { AccessibilityInfo, Pressable, ScrollView, View, type ScrollViewInstance } from "react-native"
import { useReducedMotion } from "react-native-reanimated"
import { ArrowRight, Check, CircleCheck, CircleX, X } from "lucide-react-native"
import { ReadingText } from "@/components/reading-text"
import { Button, Progress, Screen, Text } from "@/components/ui"
import { useAutoAdvance } from "@/hooks/use-auto-advance"
import type { ClipPrompt } from "@/lib/clips/session"
import { gutter, useTheme } from "@/lib/theme"
import { ClipOptions, useClipAutoplay } from "./clip-options"
import { ClipPlayer } from "./clip-player"

const japanese = /[\u3040-\u30ff\u3400-\u9fff]/

function Answer({
  text,
  number,
  state,
  hideReading,
  disabled,
  onPress,
}: {
  text: string
  number: number
  state: "open" | "correct" | "wrong" | "other"
  hideReading: boolean
  disabled: boolean
  onPress: () => void
}) {
  const theme = useTheme()
  const color = state === "correct" ? theme.success : state === "wrong" ? theme.destructive : theme.foreground
  const Icon = state === "correct" ? Check : state === "wrong" ? X : ArrowRight
  const verdict = state === "correct" ? ", correct answer" : state === "wrong" ? ", your answer" : ""
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={number + ". " + text + verdict}
      accessibilityLanguage={japanese.test(text) ? "ja-JP" : undefined}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={{ color: theme.sky + "33" }}
      style={({ pressed }) => ({
        minHeight: 64,
        paddingVertical: 12,
        paddingHorizontal: 10,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        borderTopWidth: 1,
        borderTopColor: theme.border,
        opacity: pressed ? 0.75 : 1,
      })}
    >
      <View style={{ width: 20 }}>
        <Text size="sm" weight="semibold" maxFontSizeMultiplier={1.2}>
          {number}
        </Text>
      </View>
      <View style={{ flex: 1 }}>
        {japanese.test(text) ? (
          <ReadingText text={text} hidden={hideReading} size="lg" style={{ color }} />
        ) : (
          <Text size="lg" weight="medium" style={{ color }}>
            {text}
          </Text>
        )}
      </View>
      {state !== "other" && <Icon size={20} color={state === "open" ? theme.mutedForeground : color} />}
    </Pressable>
  )
}

function Verdict({ prompt, answer }: { prompt: ClipPrompt; answer: number }) {
  const theme = useTheme()
  const correct = answer === prompt.correct
  const Icon = correct ? CircleCheck : CircleX
  const color = correct ? theme.success : theme.destructive
  return (
    <View style={{ gap: 8, marginTop: 18 }}>
      <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
        <Icon size={22} color={color} style={{ marginTop: 2 }} />
        <View style={{ flex: 1 }}>
          <Text size="lg" weight="bold" style={{ color }}>
            {correct ? "Correct!" : "The answer is"}
          </Text>
          {!correct && (
            <ReadingText text={prompt.options[prompt.correct]} weight="bold" size="lg" style={{ color }} />
          )}
        </View>
      </View>
      {prompt.explanation ? <ReadingText text={prompt.explanation} size="lg" /> : null}
    </View>
  )
}

export function ClipQuestion({
  prompt,
  index,
  total,
  answer,
  onPick,
  onNext,
  onLeave,
}: {
  prompt: ClipPrompt
  index: number
  total: number
  answer?: number
  onPick: (choice: number) => void
  onNext: () => void
  onLeave: () => void
}) {
  const scroll = useRef<ScrollViewInstance>(null)
  const reveal = useRef(false)
  const reduced = useReducedMotion()
  const [autoplay] = useClipAutoplay()
  const answered = answer !== undefined
  useAutoAdvance(answer === prompt.correct && index < total - 1, onNext)
  const hideReading = prompt.type === "word_reading" && !answered

  useEffect(() => {
    if (!answered) return
    reveal.current = true
    const correct = answer === prompt.correct
    AccessibilityInfo.announceForAccessibility(
      correct ? "Correct!" : "The answer is " + prompt.options[prompt.correct],
    )
  }, [answered, answer, prompt])

  return (
    <Screen
      title="Clips"
      onBack={onLeave}
      scroll={false}
      padded={false}
      right={
        <Text
          weight="semibold"
          tone="mutedForeground"
          style={{ paddingHorizontal: 12 }}
          accessibilityLabel={`Question ${index + 1} of ${total}`}
        >
          {index + 1} of {total}
        </Text>
      }
      footer={
        answered ? (
          <Button
            title={index === total - 1 ? "Save and finish" : "Next question"}
            icon={ArrowRight}
            onPress={onNext}
          />
        ) : undefined
      }
    >
      <ScrollView
        ref={scroll}
        contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 14, paddingBottom: 32 }}
        onContentSizeChange={() => {
          if (!reveal.current) return
          reveal.current = false
          scroll.current?.scrollToEnd({ animated: !reduced })
        }}
      >
        <Progress value={index + Number(answered)} max={total} label="Questions answered" />
        <View
          accessible
          accessibilityRole="header"
          accessibilityLabel={prompt.question}
          style={{ marginTop: 14 }}
        >
          {japanese.test(prompt.question) ? (
            <ReadingText text={prompt.question} hidden={hideReading} weight="bold" size={24} />
          ) : (
            <Text weight="bold" size={24}>
              {prompt.question}
            </Text>
          )}
        </View>
        <ClipOptions />
        <ClipPlayer key={prompt.id} clip={prompt.clip} autoplay={autoplay} />
        {(prompt.type === "cloze" || prompt.type === "meaning") && (
          <View style={{ marginTop: 16 }}>
            <ReadingText text={prompt.text} size="xl" />
          </View>
        )}
        <View style={{ marginTop: 14 }} accessibilityLabel="Answer choices">
          {prompt.options.map((text, i) => (
            <Answer
              key={i}
              text={text}
              number={i + 1}
              hideReading={hideReading}
              disabled={answered}
              state={!answered ? "open" : i === prompt.correct ? "correct" : i === answer ? "wrong" : "other"}
              onPress={() => onPick(i)}
            />
          ))}
        </View>
        {answered && <Verdict prompt={prompt} answer={answer} />}
      </ScrollView>
    </Screen>
  )
}
