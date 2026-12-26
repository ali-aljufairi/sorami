import type { createApiService } from "@/lib/api"
import type { ClipMedia, ClipQuestionType, ClipQuizConfig, GrammarResult } from "@/types/api"

type ClipApi = Pick<ReturnType<typeof createApiService>["clips"], "start" | "submit">

export type ClipDraft = { type: ClipQuestionType; count: number; series: string; due: boolean }
export type ClipPrompt = {
  id: number
  type: string
  text: string
  question: string
  options: string[]
  correct: number
  explanation?: string | null
  clip: ClipMedia
}
export type ClipRun = { id: number; prompts: ClipPrompt[] }

export const questionTypes: { value: ClipQuestionType; label: string }[] = [
  { value: "all", label: "Mixed" },
  { value: "listening", label: "Which line do you hear?" },
  { value: "cloze", label: "Fill the gap" },
  { value: "meaning", label: "Line meaning in English" },
  { value: "familiar", label: "Words I’ve practiced" },
  { value: "word_meaning", label: "Word meaning in English" },
  { value: "word_reading", label: "How is this word read?" },
]

export const setSizes = [5, 10, 20]

export class ClipSetError extends Error {}

export function configure(draft: ClipDraft): ClipQuizConfig {
  return {
    level: 0,
    question_type: draft.type,
    use_srs: draft.due,
    question_count: draft.count,
    shuffle_options: true,
    ...(draft.series ? { series: draft.series } : {}),
  }
}

function emptySet(draft: ClipDraft) {
  if (draft.due) return "No due clips match this question type."
  if (draft.type === "familiar")
    return "No practiced words matched these clips. Try another show or Word meaning in English."
  if (draft.type === "meaning")
    return "There aren’t enough matching English subtitles. Try Word meaning in English."
  return "No clips matched. Try another show or type."
}

function questionText(type: string, text: string) {
  if (type === "cloze") return "Which word fills the gap?"
  if (type === "meaning") return "What does this line mean in English?"
  return text
}

type RawPrompt = Omit<ClipPrompt, "clip"> & { clip?: ClipMedia }

function complete(prompt: RawPrompt): prompt is ClipPrompt {
  const { clip } = prompt
  return (
    Number.isSafeInteger(prompt.id) &&
    !!clip &&
    (clip.kind === "video" ? clip.clip_id === prompt.id : !!clip.url) &&
    !!prompt.text &&
    prompt.options.length >= 2 &&
    !!prompt.options[prompt.correct] &&
    prompt.options.every(Boolean)
  )
}

export async function beginClips(api: ClipApi, draft: ClipDraft): Promise<ClipRun> {
  const response = await api.start(configure(draft))
  const prompts: RawPrompt[] = (response.questions ?? []).map((question) => ({
    id: question.id,
    type: question.question_type,
    text: question.question_text,
    question: questionText(question.question_type, question.question_text),
    options: question.answers ?? [],
    correct: question.correct_index,
    explanation: question.explanation,
    clip: question.clip,
  }))
  if (!prompts.length) throw new ClipSetError(emptySet(draft))
  const usable = prompts.filter(complete)
  if (!response.id || new Set(usable.map((p) => p.id)).size !== prompts.length)
    throw new ClipSetError("This set has an incomplete question. Try again.")
  return { id: response.id, prompts: usable }
}

export async function saveClips(api: ClipApi, run: ClipRun, picks: number[]): Promise<GrammarResult> {
  if (run.prompts.length !== picks.length || run.prompts.some((p, i) => !p.options[picks[i]]))
    throw new Error("Incomplete clip set")
  const result = await api.submit({
    session_id: run.id,
    answers: run.prompts.map((p, i) => ({ question_id: p.id, answer: picks[i] })),
  })
  const rows = new Map(
    Array.isArray(result.results) ? result.results.map((row) => [row.question_id, row]) : [],
  )
  if (
    result.session_id !== run.id ||
    result.total !== picks.length ||
    rows.size !== picks.length ||
    run.prompts.some((p, i) => rows.get(p.id)?.user_answer !== picks[i])
  )
    throw new Error("Unexpected clip result")
  return result
}

export function clipCaption(clip: ClipMedia) {
  return [clip.series, clip.episode, clip.title, clip.transcribed && "Auto-transcribed"]
}

export function clipLabel(clip: ClipMedia) {
  return `Clip from ${clip.series}, ${Math.max(1, Math.round(clip.duration_ms / 1000))} seconds`
}
