export type HighlightRange = [start: number, end: number]
export const maxHighlights = 100

const blanks = /[[［]\s*([0-9０-９]+)\s*[\]］]/gu

export function passageKey(text: string) {
  let hash = 2166136261
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619)
  return "highlights-" + text.length + "-" + (hash >>> 0).toString(36)
}

export function targetBlank(text: string, stem: string) {
  const numbers = new Set(Array.from(stem.normalize("NFKC").matchAll(blanks), (match) => match[1]))
  const matching = Array.from(text.matchAll(blanks)).filter((match) =>
    numbers.has(match[1].normalize("NFKC")),
  )
  if (matching.length !== 1) return
  const [match] = matching
  const number = match[1].normalize("NFKC")
  return {
    number,
    start: match.index,
    end: match.index + match[0].length,
    only: stem.normalize("NFKC").replace(/\s/g, "") === "[" + number + "]",
  }
}

export function passageLines(text: string) {
  let start = 0
  return text.split("\n").map((line) => {
    const row = { text: line, start }
    start += line.length + 1
    return row
  })
}

export function passageSentences(text: string) {
  return Array.from(text.matchAll(/[^。！？!?\n]*[。！？!?]+[」』）)]*|[^。！？!?\n]+/g))
    .filter((match) => match[0].trim())
    .map((match) => ({ text: match[0].trim(), range: trimmed(match[0], match.index) }))
}

function trimmed(text: string, offset: number): HighlightRange {
  const start = offset + text.length - text.trimStart().length
  return [start, start + text.trim().length]
}

export const overlaps = (ranges: readonly HighlightRange[], start: number, end: number) =>
  ranges.some(([from, to]) => from < end && to > start)

export function toggleHighlight(ranges: HighlightRange[], range: HighlightRange) {
  const kept = ranges.filter(([start, end]) => start >= range[1] || end <= range[0])
  if (kept.length < ranges.length) return kept
  return ranges.length < maxHighlights ? [...ranges, range] : undefined
}
