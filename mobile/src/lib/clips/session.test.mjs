import assert from "node:assert/strict"
import { test } from "node:test"
import { beginClips, ClipSetError, configure, saveClips } from "./session.ts"

const draft = { type: "all", count: 5, series: "", due: false }
const video = { kind: "video", clip_id: 4, series: "Show", title: "One", duration_ms: 2000 }
const question = {
  id: 4,
  question_type: "cloze",
  question_text: "＿＿＿を見る",
  answers: ["空", "海"],
  correct_index: 0,
  clip: video,
}
const start = (questions) => ({ start: async () => ({ id: 9, questions }) })

test("sends the web payload and limits a set to one show only when chosen", () => {
  assert.deepEqual(configure({ ...draft, due: true }), {
    level: 0,
    question_type: "all",
    use_srs: true,
    question_count: 5,
    shuffle_options: true,
  })
  assert.equal(configure({ ...draft, series: "Show" }).series, "Show")
})

test("explains empty sets and refuses incomplete ones", async () => {
  await assert.rejects(beginClips(start([]), { ...draft, due: true }), /No due clips/)
  await assert.rejects(beginClips(start([]), { ...draft, type: "familiar" }), /practiced words/)
  for (const broken of [
    { ...question, clip: undefined },
    { ...question, clip: { ...video, clip_id: 5 } },
    { ...question, answers: ["空"] },
    { ...question, answers: ["空", ""] },
    { ...question, correct_index: 2 },
  ])
    await assert.rejects(beginClips(start([broken]), draft), ClipSetError)
  await assert.rejects(beginClips(start([question, question]), draft), ClipSetError)
})

test("submits picks against the original ids and checks the reply", async () => {
  const run = await beginClips(start([question]), draft)
  assert.equal(run.prompts[0].question, "Which word fills the gap?")
  let sent
  const reply = (row) => ({
    submit: async (value) => {
      sent = value
      return { session_id: 9, total: 1, results: [{ question_id: 4, user_answer: 1, ...row }] }
    },
  })
  await saveClips(reply(), run, [1])
  assert.deepEqual(sent, { session_id: 9, answers: [{ question_id: 4, answer: 1 }] })
  await assert.rejects(saveClips(reply({ user_answer: 0 }), run, [1]))
  await assert.rejects(saveClips(reply(), run, []))
  await assert.rejects(saveClips(reply(), run, [7]))
})
