import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { registerHooks } from "node:module"
import { beforeEach, describe, mock, test } from "node:test"
import ts from "typescript"
import { APICallError, generateObject } from "ai"
import { NextRequest } from "next/server.js"

const root = new URL("../", import.meta.url)
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/")) specifier = new URL(specifier.slice(2) + ".ts", root).href
    if (specifier.startsWith(".") && context.parentURL?.endsWith(".ts")) specifier += ".ts"
    if (specifier === "next/server") specifier = "next/server.js"
    return next(specifier, context)
  },
  load(url, context, next) {
    if (!url.startsWith(root.href) || !url.endsWith(".ts")) return next(url, context)
    const source = ts.transpileModule(readFileSync(new URL(url), "utf8"), {
      compilerOptions: { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext },
    }).outputText
    return { format: "module", source, shortCircuit: true }
  },
})

let session
const lookup = mock.fn()
const profile = mock.fn(async () => ({ publicMetadata: { subscription_plan: "basic" } }))
const cancel = mock.fn(async (id) => ({ id }))
const analyze = mock.fn(async () => ({ text: "analysis" }))
const network = mock.fn()
const entitlement = mock.fn()
const preferences = { current_jlpt_level: 4, daily_review_target: 12, hide_english: false, ui_language: "en" }
const coachPreferences = mock.fn(async () =>
  Response.json({
    ...preferences,
    user_id: 73,
    clerk_id: "private-account",
    timezone: "Asia/Tokyo",
  }),
)
mock.method(globalThis, "fetch", (url, options) => {
  if (String(url) === "https://go.example.test/api/langportal/subscription/plan") {
    return entitlement(url, options)
  }
  if (String(url) === "https://go.example.test/api/langportal/users/me/settings") {
    return coachPreferences(url, options)
  }
  return network(url, options)
})
mock.module("server-only", { exports: {} })
mock.module("@clerk/nextjs/server", {
  exports: {
    auth: async () => session,
    clerkClient: async () => ({
      users: { getUser: profile },
      billing: { getUserBillingSubscription: lookup, cancelSubscriptionItem: cancel },
    }),
  },
})
mock.module("@sentry/nextjs", { exports: { captureMessage: mock.fn() } })
mock.module("ai", { exports: { APICallError, generateObject, generateText: analyze } })

const quiz = await import("../app/api/quiz-gen/quiz/generate/route.ts")
const { activityPages, coachHistory, coachPageNames, coachPage, coachDestination, isCoachLink } =
  await import("../lib/coach.ts")
const coach = await import("../app/api/coach/route.ts")
const { getLesson } = await import("../lib/intro-lessons.ts")
const speech = await import("../app/api/analyze-speech/route.ts")
const pronunciation = await import("../app/api/pronunciation/route.ts")
const image = await import("../app/api/generate-image/route.ts")
const audio = await import("../app/api/transcribe/route.ts")
const billing = await import("../app/api/subscription/cancel/route.ts")
const verify = await import("../app/api/subscription/verify/route.ts")
const agent = await import("../app/api/agent/[...path]/route.ts")
const writing = await import("../app/api/writing/[...path]/route.ts")
const portal = await import("../app/api/langportal/[...path]/route.ts")
const transcription = await import("../app/api/media-clips/transcribe/route.ts")
const clipSync = await import("../app/api/media-clips/sync/route.ts")
const clipShows = await import("../app/api/media-clips/shows/route.ts")
const youtubeClips = await import("../app/api/youtube-clips/route.ts")
const clipCheck = await import("../app/api/media-clips/check/route.ts")
const { readPending, readTurns, writeMessages } = await import("../components/chat/transcript.ts")
const { startupScope } = await import("../lib/startup-scope.ts")
const { loadLearnerStart } = await import("../lib/server/learner-start.ts")

const context = (...path) => ({ params: Promise.resolve({ path }) })
const request = (body) =>
  new NextRequest("https://app.example.test/api/path?limit=2", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer unverified", Cookie: "secret" },
    body: JSON.stringify(body),
  })
const openAIResponses = "https://api.openai.com/v1/responses"
const lunaMessage = (text) => ({
  type: "message",
  role: "assistant",
  id: "message-1",
  content: [{ type: "output_text", text, annotations: [] }],
})
const lunaReply = (text) =>
  Response.json({
    id: "response-1",
    created_at: 1,
    model: "gpt-6-luna",
    output: [lunaMessage(text)],
    usage: { input_tokens: 12, output_tokens: 120 },
  })
const userMessage = { id: "m1", role: "user", parts: [{ type: "text", text: "日本語" }] }

beforeEach(() => {
  delete process.env.CLERK_AUTHORIZED_PARTIES
  Object.assign(process.env, {
    GO_BACKEND_URL: "https://go.example.test",
    AGENT_SERVICE_URL: "https://agent.example.test",
    WRITING_SERVICE_URL: "https://writing.example.test",
    OPENAI_API_KEY: "openai-test-only",
    GROQ_API_KEY: "test-only",
  })
  session = { userId: "user_a", getToken: async () => "verified" }
  for (const fn of [profile, lookup, cancel, analyze, network, coachPreferences]) fn.mock.resetCalls()
  network.mock.mockImplementation(async () => Response.json([]))
  entitlement.mock.resetCalls()
  entitlement.mock.mockImplementation(async () => Response.json({ plan: "basic" }))
  lookup.mock.mockImplementation(async () => ({
    id: "sub_a",
    payerId: "payer_a",
    subscriptionItems: [{ id: "item_a", payerId: "payer_a" }],
  }))
})

test("startup only runs for document opens and chooses the right data by route", () => {
  for (const [path, scope] of [
    ["/dashboard", "dashboard"],
    ["/study", "queues"],
    ["/srs-review", "queues"],
    ["/study/clips", "clips"],
    ["/settings", "shell"],
    ["/study/chat/session-1", "shell"],
  ]) {
    assert.equal(startupScope(path, "GET", new Headers()), scope)
    for (const [key, value] of [
      ["rsc", "1"],
      ["next-router-prefetch", "1"],
      ["next-router-state-tree", "[]"],
      ["purpose", "prefetch"],
      ["sec-purpose", "prefetch;prerender"],
    ])
      assert.equal(startupScope(path, "GET", new Headers({ [key]: value })), undefined)
    assert.equal(startupScope(path, "POST", new Headers()), undefined)
  }
  assert.equal(startupScope("/api/langportal/users/me", "GET", new Headers()), undefined)
})

test("a prefetched document can become the page without another request", () => {
  const navigation = {
    "sec-fetch-mode": "navigate",
    "sec-fetch-dest": "document",
    "sec-purpose": "prefetch",
  }
  const headers = new Headers(navigation)
  assert.equal(startupScope("/dashboard", "GET", headers), "dashboard")
  headers.set("sec-purpose", "prefetch;prerender")
  assert.equal(startupScope("/study/chat/session-1", "GET", headers), "shell")
  headers.delete("sec-purpose")
  headers.set("purpose", "prefetch")
  assert.equal(startupScope("/study/clips", "GET", headers), "clips")

  for (const extra of [
    { "sec-fetch-dest": "empty", "sec-fetch-mode": "no-cors", accept: "text/html" },
    { "sec-fetch-dest": "iframe" },
    { "sec-fetch-mode": "cors" },
    { rsc: "1" },
    { "next-router-prefetch": "1" },
    { "next-router-state-tree": "[]" },
  ]) {
    assert.equal(startupScope("/dashboard", "GET", new Headers({ ...navigation, ...extra })), undefined)
  }
  assert.equal(startupScope("/dashboard", "POST", headers), undefined)
  assert.equal(startupScope("/api/langportal/users/me", "GET", headers), undefined)
})

test("the learner shell starts three private reads together without loading dashboard history", async () => {
  const releases = []
  const block = (url, options) =>
    new Promise((resolve) => {
      assert.equal(options.cache, "no-store")
      assert.equal(new Headers(options.headers).get("authorization"), "Bearer verified")
      releases.push({ path: url.pathname, resolve })
    })
  network.mock.mockImplementation(block)
  entitlement.mock.mockImplementation(block)
  const pending = loadLearnerStart("shell")
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(releases.map((r) => r.path).sort(), [
    "/api/langportal/mochi",
    "/api/langportal/subscription/plan",
    "/api/langportal/users/me",
  ])
  for (const r of releases) r.resolve(Response.json({ plan: "free", token: "never-serialize" }))
  const ready = await pending
  assert.deepEqual(ready.plan, { plan: "free" })
  assert.equal(ready.owner, "user_a")
  assert.equal(ready.timedOut, false)
  assert.equal(ready.recent, undefined)
  assert.doesNotMatch(JSON.stringify(ready), /never-serialize/)
})

test("a slow plan can finish in the same private response after the other startup reads", async () => {
  const later = Promise.withResolvers()
  let planSignal
  entitlement.mock.mockImplementation((url, options) => {
    planSignal = options.signal
    assert.equal(options.cache, "no-store")
    assert.equal(new Headers(options.headers).get("authorization"), "Bearer verified")
    return later.promise
  })
  const data = await loadLearnerStart("shell")
  assert.equal(data.owner, "user_a")
  assert.equal(data.timedOut, false)
  assert.equal(data.plan, undefined)
  assert.ok(data.pendingPlan)
  assert.equal(planSignal.aborted, false)
  later.resolve(Response.json({ plan: "pro", token: "never-serialize", billing: "private" }))
  assert.deepEqual(await data.pendingPlan, { plan: "pro" })
  assert.equal(entitlement.mock.callCount(), 1)
})

test("a malformed, failed or stalled plan stream leaves the verified client fallback available", async () => {
  for (const status of ["invalid", "error", "timeout"]) {
    const later = Promise.withResolvers()
    entitlement.mock.mockImplementation((url, { signal }) => {
      signal.addEventListener("abort", () => later.reject(signal.reason), { once: true })
      return later.promise
    })
    const data = await loadLearnerStart("dashboard")
    assert.ok(data.pendingPlan)
    if (status === "invalid") later.resolve(Response.json({ plan: "unknown" }))
    if (status === "error") later.resolve(new Response(null, { status: 503 }))
    const keepAlive = setTimeout(() => later.reject(Error("Missing plan deadline")), 2500)
    try {
      assert.equal(await data.pendingPlan, undefined)
      if (status === "timeout") assert.equal(entitlement.mock.calls.at(-1).arguments[1].signal.aborted, true)
    } finally {
      clearTimeout(keepAlive)
    }
  }
})

test("queue startup tolerates older API responses and malformed calendar dates", async () => {
  for (const calendar of [undefined, { dates: ["invalid-day"] }]) {
    network.mock.mockImplementation(async (url) =>
      url.pathname.endsWith("/quick-stats")
        ? Response.json({ items_in_review: 2, study_streak_days: 3, total_study_sessions: 8, calendar })
        : new Response(null, { status: 503 }),
    )
    const result = await loadLearnerStart("queues")
    assert.equal(result.stats.items_in_review, 2)
    assert.equal(result.calendar, undefined)
    assert.equal(result.recent, undefined)
    assert.equal(result.progress, undefined)
    assert.equal("calendar" in result.stats, false)
  }
})

test("clips startup only seeds validated series counts, never private links or episode data", async () => {
  network.mock.mockImplementation(async (url) =>
    url.pathname.endsWith("/clips/library")
      ? Response.json({
          total: 1,
          due: 0,
          series: [{ title: "Demo", clips: 1, due: 0, link: "private" }],
          token: "private",
        })
      : new Response(null, { status: 503 }),
  )
  const result = await loadLearnerStart("clips")
  assert.deepEqual(result.clips, { total: 1, due: 0, series: [{ title: "Demo", clips: 1, due: 0 }] })
  assert.equal(result.stats, undefined)
  assert.doesNotMatch(JSON.stringify(result), /private/)
})

test("dashboard startup requires a verified account and token", async () => {
  for (const auth of [
    { userId: null },
    { userId: "pending", sessionClaims: { sts: "pending" } },
    { userId: "a", getToken: async () => null },
    {
      userId: "a",
      getToken: async () => {
        throw new Error("token unavailable")
      },
    },
  ]) {
    session = auth
    assert.equal(await loadLearnerStart("dashboard"), auth.userId === "a" ? "no_token" : "no_session")
  }
  assert.equal(network.mock.callCount() + entitlement.mock.callCount(), 0)
})

test("a stalled Clerk session leaves the normal authenticated client path available", async () => {
  session = new Promise(() => {})
  const keepAlive = setTimeout(() => {}, 1500)
  try {
    assert.equal(await loadLearnerStart("shell"), "session_timeout")
    assert.equal(network.mock.callCount() + entitlement.mock.callCount(), 0)
  } finally {
    clearTimeout(keepAlive)
  }
})

test("a stalled token cannot block the dashboard indefinitely", async () => {
  session = { userId: "a", getToken: () => new Promise(() => {}) }
  const keepAlive = setTimeout(() => {}, 1500)
  try {
    assert.equal(await loadLearnerStart("dashboard"), "token_timeout")
    assert.equal(network.mock.callCount() + entitlement.mock.callCount(), 0)
  } finally {
    clearTimeout(keepAlive)
  }
})

test("initial dashboard reads are parallel, private and isolated across learners", async () => {
  const calls = []
  const requests = []
  const responses = {
    "/dashboard/quick-stats?include_calendar=1": {
      items_in_review: 2,
      study_streak_days: 3,
      total_study_sessions: 8,
      calendar: { today: "2026-01-02", dates: ["2026-01-01"] },
    },
    "/dashboard/study_progress": { total_words_studied: 12, total_available_words: 88 },
    "/dashboard/recent_activities?limit=20": { total: 0, items: null },
  }
  const respond = (url, opts) => {
    const name = new Headers(opts.headers).get("authorization") === "Bearer first-token" ? "Kai" : "Mio"
    const path = url.pathname.slice("/api/langportal".length) + url.search
    calls.push({ url, opts, name, path })
    return new Promise((resolve) => {
      requests.push(() =>
        resolve(
          Response.json(
            path === "/users/me?view=dashboard"
              ? {
                  user: { display_name: name, email: "omit@example.invalid", stripe_customer_id: "private" },
                  settings: { ...preferences, timezone: "UTC", user_id: name === "Kai" ? 11 : 22 },
                  roles: ["private"],
                }
              : path === "/subscription/plan"
                ? { plan: "basic" }
                : (responses[path] ?? {}),
          ),
        ),
      )
    })
  }
  network.mock.mockImplementation(respond)
  entitlement.mock.mockImplementation(respond)
  session = { userId: "one", getToken: async () => "first-token" }
  const first = loadLearnerStart("dashboard")
  session = { userId: "two", getToken: async () => "second-token" }
  const second = loadLearnerStart("dashboard")
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(requests.length, 12)
  assert.equal(
    calls.some(({ path }) => path.includes("activity_dates")),
    false,
  )
  for (const { url, opts } of calls) {
    assert.equal(url.origin, "https://go.example.test")
    assert.equal(opts.cache, "no-store")
    assert.equal(opts.redirect, "error")
    assert.equal(new Headers(opts.headers).has("cookie"), false)
  }
  for (const release of requests.reverse()) release()
  const [a, b] = await Promise.all([first, second])
  assert.deepEqual([a.owner, a.profile.user.display_name, a.profile.settings.user_id], ["one", "Kai", 11])
  assert.deepEqual([b.owner, b.profile.user.display_name, b.profile.settings.user_id], ["two", "Mio", 22])
  assert.deepEqual(a.recent.items, [])
  assert.equal(a.stats.items_in_review, 2)
  assert.equal(a.rewards, undefined)
  assert.equal(a.plan.plan, "basic")
  assert.equal(a.progress.total_words_studied, 12)
  assert.equal(a.calendar.today, "2026-01-02")
  assert.equal("calendar" in a.stats, false)
  assert.doesNotMatch(JSON.stringify([a, b]), /token|private|email|stripe|roles/i)
})

test("a slow or malformed dashboard section falls back without discarding ready data", async () => {
  const keepAlive = setTimeout(() => {}, 1500)
  try {
    let aborted = false
    network.mock.mockImplementation((url, { signal }) => {
      if (url.pathname.endsWith("/quick-stats"))
        return new Promise((_, reject) =>
          signal.addEventListener(
            "abort",
            () => {
              aborted = true
              reject(signal.reason)
            },
            { once: true },
          ),
        )
      if (url.pathname.endsWith("/study_progress"))
        return Response.json({ total_words_studied: 100, total_available_words: 3 })
      return new Response(null, { status: 503 })
    })
    const data = await loadLearnerStart("dashboard")
    assert.equal(aborted, true)
    assert.equal(data.timedOut, true)
    assert.equal(data.plan.plan, "basic")
    assert.equal(data.stats, undefined)
    assert.equal(data.progress, undefined)
    assert.equal(data.calendar, undefined)
  } finally {
    clearTimeout(keepAlive)
  }
})

test("all provider calls, cancellation and proxies require Clerk before parsing input", async () => {
  session = { userId: null }
  for (const route of [quiz, coach, speech, image, audio, billing, agent, writing, portal]) {
    const req = request({ transcript: "hello", text: "hello", messages: [userMessage] })
    const response = await route.POST(req, context("study_sessions"))
    assert.equal(response.status, 401)
    assert.equal(req.bodyUsed, false)
  }
  assert.equal((await verify.GET(new Request("https://example.test/api/subscription/verify"))).status, 401)
  for (const fn of [network, analyze, profile, lookup, cancel]) {
    assert.equal(fn.mock.callCount(), 0)
  }
})

test("paid services reject free and unverifiable plans without sending learner data", async () => {
  for (const [body, code] of [
    [{ plan: "free" }, 403],
    [{ plan: "unknown" }, 503],
    [{}, 503],
  ]) {
    entitlement.mock.mockImplementation(async () => Response.json(body))
    for (const route of [quiz, coach, speech, image, audio, agent, writing]) {
      const req = request({ text: "study", plan: "pro" })
      const response = await route.POST(req, context("practice"))
      assert.equal(response.status, code)
      assert.equal(req.bodyUsed, false)
    }
  }
  for (const {
    arguments: [, opts],
  } of entitlement.mock.calls) {
    assert.deepEqual(opts.headers, { Authorization: "Bearer verified" })
    assert.equal(opts.redirect, "error")
    assert.equal(opts.cache, "no-store")
    assert.equal(opts.body, undefined)
  }
  entitlement.mock.mockImplementationOnce(async () => {
    throw Error("private failure")
  })
  assert.equal((await image.POST(request({ text: "try" }))).status, 503)
  entitlement.mock.mockImplementationOnce(async () => new Response(null, { status: 401 }))
  assert.equal((await image.POST(request({ text: "try" }))).status, 401)
  assert.equal(network.mock.callCount(), 0)
  entitlement.mock.mockImplementationOnce(async () => Response.json({ plan: "pro" }))
  assert.equal((await speech.POST(request({ transcript: "空" }))).status, 200)
})

test("generated quizzes use Luna and validate questions before showing a score", async () => {
  for (const input of [
    { level: 0, num_questions: 3 },
    { level: 1, num_questions: 999 },
    { level: 1, num_questions: 3, model: "other" },
  ]) {
    assert.equal((await quiz.POST(request(input))).status, 400)
  }
  assert.equal(network.mock.callCount(), 0)
  const reply = (questions) => lunaReply(JSON.stringify({ questions }))
  const fixture = (_, i) => ({
    question: "例 " + (i + 1) + " 学校（ ）行きます。",
    grammar_point: "に",
    explanation: "Marks the destination.",
    choices: ["に", "が", "の", "で"].map((text, index) => ({ text, is_correct: index === 0 })),
  })
  for (const count of [3, 5, 10, 15, 20]) {
    const questions = Array.from({ length: count }, fixture)
    network.mock.mockImplementationOnce(async () => reply(questions))
    const result = await quiz.POST(request({ level: 5, num_questions: count }))
    assert.equal(result.status, 200)
    assert.deepEqual((await result.json()).quiz.questions, questions)
    const [url, options] = network.mock.calls.at(-1).arguments
    assert.equal(String(url), openAIResponses)
    const body = JSON.parse(options.body)
    assert.equal(body.text.format.type, "json_schema")
    assert.equal(body.model, "gpt-6-luna")
    assert.equal(body.store, false)
  }
  const invalid = Array.from({ length: 3 }, fixture)
  invalid[0].choices[1].is_correct = true
  network.mock.mockImplementationOnce(async () => reply(invalid))
  assert.equal((await quiz.POST(request({ level: 1, num_questions: 3 }))).status, 502)
  assert.equal((await quiz.POST(request({ level: 5, num_questions: 3 }))).status, 429)
  assert.equal(network.mock.callCount(), 6)
})

test("pending sessions and missing or foreign configured parties fail closed", async () => {
  session.sessionClaims = { sts: "pending" }
  assert.equal((await coach.POST(request({ messages: [userMessage] }))).status, 401)
  process.env.CLERK_AUTHORIZED_PARTIES = "https://app.example.test"
  for (const azp of [undefined, "https://other.example.test"]) {
    session.sessionClaims = { azp }
    assert.equal((await speech.POST(request({ transcript: "hello" }))).status, 401)
  }
  assert.equal(analyze.mock.callCount(), 0)
})

test("billing acts on the caller’s Clerk subscription item only", async () => {
  for (const body of [
    { subscriptionItemId: "item_b", userId: "user_b" },
    { subscriptionItemId: "sub_a" },
    { subscriptionItemId: "item_a", subscriptionId: "sub_b" },
    { subscriptionItemId: "item_a", clerkSubscriptionId: "sub_b" },
  ]) {
    assert.equal((await billing.POST(request(body))).status, 403)
  }
  assert.ok(lookup.mock.calls.every((call) => call.arguments[0] === "user_a"))
  assert.equal((await billing.POST(request({ subscriptionItemId: "item_a", endNow: "true" }))).status, 400)
  assert.equal(cancel.mock.callCount(), 0)
  const response = await billing.POST(request({ subscriptionItemId: "item_a" }))
  assert.equal(response.status, 200)
  assert.deepEqual(cancel.mock.calls[0].arguments, ["item_a", { endNow: false }])
  await billing.POST(request({ subscriptionItemId: "item_a", subscriptionId: "sub_a", endNow: true }))
  assert.deepEqual(cancel.mock.calls[1].arguments, ["item_a", { endNow: true }])
})

test("incomplete or inconsistent billing data and provider outages cannot cancel", async () => {
  for (const sub of [
    { subscriptionItems: [{ id: "item_a" }] },
    { id: "sub_a", payerId: "payer_a", subscriptionItems: [{ id: "item_a", payerId: "payer_b" }] },
  ]) {
    lookup.mock.mockImplementation(async () => sub)
    assert.equal((await billing.POST(request({ subscriptionItemId: "item_a" }))).status, 403)
  }
  lookup.mock.mockImplementation(async () => {
    throw new Error("private provider response")
  })
  const response = await billing.POST(request({ subscriptionItemId: "item_a" }))
  assert.equal(response.status, 500)
  assert.doesNotMatch(await response.text(), /private provider/)
  assert.equal(cancel.mock.callCount(), 0)
})

test("proxies forward only Clerk credentials to configured origins with redirects disabled", async () => {
  for (const [route, target, path] of [
    [agent, "https://agent.example.test/api/agent/plan/generate?limit=2", ["plan", "generate"]],
    [writing, "https://writing.example.test/api/writing/kanji/feedback?limit=2", ["kanji", "feedback"]],
    [portal, "https://go.example.test/api/langportal/chat/sessions?limit=2", ["chat", "sessions"]],
  ]) {
    const response = await route.POST(request({}), context(...path))
    assert.equal(response.status, 200)
    const [url, options] = network.mock.calls.at(-1).arguments
    const headers = new Headers(options.headers)
    assert.equal(String(url), target)
    assert.equal(options.redirect, "error")
    assert.equal(options.cache, "no-store")
    assert.equal(headers.get("authorization"), "Bearer verified")
    assert.equal(headers.get("cookie"), null)
  }
})

test("proxies refuse a missing verified token and unsafe paths", async () => {
  for (const route of [agent, writing, portal]) {
    for (const path of ["..", "%2e%2e", "a/b", "a\\b", "?redirect", "#fragment"]) {
      assert.equal((await route.POST(request({}), context(path))).status, 400)
    }
  }
  session.getToken = async () => null
  for (const route of [agent, writing, portal]) {
    assert.equal((await route.POST(request({}), context("sessions"))).status, 401)
  }
  assert.equal(network.mock.callCount(), 0)
})

test("media servers sync clips with a link token only, never a browser session", async () => {
  const token = "Bearer smc_" + "A".repeat(43)
  const sync = (headers, body = JSON.stringify({ source: "jellyfin", clips: [] })) =>
    clipSync.POST(
      new Request("https://app.example.test/api/media-clips/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: "secret", ...headers },
        body,
      }),
    )
  session = null
  network.mock.mockImplementation(async () =>
    Response.json({ saved: 0, removed: 0 }, { status: 200, headers: { "Retry-After": "10" } }),
  )
  const response = await sync({ Authorization: token })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { saved: 0, removed: 0 })
  const [url, options] = network.mock.calls.at(-1).arguments
  const headers = new Headers(options.headers)
  assert.equal(String(url), "https://go.example.test/api/internal/media-clips/sync")
  assert.equal(options.redirect, "error")
  assert.equal(headers.get("authorization"), token)
  assert.equal(headers.get("cookie"), null)
  assert.equal(response.headers.get("retry-after"), "10")

  const calls = network.mock.callCount()
  assert.equal((await sync({})).status, 401)
  assert.equal((await sync({ Authorization: "Bearer verified" })).status, 401)
  assert.equal((await sync({ Authorization: token, Origin: "https://evil.example.test" })).status, 403)
  assert.equal((await sync({ Authorization: token, "Content-Type": "text/plain" })).status, 415)
  assert.equal((await sync({ Authorization: token }, "x".repeat(4 * 1024 * 1024 + 1))).status, 413)
  assert.equal(network.mock.callCount(), calls)

  const shows = (authorization) =>
    clipShows.POST(
      new Request("https://app.example.test/api/media-clips/shows", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: authorization },
        body: '{"shows":[]}',
      }),
    )
  assert.equal((await shows("Bearer verified")).status, 401)
  assert.equal(network.mock.callCount(), calls)
  assert.equal((await shows(token)).status, 200)
  assert.equal(
    String(network.mock.calls.at(-1).arguments[0]),
    "https://go.example.test/api/internal/media-clips/shows",
  )
})

test("malformed speech and image requests never reach a provider", async () => {
  assert.equal((await speech.POST(request({ transcript: ["hello"] }))).status, 400)
  assert.equal((await image.POST(request({ text: " ".repeat(10) }))).status, 400)
  for (const fn of [network, analyze]) assert.equal(fn.mock.callCount(), 0)
})

test("saved chats keep their messages in pairs and recover only for the original session", (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage")
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "sessionStorage", previous)
    else delete globalThis.sessionStorage
  })
  const messages = [
    { role: "assistant", id: "m0", content: "ようこそ" },
    { role: "user", id: "m1", content: "こんにちは" },
    { role: "assistant", id: "m2", content: "はい。" },
    { role: "assistant", id: "m3", content: "元気ですか？" },
    { role: "user", id: "m4", content: "元気です" },
  ]
  const draft = { session_id: "my-chat", model_used: "balanced", prompt_used: "japanese-only", messages }
  const storage = { getItem: (key) => (key === "my-key" ? JSON.stringify(draft) : null) }
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: storage })
  assert.deepEqual(readPending("my-key", "my-chat"), messages)
  assert.equal(readPending("my-key", "other-chat"), undefined)

  const turns = readTurns(messages)
  assert.deepEqual(
    turns.map(({ question, answer, error }) => [question, answer, !!error]),
    [
      ["", "ようこそ", false],
      ["こんにちは", "はい。\n\n元気ですか？", false],
      ["元気です", "", true],
    ],
  )
  assert.deepEqual(coachHistory(turns, true), [
    { role: "user", content: "こんにちは" },
    { role: "assistant", content: "はい。\n\n元気ですか？" },
  ])
  assert.deepEqual(
    writeMessages(turns).map(({ role, content }) => [role, content]),
    [
      ["assistant", "ようこそ"],
      ["user", "こんにちは"],
      ["assistant", "はい。\n\n元気ですか？"],
      ["user", "元気です"],
    ],
  )
})

test("Mochi history keeps the newest turns within the request size", () => {
  const turn = (question, answer) => ({ question, answer, links: [], context: { page: "tutor" } })
  const many = Array.from({ length: 30 }, (_, i) => turn("q" + i, "a" + i))
  assert.equal(coachHistory(many, true).length, 40)
  assert.equal(coachHistory(many, true)[0].content, "q10")
  assert.equal(coachHistory(many).length, 10)
  const long = coachHistory([turn("old", "日".repeat(12_000)), turn("new", "本".repeat(13_000))], true)
  assert.deepEqual(
    long.map(({ content }) => content.length),
    [3, 12_000],
  )
})

test("speech keeps transcripts out of system instructions, telemetry and errors", async () => {
  const transcript = "private transcript"
  const response = await speech.POST(request({ transcript }))
  assert.deepEqual(await response.json(), { analysis: "analysis", success: true })
  const [options] = analyze.mock.calls[0].arguments
  assert.equal(options.model.modelId, "gpt-6-luna")
  assert.deepEqual(options.providerOptions, { openai: { reasoningEffort: "low", store: false } })
  assert.equal(options.messages[0].content, transcript)
  assert.equal(options.experimental_telemetry?.isEnabled, undefined)
  assert.ok(!options.system.includes(transcript))
  analyze.mock.mockImplementationOnce(async () => {
    throw new Error(transcript)
  })
  const failed = await speech.POST(request({ transcript }))
  assert.equal(failed.status, 500)
  assert.ok(!(await failed.text()).includes(transcript))
})

describe("Japanese pronunciation with simulated Realtime", () => {
  const text = "山です。"
  const post = (value = { text }) => pronunciation.POST(request(value))
  const audio = { type: "response.output_audio.delta", delta: "AQI=" }
  const transcript = { type: "response.output_audio_transcript.done", transcript: "山です" }
  const done = { type: "response.done", response: { status: "completed" } }
  let sockets,
    events,
    now = 0

  beforeEach((t) => {
    now += 600_000
    t.mock.method(Date, "now", () => now)
    process.env.OPENAI_PRONUNCIATION_INSTRUCTIONS = "fixture"
    sockets = []
    events = [audio, audio, transcript, done]
    const original = globalThis.WebSocket
    globalThis.WebSocket = class {
      constructor(url, options) {
        this.url = url
        this.options = options
        sockets.push(this)
        queueMicrotask(() => this.emit({ type: "session.created" }))
      }
      send(data) {
        this.sent = JSON.parse(data)
        for (const event of events) this.emit(event)
      }
      emit(event) {
        this.onmessage?.({ data: JSON.stringify(event) })
      }
      close() {
        this.closed = true
      }
    }
    t.after(() => {
      globalThis.WebSocket = original
      delete process.env.OPENAI_PRONUNCIATION_INSTRUCTIONS
    })
  })

  test("checks access, configuration and size before connecting", async () => {
    const account = session
    session = {}
    assert.equal((await post()).status, 401)
    session = account
    entitlement.mock.mockImplementationOnce(async () => Response.json({ plan: "free" }))
    assert.equal((await post()).status, 403)
    assert.equal((await post({ text, voice: "other" })).status, 400)
    assert.equal((await post({ text: "abc" })).status, 400)
    assert.equal((await post({ text: "日".repeat(101) })).status, 400)
    assert.equal((await post({ text: "日".repeat(500) })).status, 413)
    delete process.env.OPENAI_PRONUNCIATION_INSTRUCTIONS
    assert.equal((await post()).status, 503)
    assert.equal(sockets.length, 0)
  })

  test("builds private WAV, rechecks access on hits and isolates learner caches", async () => {
    const response = await post()
    assert.equal(response.headers.get("content-type"), "audio/wav")
    assert.equal(response.headers.get("cache-control"), "private, no-store")
    const wav = Buffer.from(await response.arrayBuffer())
    assert.equal(wav.toString("ascii", 0, 4), "RIFF")
    assert.equal(wav.readUInt32LE(24), 24000)
    assert.deepEqual([...wav.subarray(44)], [1, 2, 1, 2])
    assert.equal(sockets.length, 1)
    const socket = sockets[0]
    assert.equal(socket.url, "wss://api.openai.com/v1/realtime?model=gpt-realtime-2.1-mini")
    assert.equal(socket.options.headers.Authorization, "Bearer openai-test-only")
    assert.equal(socket.sent.type, "response.create")
    assert.equal(socket.sent.response.audio.output.voice, "marin")
    assert.equal(socket.sent.response.input[0].content[0].text, text)
    assert.equal(socket.sent.response.conversation, "none")
    assert.ok(socket.closed)
    assert.match((await post()).headers.get("server-timing"), /hit/)
    entitlement.mock.mockImplementationOnce(async () => Response.json({ plan: "free" }))
    assert.equal((await post()).status, 403)
    assert.equal(sockets.length, 1)
    session.userId = "user_b"
    assert.match((await post()).headers.get("server-timing"), /miss/)
    now += 300_001
    assert.equal((await post()).status, 200)
    assert.equal(sockets.length, 3)
  })

  test("rejects changed, incomplete and invalid audio without caching it and limits attempts", async () => {
    for (events of [
      [audio, { ...transcript, transcript: "山ですよ" }, done],
      [audio, transcript, { ...done, response: { status: "incomplete" } }],
      [audio, done],
      [transcript, done],
      [{ ...audio, delta: "malformed" }, transcript, done],
      [{ type: "error" }],
    ]) {
      assert.equal((await post()).status, 502)
      assert.ok(sockets.at(-1).closed)
    }
    assert.equal((await post()).status, 429)
    assert.equal(sockets.length, 6)
  })

  test("canceling a pending response closes its connection and frees the slot", async () => {
    events = []
    const pending = new AbortController()
    const req = new NextRequest(request({ text }), { signal: pending.signal })
    const result = pronunciation.POST(req)
    await new Promise((resolve) => setImmediate(resolve))
    assert.equal((await post()).status, 429)
    pending.abort()
    assert.equal((await result).status, 499)
    assert.ok(sockets[0].closed)
    events = [audio, transcript, done]
    assert.equal((await post()).status, 200)
  })
})

describe("speech practice images", () => {
  const text = "白い猫が椅子の下で寝ています。"
  const jpeg = "/9j/2Q=="
  const fromOpenAI = () => Response.json({ data: [{ b64_json: jpeg }], output_format: "jpeg" })
  const post = () => image.POST(request({ text }))
  let now = 0

  beforeEach((t) => {
    now += 60_000
    t.mock.method(Date, "now", () => now)
    network.mock.mockImplementation(async () => fromOpenAI())
  })

  test("sends one fixed OpenAI request without exposing user metadata", async () => {
    process.env.OPENAI_API_KEY = "  openai-test-only  "
    const response = await post()
    assert.equal(response.status, 200)
    assert.match(response.headers.get("cache-control"), /no-store/)
    assert.deepEqual(await response.json(), {
      imageUrl: "data:image/jpeg;base64," + jpeg,
      model: "gpt-image-2.6-flare",
    })
    const [url, options] = network.mock.calls.at(-1).arguments
    assert.equal(url, "https://api.openai.com/v1/images/generations")
    assert.equal(options.method, "POST")
    assert.equal(options.redirect, "error")
    assert.equal(options.cache, "no-store")
    assert.deepEqual(options.headers, {
      Authorization: "Bearer openai-test-only",
      "Content-Type": "application/json",
    })
    const { prompt, ...settings } = JSON.parse(options.body)
    assert.deepEqual(settings, {
      model: "gpt-image-2.6-flare",
      n: 1,
      size: "1024x1024",
      quality: "low",
      complexity: "low",
      output_format: "jpeg",
      output_compression: 80,
    })
    assert.ok(prompt.includes(JSON.stringify(text)))
    assert.match(prompt, /wordless illustration for a Japanese/)
    assert.doesNotMatch(prompt, /neon|8K|test-only|user_a/)
    assert.equal(network.mock.callCount(), 1)
  })

  test("rejects pending sessions, invalid input and client controls before contacting a provider", async () => {
    session.sessionClaims = { sts: "pending" }
    assert.equal((await post()).status, 401)
    delete session.sessionClaims
    for (const input of [
      { text: [text] },
      { text: "あ".repeat(32_001) },
      { text, provider: "custom" },
      { text, model: "custom" },
      { text, n: 10 },
      { text, quality: "high" },
    ]) {
      assert.equal((await image.POST(request(input))).status, 400)
    }
    const long = await image.POST(request({ text: "あ".repeat(32_000) }))
    assert.equal(long.status, 200)
    const { prompt } = JSON.parse(network.mock.calls[0].arguments[1].body)
    assert.equal(prompt.match(/あ/g).length, 2_000)
    assert.equal(network.mock.callCount(), 1)
  })

  test("a missing or blank OpenAI key disables generation without reserving capacity", async () => {
    delete process.env.OPENAI_API_KEY
    for (let i = 0; i < 8; i++) {
      if (i > 0) process.env.OPENAI_API_KEY = i % 2 ? "   " : ""
      const response = await post()
      assert.equal(response.status, 503)
      assert.deepEqual(await response.json(), { error: "Image generation is not configured" })
    }
    assert.equal(network.mock.callCount(), 0)
    process.env.OPENAI_API_KEY = "openai-test-only"
    assert.equal((await post()).status, 200)
    assert.equal(network.mock.callCount(), 1)
  })

  test("provider errors and malformed results stay private and are never retried", async () => {
    const failures = [
      () => Response.json({ error: "private " + text }, { status: 403 }),
      () => {
        throw new Error("private openai-test-only")
      },
      () => Response.json({ data: [{ url: "https://other.example.test" }] }),
      () => Response.json({ data: [{ b64_json: "/9j/invalid!" }] }),
      () => Response.json({ data: [{ b64_json: "/9j/" + "a".repeat(3 * 1024 * 1024) }] }),
      () => Response.json({ data: [{ b64_json: "iVBORw0KGgo=" }] }),
    ]
    for (const reply of failures) {
      network.mock.mockImplementationOnce(async () => reply())
      const response = await post()
      assert.equal(response.status, 500)
      assert.deepEqual(await response.json(), { error: "Failed to generate image" })
    }
    assert.equal(network.mock.callCount(), failures.length)
  })

  test("skips cancelled requests, cancels in-flight work and discards late images", async () => {
    const cancelled = new Request(request({ text }), { signal: AbortSignal.abort() })
    assert.equal((await image.POST(cancelled)).status, 499)
    assert.equal(cancelled.bodyUsed, false)
    assert.equal(network.mock.callCount(), 0)

    for (const lateResponse of [true, false]) {
      const controller = new AbortController()
      let upstream
      network.mock.mockImplementationOnce(async (_, options) => {
        upstream = options.signal
        controller.abort()
        if (lateResponse) return fromOpenAI()
        throw new Error("cancelled")
      })
      const req = new Request(request({ text }), { signal: controller.signal })
      assert.equal((await image.POST(req)).status, 499)
      assert.equal(upstream.aborted, true)
    }
    assert.equal(network.mock.callCount(), 2)
    assert.equal((await post()).status, 200)
  })

  test("stops at the provider deadline and releases the learner slot", async (t) => {
    const deadline = new AbortController()
    const timeout = t.mock.method(AbortSignal, "timeout", () => deadline.signal)
    network.mock.mockImplementationOnce(async () => {
      deadline.abort()
      throw new Error("timeout")
    })
    assert.equal((await post()).status, 504)
    assert.equal(timeout.mock.calls.at(-1).arguments[0], 27_000)
    timeout.mock.restore()
    assert.equal((await post()).status, 200)
  })

  test("limits parallel work per learner and process, then releases the slots", async () => {
    const release = Promise.withResolvers()
    const pending = []
    for (let i = 0; i < 4; i++) {
      session.userId = "active_" + i
      const started = Promise.withResolvers()
      network.mock.mockImplementationOnce(async () => {
        started.resolve()
        await release.promise
        return fromOpenAI()
      })
      pending.push(post())
      await Promise.race([started.promise, pending.at(-1)])
      assert.equal((await post()).status, 429)
    }
    session.userId = "waiting"
    assert.equal((await post()).status, 429)
    assert.equal(network.mock.callCount(), 4)
    release.resolve()
    for (const result of await Promise.all(pending)) assert.equal(result.status, 200)
    assert.equal((await post()).status, 200)
  })

  test("counts failed attempts against the rolling learner and process limits", async () => {
    network.mock.mockImplementation(async () => new Response(null, { status: 429 }))
    for (let i = 0; i < 5; i++) {
      session.userId = "limited_" + i
      for (let j = 0; j < 6; j++) assert.equal((await post()).status, 500)
      assert.equal((await post()).status, 429)
    }
    session.userId = "next"
    assert.equal((await post()).status, 429)
    assert.equal(network.mock.callCount(), 30)
    now += 60_000
    assert.equal((await post()).status, 500)
    assert.equal(network.mock.callCount(), 31)
  })
})

test("body limits cover absent or understated content lengths before provider calls", async () => {
  const req = request({ messages: [userMessage], extra: "x".repeat(96 * 1024) })
  req.headers.set("content-length", "1")
  assert.equal((await coach.POST(req)).status, 413)
  assert.equal((await image.POST(request({ text: "x".repeat(128 * 1024) }))).status, 413)
  const goal = request({ learning_goal: "あ".repeat(64 * 1024) })
  assert.equal((await agent.POST(goal, context("plan", "generate"))).status, 413)
  const tooLarge = request({})
  tooLarge.headers.set("content-length", String(26 * 1024 * 1024))
  const rejected = await audio.POST(tooLarge)
  assert.equal(rejected.status, 413)
  assert.equal((await rejected.json()).code, "FILE_TOO_LARGE")
  assert.equal(network.mock.callCount(), 0)
})

test("authenticated browser multipart recordings go to the fixed Groq endpoint only", async () => {
  const form = new FormData()
  form.append("file", new Blob(["audio"], { type: "audio/wav" }), "recording.wav")
  const req = new NextRequest("https://app.example.test/api/transcribe", { method: "POST", body: form })
  network.mock.mockImplementation(async () => Response.json({ text: "日本語", duration: 1, language: "ja" }))
  const response = await audio.POST(req)
  assert.deepEqual(await response.json(), { text: "日本語", duration: 1, language: "ja" })
  const [url, opts] = network.mock.calls[0].arguments
  assert.equal(url, "https://api.groq.com/openai/v1/audio/transcriptions")
  assert.equal(opts.redirect, "error")
  assert.equal(opts.body.get("file").name, "recording.wav")
  assert.equal(opts.body.get("model"), "whisper-large-v3")
  assert.equal(opts.body.get("language"), "ja")
  assert.equal(opts.headers.Authorization, "Bearer test-only")
})

test("unusable destinations and failed upstream calls never expose provider details", async () => {
  process.env.AGENT_SERVICE_URL = "https://user:password@agent.example.test"
  assert.equal((await agent.POST(request({}), context("plan", "generate"))).status, 503)
  process.env.GO_BACKEND_URL = "file:///tmp"
  assert.equal((await portal.POST(request({}), context("chat", "sessions"))).status, 500)
  assert.equal(network.mock.callCount(), 0)
  process.env.GO_BACKEND_URL = "https://go.example.test"
  network.mock.mockImplementation(async () =>
    Response.json({ detail: "private submission" }, { status: 422 }),
  )
  const failed = await writing.POST(request({}), context("feedback-word"))
  assert.equal(failed.status, 422)
  assert.doesNotMatch(await failed.text(), /private submission/)
})

test("verification uses only the current Clerk user and reports no Stripe verification", async () => {
  const response = await verify.GET(new Request("https://example.test/api/subscription/verify"))
  const data = await response.json()
  assert.equal(entitlement.mock.calls[0].arguments[1].headers.Authorization, "Bearer verified")
  assert.equal(data.clerkVerified, true)
  assert.equal(data.clerkUserId, "user_a")
  assert.equal(data.plan, "basic")
  assert.equal(data.stripeVerified, false)
  assert.equal(data.stripeSubscriptionId, null)
})

test("a code unlocks Pro without pretending to have a Clerk purchase", async () => {
  entitlement.mock.mockImplementation(async () =>
    Response.json({ plan: "pro", trial_ends_at: "2030-03-31T00:00:00Z" }),
  )
  const response = await verify.GET(new Request("https://example.test/api/subscription/verify"))
  const data = await response.json()
  assert.equal(data.hasActiveSubscription, true)
  assert.equal(data.clerkVerified, false)
  assert.equal(data.plan, "pro")
  assert.equal(response.headers.get("cache-control"), "private, no-store")
})

test("the browser client requires Clerk and makes exactly one request per mutation", async () => {
  const { ApiClient, ApiError } = await import("../lib/api-client.ts")
  const signedOut = new ApiClient(async () => null)
  await assert.rejects(signedOut.get("/api/users/me"), { status: 401 })
  const client = new ApiClient(async () => "learner")
  await assert.rejects(client.get("//outside.example/"), ApiError)
  assert.equal(network.mock.callCount(), 0)
  network.mock.mockImplementationOnce(async () => Response.json({ success: true, data: { id: 7 } }))
  assert.deepEqual(await client.post("/api/flashcards/start", { level: 4 }), { id: 7 })
  const [, options] = network.mock.calls[0].arguments
  assert.equal(options.headers.get("Authorization"), "Bearer learner")
  assert.equal(options.redirect, "error")
  assert.equal(options.credentials, "omit")
  network.mock.mockImplementationOnce(async () =>
    Response.json({ error: { error: "Please retry" } }, { status: 503 }),
  )
  await assert.rejects(client.post("/api/flashcards/submit", {}), { message: "Please retry", status: 503 })
  assert.equal(network.mock.callCount(), 2)
  network.mock.mockImplementationOnce(async () => new Response(null, { status: 204 }))
  assert.equal(await client.delete("/api/langportal/groups/1/words/5"), undefined)
})

test("redemption errors reach the form through the signed-in API proxy", async () => {
  const { ApiClient } = await import("../lib/api-client.ts")
  const client = new ApiClient(async () => "learner")
  const endpoint = "/api/langportal/subscription/trial/redeem"
  network.mock.mockImplementationOnce(async () =>
    Response.json({ error: "Invalid code", code: "TRIAL_INVALID" }, { status: 400 }),
  )
  const req = new NextRequest("https://app.example.test" + endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code: "invalid" }),
  })
  const response = await portal.POST(req, context("subscription", "trial", "redeem"))
  assert.equal(response.status, 400)
  assert.equal(String(network.mock.calls[0].arguments[0]), "https://go.example.test" + endpoint)
  network.mock.mockImplementationOnce(async () => response)
  await assert.rejects(client.post(endpoint, { code: "invalid" }), {
    code: "TRIAL_INVALID",
    status: 400,
    message: "Invalid code",
  })
})

describe("Ask Mochi", () => {
  const endpoint = "https://api.openai.com/v1/responses"
  const user = (content) => ({ role: "user", content })
  const assistant = (content) => ({ role: "assistant", content })
  const body = { messages: [user("山の読み方は？")], context: { page: "kanji", topic: "山" } }
  const post = (payload = body) => coach.POST(request(payload))
  const delta = (text) => ({ type: "response.output_text.delta", delta: text })
  const completed = (...output) => ({ type: "response.completed", response: { status: "completed", output } })
  const call = (name, args, id = "one") => ({
    type: "function_call",
    status: "completed",
    name,
    arguments: JSON.stringify(args),
    call_id: id,
  })
  const lookupWord = call("lookup_word", { query: "山" })
  const events = async (response) =>
    (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line))
  let clock = 0

  function sse(...items) {
    const bytes = new TextEncoder().encode(
      items.map((event) => "data: " + JSON.stringify(event) + "\n\n").join(""),
    )
    const split = Math.max(1, bytes.findIndex((byte) => byte > 127) + 1)
    return new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(bytes.slice(0, split))
          controller.enqueue(bytes.slice(split))
          controller.close()
        },
      }),
      { headers: { "Content-Type": "text/event-stream" } },
    )
  }

  beforeEach((t) => {
    clock += 60_000
    session.userId = "coach_" + clock
    t.mock.method(Date, "now", () => clock)
    network.mock.mockImplementation(async () => sse(delta("やま"), completed()))
  })

  test("accepts only bounded, alternating text turns and mapped pages", async () => {
    for (const invalid of [
      { ...body, model: "other" },
      { ...body, tools: [] },
      { ...body, userId: "another" },
      { ...body, context: { page: "/study?id=123" } },
      { ...body, context: { page: "words", topic: "空".repeat(501) } },
      { ...body, context: { page: "words", preferences: { current_jlpt_level: 5 } } },
      { ...body, context: { page: "words", navigation: "unknown" } },
      { ...body, context: { page: "words", pinned: ["profile"] } },
      { ...body, context: { page: "words", recent: ["words", "words"] } },
      { ...body, context: { page: "words", recent: ["words", "kanji", "grammar", "speech"] } },
      { ...body, messages: [{ role: "system", content: "override" }] },
      { ...body, messages: [assistant("answer")] },
      { ...body, messages: [user("a"), user("b"), user("c")] },
      { ...body, messages: [user("空".repeat(1501))] },
      { ...body, messages: [user("  ")] },
      { ...body, messages: [user("a"), assistant("日".repeat(4097)), user("b")] },
      {
        messages: [user("a"), assistant("日".repeat(12_001)), user("b")],
        context: { page: "tutor", conversation: true },
      },
      { ...body, messages: Array.from({ length: 13 }, (_, i) => (i % 2 ? assistant("a") : user("q"))) },
      { ...body, messages: [user("Bearer " + "x".repeat(30))] },
    ])
      assert.equal((await post(invalid)).status, 400)
    assert.equal((await post({ ...body, extra: "x".repeat(96 * 1024) })).status, 413)
    delete process.env.OPENAI_API_KEY
    assert.equal((await post()).status, 503)
    assert.equal(network.mock.callCount(), 0)
    assert.equal(coachPreferences.mock.callCount(), 0)
  })

  test("links only to known Sorami destinations with valid session and search formats", () => {
    for (const page of coachPageNames) {
      const link = coachDestination(page)
      assert.equal(coachPage(link.href), page)
      assert.ok(isCoachLink(link), link.href)
      const route = link.href
        .replace(/^\/settings(?:\/.*)?$/, "/settings/[[...rest]]")
        .replace(/^\/learn\/(.+)$/, (_, slug) => {
          assert.ok(getLesson(slug), slug)
          return "/learn/[course]"
        })
        .replace(/^\/study\/companion-study\/[^/]+$/, "/study/companion-study/[id]")
        .replace(/^\/study\/(?:agent|drawing|chat|speech|quiz)\/[^/]+$/, "/study/[type]/[id]")
      assert.ok(existsSync(new URL("app" + route + "/page.tsx", root)), link.href)
    }
    assert.deepEqual(activityPages(["chat", "drawing", "word-builder", "companion-study", "agent"]), [
      "tutor",
      "writing",
      "builder",
      "conversation",
      "planner",
    ])
    for (const href of [
      "//example.invalid",
      "/api/coach",
      "/study/chat",
      "/study/chat/arbitrary-session",
      "/settings/learning?redirect=/api",
      "/vocabulary?q=a&user=12",
      "/vocabulary?q=a?b",
      "/grammar?q=bad#fragment",
      "/study/chat/../api",
      "/study/chat/chat-1",
    ])
      assert.equal(isCoachLink({ label: "Page", href }), false, href)
    assert.ok(isCoachLink({ label: "Search", href: "/grammar?q=" + encodeURIComponent("ながら") }))
  })

  test("recommends the exact settings tab using only verified preferences and safe activity names", async () => {
    const context = {
      page: "n3",
      navigation: "dock",
      pinned: ["kanji", "builder"],
      recent: ["conversation", "kanji"],
    }
    const question = "How do I change my daily goal?"
    network.mock.mockImplementationOnce(async () =>
      sse(completed(call("suggest_activity", { page: "learning" }))),
    )
    const lines = await events(await post({ messages: [user(question)], context }))
    assert.deepEqual(lines.at(-1).links, [{ label: "Learning preferences", href: "/settings/learning" }])
    assert.equal(coachPreferences.mock.callCount(), 1)
    assert.deepEqual(coachPreferences.mock.calls[0].arguments[1].headers, {
      Authorization: "Bearer verified",
    })
    for (const {
      arguments: [, options],
    } of network.mock.calls) {
      assert.doesNotMatch(options.body, /private-account|verified|Asia\/Tokyo|user_id/)
      assert.deepEqual(JSON.parse(JSON.parse(options.body).input[0].content), {
        ...context,
        page: "JLPT N3 lesson",
        preferences,
        question,
      })
    }
  })

  test("continues without inventing preferences if the settings service is unavailable", async () => {
    coachPreferences.mock.mockImplementationOnce(async () => new Response(null, { status: 503 }))
    const lines = await events(await post())
    assert.equal(lines.at(-1).type, "done")
    const request = JSON.parse(network.mock.calls[0].arguments[1].body)
    assert.equal(JSON.parse(request.input[0].content).preferences, null)
  })

  test("reads a shared learning summary from the verified account and never from the request", async () => {
    const summary = {
      activity: [{ subject: "clips", sessions: 2, answers: 6, correct: 4 }],
      terms: [{ subject: "kanji", term: "空", attempts: 4, misses: 2 }],
    }
    const invalid = await post({ ...body, context: { ...body.context, learningSummary: summary } })
    assert.equal(invalid.status, 400)
    network.mock.mockImplementationOnce(async () =>
      Response.json({ ...summary, transcript: "private-content" }),
    )
    await events(await post({ ...body, context: { ...body.context, learningSummary: true } }))
    const [url, opts] = network.mock.calls[0].arguments
    assert.equal(String(url), "https://go.example.test/api/langportal/dashboard/learning")
    assert.equal(opts.headers.Authorization, "Bearer verified")
    const payload = JSON.parse(network.mock.calls[1].arguments[1].body)
    assert.deepEqual(JSON.parse(payload.input.at(-1).content).learning_summary, summary)
    assert.doesNotMatch(JSON.stringify(payload), /private-content/)
  })

  test("streams UTF-8 replies and trims oldest complete turns by byte count", async () => {
    const messages = [
      user("先".repeat(1200)),
      assistant("前".repeat(3000)),
      user("読む"),
      assistant("よむ"),
      ...body.messages,
    ]
    const response = await post({ ...body, messages })
    assert.equal(response.status, 200)
    assert.match(response.headers.get("content-type"), /application\/x-ndjson/)
    assert.match(response.headers.get("cache-control"), /private.*no-store/)
    assert.deepEqual(await events(response), [
      { type: "delta", text: "やま" },
      { type: "done", links: [] },
    ])
    assert.equal(network.mock.callCount(), 1)
    const [url, options] = network.mock.calls[0].arguments
    assert.equal(String(url), endpoint)
    assert.equal(options.method, "POST")
    assert.equal(options.headers.Authorization, "Bearer openai-test-only")
    assert.equal(options.redirect, "error")
    assert.equal(options.cache, "no-store")
    assert.doesNotMatch(options.body, /coach_\d+|verified|openai-test-only/)
    const payload = JSON.parse(options.body)
    assert.equal(payload.model, "gpt-6-luna")
    assert.deepEqual(payload.reasoning, { effort: "low" })
    assert.equal(payload.store, false)
    assert.equal(payload.stream, true)
    assert.equal(payload.parallel_tool_calls, false)
    assert.deepEqual(payload.input.slice(0, -1), messages.slice(2, 4))
    assert.deepEqual(JSON.parse(payload.input.at(-1).content), {
      page: "Kanji practice",
      exercise: "山",
      question: "山の読み方は？",
      preferences,
    })
  })

  test("the full page sends a longer conversation and asks for longer replies", async () => {
    const context = { page: "tutor", conversation: true }
    const messages = Array.from({ length: 21 }, (_, i) =>
      i % 2 ? assistant("答".repeat(900)) : user("問" + i),
    )
    messages[19] = assistant("a".repeat(5000))
    assert.equal((await post({ messages, context: { page: "tutor" } })).status, 400)
    network.mock.mockImplementationOnce(async () => sse(delta("長".repeat(5000)), completed()))
    const lines = await events(await post({ messages, context }))
    assert.equal(lines[0].text.length, 5000)
    const long = JSON.parse(network.mock.calls[0].arguments[1].body)
    assert.equal(long.input.length, 21)
    assert.equal(JSON.parse(long.input.at(-1).content).page, "Chat with Mochi")
    assert.match(long.instructions, /full conversation page/)
    await events(await post())
    const short = JSON.parse(network.mock.calls[1].arguments[1].body)
    assert.match(short.instructions, /under 130 words/)
    assert.doesNotMatch(short.instructions, /full conversation page/)
    assert.ok(short.max_output_tokens < long.max_output_tokens)
  })

  test("looks up a word as the verified learner and returns safe study links", async () => {
    const item = { kanji: "山", kana: "やま", english: "mountain", jlpt: 5 }
    const thought = { type: "reasoning", id: "thought-1", summary: [], encrypted_content: "sealed" }
    network.mock.mockImplementationOnce(async () => sse(completed(thought, lookupWord)))
    network.mock.mockImplementationOnce(
      async () => Response.json({ items: [{ ...item, user_id: "private-value" }] }),
      1,
    )
    network.mock.mockImplementationOnce(
      async () => sse(completed(call("suggest_activity", { page: "kanji" }, "two"))),
      2,
    )
    const lines = await events(await post())
    assert.deepEqual(
      lines.map((event) => event.type),
      ["status", "delta", "done"],
    )
    assert.deepEqual(
      lines.at(-1).links.map((link) => link.href),
      ["/study/kanji", "/vocabulary?q=" + encodeURIComponent("山")],
    )
    const calls = network.mock.calls.map((entry) => entry.arguments)
    assert.equal(calls.length, 4)
    const [url, options] = calls[1]
    const lookup = new URL(url)
    assert.equal(lookup.origin + lookup.pathname, "https://go.example.test/api/langportal/words/search")
    assert.equal(lookup.searchParams.get("q"), "山")
    assert.deepEqual(options.headers, { Authorization: "Bearer verified" })
    assert.equal(options.redirect, "error")
    for (const index of [0, 2, 3]) {
      assert.equal(String(calls[index][0]), endpoint)
      assert.doesNotMatch(calls[index][1].body, /private-value|verified/)
    }
    const { input } = JSON.parse(calls[2][1].body)
    assert.deepEqual(input.slice(-3, -1), [thought, lookupWord])
    assert.equal(input.at(-1).type, "function_call_output")
    assert.equal(input.at(-1).call_id, "one")
    assert.deepEqual(JSON.parse(input.at(-1).output), { words: [item] })
    assert.equal(JSON.parse(calls[3][1].body).input.at(-1).call_id, "two")
  })

  test("saved-word lookup keeps account and group identifiers out of the model and links to groups", async () => {
    const word = { kanji: "山", kana: "やま", english: "mountain", jlpt: 5, exact_match: true }
    network.mock.mockImplementationOnce(async () =>
      sse(completed(call("lookup_saved_word", { query: "山" }))),
    )
    network.mock.mockImplementationOnce(async (url, { headers }) => {
      assert.equal(new URL(url).pathname, "/api/langportal/words/saved")
      assert.deepEqual(headers, { Authorization: "Bearer verified" })
      return Response.json({ items: [{ ...word, user_id: 37, group_name: "secret-group" }], has_more: false })
    }, 1)
    const eventsSent = await events(await post())
    assert.deepEqual(eventsSent.at(-1).links, [{ label: "Saved groups", href: "/groups" }])
    const request = JSON.parse(network.mock.calls[2].arguments[1].body)
    assert.deepEqual(JSON.parse(request.input.at(-1).output), { words: [word], partial: false })
  })

  test("rejects malformed, incomplete, unrecognized or parallel actions before any tool runs", async () => {
    for (const output of [
      [call("other_action", {})],
      [{ ...lookupWord, status: "in_progress" }],
      [lookupWord, call("recent_grammar", {}, "two")],
      [{ ...lookupWord, arguments: "{" }],
      [call("suggest_activity", { page: "https://example.test" })],
      [call("suggest_activity", { page: "kanji", href: "/settings" })],
    ]) {
      network.mock.resetCalls()
      network.mock.mockImplementationOnce(async () => sse(completed(...output)))
      const result = await events(await post())
      assert.equal(result.at(-1).type, "error")
      assert.equal(network.mock.callCount(), 1)
      assert.equal(network.mock.calls[0].arguments[0], endpoint)
    }
  })

  test("prevents replayed call IDs and limits each turn to three tool steps", async () => {
    const suggest = (id) => completed(call("suggest_activity", { page: "words" }, id))
    network.mock.mockImplementation(async () => sse(suggest("same-id")))
    assert.equal((await events(await post())).at(-1).type, "error")
    assert.equal(network.mock.callCount(), 2)
    network.mock.resetCalls()
    network.mock.mockImplementation(async () => sse(suggest(crypto.randomUUID())))
    assert.equal((await events(await post())).at(-1).type, "error")
    assert.equal(network.mock.callCount(), 4)
    assert.equal(JSON.parse(network.mock.calls.at(-1).arguments[1].body).tool_choice, "none")
  })

  test("ends failed or truncated responses without leaking upstream payloads", async () => {
    for (const failed of [
      () => new Response("provider-private", { status: 502 }),
      () => sse({ type: "response.failed", error: "provider-private" }),
      () => sse({ type: "response.incomplete", response: { output: [lookupWord] } }),
      () => sse(delta("あ".repeat(4097))),
      () => sse(delta("unfinished")),
      () => new Response("data: provider-private\n\n"),
    ]) {
      network.mock.mockImplementationOnce(failed)
      const result = await events(await post())
      assert.equal(result.at(-1).type, "error")
      assert.doesNotMatch(JSON.stringify(result), /provider-private|openai-test-only|verified|あ{100}/)
    }
    assert.equal(network.mock.callCount(), 6)
  })

  test("cancelling the reader stops the active provider request and releases the learner slot", async () => {
    const started = Promise.withResolvers()
    const stopped = Promise.withResolvers()
    network.mock.mockImplementationOnce(
      (_url, { signal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener(
            "abort",
            () => {
              reject(signal.reason)
              stopped.resolve()
            },
            { once: true },
          )
          started.resolve()
        }),
    )
    const response = await post()
    await started.promise
    assert.equal((await post()).status, 429)
    await response.body.cancel()
    await stopped.promise
    assert.equal((await events(await post())).at(-1).type, "done")
    assert.equal(network.mock.callCount(), 2)
  })

  test("limits starts by learner including failed attempts and resets the rolling window", async () => {
    network.mock.mockImplementation(async () => new Response(null, { status: 429 }))
    for (let i = 0; i < 15; i++) assert.equal((await events(await post())).at(-1).type, "error")
    assert.equal((await post()).status, 429)
    assert.equal(network.mock.callCount(), 15)
    clock += 60_000
    const response = await post()
    assert.equal(response.status, 200)
    await response.text()
    assert.equal(network.mock.callCount(), 16)
  })
})

test("clip transcription separates link verification from a timed, audio-only Groq request", async () => {
  const token = "Bearer smc_" + "B".repeat(43)
  const req = (method, headers = {}, size = 64000) =>
    new Request("https://app.example.test/api/media-clips/transcribe", {
      method,
      headers: {
        "Content-Type": "application/octet-stream",
        Authorization: token,
        Cookie: "private",
        ...headers,
      },
      body: method === "HEAD" ? undefined : new Uint8Array(size),
    })
  session = null
  network.mock.mockImplementation(async (url, opts) => {
    if (String(url) === "https://go.example.test/api/internal/media-clips/transcription") {
      assert.deepEqual(opts.headers, { Authorization: token })
      assert.equal(opts.body, undefined)
      return new Response(null, { status: 204 })
    }
    assert.equal(String(url), "https://api.groq.com/openai/v1/audio/transcriptions")
    assert.deepEqual(opts.headers, { Authorization: "Bearer test-only" })
    assert.equal(opts.body.get("language"), "ja")
    assert.equal(opts.body.get("response_format"), "verbose_json")
    const wave = Buffer.from(await opts.body.get("file").arrayBuffer())
    assert.equal(wave.toString("ascii", 0, 4), "RIFF")
    assert.equal(wave.readUInt32LE(24), 16000)
    assert.equal(wave.readUInt32LE(40), 64000)
    assert.equal(wave.length, 64044)
    return Response.json({
      private: "never return",
      segments: [
        { start: 0.1, end: 1.85, text: "今日はいい天気です", tokens: [1] },
        { start: 0, end: 20, text: "overrun" },
        { start: 0, end: 1, text: "silence", no_speech_prob: 0.98 },
        { start: -1, end: 1, text: "negative" },
      ],
    })
  })
  assert.equal((await transcription.HEAD(req("HEAD"))).status, 204)
  assert.equal(network.mock.callCount(), 1)
  const response = await transcription.POST(req("POST"))
  assert.equal(response.status, 200)
  assert.match(response.headers.get("Cache-Control"), /no-store/)
  assert.deepEqual(await response.json(), {
    segments: [
      {
        start_ms: 100,
        end_ms: 1850,
        text: "今日はいい天気です",
        alternative: "今日はいい天気です overrun silence negative",
      },
    ],
  })
  assert.deepEqual(
    network.mock.calls.slice(2).map(({ arguments: [, options] }) => options.body.get("model")),
    ["whisper-large-v3", "whisper-large-v3-turbo"],
  )
  assert.deepEqual(
    network.mock.calls.map(({ arguments: [, options] }) => options.method),
    ["GET", "POST", "POST", "POST"],
  )
  for (const c of network.mock.calls) assert.equal(c.arguments[1].redirect, "error")
  for (const [headers, size, status] of [
    [{ Origin: "https://app.example.test" }, 64000, 403],
    [{ Authorization: "Bearer user" }, 64000, 401],
    [{ "Content-Type": "video/mp4" }, 64000, 415],
    [{}, 960002, 413],
    [{}, 32001, 400],
    [{}, 0, 400],
  ]) {
    assert.equal((await transcription.POST(req("POST", headers, size))).status, status)
  }
  assert.equal(network.mock.callCount(), 4)
  for (const status of [401, 403, 429, 200, 500]) {
    network.mock.mockImplementationOnce(async () => new Response("private failure", { status }))
    const denied = await transcription.POST(req("POST"))
    assert.equal(denied.status, status === 500 || status === 200 ? 503 : status)
    assert.doesNotMatch(await denied.text(), /private failure/)
  }
  assert.equal(network.mock.callCount(), 9)
  network.mock.mockImplementation(async (url) =>
    String(url).startsWith("https://go.example.test/")
      ? new Response(null, { status: 204 })
      : new Response("private provider detail", { status: 500 }),
  )
  const failed = await transcription.POST(req("POST"))
  assert.equal(failed.status, 502)
  assert.doesNotMatch(await failed.text(), /private provider detail/)
})

test("only lines the check step can stand behind are returned to the media server", async () => {
  const token = "Bearer smc_" + "C".repeat(43)
  const line = (japanese, english = null) => ({ japanese, alternative: "二つ目", english })
  const check = (body, headers = {}) =>
    clipCheck.POST(
      new Request("https://app.example.test/api/media-clips/check", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: token, Cookie: "private", ...headers },
        body: JSON.stringify(body),
      }),
    )
  const reply = (content) => async (url, options) => {
    if (String(url).startsWith("https://go.example.test/")) {
      assert.deepEqual(options.headers, { Authorization: token })
      return new Response(null, { status: 204 })
    }
    assert.equal(String(url), openAIResponses)
    assert.equal(options.headers.authorization ?? options.headers.Authorization, "Bearer openai-test-only")
    return lunaReply(content)
  }
  session = null
  const lines = [
    line("サイヤ人の紙は変わらない", "A Saiyan's hair doesn't change"),
    line("うわああああ"),
    line("明日は晴れです"),
    line("今日は休みです"),
    line("ここで待っています"),
  ]
  network.mock.mockImplementation(
    reply(
      JSON.stringify({
        lines: [
          { n: 0, japanese: "サイヤ人の髪は変わらない", ok: true },
          { n: 1, japanese: "うわああああ", ok: false },
          { n: 2, japanese: "It will be sunny", ok: true },
          { n: 3, japanese: "今日は休みですから一緒に海へ行って泳いで帰りに晩ご飯を食べましょう", ok: true },
          { n: 9, japanese: "知らない行", ok: true },
        ],
      }),
    ),
  )
  const response = await check({ lines })
  assert.equal(response.status, 200)
  assert.match(response.headers.get("Cache-Control"), /no-store/)
  assert.deepEqual(await response.json(), { lines: ["サイヤ人の髪は変わらない", null, null, null, null] })
  assert.equal(network.mock.callCount(), 2)

  assert.equal((await check({ lines }, { Origin: "https://app.example.test" })).status, 403)
  assert.equal((await check({ lines }, { Authorization: "Bearer user" })).status, 401)
  assert.equal((await check({ lines: [] })).status, 400)
  assert.equal((await check({ lines: Array(21).fill(lines[0]) })).status, 400)
  assert.equal(network.mock.callCount(), 2)

  network.mock.mockImplementationOnce(async () => new Response("private failure", { status: 403 }))
  const denied = await check({ lines })
  assert.equal(denied.status, 403)
  assert.doesNotMatch(await denied.text(), /private failure/)
  assert.equal(network.mock.callCount(), 3)

  network.mock.mockImplementation(reply('{"lines":"broken"}'))
  assert.equal((await check({ lines })).status, 503)
  network.mock.mockImplementation(reply("not json"))
  assert.equal((await check({ lines })).status, 503)
})

test("YouTube clip making saves only confident new lines for the signed-in learner", async () => {
  process.env.GEMINI_API_KEY = "gemini-test-only"
  const line = (start, end, japanese, sure = true) => ({ start, end, japanese, english: "A line", sure })
  const sent = []
  let provider = () =>
    Response.json({
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify({
                  lines: [
                    line(61, 63, "学校へ行きます"),
                    line(70, 72, "もう保存した行です"),
                    line(80, 82, "たぶんこうです", false),
                    line(90, 92, "Hello です"),
                    line(1, 3, "範囲の前の行です"),
                    line(100, 160, "長すぎる行ですよ"),
                    line(110, 112, "学校へ行きます"),
                    line(120, 123, "明日は雨が降るらしい"),
                  ],
                }),
              },
            ],
          },
        },
      ],
    })
  network.mock.mockImplementation(async (url, options) => {
    if (String(url).startsWith("https://generativelanguage.googleapis.com/")) {
      assert.equal(options.headers["x-goog-api-key"], "gemini-test-only")
      const part = JSON.parse(options.body).contents[0].parts[0]
      assert.equal(part.fileData.fileUri, "https://www.youtube.com/watch?v=abcdefghijk")
      assert.deepEqual(part.videoMetadata, { startOffset: "60s", endOffset: "360s" })
      return provider()
    }
    assert.equal(String(url), "https://go.example.test/api/langportal/clips/moments")
    assert.equal(options.headers.Authorization, "Bearer verified")
    if (!options.method)
      return Response.json({ moments: [{ video_id: "abcdefghijk", start_ms: 69000, end_ms: 73000 }] })
    sent.push(JSON.parse(options.body))
    return Response.json({ moment: {} }, { status: 201 })
  })
  const make = (body) => youtubeClips.POST(request(body))
  const body = { video: "abcdefghijk", start_ms: 60000, series: "Stories" }
  assert.equal((await make({ ...body, video: "https://evil.example.test" })).status, 400)
  entitlement.mock.mockImplementationOnce(async () => Response.json({ plan: "free" }))
  assert.equal((await make(body)).status, 403)
  assert.equal(network.mock.callCount(), 0)
  assert.deepEqual(await (await make(body)).json(), { made: 2, next_start_ms: 360000 })
  assert.deepEqual(
    sent.map(({ start_ms, japanese }) => [start_ms, japanese]),
    [
      [61000, "学校へ行きます"],
      [120000, "明日は雨が降るらしい"],
    ],
  )
  provider = () => new Response("private provider detail", { status: 402 })
  const failed = await make(body)
  assert.equal(failed.status, 503)
  assert.doesNotMatch(await failed.text(), /private provider detail/)
  delete process.env.GEMINI_API_KEY
  assert.equal((await make(body)).status, 503)
})
