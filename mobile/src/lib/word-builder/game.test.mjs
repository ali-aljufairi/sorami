import assert from "node:assert/strict"
import test from "node:test"
import { checkWord, clock, emptySlots, placeTile, secondsLeft } from "./game.ts"

const tile = (character) => ({ character })
const words = [{ kanji: "日本" }, { kanji: "日本語" }]
const slots = (text) => {
  let value = emptySlots()
  for (const character of text) value = placeTile(value, tile(character))
  return value
}

test("counts wall-clock time, including time spent in the background", () => {
  assert.equal(secondsLeft(10_000, 0), 10)
  assert.equal(secondsLeft(10_000, 9_001), 1)
  assert.equal(secondsLeft(10_000, 90_000), 0)
  assert.equal(clock(605), "10:05")
})

test("fills the first empty slot and stops when the board is full", () => {
  assert.deepEqual(placeTile([tile("日"), null, tile("語"), null], tile("本")), [
    tile("日"),
    tile("本"),
    tile("語"),
    null,
  ])
  assert.equal(placeTile(slots("日本語学"), tile("生")), undefined)
})

test("waits for more kanji during automatic checks", () => {
  assert.equal(checkWord(slots("日"), words, [], false), undefined)
  assert.equal(checkWord(slots("本日"), words, [], true), undefined)
  assert.equal(checkWord(slots("本日"), words, [], false).result, "wrong")
  assert.equal(checkWord(slots("本日語学"), words, [], true).result, "wrong")
})

test("accepts each word once", () => {
  assert.deepEqual(checkWord(slots("日本"), words, [], true), {
    result: "correct",
    text: "日本",
    word: words[0],
  })
  assert.equal(checkWord(slots("日本"), words, [words[0]], true).result, "repeated")
})
