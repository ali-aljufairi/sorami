import { LoaderCircle } from "lucide-react"
import { lazy, Suspense, useLayoutEffect, useRef } from "react"
import { LearnerMochi } from "@/components/coach/mochi-rewards"
import { TurnFooter } from "@/components/coach/turn-footer"
import type { CoachTurn } from "@/lib/coach"

const Markdown = lazy(() =>
  import("@/components/ui/markdown").then(({ Markdown }) => ({ default: Markdown })),
)

export const column = "mx-auto w-full max-w-4xl px-1 sm:px-4"

export function Greeting() {
  return (
    <div className={`${column} flex min-h-0 flex-1 flex-col overflow-y-auto py-3 text-center`}>
      <div className="m-auto">
        <LearnerMochi pose="hello" width={148} height={132} className="mx-auto h-auto w-28 sm:w-36" />
        <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
          What would you like to learn?
        </h2>
      </div>
      <p className="text-sm text-muted-foreground">
        Mochi uses OpenAI and can look up your progress and saved words.
      </p>
    </div>
  )
}

export function MessageList({ turns, onRetry }: { turns: CoachTurn[]; onRetry: (turn: CoachTurn) => void }) {
  const log = useRef<HTMLDivElement>(null)
  const follow = useRef(true)
  const last = turns.at(-1)
  useLayoutEffect(() => {
    const node = log.current
    if (node && (follow.current || (last?.status && !last.answer))) node.scrollTop = node.scrollHeight
  }, [last])

  return (
    <div
      role="log"
      aria-label="Conversation"
      aria-busy={!!last?.status}
      tabIndex={0}
      ref={log}
      onScroll={({ currentTarget: node }) => {
        follow.current = node.scrollHeight - node.scrollTop - node.clientHeight < 64
      }}
      className="relative min-h-0 flex-1 overflow-y-auto focus-visible:-outline-offset-3"
    >
      <div className={`${column} space-y-6 py-5 text-base leading-7 [overflow-wrap:anywhere]`}>
        {turns.map((turn, index) => (
          <div key={index} className="space-y-6">
            {turn.question && (
              <div className="ml-auto w-fit max-w-[88%] bg-secondary px-4 py-2.5">
                <p className="sr-only">You</p>
                <p className="whitespace-pre-wrap">{turn.question}</p>
              </div>
            )}
            <div className="flex gap-3">
              <LearnerMochi
                pose={turn.status ? "think" : "hello"}
                width={40}
                height={36}
                className="h-auto w-8 shrink-0 self-start sm:w-10"
              />
              <div className="min-w-0 flex-1">
                <p className="sr-only">Mochi</p>
                {turn.answer && (
                  <div className="[&_code]:rounded-none [&_p]:my-2 [&_p:first-child]:mt-0 [&_td]:border-border [&_th]:border-border">
                    <Suspense fallback={<p className="whitespace-pre-wrap">{turn.answer}</p>}>
                      <Markdown>{turn.answer}</Markdown>
                    </Suspense>
                  </div>
                )}
                {turn.status && !turn.answer && (
                  <p role="status" className="flex min-h-9 items-center gap-2 text-muted-foreground">
                    <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden />
                    {turn.status}
                  </p>
                )}
                <TurnFooter turn={turn} onRetry={last === turn ? () => onRetry(turn) : undefined} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
