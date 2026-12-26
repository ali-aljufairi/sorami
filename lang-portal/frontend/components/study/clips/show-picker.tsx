"use client"

import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Checkbox } from "@/components/ui/checkbox"
import { useApiClient } from "@/hooks/useApiClient"
import { createApiService } from "@/services/api"
import type { MediaShow } from "@/types/api"

const firstPage = 10

function progress(show: MediaShow) {
  if (!show.selected) return null
  if (!show.clips) return "Making clips"
  return `${show.clips} ${show.clips === 1 ? "clip" : "clips"}`
}

export function ShowPicker({ userId }: { userId: string }) {
  const api = createApiService(useApiClient())
  const cache = useQueryClient()
  const [all, setAll] = useState(false)
  const [search, setSearch] = useState("")
  const queryKey = ["clips", userId, "shows"]
  const shows = useQuery({ queryKey, queryFn: api.clips.shows, retry: false })
  const choose = useMutation({
    mutationFn: ({ show, selected }: { show: MediaShow; selected: boolean }) =>
      api.clips.chooseShow(show, selected),
    retry: false,
    onMutate: async ({ show, selected }) => {
      await cache.cancelQueries({ queryKey })
      cache.setQueryData<{ shows: MediaShow[] }>(
        queryKey,
        (current) =>
          current && {
            shows: current.shows.map((row) =>
              row.id === show.id && row.link_id === show.link_id ? { ...row, selected } : row,
            ),
          },
      )
    },
    onSettled: () => {
      void cache.invalidateQueries({ queryKey })
      void cache.invalidateQueries({ queryKey: ["clips", userId, "library"] })
      void cache.invalidateQueries({ queryKey: ["dashboard"] })
    },
  })

  const list = shows.data?.shows ?? []
  if (!list.length && !shows.isError) return null
  const wanted = search.trim().toLocaleLowerCase()
  const found = list.filter((show) => show.title.toLocaleLowerCase().includes(wanted))
  const visible = all || wanted ? found : found.slice(0, firstPage)

  return (
    <section className="max-w-2xl space-y-3 border-t border-border py-6" aria-labelledby="clip-shows">
      <h2
        id="clip-shows"
        className="text-xl font-semibold"
        title="New clips arrive about every half hour while Jellyfin is running."
      >
        Shows to study
      </h2>
      {shows.isError ? (
        <p role="alert">Couldn’t load your shows. Check your connection and try again.</p>
      ) : (
        <>
          {list.length > firstPage && (
            <input
              type="search"
              aria-label="Find a show"
              placeholder="Find a show"
              className="block h-11 w-full min-w-0 rounded-sm border border-border bg-background px-3"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          )}
          <ul className="divide-y divide-border">
            {visible.map((show) => (
              <li key={show.link_id + "-" + show.id}>
                <label className="flex min-h-12 cursor-pointer items-center gap-3 py-2 hover:text-primary">
                  <Checkbox
                    checked={show.selected}
                    onCheckedChange={(selected) => choose.mutate({ show, selected: selected === true })}
                  />
                  <span className="min-w-0 flex-1 wrap-anywhere">{show.title}</span>
                  <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
                    {progress(show)}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {!found.length && <p>No show matches that name.</p>}
          {!all && !wanted && list.length > firstPage && (
            <button
              type="button"
              className="min-h-11 font-medium text-primary underline"
              onClick={() => setAll(true)}
            >
              Show all {list.length} shows
            </button>
          )}
          {choose.isError && <p role="alert">Couldn’t change that show. Try again.</p>}
        </>
      )}
    </section>
  )
}
