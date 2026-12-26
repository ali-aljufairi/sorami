import { useCallback, useRef, useState } from "react"
import { ActivityIndicator, View } from "react-native"
import { Button, Facts, Text } from "@/components/ui"
import { useHideClip, usePlayback } from "@/hooks/use-clips"
import { clipCaption, clipLabel } from "@/lib/clips/session"
import { momentRange } from "@/lib/clips/youtube"
import { gutter, useTheme } from "@/lib/theme"
import type { ClipMedia } from "@/types/api"
import { FullscreenButton, FullscreenModal, pictureStyle } from "./play-surface"
import { StudyVideo } from "./study-video"
import { YouTubePlayer, type YouTubeHandle } from "./youtube-player"

const refreshAfter = 4 * 60_000

function PlayerProblem({ message, retry, busy }: { message: string; retry?: () => void; busy?: boolean }) {
  return (
    <View style={{ paddingHorizontal: gutter, paddingVertical: 14, gap: 10 }}>
      <Text accessibilityRole="alert">{message}</Text>
      {retry && <Button title="Retry clip" variant="outline" loading={busy} onPress={retry} />}
    </View>
  )
}

function JellyfinPlayer({
  id,
  label,
  autoplay,
  onEnded,
}: {
  id: number
  label: string
  autoplay?: boolean
  onEnded?: () => void
}) {
  const playback = usePlayback(id)
  const [failed, setFailed] = useState(false)
  const [resume, setResume] = useState(!!autoplay)
  const [turn, setTurn] = useState(0)

  async function refresh(play: boolean) {
    const result = await playback.refetch()
    setResume(play)
    setFailed(result.isError)
    setTurn((value) => value + 1)
  }
  function onError(wanted: boolean) {
    if (Date.now() - playback.dataUpdatedAt > refreshAfter) void refresh(wanted)
    else setFailed(true)
  }

  if (failed || (playback.isError && !playback.data))
    return (
      <PlayerProblem
        message="Can’t play this clip. Check that Jellyfin opens on this device. For a private server, reconnect to your home network or Tailscale and allow local network access."
        busy={playback.isFetching}
        retry={() => void refresh(true)}
      />
    )
  if (!playback.data)
    return (
      <View style={[pictureStyle, { alignItems: "center", justifyContent: "center" }]}>
        <ActivityIndicator size="large" color="#ffffff" accessibilityLabel="Loading clip" />
      </View>
    )
  return (
    <StudyVideo
      key={turn}
      uri={playback.data.url}
      poster={playback.data.poster_url}
      label={label}
      autoplay={resume}
      onError={onError}
      onEnded={onEnded}
    />
  )
}

function YouTubeClip({
  url,
  start,
  end,
  label,
  autoplay,
}: {
  url: string
  start: number
  end: number
  label: string
  autoplay?: boolean
}) {
  const theme = useTheme()
  const inline = useRef<YouTubeHandle>(null)
  const [failed, setFailed] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const range = momentRange(url, start, end)
  const fail = useCallback(() => setFailed(true), [])
  if (!range) return <PlayerProblem message="This YouTube moment is unavailable." />
  if (failed)
    return (
      <PlayerProblem
        message="This YouTube moment didn’t play. It may be unavailable, or your connection dropped."
        retry={() => setFailed(false)}
      />
    )
  return (
    <View>
      <View style={[pictureStyle, { minHeight: 200 }]}>
        <YouTubePlayer
          ref={inline}
          {...range}
          controls={false}
          autoplay={autoplay}
          label={label}
          onFailed={fail}
        />
      </View>
      <View style={{ alignItems: "flex-end" }}>
        <FullscreenButton
          color={theme.primary}
          onPress={() => {
            inline.current?.pause()
            setExpanded(true)
          }}
        />
      </View>
      <FullscreenModal open={expanded} onClose={() => setExpanded(false)}>
        <YouTubePlayer {...range} controls={false} autoplay label={label} onFailed={fail} />
      </FullscreenModal>
    </View>
  )
}

function HideClip({ id }: { id: number }) {
  const hide = useHideClip(id)
  if (hide.isSuccess)
    return (
      <Text size="sm" tone="mutedForeground" accessibilityLiveRegion="polite">
        Won’t appear again
      </Text>
    )
  return (
    <Button
      title={hide.isError ? "Couldn’t hide it. Try again" : "Hide this clip"}
      variant="ghost"
      loading={hide.isPending}
      onPress={() => hide.mutate()}
    />
  )
}

export function ClipPlayer({
  clip,
  autoplay,
  onEnded,
}: {
  clip: ClipMedia
  autoplay?: boolean
  onEnded?: () => void
}) {
  const label = clipLabel(clip)
  return (
    <View style={{ gap: 8 }}>
      <View style={{ marginHorizontal: -gutter }}>
        {clip.kind === "video" ? (
          <JellyfinPlayer
            key={clip.clip_id}
            id={clip.clip_id}
            label={label}
            autoplay={autoplay}
            onEnded={onEnded}
          />
        ) : (
          <YouTubeClip
            key={clip.url + (clip.start_ms ?? 0) + "-" + clip.end_ms}
            url={clip.url}
            start={clip.start_ms ?? 0}
            end={clip.end_ms}
            label={label}
            autoplay={autoplay}
          />
        )}
      </View>
      <Facts size="sm" tone="mutedForeground" items={clipCaption(clip)} />
      {clip.kind === "video" && (
        <View style={{ alignItems: "flex-start" }}>
          <HideClip key={clip.clip_id} id={clip.clip_id} />
        </View>
      )}
    </View>
  )
}
