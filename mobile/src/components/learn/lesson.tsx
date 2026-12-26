import { useState } from "react"
import { View } from "react-native"
import { useRouter } from "expo-router"
import { ArrowRight, List, Volume2, VolumeX } from "lucide-react-native"
import { useTranslations } from "@/components/library/translation"
import { Button, IconButton, Screen } from "@/components/ui"
import { stopAudio } from "@/lib/audio"
import type { IntroLesson } from "@/lib/intro-lessons"
import { useRecordLesson } from "@/lib/library/completion"
import { playStudySound, useSoundSetting, useStudySound } from "@/lib/study-sounds"
import { useTheme } from "@/lib/theme"
import { LessonFinish, LessonNextStep } from "./lesson-finish"
import { LessonFeedback, LessonQuiz } from "./lesson-quiz"
import { LessonWords } from "./lesson-words"

export function Lesson({ lesson, onLeave }: { lesson: IntroLesson; onLeave: () => void }) {
  const theme = useTheme()
  const router = useRouter()
  const record = useRecordLesson()
  const play = useStudySound()
  const translations = useTranslations()
  const [step, setStep] = useState(-1)
  const [missed, setMissed] = useState<number[]>([])
  const [guesses, setGuesses] = useState<string[]>([])
  const { words, slug } = lesson
  const title = lesson.level ? lesson.name + " sample" : lesson.name
  const forward = <ArrowRight size={19} color={theme.primaryForeground} />

  function move(to: number) {
    if (to === words.length) {
      play("complete")
      record(slug)
    }
    setStep(to)
    setGuesses([])
    if (to < 1) setMissed([])
  }

  if (step < 0)
    return (
      <Screen
        key="words"
        title={title}
        onBack={onLeave}
        footer={
          <Button
            title="Test yourself"
            variant="sun"
            trailing={<ArrowRight size={19} color={theme.ink} />}
            onPress={() => move(0)}
          />
        }
      >
        <LessonWords lesson={lesson} translations={translations} />
      </Screen>
    )

  if (step >= words.length)
    return (
      <Screen
        key="finish"
        title={title}
        onBack={onLeave}
        footer={<LessonNextStep lesson={lesson} onRepeat={() => move(-1)} />}
      >
        <LessonFinish
          lesson={lesson}
          missed={missed}
          english={translations.visible}
          onBrowse={() => router.dismissTo("/learn")}
          onLesson={(next) => router.replace({ pathname: "/learn/[slug]", params: { slug: next } })}
        />
      </Screen>
    )

  const answer = words[step][2]
  const correct = guesses.includes(answer)
  function guess(choice: string) {
    if (correct || guesses.includes(choice)) return
    stopAudio()
    play(choice === answer ? "correct" : guesses.length ? "retry" : "wrong")
    if (choice !== answer) setMissed((previous) => (previous.includes(step) ? previous : [...previous, step]))
    setGuesses((previous) => [...previous, choice])
  }
  return (
    <Screen
      key="quiz"
      title={title}
      onBack={onLeave}
      right={
        <View style={{ flexDirection: "row" }}>
          <IconButton icon={List} label="Review the list" onPress={() => move(-1)} />
          <SoundToggle />
        </View>
      }
      footer={
        <View style={{ gap: 10 }}>
          <LessonFeedback lesson={lesson} step={step} guesses={guesses} english={translations.visible} />
          <Button
            title={step + 1 === words.length ? "See results" : "Next"}
            disabled={!correct}
            trailing={forward}
            onPress={() => move(step + 1)}
          />
        </View>
      }
    >
      <LessonQuiz lesson={lesson} step={step} guesses={guesses} onGuess={guess} />
    </Screen>
  )
}

function SoundToggle() {
  const [enabled, setEnabled] = useSoundSetting()
  return (
    <IconButton
      icon={enabled ? Volume2 : VolumeX}
      label="Study sounds"
      accessibilityRole="switch"
      accessibilityState={{ checked: enabled }}
      onPress={() => {
        setEnabled(!enabled)
        if (!enabled) void playStudySound("correct")
      }}
    />
  )
}
