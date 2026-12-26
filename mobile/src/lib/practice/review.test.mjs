import { test } from "node:test"
import assert from "node:assert/strict"
import { reviewDay, reviewQueue, reviewTime } from "./review.ts"
import { quizPrompts } from "./quiz.ts"

test("queues list due subjects and link clips to their due review", () => {
  const counts = { vocabulary: 3, kanji: 0, grammar: 1, reading: 0, clips: 2 }
  const { rows } = reviewQueue({ items_in_review: 6, review_counts: counts })
  assert.deepEqual(
    rows.map(({ href, count }) => [href, count]),
    [
      ["/srs-review/vocabulary", 3],
      ["/srs-review/grammar", 1],
      ["/study/clips?review=due", 2],
    ],
  )
  assert.equal(reviewQueue({ items_in_review: 4 }).rows.length, 4)
  assert.deepEqual(reviewQueue({ items_in_review: 0 }).rows, [])
  assert.throws(() => reviewQueue({ items_in_review: 5, review_counts: counts }), /Inconsistent/)
  assert.throws(() => reviewQueue({}), /Invalid/)
})

test("review days follow the learner's time zone", () => {
  const now = Date.parse("2026-12-31T14:00:00Z")
  assert.equal(reviewDay("2026-12-31T16:00:00Z", "UTC", now), "today")
  assert.equal(reviewDay("2026-12-31T16:00:00Z", "Asia/Tokyo", now), "tomorrow")
  assert.equal(reviewDay("2027-01-03T16:00:00Z", "Nowhere/Invalid", now), "in 3 days")
  assert.equal(reviewDay("2026-12-31T13:00:00Z", "UTC", now), undefined)
  assert.equal(reviewDay(null, "UTC", now), undefined)
  assert.match(reviewTime("2026-12-31T16:05:00Z", "UTC", now), /^today at 4:05\sPM$/)
})

test("generated quizzes need the requested count and one correct choice each", () => {
  const question = {
    grammar_point: "は",
    question: "私＿学生です。",
    explanation: "Topic marker.",
    choices: ["が", "は", "を", "に"].map((text) => ({ text, is_correct: text === "は" })),
  }
  const [prompt] = quizPrompts({ quiz: { questions: [question] } }, 1)
  assert.equal(prompt.correct, 1)
  assert.equal(prompt.explanation, "は\nTopic marker.")
  assert.throws(() => quizPrompts({ quiz: { questions: [question] } }, 3))
  const ambiguous = { ...question, choices: question.choices.map((c) => ({ ...c, is_correct: true })) }
  assert.throws(() => quizPrompts({ quiz: { questions: [ambiguous] } }, 1))
})
