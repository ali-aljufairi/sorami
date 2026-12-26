import { useAuth, useClerk } from "@clerk/expo"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useApiClient } from "@/hooks/use-api"
import { wardrobe, type Outfit } from "@/lib/wardrobe"

const path = "/api/langportal/mochi"
export const mochiKey = (userId?: string | null) => ["mochi", userId] as const

export function useMochi() {
  const { userId, isSignedIn } = useAuth()
  const client = useApiClient()
  return useQuery({
    queryKey: mochiKey(userId),
    enabled: !!userId && !!isSignedIn,
    staleTime: 30_000,
    queryFn: async ({ signal }) => wardrobe.parse(await client.get(path, { signal })),
  })
}

export function useSaveOutfit() {
  const { userId } = useAuth()
  const clerk = useClerk()
  const client = useApiClient()
  const cache = useQueryClient()
  return useMutation({
    retry: false,
    mutationFn: async (outfit: Outfit) =>
      wardrobe.parse(await client.put(path, { headwear: outfit.headwear, neckwear: outfit.neckwear })),
    onSuccess: async (data) => {
      await cache.cancelQueries({ queryKey: mochiKey(userId) })
      if (clerk.user?.id === userId) cache.setQueryData(mochiKey(userId), data)
    },
  })
}
