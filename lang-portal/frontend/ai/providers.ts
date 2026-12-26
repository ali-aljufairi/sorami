import "server-only"
import { createOpenAI } from "@ai-sdk/openai"

export const lunaModel = "gpt-6-luna"

export function luna(reasoningEffort: "none" | "low" | "medium") {
  const apiKey = process.env.OPENAI_API_KEY?.trim()
  if (!apiKey) throw new Error("AI service not configured")
  return {
    model: createOpenAI({ apiKey }).responses(lunaModel),
    providerOptions: { openai: { reasoningEffort, store: false } },
  }
}
