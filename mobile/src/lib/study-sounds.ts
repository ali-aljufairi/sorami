import { useCallback, useEffect, useRef } from "react"
import { AppState } from "react-native"
import { createAudioPlayer, type AudioPlayer } from "expo-audio"
import * as Haptics from "expo-haptics"
import * as Speech from "expo-speech"
import * as z from "zod"
import { usePreference } from "@/lib/preferences"

const sources = {
  correct: require("@assets/sounds/correct.wav"),
  wrong: require("@assets/sounds/wrong.wav"),
  retry: require("@assets/sounds/retry.wav"),
  complete: require("@assets/sounds/complete.wav"),
}

export type StudySound = keyof typeof sources

const players = new Map<StudySound, AudioPlayer>()
const enabledSetting = z.boolean()
let current: AudioPlayer | undefined
let ticket = 0

export function stopStudySound() {
  ticket++
  current?.pause()
  current = undefined
}

export async function playStudySound(sound: StudySound) {
  stopStudySound()
  const turn = ticket
  try {
    if (AppState.currentState !== "active" || (await Speech.isSpeakingAsync()) || turn !== ticket) return
    let player = players.get(sound)
    if (player) await player.seekTo(0)
    else {
      player = createAudioPlayer(sources[sound])
      players.set(sound, player)
    }
    if (turn !== ticket) return
    current = player
    player.play()
  } catch {
    players.get(sound)?.remove()
    players.delete(sound)
  }
}

function feel(sound: StudySound) {
  const feedback =
    sound === "complete"
      ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      : Haptics.impactAsync(
          sound === "correct" ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium,
        )
  feedback.catch(() => {})
}

export const useSoundSetting = () => usePreference("sounds", enabledSetting, true, "visitor")

export function useStudySound() {
  const [enabled] = useSoundSetting()
  const active = useRef(enabled)
  useEffect(() => {
    active.current = enabled
    if (!enabled) stopStudySound()
    return () => {
      active.current = false
    }
  }, [enabled])
  return useCallback((sound: StudySound) => {
    if (!active.current) return
    feel(sound)
    void playStudySound(sound)
  }, [])
}
