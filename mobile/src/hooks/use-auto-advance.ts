import { useEffect, useEffectEvent } from "react"
import { AccessibilityInfo, Platform } from "react-native"
import * as z from "zod"
import { usePreference } from "@/lib/preferences"

const delay = 900
const enabledSetting = z.boolean()

export const useAutoAdvanceSetting = () => usePreference("auto-advance", enabledSetting, true, "visitor")

export function useAutoAdvance(ready: boolean, onNext: () => void) {
  const [enabled] = useAutoAdvanceSetting()
  const advance = useEffectEvent(onNext)
  const active = enabled && ready
  useEffect(() => {
    if (!active) return
    let cancelled = false
    const timer = setTimeout(async () => {
      const spoken =
        Platform.OS !== "web" && (await AccessibilityInfo.isScreenReaderEnabled().catch(() => false))
      if (!cancelled && !spoken) advance()
    }, delay)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [active])
}
