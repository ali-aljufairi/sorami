import { ApiError, type ApiClient } from "./api-client"
import { readLines } from "./chat/stream"
import { isCoachLink, type CoachContext, type CoachEvent, type CoachMessage } from "./coach"

type Reply = CoachEvent | { type: "plan" | "invalid"; text: string }

function rejection(status: number): Reply {
  if (status === 400 || status === 413)
    return {
      type: "invalid",
      text: "Please rephrase your question and leave out passwords, keys and other private details.",
    }
  if (status === 403) return { type: "plan", text: "Ask Mochi is included with a study plan." }
  if (status === 401) return { type: "error", text: "Sign in again to continue." }
  if (status === 429) return { type: "error", text: "Please wait a minute before asking again." }
  return { type: "error", text: "Mochi couldn’t reply. Please try again." }
}

export async function* askCoach(
  client: ApiClient,
  messages: CoachMessage[],
  context: CoachContext,
  signal: AbortSignal,
): AsyncGenerator<Reply> {
  let response: Awaited<ReturnType<ApiClient["stream"]>>
  try {
    response = await client.stream("/api/coach", {
      body: JSON.stringify({ messages, context }),
      accept: "application/x-ndjson",
      signal,
    })
  } catch (cause) {
    if (signal.aborted) throw cause
    yield cause instanceof ApiError && cause.status
      ? rejection(cause.status)
      : { type: "error", text: "Couldn’t reach Sorami. Check your connection and try again." }
    return
  }
  if (!response.ok || !response.body) {
    yield rejection(response.status)
    return
  }
  for await (const lines of readLines(response.body)) {
    for (const line of lines) {
      const event: CoachEvent = JSON.parse(line)
      if (event.type === "done") {
        yield { ...event, links: event.links.filter(isCoachLink) }
        return
      }
      if (typeof event.text !== "string") throw new Error("Missing coach text")
      if (event.type === "status" || event.type === "delta" || event.type === "error") yield event
      if (event.type === "error") return
    }
  }
  throw new Error("Incomplete reply")
}
