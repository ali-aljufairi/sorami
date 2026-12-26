import { useRef, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import * as z from "zod"
import { useApi } from "@/hooks/use-api"
import { planKey } from "@/hooks/use-plan"
import { ApiError } from "@/lib/api-client"
import { usePreference } from "@/lib/preferences"
import {
  configure,
  forGroup,
  initialPreferences,
  remember,
  type Preferences,
} from "@/lib/practice/preferences"
import { begin, save, SessionContentError, type Session, type Subject } from "@/lib/practice/session"
import { useStudySound } from "@/lib/study-sounds"

export type PracticeOptions = {
  subject: Subject
  review: boolean
  courses: boolean
  group?: number
  profileLevel: number
  userId: string
}

const warnSetting = z.boolean()
const refreshed = ["words", "kanji", "grammar", "reading", "flashcards"]

export function usePractice({ subject, review, courses, group, profileLevel, userId }: PracticeOptions) {
  const api = useApi()
  const cache = useQueryClient()
  const play = useStudySound()
  const [draft, setDraft] = useState(() => {
    const saved = initialPreferences(subject, review, profileLevel, userId)
    return group ? forGroup(saved, group) : saved
  })
  const [active, setActive] = useState(draft)
  const [session, setSession] = useState<Session | null>(null)
  const [index, setIndex] = useState(0)
  const [picks, setPicks] = useState<number[]>([])
  const [editing, setEditing] = useState(false)
  const [warnBeforeRestart, setWarnBeforeRestart] = usePreference("warn-before-restart", warnSetting, true)
  const inFlight = useRef(false)
  const keepsSettings = !review && !courses && !group

  const submit = useMutation({
    mutationFn: ({ run, answers }: { run: Session; answers: number[] }) => save(api, run, answers),
    retry: false,
    onSuccess: () => {
      const personal = [["dashboard", userId], ["mochi", userId], planKey(userId)]
      for (const queryKey of [...personal, ...refreshed.map((key) => [key])])
        void cache.invalidateQueries({ queryKey })
    },
    onSettled: () => {
      inFlight.current = false
    },
  })

  const start = useMutation({
    mutationFn: (options: Preferences) => begin(api, configure(subject, options, review)),
    retry: false,
    onSuccess: (run, options) => {
      if (keepsSettings) remember(subject, options, true, userId)
      setSession(run)
      setActive(options)
      setIndex(0)
      setPicks([])
      setEditing(false)
      submit.reset()
    },
    onSettled: () => {
      inFlight.current = false
    },
  })

  function launch() {
    if (inFlight.current) return
    inFlight.current = true
    start.mutate(draft)
  }

  function resume() {
    if (inFlight.current) return
    setEditing(false)
    setDraft(active)
    start.reset()
  }

  function update(changes: Partial<Preferences>) {
    setDraft((previous) => ({ ...previous, ...changes }))
    if (editing && changes.timerDuration !== undefined) {
      const options = { ...active, timerDuration: changes.timerDuration }
      setActive(options)
      if (keepsSettings) remember(subject, options, true, userId)
    }
    start.reset()
  }

  function finish() {
    if (!session || inFlight.current || picks.length !== session.prompts.length) return
    inFlight.current = true
    submit.mutate({ run: session, answers: picks }, { onSuccess: () => play("complete") })
  }

  function reset() {
    start.reset()
    submit.reset()
    setSession(null)
    setPicks([])
    setEditing(false)
  }

  return {
    draft,
    active,
    session,
    index,
    picks,
    editing,
    warnBeforeRestart,
    setWarnBeforeRestart,
    starting: start.isPending,
    startError:
      start.error instanceof SessionContentError
        ? start.error.message
        : start.error
          ? "Couldn’t start this set. Check your connection and try again."
          : undefined,
    saving: submit.isPending,
    saveFailed: submit.isError,
    expired: submit.error instanceof ApiError && submit.error.status === 409,
    result: submit.data,
    launch,
    resume,
    update,
    finish,
    reset,
    edit: () => setEditing(true),
    pick: (choice: number) =>
      setPicks((previous) => (previous.length === index ? [...previous, choice] : previous)),
    next: () => {
      if (!session || picks[index] === undefined) return
      if (index + 1 === session.prompts.length) finish()
      else setIndex(index + 1)
    },
  }
}

export type Practice = ReturnType<typeof usePractice>
