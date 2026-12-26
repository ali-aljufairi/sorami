import { useAuth } from "@clerk/expo"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import * as z from "zod"
import { inlineReadings, useFuriganaMode } from "@/components/reading-text"
import { ApiError } from "@/lib/api-client"
import {
  normalizeActivities,
  normalizeDates,
  normalizeLearning,
  normalizeOverview,
  normalizeProgress,
  type LearningSummary,
} from "@/lib/dashboard-data"
import { usePreference } from "@/lib/preferences"
import { useApi, useApiClient } from "./use-api"

const activityLimit = 20
const toggle = z.boolean()
export const dashboardKey = (userId: string | null | undefined, key: string) =>
  ["dashboard", userId, key] as const

type DashboardApi = ReturnType<typeof useApi>["dashboard"]

function useDashboardQuery<T>(key: string, load: (api: DashboardApi) => Promise<T>, enabled = true) {
  const { isSignedIn, userId } = useAuth()
  const api = useApi()
  return useQuery({
    queryKey: dashboardKey(userId, key),
    queryFn: () => load(api.dashboard),
    enabled: enabled && !!isSignedIn && !!userId,
    staleTime: 30_000,
  })
}

export function useQuickStats() {
  return useDashboardQuery("quick-stats", async (api) => {
    const { stats, calendar } = normalizeOverview(await api.getQuickStats())
    return { ...stats, calendar }
  })
}

export function useStudyProgress() {
  return useDashboardQuery("study-progress", async (api) => normalizeProgress(await api.getStudyProgress()))
}

export function useRecentActivities() {
  return useDashboardQuery(`recent-activities-${activityLimit}`, async (api) =>
    normalizeActivities(await api.getRecentActivities(activityLimit)),
  )
}

export function useActivityDates(summary: ReturnType<typeof useQuickStats>) {
  const calendar = summary.data?.calendar
  const fallback = useDashboardQuery(
    "activity-dates",
    async (api) => normalizeDates(await api.getActivityDates()),
    !summary.isPending && !calendar,
  )
  return {
    data: calendar ?? fallback.data,
    isLoading: !calendar && (summary.isLoading || fallback.isLoading),
    isError: !calendar && fallback.isError,
    error: calendar ? null : fallback.error,
    refetch: fallback.refetch,
  }
}

export function useLearningHistory() {
  const { isSignedIn, userId } = useAuth()
  const client = useApiClient()
  const readings = useFuriganaMode()[0] !== "off"
  return useQuery({
    queryKey: ["dashboard", userId, "learning", readings],
    enabled: !!isSignedIn && !!userId,
    staleTime: 30_000,
    queryFn: async ({ signal }) => {
      const raw = await client.get<LearningSummary & { furigana?: unknown }>(
        "/api/langportal/dashboard/learning" + (readings ? "?furigana=1" : ""),
        { signal },
      )
      const data = normalizeLearning(raw)
      const furigana =
        raw.terms.length === data.terms.length ? inlineReadings(raw.furigana, data.terms.length) : undefined
      return { ...data, furigana }
    },
  })
}

export function useAdjustProgress() {
  const { userId } = useAuth()
  const client = useApiClient()
  const cache = useQueryClient()
  const refresh = () => cache.invalidateQueries({ queryKey: dashboardKey(userId, "quick-stats") })
  return useMutation({
    retry: false,
    mutationFn: (change: { day: string; recorded: number; count: number }) =>
      client.put<void>("/api/langportal/dashboard/daily-progress", change),
    onSuccess: refresh,
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) void refresh()
    },
  })
}

export const useShareLearning = () => usePreference("share-learning-summary", toggle, false)
