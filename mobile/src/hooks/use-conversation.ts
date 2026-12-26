import { useAuth } from "@clerk/expo"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { requestRecordingPermissionsAsync } from "expo-audio"
import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { AppState } from "react-native"
import type { WebViewHandle } from "@/components/web-view"
import * as z from "zod"
import { useApi, useApiClient } from "@/hooks/use-api"
import { stopAudio } from "@/lib/audio"
import { assistantById, assistants } from "@/lib/conversation/assistants"
import { callScript, parseCallEvent, type CallCommand } from "@/lib/conversation/bridge"
import { CallSession } from "@/lib/conversation/call-session"
import { isRecoverableError } from "@/lib/conversation/errors"
import { usePreference } from "@/lib/preferences"

export const voiceKey = process.env.EXPO_PUBLIC_VAPI_PUBLIC_KEY ?? "41b8e3fe-53c2-4eb2-8d8c-fdb5675ec82a"

const assistantId = z.string()
const shown = z.boolean()

export function useAssistant() {
  const [id, setId] = usePreference("companion-assistant", assistantId, assistants[0].id)
  return [assistantById(id), setId] as const
}
export const useTranscriptShown = () => usePreference("companion-transcript", shown, true)

export function useConversationUsage(sessionId: string) {
  const { userId } = useAuth()
  const api = useApi()
  return useQuery({
    queryKey: ["companion-usage", userId, sessionId],
    queryFn: api.subscription.getUsageCount,
    enabled: !!userId,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    staleTime: 0,
    retry: false,
  })
}

function foreground() {
  if (AppState.currentState === "active") return Promise.resolve()
  return new Promise<void>((resolve) => {
    const subscription = AppState.addEventListener("change", (next) => {
      if (next !== "active") return
      subscription.remove()
      resolve()
    })
  })
}

async function microphone() {
  stopAudio()
  const permission = await requestRecordingPermissionsAsync()
  await foreground()
  return permission.granted ? ("granted" as const) : ("denied" as const)
}

export function useConversation(sessionId: string) {
  const { userId } = useAuth()
  const api = useApi()
  const client = useApiClient()
  const cache = useQueryClient()
  const web = useRef<WebViewHandle>(null)
  const loaded = useRef(false)
  const waiting = useRef<CallCommand | undefined>(undefined)
  const [page, setPage] = useState<"loading" | "ready" | "unavailable">("loading")
  const [version, setVersion] = useState(0)
  const [session] = useState(
    () =>
      new CallSession({
        sessionId,
        key: voiceKey,
        send: (command) => {
          if (loaded.current) web.current?.injectJavaScript(callScript(command))
          else waiting.current = command.type === "start" ? command : undefined
        },
        checkLimit: api.subscription.checkLimit,
        usage: api.subscription.getUsageCount,
        microphone,
        save: (call) => client.post("/api/companion-study/save", call),
        recoverable: isRecoverableError,
        onSaved: () => {
          void cache.invalidateQueries({ queryKey: ["companion-usage", userId] })
          void cache.invalidateQueries({ queryKey: ["dashboard", userId] })
        },
      }),
  )
  const state = useSyncExternalStore(session.subscribe, () => session.state)

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "background") session.leave()
    })
    return () => {
      subscription.remove()
      void session.end()
    }
  }, [session])

  function receive(data: string) {
    const event = parseCallEvent(data)
    if (!event) return
    if (event.type === "ready") {
      loaded.current = true
      setPage("ready")
      const command = waiting.current
      waiting.current = undefined
      if (command) web.current?.injectJavaScript(callScript(command))
    } else if (event.type === "unavailable") {
      setPage("unavailable")
      session.lost()
    } else session.handle(event)
  }
  function reload() {
    session.lost()
    loaded.current = false
    waiting.current = undefined
    setPage("loading")
    setVersion((value) => value + 1)
  }

  return { session, state, page, reload, bridge: { ref: web, version, receive, reload } }
}
