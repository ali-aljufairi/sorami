import { useAuth } from "@clerk/nextjs"
import { useQuery } from "@tanstack/react-query"
import { X } from "lucide-react"
import Link from "next/link"
import { useEffect, useRef } from "react"
import * as z from "zod"
import { useApiClient } from "@/hooks/useApiClient"
import { chatTitle, savedChat, sessionsPath } from "./transcript"

export const chatsKey = (userId?: string | null) => ["chat", userId, "sessions"] as const

const savedOn = (value: string) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" })
}

export function PastChats({
  sessionId,
  onVisit,
  onClose,
}: {
  sessionId: string
  onVisit: (href: string) => void
  onClose: () => void
}) {
  const { userId } = useAuth()
  const api = useApiClient()
  const close = useRef<HTMLButtonElement>(null)
  const chats = useQuery({
    queryKey: chatsKey(userId),
    enabled: !!userId,
    queryFn: async ({ signal }) =>
      z
        .array(savedChat)
        .parse(await api.get(sessionsPath, { signal }))
        .filter(({ messages }) => messages.length),
  })
  useEffect(() => close.current?.focus({ preventScroll: true }), [])

  return (
    <aside
      id="past-chats"
      aria-labelledby="past-chats-title"
      className="absolute inset-0 z-1 flex min-h-0 flex-col bg-background md:static md:w-72 md:shrink-0 md:border-l"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose()
      }}
    >
      <div className="flex min-h-11 shrink-0 items-center justify-between pl-3 md:pl-4">
        <h2 id="past-chats-title" className="font-semibold">
          Past chats
        </h2>
        <button
          ref={close}
          type="button"
          aria-label="Close past chats"
          title="Close"
          onClick={onClose}
          className="grid size-11 place-items-center hover:text-primary"
        >
          <X className="size-5" aria-hidden />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {chats.isPending ? (
          <div role="status" aria-label="Loading past chats">
            {Array.from({ length: 5 }, (_, index) => (
              <div key={index} className="px-3 py-3 md:px-4">
                <div className="h-5 w-4/5 bg-muted" />
                <div className="mt-1 h-5 w-24 bg-muted" />
              </div>
            ))}
          </div>
        ) : chats.isError ? (
          <div role="alert" className="px-3 py-3 md:px-4">
            <p>Couldn’t load your chats.</p>
            <button
              type="button"
              onClick={() => void chats.refetch()}
              className="min-h-11 font-semibold text-primary hover:underline"
            >
              Try again
            </button>
          </div>
        ) : chats.data.length ? (
          <ul>
            {chats.data.map((chat) => {
              const href = "/study/chat/" + encodeURIComponent(chat.session_id)
              const current = chat.session_id === sessionId
              return (
                <li key={chat.session_id}>
                  <Link
                    href={href}
                    prefetch={false}
                    aria-current={current ? "page" : undefined}
                    onNavigate={(event) => {
                      event.preventDefault()
                      onVisit(href)
                    }}
                    className={`block px-3 py-3 hover:bg-muted focus-visible:-outline-offset-3 md:px-4 ${current ? "text-primary" : ""}`}
                  >
                    <span className="line-clamp-2">{chatTitle(chat)}</span>
                    <time dateTime={chat.updated_at} className="text-sm text-muted-foreground">
                      {savedOn(chat.updated_at)}
                    </time>
                  </Link>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="px-3 py-3 text-muted-foreground md:px-4">No saved chats</p>
        )}
      </div>
    </aside>
  )
}
