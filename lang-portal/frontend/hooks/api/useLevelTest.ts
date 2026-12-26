"use client"

import { useAuth, useClerk } from "@clerk/nextjs"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useApiClient } from "@/hooks/useApiClient"

export interface LevelTestQuestion {
  prompt: string
  target?: string
  passage?: string
  choices: string[]
}

export type LevelTestSkill = "vocabulary" | "kanji" | "grammar" | "reading"

export interface LevelTestResult {
  level: number
  finished_at: string
  skills: {
    skill: LevelTestSkill
    correct: number
    total: number
    standing: "strong" | "steady" | "weak"
  }[]
  missed: (LevelTestQuestion & { skill: LevelTestSkill; correct: number; choice: number | null })[]
}

export interface LevelTestState {
  id: number
  number: number
  total: number
  question?: LevelTestQuestion
  result?: LevelTestResult
}

export interface LevelTestOverview {
  active: { id: number; number: number; total: number } | null
  results: { id: number; level: number; finished_at: string }[]
}

export type LevelTestAnswer = { number: number } & ({ choice: number } | { unsure: true })

const url = "/api/langportal/level-test"
const overviewKey = (userId?: string | null) => ["level-test", userId] as const
const testKey = (userId?: string | null, id?: number) => ["level-test", userId, id] as const

export function useLevelTestOverview() {
  const { isSignedIn, userId } = useAuth()
  const client = useApiClient()
  return useQuery({
    queryKey: overviewKey(userId),
    queryFn: ({ signal }) => client.get<LevelTestOverview>(url, { signal }),
    enabled: !!isSignedIn,
  })
}

export function useLevelTest(id?: number) {
  const { isSignedIn, userId } = useAuth()
  const client = useApiClient()
  return useQuery({
    queryKey: testKey(userId, id),
    queryFn: ({ signal }) => client.get<LevelTestState>(`${url}/${id}`, { signal }),
    enabled: !!isSignedIn && id !== undefined,
    staleTime: Infinity,
  })
}

function useLevelTestMutation<Input>(send: (input: Input) => Promise<LevelTestState>) {
  const { userId } = useAuth()
  const clerk = useClerk()
  const cache = useQueryClient()
  return useMutation({
    retry: false,
    mutationFn: (input: Input) => {
      if (!userId || clerk.user?.id !== userId) throw new Error("Please sign in again.")
      return send(input)
    },
    onSuccess: (state) => {
      if (clerk.user?.id !== userId) return
      cache.setQueryData(testKey(userId, state.id), state)
      void cache.invalidateQueries({ queryKey: overviewKey(userId), exact: true })
    },
  })
}

export function useStartLevelTest() {
  const client = useApiClient()
  return useLevelTestMutation(() => client.post<LevelTestState>(`${url}/start`))
}

export function useAnswerLevelTest(id: number) {
  const client = useApiClient()
  return useLevelTestMutation((answer: LevelTestAnswer) =>
    client.post<LevelTestState>(`${url}/${id}/answers`, answer),
  )
}
