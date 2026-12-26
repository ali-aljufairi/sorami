import { useAuth, useClerk } from "@clerk/expo"
import { useQuery } from "@tanstack/react-query"

export function usePublicPlans() {
  const clerk = useClerk()
  const { userId } = useAuth()
  return useQuery({
    queryKey: ["billing", userId, "plans"],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data } = await clerk.billing.getPlans({ for: "user", pageSize: 50 })
      return data.filter((plan) => plan.publiclyVisible && plan.forPayerType === "user")
    },
  })
}

export function useBillingDetails() {
  const clerk = useClerk()
  const { isSignedIn, userId } = useAuth()
  return useQuery({
    queryKey: ["billing", userId, "subscription"],
    enabled: !!isSignedIn && !!userId,
    staleTime: 30_000,
    queryFn: () => clerk.billing.getSubscription({}),
  })
}

export type PublicPlan = NonNullable<ReturnType<typeof usePublicPlans>["data"]>[number]
