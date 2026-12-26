import type { Prompt } from "./session"

export type QuizQuestion = {
  grammar_point: string
  question: string
  choices: { text: string; is_correct: boolean }[]
  explanation: string
}
export type QuizResponse = { level: string; num_questions: number; quiz: { questions: QuizQuestion[] } }

export function quizPrompts(response: QuizResponse, count: number): Prompt[] {
  const questions = response.quiz?.questions ?? []
  if (
    questions.length !== count ||
    questions.some(
      (q) =>
        !q.question ||
        q.choices?.length !== 4 ||
        q.choices.filter((choice) => choice.is_correct).length !== 1 ||
        new Set(q.choices.map((choice) => choice.text)).size !== 4,
    )
  )
    throw new Error("The quiz has incomplete questions")
  return questions.map((q, id) => ({
    id,
    prompt: [q.question],
    correct: q.choices.findIndex((choice) => choice.is_correct),
    options: q.choices.map((choice) => choice.text),
    explanation: [q.grammar_point, q.explanation].filter(Boolean).join("\n"),
  }))
}
