import { useEffect, useRef, useState } from "react"
import { AppState, View } from "react-native"
import { useEventListener } from "expo"
import { Image } from "expo-image"
import { useIsFocused } from "expo-router"
import { useVideoPlayer, VideoView } from "expo-video"
import { stopAudio } from "@/lib/audio"
import {
  FullscreenButton,
  FullscreenModal,
  PictureButton,
  pictureStyle,
  type PlayState,
} from "./play-surface"

export function StudyVideo({
  uri,
  poster,
  label,
  autoplay,
  onError,
  onEnded,
}: {
  uri: string
  poster?: string
  label: string
  autoplay?: boolean
  onError: (wanted: boolean) => void
  onEnded?: () => void
}) {
  const focused = useIsFocused()
  const [wanted, setWanted] = useState(!!autoplay)
  const [playing, setPlaying] = useState(false)
  const [ended, setEnded] = useState(false)
  const [started, setStarted] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const opened = useRef(false)
  const player = useVideoPlayer({ uri }, (created) => {
    created.loop = false
    created.staysActiveInBackground = false
    created.showNowPlayingNotification = false
  })

  useEventListener(player, "statusChange", ({ status }) => {
    if (status === "error") onError(wanted)
  })
  useEventListener(player, "playingChange", ({ isPlaying }) => {
    setPlaying(isPlaying)
    if (isPlaying) {
      setStarted(true)
      setEnded(false)
    } else if (player.status !== "loading") setWanted(false)
  })
  useEventListener(player, "playToEnd", () => {
    setWanted(false)
    setPlaying(false)
    setEnded(true)
    onEnded?.()
  })

  function play() {
    stopAudio()
    setWanted(true)
    if (ended) player.replay()
    player.play()
  }
  function pause() {
    setWanted(false)
    player.pause()
  }

  useEffect(() => {
    if (opened.current) return
    opened.current = true
    if (!wanted) return
    if (AppState.currentState !== "active") return setWanted(false)
    stopAudio()
    player.play()
  }, [player, wanted])

  useEffect(() => {
    if (!focused) {
      setWanted(false)
      player.pause()
    }
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "background") return
      setWanted(false)
      player.pause()
    })
    return () => subscription.remove()
  }, [focused, player])

  const state: PlayState = ended ? "ended" : playing ? "playing" : wanted ? "loading" : "paused"
  const picture = (
    <>
      <VideoView
        player={player}
        nativeControls={false}
        contentFit="contain"
        surfaceType="textureView"
        allowsPictureInPicture={false}
        style={{ flex: 1 }}
      />
      {!started && poster && (
        <Image
          source={{ uri: poster }}
          cachePolicy="memory"
          contentFit="contain"
          accessible={false}
          style={{ position: "absolute", inset: 0 }}
        />
      )}
      <PictureButton state={state} label={label} onPress={wanted && !ended ? pause : play} />
    </>
  )
  return (
    <View style={pictureStyle}>
      {!expanded && (
        <>
          {picture}
          <View style={{ position: "absolute", right: 0, bottom: 0 }}>
            <FullscreenButton onPress={() => setExpanded(true)} />
          </View>
        </>
      )}
      <FullscreenModal open={expanded} onClose={() => setExpanded(false)}>
        {picture}
      </FullscreenModal>
    </View>
  )
}
