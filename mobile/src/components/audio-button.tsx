import { useEffect, useRef, useState } from "react"
import { ActivityIndicator, View } from "react-native"
import { File, Paths } from "expo-file-system"
import { randomUUID } from "expo-crypto"
import { Square, Volume2 } from "lucide-react-native"
import * as z from "zod"
import { useApiClient } from "@/hooks/use-api"
import { useSubscription } from "@/hooks/use-plan"
import { playSound, speakJapanese } from "@/lib/audio"
import { siteUrl } from "@/lib/config"
import { usePreference } from "@/lib/preferences"
import { useTheme } from "@/lib/theme"
import { IconButton } from "./ui/button"
import { toast } from "./ui/toast"

const enabled = z.boolean()

export function useNaturalVoice() {
  const { hasActiveSubscription } = useSubscription()
  const [value, set] = usePreference("openai-voice", enabled, false)
  return { available: hasActiveSubscription, enabled: hasActiveSubscription && value, set }
}

export function AudioButton({
  text,
  audioPath,
  size = 24,
  color,
}: {
  text: string
  audioPath?: string | null
  size?: number
  color?: string
}) {
  const theme = useTheme()
  const client = useApiClient()
  const voice = useNaturalVoice()
  const [status, setStatus] = useState<"idle" | "loading" | "playing">("idle")
  const stop = useRef<(() => void) | undefined>(undefined)
  const request = useRef<AbortController | undefined>(undefined)
  const natural = voice.enabled && !audioPath?.trim() && text.length <= 100

  function cancel() {
    request.current?.abort()
    request.current = undefined
    stop.current?.()
    stop.current = undefined
    setStatus("idle")
  }
  useEffect(
    () => () => {
      request.current?.abort()
      stop.current?.()
    },
    [text, audioPath],
  )

  const events = { onPlaying: () => setStatus("playing"), onEnd: () => setStatus("idle") }
  function speak() {
    setStatus("playing")
    stop.current = speakJapanese(text, {
      ...events,
      onError: () => toast("Audio unavailable. Check your Japanese speech settings.", { error: true }),
    })
  }

  async function play() {
    if (status !== "idle") return cancel()
    if (audioPath?.trim()) {
      setStatus("loading")
      const uri = /^https?:/.test(audioPath) ? audioPath : siteUrl + "/" + audioPath.replace(/^\/+/, "")
      stop.current = playSound({ uri }, { ...events, onError: speak })
      return
    }
    if (!natural) return speak()
    setStatus("loading")
    const abort = new AbortController()
    request.current = abort
    const timer = setTimeout(() => abort.abort(), 8000)
    try {
      const response = await client.stream("/api/pronunciation", {
        body: JSON.stringify({ text }),
        signal: abort.signal,
      })
      if (!response.ok) throw new Error("Voice unavailable")
      const file = new File(Paths.cache, "voice-" + randomUUID() + ".wav")
      file.write(new Uint8Array(await response.arrayBuffer()))
      if (request.current !== abort) return file.delete()
      const clean = () => {
        if (file.exists) file.delete()
      }
      stop.current = playSound(
        { uri: file.uri },
        {
          onPlaying: events.onPlaying,
          onEnd: () => {
            clean()
            events.onEnd()
          },
          onError: () => {
            clean()
            speak()
          },
        },
      )
    } catch {
      if (request.current === abort) speak()
    } finally {
      clearTimeout(timer)
    }
  }

  if (status === "loading")
    return (
      <View style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={color ?? theme.primary} accessibilityLabel="Loading audio" />
      </View>
    )
  return (
    <IconButton
      icon={status === "playing" ? Square : Volume2}
      label={status === "playing" ? "Stop audio" : "Play audio"}
      size={status === "playing" ? size - 6 : size}
      color={color}
      disabled={!text && !audioPath}
      onPress={() => void play()}
    />
  )
}
