import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { ArrowRight } from "lucide-react"
import { LearnerMochi } from "@/components/coach/mochi-rewards"
import type { LevelTestOverview, LevelTestResult } from "@/hooks/api/useLevelTest"
import { useUpdateUserSettings, useUserSettings } from "@/hooks/api/useUserSettings"
import { PastResults } from "./past-results"
import { QuestionText } from "./question-text"

const skillNames = { vocabulary: "Vocabulary", kanji: "Kanji", grammar: "Grammar", reading: "Reading" }
const standings = { strong: "Strong", steady: "", weak: "Needs work" }
const firstMissed = 5

export function LevelTestResultView({
  result,
  past,
  starting,
  startFailed,
  onRetake,
}: {
  result: LevelTestResult
  past: LevelTestOverview["results"]
  starting: boolean
  startFailed: boolean
  onRetake: () => void
}) {
  const settings = useUserSettings()
  const save = useUpdateUserSettings()
  const title = useRef<HTMLHeadingElement>(null)
  const [all, setAll] = useState(false)
  const [level, setLevel] = useState(result.level || 5)
  const current = settings.data?.current_jlpt_level
  const missed = all ? result.missed : result.missed.slice(0, firstMissed)

  useEffect(() => title.current?.focus({ preventScroll: true }), [])

  return (
    <div className="mx-auto grid w-full max-w-[67rem] gap-9">
      <section className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-border pb-6">
        <div>
          <h1
            ref={title}
            tabIndex={-1}
            className="text-3xl font-bold tracking-tight outline-none sm:text-5xl"
          >
            {result.level ? `Your level is around N${result.level}` : "Start with the basics"}
          </h1>
          <p className="mt-3 text-base sm:text-lg">This is an estimate, not an official JLPT score.</p>
          {current && (
            <div className="mt-5 flex min-h-12 flex-wrap items-end gap-x-6 gap-y-3">
              <label className="grid gap-1 font-medium">
                Your JLPT level
                <select
                  className="min-h-12 w-28 rounded-sm border border-input bg-background px-3"
                  value={level}
                  disabled={save.isPending}
                  onChange={(event) => {
                    save.reset()
                    setLevel(Number(event.target.value))
                  }}
                >
                  {[5, 4, 3, 2, 1].map((value) => (
                    <option key={value} value={value}>
                      N{value}
                    </option>
                  ))}
                </select>
              </label>
              {level === current ? (
                <Link className="action" href={result.level ? "/study" : "/learn/hiragana"}>
                  {result.level ? "Choose an activity" : "Start the first lesson"} <ArrowRight />
                </Link>
              ) : (
                <>
                  <button
                    type="button"
                    className="action"
                    disabled={save.isPending}
                    onClick={() => save.mutate({ current_jlpt_level: level })}
                  >
                    {save.isPending ? "Saving…" : `Set my level to N${level}`}
                  </button>
                  <Link className="text-link inline-flex min-h-12 items-center" href="/study">
                    Keep N{current}
                  </Link>
                </>
              )}
            </div>
          )}
          <p role="status" className="sr-only">
            {save.isSuccess && `Your level is set to N${current}.`}
          </p>
          {save.isError && (
            <p role="alert" className="mt-3 text-destructive">
              Your level wasn’t saved. Please try again.
            </p>
          )}
        </div>
        <LearnerMochi pose="cheer" width={220} height={196} alt="" className="h-auto w-24 sm:w-56" />
      </section>

      <section aria-labelledby="level-test-skills">
        <h2 id="level-test-skills" className="text-xl font-semibold tracking-tight sm:text-2xl">
          Skills
        </h2>
        <table className="mt-2 w-full border-t border-border text-left">
          <thead className="sr-only">
            <tr>
              <th>Skill</th>
              <th>Correct answers</th>
              <th>Compared with your level</th>
            </tr>
          </thead>
          <tbody>
            {result.skills
              .filter(({ total }) => total > 0)
              .map(({ skill, correct, total, standing }) => (
                <tr key={skill} className="border-b border-border">
                  <th scope="row" className="w-2/5 py-3 font-semibold">
                    {skillNames[skill]}
                  </th>
                  <td className="py-3 tabular-nums">
                    {correct} of {total}
                  </td>
                  <td
                    className={`py-3 text-right font-medium ${standing === "weak" ? "text-destructive" : "text-[var(--success)]"}`}
                  >
                    {standings[standing]}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </section>

      {missed.length > 0 && (
        <section aria-labelledby="level-test-missed">
          <h2 id="level-test-missed" className="text-xl font-semibold tracking-tight sm:text-2xl">
            Missed questions
          </h2>
          <ol className="mt-2 border-t border-border">
            {missed.map((question, i) => (
              <li key={i} className="grid gap-2 border-b border-border py-4 md:grid-cols-2 md:gap-10">
                <div className="min-w-0">
                  <p
                    lang="ja"
                    className="text-lg leading-relaxed font-medium wrap-anywhere whitespace-pre-line"
                  >
                    <QuestionText prompt={question.prompt} target={question.target} />
                  </p>
                  {question.passage && (
                    <details className="mt-1">
                      <summary className="min-h-11 cursor-pointer content-center text-primary">
                        Passage
                      </summary>
                      <p lang="ja" className="leading-[1.9] wrap-anywhere whitespace-pre-line">
                        {question.passage}
                      </p>
                    </details>
                  )}
                </div>
                <dl className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] content-start gap-x-4 gap-y-1">
                  <dt className="text-muted-foreground">Answer</dt>
                  <dd lang="ja" className="font-semibold wrap-anywhere">
                    {question.choices[question.correct]}
                  </dd>
                  <dt className="text-muted-foreground">You chose</dt>
                  <dd lang={question.choice === null ? undefined : "ja"} className="wrap-anywhere">
                    {question.choice === null ? "I don’t know" : question.choices[question.choice]}
                  </dd>
                </dl>
              </li>
            ))}
          </ol>
          {!all && result.missed.length > firstMissed && (
            <button type="button" className="text-link mt-3 min-h-11" onClick={() => setAll(true)}>
              Show all {result.missed.length}
            </button>
          )}
        </section>
      )}
      <PastResults results={past} />
      <div>
        <button type="button" className="text-link min-h-11" disabled={starting} onClick={onRetake}>
          {starting ? "Loading…" : "Take the test again"}
        </button>
        {startFailed && (
          <p role="alert" className="text-destructive">
            We couldn’t start the test. Please try again.
          </p>
        )}
      </div>
    </div>
  )
}
