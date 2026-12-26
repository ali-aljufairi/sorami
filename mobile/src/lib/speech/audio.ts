export const sampleRate = 16_000
export const maxSeconds = 13 * 60
export const wavHeaderSize = 44

export function audioLevel(samples: Int16Array) {
  if (!samples.length) return 0
  let sum = 0
  for (const sample of samples) sum += (sample / 32768) ** 2
  const decibels = 10 * Math.log10(sum / samples.length)
  return Math.min(1, Math.max(0, (decibels + 55) / 45))
}

export function transcriptError(code?: string) {
  if (code === "FILE_TOO_LARGE") return "Try a shorter recording under 25 MB."
  if (code === "AUTH_REQUIRED") return "Sign in again to transcribe your recording."
  return "Couldn’t transcribe your recording. Try again in a moment."
}
