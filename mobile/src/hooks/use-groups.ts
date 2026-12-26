import { useAuth, useClerk } from "@clerk/expo"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "@/components/ui"
import { ApiError } from "@/lib/api-client"
import type { LibraryGroup } from "@/types/api"
import { useApi } from "./use-api"
import { profileKey, useProfile, type UserProfile } from "./use-settings"

export type { LibraryGroup } from "@/types/api"
export const groupsKey = (userId?: string | null) => ["groups", userId] as const

export function useGroups() {
  const { userId } = useAuth()
  const api = useApi()
  return useQuery({
    queryKey: groupsKey(userId),
    enabled: !!userId,
    staleTime: 60_000,
    queryFn: async ({ signal }) => {
      const groups = await api.group.getGroups(signal)
      if (!Array.isArray(groups)) throw new Error("Invalid group list")
      return groups
    },
  })
}

export function useFavoriteGroup() {
  const profile = useProfile()
  return { ...profile, favoriteId: profile.data?.user?.favorite_group_id ?? null }
}

export function useGroupAccount() {
  const { userId } = useAuth()
  const clerk = useClerk()
  const api = useApi()
  const cache = useQueryClient()

  function assertSignedIn() {
    if (!userId || clerk.user?.id !== userId) throw new Error("Please sign in again.")
  }

  async function setFavorite(groupId: number | null) {
    assertSignedIn()
    const result = await api.user.setFavoriteGroup(groupId)
    if (!result.success) throw new Error("Could not save the favorite group.")
    await cache.cancelQueries({ queryKey: profileKey(userId) })
    cache.setQueryData<UserProfile>(
      profileKey(userId),
      (profile) => profile && { ...profile, user: { ...profile.user, favorite_group_id: groupId } },
    )
  }

  async function putGroup(group: LibraryGroup) {
    await cache.cancelQueries({ queryKey: groupsKey(userId) })
    cache.setQueryData<LibraryGroup[]>(groupsKey(userId), (groups) =>
      groups?.some((item) => item.id === group.id)
        ? groups.map((item) => (item.id === group.id ? group : item))
        : groups && [...groups, group],
    )
  }

  return { userId, api: api.group, cache, assertSignedIn, setFavorite, putGroup }
}

type GroupDraft = { id?: number; name: string; description: string }

export function useSaveGroup() {
  const { userId, api, cache, assertSignedIn, putGroup } = useGroupAccount()
  return useMutation({
    mutationFn: async ({ id, name, description }: GroupDraft) => {
      assertSignedIn()
      const group = id
        ? await api.updateGroup(id, { name, description })
        : await api.createGroup({ name, description: description || undefined })
      if (!group?.id) throw new Error("Could not confirm the saved group.")
      return group
    },
    onSuccess: async (group, { id }) => {
      await putGroup(group)
      toast(id ? "Group updated" : "Group created")
      void cache.invalidateQueries({ queryKey: groupsKey(userId) })
    },
  })
}

export function useSetFavoriteGroup() {
  const { userId, cache, setFavorite } = useGroupAccount()
  return useMutation({
    scope: { id: "favorite-" + userId },
    mutationFn: setFavorite,
    onSuccess: (_, id) => toast(id ? "Favorite group updated" : "Favorite group cleared"),
    onError: () => {
      toast("Couldn’t update your favorite group. Try again.", { error: true })
      void cache.invalidateQueries({ queryKey: profileKey(userId) })
    },
  })
}

export function useDeleteGroup() {
  const { userId, api, cache, assertSignedIn } = useGroupAccount()
  return useMutation({
    scope: { id: "favorite-" + userId },
    mutationFn: async (id: number) => {
      assertSignedIn()
      try {
        await api.deleteGroup(id)
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 404)) throw error
      }
    },
    onSuccess: async (_, id) => {
      await Promise.all([
        cache.cancelQueries({ queryKey: groupsKey(userId) }),
        cache.cancelQueries({ queryKey: profileKey(userId) }),
      ])
      cache.setQueryData<LibraryGroup[]>(groupsKey(userId), (groups) =>
        groups?.filter((group) => group.id !== id),
      )
      cache.setQueryData<UserProfile>(profileKey(userId), (profile) =>
        profile?.user.favorite_group_id === id
          ? { ...profile, user: { ...profile.user, favorite_group_id: null } }
          : profile,
      )
      toast("Group deleted")
      for (const queryKey of [groupsKey(userId), profileKey(userId), ["words", userId]])
        void cache.invalidateQueries({ queryKey })
    },
  })
}
