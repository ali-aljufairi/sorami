import { useAuth } from "@clerk/expo"
import { useQuery } from "@tanstack/react-query"
import { Button, Loading, Row, Sheet, Text } from "@/components/ui"
import { useApiClient } from "@/hooks/use-api"
import { usePreference } from "@/lib/preferences"
import { chatHistoryKey, loadChats, unsavedName, unsavedSchema, type Transcript } from "./transcript"

export function useChats() {
  const { userId } = useAuth()
  const client = useApiClient()
  return useQuery({
    queryKey: chatHistoryKey(userId),
    enabled: !!userId,
    staleTime: 30_000,
    queryFn: ({ signal }) => loadChats(client, signal),
  })
}

function savedOn(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? undefined
    : date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
}

const titleOf = (chat: Transcript) =>
  chat.messages
    .find((message) => message.role === "user")
    ?.content.trim()
    .replace(/\s+/g, " ")
    .slice(0, 90) || "Chat"

export function PastChats({
  open,
  onClose,
  sessionId,
  onVisit,
}: {
  open: boolean
  onClose: () => void
  sessionId: string
  onVisit: (sessionId: string) => void
}) {
  const chats = useChats()
  const [unsaved] = usePreference(unsavedName, unsavedSchema, [])
  const waiting = unsaved.filter((chat) => chat.session_id !== sessionId)
  const saved = (chats.data ?? []).filter(
    (chat) => chat.session_id !== sessionId && !waiting.some((item) => item.session_id === chat.session_id),
  )
  function visit(chat: Transcript) {
    onClose()
    onVisit(chat.session_id)
  }
  return (
    <Sheet open={open} onClose={onClose} title="Past chats">
      {waiting.map((chat) => (
        <Row
          key={chat.session_id}
          title={titleOf(chat)}
          detail="Not saved yet"
          onPress={() => visit(chat)}
        />
      ))}
      {saved.map((chat) => (
        <Row
          key={chat.session_id}
          title={titleOf(chat)}
          detail={savedOn(chat.updated_at)}
          onPress={() => visit(chat)}
        />
      ))}
      {chats.isPending ? (
        <Loading label="Loading your chats…" />
      ) : chats.isError && !chats.data ? (
        <>
          <Text style={{ paddingVertical: 12 }}>Couldn’t load your saved chats.</Text>
          <Button title="Try again" variant="outline" onPress={() => void chats.refetch()} />
        </>
      ) : (
        !saved.length &&
        !waiting.length && (
          <Text tone="mutedForeground" style={{ paddingVertical: 12 }}>
            No saved chats
          </Text>
        )
      )}
    </Sheet>
  )
}
