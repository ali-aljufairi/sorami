import type { QuickStats } from "@/types/api"

const queues = [
  { slug: "vocabulary", label: "Vocabulary", japanese: "言葉" },
  { slug: "kanji", label: "Kanji", japanese: "漢字" },
  { slug: "grammar", label: "Grammar", japanese: "文法" },
  { slug: "reading", label: "Reading", japanese: "読解" },
] as const

const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0

export function reviewQueue({ items_in_review: due, review_counts: counts, next_due_at: next }: QuickStats) {
  if (!isCount(due)) throw new Error("Invalid review count")
  if (
    counts &&
    (queues.some(({ slug }) => !isCount(counts[slug])) ||
      (counts.clips !== undefined && !isCount(counts.clips)) ||
      queues.reduce((sum, { slug }) => sum + counts[slug], counts.clips ?? 0) !== due)
  )
    throw new Error("Inconsistent review counts")
  const rows: { slug: string; label: string; japanese: string; count?: number; href: string }[] = due
    ? queues
        .filter(({ slug }) => !counts || counts[slug] > 0)
        .map((queue) => ({ ...queue, count: counts?.[queue.slug], href: "/srs-review/" + queue.slug }))
    : []
  if (counts?.clips)
    rows.push({
      slug: "clips",
      label: "Clips",
      japanese: "動画",
      count: counts.clips,
      href: "/study/clips?review=due",
    })
  return { due, rows, next: next ?? undefined }
}

function safeZone(zone?: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone })
    return zone ?? "UTC"
  } catch {
    return "UTC"
  }
}

function calendarDay(value: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(value)
  const part = (type: string) => Number(parts.find((item) => item.type === type)?.value)
  return Date.UTC(part("year"), part("month") - 1, part("day"))
}

export function reviewDay(dueAt: string | null | undefined, zone?: string, now = Date.now()) {
  const due = Date.parse(dueAt ?? "")
  if (!Number.isFinite(due) || due <= now) return
  const timeZone = safeZone(zone)
  const days = Math.round((calendarDay(due, timeZone) - calendarDay(now, timeZone)) / 86_400_000)
  return days === 0 ? "today" : days === 1 ? "tomorrow" : "in " + days + " days"
}

export function reviewTime(dueAt: string | null | undefined, zone?: string, now = Date.now()) {
  const day = reviewDay(dueAt, zone, now)
  if (!day) return
  const time = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: safeZone(zone),
  }).format(Date.parse(dueAt!))
  return day + " at " + time
}
