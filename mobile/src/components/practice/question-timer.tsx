import { useLayoutEffect, useState, type RefObject } from "react"
import { View } from "react-native"
import { Clock3 } from "lucide-react-native"
import { Text } from "@/components/ui"
import { useTheme } from "@/lib/theme"

export type QuestionClock = { id: string; elapsed: number }

export function QuestionTimer({
  id,
  target,
  clock,
}: {
  id: string
  target: number
  clock: RefObject<QuestionClock>
}) {
  const theme = useTheme()
  const [elapsed, setElapsed] = useState(0)

  useLayoutEffect(() => {
    const saved = clock.current.id === id ? clock.current.elapsed : 0
    const start = performance.now()
    const passed = () => saved + performance.now() - start
    setElapsed(saved)
    const interval = target ? setInterval(() => setElapsed(passed()), 250) : undefined
    return () => {
      clock.current = { id, elapsed: passed() }
      clearInterval(interval)
    }
  }, [clock, id, target])

  if (!target) return null
  const remaining = Math.max(0, Math.ceil(target - elapsed / 1000))
  const label = remaining ? remaining + "s" : "Overtime"
  return (
    <View
      accessible
      accessibilityRole="timer"
      accessibilityLabel={"Question time remaining, " + label}
      style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
    >
      <Clock3 size={16} color={theme.mutedForeground} />
      <Text
        size="sm"
        weight="medium"
        tone="mutedForeground"
        maxFontSizeMultiplier={1.3}
        style={{ fontVariant: ["tabular-nums"] }}
      >
        {label}
      </Text>
    </View>
  )
}
