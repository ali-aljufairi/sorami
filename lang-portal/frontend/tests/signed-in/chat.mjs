import assert from "node:assert/strict"
import { expect } from "@playwright/test"
import { button, inspect, link, origin } from "./browser.mjs"
import { emit, start } from "./coach.mjs"

const chatPath = "/study/chat/chat-fixture"
const input = (page) => page.getByRole("textbox", { name: "Message Mochi" })
const log = (page) => page.getByRole("log", { name: "Conversation" })
const pastChats = (page) => page.getByRole("complementary", { name: "Past chats" })
const requests = (page) => page.evaluate(() => window.coachRequests)
const saves = (page) => page.evaluate(() => window.chatSaves)

const chats = [
  {
    session_id: "chat-new",
    updated_at: "2026-01-03T09:00:00Z",
    model_used: "gpt-6-luna",
    prompt_used: "mochi",
    messages: {
      data: [
        { id: "question-0", role: "user", content: "Why is it 日本語が上手 and not を?" },
        { id: "answer-0", role: "assistant", content: "上手 describes a skill, so the skill takes が." },
      ],
    },
  },
  {
    session_id: "chat-old",
    updated_at: "2025-06-11T09:00:00Z",
    model_used: "llama-3.3-70b-versatile",
    prompt_used: "Grammar-Explainer",
    messages: {
      data: [
        { id: "a", role: "user", content: "How do I order ramen?" },
        { id: "b", role: "assistant", content: "ラーメンをください。" },
      ],
    },
  },
]

async function openChat(page, { path = chatPath, draft, theme } = {}) {
  await page.addInitScript(
    ({ draft, theme }) => {
      if (theme) localStorage.setItem("theme", theme)
      if (draft)
        sessionStorage.setItem(
          "sorami:unsaved-chat:mock-learner:chat-fixture",
          JSON.stringify({
            session_id: "chat-fixture",
            model_used: "balanced",
            prompt_used: "Grammar-Explainer",
            messages: draft,
          }),
        )
      const original = window.fetch
      window.chatSaves = []
      window.fetch = async (url, options) => {
        if (url !== "/api/langportal/chat/sessions") return original(url, options)
        const body = JSON.parse(options.body)
        window.chatSaves.push(body)
        if (window.failChatSave) return new Response(null, { status: 503 })
        return Response.json({ session_id: body.session_id, updated: true })
      }
    },
    { draft, theme },
  )
  await start(page, path)
  await expect(input(page)).toBeVisible()
}

async function checkWorkspace(page) {
  const main = page.getByRole("main")
  const send = button(main, "Send message")
  await page.evaluate(() => document.fonts.ready)
  const area = await main.boundingBox()
  const composer = await main.locator("form").boundingBox()
  assert.ok(area.y + area.height - composer.y - composer.height <= 46, "Composer should use the full height")
  assert.ok(composer.width >= Math.min(area.width - 50, 860), `Composer is ${composer.width}px wide`)
  assert.ok(
    await main.evaluate((el) => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth),
    "Only messages should scroll",
  )
  await expect(send).toBeInViewport({ ratio: 1 })
  await expect(button(main, "Past chats")).toBeInViewport({ ratio: 1 })
  await expect(button(page, "Ask Mochi")).toHaveCount(0)
}

async function layout(page) {
  await openChat(page)
  await expect(page.getByRole("heading", { name: "Mochi", level: 1 })).toBeVisible()
  await expect(page.getByRole("heading", { name: "What would you like to learn?" })).toBeVisible()
  await expect(button(page, "Send message")).toBeDisabled()
  await checkWorkspace(page)
  await inspect(page)
  const phone = page.viewportSize().width < 640
  await page.setViewportSize(phone ? { width: 320, height: 640 } : { width: 2560, height: 1440 })
  await checkWorkspace(page)
  await inspect(page)
}

async function conversation(page) {
  await openChat(page)
  await button(page, "Check my sentence").click()
  await expect(input(page)).toBeFocused()
  await expect(input(page)).toHaveValue("Check my sentence: ")
  await input(page).pressSequentially("友達を会いました。")
  await input(page).press("Enter")
  await expect.poll(() => requests(page)).toHaveLength(1)
  const [{ body }] = await requests(page)
  assert.deepEqual(body.messages, [{ role: "user", content: "Check my sentence: 友達を会いました。" }])
  assert.equal(body.context.page, "tutor")
  assert.equal(body.context.conversation, true)
  await expect(input(page)).toHaveValue("")
  await expect(button(page, "Talk in Japanese")).toBeDisabled()
  await emit(
    page,
    { type: "delta", text: "**友達に会いました。**\n\n会う takes に." },
    { type: "done", links: [{ label: "Grammar library", href: "/grammar" }] },
  )
  await expect(log(page).getByText("友達に会いました。", { exact: true })).toBeVisible()
  await expect(link(log(page), "Grammar library")).toHaveAttribute("href", "/grammar")
  await expect.poll(() => saves(page)).toHaveLength(1)
  const [saved] = await saves(page)
  assert.equal(saved.session_id, "chat-fixture")
  assert.deepEqual(
    saved.messages.map(({ role }) => role),
    ["user", "assistant"],
  )
  await button(page, "Talk in Japanese").click()
  await expect.poll(() => requests(page)).toHaveLength(2)
  assert.equal((await requests(page))[1].body.messages.length, 3)
  await emit(page, { type: "delta", text: "はい！" })
  await expect(log(page).getByText("はい！")).toBeVisible()
  await button(page, "Stop response").click()
  await expect(log(page).getByRole("alert")).toHaveText("Response stopped.")
  await page.evaluate(() => (window.failChatSave = true))
  await button(log(page), "Retry").click()
  await expect.poll(() => requests(page)).toHaveLength(3)
  await emit(page, { type: "delta", text: "週末は何をしましたか？" }, { type: "done", links: [] })
  await expect(page.getByText("Couldn’t save this chat.")).toBeVisible()
  await page.evaluate(() => (window.failChatSave = false))
  await button(page, "Retry save").click()
  await expect(page.getByText("Couldn’t save this chat.")).toHaveCount(0)
  assert.equal((await saves(page)).at(-1).messages.length, 4)
  await checkWorkspace(page)
  await inspect(page)
}

async function savedChats(page) {
  const phone = page.viewportSize().width < 768
  await openChat(page, { path: "/study/chat/chat-old" })
  await expect(log(page).getByText("ラーメンをください。")).toBeVisible()
  assert.deepEqual(await saves(page), [])
  await button(page, "Past chats").click()
  await expect(page).toHaveURL(origin + "/study/chat/chat-old?chats=1")
  await expect(link(pastChats(page), /How do I order ramen/)).toHaveAttribute("aria-current", "page")
  await inspect(page)
  await link(pastChats(page), /日本語が上手/).click()
  await expect(page).toHaveURL(origin + "/study/chat/chat-new" + (phone ? "" : "?chats=1"))
  await expect(log(page).getByText("上手 describes a skill, so the skill takes が.")).toBeVisible()
  if (phone) await button(page, "Past chats").click()
  await page.keyboard.press("Escape")
  await expect(pastChats(page)).toHaveCount(0)
  await expect(button(page, "Past chats")).toBeFocused()
  await input(page).fill("Give me another example")
  await input(page).press("Enter")
  await expect.poll(() => requests(page)).toHaveLength(1)
  assert.equal((await requests(page))[0].body.messages.length, 3)
  await emit(page, { type: "delta", text: "妹は料理が上手です。" }, { type: "done", links: [] })
  await expect.poll(() => saves(page)).toHaveLength(1)
  assert.equal((await saves(page))[0].messages.length, 4)
  await button(page, "New chat").click()
  await expect(page).toHaveURL(/\/study\/chat\/chat-[\da-f-]{36}$/)
  await expect(page.getByRole("heading", { name: "What would you like to learn?" })).toBeVisible()
}

async function loadFailure(page, scenario) {
  await openChat(page, { path: "/study/chat/chat-new" })
  await expect(page.getByText("Couldn’t load this chat.")).toBeVisible()
  await input(page).fill("Hello")
  await input(page).press("Enter")
  await expect(input(page)).toHaveValue("Hello")
  assert.deepEqual(await requests(page), [])
  assert.deepEqual(await saves(page), [])
  scenario.failChats = false
  await page.evaluate(() => (window.scenario.failChats = false))
  await button(page, "Try again").click()
  await expect(log(page).getByText("上手 describes a skill, so the skill takes が.")).toBeVisible()
  await expect(page.getByText("Couldn’t load this chat.")).toHaveCount(0)
}

async function longHistory(page) {
  await openChat(page, {
    theme: "dark",
    draft: [
      { id: "one", role: "user", content: "東京へ行きます。".repeat(50) },
      { id: "two", role: "assistant", content: "東京に行きます。".repeat(500) },
    ],
  })
  await expect(page.locator("html")).toHaveClass(/dark/)
  await expect.poll(() => saves(page)).toHaveLength(1)
  await input(page).fill("What does へ mean here?")
  await checkWorkspace(page)
  const list = log(page)
  assert.ok(
    await list.evaluate((el) => el.scrollHeight > el.clientHeight && el.scrollWidth <= el.clientWidth),
  )
  await list.press("Home")
  await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBe(0)
  await inspect(page)
}

async function formatting(page) {
  const phone = page.viewportSize().width < 640
  await page.setViewportSize(phone ? { width: 320, height: 720 } : { width: 1280, height: 850 })
  await openChat(page, {
    theme: phone ? "dark" : "light",
    draft: [
      {
        id: "table",
        role: "assistant",
        content: [
          "### Grammar explanation",
          "",
          "| Particle | Basic form | When to use it |",
          "| --- | --- | --- |",
          "| は | Noun + は | Introduce the topic.<br>Contrast two things. |",
          "| が | Noun + が | Identify the subject.<br />Answer who or what. |",
          "",
          "Use **は** for the topic.<BR/>Use **が** for new information. The code `<br>` stays literal. <img src=x>",
        ].join("\n"),
      },
    ],
  })
  const table = log(page).getByRole("table")
  await expect(table.locator("br")).toHaveCount(2)
  await expect(log(page).locator("p br")).toHaveCount(1)
  await expect(log(page).locator("code")).toHaveText("<br>")
  await expect(log(page).locator("img")).toHaveCount(0)
  const scroller = log(page).getByRole("region", { name: "Table" })
  if (phone) {
    assert.ok(await scroller.evaluate((el) => el.scrollWidth > el.clientWidth))
    await scroller.focus()
    await scroller.press("ArrowRight")
    await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)
  }
  await inspect(page)
}

export const chatCases = [
  ["Mochi fills the workspace on every width without the floating launcher", {}, layout],
  ["Mochi conversation streams, saves itself, stops and retries", {}, conversation],
  ["past Mochi and tutor chats open, continue and stay separate", { chats }, savedChats],
  ["a saved chat that fails to load is never overwritten", { chats, failChats: true }, loadFailure],
  ["Mochi scrolls long messages independently in dark mode", {}, longHistory],
  ["Mochi renders safe line breaks and scrollable tables", {}, formatting],
]
