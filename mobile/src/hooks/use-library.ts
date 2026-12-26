import { useMemo } from "react"
import { useAuth } from "@clerk/expo"
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query"
import { toast } from "@/components/ui"
import type { ApiClient } from "@/lib/api-client"
import {
  changeMembership,
  entryTerm,
  uniqueEntries,
  type Entry,
  type EntryPage,
  type EntryRef,
  type LibraryKanji,
  type LibraryWord,
} from "@/lib/library/entries"
import { kanjiPath, PAGE_SIZE, savedTerm, wordsPath, type VocabularyFilters } from "@/lib/library/filters"
import type { LibraryGroup } from "@/types/api"
import { useApiClient } from "./use-api"
import { groupsKey, useGroupAccount } from "./use-groups"
import { profileKey, type UserProfile } from "./use-settings"

type Page<T> = { items: T[]; total: number }
type Pages = InfiniteData<EntryPage, number>

async function loadPage<T>(client: ApiClient, path: string, signal: AbortSignal) {
  const page = await client.get<Page<T>>(path, { signal })
  if (!Array.isArray(page?.items) || !Number.isSafeInteger(page.total) || page.total < 0)
    throw new Error("Invalid library page")
  return page
}

const libraryKey = (userId?: string | null) => ["words", userId, "library"] as const
const entryQueryKey = (userId: string | null | undefined, kind: string, id: number) =>
  ["words", userId, "entry", kind, id] as const

export function useVocabulary(filters: VocabularyFilters, enabled = true) {
  const { userId } = useAuth()
  const client = useApiClient()
  const query = useInfiniteQuery({
    queryKey: [...libraryKey(userId), filters.groups.length ? "group" : "catalog", filters],
    enabled: enabled && !!userId,
    staleTime: 60_000,
    initialPageParam: 1,
    queryFn: async ({ pageParam: page, signal }): Promise<EntryPage> => {
      const [words, kanji] = await Promise.all([
        filters.type === "kanji"
          ? undefined
          : loadPage<LibraryWord>(client, wordsPath(filters, page), signal),
        filters.type === "words"
          ? undefined
          : loadPage<LibraryKanji>(client, kanjiPath(filters, page), signal),
      ])
      return {
        page,
        items: [
          ...(words?.items ?? []).map((item) => ({ kind: "word" as const, item })),
          ...(kanji?.items ?? []).map((item) => ({ kind: "kanji" as const, item })),
        ],
        total: (words?.total ?? 0) + (kanji?.total ?? 0),
        totalPages: Math.ceil(Math.max(words?.total ?? 0, kanji?.total ?? 0) / PAGE_SIZE),
      }
    },
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  })
  const pages = query.data?.pages
  const items = useMemo(() => uniqueEntries(pages ?? []), [pages])
  return { ...query, items, total: pages?.at(-1)?.total ?? 0 }
}

function cachedEntry(cache: QueryClient, userId: string | null | undefined, kind: string, id: number) {
  for (const [, data] of cache.getQueriesData<Pages>({ queryKey: libraryKey(userId) }))
    for (const page of data?.pages ?? []) {
      const entry = page.items.find((item) => item.kind === kind && item.item.id === id)
      if (entry) return entry
    }
}

export function useEntry(kind: Entry["kind"], id: number, term: string, groupId?: number) {
  const { userId } = useAuth()
  const client = useApiClient()
  const cache = useQueryClient()
  return useQuery({
    queryKey: entryQueryKey(userId, kind, id),
    enabled: !!userId && !!id,
    staleTime: 60_000,
    initialData: () => cachedEntry(cache, userId, kind, id),
    queryFn: async ({ signal }): Promise<Entry | null> => {
      const params = new URLSearchParams({ q: term, limit: "100" })
      if (groupId) params.set("group_id", String(groupId))
      if (kind === "word") {
        const page = await loadPage<LibraryWord>(client, "/api/langportal/words/search?" + params, signal)
        const item = page.items.find((word) => word.id === id)
        return item ? { kind, item } : null
      }
      const page = await loadPage<LibraryKanji>(client, "/api/langportal/kanji?" + params, signal)
      const item = page.items.find((kanji) => kanji.id === id)
      return item ? { kind, item } : null
    },
  })
}

export type SavedWord = {
  kana: string
  kanji?: string | null
  english: string
  part_of_speech: string
  jlpt?: number | null
}

export function useSavedWords(search: string) {
  const { userId } = useAuth()
  const client = useApiClient()
  const term = savedTerm(search)
  const query = useQuery({
    queryKey: ["words", userId, "saved", term],
    enabled: !!userId && !!term,
    staleTime: 60_000,
    queryFn: async ({ signal }) => {
      const result = await client.get<{ items: SavedWord[] | null; has_more: boolean }>(
        "/api/langportal/words/saved?q=" + encodeURIComponent(term!),
        { signal },
      )
      return { items: result.items ?? [], hasMore: result.has_more }
    },
  })
  return { ...query, term }
}

type Membership = { groupId: number; entry: EntryRef; remove?: boolean }

export function useMembership() {
  const { userId, api, cache, assertSignedIn, setFavorite, putGroup } = useGroupAccount()

  async function update({ entry, groupId, remove }: Membership) {
    assertSignedIn()
    const request =
      entry.kind === "word"
        ? remove
          ? api.removeWord
          : api.addWord
        : remove
          ? api.removeKanji
          : api.addKanji
    const result = await request(groupId, entry.item.id)
    if (!result.success) throw new Error("Could not confirm membership.")
  }

  function patch({ entry, groupId, remove }: Membership) {
    const change = (item: Entry) => changeMembership(item, entry, groupId, !remove)
    cache.setQueriesData<Pages>(
      { queryKey: libraryKey(userId) },
      (data) =>
        data && { ...data, pages: data.pages.map((page) => ({ ...page, items: page.items.map(change) })) },
    )
    cache.setQueryData<Entry | null>(
      entryQueryKey(userId, entry.kind, entry.item.id),
      (item) => item && change(item),
    )
  }

  function refresh() {
    void cache.invalidateQueries({ queryKey: groupsKey(userId) })
    void cache.invalidateQueries({ queryKey: [...libraryKey(userId), "group"] })
  }

  const change = useMutation({
    mutationFn: update,
    onSuccess: (_, membership) => {
      patch(membership)
      toast(membership.remove ? "Removed from group" : "Added to group")
    },
    onError: (_, { remove }) =>
      toast(
        remove
          ? "Couldn’t confirm removal. Check the list and try again."
          : "Couldn’t add to the group. Try again.",
        {
          error: true,
        },
      ),
    onSettled: refresh,
  })

  const favorite = useMutation({
    scope: { id: "favorite-" + userId },
    mutationFn: async (entry: Entry) => {
      assertSignedIn()
      const groups = cache.getQueryData<LibraryGroup[]>(groupsKey(userId))
      const profile = cache.getQueryData<UserProfile>(profileKey(userId))
      if (!groups || !profile) throw new Error("Groups unavailable")
      const current = profile.user.favorite_group_id
      let group =
        groups.find((item) => item.id === current) ??
        groups.find((item) => item.name.trim().toLowerCase() === "favorites")
      if (!group) {
        group = await api.createGroup({ name: "Favorites" })
        if (!group?.id) throw new Error("Favorites unavailable")
        await putGroup(group)
      }
      if (current !== group.id) await setFavorite(group.id)
      await update({ entry, groupId: group.id })
      return group
    },
    onSuccess: (group, entry) => {
      patch({ entry, groupId: group.id })
      toast("Saved to " + group.name)
    },
    onError: () => {
      toast("Couldn’t save to favorites. Try again.", { error: true })
      void cache.invalidateQueries({ queryKey: profileKey(userId) })
    },
    onSettled: refresh,
  })

  return { change, favorite }
}

export function entryPath(entry: Entry, groupId?: number) {
  return {
    pathname: "/vocabulary/[kind]/[id]" as const,
    params: {
      kind: entry.kind,
      id: String(entry.item.id),
      q: entryTerm(entry),
      ...(groupId ? { group: String(groupId) } : {}),
    },
  }
}
