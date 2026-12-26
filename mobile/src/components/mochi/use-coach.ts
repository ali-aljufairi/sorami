import { useCallback, useEffect, useRef, useState } from "react"
import { AccessibilityInfo, AppState } from "react-native"
import { useQueryClient } from "@tanstack/react-query"
import * as z from "zod"
import {
  chatHistoryKey,
  createTranscriptSaver,
  findUnsaved,
  loadChat,
  readTurns,
  writeMessages,
} from "@/components/chat/transcript"
import { toast } from "@/components/ui/toast"
import { useApiClient } from "@/hooks/use-api"
import {
  activityPages,
  coachHistory,
  questionLimit,
  type CoachContext,
  type CoachTurn,
} from "@/lib/coach"
import { askCoach } from "@/lib/coach-stream"
import { usePreference } from "@/lib/preferences"

const shared = z.boolean()
const types = z.array(z.string())
const firstPages = (visited: string[]) => activityPages([...new Set(visited)].slice(0, 3))

export function useCoach(owner: string, chatId: string, onRejected: (question: string) => void) {
  const client = useApiClient()
  const cache = useQueryClient()
  const [unsaved] = useState(() => findUnsaved(owner, chatId))
  const [turns, setTurns] = useState<CoachTurn[]>(() => readTurns(unsaved?.messages ?? []))
  const [history, setHistory] = useState<"loading" | "ready" | "failed">(unsaved ? "ready" : "loading")
  const [warning, setWarning] = useState("")
  const [saveFailed, setSaveFailed] = useState(false)
  const [shareLearning] = usePreference("share-learning-summary", shared, false)
  const [pinnedTypes] = usePreference("pinned", types, [])
  const [recentTypes] = usePreference("recent", types, [])
  const pinned = firstPages(pinnedTypes)
  const recent = firstPages(recentTypes)
  const latest = useRef(turns)
  const current = useRef<AbortController | null>(null)
  const edited = useRef(!!unsaved)
  const sending = !!turns.at(-1)?.status
  const [saveTranscript] = useState(() =>
    createTranscriptSaver(owner, client, () => {
      void cache.invalidateQueries({ queryKey: ["dashboard", owner] })
      void cache.invalidateQueries({ queryKey: chatHistoryKey(owner) })
    }),
  )

  const show = useCallback((next: CoachTurn[]) => {
    latest.current = next
    setTurns(next)
  }, [])

  const save = useCallback(
    (draftOnly = false) =>
      saveTranscript({ session_id: chatId, messages: writeMessages(latest.current) }, draftOnly),
    [saveTranscript, chatId],
  )
  const finishSave = useCallback(
    () =>
      save().then(
        () => setSaveFailed(false),
        () => setSaveFailed(true),
      ),
    [save],
  )

  const load = useCallback(() => {
    loadChat(client, chatId).then(
      (messages) => {
        show(readTurns(messages))
        setHistory("ready")
      },
      () => setHistory("failed"),
    )
  }, [client, chatId, show])

  useEffect(() => {
    if (!unsaved) load()
  }, [unsaved, load])

  useEffect(() => {
    if (!sending && edited.current && turns.length) void finishSave()
  }, [sending, turns, finishSave])

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background" && edited.current) void save(true)
    })
    return () => {
      subscription.remove()
      current.current?.abort()
      if (edited.current)
        save().catch(() =>
          toast("Couldn’t save this chat. Find it under Past chats to try again.", { error: true }),
        )
    }
  }, [save])

  async function run(question: string, retry?: CoachTurn) {
    const previous = retry ? latest.current.slice(0, -1) : latest.current
    const context: CoachContext = {
      page: "tutor",
      conversation: true,
      navigation: "dock",
      ...(pinned.length ? { pinned } : {}),
      ...(recent.length ? { recent } : {}),
      ...(shareLearning ? { learningSummary: true } : {}),
    }
    const controller = new AbortController()
    current.current = controller
    edited.current = true
    setWarning("")
    let pending: CoachTurn = { question, context, answer: "", links: [], status: "Thinking…" }
    const update = (change: Partial<CoachTurn>) => {
      if (current.current !== controller) return
      pending = { ...pending, ...change }
      show([...previous, pending])
    }
    update({})
    try {
      const messages = [...coachHistory(previous, true), { role: "user" as const, content: question }]
      for await (const event of askCoach(client, messages, context, controller.signal)) {
        if (event.type === "invalid") {
          show(previous)
          setWarning(event.text)
          onRejected(question)
          return
        }
        if (event.type === "status") update({ status: event.text })
        if (event.type === "delta") update({ answer: pending.answer + event.text })
        if (event.type === "done") {
          update({ links: event.links, status: undefined })
          AccessibilityInfo.announceForAccessibility("Mochi replied.")
        }
        if (event.type === "error" || event.type === "plan")
          update({ error: event.text, needsPlan: event.type === "plan", status: undefined })
      }
    } catch {
      update({
        error: controller.signal.aborted ? "Response stopped." : "The reply was interrupted.",
        status: undefined,
      })
    } finally {
      if (current.current === controller) current.current = null
    }
  }

  function send(text: string) {
    const question = text.trim()
    if (history !== "ready" || current.current || !question || question.length > questionLimit) return false
    void run(question)
    return true
  }

  return {
    turns,
    history,
    warning,
    saveFailed,
    sending,
    send,
    retry: (turn: CoachTurn) => {
      if (!current.current) void run(turn.question, turn)
    },
    retrySave: () => void finishSave(),
    reload: () => {
      setHistory("loading")
      load()
    },
    stop: () => current.current?.abort(),
  }
}
