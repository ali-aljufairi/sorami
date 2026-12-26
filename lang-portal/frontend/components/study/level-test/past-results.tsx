import Link from "next/link"
import { ArrowRight } from "lucide-react"
import type { LevelTestOverview } from "@/hooks/api/useLevelTest"

export function PastResults({ results }: { results: LevelTestOverview["results"] }) {
  if (!results.length) return null
  return (
    <section aria-labelledby="past-level-tests">
      <h2 id="past-level-tests" className="text-xl font-semibold tracking-tight sm:text-2xl">
        Past results
      </h2>
      <ul className="mt-2 border-t border-border">
        {results.map(({ id, level, finished_at }) => (
          <li key={id} className="border-b border-border">
            <Link
              href={`/study/level-test?result=${id}`}
              className="flex min-h-12 items-center gap-4 py-2 hover:text-primary"
            >
              <span className="w-20 font-semibold">{level ? `N${level}` : "Basics"}</span>
              <time dateTime={finished_at} className="flex-1 text-muted-foreground">
                {new Date(finished_at).toLocaleDateString(undefined, { dateStyle: "medium" })}
              </time>
              <ArrowRight className="size-5 shrink-0 text-primary" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
