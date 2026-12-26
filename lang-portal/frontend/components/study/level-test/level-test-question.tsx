import { useEffect, useEffectEvent, useRef } from "react"
import { ArrowRight } from "lucide-react"
import {
  useAnswerLevelTest,
  type LevelTestAnswer,
  type LevelTestQuestion,
  type LevelTestState,
} from "@/hooks/api/useLevelTest"
import { QuestionText } from "./question-text"

export function LevelTestQuestionView({
  test,
  question,
  onFinish,
}: {
  test: LevelTestState
  question: LevelTestQuestion
  onFinish: (id: number) => void
}) {
  const answer = useAnswerLevelTest(test.id)
  const title = useRef<HTMLHeadingElement>(null)
  const sending = answer.isPending || answer.isSuccess
  const options = [...question.choices, "I don’t know"]

  useEffect(() => {
    title.current?.focus({ preventScroll: true })
    title.current?.closest("section")?.scrollIntoView({ block: "start", behavior: "instant" })
  }, [])

  function send(input: LevelTestAnswer) {
    if (sending) return
    answer.mutate(input, {
      onSuccess: (state) => {
        if (state.result) onFinish(state.id)
      },
    })
  }

  function pick(option: number) {
    const { number } = test
    send(option < question.choices.length ? { number, choice: option } : { number, unsure: true })
  }

  const press = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.defaultPrevented ||
      event.repeat ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      (event.target instanceof Element &&
        event.target.closest(
          'input, select, textarea, [contenteditable], dialog, [role="dialog"], [role="alertdialog"]',
        ))
    )
      return
    const option = Number(event.key) - 1
    if (options[option]) {
      event.preventDefault()
      pick(option)
    }
  })
  useEffect(() => {
    const listener = (event: KeyboardEvent) => press(event)
    window.addEventListener("keydown", listener)
    return () => window.removeEventListener("keydown", listener)
  }, [])

  return (
    <section aria-label="Level test" className="mx-auto w-full max-w-[67rem] min-w-0 scroll-mt-24">
      <div className="mb-3 flex items-center gap-4 text-sm font-medium tabular-nums sm:mb-4">
        <span>Question {test.number}</span>
        <progress
          className="h-1.5 min-w-0 flex-1 appearance-none overflow-hidden bg-muted accent-primary [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary"
          aria-label="Questions answered"
          value={test.number - 1}
          max={test.total}
        />
      </div>
      <div className="grid min-w-0 items-start gap-4 border-t border-border pt-4 md:grid-cols-2 md:gap-x-10">
        <div className="min-w-0">
          {question.passage && (
            <p lang="ja" className="mb-5 leading-[1.9] wrap-anywhere whitespace-pre-line sm:text-lg">
              {question.passage}
            </p>
          )}
          {question.target && <p className="mb-2">How do you read the underlined word?</p>}
          <h1
            ref={title}
            tabIndex={-1}
            lang="ja"
            className="text-xl leading-relaxed font-semibold wrap-anywhere whitespace-pre-line outline-none sm:text-2xl"
          >
            <QuestionText prompt={question.prompt} target={question.target} />
          </h1>
        </div>
        <div className="min-w-0">
          <ol aria-label="Answer choices" className="border-b border-border">
            {options.map((option, i) => {
              const unsure = i === question.choices.length
              return (
                <li key={i} className="border-t border-border">
                  <button
                    type="button"
                    className={`flex min-h-13 w-full items-center gap-3 px-0.5 py-2 text-left text-lg sm:gap-5 ${sending ? "opacity-60" : "hover:text-primary"}`}
                    aria-disabled={sending || undefined}
                    onClick={() => pick(i)}
                  >
                    <span className="text-sm font-medium text-muted-foreground tabular-nums">{i + 1}</span>
                    <span className="min-w-0 flex-1 wrap-anywhere" lang={unsure ? undefined : "ja"}>
                      {option}
                    </span>
                    <ArrowRight className="size-5 shrink-0" aria-hidden />
                  </button>
                </li>
              )
            })}
          </ol>
          <div className="min-h-12 pt-2" role="status">
            {answer.isError && (
              <p className="text-destructive">
                Your answer wasn’t saved.{" "}
                <button type="button" className="text-link" onClick={() => send(answer.variables)}>
                  Try again
                </button>
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
