"use client"

import { memo, useEffect, useLayoutEffect, useRef, useState } from "react"
import { ArrowLeft, ArrowRight, LoaderCircle, Plus, Send, Shirt, Square, X } from "lucide-react"
import { LearnerMochi, useMochi } from "./mochi-rewards"
import { Wardrobe } from "./wardrobe"
import { useFloatingWindow } from "./floating-window"
import { usePathname } from "next/navigation"
import {
  activityPages,
  coachPage,
  coachPageLabel,
  questionLimit,
  type CoachContext,
  type CoachPage,
  type CoachTurn,
} from "@/lib/coach"
import { useStudyShortcuts } from "@/stores/study-shortcuts"
import { TurnFooter } from "./turn-footer"
import { useCoach } from "./use-coach"
import { CoachNavigation } from "./coach-navigation"
import { useShareLearning } from "@/hooks/use-learning-summary"
import { useCoachLesson } from "./lesson-context"
import styles from "./coach.module.css"

type Props = {
  wardrobe: boolean
  backToChat: () => void
  navigation: NonNullable<CoachContext["navigation"]>
  open: boolean
  onClose: () => void
  onNavigate: () => void
}
const purpose: Partial<Record<CoachPage, string>> = {
  words: "Teach me a way to remember new words.",
  kanji: "How do I choose a kanji reading?",
  grammar: "Teach me a grammar pattern at my level.",
  reading: "How can I read a long sentence?",
  writing: "How do I learn stroke order?",
  conversation: "Give me a conversation starter.",
  builder: "Teach me how kanji form words.",
  review: "Which reviews should I do first?",
  vocabulary: "Help me tell two similar words apart.",
  hiragana: "Help me remember the five vowels.",
}

const Text = memo(function Text({ value }: { value: string }) {
  return value.split(/([ぁ-ヿ一-龯々ー「」、。！？]+)/).map((part, index) =>
    index % 2 ? (
      <span key={index} lang="ja">
        {part}
      </span>
    ) : (
      part
    ),
  )
})

export function CoachPanel({ open, onClose, onNavigate, navigation, wardrobe, backToChat }: Props) {
  const { panel, handle } = useFloatingWindow(open)
  const { customize, save } = useMochi()
  const back = useRef<HTMLButtonElement>(null)
  const pathname = usePathname()
  const lesson = useCoachLesson()
  const [shareLearning] = useShareLearning()
  const page = lesson?.page ?? coachPage(pathname)
  const topic = lesson?.text
  const { pinned, lastVisits } = useStudyShortcuts()
  const [shared, setShared] = useState<typeof lesson>()
  const coach = useCoach()
  const { turns, last, sending, warning } = coach
  const [draft, setDraft] = useState("")
  const input = useRef<HTMLTextAreaElement>(null)
  const thread = useRef<HTMLDivElement>(null)
  const follow = useRef(true)
  const stopReply = useRef(coach.stop)
  const include = !!topic && shared === lesson

  useEffect(() => {
    if (!open) return
    if (wardrobe) back.current?.focus({ preventScroll: true })
    else input.current?.focus({ preventScroll: true })
  }, [open, wardrobe])

  useEffect(() => () => stopReply.current(), [open])

  useLayoutEffect(() => {
    const el = thread.current
    if (!open || !el) return
    if (!turns.length) el.scrollTop = 0
    else if (follow.current) el.scrollTop = el.scrollHeight
  }, [open, turns, wardrobe])

  function clear() {
    coach.clear()
    setDraft("")
    setShared(undefined)
    input.current?.focus()
  }

  function send(text: string, retry?: CoachTurn) {
    if (!coach.canSend(text)) return
    const context: CoachContext = {
      ...(retry?.context ?? {
        page,
        navigation,
        ...(pinned.length ? { pinned: activityPages(pinned) } : {}),
        ...(lastVisits.length ? { recent: activityPages(lastVisits) } : {}),
        ...(include ? { topic } : {}),
      }),
      learningSummary: shareLearning ? true : undefined,
    }
    follow.current = true
    if (!retry) {
      setDraft("")
      setShared(undefined)
    }
    void coach.send(text, context, retry)
    input.current?.focus({ preventScroll: true })
  }

  const mood = sending ? "think" : last?.error ? "hello" : "cheer"
  const prompts = [
    include ? "Give me a hint without the answer." : (purpose[page] ?? "What should I study next?"),
    include ? "Explain the Japanese in this exercise." : "Quiz me on one Japanese word.",
    "What can I do on this page?",
  ]
  return (
    <aside
      ref={panel}
      id="coach"
      className={styles.panel + " ph-no-capture ph-mask"}
      data-sentry-mask=""
      aria-label="Ask Mochi"
      hidden={!open}
      onKeyDown={(event) => {
        if (!event.ctrlKey && !event.metaKey) event.stopPropagation()
        if (event.key === "Escape" && !event.nativeEvent.isComposing) onClose()
      }}
    >
      <div className={styles.heading}>
        {wardrobe && (
          <button
            ref={back}
            type="button"
            aria-label="Back to chat"
            title="Back to chat"
            onClick={backToChat}
          >
            <ArrowLeft size={20} aria-hidden />
          </button>
        )}
        {open && last && !wardrobe && (
          <LearnerMochi
            key={mood}
            className={sending ? styles.thinking : last.error ? undefined : styles.cheer}
            pose={mood}
            width={48}
            height={43}
          />
        )}
        <div {...handle} className={styles.handle} title="Drag to move, double-click to reset">
          <h2>{wardrobe ? "Customize Mochi" : "Ask Mochi"}</h2>
          {!wardrobe && <span>{coachPageLabel(page)}</span>}
        </div>
        {!wardrobe && (
          <button
            type="button"
            aria-label="Customize Mochi"
            title="Customize Mochi"
            onClick={() => {
              if (!save.isPending) save.reset()
              customize()
            }}
          >
            <Shirt size={20} aria-hidden />
          </button>
        )}
        {!wardrobe && (turns.length > 0 || draft) && (
          <button type="button" aria-label="New chat" title="New chat" onClick={clear}>
            <Plus aria-hidden size={21} />
          </button>
        )}
        <button type="button" aria-label="Close Ask Mochi" title="Back to study" onClick={onClose}>
          <X aria-hidden size={21} />
        </button>
      </div>
      {wardrobe ? (
        <Wardrobe />
      ) : (
        <>
          <div
            className={styles.thread}
            ref={thread}
            onScroll={(e) => {
              const el = e.currentTarget
              follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48
            }}
          >
            {!turns.length && (
              <div className={styles.welcome}>
                {open && <LearnerMochi pose="hello" width={136} height={121} />}
                <h3>What would you like to learn?</h3>
                {prompts.map((prompt) => (
                  <button key={prompt} type="button" onClick={() => send(prompt)}>
                    {prompt}
                    <ArrowRight size={18} aria-hidden />
                  </button>
                ))}
                {open && (
                  <CoachNavigation
                    onNavigate={onNavigate}
                    shortcuts={activityPages([...pinned, ...lastVisits])}
                  />
                )}
                <p>
                  Mochi uses OpenAI with your current page, study preferences, pins and recent activities. He
                  can look up your progress and saved words. You choose when to share an exercise.
                </p>
              </div>
            )}
            {turns.map((turn, index) => (
              <div className={styles.turn} key={index}>
                <div className={styles.question}>
                  <strong>You</strong>
                  <p>
                    <Text value={turn.question} />
                  </p>
                  {turn.context.topic && (
                    <details>
                      <summary>Shared exercise</summary>
                      <Text value={turn.context.topic} />
                    </details>
                  )}
                </div>
                <strong className={styles.name}>Mochi</strong>
                {turn.answer && (
                  <p>
                    <Text value={turn.answer} />
                  </p>
                )}
                {turn.status && !turn.answer && (
                  <p role="status" className={styles.status}>
                    <LoaderCircle className={styles.spin} size={16} aria-hidden />
                    {turn.status}
                  </p>
                )}
                <TurnFooter
                  turn={turn}
                  onNavigate={onNavigate}
                  onRetry={last === turn ? () => send(turn.question, turn) : undefined}
                />
              </div>
            ))}
          </div>
          <span className="sr-only" role="status">
            {!sending && !last?.error && last?.answer}
          </span>
          <form
            className={styles.composer}
            onSubmit={(e) => {
              e.preventDefault()
              send(draft)
            }}
          >
            {warning && (
              <p role="alert" className="mb-3 text-sm text-destructive">
                {warning}
              </p>
            )}
            {topic && (
              <div className={styles.context}>
                <label>
                  <input
                    type="checkbox"
                    checked={include}
                    onChange={(event) => setShared(event.target.checked ? lesson : undefined)}
                  />
                  Include current exercise
                </label>
                <p tabIndex={0}>
                  <Text value={topic} />
                </p>
              </div>
            )}
            <div className={styles.input}>
              <textarea
                aria-label="Message Mochi"
                placeholder="Ask about Japanese…"
                ref={input}
                rows={2}
                maxLength={questionLimit}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    if (!sending) send(draft)
                  }
                }}
              />
              {sending ? (
                <button type="button" aria-label="Stop response" title="Stop response" onClick={coach.stop}>
                  <Square size={17} fill="currentColor" aria-hidden />
                </button>
              ) : (
                <button type="submit" disabled={!draft.trim()} aria-label="Send message" title="Send message">
                  <Send size={19} aria-hidden />
                </button>
              )}
            </div>
          </form>
        </>
      )}
    </aside>
  )
}
