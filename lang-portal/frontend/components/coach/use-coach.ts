"use client"

import { useEffect, useRef, useState } from "react"
import { coachHistory, questionLimit, type CoachContext, type CoachTurn } from "@/lib/coach"
import { askCoach } from "./coach-stream"

export function useCoach(request?: typeof fetch) {
  const [turns, setTurns] = useState<CoachTurn[]>([])
  const [warning, setWarning] = useState("")
  const latest = useRef(turns)
  const current = useRef<AbortController | null>(null)
  const last = turns.at(-1)

  useEffect(() => () => current.current?.abort(), [])

  function show(next: CoachTurn[]) {
    latest.current = next
    setTurns(next)
  }

  function stop() {
    current.current?.abort()
  }

  function clear() {
    stop()
    current.current = null
    show([])
    setWarning("")
  }

  function canSend(text: string) {
    return !current.current && !!text.trim() && text.trim().length <= questionLimit
  }

  async function send(text: string, context: CoachContext, retry?: CoachTurn) {
    if (!canSend(text)) return false
    const question = text.trim()
    const previous = retry ? latest.current.slice(0, -1) : latest.current
    const controller = new AbortController()
    current.current = controller
    setWarning("")
    let pending: CoachTurn = { question, context, answer: "", links: [], status: "Thinking…" }
    const update = (change: Partial<CoachTurn>) => {
      if (current.current !== controller) return
      pending = { ...pending, ...change }
      show([...previous, pending])
    }
    update({})
    try {
      const messages = [
        ...coachHistory(previous, context.conversation),
        { role: "user" as const, content: question },
      ]
      for await (const event of askCoach(messages, context, controller.signal, request)) {
        if (current.current !== controller) return true
        if (event.type === "invalid") {
          show(previous)
          setWarning(event.text)
          return false
        }
        if (event.type === "status") update({ status: event.text })
        if (event.type === "delta") update({ answer: pending.answer + event.text })
        if (event.type === "done") update({ links: event.links, status: undefined })
        if (event.type === "error" || event.type === "plan") {
          update({ error: event.text, needsPlan: event.type === "plan", status: undefined })
        }
      }
    } catch {
      update({
        error: controller.signal.aborted ? "Response stopped." : "The reply was interrupted.",
        status: undefined,
      })
    } finally {
      if (current.current === controller) current.current = null
    }
    return true
  }

  return {
    turns,
    latest,
    last,
    warning,
    sending: !!last?.status,
    canSend,
    send,
    stop,
    clear,
    restore: show,
  }
}
