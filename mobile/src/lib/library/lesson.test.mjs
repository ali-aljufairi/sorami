import assert from "node:assert/strict"
import { test } from "node:test"
import { lessons } from "../intro-lessons.ts"
import { lessonOptions } from "./lesson.ts"
import { strokeDiagram } from "./strokes.ts"

test("every lesson question offers three different answers with the right one", () => {
  for (const { words } of lessons)
    words.forEach((word, step) => {
      const options = lessonOptions(words, step)
      assert.equal(new Set(options).size, 3)
      assert.ok(options.includes(word[2]))
    })
})

test("stroke diagrams take theme colors and reject other markup", () => {
  const svg =
    '<?xml version="1.0"?><svg><g style="stroke:#000000"><path d="M1,1"/></g><g style="fill:#808080"/></svg>'
  assert.equal(
    strokeDiagram(svg, "#fff", "#aaa"),
    '<svg><g style="stroke:#fff"><path d="M1,1"/></g><g style="fill:#aaa"/></svg>',
  )
  assert.equal(strokeDiagram("nope", "#fff", "#aaa"), undefined)
  assert.equal(strokeDiagram(null, "#fff", "#aaa"), undefined)
})
