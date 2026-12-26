import assert from "node:assert/strict"
import { afterEach, beforeEach, mock, test } from "node:test"
import { parseCallEvent, callScript } from "./bridge.ts"
import { CallSession } from "./call-session.ts"
import { isRecoverableError } from "./errors.ts"

beforeEach(() =>
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: Date.parse("2026-01-02T03:04:05Z") }),
)
afterEach(() => mock.timers.reset())

const settle = async () => {
  for (let i = 0; i < 12; i++) await Promise.resolve()
}

function setup(change = {}) {
  const sent = []
  const saved = []
  let count = 2
  const deps = {
    sessionId: "companion-1",
    key: "public",
    send: (command) => sent.push(command),
    checkLimit: async () => ({ can_start: true, plan: "basic" }),
    usage: async () => ({ month_year: "2026-01", session_count: count }),
    microphone: async () => "granted",
    save: async (call) => {
      saved.push(call)
      count++
    },
    recoverable: isRecoverableError,
    onSaved: () => {},
    ...change,
  }
  const session = new CallSession(deps)
  const event = (type, data) =>
    session.handle({ type, call: sent.findLast((c) => c.type === "start").call, ...data })
  return { session, sent, saved, event, starts: () => sent.filter((c) => c.type === "start").length }
}

test("saves final lines from both speakers exactly once", async () => {
  const { session, saved, sent, event } = setup()
  await session.start("casual")
  event("started")
  event("transcript", { role: "user", text: "こん", final: false })
  event("transcript", { role: "assistant", text: "元気？", final: true })
  event("transcript", { role: "user", text: "こんにちは", final: true })
  event("transcript", { role: "user", text: "それで", final: false })
  assert.deepEqual(
    session.state.messages.map((m) => m.text),
    ["こんにちは", "元気？", "それで"],
  )
  mock.timers.tick(65_400)
  await Promise.all([session.end(), session.end()])
  await session.save()
  assert.equal(saved.length, 1)
  assert.deepEqual(saved[0], {
    session_id: "companion-1",
    assistant_id: "casual",
    user_transcript: "こんにちは",
    assistant_transcript: "元気？",
    duration_seconds: 65,
    started_at: "2026-01-02T03:04:05.000Z",
    ended_at: "2026-01-02T03:05:10.400Z",
  })
  assert.equal(session.state.status, "ended")
  assert.equal(sent.at(-1).type, "stop")
})

test("checks the allowance and microphone before connecting", async () => {
  const limited = setup({ checkLimit: async () => ({ can_start: false, plan: "basic" }) })
  await limited.session.start("casual")
  assert.match(limited.session.state.error, /used all your calls/)
  assert.equal(limited.sent.length, 0)
  const denied = setup({ microphone: async () => "denied" })
  await denied.session.start("casual")
  assert.match(denied.session.state.error, /microphone access/)
  assert.equal(denied.sent.length, 0)
  assert.equal(denied.session.state.status, "idle")
})

test("a call cancelled while connecting is never saved", async () => {
  const { session, saved } = setup()
  const starting = session.start("casual")
  await session.end()
  await starting
  await session.start("casual")
  assert.equal(session.state.status, "connecting")
  await session.end()
  assert.equal(session.state.status, "idle")
  assert.equal(saved.length, 0)
})

test("reconnects three times, ignores the old connection, then saves", async () => {
  const { session, sent, saved, event, starts } = setup()
  await session.start("casual")
  event("started")
  const old = sent[0].call
  event("network", { status: "disconnected" })
  assert.equal(session.state.attempts, 1)
  mock.timers.tick(1000)
  assert.equal(starts(), 2)
  session.handle({ type: "ended", call: old })
  assert.equal(session.state.status, "connecting")
  event("error", { error: { type: "daily-error", error: { message: "connection lost" } } })
  mock.timers.tick(2000)
  event("failed")
  mock.timers.tick(3000)
  assert.equal(starts(), 4)
  event("failed")
  await settle()
  assert.match(session.state.notice, /couldn’t reconnect/)
  assert.equal(saved.length, 1)
})

test("an unconfirmed save is checked against usage before it is sent again", async () => {
  let calls = 0
  let count = 2
  const { session, event } = setup({
    usage: async () => ({ month_year: "2026-01", session_count: count }),
    save: async () => {
      calls++
      count++
      throw new Error("offline")
    },
  })
  await session.start("casual")
  event("started")
  await session.end()
  assert.equal(session.state.save, "failed")
  await session.save()
  assert.equal(session.state.save, "saved")
  assert.equal(calls, 1)
})

test("a save that never reached the server is retried, and a refusal is final", async () => {
  const errors = [Object.assign(new Error("down"), { status: 503 }), undefined]
  let calls = 0
  const { session, event } = setup({
    save: async () => {
      const error = errors[calls++]
      if (error) throw error
    },
  })
  await session.start("casual")
  event("started")
  await session.end()
  await session.save()
  assert.equal(calls, 2)
  assert.equal(session.state.save, "saved")
  const refused = setup({ save: async () => Promise.reject(Object.assign(new Error("no"), { status: 403 })) })
  await refused.session.start("casual")
  refused.event("started")
  await refused.session.end()
  assert.equal(refused.session.state.save, "refused")
})

test("the bridge drops unknown messages and escapes commands", () => {
  assert.deepEqual(parseCallEvent('{"type":"started","call":1}'), { type: "started", call: 1 })
  for (const value of [
    "",
    "{",
    '{"type":"started"}',
    '{"type":"token","call":1}',
    '{"type":"level","call":1,"source":"partner","value":4}',
  ])
    assert.equal(parseCallEvent(value), undefined)
  assert.ok(!callScript({ type: "start", call: 1, key: "</script>", assistant: "a" }).includes("</script>"))
})
