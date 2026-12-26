const questions = [
  { prompt: "まいにち ほんを ＿＿＿＿ 。", choices: ["よみます", "のみます", "たべます", "ききます"] },
  { prompt: "学校へ行きます。", target: "学校", choices: ["がっこう", "がくこう", "がこう", "がっこ"] },
  {
    prompt: "きょうの天気は？",
    passage: "きょうは雪です。\nあしたは雨です。",
    choices: ["雪", "雨", "晴れ", "風"],
  },
]
const url = "/api/langportal/level-test"
const at = "2026-05-01T09:00:00Z"
const total = 24

export function levelTests({ number = 0, lost = false, past = false } = {}) {
  let current = number
  let done = false
  let failing = lost
  const finished = (level, missed) => ({
    level,
    finished_at: at,
    skills: ["vocabulary", "kanji", "grammar", "reading"].map((skill, i) => ({
      skill,
      correct: 6 - i,
      total: 6,
      standing: ["strong", "steady", "steady", "weak"][i],
    })),
    missed,
  })
  const state = () =>
    done
      ? {
          id: 8,
          number: questions.length,
          total,
          result: finished(3, [{ ...questions[1], skill: "kanji", correct: 0, choice: null }]),
        }
      : { id: 8, number: current, total, question: questions[current - 1] }
  return (method, path, body) => {
    if (path === url) {
      return {
        active: current && !done ? { id: 8, number: current, total } : null,
        results: [
          ...(done ? [{ id: 8, level: 3, finished_at: at }] : []),
          ...(past
            ? [
                { id: 7, level: 5, finished_at: at },
                { id: 6, level: 0, finished_at: at },
              ]
            : []),
        ],
      }
    }
    if (path === url + "/start") {
      current ||= 1
      return state()
    }
    if (method === "get" && path === url + "/8") return state()
    if (method === "get" && path === url + "/7") return { id: 7, number: 24, total, result: finished(5, []) }
    if (method === "get" && path === url + "/6") return { id: 6, number: 12, total, result: finished(0, []) }
    if (path === url + "/8/answers") {
      if (failing) {
        failing = false
        throw Error("Offline")
      }
      if (body.number === current) {
        if (current === questions.length) done = true
        else current++
      }
      return state()
    }
  }
}
