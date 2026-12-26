import type { Kanji, Word } from "@/types/api"
import { formatVerbGloss } from "../verb-gloss"

export type LibraryWord = Omit<Word, "kanji" | "jlpt"> & { kanji?: string | null; jlpt?: number | null }
export type LibraryKanji = Pick<Kanji, "id" | "character" | "audio_path"> & {
  group_ids: number[]
  meanings?: string[] | string | null
  heisig_en?: string | null
  onyomi?: string | null
  kunyomi?: string | null
  frequency?: number | null
  stroke_count?: number | null
  strokes_svg?: string | null
  jlpt?: number | null
}
export type Entry = { kind: "word"; item: LibraryWord } | { kind: "kanji"; item: LibraryKanji }
export type EntryRef = { kind: Entry["kind"]; item: { id: number } }
export type EntryPage = { page: number; items: Entry[]; total: number; totalPages: number }

export function entryTerm(entry: Entry) {
  if (entry.kind === "kanji") return entry.item.character
  return entry.item.kanji || entry.item.japanese || entry.item.kana || entry.item.romaji
}

export function entryPart(entry: Entry) {
  return entry.kind === "word" ? entry.item.part_of_speech || entry.item.parts?.type : undefined
}

export function entryMeaning(entry: Entry) {
  if (entry.kind === "word")
    return entryPart(entry) === "verb" ? formatVerbGloss(entry.item.english) : entry.item.english
  const { meanings, heisig_en } = entry.item
  return (Array.isArray(meanings) ? meanings.join(", ") : meanings) || heisig_en || ""
}

export const entryKey = (entry: Entry) => entry.kind + "-" + entry.item.id
export const entryAudioText = (entry: Entry) => (entry.kind === "word" && entry.item.kana) || entryTerm(entry)

export function uniqueEntries(pages: EntryPage[]) {
  const entries = new Map<string, Entry>()
  for (const page of pages) for (const entry of page.items) entries.set(entryKey(entry), entry)
  return [...entries.values()]
}

export function changeMembership(entry: Entry, target: EntryRef, groupId: number, member: boolean): Entry {
  if (entry.kind !== target.kind || entry.item.id !== target.item.id) return entry
  const groups = (entry.item.group_ids ?? []).filter((id) => id !== groupId)
  const group_ids = member ? [...groups, groupId] : groups
  return entry.kind === "word"
    ? { kind: "word", item: { ...entry.item, group_ids } }
    : { kind: "kanji", item: { ...entry.item, group_ids } }
}

export const groupCounts = (group: { word_count: number; kanji_count: number }) => [
  group.word_count + (group.word_count === 1 ? " word" : " words"),
  group.kanji_count + " kanji",
]
