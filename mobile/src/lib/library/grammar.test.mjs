import assert from "node:assert/strict"
import { test } from "node:test"
import { matchesGrammar, paragraphs, readingSpans, spelling, splitStructure } from "./grammar.ts"

test("structure separates joined patterns and footnotes", () => {
  assert.deepEqual(splitStructure("Verb［て form］ + からNoun + から"), {
    patterns: ["Verb［て form］ + から", "Noun + から"],
    notes: [],
  })
  const { patterns, notes } = splitStructure("Noun + は (1) Used for topics")
  assert.deepEqual(patterns, ["Noun + は"])
  assert.deepEqual(notes, ["(1) Used for topics"])
})

test("readings use position to choose between alternatives", () => {
  const readings = [
    { kanji: "日", reading: "ひ", position: 0 },
    { kanji: "日", reading: "にち", position: 2 },
    { kanji: "日本", reading: "にほん", position: 9 },
  ]
  assert.deepEqual(
    readingSpans("日と日", readings).map((span) => span.kana),
    ["ひ", "にち"],
  )
  assert.deepEqual(readingSpans("あ日", readings), [])
  assert.deepEqual(readingSpans("𠮷日本", readings), [{ start: 1, end: 3, kana: "にほん", level: 0 }])
})

test("dictation ignores spaces, punctuation and width", () => {
  assert.equal(spelling("猫が、 います。"), spelling("猫がいます"))
  assert.notEqual(spelling("猫がいます"), spelling("犬がいます"))
})

test("grammar search and usage paragraphs", () => {
  assert.equal(matchesGrammar({ key: "てから", structure: "Verb + から" }, "VERB"), true)
  assert.equal(matchesGrammar({ key: "てから", structure: null }, "まで"), false)
  assert.deepEqual(paragraphs("It is polite.Use it often.\nEnd"), ["It is polite.", "Use it often.", "End"])
})
