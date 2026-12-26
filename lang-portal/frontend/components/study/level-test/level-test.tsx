"use client"

import { useState } from "react"
import { useAuth } from "@clerk/nextjs"
import { useRouter, useSearchParams } from "next/navigation"
import { ArrowRight } from "lucide-react"
import { LearnerMochi } from "@/components/coach/mochi-rewards"
import { useLevelTest, useLevelTestOverview, useStartLevelTest } from "@/hooks/api/useLevelTest"
import { LevelTestQuestionView } from "./level-test-question"
import { LevelTestResultView } from "./level-test-result"
import { PastResults } from "./past-results"

export function LevelTest() {
  const { isLoaded, userId } = useAuth()
  return isLoaded && userId ? <LevelTestSession key={userId} /> : <p role="status">Loading level test…</p>
}

function LevelTestSession() {
  const router = useRouter()
  const requested = Number(useSearchParams().get("result"))
  const resultId = Number.isInteger(requested) && requested > 0 ? requested : undefined
  const [running, setRunning] = useState<number>()
  const overview = useLevelTestOverview()
  const start = useStartLevelTest()
  const shown = useLevelTest(resultId ?? running)

  function begin() {
    if (start.isPending) return
    start.mutate(undefined, {
      onSuccess: (state) => {
        setRunning(state.id)
        if (resultId) router.push("/study/level-test")
      },
    })
  }

  if (resultId ?? running) {
    if (shown.data?.result) {
      return (
        <LevelTestResultView
          key={shown.data.id}
          result={shown.data.result}
          past={overview.data?.results.filter(({ id }) => id !== shown.data.id) ?? []}
          starting={start.isPending}
          startFailed={start.isError}
          onRetake={begin}
        />
      )
    }
    if (shown.data?.question && !resultId) {
      return (
        <LevelTestQuestionView
          key={`${shown.data.id}-${shown.data.number}`}
          test={shown.data}
          question={shown.data.question}
          onFinish={(id) => router.replace(`/study/level-test?result=${id}`)}
        />
      )
    }
    if (shown.isPending) return <p role="status">Loading level test…</p>
    if (shown.isError) {
      return (
        <div role="alert">
          <h1 className="text-2xl font-semibold">We couldn’t load this level test.</h1>
          <button type="button" className="text-link" onClick={() => shown.refetch()}>
            Try again
          </button>
        </div>
      )
    }
  }

  if (overview.isError) {
    return (
      <div role="alert">
        <h1 className="text-2xl font-semibold">We couldn’t load the level test.</h1>
        <button type="button" className="text-link" onClick={() => overview.refetch()}>
          Try again
        </button>
      </div>
    )
  }
  if (!overview.data) return <p role="status">Loading level test…</p>

  return (
    <div className="mx-auto grid w-full max-w-[67rem] gap-8">
      <section className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-border pb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Find your JLPT level</h1>
          <p className="mt-3 text-base sm:text-lg">
            Up to 24 questions, about 7 minutes. If you leave, you can continue within a week.
          </p>
          <button type="button" className="action mt-5" disabled={start.isPending} onClick={begin}>
            {start.isPending ? "Loading…" : overview.data.active ? "Continue test" : "Start test"}{" "}
            <ArrowRight />
          </button>
          {start.isError && (
            <p role="alert" className="mt-3 text-destructive">
              {start.error.message}
            </p>
          )}
        </div>
        <LearnerMochi pose="think" width={220} height={196} alt="" className="h-auto w-24 sm:w-56" />
      </section>
      <PastResults results={overview.data.results} />
    </div>
  )
}
