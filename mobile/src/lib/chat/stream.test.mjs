import assert from "node:assert/strict"
import test from "node:test"
import { readLines } from "./stream.ts"

const encoder = new TextEncoder()

function body(text, size = 1) {
  const bytes = encoder.encode(text)
  let at = 0
  return new ReadableStream({
    pull(controller) {
      if (at >= bytes.length) return controller.close()
      controller.enqueue(bytes.slice(at, (at += size)))
    },
  })
}

async function last(stream) {
  let value
  for await (value of stream);
  return value
}

for (const size of [1, 2, 7, 4096]) {
  test(`joins text split into ${size} byte reads`, async () => {
    const seen = []
    for await (const lines of readLines(body('{"text":"図書館 🐱"}\n\n{"done":true}\n', size))) seen.push(...lines)
    assert.deepEqual(seen, ['{"text":"図書館 🐱"}', '{"done":true}'])
  })
}

test("reads a final line without a newline and cancels when stopped early", async () => {
  assert.deepEqual(await last(readLines(body('{"a":1}\r\n{"b":2}', 3))), ['{"b":2}'])
  let cancelled = false
  const stream = new ReadableStream({
    pull: (controller) => controller.enqueue(encoder.encode("one\ntwo\n")),
    cancel: () => {
      cancelled = true
    },
  })
  for await (const _ of readLines(stream)) break
  assert.equal(cancelled, true)
})
