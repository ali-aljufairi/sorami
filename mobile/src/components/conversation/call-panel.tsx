import { useEffect, useState, useSyncExternalStore } from "react"
import { View } from "react-native"
import { useReducedMotion } from "react-native-reanimated"
import { Mochi } from "@/components/mochi"
import { Text } from "@/components/ui"
import { maxReconnects, type CallSession, type CallState } from "@/lib/conversation/call-session"
import { gutter, useTheme } from "@/lib/theme"

const bars = [0.25, 0.6, 0.36, 1, 0.62, 0.85, 0.3]
export const callClock = (seconds: number) =>
  Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0")

function Duration({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(interval)
  }, [])
  const time = callClock(Math.max(0, Math.floor((now - startedAt) / 1000)))
  return (
    <Text
      weight="medium"
      accessibilityRole="timer"
      accessibilityLabel={"Call time " + time}
      style={{ color: "#ffffff" }}
    >
      {time}
    </Text>
  )
}

function Levels({
  session,
  speaking,
  reverse,
}: {
  session: CallSession
  speaking: boolean
  reverse?: boolean
}) {
  const theme = useTheme()
  const reduced = useReducedMotion()
  const level = useSyncExternalStore(session.subscribe, () => session.level)
  return (
    <View
      style={{
        flex: 1,
        height: 48,
        maxWidth: 140,
        flexDirection: reverse ? "row-reverse" : "row",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      {bars.map((scale) => (
        <View
          key={scale}
          style={{
            width: 5,
            height: `${8 + 92 * scale * (reduced ? 0.3 : level)}%`,
            backgroundColor: speaking ? theme.sun : theme.ice,
          }}
        />
      ))}
    </View>
  )
}

function statusText({ status, attempts, muted }: CallState) {
  if (status === "finishing" || status === "ended") return "Saving your conversation…"
  if (attempts) return `Reconnecting… ${attempts} of ${maxReconnects}`
  if (status === "connecting") return "Connecting…"
  if (status === "speaking") return "Your partner is speaking"
  if (muted) return "Microphone muted"
  return status === "listening" ? "Listening to you" : "Connected"
}

export function CallPanel({
  name,
  session,
  state,
}: {
  name: string
  session: CallSession
  state: CallState
}) {
  const theme = useTheme()
  const speaking = state.status === "speaking"
  const idle = state.status === "connecting" || state.status === "finishing"
  return (
    <View style={{ backgroundColor: theme.blue, paddingHorizontal: gutter, paddingVertical: 14, gap: 8 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
        <Text weight="semibold" style={{ color: "#ffffff", flexShrink: 1 }}>
          {name}
        </Text>
        {state.startedAt !== null && !idle && <Duration startedAt={state.startedAt} />}
      </View>
      <View
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 14 }}
      >
        <Levels session={session} speaking={speaking} />
        <Mochi pose={idle ? "think" : speaking ? "hello" : "cheer"} width={100} />
        <Levels session={session} speaking={speaking} reverse />
      </View>
      <Text size="lg" weight="semibold" center accessibilityLiveRegion="polite" style={{ color: "#ffffff" }}>
        {statusText(state)}
      </Text>
    </View>
  )
}
