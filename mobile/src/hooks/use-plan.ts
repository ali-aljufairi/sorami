import { useAuth, useClerk } from "@clerk/expo"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useApiClient } from "./use-api"

export type Plan = { plan: "free" | "basic" | "pro"; trial_ends_at?: string; trial_used?: boolean }

const subscription = "/api/langportal/subscription"
export const planKey = (userId?: string | null) => ["subscription", "plan", userId] as const

export function usePlan() {
  const { isSignedIn, userId } = useAuth()
  const client = useApiClient()
  return useQuery({
    queryKey: planKey(userId),
    enabled: !!isSignedIn && !!userId,
    queryFn: ({ signal }) => client.get<Plan>(subscription + "/plan", { signal }),
    staleTime: 30_000,
  })
}

export function useSubscription() {
  const { isSignedIn, isLoaded } = useAuth()
  const query = usePlan()
  const plan = isSignedIn ? query.data?.plan : undefined
  return {
    isLoaded: isLoaded && (!isSignedIn || !query.isPending),
    isError: query.isError && !query.data,
    refetch: query.refetch,
    hasActiveSubscription: plan === "basic" || plan === "pro",
    plan,
    trialEndsAt: query.data?.trial_ends_at,
    trialUsed: query.data?.trial_used,
  }
}

export function useRedeemTrial() {
  const { userId } = useAuth()
  const clerk = useClerk()
  const client = useApiClient()
  const cache = useQueryClient()
  return useMutation({
    gcTime: 0,
    retry: false,
    mutationFn: (code: string) => client.post<Plan>(subscription + "/trial/redeem", { code: code.trim() }),
    onSuccess: async (data) => {
      await cache.cancelQueries({ queryKey: planKey(userId) })
      if (clerk.user?.id !== userId) return
      cache.setQueryData(planKey(userId), data)
      void cache.invalidateQueries({ queryKey: ["dashboard", userId] })
    },
  })
}
