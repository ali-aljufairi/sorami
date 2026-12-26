import { createAudioPlayer, setAudioModeAsync, type AudioPlayer, type AudioSource } from "expo-audio"
import * as Speech from "expo-speech"

let recording = false
let stopActive: (() => void) | undefined

export function setRecordingMode(active: boolean) {
  recording = active
  return setAudioModeAsync({ playsInSilentMode: true, allowsRecording: active })
}

export function stopAudio() {
  stopActive?.()
}

type Events = { onPlaying?: () => void; onEnd?: () => void; onError?: () => void }

export function speakJapanese(text: string, { onPlaying, onEnd, onError }: Events = {}, rate = 0.9) {
  stopActive?.()
  let done = false
  const finish = () => {
    if (done) return
    done = true
    if (stopActive === finish) stopActive = undefined
    void Speech.stop()
    onEnd?.()
  }
  stopActive = finish
  Speech.speak(text, {
    language: "ja-JP",
    rate,
    onStart: onPlaying,
    onDone: finish,
    onStopped: finish,
    onError: () => {
      if (!done) onError?.()
      finish()
    },
  })
  return finish
}

export function playSound(source: AudioSource, { onPlaying, onEnd, onError }: Events = {}) {
  stopActive?.()
  void setAudioModeAsync({ playsInSilentMode: true, allowsRecording: recording }).catch(() => {})
  let done = false
  let player: AudioPlayer | undefined
  const finish = () => {
    if (done) return
    done = true
    clearTimeout(timer)
    if (stopActive === finish) stopActive = undefined
    player?.remove()
    onEnd?.()
  }
  const fail = () => {
    if (done) return
    done = true
    if (stopActive === finish) stopActive = undefined
    player?.remove()
    onError?.()
  }
  let started = false
  const timer = setTimeout(() => {
    if (!started) fail()
  }, 9000)
  stopActive = finish
  try {
    player = createAudioPlayer(source)
    player.addListener("playbackStatusUpdate", (status) => {
      if (status.playing && !started) {
        started = true
        clearTimeout(timer)
        onPlaying?.()
      }
      if (status.didJustFinish) finish()
    })
    player.play()
  } catch {
    clearTimeout(timer)
    fail()
  }
  return finish
}
