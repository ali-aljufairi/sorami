import { useAuth, useClerk } from "@clerk/expo"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { inlineReadings, useFuriganaMode, type ReadingSpan } from "@/components/reading-text"
import type { GrammarReading } from "@/lib/library/grammar"
import { useApi, useApiClient } from "./use-api"

export type GrammarPoint = {
  id: number
  key: string
  base_form: string
  level: string
  structure?: string | null
  is_learned?: boolean
}
export type GrammarExample = { id: number; japanese: string; english: string; spans?: ReadingSpan[] }
export type GrammarPointDetail = GrammarPoint & {
  examples: GrammarExample[] | null
  relations?: { id: number; pattern: string; description: string }[] | null
  details?: {
    meaning?: string | null
    notes?: string | null
    caution?: string[] | null
    fun_fact?: string | null
  } | null
  readings: GrammarReading[] | null
}

const base = "/api/langportal/grammar"
const listKey = (userId?: string | null) => ["grammar", "list", userId] as const
const detailKey = (userId: string | null | undefined, id: number | undefined) =>
  ["grammar", "detail", userId, id] as const

export function useGrammarList() {
  const { userId } = useAuth()
  const client = useApiClient()
  return useQuery({
    queryKey: listKey(userId),
    enabled: !!userId,
    staleTime: 30_000,
    queryFn: async ({ signal }) => {
      const points = await client.get<GrammarPoint[]>(base, { signal })
      if (!Array.isArray(points)) throw new Error("Invalid grammar list")
      return points
    },
  })
}

export function useGrammarDetail(id: number | undefined) {
  const { userId } = useAuth()
  const client = useApiClient()
  const [mode] = useFuriganaMode()
  return useQuery({
    queryKey: detailKey(userId, id),
    enabled: !!userId && !!id,
    staleTime: 30_000,
    queryFn: async ({ signal }): Promise<GrammarPointDetail> => {
      const result = await client.get<GrammarPointDetail & { furigana?: unknown }>(
        base + "/" + id + (mode === "off" ? "" : "?furigana=1"),
        { signal },
      )
      if (result?.id !== id) throw new Error("Invalid grammar point")
      const { furigana, ...point } = result
      const spans = inlineReadings(furigana, point.examples?.length ?? 0)
      if (!spans || !point.examples) return point
      return { ...point, examples: point.examples.map((example, i) => ({ ...example, spans: spans[i] })) }
    },
  })
}

export function useMarkGrammarAsLearned(id: number) {
  const { userId } = useAuth()
  const clerk = useClerk()
  const api = useApi()
  const cache = useQueryClient()
  return useMutation({
    scope: { id: "learn-" + userId + "-" + id },
    retry: false,
    mutationFn: async () => {
      if (!userId || clerk.user?.id !== userId) throw new Error("Sign in again.")
      if (cache.getQueryData<GrammarPointDetail>(detailKey(userId, id))?.is_learned) return
      const result = await api.grammar.markAsLearned(id)
      if (result.grammar_id !== id) throw new Error("Couldn’t confirm the learned grammar point.")
    },
    onSuccess: async () => {
      await Promise.all([
        cache.cancelQueries({ queryKey: detailKey(userId, id) }),
        cache.cancelQueries({ queryKey: listKey(userId) }),
      ])
      cache.setQueryData<GrammarPointDetail>(
        detailKey(userId, id),
        (point) => point && { ...point, is_learned: true },
      )
      cache.setQueryData<GrammarPoint[]>(listKey(userId), (points) =>
        points?.map((point) => (point.id === id ? { ...point, is_learned: true } : point)),
      )
      void cache.invalidateQueries({ queryKey: ["dashboard", userId] })
    },
    onError: () => {
      void cache.invalidateQueries({ queryKey: detailKey(userId, id) })
      void cache.invalidateQueries({ queryKey: listKey(userId) })
    },
  })
}
