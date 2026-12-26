"use client"

import { useAuth, useClerk } from "@clerk/nextjs"
import { useQueryClient } from "@tanstack/react-query"
import { History, Plus } from "lucide-react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { useCoach } from "@/components/coach/use-coach"
import { useStartupTiming } from "@/components/providers/page-timing"
import { SessionLayout } from "@/components/study/session-layout"
import { sessionFetch, tutorFetch } from "@/hooks/api/use-tutor-post"
import { useShareLearning } from "@/hooks/use-learning-summary"
import { useApiClient } from "@/hooks/useApiClient"
import { activityPages, type CoachContext, type CoachTurn } from "@/lib/coach"
import { newStudySessionPath } from "@/lib/study-session-path"
import { useStudyShortcuts } from "@/stores/study-shortcuts"
import { Composer } from "./composer"
import { column, Greeting, MessageList } from "./message-list"
import { chatsKey, PastChats } from "./past-chats"
import {
  createTranscriptSaver,
  readPending,
  readTurns,
  savedChat,
  sessionsPath,
  writeMessages,
} from "./transcript"

const checkSentence = "Check my sentence: "
const iconButton = "grid size-11 place-items-center text-primary hover:bg-muted"

export function MochiChat({ chatId }: { chatId: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const browsing = useSearchParams().get("chats") === "1"
  const toggle = useRef<HTMLButtonElement>(null)

  function visit(href: string) {
    const docked = browsing && window.matchMedia("(min-width: 768px)").matches
    router.push(docked ? href + "?chats=1" : href)
  }

  function browse(open: boolean) {
    router.replace(open ? pathname + "?chats=1" : pathname, { scroll: false })
    if (!open) toggle.current?.focus({ preventScroll: true })
  }

  return (
    <SessionLayout
      title="Mochi"
      workspace
      actions={
        <>
          <button
            type="button"
            aria-label="New chat"
            title="New chat"
            className={iconButton}
            onClick={() => visit(newStudySessionPath("chat"))}
          >
            <Plus className="size-5" aria-hidden />
          </button>
          <button
            ref={toggle}
            type="button"
            aria-label="Past chats"
            title="Past chats"
            aria-expanded={browsing}
            aria-controls="past-chats"
            className={iconButton}
            onClick={() => browse(!browsing)}
          >
            <History className="size-5" aria-hidden />
          </button>
        </>
      }
    >
      <div className="relative flex min-h-0 flex-1 border-t">
        <Session chatId={chatId} />
        {browsing && <PastChats sessionId={chatId} onVisit={visit} onClose={() => browse(false)} />}
      </div>
    </SessionLayout>
  )
}

function Session({ chatId }: { chatId: string }) {
  const { userId, sessionId, isLoaded } = useAuth()
  if (!isLoaded) return null
  if (!userId || !sessionId) return <p role="alert">Sign in to chat with Mochi.</p>
  return <Conversation key={`${sessionId}:${chatId}`} chatId={chatId} owner={userId} loginId={sessionId} />
}

function Conversation({ chatId, owner, loginId }: { chatId: string; owner: string; loginId: string }) {
  const storageKey = `sorami:unsaved-chat:${owner}:${chatId}`
  const cache = useQueryClient()
  const api = useApiClient()
  const clerk = useClerk()
  const { getToken } = useAuth()
  const [shareLearning] = useShareLearning()
  const { pinned, lastVisits } = useStudyShortcuts()
  const [draft, setDraft] = useState("")
  const [history, setHistory] = useState<"loading" | "ready" | "failed">("loading")
  const [saveFailed, setSaveFailed] = useState(false)
  const field = useRef<HTMLTextAreaElement>(null)
  const edited = useRef(false)
  const opening = useRef<Promise<boolean>>(undefined)
  const [connection] = useState(() => {
    const token = async () => {
      const value = await getToken()
      return clerk.session?.id === loginId && clerk.user?.id === owner ? value : null
    }
    return { reply: sessionFetch(token), save: tutorFetch(token) }
  })
  const coach = useCoach(connection.reply)
  const { turns, latest, sending, restore } = coach
  useStartupTiming("chat_input_ready", true)
  const [saveTranscript] = useState(() =>
    createTranscriptSaver(storageKey, connection.save, () => {
      void cache.invalidateQueries({ queryKey: ["dashboard", owner] })
      void cache.invalidateQueries({ queryKey: chatsKey(owner) })
    }),
  )

  const save = useCallback(
    (draftOnly = false) =>
      saveTranscript(
        {
          session_id: chatId,
          model_used: "gpt-6-luna",
          prompt_used: "mochi",
          messages: writeMessages(latest.current),
        },
        draftOnly,
      ),
    [saveTranscript, chatId, latest],
  )

  const finishSave = useCallback(
    () =>
      save().then(
        () => setSaveFailed(false),
        () => setSaveFailed(true),
      ),
    [save],
  )

  const [show] = useState(() => (saved: CoachTurn[]) => {
    restore(saved)
    setHistory("ready")
  })

  const open = useCallback(() => {
    opening.current ??= api
      .get(`${sessionsPath}/${encodeURIComponent(chatId)}`)
      .then(
        (chat) => readTurns(savedChat.parse(chat).messages),
        (cause) => {
          if (cause?.status === 404) return []
          throw cause
        },
      )
      .then(
        (saved) => {
          show(saved)
          return true
        },
        () => {
          opening.current = undefined
          setHistory("failed")
          return false
        },
      )
    return opening.current
  }, [api, chatId, show])

  useLayoutEffect(() => {
    const pending = readPending(storageKey, chatId)
    if (!pending) return
    opening.current = Promise.resolve(true)
    edited.current = true
    show(readTurns(pending))
  }, [storageKey, chatId, show])

  useEffect(() => void open(), [open])

  useEffect(() => {
    if (!sending && edited.current && turns.length) void finishSave()
  }, [sending, turns, finishSave])

  useEffect(() => {
    function leave() {
      if (edited.current) void save().catch(() => {})
    }
    function backup() {
      if (document.hidden && edited.current) void save(true).catch(() => {})
    }
    document.addEventListener("visibilitychange", backup)
    window.addEventListener("pagehide", leave)
    return () => {
      document.removeEventListener("visibilitychange", backup)
      window.removeEventListener("pagehide", leave)
      leave()
    }
  }, [save])

  async function send(text: string, retry?: CoachTurn) {
    if (!coach.canSend(text)) return
    if (!(await open()) || !coach.canSend(text)) return
    const context: CoachContext = {
      page: "tutor",
      conversation: true,
      ...(pinned.length ? { pinned: activityPages(pinned) } : {}),
      ...(lastVisits.length ? { recent: activityPages(lastVisits) } : {}),
      ...(shareLearning ? { learningSummary: true } : {}),
    }
    edited.current = true
    if (!retry) setDraft((current) => (current === text ? "" : current))
    field.current?.focus({ preventScroll: true })
    if (!(await coach.send(text, context, retry))) setDraft((current) => current || text)
  }

  const suggestions = [
    { label: "Talk in Japanese", act: () => void send("Let’s talk in Japanese.") },
    {
      label: "Check my sentence",
      act: () => {
        setDraft((current) => (current.startsWith(checkSentence) ? current : checkSentence + current))
        field.current?.focus()
      },
    },
    { label: "What to study", act: () => void send("What should I study next?") },
  ]

  return (
    <section
      aria-label="Chat with Mochi"
      className="ph-no-capture ph-mask flex min-h-0 min-w-0 flex-1 flex-col"
    >
      {turns.length ? (
        <MessageList turns={turns} onRetry={(turn) => void send(turn.question, turn)} />
      ) : history === "ready" ? (
        <Greeting />
      ) : (
        <div className="flex-1" aria-busy={history === "loading"} />
      )}
      <div className={`${column} shrink-0`}>
        {coach.warning && (
          <p role="alert" className="py-2 text-sm text-destructive">
            {coach.warning}
          </p>
        )}
        {history === "failed" && (
          <Problem text="Couldn’t load this chat." label="Try again" onRetry={() => void open()} />
        )}
        {saveFailed && !sending && (
          <Problem text="Couldn’t save this chat." label="Retry save" onRetry={() => void finishSave()} />
        )}
        <div className="flex gap-x-5 overflow-x-auto whitespace-nowrap [scrollbar-width:none]">
          {suggestions.map(({ label, act }) => (
            <button
              key={label}
              type="button"
              disabled={sending}
              onClick={act}
              className="min-h-11 shrink-0 text-sm font-medium text-primary enabled:hover:underline focus-visible:-outline-offset-3 disabled:opacity-50"
            >
              {label}
            </button>
          ))}
        </div>
        <Composer
          field={field}
          value={draft}
          onChange={setDraft}
          onSend={() => void send(draft)}
          onStop={coach.stop}
          busy={sending}
        />
      </div>
    </section>
  )
}

function Problem({ text, label, onRetry }: { text: string; label: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex items-center gap-3 text-sm">
      <p>{text}</p>
      <button type="button" onClick={onRetry} className="min-h-11 font-semibold text-primary hover:underline">
        {label}
      </button>
    </div>
  )
}
