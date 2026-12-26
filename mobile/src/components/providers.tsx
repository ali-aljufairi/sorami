import { useEffect, useState, type ReactNode } from "react"
import { Appearance, AppState, Platform, useColorScheme } from "react-native"
import { useAuth } from "@clerk/expo"
import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query"
import * as z from "zod"
import { ApiError } from "@/lib/api-client"
import { stopAudio } from "@/lib/audio"
import { useDevicePreference } from "@/lib/preferences"
import { dark, light, ThemeContext } from "@/lib/theme"
import { FuriganaProvider } from "./reading-text"

export const appearances = z.enum(["system", "light", "dark"])
export const useAppearance = () => useDevicePreference("appearance", appearances, "system")

export function AppTheme({ children }: { children: ReactNode }) {
  const system = useColorScheme()
  const [appearance] = useAppearance()
  const mode = appearance === "system" ? system : appearance
  useEffect(() => {
    if (Platform.OS !== "web") Appearance.setColorScheme(appearance === "system" ? "unspecified" : appearance)
  }, [appearance])
  return <ThemeContext.Provider value={mode === "dark" ? dark : light}>{children}</ThemeContext.Provider>
}

function AccountCache({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: (count, error) =>
              count < 2 && !(error instanceof ApiError && error.status && error.status < 500),
          },
        },
      }),
  )
  useEffect(
    () => () => {
      stopAudio()
      client.clear()
    },
    [client],
  )
  return (
    <QueryClientProvider client={client}>
      <FuriganaProvider>{children}</FuriganaProvider>
    </QueryClientProvider>
  )
}

export function AccountProviders({ children }: { children: ReactNode }) {
  const { userId } = useAuth()
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) =>
      focusManager.setFocused(state === "active"),
    )
    return () => subscription.remove()
  }, [])
  return <AccountCache key={userId ?? "visitor"}>{children}</AccountCache>
}
