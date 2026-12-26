import * as z from "zod"
import type { CoachTurn } from "@/lib/coach"
import type { SaveChatSessionRequest } from "@/types/api"

export const sessionsPath = "/api/langportal/chat/sessions"

const message = z.object({
  id: z.string(),
  role: z.enum(["user", "assistant"]),
  content: z.string(),
})
export type ChatMessage = z.infer<typeof message>

const transcript = z.object({ session_id: z.string(), messages: z.array(message).min(1) })
export const savedChat = z
  .object({
    session_id: z.string(),
    updated_at: z.string().catch(""),
    messages: z.object({ data: z.array(z.unknown()).nullable() }),
  })
  .transform(({ messages, ...chat }) => ({
    ...chat,
    messages: (messages.data ?? []).flatMap((item) => {
      const saved = message.safeParse(item)
      return saved.success ? [saved.data] : []
    }),
  }))
export type SavedChat = z.infer<typeof savedChat>

export function chatTitle({ messages }: SavedChat) {
  const question = messages.find(({ role, content }) => role === "user" && content.trim())
  return question?.content.trim().replace(/\s+/g, " ").slice(0, 90) || "Chat"
}

export function readTurns(messages: ChatMessage[]): CoachTurn[] {
  const turns: CoachTurn[] = []
  for (const { role, content } of messages) {
    const last = turns.at(-1)
    if (role === "assistant" && last) last.answer += (last.answer && "\n\n") + content
    else
      turns.push({
        question: role === "user" ? content : "",
        answer: role === "user" ? "" : content,
        context: { page: "tutor", conversation: true },
        links: [],
      })
  }
  const last = turns.at(-1)
  if (last && !last.answer) last.error = "The reply was interrupted."
  return turns
}

export function writeMessages(turns: CoachTurn[]): ChatMessage[] {
  return turns.flatMap(({ question, answer }, index) =>
    [
      { id: `question-${index}`, role: "user" as const, content: question },
      { id: `answer-${index}`, role: "assistant" as const, content: answer },
    ].filter(({ content }) => content.trim()),
  )
}

export function readPending(key: string, sessionId: string) {
  try {
    const draft = transcript.safeParse(JSON.parse(sessionStorage.getItem(key) ?? "null"))
    if (draft.success && draft.data.session_id === sessionId) return draft.data.messages
  } catch {}
}

export function createTranscriptSaver(key: string, request: typeof fetch, onSaved: () => void) {
  let last: { body: string; promise: Promise<void> } | undefined

  async function persist(body: string, sessionId: string) {
    const response = await request(sessionsPath, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body,
      keepalive: new TextEncoder().encode(body).byteLength <= 65536,
    })
    const result = await response.json()
    const saved = result.data ?? result
    if (result.success === false || saved.session_id !== sessionId) {
      throw new Error("Missing save confirmation")
    }
    try {
      if (sessionStorage.getItem(key) === body) sessionStorage.removeItem(key)
    } catch {}
    onSaved()
  }

  return function save(snapshot: SaveChatSessionRequest, draftOnly = false) {
    if (!snapshot.messages.length) return Promise.resolve()
    const body = JSON.stringify(snapshot)
    if (last?.body === body) return last.promise

    try {
      sessionStorage.setItem(key, body)
    } catch {}
    if (draftOnly) return Promise.resolve()
    const promise = last
      ? last.promise.catch(() => undefined).then(() => persist(body, snapshot.session_id))
      : persist(body, snapshot.session_id)
    last = { body, promise }
    void promise.catch(() => {
      if (last?.promise === promise) last = undefined
    })
    return promise
  }
}
