import assert from "node:assert/strict"
import test from "node:test"
import { audioLevel, maxSeconds, sampleRate, transcriptError, wavHeaderSize } from "./audio.ts"

test("maps quiet and loud audio to the meter range", () => {
  assert.equal(audioLevel(new Int16Array()), 0)
  assert.equal(audioLevel(new Int16Array(160)), 0)
  assert.equal(audioLevel(new Int16Array(160).fill(32767)), 1)
  const speech = audioLevel(new Int16Array(160).fill(1600))
  assert.ok(speech > 0.5 && speech < 0.9)
})

test("stops before a recording passes the upload limit", () => {
  assert.ok(maxSeconds * sampleRate * 2 + wavHeaderSize < 25 * 1024 * 1024)
})

test("explains upload failures", () => {
  assert.match(transcriptError("FILE_TOO_LARGE"), /25 MB/)
  assert.match(transcriptError("AUTH_REQUIRED"), /Sign in/)
  assert.match(transcriptError(), /Try again/)
})
