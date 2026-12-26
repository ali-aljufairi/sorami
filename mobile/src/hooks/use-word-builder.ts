import { useEffect, useEffectEvent, useRef, useState } from "react"
import { AppState } from "react-native"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import * as z from "zod"
import { useApi } from "@/hooks/use-api"
import { useUserSettings } from "@/hooks/use-settings"
import { useStudySound } from "@/lib/study-sounds"
import { usePreference } from "@/lib/preferences"
import { checkWord, emptySlots, placeTile, secondsLeft, type Slots } from "@/lib/word-builder/game"
import type {
  Kanji,
  WordBuilderConfig,
  WordBuilderRefreshRequest,
  WordBuilderResults,
  WordBuilderSession,
  WordBuilderValidWord,
} from "@/types/api"

const schema = z.object({
  jlpt_level: z.number().int().min(1).max(5),
  time_limit: z.number().refine((seconds) => [180, 300, 600].includes(seconds)),
  show_hints: z.boolean(),
  auto_validate: z.boolean(),
  auto_clear_on_success: z.boolean(),
})
export type WordBuilderPreferences = z.infer<typeof schema>

export function useWordBuilderPreferences() {
  const profile = useUserSettings()
  const [preferences, setPreferences] = usePreference("word-builder", schema, {
    jlpt_level: profile.data?.current_jlpt_level || 5,
    time_limit: 300,
    show_hints: true,
    auto_validate: true,
    auto_clear_on_success: true,
  })
  return { preferences, setPreferences, isLoading: profile.isLoading }
}

export function useStartWordBuilder() {
  const { wordBuilder } = useApi()
  return useMutation({
    mutationFn: async (config: WordBuilderConfig) => {
      const session = await wordBuilder.start(config)
      if (
        !Number.isInteger(session.session_id) ||
        session.session_id <= 0 ||
        !session.kanji?.length ||
        !session.valid_words?.length ||
        !(session.time_limit > 0)
      )
        throw new Error("No playable board")
      return session
    },
    retry: false,
  })
}

function useRefreshKanji() {
  const { wordBuilder } = useApi()
  return useMutation({
    mutationFn: async (request: WordBuilderRefreshRequest) => {
      const board = await wordBuilder.refresh(request)
      if (!board.kanji?.length || !board.valid_words?.length) throw new Error("No playable board")
      return board
    },
    retry: false,
  })
}

function useSubmitWordBuilder() {
  const { wordBuilder } = useApi()
  const cache = useQueryClient()
  return useMutation({
    mutationFn: async (results: WordBuilderResults) => {
      const score = await wordBuilder.submit(results)
      if (score.session_id !== results.session_id) throw new Error("Unexpected result")
      return score
    },
    retry: false,
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: ["dashboard"] })
      void cache.invalidateQueries({ queryKey: ["mochi"] })
    },
  })
}

export type Feedback = {
  result: "correct" | "wrong" | "repeated" | "ready"
  text: string
  word?: WordBuilderValidWord
}

export function useWordBuilderGame(session: WordBuilderSession) {
  const { preferences } = useWordBuilderPreferences()
  const play = useStudySound()
  const refresh = useRefreshKanji()
  const submission = useSubmitWordBuilder()
  const [board, setBoard] = useState({ kanji: session.kanji, valid_words: session.valid_words })
  const [used, setUsed] = useState(() => new Set(session.kanji.map((tile) => tile.id)))
  const [refreshes, setRefreshes] = useState(0)
  const [slots, setSlots] = useState<Slots<Kanji>>(emptySlots)
  const [found, setFound] = useState<WordBuilderValidWord[]>([])
  const [attempts, setAttempts] = useState(0)
  const [feedback, setFeedback] = useState<Feedback>()
  const [remaining, setRemaining] = useState(session.time_limit)
  const [deadline] = useState(() => Date.now() + session.time_limit * 1000)
  const ended = useRef(false)
  const over = !!submission.variables

  function submit(results: WordBuilderResults) {
    submission.mutate(results, { onSuccess: () => play("complete") })
  }

  function finish() {
    if (ended.current) return
    ended.current = true
    submit({
      session_id: session.session_id,
      formed_words: found.map((word) => word.kanji),
      total_attempts: attempts,
      refresh_count: refreshes,
      time_spent: session.time_limit - secondsLeft(deadline, Date.now()),
    })
  }

  const tick = useEffectEvent(() => {
    const time = secondsLeft(deadline, Date.now())
    setRemaining(time)
    if (time === 0) finish()
  })
  useEffect(() => {
    if (over) return
    const interval = setInterval(() => tick(), 250)
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") tick()
    })
    return () => {
      clearInterval(interval)
      subscription.remove()
    }
  }, [over])

  function check(next = slots, automatic = false) {
    if (ended.current) return
    const outcome = checkWord(next, board.valid_words, found, automatic)
    if (!outcome) return
    setFeedback(outcome)
    if (outcome.result === "repeated") {
      if (!automatic) play("retry")
      return
    }
    play(outcome.result)
    setAttempts((count) => count + 1)
    if (outcome.result !== "correct") return
    setFound((previous) => [outcome.word, ...previous])
    if (preferences.auto_clear_on_success) setSlots(emptySlots())
  }

  function place(tile: Kanji) {
    const next = ended.current ? undefined : placeTile(slots, tile)
    if (!next) return
    setSlots(next)
    setFeedback(undefined)
    if (preferences.auto_validate) check(next, true)
  }

  function clear(index?: number) {
    setSlots(index === undefined ? emptySlots() : slots.map((tile, i) => (i === index ? null : tile)))
    setFeedback(undefined)
  }

  function changeBoard() {
    if (refresh.isPending || ended.current) return
    refresh.mutate(
      { session_id: session.session_id, used_kanji_ids: [...used], jlpt_level: preferences.jlpt_level },
      {
        onSuccess: (next) => {
          if (ended.current) return
          setBoard(next)
          setSlots(emptySlots())
          setUsed(new Set([...used, ...next.kanji.map((tile) => tile.id)]))
          setRefreshes((count) => count + 1)
          setFeedback({ result: "ready", text: "New kanji ready." })
        },
      },
    )
  }

  return {
    preferences,
    kanji: board.kanji,
    slots,
    found,
    attempts,
    feedback,
    remaining,
    refresh,
    submission,
    over,
    finish,
    check: () => check(),
    place,
    clear,
    changeBoard,
    retry: () => {
      if (submission.variables && !submission.isPending) submit(submission.variables)
    },
  }
}
