import assert from "node:assert/strict"
import test from "node:test"
import { parseInline, parseMarkdown, plainText, splitJapanese } from "./markdown.ts"

test("grammar practice keeps its headings, blank and escaped answers", () => {
  const blocks = parseMarkdown(
    "Intro\n\n### Practice\n\n「私は日本語（　）上手です。」\n\n### Self-check\n\n**が**\n\nI\\*m \\[good\\] at a \\| b",
  )
  assert.deepEqual(
    blocks.map((block) => block.type),
    ["paragraph", "heading", "paragraph", "heading", "paragraph", "paragraph"],
  )
  assert.equal(plainText(blocks[2].spans), "「私は日本語（　）上手です。」")
  assert.deepEqual(blocks[4].spans, [{ text: "が", bold: true }])
  assert.deepEqual(blocks[5].spans, [{ text: "I*m [good] at a | b" }])
})

test("inline styles nest and work beside Japanese", () => {
  assert.deepEqual(parseInline("**「は」**の *mood* `ない`"), [
    { text: "「は」", bold: true },
    { text: "の " },
    { text: "mood", italic: true },
    { text: " " },
    { text: "ない", code: true },
  ])
  assert.deepEqual(parseInline("**a *b* c**"), [
    { text: "a ", bold: true },
    { text: "b", bold: true, italic: true },
    { text: " c", bold: true },
  ])
  assert.deepEqual(parseInline("***x*** ~~y~~"), [
    { text: "x", bold: true, italic: true },
    { text: " " },
    { text: "y", strike: true },
  ])
})

test("unfinished and literal markers stay as text", () => {
  for (const text of ["**half", "2 * 3 * 4", "snake_case_name", "`open", "[open](", "____", "a ** b"])
    assert.equal(plainText(parseInline(text)), text)
})

test("only web links open", () => {
  assert.deepEqual(parseInline("[site](https://example.com/a)"), [
    { text: "site", href: "https://example.com/a" },
  ])
  assert.deepEqual(parseInline("[bad](javascript:x)"), [{ text: "bad" }])
  assert.deepEqual(parseInline("See https://example.com."), [
    { text: "See " },
    { text: "https://example.com", href: "https://example.com" },
    { text: "." },
  ])
})

test("lists nest, continue across gaps and keep their start", () => {
  const [list] = parseMarkdown("3. one\n   - inner **a**\n   - inner b\n\n4. two\n5. three")
  assert.equal(list.start, 3)
  assert.equal(list.items.length, 3)
  assert.equal(list.items[0][1].type, "list")
  assert.equal(list.items[0][1].items.length, 2)
  const [tabbed] = parseMarkdown("- a\n\t- b")
  assert.equal(tabbed.items[0][1].type, "list")
  const mixed = parseMarkdown("- a\n- b\n\nAfter\n1. c")
  assert.deepEqual(
    mixed.map((block) => block.type),
    ["list", "paragraph", "list"],
  )
})

test("tables, quotes, code, rules and breaks", () => {
  const [table, quote, code, rule, text] = parseMarkdown(
    "| 語 | Reading |\n|---|:-:|\n| 見る | み\\|る |\n| 観る |\n\n> note\n> two\n\n```ja\n# not a heading\n```\n---\na<br>b",
  )
  assert.equal(table.rows.length, 2)
  assert.equal(plainText(table.rows[0][1]), "み|る")
  assert.deepEqual(table.rows[1][1], [])
  assert.equal(plainText(quote.blocks[0].spans), "note\ntwo")
  assert.deepEqual(code, { type: "code", text: "# not a heading" })
  assert.equal(rule.type, "rule")
  assert.equal(plainText(text.spans), "a\nb")
})

test("every prefix of a streamed reply parses", () => {
  const reply =
    "# は\n\n1. **a**\n   - b\n\n| a | b |\n|---|---|\n| c | d |\n\n```\nx\n```\n> q\n\n* * *\n***z*** _y_"
  for (let end = 0; end <= reply.length; end++) assert.ok(Array.isArray(parseMarkdown(reply.slice(0, end))))
})

test("Japanese runs are separated for their font", () => {
  assert.deepEqual(splitJapanese("Use 見る here"), [
    { text: "Use ", ja: false },
    { text: "見る", ja: true },
    { text: " here", ja: false },
  ])
})
