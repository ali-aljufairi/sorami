import { useEffect } from "react"
import { AccessibilityInfo, Platform, Pressable, View } from "react-native"
import { Check, X } from "lucide-react-native"
import Animated, { FadeIn, ReduceMotion } from "react-native-reanimated"
import { Mochi } from "@/components/mochi"
import { Heading, Progress, Text } from "@/components/ui"
import type { IntroLesson } from "@/lib/intro-lessons"
import { lessonOptions } from "@/lib/library/lesson"
import { radius, useTheme } from "@/lib/theme"
import { Listen } from "./listen"

type Props = { lesson: IntroLesson; step: number; guesses: string[] }

export function LessonQuiz({
  lesson,
  step,
  guesses,
  onGuess,
}: Props & { onGuess: (choice: string) => void }) {
  const { words, level, slug } = lesson
  const [term, , answer] = words[step]
  const correct = guesses.includes(answer)
  return (
    <View style={{ gap: 18 }}>
      <Progress
        value={step + Number(correct)}
        max={words.length}
        label={`Question ${step + 1} of ${words.length}`}
      />
      <Animated.View
        key={step}
        entering={FadeIn.duration(180).reduceMotion(ReduceMotion.System)}
        style={{ gap: 18 }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Heading size="xl" style={{ flex: 1 }}>
            {level ? "What does this mean?" : "Which sound is this?"}
          </Heading>
          <Mochi pose={correct ? "cheer" : guesses.length ? "think" : "hello"} width={88} />
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 }}>
          <Text ja weight="bold" size={level ? 60 : 88} maxFontSizeMultiplier={1.2}>
            {term}
          </Text>
          <Listen slug={slug} index={step} term={term} size={32} />
        </View>
        <View style={{ flexDirection: level ? "column" : "row", gap: 10 }}>
          {lessonOptions(words, step).map((choice) => (
            <Choice
              key={choice}
              choice={choice}
              large={!level}
              result={guesses.includes(choice) ? (choice === answer ? "right" : "wrong") : undefined}
              disabled={correct || guesses.includes(choice)}
              onPress={() => onGuess(choice)}
            />
          ))}
        </View>
      </Animated.View>
    </View>
  )
}

function Choice({
  choice,
  large,
  result,
  disabled,
  onPress,
}: {
  choice: string
  large: boolean
  result?: "right" | "wrong"
  disabled: boolean
  onPress: () => void
}) {
  const theme = useTheme()
  const color = result === "right" ? theme.success : result === "wrong" ? theme.destructive : theme.input
  const Icon = result === "right" ? Check : X
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        choice + (result === "right" ? ", correct" : result === "wrong" ? ", try again" : "")
      }
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={{ color: theme.sky + "55" }}
      style={({ pressed }) => ({
        flex: large ? 1 : undefined,
        minHeight: large ? 72 : 58,
        paddingHorizontal: 16,
        paddingVertical: 10,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: large ? "center" : "space-between",
        gap: 8,
        borderWidth: 1,
        borderColor: color,
        borderRadius: radius,
        backgroundColor: pressed ? theme.secondary : theme.card,
        opacity: disabled && !result ? 0.55 : 1,
      })}
    >
      <Text weight="semibold" size={large ? "title" : "lg"} style={{ flexShrink: 1 }}>
        {choice}
      </Text>
      {result && <Icon size={22} strokeWidth={2.6} color={color} />}
    </Pressable>
  )
}

export function LessonFeedback({ lesson, step, guesses, english }: Props & { english: boolean }) {
  const theme = useTheme()
  const { words, level } = lesson
  const [, sound, answer, example, meaning] = words[step]
  const correct = guesses.includes(answer)
  const tries = guesses.length
  const hint = level ? "means" : "sounds like"
  const spoken = correct
    ? "Correct. " + example + (english ? ", " + meaning : "")
    : "Try again. " + sound + " " + hint + " " + answer
  useEffect(() => {
    if (tries && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(spoken)
  }, [tries, spoken])
  return (
    <View accessibilityLiveRegion="polite" style={{ minHeight: 54, justifyContent: "center" }}>
      {correct ? (
        <>
          <Text weight="bold" tone="success">
            Correct
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 14 }}>
            <Text ja>{example}</Text>
            {english && <Text>{meaning}</Text>}
          </View>
        </>
      ) : tries ? (
        <Text>
          Try again. <Text ja>{sound}</Text> {hint} <Text weight="bold">{answer}</Text>.
        </Text>
      ) : level ? (
        <Text ja size="lg" style={{ color: theme.mutedForeground }}>
          {sound}
        </Text>
      ) : null}
    </View>
  )
}
