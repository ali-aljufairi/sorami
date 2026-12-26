import { test } from "node:test"
import assert from "node:assert/strict"
import {
  overlaps,
  passageKey,
  passageLines,
  passageSentences,
  targetBlank,
  toggleHighlight,
} from "./passage.ts"

const text = "空は青い。「晴れですね。」と言った。\n\n　明日は[ １ ]でしょう"

test("sentence ranges and lines map back to the original passage", () => {
  const sentences = passageSentences(text)
  assert.deepEqual(
    sentences.map((s) => s.text),
    ["空は青い。", "「晴れですね。」", "と言った。", "明日は[ １ ]でしょう"],
  )
  for (const { text: sentence, range } of sentences) assert.equal(text.slice(...range), sentence)
  for (const line of passageLines(text)) assert.ok(text.startsWith(line.text, line.start))
})

test("tapping a sentence adds, then removes, any overlapping web highlight", () => {
  const added = toggleHighlight([[20, 22]], [0, 5])
  assert.deepEqual(added, [
    [20, 22],
    [0, 5],
  ])
  assert.deepEqual(toggleHighlight(added, [0, 5]), [[20, 22]])
  assert.deepEqual(toggleHighlight([[2, 8]], [0, 5]), [])
  assert.equal(
    toggleHighlight(
      Array.from({ length: 100 }, (_, i) => [i + 10, i + 11]),
      [0, 5],
    ),
    undefined,
  )
  assert.equal(overlaps([[2, 8]], 8, 9), false)
  assert.equal(overlaps([[2, 8]], 7, 9), true)
})

test("the target blank matches full width numbers and refuses ambiguity", () => {
  const target = targetBlank(text, "［1］")
  assert.equal(text.slice(target.start, target.end), "[ １ ]")
  assert.equal(target.number, "1")
  assert.equal(target.only, true)
  assert.equal(targetBlank(text, "[1]に入るものは？").only, false)
  assert.equal(targetBlank(text, "[2]"), undefined)
  assert.equal(targetBlank("[1] [1]", "[1]"), undefined)
  assert.match(passageKey(text), /^highlights-\d+-[a-z0-9]+$/)
})
