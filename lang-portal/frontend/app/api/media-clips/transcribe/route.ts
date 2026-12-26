import { linkToken, transcriptionFail as fail, transcriptionPermit } from "@/lib/server/media-clips"
import { readBody } from "@/lib/server/request-body"

const sampleRate = 16000
const bytesPerSecond = sampleRate * 2
const headers = { "Cache-Control": "private, no-store" }

// Raw s16le has no file metadata, alternate streams or unbounded compressed duration.
function wav(pcm: Buffer) {
  const h = Buffer.alloc(44)
  h.write("RIFF", 0)
  h.writeUInt32LE(36 + pcm.length, 4)
  h.write("WAVEfmt ", 8)
  h.writeUInt32LE(16, 16)
  h.writeUInt16LE(1, 20)
  h.writeUInt16LE(1, 22)
  h.writeUInt32LE(sampleRate, 24)
  h.writeUInt32LE(bytesPerSecond, 28)
  h.writeUInt16LE(2, 32)
  h.writeUInt16LE(16, 34)
  h.write("data", 36)
  h.writeUInt32LE(pcm.length, 40)
  return new Blob([new Uint8Array(h), new Uint8Array(pcm)], { type: "audio/wav" })
}

async function recognize(request: Request, key: string, audio: Blob, model: string) {
  const data = new FormData()
  data.append("file", audio, "audio.wav")
  data.append("model", model)
  data.append("language", "ja")
  data.append("temperature", "0")
  data.append("response_format", "verbose_json")
  const response = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: "Bearer " + key },
    body: data,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.any([request.signal, AbortSignal.timeout(45000)]),
  })
  if (!response.ok) return fail(response.status === 429 ? 429 : 502)
  const { segments } = await response.json()
  return Array.isArray(segments) && segments.length <= 128 ? segments : fail(502)
}

// The second transcript only backs the check step, so nearby speech is welcome.
function heardNearby(
  segments: { start?: number; end?: number; text?: string }[],
  start: number,
  end: number,
) {
  return segments
    .filter(
      (other) => Number(other?.start) < end && Number(other?.end) > start && typeof other.text === "string",
    )
    .map((other) => other.text?.trim())
    .join(" ")
    .slice(0, 600)
}

async function transcribe(request: Request, checkOnly: boolean) {
  const token = linkToken(request)
  if (typeof token === "number") return fail(token)
  const key = process.env.GROQ_API_KEY
  if (!key) return fail(503)
  let audio: Buffer | undefined
  if (!checkOnly) {
    if (request.headers.get("content-type") !== "application/octet-stream") return fail(415)
    const body = await readBody(request, bytesPerSecond * 30)
    if (body instanceof Response) return fail(body.status)
    if (!body || body.length < bytesPerSecond || body.length % 2) return fail(400)
    audio = body
  }
  try {
    const refused = await transcriptionPermit(request, token, checkOnly)
    if (refused) return refused
    if (!audio) return new Response(null, { status: 204, headers })
    const recording = wav(audio)
    const [segments, second] = await Promise.all([
      recognize(request, key, recording, "whisper-large-v3"),
      recognize(request, key, recording, "whisper-large-v3-turbo"),
    ])
    if (segments instanceof Response) return segments
    if (second instanceof Response) return second
    const duration = audio.length / bytesPerSecond
    const lines = []
    for (const segment of segments) {
      const { start, end, text, no_speech_prob, avg_logprob, compression_ratio } = segment ?? {}
      if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        start < 0 ||
        start >= end ||
        end > duration + 0.1 ||
        typeof text !== "string" ||
        !text.trim() ||
        text.length > 300 ||
        no_speech_prob > 0.9 ||
        (no_speech_prob > 0.6 && !(avg_logprob >= -0.7)) ||
        avg_logprob < -1 ||
        compression_ratio > 2.4
      )
        continue
      lines.push({
        start_ms: Math.round(start * 1000),
        end_ms: Math.round(Math.min(end, duration) * 1000),
        text: text.trim(),
        alternative: heardNearby(second, start, end),
      })
    }
    return Response.json({ segments: lines }, { headers })
  } catch {
    return fail(503)
  }
}

export function HEAD(request: Request) {
  return transcribe(request, true)
}
export function POST(request: Request) {
  return transcribe(request, false)
}
