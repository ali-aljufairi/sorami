import assert from "node:assert/strict"
import { test } from "node:test"
import {
  activityResult,
  calendarDays,
  dailyReviewGoal,
  listNames,
  nextStudy,
  normalizeLearning,
  normalizeStats,
  relativeReviewDay,
  reviewPath,
} from "./dashboard-data.ts"

const counts = { vocabulary: 2, kanji: 0, grammar: 0, reading: 0 }

test("reviews take priority and open the only subject with due items", () => {
  assert.equal(reviewPath(2, counts), "/srs-review/vocabulary")
  assert.equal(reviewPath(3, { ...counts, clips: 1 }), "/srs-review")
  assert.equal(reviewPath(0, counts), undefined)
  const action = nextStudy({ subscribed: true, due: 2, counts, firstVisit: false })
  assert.equal(action.label, "Review now")
  assert.equal(action.href, "/srs-review/vocabulary")
})

test("free learners are sent to a lesson even with reviews due", () => {
  assert.equal(nextStudy({ subscribed: false, due: 2, counts, firstVisit: false }).href, "/learn")
})

test("review days follow the learner's time zone", () => {
  const now = Date.parse("2026-12-25T14:30:00Z")
  assert.equal(relativeReviewDay("2026-12-25T15:30:00Z", "UTC", now), "today")
  assert.equal(relativeReviewDay("2026-12-25T15:30:00Z", "Asia/Tokyo", now), "tomorrow")
  assert.equal(relativeReviewDay("2027-01-01T15:00:00Z", "UTC", now), "in 7 days")
  assert.equal(relativeReviewDay("2026-12-26T01:00:00Z", "Not/AZone", now), "tomorrow")
  assert.equal(relativeReviewDay("2026-12-24T01:00:00Z", "UTC", now), undefined)
})

test("the calendar covers 28 days ending today", () => {
  const days = calendarDays(["2026-12-25"], "2026-12-25")
  assert.equal(days.length, 28)
  assert.deepEqual([days[0].key, days[27].key, days[27].studied], ["2026-11-28", "2026-12-25", true])
})

test("inconsistent review counts are rejected", () => {
  assert.throws(() =>
    normalizeStats({
      items_in_review: 3,
      study_streak_days: 0,
      total_study_sessions: 0,
      review_counts: counts,
    }),
  )
})

test("activity results only show grades for completed quizzes", () => {
  const item = { id: 1, type: "quiz", name: "Reading", created_at: "2026-12-25", score: 3, total: 5 }
  assert.equal(activityResult({ ...item, description: "Completed" }).result, "3/5 correct")
  assert.equal(activityResult({ ...item, description: "Started" }).result, "Started")
  assert.equal(activityResult({ ...item, description: "Completed" }).href, "/study/reading")
})

test("learning history drops malformed terms and rejects bad totals", () => {
  const term = { subject: "word", term: "約束", attempts: 4, misses: 2 }
  const data = normalizeLearning({ activity: [], terms: [term, null, { ...term, term: "<b>" }] })
  assert.deepEqual(data.terms, [term])
  assert.throws(() =>
    normalizeLearning({ activity: [{ subject: "quiz", sessions: 1, answers: 1, correct: 2 }], terms: [] }),
  )
})

test("goal and list wording", () => {
  assert.equal(dailyReviewGoal(20, 5), "5 of 20 reviews today")
  assert.equal(dailyReviewGoal(20, 25), "25 of 20 reviews today")
  assert.equal(listNames(["a", "b", "c"]), "a, b, and c")
})
