import assert from "node:assert/strict"
import { expect } from "@playwright/test"
import { origin, button, link, inspect, visit } from "./browser.mjs"

const path = "/study/level-test"
const settingsPath = "/api/langportal/users/me/settings"
const level = (page) => page.getByRole("combobox", { name: "Your JLPT level" })
const question = (page, name) => page.getByRole("heading", { level: 1, name })
const calls = (page, method) =>
  page.evaluate((method) => window.calls.filter((call) => call.method === method), method)
const savedLevels = async (page) =>
  (await calls(page, "put")).filter((call) => call.path === settingsPath).map((call) => call.patch)

async function answerAll(page) {
  await expect(question(page, "まいにち ほんを ＿＿＿＿ 。")).toBeFocused()
  await page.keyboard.press("1")
  await expect(question(page, "学校へ行きます。")).toBeFocused()
  await expect(page.locator("main h1 u")).toHaveText("学校")
  await button(page, "5 I don’t know").click()
  await expect(question(page, "きょうの天気は？")).toBeFocused()
  await expect(page.getByText("あしたは雨です。")).toBeVisible()
  await button(page, "2 雨").click()
  await expect(question(page, "Your level is around N3")).toBeFocused()
}

async function chooseAnotherLevel(page) {
  await visit(page, path)
  await inspect(page)
  await button(page, "Start test").click()
  await expect(question(page, "まいにち ほんを ＿＿＿＿ 。")).toBeVisible()
  await inspect(page)
  await expect(page.getByText(/correct|the answer is/i)).toHaveCount(0)
  await answerAll(page)
  await expect(page).toHaveURL(origin + path + "?result=8")
  await expect(page.getByText("This is an estimate, not an official JLPT score.")).toBeVisible()
  await inspect(page)
  assert.deepEqual(
    (await calls(page, "post")).filter((call) => call.path.includes("level-test")).map((call) => call.body),
    [undefined, { number: 1, choice: 0 }, { number: 2, unsure: true }, { number: 3, choice: 1 }],
  )
  await expect(level(page)).toHaveValue("3")
  await expect(button(page, "Set my level to N3")).toBeVisible()
  await expect(link(page, "Keep N4")).toHaveAttribute("href", "/study")
  assert.deepEqual(await savedLevels(page), [])
  await level(page).selectOption("2")
  await button(page, "Set my level to N2").click()
  await expect(link(page, "Choose an activity")).toBeVisible()
  assert.deepEqual(await savedLevels(page), [{ current_jlpt_level: 2 }])
}

async function keepManualLevel(page) {
  await visit(page, "/settings/learning")
  const current = page.getByRole("combobox", { name: "Current JLPT level" })
  await current.selectOption("1")
  await button(page, "Save changes").click()
  await expect(page.getByText("Changes saved.")).toBeVisible()
  await link(page, "Find my level").click()
  await button(page, "Start test").click()
  await answerAll(page)
  await expect(level(page)).toHaveValue("3")
  await expect(link(page, "Keep N1")).toBeVisible()
  assert.deepEqual(await savedLevels(page), [{ current_jlpt_level: 1 }])
}

async function resumeAndRetry(page) {
  await visit(page, path)
  await button(page, "Continue test").click()
  await expect(question(page, "きょうの天気は？")).toBeVisible()
  await button(page, "2 雨").click()
  await expect(page.getByText("Your answer wasn’t saved.")).toBeVisible()
  await button(page, "Try again").click()
  await expect(question(page, "Your level is around N3")).toBeVisible()
  await page
    .locator("main")
    .getByRole("link", { name: /Basics/ })
    .click()
  await expect(question(page, "Start with the basics")).toBeVisible()
  await expect(level(page)).toHaveValue("5")
}

export const levelTestCases = [
  ["level test accepts a level other than the suggestion", { plan: "free" }, chooseAnotherLevel],
  ["a manual level survives a later level test", { plan: "free" }, keepManualLevel],
  [
    "level test resumes and retries a lost answer",
    { plan: "free", levelTest: { number: 3, lost: true, past: true } },
    resumeAndRetry,
  ],
  [
    "onboarding keeps the level test optional",
    {},
    async (page) => {
      await visit(page, "/onboarding")
      await expect(link(page, "Find my level")).toHaveAttribute("href", path)
      await page.getByText("JLPT N2", { exact: true }).click()
      await button(page, "Save and start lesson").click()
      await expect(page).toHaveURL(origin + "/learn/jlpt-n2")
      assert.deepEqual(await savedLevels(page), [{ current_jlpt_level: 2 }])
    },
  ],
]
