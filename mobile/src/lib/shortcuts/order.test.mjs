import assert from "node:assert/strict"
import test from "node:test"
import { moveItem, rankItems, recentShortcuts, rememberVisit, togglePin, visitedActivity } from "./order.ts"

const items = [{ type: "words" }, { type: "chat", session: true }, { type: "clips" }]

test("moves activities and ignores positions outside the list", () => {
  assert.deepEqual(moveItem(["a", "b", "c"], 0, 2), ["b", "c", "a"])
  assert.deepEqual(moveItem(["a", "b"], 1, 2), ["a", "b"])
  assert.deepEqual(moveItem(["a", "b"], 0, -1), ["a", "b"])
})

test("keeps activities missing from a saved order at the end", () => {
  assert.deepEqual(
    rankItems(items, ["chat", "words"]).map((item) => item.type),
    ["chat", "words", "clips"],
  )
})

test("records a session activity only once its session opens", () => {
  assert.equal(visitedActivity("/study/words", items), "words")
  assert.equal(visitedActivity("/study/chat", items), undefined)
  assert.equal(visitedActivity("/study/chat/chat-1", items), "chat")
  assert.equal(visitedActivity("/settings/words", items), undefined)
  assert.equal(visitedActivity("/study/unknown", items), undefined)
})

test("limits pins and keeps pinned activities out of recent", () => {
  assert.deepEqual(togglePin(["a", "b", "c"], "d"), ["a", "b", "c"])
  assert.deepEqual(togglePin(["a", "b"], "a"), ["b"])
  assert.deepEqual(rememberVisit(["a", "b"], "b"), ["b", "a"])
  assert.deepEqual(recentShortcuts(["a", "b", "c", "d", "e"], ["b"]), ["a", "c", "d"])
})
