import { useEffect, useRef, useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { PlanGate } from "@/components/plan-gate"
import { Screen } from "@/components/ui"
import { useApiClient } from "@/hooks/use-api"
import { useSubscription } from "@/hooks/use-plan"
import { useUserSettings } from "@/hooks/use-settings"
import { quizPrompts, type QuizResponse } from "@/lib/practice/quiz"
import { useStudySound } from "@/lib/study-sounds"
import { useLeaveGuard } from "./leave-guard"
import { Question } from "./question"
import { QuizSetup } from "./quiz-setup"

export function QuizStudy() {
  const plan = useSubscription()
  const [opened, setOpened] = useState(false)
  if (plan.hasActiveSubscription && !opened) setOpened(true)
  if (opened) return <QuizSession />
  return (
    <Screen title="Quiz">
      <PlanGate feature="Quiz">{null}</PlanGate>
    </Screen>
  )
}

function QuizSession() {
  const client = useApiClient()
  const settings = useUserSettings()
  const play = useStudySound()
  const [chosenLevel, setLevel] = useState<number>()
  const [count, setCount] = useState(3)
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<number[]>([])
  const request = useRef<AbortController | undefined>(undefined)
  const level = chosenLevel ?? (settings.data?.current_jlpt_level || 5)

  const quiz = useMutation({
    retry: false,
    gcTime: 0,
    mutationFn: async (input: { level: number; num_questions: number }) => {
      const abort = new AbortController()
      request.current = abort
      const response = await client.post<QuizResponse>("/api/quiz-gen/quiz/generate", input, {
        signal: abort.signal,
      })
      return quizPrompts(response, input.num_questions)
    },
  })
  useEffect(() => () => request.current?.abort(), [])

  const prompts = quiz.data ?? []
  const prompt = prompts[index]
  useLeaveGuard(!!prompt, "This quiz isn’t saved. Leaving ends it.")

  if (prompt)
    return (
      <Question
        title="Quiz"
        prompt={prompt}
        index={index}
        total={prompts.length}
        answer={answers[index]}
        finishLabel="See score"
        onPick={(choice) =>
          setAnswers((previous) => (previous.length === index ? [...previous, choice] : previous))
        }
        onNext={() => {
          if (index + 1 === prompts.length) play("complete")
          setIndex(index + 1)
        }}
      />
    )
  return (
    <QuizSetup
      level={level}
      count={count}
      onLevel={setLevel}
      onCount={setCount}
      score={
        prompts.length
          ? {
              correct: prompts.filter((item, i) => item.correct === answers[i]).length,
              total: prompts.length,
            }
          : undefined
      }
      failed={quiz.isError}
      pending={quiz.isPending}
      ready={chosenLevel !== undefined || !settings.isPending}
      onStart={() => {
        if (quiz.isPending) return
        setIndex(0)
        setAnswers([])
        quiz.mutate({ level, num_questions: count })
      }}
    />
  )
}
