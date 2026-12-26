import { useEffect, useSyncExternalStore } from "react"
import { AccessibilityInfo, Pressable } from "react-native"
import Animated, { FadeInDown, FadeOutDown, ReduceMotion } from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { CircleAlert } from "lucide-react-native"
import { radius, useTheme } from "@/lib/theme"
import { Text } from "./text"

type Toast = { id: number; text: string; error?: boolean }
let current: Toast | undefined
let counter = 0
const listeners = new Set<() => void>()

function publish(value?: Toast) {
  current = value
  for (const update of listeners) update()
}

export function toast(text: string, options?: { error?: boolean }) {
  publish({ id: ++counter, text, error: options?.error })
  AccessibilityInfo.announceForAccessibility(text)
}

export function ToastHost() {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const value = useSyncExternalStore(
    (update) => {
      listeners.add(update)
      return () => {
        listeners.delete(update)
      }
    },
    () => current,
  )
  useEffect(() => {
    if (!value) return
    const timer = setTimeout(() => publish(), 3800)
    return () => clearTimeout(timer)
  }, [value])
  if (!value) return null
  return (
    <Animated.View
      key={value.id}
      entering={FadeInDown.duration(180).reduceMotion(ReduceMotion.System)}
      exiting={FadeOutDown.duration(140).reduceMotion(ReduceMotion.System)}
      style={{ position: "absolute", left: 16, right: 16, bottom: insets.bottom + 84, alignItems: "center" }}
    >
      <Pressable
        onPress={() => publish()}
        style={{
          maxWidth: 560,
          backgroundColor: theme.dark ? "#f6f8ff" : theme.ink,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          borderRadius: radius,
          paddingHorizontal: 16,
          paddingVertical: 13,
        }}
      >
        {value.error && <CircleAlert size={20} color={theme.coral} />}
        <Text weight="medium" style={{ flexShrink: 1, color: theme.dark ? theme.ink : "#ffffff" }}>
          {value.text}
        </Text>
      </Pressable>
    </Animated.View>
  )
}
