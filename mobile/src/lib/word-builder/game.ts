type Tile = { character: string }
type Word = { kanji: string }
export type Slots<T> = (T | null)[]

export const slotCount = 4
export const emptySlots = <T>(): Slots<T> => Array.from({ length: slotCount }, () => null)

export const clock = (seconds: number) =>
  Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0")

export const secondsLeft = (deadline: number, now: number) => Math.max(0, Math.ceil((deadline - now) / 1000))

export function placeTile<T>(slots: Slots<T>, tile: T): Slots<T> | undefined {
  const index = slots.indexOf(null)
  if (index < 0) return
  return slots.map((item, i) => (i === index ? tile : item))
}

export function checkWord<T extends Tile, W extends Word>(
  slots: Slots<T>,
  words: readonly W[],
  found: readonly W[],
  automatic: boolean,
) {
  const text = slots.map((tile) => tile?.character ?? "").join("")
  if (slots.filter(Boolean).length < 2) return
  const match = words.find((word) => word.kanji === text)
  if (automatic && !match && slots.includes(null)) return
  if (found.some((word) => word.kanji === text)) return { result: "repeated", text } as const
  return match ? ({ result: "correct", text, word: match } as const) : ({ result: "wrong", text } as const)
}
