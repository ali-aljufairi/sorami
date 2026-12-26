import { useEffect, useRef, useState } from "react"
import { AppState, View } from "react-native"
import { RecordingPresets, requestRecordingPermissionsAsync, useAudioRecorder } from "expo-audio"
import { File } from "expo-file-system"
import { Mic, Play, Square } from "lucide-react-native"
import { Button, Text } from "@/components/ui"
import { playSound, setRecordingMode, stopAudio } from "@/lib/audio"

const limit = 30_000

function discard(uri: string | undefined) {
  if (!uri) return
  try {
    const file = new File(uri)
    if (file.exists) file.delete()
  } catch {
    return
  }
}

export function ShadowRecording() {
  const [phase, setPhase] = useState<"idle" | "opening" | "recording">("idle")
  const [uri, setUri] = useState<string>()
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState("")
  const mounted = useRef(true)
  const file = useRef<string>(undefined)
  const active = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const stopPlayback = useRef<() => void>(undefined)
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY, (status) => {
    if (!mounted.current || !active.current || !status.hasError) return
    release()
    setPhase("idle")
    setError("Recording stopped unexpectedly. Try again.")
  })

  function release() {
    active.current = false
    clearTimeout(timer.current)
    void setRecordingMode(false).catch(() => {})
  }

  async function stop() {
    if (!active.current) return
    active.current = false
    clearTimeout(timer.current)
    try {
      await recorder.stop()
      file.current = recorder.uri ?? file.current
      release()
      if (!mounted.current) return
      if (!file.current) throw new Error("No recording")
      setUri(file.current)
    } catch {
      release()
      if (mounted.current) setError("No audio captured. Try again.")
    }
    if (mounted.current) setPhase("idle")
  }

  const latestStop = useRef(stop)
  useEffect(() => {
    latestStop.current = stop
  })
  useEffect(() => {
    mounted.current = true
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") void latestStop.current()
    })
    return () => {
      mounted.current = false
      subscription.remove()
      clearTimeout(timer.current)
      stopPlayback.current?.()
      if (active.current) void setRecordingMode(false).catch(() => {})
      active.current = false
      discard(file.current)
    }
  }, [])

  async function record() {
    if (phase !== "idle") return
    stopAudio()
    setError("")
    setUri(undefined)
    discard(file.current)
    file.current = undefined
    setPhase("opening")
    try {
      const { granted } = await requestRecordingPermissionsAsync()
      if (!mounted.current) return
      if (!granted) {
        setPhase("idle")
        setError("Allow microphone access in your phone’s settings to record.")
        return
      }
      await setRecordingMode(true)
      if (!mounted.current) return void setRecordingMode(false).catch(() => {})
      await recorder.prepareToRecordAsync()
      if (!mounted.current) {
        release()
        return discard(recorder.uri ?? undefined)
      }
      file.current = recorder.uri ?? undefined
      active.current = true
      recorder.record()
      timer.current = setTimeout(() => void latestStop.current(), limit)
      setPhase("recording")
    } catch {
      if (!mounted.current) return
      release()
      setPhase("idle")
      setError("Couldn’t start recording. Check your microphone permission.")
    }
  }

  function play() {
    if (playing) return stopPlayback.current?.()
    if (!uri) return
    setPlaying(true)
    const end = () => {
      if (mounted.current) setPlaying(false)
    }
    stopPlayback.current = playSound(
      { uri },
      {
        onEnd: end,
        onError: () => {
          end()
          if (mounted.current) setError("Couldn’t play your recording. Record it again.")
        },
      },
    )
  }

  return (
    <View style={{ gap: 10, paddingBottom: 12 }}>
      <Text size="sm" tone="mutedForeground">
        Recordings stay on this device. Up to 30 seconds.
      </Text>
      <View style={{ flexDirection: "row", gap: 10 }}>
        {phase === "recording" ? (
          <Button
            title="Stop recording"
            icon={Square}
            variant="outline"
            style={{ flex: 1 }}
            onPress={() => void stop()}
          />
        ) : (
          <Button
            title={uri ? "Record again" : "Record my voice"}
            icon={Mic}
            variant="outline"
            loading={phase === "opening"}
            style={{ flex: 1 }}
            onPress={() => void record()}
          />
        )}
        {uri && phase === "idle" && (
          <Button
            title={playing ? "Stop" : "Play recording"}
            variant="outline"
            icon={playing ? Square : Play}
            style={{ flex: 1 }}
            onPress={play}
          />
        )}
      </View>
      {!!error && (
        <Text tone="destructive" accessibilityRole="alert">
          {error}
        </Text>
      )}
    </View>
  )
}
