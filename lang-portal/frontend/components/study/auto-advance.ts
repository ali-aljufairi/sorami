import { useEffect, useEffectEvent } from "react"
import * as z from "zod"
import { useStudyPreference } from "@/stores/study-preferences"

const delay = 900
const enabledSetting = z.boolean()

export const useAutoAdvanceSetting = () => useStudyPreference("auto-advance", enabledSetting, true, "visitor")

export function useAutoAdvance(ready: boolean, onNext: () => void) {
  const [enabled] = useAutoAdvanceSetting()
  const advance = useEffectEvent(onNext)
  const active = enabled && ready
  useEffect(() => {
    if (!active) return
    const timer = window.setTimeout(() => advance(), delay)
    return () => window.clearTimeout(timer)
  }, [active])
}
