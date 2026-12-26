import { useRef, useState } from "react"
import { View } from "react-native"
import { useLocalSearchParams } from "expo-router"
import { Button, Field, Heading, Screen, Text, toast } from "@/components/ui"
import { useMakeClips, useMomentChanges } from "@/hooks/use-clips"
import { ApiError } from "@/lib/api-client"
import type { TimeUse } from "@/lib/clips/youtube-page"
import {
  clock,
  linkStart,
  momentClip,
  momentTime,
  readMoment,
  recentMoment,
  videoId,
  type MomentDraft,
} from "@/lib/clips/youtube"
import { gutter } from "@/lib/theme"
import type { NewYouTubeMoment } from "@/types/api"
import { ClipPlayer } from "./clip-player"
import { pictureStyle } from "./play-surface"
import { SubtitlePicker } from "./subtitle-picker"
import { YouTubePlayer, type YouTubeHandle } from "./youtube-player"

function initialDraft(video: string | null, series: string, start: number): MomentDraft {
  return {
    link: video ? "https://youtu.be/" + video : "",
    start: start > 0 ? momentTime(start) : "",
    end: start > 0 ? momentTime(start + 8000) : "",
    japanese: "",
    english: "",
    series: Array.from(series.replace(/[<>]/g, "")).slice(0, 80).join(""),
  }
}

function MakeClips({ video, series, from }: { video: string; series: string; from: number }) {
  const make = useMakeClips(video, series)
  const [start, setStart] = useState(from)
  return (
    <View style={{ gap: 10 }}>
      <Button
        title={start === from ? "Make clips" : "Make more clips"}
        loading={make.isPending}
        onPress={() => make.mutate(start, { onSuccess: (result) => setStart(result.next_start_ms) })}
      />
      {make.isPending ? (
        <Text accessibilityLiveRegion="polite">Listening to the video. This can take two minutes.</Text>
      ) : make.isError ? (
        <Text tone="destructive" accessibilityRole="alert">
          {make.error instanceof ApiError && make.error.status === 403
            ? "Making clips needs Basic or Pro. You can still choose a line yourself."
            : "Couldn’t make clips from this video. Try again later or choose a line yourself."}
        </Text>
      ) : make.data ? (
        <Text accessibilityLiveRegion="polite">
          {make.data.made
            ? make.data.made + (make.data.made === 1 ? " clip saved" : " clips saved")
            : "No clear new lines in this part"}
        </Text>
      ) : null}
    </View>
  )
}

export function YouTubeCapture() {
  const params = useLocalSearchParams<{ video?: string; title?: string; series?: string; start?: string }>()
  const video = params.video ? videoId(params.video) : null
  const from = Math.max(0, Number(params.start) || 0)
  const title = params.title || "YouTube video"
  const player = useRef<YouTubeHandle>(null)
  const { save } = useMomentChanges()
  const [draft, setDraft] = useState(() => initialDraft(video, params.series ?? "", from))
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading")
  const [turn, setTurn] = useState(0)
  const [short, setShort] = useState(false)
  const [problem, setProblem] = useState<string>()
  const [preview, setPreview] = useState<NewYouTubeMoment>()
  const [manual, setManual] = useState(!video)

  function change(fields: Partial<MomentDraft>) {
    setProblem(undefined)
    setPreview(undefined)
    if (save.isError) save.reset()
    setDraft((current) => ({ ...current, ...fields }))
  }
  function changeLink(link: string) {
    const start = draft.start.trim() ? null : linkStart(link)
    change({ link, ...(start === null ? {} : { start: clock(start) }) })
  }
  function onTime(use: TimeUse, seconds: number) {
    if (use !== "recent") return change({ [use]: momentTime(Math.floor(seconds * 1000)) })
    const range = recentMoment(seconds)
    setShort(!range)
    if (!range) return
    player.current?.pause()
    change({ ...range, japanese: "", english: "" })
  }
  function check() {
    if (video && (!draft.start || !draft.end)) {
      setProblem("Use the last 8 seconds, select a subtitle line or adjust the times first.")
      return
    }
    const result = readMoment(draft)
    if ("problem" in result) return setProblem(result.problem)
    return result.moment
  }
  function submit() {
    const moment = check()
    if (!moment || save.isPending) return
    save.mutate(moment, {
      onSuccess: () => {
        setPreview(undefined)
        setDraft((current) => ({
          ...initialDraft(null, "", 0),
          link: current.link,
          series: current.series,
        }))
        toast("Moment saved.")
      },
    })
  }

  return (
    <Screen
      title={manual ? "Save a moment" : "YouTube"}
      footer={
        manual ? (
          <View style={{ gap: 10 }}>
            {(problem || save.error) && (
              <Text tone="destructive" accessibilityRole="alert">
                {problem ?? (save.error?.message || "Couldn’t save the moment. Try again.")}
              </Text>
            )}
            <View style={{ flexDirection: "row", gap: 12 }}>
              <Button
                title="Preview"
                variant="outline"
                style={{ flex: 1 }}
                onPress={() => {
                  const moment = check()
                  if (!moment) return
                  player.current?.pause()
                  setPreview(moment)
                }}
              />
              <Button title="Save moment" style={{ flex: 1.4 }} loading={save.isPending} onPress={submit} />
            </View>
          </View>
        ) : undefined
      }
    >
      <View style={{ gap: 16 }}>
        {video ? (
          <>
            <Heading size="lg">{title}</Heading>
            {status === "failed" ? (
              <View style={{ gap: 10 }}>
                <Text accessibilityRole="alert">
                  Player unavailable. Try another video or use a subtitle file.
                </Text>
                <Button
                  title="Try again"
                  variant="outline"
                  onPress={() => {
                    setStatus("loading")
                    setTurn(turn + 1)
                  }}
                />
              </View>
            ) : (
              <View style={{ marginHorizontal: -gutter }}>
                <View style={[pictureStyle, { minHeight: 200 }]}>
                  <YouTubePlayer
                    key={turn}
                    ref={player}
                    video={video}
                    start={Math.floor(from / 1000)}
                    controls
                    label={"Play " + title}
                    onReady={() => setStatus("ready")}
                    onFailed={() => setStatus("failed")}
                    onTime={onTime}
                  />
                </View>
              </View>
            )}
            {manual ? (
              <>
                <Button
                  title="Use last 8 seconds"
                  variant="outline"
                  disabled={status !== "ready"}
                  onPress={() => player.current?.time("recent")}
                />
                <View style={{ flexDirection: "row", gap: 12 }}>
                  {(["start", "end"] as const).map((use) => (
                    <Button
                      key={use}
                      title={use === "start" ? "Start here" : "End here"}
                      variant="outline"
                      style={{ flex: 1 }}
                      disabled={status !== "ready"}
                      onPress={() => player.current?.time(use)}
                    />
                  ))}
                </View>
                {short && <Text accessibilityRole="alert">Play at least half a second first.</Text>}
                <SubtitlePicker
                  onSelect={(line) => {
                    player.current?.pause()
                    change({ ...line, english: "" })
                  }}
                />
              </>
            ) : (
              <>
                <MakeClips video={video} series={draft.series} from={from} />
                <Button title="Choose a line yourself" variant="ghost" onPress={() => setManual(true)} />
              </>
            )}
          </>
        ) : (
          <Field
            label="YouTube link"
            placeholder="https://youtu.be/…"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect={false}
            value={draft.link}
            onChangeText={changeLink}
          />
        )}
        {manual && (
          <>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Field
                  label="Starts at"
                  placeholder="1:23"
                  value={draft.start}
                  onChangeText={(start) => change({ start })}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Field
                  label="Ends at"
                  placeholder="1:26.5"
                  value={draft.end}
                  onChangeText={(end) => change({ end })}
                />
              </View>
            </View>
            <Field
              label="Japanese line"
              ja
              maxLength={300}
              value={draft.japanese}
              onChangeText={(japanese) => change({ japanese })}
            />
            <Field
              label="English meaning (optional)"
              maxLength={500}
              value={draft.english}
              onChangeText={(english) => change({ english })}
            />
            <Field
              label="Collection (optional)"
              placeholder="YouTube"
              maxLength={80}
              value={draft.series}
              onChangeText={(series) => change({ series })}
            />
          </>
        )}
        {preview && <ClipPlayer clip={momentClip(preview)} autoplay />}
      </View>
    </Screen>
  )
}
