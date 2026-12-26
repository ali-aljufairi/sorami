export type ContentType = "words" | "kanji" | "both"
export type VocabularyFilters = {
  search: string
  type: ContentType
  jlpt?: number
  groups: number[]
  hasKanji: boolean
  parts: string[]
  correct?: 0 | 1
  onyomi: boolean
  kunyomi: boolean
  frequency: boolean
}
type Params = Record<string, string | string[] | undefined>

export const PAGE_SIZE = 20
export const levels = ["N5", "N4", "N3", "N2", "N1"]

export function param(params: Params, key: string) {
  const value = params[key]
  return Array.isArray(value) ? value[0] : value
}

export function positiveInteger(raw: string | undefined) {
  return raw && /^[1-9]\d*$/.test(raw) && Number.isSafeInteger(Number(raw)) ? Number(raw) : undefined
}

export function parseVocabulary(params: Params, knownParts: readonly string[]) {
  const ids = [params.group ?? []]
    .flat()
    .flatMap((group) => group.split(","))
    .filter(Boolean)
    .map(positiveInteger)
  const groups = [...new Set(ids.filter((id) => id !== undefined))].sort((a, b) => a - b)
  const raw = param(params, "type")
  const type: ContentType =
    raw === "words" || raw === "kanji" || raw === "both" ? raw : groups.length ? "both" : "words"
  const jlpt = positiveInteger(param(params, "jlpt"))
  const correct = param(params, "correct")
  const filters: VocabularyFilters = {
    search: param(params, "q") ?? "",
    type,
    jlpt: jlpt && jlpt <= 5 ? jlpt : undefined,
    groups,
    hasKanji: param(params, "script") === "kanji",
    parts: knownParts.filter((part) => param(params, "pos")?.split(",").includes(part)),
    correct: correct === "0" ? 0 : correct === "1" ? 1 : undefined,
    onyomi: param(params, "on") === "1",
    kunyomi: param(params, "kun") === "1",
    frequency: param(params, "sort") === "frequency",
  }
  return {
    filters: withType(filters, type),
    invalidGroup: ids.includes(undefined),
    target: positiveInteger(param(params, "addTo")),
  }
}

export function withType(filters: VocabularyFilters, type: ContentType): VocabularyFilters {
  return {
    ...filters,
    type,
    ...(type === "words" ? { onyomi: false, kunyomi: false, frequency: false } : {}),
    ...(type === "kanji" ? { hasKanji: false, parts: [], correct: undefined } : {}),
  }
}

export function clearFilters({ search, type }: VocabularyFilters): VocabularyFilters {
  return {
    search,
    type: type === "both" ? "both" : "words",
    groups: [],
    hasKanji: false,
    parts: [],
    onyomi: false,
    kunyomi: false,
    frequency: false,
  }
}

export function countFilters(filters: VocabularyFilters) {
  return (
    filters.groups.length +
    filters.parts.length +
    Number(filters.correct !== undefined) +
    Number(filters.hasKanji) +
    Number(filters.onyomi) +
    Number(filters.kunyomi) +
    Number(filters.frequency)
  )
}

function shared(filters: VocabularyFilters) {
  const params = new URLSearchParams()
  const search = filters.search.trim()
  if (search) params.set("q", search)
  if (filters.jlpt) params.set("jlpt", String(filters.jlpt))
  if (filters.groups.length) params.set("group_id", filters.groups.join(","))
  return params
}

export function wordsPath(filters: VocabularyFilters, page: number) {
  const params = shared(filters)
  params.set("limit", String(PAGE_SIZE))
  params.set("offset", String((page - 1) * PAGE_SIZE))
  if (filters.hasKanji) params.set("has_kanji", "true")
  if (filters.parts.length) params.set("part_of_speech", filters.parts.join(","))
  if (filters.correct !== undefined) params.set("correct_count", String(filters.correct))
  return "/api/langportal/words/search?" + params
}

export function kanjiPath(filters: VocabularyFilters, page: number) {
  const params = shared(filters)
  params.set("page", String(page))
  params.set("pageSize", String(PAGE_SIZE))
  if (filters.onyomi) params.set("onyomi", "true")
  if (filters.kunyomi) params.set("kunyomi", "true")
  if (filters.frequency) params.set("sort_by", "frequency")
  return "/api/langportal/kanji?" + params
}

export function savedTerm(raw: string) {
  const term = raw.trim()
  return Array.from(term).length <= 64 && /\p{L}/u.test(term) && !/[\\%_\p{Cc}]/u.test(term)
    ? term
    : undefined
}
