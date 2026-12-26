import { useAuth } from "@clerk/expo"
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useApi, useApiClient } from "@/hooks/use-api"
import { useUserSettings } from "@/hooks/use-settings"
import type { createApiService } from "@/lib/api"
import { relativeReviewDay } from "@/lib/dashboard-data"
import { beginClips, saveClips, type ClipDraft, type ClipRun } from "@/lib/clips/session"
import type {
  ClipTranscript,
  MediaLinks,
  MediaShow,
  NewYouTubeMoment,
  QuickStats,
  YouTubeQuery,
} from "@/types/api"

type Account = string | null | undefined
export const clipsKey = (userId: Account) => ["clips", userId] as const
const libraryKey = (userId: Account) => ["clips", userId, "library"] as const
const linksKey = (userId: Account) => ["clips", userId, "links"] as const

export function useClipLibrary() {
  const { userId } = useAuth()
  const api = useApi()
  return useQuery({
    queryKey: libraryKey(userId),
    queryFn: api.clips.library,
    enabled: !!userId,
    retry: false,
  })
}

function playbackQuery(api: ReturnType<typeof createApiService>, userId: Account, id: number) {
  return queryOptions({
    queryKey: ["clips", userId, "playback", id],
    queryFn: () => api.clips.playback(id),
    retry: false,
    staleTime: 60_000,
    gcTime: 60_000,
  })
}

export function usePlayback(id: number) {
  const { userId } = useAuth()
  const api = useApi()
  return useQuery({
    ...playbackQuery(api, userId, id),
    enabled: !!userId,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}

export function useClipSet() {
  const { userId } = useAuth()
  const api = useApi()
  const cache = useQueryClient()
  const start = useMutation({ mutationFn: (draft: ClipDraft) => beginClips(api.clips, draft), retry: false })
  const submit = useMutation({
    mutationFn: ({ run, picks }: { run: ClipRun; picks: number[] }) => saveClips(api.clips, run, picks),
    retry: false,
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: ["dashboard", userId] })
      void cache.invalidateQueries({ queryKey: libraryKey(userId) })
    },
  })
  const warm = (id: number) => void cache.prefetchQuery(playbackQuery(api, userId, id))
  return { start, submit, warm }
}

export function useNextClipReview(sessionId: number) {
  const { userId } = useAuth()
  const client = useApiClient()
  const { data: settings } = useUserSettings()
  const { data } = useQuery({
    queryKey: ["dashboard", userId, "review-session-" + sessionId],
    queryFn: ({ signal }) =>
      client.get<Pick<QuickStats, "next_due_at">>(
        "/api/langportal/dashboard/quick-stats?review_session_id=" + sessionId,
        { signal },
      ),
    enabled: !!userId,
    retry: false,
  })
  return relativeReviewDay(data?.next_due_at, settings?.timezone)
}

export function useTranscript(after: number, enabled: boolean) {
  const { userId } = useAuth()
  const api = useApi()
  return useQuery({
    queryKey: ["clips", userId, "transcripts", after],
    queryFn: () => api.clips.transcript(after),
    enabled: enabled && !!userId,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  })
}

export function useReviewTranscript(line: ClipTranscript) {
  const { userId } = useAuth()
  const api = useApi()
  const cache = useQueryClient()
  return useMutation({
    mutationFn: (text: { japanese: string; english: string }) =>
      api.clips.review(line.id, {
        updated_at: line.updated_at,
        japanese: text.japanese.trim(),
        english: text.english.trim() || null,
      }),
    retry: false,
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: libraryKey(userId) })
      void cache.invalidateQueries({ queryKey: ["dashboard", userId] })
    },
  })
}

export function useMediaServers() {
  const { userId } = useAuth()
  const api = useApi()
  const cache = useQueryClient()
  const links = useQuery({
    queryKey: linksKey(userId),
    queryFn: api.clips.links,
    enabled: !!userId,
    retry: false,
  })
  const create = useMutation({
    mutationFn: (name: string) => api.clips.link(name),
    retry: false,
    gcTime: 0,
    onSuccess: () => void cache.invalidateQueries({ queryKey: linksKey(userId) }),
  })
  const remove = useMutation({
    mutationFn: (id: number) => api.clips.unlink(id),
    retry: false,
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: clipsKey(userId) })
      void cache.invalidateQueries({ queryKey: ["dashboard", userId] })
    },
  })
  return { links, create, remove }
}

export function useCloudTranscription(id: number) {
  const { userId } = useAuth()
  const api = useApi()
  const cache = useQueryClient()
  return useMutation({
    mutationFn: (enabled: boolean) => api.clips.transcription(id, enabled),
    retry: false,
    onSuccess: (result) => {
      cache.setQueryData<MediaLinks>(
        linksKey(userId),
        (current) =>
          current && {
            ...current,
            links: current.links.map((row) => (row.id === id ? { ...row, ...result } : row)),
          },
      )
      void cache.invalidateQueries({ queryKey: linksKey(userId) })
    },
  })
}

const showsKey = (userId: Account) => ["clips", userId, "shows"] as const

export function useClipShows() {
  const { userId } = useAuth()
  const api = useApi()
  return useQuery({
    queryKey: showsKey(userId),
    queryFn: api.clips.shows,
    enabled: !!userId,
    retry: false,
  })
}

export function useShowChoice() {
  const { userId } = useAuth()
  const api = useApi()
  const cache = useQueryClient()
  return useMutation({
    mutationFn: ({ show, selected }: { show: MediaShow; selected: boolean }) =>
      api.clips.chooseShow(show, selected),
    retry: false,
    onMutate: async ({ show, selected }) => {
      await cache.cancelQueries({ queryKey: showsKey(userId) })
      cache.setQueryData<{ shows: MediaShow[] }>(
        showsKey(userId),
        (current) =>
          current && {
            shows: current.shows.map((row) =>
              row.id === show.id && row.link_id === show.link_id ? { ...row, selected } : row,
            ),
          },
      )
    },
    onSettled: () => {
      void cache.invalidateQueries({ queryKey: showsKey(userId) })
      void cache.invalidateQueries({ queryKey: libraryKey(userId) })
      void cache.invalidateQueries({ queryKey: ["dashboard", userId] })
    },
  })
}

export function useHideClip(id: number) {
  const { userId } = useAuth()
  const api = useApi()
  const cache = useQueryClient()
  return useMutation({
    mutationFn: () => api.clips.hide(id),
    retry: false,
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: libraryKey(userId) })
      void cache.invalidateQueries({ queryKey: showsKey(userId) })
      void cache.invalidateQueries({ queryKey: ["dashboard", userId] })
    },
  })
}

export function useMakeClips(video: string | null, series: string) {
  const { userId } = useAuth()
  const api = useApi()
  const cache = useQueryClient()
  return useMutation({
    mutationFn: (start: number) => api.clips.makeClips({ video: video ?? "", start_ms: start, series }),
    retry: false,
    onSuccess: ({ made }) => {
      if (made) void cache.invalidateQueries({ queryKey: clipsKey(userId) })
    },
  })
}

export function useMoments() {
  const { userId } = useAuth()
  const api = useApi()
  return useQuery({
    queryKey: ["clips", userId, "moments"],
    queryFn: api.clips.moments,
    enabled: !!userId,
    retry: false,
  })
}

export function useMomentChanges() {
  const { userId } = useAuth()
  const api = useApi()
  const cache = useQueryClient()
  const onSuccess = () => {
    void cache.invalidateQueries({ queryKey: clipsKey(userId) })
    void cache.invalidateQueries({ queryKey: ["dashboard", userId] })
  }
  const save = useMutation({
    mutationFn: (moment: NewYouTubeMoment) => api.clips.saveMoment(moment),
    retry: false,
    onSuccess,
  })
  const remove = useMutation({
    mutationFn: (id: number) => api.clips.removeMoment(id),
    retry: false,
    onSuccess,
  })
  return { save, remove }
}

export function useYouTubeListing(query: YouTubeQuery | undefined) {
  const { userId } = useAuth()
  const api = useApi()
  return useQuery({
    queryKey: ["youtube", userId, query],
    enabled: !!userId && !!query,
    queryFn: () => api.clips.youtube(query!),
    staleTime: 5 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}
