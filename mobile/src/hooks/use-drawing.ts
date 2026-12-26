import { useId, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import * as z from "zod"
import { useApiClient } from "@/hooks/use-api"
import { ApiError, type ApiClient } from "@/lib/api-client"
import { guidePaths, type Point, type Stroke } from "@/lib/drawing/ink"

export const writingModes = ["kanji", "word", "sentence"] as const
export type WritingMode = (typeof writingModes)[number]

const text = z.string().trim().min(1)
const kanji = z.object({
  id: z.number().int().positive(),
  character: text,
  meanings: z.array(z.string()).nullish(),
  onyomi: z.string().nullish(),
  kunyomi: z.string().nullish(),
  jlpt: z.number().nullish(),
  stroke_count: z.number().nullish(),
  strokes_svg: z.string().nullish(),
})
const translation = { romaji: z.string().nullish(), english: z.string().nullish() }
const word = z.object({ japanese: text, ...translation })
const sentence = z.object({ sentence: text, word: z.string().nullish(), ...translation })

async function loadPrompt(client: ApiClient, mode: WritingMode, signal: AbortSignal) {
  if (mode === "kanji") {
    const data = kanji.parse(await client.get("/api/writing/kanji/random", { signal }))
    return { mode, text: data.character, paths: guidePaths(data.strokes_svg), ...data } as const
  }
  if (mode === "word") {
    const data = word.parse(await client.get("/api/langportal/words/random", { signal }))
    return { mode, text: data.japanese, ...data } as const
  }
  const data = sentence.parse(await client.get("/api/writing/random-sentence", { signal }))
  return { mode, text: data.sentence, ...data } as const
}

export type WritingPrompt = Awaited<ReturnType<typeof loadPrompt>>

export function useDrawingPractice(mode: WritingMode, userId: string, active: boolean) {
  const client = useApiClient()
  const instance = useId()
  return useQuery({
    queryKey: ["drawing", userId, instance, mode],
    queryFn: ({ signal }) => loadPrompt(client, mode, signal),
    enabled: active,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    retryOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    networkMode: "always",
  })
}

const feedback = z.object({
  feedback: text,
  target: z.string().nullish(),
  grade: z.string().nullish(),
  transcription: z.string().nullish(),
  accuracy: z.number().min(0).max(100).nullish(),
  kanji_id: z.number().nullish(),
  character: z.string().nullish(),
  recognized_text: z.string().nullish(),
  detection_mode: z.string().nullish(),
})
export type WritingFeedback = z.infer<typeof feedback>

export async function checkDrawing(client: ApiClient, prompt: WritingPrompt, image: string) {
  const submission =
    prompt.mode === "kanji"
      ? { kanji_id: prompt.id, character: prompt.text }
      : prompt.mode === "word"
        ? { target_word: prompt.text }
        : { target_sentence: prompt.text }
  const path = prompt.mode === "kanji" ? "kanji/feedback" : `feedback-${prompt.mode}`
  const result = feedback.parse(await client.post(`/api/writing/${path}`, { image, ...submission }))
  if (
    result.detection_mode === "error" ||
    /^error processing/i.test(result.feedback) ||
    (result.target && result.target !== prompt.text) ||
    (result.character && result.character !== prompt.text) ||
    (result.kanji_id && prompt.mode === "kanji" && result.kanji_id !== prompt.id)
  )
    throw new Error("Invalid feedback")
  return result
}

export class ExportError extends Error {}

export function writingError(error: unknown, fallback: string) {
  if (error instanceof ExportError) return "Couldn’t prepare your drawing. Try checking it again."
  if (error instanceof ApiError) {
    if (error.status === 401) return "Your session expired. Sign in again to keep practicing."
    if (error.status === 403) return "Your account doesn’t have access to handwriting practice."
    if ([400, 413, 422].includes(error.status ?? 0))
      return "We couldn’t read this drawing. Try adjusting your strokes and check again."
  }
  return fallback
}

export function useInk(onEdit: () => void) {
  const [strokes, setStrokes] = useState<Stroke[]>([])
  const [erase, setErase] = useState(false)
  const [drawing, setDrawing] = useState(false)

  function replace(next: Stroke[]) {
    setStrokes(next)
    if (!next.length) setErase(false)
    onEdit()
  }
  return {
    strokes,
    erase,
    setErase,
    drawing,
    begin: () => {
      setDrawing(true)
      onEdit()
    },
    end: (points: Point[]) => {
      setDrawing(false)
      setStrokes((current) => [...current, { erase, points }])
    },
    undo: () => replace(strokes.slice(0, -1)),
    clear: () => replace([]),
  }
}
