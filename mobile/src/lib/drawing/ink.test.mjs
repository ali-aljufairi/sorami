import assert from "node:assert/strict"
import test from "node:test"
import { guidePaths, hasVisibleInk, strokePath } from "./ink.ts"

const line = (y, erase = false) => ({
  erase,
  points: [
    { x: 100, y },
    { x: 300, y },
  ],
})

test("draws a dot for a single point and a line for a stroke", () => {
  assert.equal(strokePath([{ x: 1, y: 2 }]), "M1.0 2.0L1.0 2.0")
  assert.equal(strokePath(line(5).points), "M100.0 5.0L300.0 5.0")
})

test("finds ink only where the eraser hasn’t covered it", () => {
  assert.equal(hasVisibleInk([], 720, 720), false)
  assert.equal(hasVisibleInk([line(100)], 720, 720), true)
  assert.equal(hasVisibleInk([line(100), line(105, true)], 720, 720), false)
  assert.equal(hasVisibleInk([line(100), line(200, true)], 720, 720), true)
  assert.equal(hasVisibleInk([line(100, true), line(100)], 720, 720), true)
  assert.equal(hasVisibleInk([line(900)], 720, 720), false)
})

test("notices ink left between two erased ends", () => {
  const dot = (x) => ({ erase: true, points: [{ x, y: 100 }] })
  assert.equal(hasVisibleInk([line(100), dot(100), dot(300)], 720, 720), true)
})

test("reads stroke order paths and skips other attributes", () => {
  const svg = `<svg><g><path id="kvg:1-s1" kvg:type="㇐" d="M1,2c3,4"/><path d='M5,6'/></g><text d="no">1</text></svg>`
  assert.deepEqual(guidePaths(svg), ["M1,2c3,4", "M5,6"])
  assert.deepEqual(guidePaths(null), [])
})
