import { View } from "react-native"
import { useRouter } from "expo-router"
import { ArrowRight, CirclePlay, Server, Tv } from "lucide-react-native"
import {
  Button,
  Failed,
  Heading,
  Loading,
  Message,
  Row,
  Screen,
  Select,
  SwitchRow,
  Text,
  UnderlineTabs,
} from "@/components/ui"
import { useClipLibrary, useClipShows } from "@/hooks/use-clips"
import { questionTypes, setSizes, type ClipDraft } from "@/lib/clips/session"
import type { ClipLibrary } from "@/types/api"

const sizes = setSizes.map((value) => ({ value, label: String(value) }))
const plural = (count: number, word: string) => count + " " + word + (count === 1 ? "" : "s")
const detail = (clips: number, due: number) => [plural(clips, "clip"), due > 0 && due + " due"]

function Sources() {
  const router = useRouter()
  const shows = useClipShows()
  return (
    <View style={{ marginTop: 28 }}>
      <Heading size="lg">Add clips</Heading>
      {!!shows.data?.shows.length && (
        <Row icon={Tv} title="Shows to study" onPress={() => router.push("/study/clips/shows")} />
      )}
      <Row icon={Server} title="Jellyfin servers" onPress={() => router.push("/study/clips/servers")} />
      <Row icon={CirclePlay} title="YouTube" onPress={() => router.push("/study/clips/youtube")} />
    </View>
  )
}

function Setup({
  library,
  draft,
  onChange,
}: {
  library: ClipLibrary
  draft: ClipDraft
  onChange: (draft: ClipDraft) => void
}) {
  const shows = [
    { value: "", label: "All shows", detail: detail(library.total, library.due) },
    ...library.series.map((show) => ({
      value: show.title,
      label: show.title,
      detail: detail(show.clips, show.due),
    })),
  ]
  return (
    <View style={{ gap: 18 }}>
      {shows.length > 7 ? (
        <Select
          label="Show"
          value={draft.series}
          options={shows}
          onChange={(series) => onChange({ ...draft, series })}
        />
      ) : (
        <View>
          <Text size="sm" weight="semibold">
            Show
          </Text>
          {shows.map((show) => (
            <Row
              key={show.value}
              title={show.label}
              detail={show.detail}
              selected={show.value === draft.series}
              onPress={() => onChange({ ...draft, series: show.value })}
            />
          ))}
        </View>
      )}
      <Select
        label="Question"
        value={draft.type}
        options={questionTypes}
        onChange={(type) => onChange({ ...draft, type })}
      />
      <View>
        <Text size="sm" weight="semibold">
          Clips per set
        </Text>
        <UnderlineTabs
          label="Clips per set"
          options={sizes}
          value={draft.count}
          onChange={(count) => onChange({ ...draft, count })}
        />
      </View>
      <SwitchRow
        title="Only clips due for review"
        value={draft.due}
        onChange={(due) => onChange({ ...draft, due })}
      />
    </View>
  )
}

export function ClipSetup({
  draft,
  onChange,
  onStart,
  starting,
  problem,
}: {
  draft: ClipDraft
  onChange: (draft: ClipDraft) => void
  onStart: (draft: ClipDraft) => void
  starting: boolean
  problem?: string
}) {
  const router = useRouter()
  const library = useClipLibrary()
  const data = library.data
  const show = data?.series.find((row) => row.title === draft.series)
  const current = { ...draft, series: show ? draft.series : "" }
  const available = draft.due ? (show?.due ?? data?.due ?? 0) : (show?.clips ?? data?.total ?? 0)
  const pending = data?.pending ?? 0
  return (
    <Screen
      title="Clips"
      onRefresh={() => void library.refetch()}
      refreshing={library.isRefetching}
      footer={
        data?.total ? (
          <View style={{ gap: 10 }}>
            {problem && (
              <Text tone="destructive" accessibilityRole="alert">
                {problem}
              </Text>
            )}
            {!available && draft.due && (
              <Text size="sm" tone="mutedForeground">
                No clips are due for review.
              </Text>
            )}
            <Button
              title="Start clips"
              icon={ArrowRight}
              variant="sun"
              loading={starting}
              disabled={!available}
              onPress={() => onStart(current)}
            />
          </View>
        ) : undefined
      }
    >
      {library.isPending ? (
        <Loading label="Loading your clips…" />
      ) : !data ? (
        <Failed
          message="Couldn’t load your clips. Check your connection and try again."
          onRetry={() => void library.refetch()}
        />
      ) : (
        <>
          {pending > 0 && (
            <View style={{ marginBottom: 18 }}>
              <Row
                title={pending === 1 ? "1 transcript needs checking" : pending + " transcripts need checking"}
                onPress={() => router.push("/study/clips/transcripts")}
              />
            </View>
          )}
          {data.total ? (
            <Setup library={data} draft={current} onChange={onChange} />
          ) : pending ? null : (
            <Message pose="hello" title="No clips yet" />
          )}
          <Sources />
        </>
      )}
    </Screen>
  )
}
