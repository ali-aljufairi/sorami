import assert from "node:assert/strict"
import { test } from "node:test"
import {
  clearFilters,
  countFilters,
  kanjiPath,
  parseVocabulary,
  savedTerm,
  withType,
  wordsPath,
} from "./filters.ts"

const parts = ["noun", "verb"]
const query = (path) => Object.fromEntries(new URL(path, "https://sorami.test").searchParams)

test("vocabulary links keep the web filter names", () => {
  const { filters, invalidGroup, target } = parseVocabulary(
    {
      q: "食べる",
      type: "both",
      jlpt: "5",
      group: "7,2,7",
      pos: "verb,nope",
      script: "kanji",
      correct: "0",
      on: "1",
      sort: "frequency",
      addTo: "4",
    },
    parts,
  )
  assert.equal(invalidGroup, false)
  assert.equal(target, 4)
  assert.equal(countFilters(filters), 7)
  assert.deepEqual(query(wordsPath(filters, 3)), {
    q: "食べる",
    jlpt: "5",
    group_id: "2,7",
    limit: "20",
    offset: "40",
    has_kanji: "true",
    part_of_speech: "verb",
    correct_count: "0",
  })
  assert.deepEqual(query(kanjiPath(filters, 2)), {
    q: "食べる",
    jlpt: "5",
    group_id: "2,7",
    page: "2",
    pageSize: "20",
    onyomi: "true",
    sort_by: "frequency",
  })
})

test("a group link opens words and kanji together and bad ids are reported", () => {
  assert.equal(parseVocabulary({ group: "3" }, parts).filters.type, "both")
  assert.equal(parseVocabulary({}, parts).filters.type, "words")
  assert.equal(parseVocabulary({ group: "abc" }, parts).invalidGroup, true)
  assert.equal(parseVocabulary({ jlpt: "9" }, parts).filters.jlpt, undefined)
})

test("changing type drops filters that no longer apply", () => {
  const { filters } = parseVocabulary({ type: "both", pos: "noun", on: "1", q: "a" }, parts)
  assert.equal(countFilters(withType(filters, "words")), 1)
  assert.equal(countFilters(withType(filters, "kanji")), 1)
  const cleared = clearFilters(filters)
  assert.equal(countFilters(cleared), 0)
  assert.equal(cleared.search, "a")
})

test("saved word search only sends terms the server accepts", () => {
  assert.equal(savedTerm("  そら "), "そら")
  for (const bad of ["", "12", "a%", "a_b", "a\\", "あ".repeat(65)]) assert.equal(savedTerm(bad), undefined)
})
