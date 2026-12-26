import { useState } from "react"
import { View } from "react-native"
import { Alert } from "@/lib/alert"
import { useQueryClient } from "@tanstack/react-query"
import { useAuth } from "@clerk/expo"
import { Trash2 } from "lucide-react-native"
import { Button, Failed, Field, IconButton, Loading, Screen, Sheet, SwitchRow, Text } from "@/components/ui"
import { clipsKey, useCloudTranscription, useMediaServers } from "@/hooks/use-clips"
import { syncStatus } from "@/lib/clips/servers"
import { useTheme } from "@/lib/theme"
import type { MediaLink, NewMediaLink } from "@/types/api"
import { ServerSetup } from "./server-setup"

function CloudTranscription({ link }: { link: MediaLink }) {
  const change = useCloudTranscription(link.id)
  const [asking, setAsking] = useState(false)
  const problem = change.isError && "Couldn’t change cloud transcription. Check your connection and plan."
  function close() {
    if (change.isPending) return
    change.reset()
    setAsking(false)
  }
  return (
    <View>
      <SwitchRow
        title="Cloud transcription"
        value={link.cloud_transcription}
        disabled={change.isPending}
        onChange={(enabled) => (enabled ? setAsking(true) : change.mutate(false))}
      />
      {!asking && problem && (
        <Text tone="destructive" size="sm" accessibilityRole="alert">
          {problem}
        </Text>
      )}
      <Sheet
        open={asking}
        onClose={close}
        title="Cloud transcription"
        footer={
          <View style={{ gap: 8 }}>
            {problem && (
              <Text tone="destructive" accessibilityRole="alert">
                {problem}
              </Text>
            )}
            <Button
              title="Allow cloud transcription"
              loading={change.isPending}
              onPress={() => change.mutate(true, { onSuccess: () => setAsking(false) })}
            />
            <Button title="Cancel" variant="ghost" disabled={change.isPending} onPress={close} />
          </View>
        }
      >
        <View style={{ gap: 12 }}>
          <Text>
            For episodes without Japanese subtitles, Jellyfin sends short audio samples and the matching
            English subtitles to Sorami, Groq and OpenAI. Sorami keeps the lines it can confirm. A few may still be
            wrong. This needs Basic or Pro.
          </Text>
        </View>
      </Sheet>
    </View>
  )
}

function ServerRow({ link, busy, onRemove }: { link: MediaLink; busy: boolean; onRemove: () => void }) {
  const theme = useTheme()
  return (
    <View style={{ paddingTop: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text weight="semibold" size="lg">
            {link.name}
          </Text>
          <Text size="sm" tone="mutedForeground">
            {syncStatus(link)}
          </Text>
        </View>
        <IconButton
          icon={Trash2}
          label={"Remove " + link.name}
          color={theme.destructive}
          disabled={busy}
          onPress={onRemove}
        />
      </View>
      <CloudTranscription link={link} />
    </View>
  )
}

export function MediaServers() {
  const { userId } = useAuth()
  const cache = useQueryClient()
  const { links, create, remove } = useMediaServers()
  const [name, setName] = useState("My Jellyfin")
  const [made, setMade] = useState<NewMediaLink | null>(null)
  const list = links.data?.links ?? []

  function confirmRemoval(link: MediaLink) {
    Alert.alert("Remove " + link.name + "?", "Its clips and their review progress will be removed too.", [
      { text: "Keep", style: "cancel" },
      {
        text: "Remove server and its clips",
        style: "destructive",
        onPress: () => remove.mutate(link.id),
      },
    ])
  }
  function link() {
    if (create.isPending || !name.trim()) return
    create.mutate(name.trim(), { onSuccess: setMade })
  }

  if (made)
    return (
      <Screen title="Link a server" back={false}>
        <ServerSetup
          made={made}
          onDone={() => {
            setMade(null)
            create.reset()
            void cache.invalidateQueries({ queryKey: clipsKey(userId) })
          }}
        />
      </Screen>
    )
  return (
    <Screen title="Jellyfin servers" onRefresh={() => void links.refetch()} refreshing={links.isRefetching}>
      {links.isPending ? (
        <Loading label="Loading your media servers…" />
      ) : !links.data ? (
        <Failed
          message="Couldn’t load your media servers. Check your connection and try again."
          onRetry={() => void links.refetch()}
        />
      ) : (
        <View style={{ gap: 22 }}>
          <Text tone="mutedForeground">
            Video stays on your Jellyfin server. Sorami saves lines, show details, timings and links.
          </Text>
          {list.length > 0 && (
            <View>
              {list.map((row) => (
                <ServerRow
                  key={row.id}
                  link={row}
                  busy={remove.isPending}
                  onRemove={() => confirmRemoval(row)}
                />
              ))}
            </View>
          )}
          {remove.isError && (
            <Text tone="destructive" accessibilityRole="alert">
              Couldn’t remove that server. Try again.
            </Text>
          )}
          {list.length >= links.data.max ? (
            <Text tone="mutedForeground">You’ve linked as many servers as Sorami allows.</Text>
          ) : (
            <View style={{ gap: 12 }}>
              <Field
                label="Server name"
                value={name}
                maxLength={80}
                error={
                  create.error ? create.error.message || "Couldn’t link the server. Try again." : undefined
                }
                onChangeText={setName}
                onSubmitEditing={link}
              />
              <Button
                title="Link a server"
                loading={create.isPending}
                disabled={!name.trim()}
                onPress={link}
              />
            </View>
          )}
        </View>
      )}
    </Screen>
  )
}
