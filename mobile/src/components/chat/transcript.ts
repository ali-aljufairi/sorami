import * as z from "zod"
import { ApiError, type ApiClient } from "@/lib/api-client"
import type { CoachTurn } from "@/lib/coach"
import { readPreference, removePreference, writePreference } from "@/lib/preferences"
import type { SaveChatSessionRequest } from "@/types/api"

const message = z.object({ id: z.string(), role: z.enum(["user", "assistant"]), content: z.string() })
const transcript = z.object({ session_id: z.string().min(1), messages: z.array(message).min(1) })
export type ChatMessage = z.infer<typeof message>
export type Transcript = z.infer<typeof transcript>

const savedChat = z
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

const sessionsPath = "/api/langportal/chat/sessions"
export const chatHistoryKey = (userId?: string | null) => ["chat", userId, "sessions"] as const

export async function loadChats(client: ApiClient, signal: AbortSignal) {
  const rows = z.array(savedChat).parse(await client.get(sessionsPath, { signal }))
  return rows.filter(({ messages }) => messages.length)
}

export async function loadChat(client: ApiClient, sessionId: string) {
  try {
    return savedChat.parse(await client.get(sessionsPath + "/" + encodeURIComponent(sessionId))).messages
  } catch (cause) {
    if (cause instanceof ApiError && cause.status === 404) return []
    throw cause
  }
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

export const unsavedName = "unsaved-chats"
export const unsavedSchema = z.array(transcript).max(5)

const readUnsaved = (owner: string) => readPreference(owner, unsavedName, unsavedSchema) ?? []
export const findUnsaved = (owner: string, sessionId: string) =>
  readUnsaved(owner).find((chat) => chat.session_id === sessionId)

function keepUnsaved(owner: string, chat: Transcript) {
  const others = readUnsaved(owner).filter((item) => item.session_id !== chat.session_id)
  writePreference(owner, unsavedName, [chat, ...others].slice(0, 5))
}

function dropUnsaved(owner: string, chat: Transcript) {
  const chats = readUnsaved(owner)
  const same = JSON.stringify(chat.messages)
  const left = chats.filter(
    (item) => item.session_id !== chat.session_id || JSON.stringify(item.messages) !== same,
  )
  if (left.length === chats.length) return
  if (left.length) writePreference(owner, unsavedName, left)
  else removePreference(owner, unsavedName)
}

export function createTranscriptSaver(owner: string, client: ApiClient, onSaved: () => void) {
  let last: { body: string; promise: Promise<void> } | undefined

  async function persist(chat: SaveChatSessionRequest & Transcript) {
    const saved = await client.post<{ session_id?: string }>(sessionsPath, chat)
    if (saved.session_id !== chat.session_id) throw new Error("Missing save confirmation")
    dropUnsaved(owner, chat)
    onSaved()
  }

  return function save(transcript: Transcript, draftOnly = false) {
    if (!transcript.messages.length) return Promise.resolve()
    const chat = { ...transcript, model_used: "gpt-6-luna", prompt_used: "mochi" }
    const body = JSON.stringify(chat)
    if (last?.body === body) return last.promise
    keepUnsaved(owner, transcript)
    if (draftOnly) return Promise.resolve()
    const promise = last ? last.promise.catch(() => {}).then(() => persist(chat)) : persist(chat)
    last = { body, promise }
    promise.catch(() => {
      if (last?.promise === promise) last = undefined
    })
    return promise
  }
}
