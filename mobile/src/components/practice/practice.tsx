import { useRef, useState } from "react"
import { View } from "react-native"
import { useLocalSearchParams, useRouter } from "expo-router"
import { useAuth } from "@clerk/expo"
import { SlidersHorizontal } from "lucide-react-native"
import { PlanGate } from "@/components/plan-gate"
import { Button, IconButton, Loading, Screen, Text } from "@/components/ui"
import { useSubscription } from "@/hooks/use-plan"
import { usePractice, type Practice as PracticeState, type PracticeOptions } from "@/hooks/use-practice"
import { useUserSettings } from "@/hooks/use-settings"
import { subjects, type Subject } from "@/lib/practice/session"
import { useLeaveGuard } from "./leave-guard"
import { Question } from "./question"
import { QuestionTimer, type QuestionClock } from "./question-timer"
import { RestartSheet } from "./restart-sheet"
import { Results } from "./results"
import { Setup } from "./setup"

export function Practice({
  subject,
  review = false,
  courses = false,
}: {
  subject: Subject
  review?: boolean
  courses?: boolean
}) {
  const { userId } = useAuth()
  const plan = useSubscription()
  const settings = useUserSettings()
  const params = useLocalSearchParams<{ group?: string }>()
  const [opened, setOpened] = useState(false)
  const allowed = courses || plan.hasActiveSubscription || opened
  const title = courses ? "Course vocabulary" : subjects[subject].title + (review ? " review" : "")
  const group =
    !review && !courses && /^[1-9]\d{0,8}$/.test(params.group ?? "") ? Number(params.group) : undefined

  if (allowed && !opened && userId && !settings.isLoading) setOpened(true)
  if (!allowed)
    return (
      <Screen title={title}>
        <PlanGate feature={subjects[subject].title}>{null}</PlanGate>
      </Screen>
    )
  if (!opened || !userId)
    return (
      <Screen title={title}>
        <Loading label="Loading practice…" />
      </Screen>
    )
  return (
    <PracticeSession
      key={userId + "-" + group}
      title={title}
      userId={userId}
      profileLevel={settings.data?.current_jlpt_level || 5}
      group={group}
      {...{ subject, review, courses }}
    />
  )
}

function PracticeSession({ title, ...options }: PracticeOptions & { title: string }) {
  const { subject, review, courses } = options
  const practice = usePractice(options)
  const { session, result, index, picks, editing } = practice
  const [confirming, setConfirming] = useState(false)
  const clock = useRef<QuestionClock>({ id: "", elapsed: 0 })
  useLeaveGuard(
    !!session && !result && !practice.expired,
    "Your answers in this set haven’t been saved.",
    editing ? practice.resume : undefined,
  )

  if (session && result)
    return (
      <Results
        {...{ title, session, result, review }}
        onSettings={practice.reset}
        onRestart={() => {
          practice.reset()
          practice.launch()
        }}
      />
    )
  if (session && (practice.saving || practice.saveFailed)) return <Saving title={title} practice={practice} />

  const prompt = session?.prompts[index]
  if (!session || !prompt || editing)
    return (
      <>
        <Setup
          {...{ title, subject, review, courses, practice }}
          onStart={() => {
            if (picks.length && practice.warnBeforeRestart) setConfirming(true)
            else practice.launch()
          }}
        />
        <RestartSheet
          open={confirming}
          onResolve={(startOver, skipWarning) => {
            setConfirming(false)
            if (skipWarning) practice.setWarnBeforeRestart(false)
            if (startOver) practice.launch()
            else practice.resume()
          }}
        />
      </>
    )

  const related = prompt.passage ? session.prompts.filter((q) => q.passage === prompt.passage) : []
  return (
    <Question
      key={session.id}
      title={title}
      prompt={prompt}
      index={index}
      total={session.prompts.length}
      cards={subject === "words" || subject === "kanji"}
      answer={picks[index]}
      passagePosition={
        related.length > 1
          ? { current: related.findIndex((q) => q.id === prompt.id) + 1, total: related.length }
          : undefined
      }
      onPick={practice.pick}
      onNext={practice.next}
      right={
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          {picks[index] === undefined && (
            <QuestionTimer
              id={session.id + "-" + index}
              target={practice.active.timerDuration}
              clock={clock}
            />
          )}
          <IconButton icon={SlidersHorizontal} label="Practice settings" onPress={practice.edit} />
        </View>
      }
    />
  )
}

function Saving({ title, practice }: { title: string; practice: PracticeState }) {
  const router = useRouter()
  if (practice.saving)
    return (
      <Screen title={title}>
        <Loading label="Saving your answers…" />
      </Screen>
    )
  return (
    <Screen
      title={title}
      footer={
        <View style={{ gap: 4 }}>
          {practice.expired ? (
            <Button title="Go to Today" onPress={() => router.dismissTo("/dashboard")} />
          ) : (
            <Button title="Retry save" onPress={practice.finish} />
          )}
          <Button variant="ghost" title="Discard this set" onPress={practice.reset} />
        </View>
      }
    >
      <Text size="lg" accessibilityRole="alert">
        {practice.expired
          ? "This set can no longer be submitted. Check Today before starting another."
          : "We couldn’t confirm the save. Your answers are still here."}
      </Text>
    </Screen>
  )
}
