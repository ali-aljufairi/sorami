export type GrammarReading = { kanji: string; reading: string; position: number }

const patternLabel = String.raw`(?:［[^］]+］ *)?(?:Verb|Noun|Adjective|Adverb|Phrase|Particle|Giver|Recipient|Object)(?=[\s［[(（+＋]|\p{Script=Hiragana}|$)`
const patternBoundary = new RegExp(
  String.raw`\r?\n|(?<=[\p{L}\p{N})）])(?<!\([A-Za-z][A-Za-z ]+\)) *(?=${patternLabel})|(?<=］)(?=［[^］]+］(?:Verb|Adjective))`,
  "u",
)
const noteBoundary = new RegExp(
  String.raw`(?=\((?:\d+|\*+)\) +(?![\s+＋→￫]|${patternLabel}[^\n+＋]*[+＋]))`,
  "u",
)

export function splitStructure(structure: string) {
  const start = structure.search(noteBoundary)
  const patterns = (start < 0 ? structure : structure.slice(0, start))
    .split(patternBoundary)
    .map((pattern) => pattern.trim())
    .filter(Boolean)
  const notes =
    start < 0
      ? []
      : structure
          .slice(start)
          .split(noteBoundary)
          .map((note) => note.trim())
  return { patterns, notes }
}

const paragraphBoundary =
  /\r?\n|(?<=[.!?])(?=[A-Z](?:[a-z]|\s)|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])|(?<=[。！？])(?=[A-Z](?:[a-z]|\s))/u

export const paragraphs = (text: string) => text.trim().split(paragraphBoundary).filter(Boolean)

export function readingSpans(text: string, readings: GrammarReading[]) {
  const entries = readings
    .filter((entry) => entry.kanji && entry.reading)
    .sort((a, b) => b.kanji.length - a.kanji.length)
  const characters = Array.from(text)
  const spans: { start: number; end: number; kana: string; level: number }[] = []
  let offset = 0
  let index = 0
  while (index < characters.length) {
    const match = entries.find((entry) => text.startsWith(entry.kanji, offset))
    if (!match) {
      offset += characters[index++].length
      continue
    }
    const options = entries.filter((entry) => entry.kanji === match.kanji)
    const kana =
      options.find((entry) => entry.position === index)?.reading ??
      (options.every((entry) => entry.reading === match.reading) ? match.reading : undefined)
    const end = index + Array.from(match.kanji).length
    if (kana) spans.push({ start: index, end, kana, level: 0 })
    index = end
    offset += match.kanji.length
  }
  return spans
}

export const spelling = (text: string) => text.normalize("NFKC").replace(/[\s\p{P}]/gu, "")

export function matchesGrammar(
  point: { key: string; base_form?: string | null; structure?: string | null },
  search: string,
) {
  const needle = search.trim().normalize("NFKC").toLowerCase()
  return (
    !needle ||
    [point.key, point.base_form, point.structure].some((field) =>
      field?.normalize("NFKC").toLowerCase().includes(needle),
    )
  )
}
