import { useCallback, useEffect, useRef } from "react"
import { AppState, Platform } from "react-native"
import { useAuth } from "@clerk/expo"
import { useQueryClient } from "@tanstack/react-query"
import * as WebBrowser from "expo-web-browser"
import { toast } from "@/components/ui"
import { planKey } from "@/hooks/use-plan"
import { siteUrl } from "@/lib/config"

export async function openSite(path: string) {
  try {
    await WebBrowser.openBrowserAsync(siteUrl + path)
    return true
  } catch {
    toast("Couldn’t open the website. Please try again.", { error: true })
    return false
  }
}

export function useManagePlan() {
  const { userId } = useAuth()
  const cache = useQueryClient()
  const away = useRef(false)
  const refresh = useCallback(() => {
    away.current = false
    for (const queryKey of [planKey(userId), ["billing", userId], ["dashboard", userId]])
      void cache.invalidateQueries({ queryKey })
  }, [cache, userId])

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active" && away.current) refresh()
    })
    return () => subscription.remove()
  }, [refresh])

  return useCallback(async () => {
    away.current = true
    const opened = await openSite("/settings/billing")
    if (!opened) away.current = false
    else if (Platform.OS === "ios") refresh()
  }, [refresh])
}
