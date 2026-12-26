type LessonWord = readonly [string, string, string, string, string]

export function lessonOptions(words: readonly LessonWord[], step: number) {
  const offsets = [1, 3, 0]
  return offsets.map((_, index) => words[(step + offsets[(index + 2 * step) % 3]) % words.length][2])
}
