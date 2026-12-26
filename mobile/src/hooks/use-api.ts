import { useAuth, useClerk } from "@clerk/expo"
import { useMemo } from "react"
import { ApiClient } from "@/lib/api-client"
import { createApiService } from "@/lib/api"

export function useApiClient() {
  const clerk = useClerk()
  const { userId } = useAuth()
  return useMemo(
    () =>
      new ApiClient(async () => {
        const session = clerk.session
        if (!userId || session?.user?.id !== userId) return null
        return session.getToken()
      }),
    [clerk, userId],
  )
}

export function useApi() {
  const client = useApiClient()
  return useMemo(() => createApiService(client), [client])
}
