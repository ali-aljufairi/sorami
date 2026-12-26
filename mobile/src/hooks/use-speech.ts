import { useEffect, useEffectEvent, useRef, useState } from "react"
import { AppState } from "react-native"
import { requestRecordingPermissionsAsync } from "expo-audio"
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake"
import { useQueryClient } from "@tanstack/react-query"
import { useApiClient } from "@/hooks/use-api"
import type { ApiClient } from "@/lib/api-client"
import { stopAudio } from "@/lib/audio"
import { maxSeconds, transcriptError } from "@/lib/speech/audio"
import { deleteFile, startRecorder, uploadable, type Clip, type Recorder } from "@/lib/speech/recorder"
import { stopStudySound } from "@/lib/study-sounds"

type Phase = "idle" | "opening" | "recording" | "transcribing" | "reviewing" | "saving" | "done"
type Scene = { imageUrl: string; model?: string }
type Session = {
  session_id: string
  transcription: string
  analysis: string
  image_url: string
  recording_duration_seconds: number
  model_used: string
}

export const levelCount = 32
class SpeechError extends Error {}
const noSpeech = "No speech detected. Try speaking closer to the microphone."

async function transcribe(client: ApiClient, clip: Clip, signal: AbortSignal) {
  const body = new FormData()
  body.append("file", uploadable(clip), "recording.wav")
  const response = await client.stream("/api/transcribe", { body, signal })
  const result: { text?: string; error?: string; code?: string } = await response.json()
  if (!response.ok || result.error) throw new SpeechError(transcriptError(result.code))
  const text = result.text?.trim()
  if (!text) throw new SpeechError(noSpeech)
  return text
}

export function useSpeechStudy(sessionId: string) {
  const client = useApiClient()
  const cache = useQueryClient()
  const [phase, setPhase] = useState<Phase>("idle")
  const [transcription, setTranscription] = useState("")
  const [analysis, setAnalysis] = useState<string | null>(null)
  const [image, setImage] = useState<string | null>(null)
  const [includeImage, setIncludeImage] = useState(true)
  const [seconds, setSeconds] = useState(0)
  const [levels, setLevels] = useState<number[]>([])
  const [clip, setClip] = useState<Clip>()
  const [error, setError] = useState("")
  const [blocked, setBlocked] = useState(false)
  const [unsaved, setUnsaved] = useState<Session>()
  const recorder = useRef<Recorder | undefined>(undefined)
  const current = useRef<Clip | undefined>(undefined)
  const pending = useRef<AbortController | undefined>(undefined)
  const heardSound = useRef(false)

  useEffect(
    () => () => {
      pending.current?.abort()
      recorder.current?.cancel()
      recorder.current = undefined
      if (current.current) stopAudio()
      deleteFile(current.current?.file)
      current.current = undefined
    },
    [],
  )

  useEffect(() => {
    if (phase !== "recording") return
    const tag = "speech-recording"
    void activateKeepAwakeAsync(tag).catch(() => {})
    return () => void deactivateKeepAwake(tag).catch(() => {})
  }, [phase])

  async function start() {
    if (recorder.current || pending.current) return
    const request = new AbortController()
    pending.current = request
    setPhase("opening")
    setError("")
    setBlocked(false)
    stopAudio()
    stopStudySound()
    try {
      const permission = await requestRecordingPermissionsAsync()
      if (request.signal.aborted) return
      if (!permission.granted) {
        setBlocked(!permission.canAskAgain)
        throw new SpeechError("Allow microphone access for Sorami, then try again.")
      }
      setLevels([])
      heardSound.current = false
      const next = await startRecorder((level) => {
        if (level > 0) heardSound.current = true
        setLevels((previous) => [...previous.slice(1 - levelCount), level])
      })
      if (request.signal.aborted) return next.cancel()
      recorder.current = next
      deleteFile(current.current?.file)
      current.current = undefined
      setClip(undefined)
      setSeconds(0)
      setTranscription("")
      setAnalysis(null)
      setImage(null)
      setUnsaved(undefined)
      setPhase("recording")
    } catch (cause) {
      if (request.signal.aborted) return
      setError(
        cause instanceof SpeechError
          ? cause.message
          : "Couldn’t start recording. Close other apps using your microphone and try again.",
      )
      setPhase(current.current ? "done" : "idle")
    } finally {
      pending.current = undefined
    }
  }

  async function save(session: Session) {
    setPhase("saving")
    try {
      await client.post("/api/speech-study/save", session)
      setUnsaved(undefined)
      void cache.invalidateQueries({ queryKey: ["dashboard"] })
    } catch {
      setUnsaved(session)
      setError("Couldn’t save this session. You can still review your results here.")
    }
  }

  async function review(source: Clip, signal: AbortSignal) {
    if (!heardSound.current) throw new SpeechError(noSpeech)
    const text = await transcribe(client, source, signal)
    if (signal.aborted) return
    setTranscription(text)
    setPhase("reviewing")
    const [feedback, scene] = await Promise.all([
      client
        .post<{ analysis: string }>("/api/analyze-speech", { transcript: text }, { signal })
        .then((data) => data.analysis.trim())
        .catch(() => "")
        .then((value) => {
          if (!signal.aborted) setAnalysis(value)
          return value
        }),
      includeImage
        ? client
            .post<Scene>("/api/generate-image", { text }, { signal })
            .catch(() => undefined)
            .then((value) => {
              if (!signal.aborted) setImage(value?.imageUrl ?? "")
              return value
            })
        : undefined,
    ])
    if (signal.aborted) return
    await save({
      session_id: sessionId,
      transcription: text,
      analysis: feedback,
      image_url: scene?.imageUrl ?? "",
      recording_duration_seconds: source.duration,
      model_used: scene?.model ?? "",
    })
  }

  async function run(task: (signal: AbortSignal) => Promise<void>) {
    if (pending.current) return
    const request = new AbortController()
    pending.current = request
    setError("")
    try {
      await task(request.signal)
    } catch (cause) {
      if (request.signal.aborted) return
      setError(
        !current.current
          ? "Couldn’t capture audio. Please record again."
          : cause instanceof SpeechError
            ? cause.message
            : "Couldn’t transcribe your recording. Check your connection and try again.",
      )
    } finally {
      pending.current = undefined
      if (!request.signal.aborted) setPhase(current.current ? "done" : "idle")
    }
  }

  async function finishRecording(signal: AbortSignal) {
    const active = recorder.current
    if (!active) return
    recorder.current = undefined
    const recorded = await active.stop()
    if (signal.aborted) return deleteFile(recorded.file)
    current.current = recorded
    setClip(recorded)
    setSeconds(recorded.duration)
  }

  const stop = () =>
    run(async (signal) => {
      setPhase("transcribing")
      await finishRecording(signal)
      if (current.current && !signal.aborted) await review(current.current, signal)
    })

  const interrupt = () =>
    run(async (signal) => {
      if (!recorder.current) return
      await finishRecording(signal)
      if (!signal.aborted) setError("Recording stopped. You can transcribe it or record again.")
    })

  const tick = useEffectEvent(() => {
    const active = recorder.current
    if (!active) return
    const elapsed = Math.floor((Date.now() - active.startedAt) / 1000)
    setSeconds(elapsed)
    if (elapsed >= maxSeconds) void stop()
    else if (active.silentFor() > 4000) void interrupt()
  })
  const leave = useEffectEvent(() => {
    if (recorder.current) void interrupt()
  })
  useEffect(() => {
    if (phase !== "recording") return
    const timer = setInterval(() => tick(), 250)
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") leave()
    })
    return () => {
      clearInterval(timer)
      subscription.remove()
    }
  }, [phase])

  return {
    phase,
    transcription,
    analysis,
    image,
    includeImage,
    setIncludeImage,
    seconds,
    levels,
    clip,
    error,
    blocked,
    unsaved: !!unsaved,
    start,
    stop,
    retrySave: () => {
      if (unsaved) void run(() => save(unsaved))
    },
  }
}
