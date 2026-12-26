import type {
  ActivityDatesResponse,
  RecentActivitiesResponse,
  RecentActivity,
  QuickStats,
  ReviewCounts,
  StudyProgress,
} from "@/types/api"
import type { IntroLesson } from "@/lib/intro-lessons"

export function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0
}

export function normalizeProgress(progress: StudyProgress) {
  if (
    !isCount(progress.total_words_studied) ||
    !isCount(progress.total_available_words) ||
    progress.total_words_studied > progress.total_available_words
  )
    throw new Error("Invalid vocabulary progress")
  return progress
}

const queues = [
  { slug: "vocabulary", label: "Vocabulary", japanese: "言葉" },
  { slug: "kanji", label: "Kanji", japanese: "漢字" },
  { slug: "grammar", label: "Grammar", japanese: "文法" },
  { slug: "reading", label: "Reading", japanese: "読解" },
] as const

export function normalizeStats(stats: QuickStats) {
  const {
    items_in_review: due,
    total_study_sessions: total,
    total_sessions_completed: completed,
    review_counts: counts,
  } = stats
  if (
    !isCount(due) ||
    !isCount(stats.study_streak_days) ||
    !isCount(total) ||
    (stats.reviews_completed_today !== undefined && !isCount(stats.reviews_completed_today)) ||
    (stats.daily_review_progress !== undefined && !isCount(stats.daily_review_progress)) ||
    (completed !== undefined && (!isCount(completed) || completed > total))
  ) {
    throw new Error("Invalid study statistics")
  }
  if (
    counts !== undefined &&
    (!counts ||
      queues.some(({ slug }) => !isCount(counts[slug])) ||
      (counts.clips !== undefined && !isCount(counts.clips)) ||
      queues.reduce((sum, { slug }) => sum + counts[slug], counts.clips ?? 0) !== due)
  ) {
    throw new Error("Inconsistent review counts")
  }
  return counts ? stats : { ...stats, total_sessions_completed: undefined }
}

export function dailyReviewGoal(target: number, completed?: number) {
  const goal = `${target} ${target === 1 ? "review" : "reviews"}`
  if (completed === undefined) return `${goal} a day`
  return `${completed} of ${goal} today`
}

function calendarDay(value: number, zone: string) {
  const options = { year: "numeric", month: "2-digit", day: "2-digit" } as const
  let text: string
  try {
    text = new Intl.DateTimeFormat("en-US", { ...options, timeZone: zone }).format(value)
  } catch {
    text = new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(value)
  }
  const [month, day, year] = text.split(/\D+/).map(Number)
  return Date.UTC(year, month - 1, day)
}

export function relativeReviewDay(dueAt: string | null | undefined, zone = "UTC", now = Date.now()) {
  const due = Date.parse(dueAt ?? "")
  if (!Number.isFinite(due) || due <= now) return
  const days = Math.round((calendarDay(due, zone) - calendarDay(now, zone)) / 86_400_000)
  if (days < 1) return "today"
  return days === 1 ? "tomorrow" : `in ${days} days`
}

export function listNames(names: string[]) {
  if (names.length < 3) return names.join(" and ")
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`
}

export function reviewQueues(due?: number, counts?: ReviewCounts) {
  if (!due) return []
  const available = queues
    .filter(({ slug }) => !counts || counts[slug] > 0)
    .map((queue) => ({ ...queue, count: counts?.[queue.slug], href: `/srs-review/${queue.slug}` }))
  return counts?.clips
    ? [
        ...available,
        {
          slug: "clips",
          label: "Clips",
          japanese: "動画",
          count: counts.clips,
          href: "/study/clips?review=due",
        },
      ]
    : available
}

export function reviewPath(due?: number, counts?: ReviewCounts) {
  const available = reviewQueues(due, counts)
  if (!available.length) return undefined
  return available.length === 1 ? available[0].href : "/srs-review"
}

export function normalizeActivities(data: RecentActivitiesResponse) {
  if (data.items === null && data.total === 0) return { ...data, items: [] }
  if (
    !isCount(data.total) ||
    !Array.isArray(data.items) ||
    !data.items.every(
      (item) =>
        isCount(item?.id) &&
        typeof item.type === "string" &&
        typeof item.name === "string" &&
        typeof item.description === "string" &&
        typeof item.created_at === "string" &&
        Number.isFinite(Date.parse(item.created_at)),
    )
  ) {
    throw new Error("Invalid recent activity")
  }
  return data
}

function activityDate(value: string) {
  const key = value.slice(0, 10)
  const date = new Date(`${key}T00:00:00Z`)
  if (!Number.isFinite(date.valueOf()) || date.toISOString().slice(0, 10) !== key) {
    throw new Error("Invalid activity date")
  }
  return key
}

export function normalizeDates(data: ActivityDatesResponse) {
  if (!Array.isArray(data.dates)) throw new Error("Invalid activity dates")
  return { today: activityDate(data.today ?? new Date().toISOString()), dates: data.dates.map(activityDate) }
}

export function normalizeOverview({ calendar, ...stats }: QuickStats & { calendar?: ActivityDatesResponse }) {
  let dates: ActivityDatesResponse | undefined
  if (calendar) {
    try {
      dates = normalizeDates(calendar)
    } catch {
      dates = undefined
    }
  }
  return { stats: normalizeStats(stats), calendar: dates }
}

export function calendarDays(dates: string[], today: string) {
  const active = new Set(dates)
  const end = Date.parse(`${today}T00:00:00Z`)

  return Array.from({ length: 28 }, (_, index) => {
    const day = new Date(end - (27 - index) * 86_400_000)
    const key = day.toISOString().slice(0, 10)
    return { day, key, studied: active.has(key) }
  })
}

type ActivityLink = {
  title: string
  href: string
  sessionType?: "chat" | "drawing" | "speech" | "agent" | "companion-study"
}

const activities: Record<string, ActivityLink> = {
  clips: { title: "Clips", href: "/study/clips" },
  words: { title: "Vocabulary", href: "/study/words" },
  kanji: { title: "Kanji", href: "/study/kanji" },
  grammar: { title: "Grammar", href: "/study/grammar" },
  reading: { title: "Reading", href: "/study/reading" },
  word_builder: { title: "Word builder", href: "/study/word-builder" },
  chat: { title: "Chat with Mochi", href: "/study/chat", sessionType: "chat" },
  drawing: { title: "Handwriting", href: "/study/drawing", sessionType: "drawing" },
  speech: { title: "Speech", href: "/study/speech", sessionType: "speech" },
  agent: { title: "Study planner", href: "/study/agent", sessionType: "agent" },
  companion: { title: "Conversation", href: "/study/companion-study", sessionType: "companion-study" },
  achievement: { title: "Achievement", href: "/study" },
}

export function activityLink(item: { type: string; name: string }): ActivityLink {
  switch (item.type) {
    case "quiz":
      return /reading/i.test(item.name) ? activities.reading : activities.grammar
    case "vocabulary":
      return activities.words
    case "flashcards":
      return /kanji/i.test(item.name) ? activities.kanji : activities.words
    default:
      return Object.prototype.hasOwnProperty.call(activities, item.type)
        ? activities[item.type]
        : { title: "Study session", href: "/study" }
  }
}

export function activityResult(item: RecentActivity) {
  const { description, score, total } = item
  const graded = [
    "clips",
    "flashcards",
    "quiz",
    "words",
    "vocabulary",
    "kanji",
    "grammar",
    "reading",
  ].includes(item.type)
  const status = description === "Started" || description === "Completed" ? description : undefined
  const result =
    graded && status === "Completed" && isCount(score) && isCount(total) && total > 0 && score <= total
      ? `${score}/${total} correct`
      : status
  return { ...item, ...activityLink(item), result }
}

interface StudyOptions {
  subscribed: boolean
  due?: number
  counts?: ReviewCounts
  last?: ActivityLink
  level?: number
  lesson?: Pick<IntroLesson, "heading" | "name" | "slug">
  completedIntroduction?: Pick<IntroLesson, "level" | "heading">
  firstVisit: boolean
}

export function nextStudy({
  subscribed,
  due,
  counts,
  last,
  level,
  lesson,
  firstVisit,
  completedIntroduction,
}: StudyOptions): Omit<ActivityLink, "title"> & {
  label: string
  message?: string
  mood: "cheer" | "hello" | "think"
} {
  if (!subscribed && completedIntroduction && level === (completedIntroduction.level || 5)) {
    const kana = completedIntroduction.level === 0
    return {
      href: kana ? "/learn/jlpt-n5" : "/study/courses",
      label: kana ? "Try your first words" : "Choose a course",
      message: `You finished “${completedIntroduction.heading}”.`,
      mood: "cheer",
    }
  }
  if (!subscribed) {
    return {
      href: lesson ? `/learn/${lesson.slug}` : "/learn",
      label: "Try a free lesson",
      message: lesson?.heading,
      mood: "hello",
    }
  }

  const review = reviewPath(due, counts)
  if (review && due) {
    return {
      href: review,
      label: "Review now",
      message:
        due === 1
          ? "One item is ready for review."
          : `${due.toLocaleString("en")} items are ready for review.`,
      mood: "think",
    }
  }

  if (firstVisit) {
    return {
      href: "/study/words",
      label: "Study vocabulary",
      mood: "hello",
    }
  }

  if (last && last.href !== "/study") {
    return {
      href: last.href,
      sessionType: last.sessionType,
      label: last.sessionType ? `Open ${last.title.toLowerCase()}` : `Practice ${last.title.toLowerCase()}`,
      mood: due === 0 ? "cheer" : "hello",
    }
  }

  return {
    href: "/study",
    label: "Start studying",
    mood: "hello",
  }
}

const summarySubjects = [
  "flashcards",
  "kanji",
  "quiz",
  "reading",
  "clips",
  "chat",
  "word_builder",
  "speech",
  "companion",
] as const
const termPattern = /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}々〆ー・]+$/u

export type LearningSummary = {
  activity: {
    subject: (typeof summarySubjects)[number]
    sessions: number
    answers: number
    correct: number
  }[]
  terms: { subject: "word" | "kanji"; term: string; attempts: number; misses: number }[]
}

export function normalizeLearning(data: LearningSummary): LearningSummary {
  if (
    !Array.isArray(data?.activity) ||
    !Array.isArray(data.terms) ||
    !data.activity.every(
      (row) =>
        summarySubjects.includes(row?.subject) &&
        isCount(row.sessions) &&
        row.sessions > 0 &&
        isCount(row.answers) &&
        isCount(row.correct) &&
        row.correct <= row.answers,
    )
  ) {
    throw new Error("Invalid learning history")
  }
  return {
    activity: data.activity,
    terms: data.terms.filter(
      (row) =>
        (row?.subject === "word" || row?.subject === "kanji") &&
        typeof row.term === "string" &&
        row.term.length <= 64 &&
        termPattern.test(row.term) &&
        isCount(row.attempts) &&
        isCount(row.misses) &&
        row.misses >= 2 &&
        row.misses <= row.attempts,
    ),
  }
}
