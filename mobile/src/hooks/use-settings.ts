import { useAuth, useClerk } from "@clerk/expo"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useApiClient } from "./use-api"

export interface UserProfile {
  user: { id: number; favorite_group_id?: number | null; display_name?: string | null; email?: string }
  settings: {
    user_id: number
    current_jlpt_level: number
    hide_english: boolean
    ui_language: string
    timezone: string
    daily_review_target: number
    jlpt_level_assessed_at?: string | null
    jlpt_level_assessment_method?: string | null
  }
  [key: string]: unknown
}
export type UserSettings = UserProfile["settings"]
export type SettingsPatch = Partial<
  Pick<
    UserSettings,
    "current_jlpt_level" | "daily_review_target" | "hide_english" | "ui_language" | "timezone"
  >
>

const profileUrl = "/api/langportal/users/me"
const settingsUrl = profileUrl + "/settings"
export const profileKey = (userId?: string | null) => ["user", "profile", userId] as const
export const settingsKey = (userId?: string | null) => ["user", "settings", userId] as const

export function useProfile() {
  const { isSignedIn, userId } = useAuth()
  const client = useApiClient()
  return useQuery({
    queryKey: profileKey(userId),
    enabled: !!isSignedIn,
    queryFn: ({ signal }) => client.get<UserProfile>(profileUrl, { signal }),
  })
}

export function useUserSettings() {
  const { isSignedIn, userId } = useAuth()
  const client = useApiClient()
  return useQuery({
    queryKey: settingsKey(userId),
    enabled: !!isSignedIn,
    staleTime: 60_000,
    queryFn: ({ signal }) => client.get<UserSettings>(settingsUrl, { signal }),
  })
}

export function useUpdateSettings() {
  const { userId } = useAuth()
  const clerk = useClerk()
  const client = useApiClient()
  const cache = useQueryClient()
  return useMutation({
    scope: { id: "settings-" + userId },
    mutationFn: (changes: SettingsPatch) => client.put<UserSettings>(settingsUrl, changes),
    onSuccess: async (settings) => {
      await cache.cancelQueries({ queryKey: settingsKey(userId) })
      if (clerk.user?.id !== userId) return
      cache.setQueryData(settingsKey(userId), settings)
      void cache.invalidateQueries({ queryKey: profileKey(userId) })
      void cache.invalidateQueries({ queryKey: ["grammar", "list", userId] })
    },
  })
}

export function useUpdateDisplayName() {
  const { userId } = useAuth()
  const client = useApiClient()
  const cache = useQueryClient()
  return useMutation({
    mutationFn: (name: string) => client.put<UserProfile["user"]>(profileUrl, { display_name: name.trim() }),
    onSuccess: () => cache.invalidateQueries({ queryKey: profileKey(userId) }),
  })
}
