export type Span = { text: string; bold?: true; italic?: true; code?: true; strike?: true; href?: string }
export type Block =
  | { type: "heading"; level: number; spans: Span[] }
  | { type: "paragraph"; spans: Span[] }
  | { type: "list"; start?: number; items: Block[][] }
  | { type: "quote"; blocks: Block[] }
  | { type: "code"; text: string }
  | { type: "table"; header: Span[][]; rows: Span[][][] }
  | { type: "rule" }

type Style = Omit<Span, "text">

const punctuation = /[!-/:-@[-`{-~]/
const word = /[\p{L}\p{N}_]/u
const entities: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": "\u00a0",
}
const markers: [string, Style][] = [
  ["***", { bold: true, italic: true }],
  ["**", { bold: true }],
  ["__", { bold: true }],
  ["~~", { strike: true }],
  ["*", { italic: true }],
  ["_", { italic: true }],
]

function closing(text: string, from: number, marker: string) {
  const char = marker[0]
  for (let i = from; i < text.length; i++) {
    if (text[i] === "\\") i++
    else if (text[i] === "`") {
      const end = text.indexOf("`", i + 1)
      if (end > 0) i = end
    } else if (text[i] === char) {
      let run = 1
      while (text[i + run] === char) run++
      const usable = run === marker.length || (marker.length > 1 && run > marker.length)
      const inside = char === "_" && word.test(text[i + run] ?? " ")
      if (i > from && usable && !inside && !/\s/.test(text[i - 1])) return i + run - marker.length
      i += run - 1
    }
  }
  return -1
}

export function parseInline(text: string, style: Style = {}): Span[] {
  const spans: Span[] = []
  let plain = ""
  const flush = () => {
    if (plain) spans.push({ text: plain, ...style })
    plain = ""
  }
  let i = 0
  scan: while (i < text.length) {
    const rest = text.slice(i, i + 2100)
    if (text[i] === "\\" && punctuation.test(text[i + 1] ?? "")) {
      plain += text[i + 1]
      i += 2
      continue
    }
    if (text[i] === "`") {
      const ticks = /^`+/.exec(rest)![0]
      const end = text.indexOf(ticks, i + ticks.length)
      if (end > 0) {
        flush()
        spans.push({ text: text.slice(i + ticks.length, end).trim(), ...style, code: true })
        i = end + ticks.length
        continue
      }
      plain += ticks
      i += ticks.length
      continue
    }
    const link = /^(!?)\[((?:\\.|[^\]\\])*)\]\(\s*<?([^\s)>]*)>?(?:\s+"[^"]*")?\s*\)/.exec(rest)
    if (link) {
      flush()
      const target = !link[1] && /^https?:\/\//i.test(link[3]) ? { href: link[3] } : {}
      spans.push(...parseInline(link[2], { ...style, ...target }))
      i += link[0].length
      continue
    }
    const url =
      !style.href && !word.test(text[i - 1] ?? " ") && /^<?(https?:\/\/[^\s<>「」、。（）]+)>?/i.exec(rest)
    if (url) {
      flush()
      const href = url[1].replace(/[.,;:!?*_)]+$/, "")
      spans.push({ text: href, ...style, href })
      i += url[0].startsWith("<") ? url[0].length : href.length
      continue
    }
    const breaking = /^<br\s*\/?>/i.exec(rest)
    if (breaking) {
      plain += "\n"
      i += breaking[0].length
      continue
    }
    const entity = text[i] === "&" && /^&(?:amp|lt|gt|quot|#39|nbsp);/.exec(rest)
    if (entity) {
      plain += entities[entity[0]]
      i += entity[0].length
      continue
    }
    for (const [marker, change] of markers) {
      if (!rest.startsWith(marker)) continue
      const from = i + marker.length
      const opens = !/\s/.test(text[from] ?? " ") && !(marker[0] === "_" && word.test(text[i - 1] ?? " "))
      const end = opens ? closing(text, from, marker) : -1
      if (end < 0) continue
      flush()
      spans.push(...parseInline(text.slice(from, end), { ...style, ...change }))
      i = end + marker.length
      continue scan
    }
    const run = /^([*_~])\1*/.exec(rest)?.[0] ?? text[i]
    plain += run
    i += run.length
  }
  flush()
  return spans
}

const fence = /^ {0,3}(`{3,}|~{3,})/
const heading = /^ {0,3}(#{1,6})\s+(.*?)\s*#*\s*$/
const rule = /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/
const bullet = /^(\s*)([-*+•]|\d{1,9}[.)])\s+(.*)$/
const divider = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/

function cells(line: string) {
  const inner = line
    .trim()
    .replace(/^\|/, "")
    .replace(/(^|[^\\])\|$/, "$1")
  return inner.split(/(?<!\\)\|/).map((cell) => parseInline(cell.trim()))
}

const indentOf = (line: string) => /^\s*/.exec(line)![0].length
const tableAt = (lines: string[], i: number) =>
  lines[i].includes("|") && (lines[i + 1] ?? "").includes("-") && divider.test(lines[i + 1] ?? "")

export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n")
  const blocks: Block[] = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim()) {
      i++
      continue
    }
    const open = fence.exec(line)
    if (open) {
      const body: string[] = []
      i++
      while (i < lines.length && !lines[i].trim().startsWith(open[1])) body.push(lines[i++])
      i++
      blocks.push({ type: "code", text: body.join("\n") })
      continue
    }
    const title = heading.exec(line)
    if (title) {
      blocks.push({ type: "heading", level: title[1].length, spans: parseInline(title[2]) })
      i++
      continue
    }
    if (rule.test(line)) {
      blocks.push({ type: "rule" })
      i++
      continue
    }
    if (/^ {0,3}>/.test(line)) {
      const body: string[] = []
      while (i < lines.length && /^ {0,3}>/.test(lines[i])) body.push(lines[i++].replace(/^ {0,3}> ?/, ""))
      blocks.push({ type: "quote", blocks: parseMarkdown(body.join("\n")) })
      continue
    }
    if (tableAt(lines, i)) {
      const header = cells(line)
      const rows: Span[][][] = []
      i += 2
      while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
        const row = cells(lines[i++])
        rows.push(header.map((_, column) => row[column] ?? []))
      }
      blocks.push({ type: "table", header, rows })
      continue
    }
    if (bullet.test(line)) {
      const result = readList(lines, i)
      blocks.push(result.list)
      i = result.next
      continue
    }
    const body = [line.trim()]
    i++
    while (
      i < lines.length &&
      lines[i].trim() &&
      ![fence, heading, rule, bullet].some((pattern) => pattern.test(lines[i])) &&
      !/^ {0,3}>/.test(lines[i]) &&
      !tableAt(lines, i)
    )
      body.push(lines[i++].trim())
    blocks.push({ type: "paragraph", spans: parseInline(body.join("\n").replace(/\\\n/g, "\n")) })
  }
  return blocks
}

function readList(lines: string[], at: number) {
  const first = bullet.exec(lines[at])!
  const base = indentOf(lines[at])
  const ordered = /\d/.test(first[2])
  const items: Block[][] = []
  let i = at
  while (i < lines.length) {
    const match = bullet.exec(lines[i])
    if (
      !match ||
      indentOf(lines[i]) > base + 1 ||
      indentOf(lines[i]) < base ||
      /\d/.test(match[2]) !== ordered
    )
      break
    if (rule.test(lines[i])) break
    const body = [match[3]]
    i++
    while (i < lines.length) {
      if (lines[i].trim() && indentOf(lines[i]) >= base + 2)
        body.push(lines[i++].slice(Math.min(base + 2, 4)))
      else if (!lines[i].trim() && lines[i + 1]?.trim() && indentOf(lines[i + 1]) >= base + 2)
        body.push(lines[i++])
      else if (lines[i].trim() && !startsBlock(lines[i])) body.push(lines[i++])
      else break
    }
    items.push(parseMarkdown(body.join("\n")))
    let next = i
    while (next < lines.length && !lines[next].trim()) next++
    if (next < lines.length && bullet.test(lines[next])) i = next
  }
  const list: Block = { type: "list", items, ...(ordered ? { start: Number.parseInt(first[2], 10) } : {}) }
  return { list, next: i }
}

const startsBlock = (line: string) =>
  [fence, heading, rule, bullet].some((pattern) => pattern.test(line)) || /^ {0,3}>/.test(line)

export const plainText = (spans: Span[]) => spans.map((span) => span.text).join("")

const japanese = /([々-〇぀-ヿ㐀-鿿豈-﫿ｦ-ﾟ「」『』、。！？（）・～ー]+)/

export function splitJapanese(text: string) {
  return text
    .split(japanese)
    .map((part, index) => ({ text: part, ja: index % 2 === 1 }))
    .filter((part) => part.text)
}
