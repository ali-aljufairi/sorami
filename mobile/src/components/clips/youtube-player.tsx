import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react"
import { AppState, Platform, View } from "react-native"
import { useIsFocused } from "expo-router"
import { WebView, type WebViewHandle } from "@/components/web-view"
import { stopAudio } from "@/lib/audio"
import { siteUrl } from "@/lib/config"
import {
  allowPlayerRequest,
  parseMessage,
  playerMessage,
  runCommand,
  youtubePage,
  type PlayerSource,
  type TimeUse,
} from "@/lib/clips/youtube-page"
import { PictureButton, type PlayState } from "./play-surface"

export type YouTubeHandle = { pause: () => void; time: (use: TimeUse) => void }

export function YouTubePlayer({
  video,
  start,
  end,
  autoplay,
  controls,
  label,
  onReady,
  onFailed,
  onTime,
  ref,
}: Omit<PlayerSource, "title"> & {
  label: string
  onReady?: () => void
  onFailed: () => void
  onTime?: (use: TimeUse, seconds: number) => void
  ref?: Ref<YouTubeHandle>
}) {
  const web = useRef<WebViewHandle>(null)
  const focused = useIsFocused()
  const [ready, setReady] = useState(false)
  const [state, setState] = useState<PlayState>("paused")
  const [autostart] = useState(autoplay)
  const source = useMemo(
    () => ({
      html: youtubePage({ video, start, end, autoplay: autostart, controls, title: label }, siteUrl),
      baseUrl: siteUrl,
    }),
    [video, start, end, autostart, controls, label],
  )
  useImperativeHandle(
    ref,
    () => ({
      pause: () => web.current?.injectJavaScript(runCommand({ type: "pause" })),
      time: (use) => web.current?.injectJavaScript(runCommand({ type: "time", use })),
    }),
    [],
  )
  useEffect(() => {
    if (autostart) stopAudio()
  }, [autostart])
  useEffect(() => {
    const pause = () => web.current?.injectJavaScript(runCommand({ type: "pause" }))
    if (!focused) pause()
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "background") pause()
    })
    return () => subscription.remove()
  }, [focused])

  function receive(data: string) {
    const message = parseMessage(playerMessage, data)
    if (!message) return
    if (message.type === "ready") {
      setReady(true)
      onReady?.()
    } else if (message.type === "failed") onFailed()
    else if (message.type === "time") onTime?.(message.use, message.seconds)
    else if (message.state === "waiting") return
    else {
      if (message.state === "playing") stopAudio()
      setState(message.state)
    }
  }
  function toggle() {
    if (state !== "playing") stopAudio()
    web.current?.injectJavaScript(runCommand({ type: state === "playing" ? "pause" : "play" }))
  }

  return (
    <View style={{ flex: 1 }}>
      <WebView
        ref={web}
        source={source}
        originWhitelist={["*"]}
        style={{ flex: 1, backgroundColor: "#000000" }}
        scrollEnabled={false}
        bounces={false}
        allowsInlineMediaPlayback
        allowsFullscreenVideo={controls}
        mediaPlaybackRequiresUserAction={false}
        setSupportMultipleWindows={false}
        geolocationEnabled={false}
        allowsLinkPreview={false}
        onShouldStartLoadWithRequest={(request) =>
          allowPlayerRequest(request.url, Platform.OS === "ios" ? request.isTopFrame : undefined, siteUrl)
        }
        onMessage={(event) => receive(event.nativeEvent.data)}
        onError={onFailed}
        onContentProcessDidTerminate={onFailed}
        onRenderProcessGone={onFailed}
        accessibilityLabel={label}
      />
      {!controls && ready && <PictureButton bare state={state} label={label} onPress={toggle} />}
    </View>
  )
}
