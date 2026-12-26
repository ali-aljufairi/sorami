import { useEffect, useRef, useState } from "react"
import { Square, Volume2 } from "lucide-react-native"
import { IconButton, toast } from "@/components/ui"
import { playSound } from "@/lib/audio"
import { lessonClip } from "@/lib/library/lesson-audio"
import { stopStudySound } from "@/lib/study-sounds"

export function Listen({
  slug,
  index,
  term,
  size = 24,
  color,
}: {
  slug: string
  index: number
  term: string
  size?: number
  color?: string
}) {
  const [playing, setPlaying] = useState(false)
  const stop = useRef<() => void>(undefined)
  useEffect(() => () => stop.current?.(), [slug, index])

  function toggle() {
    if (playing) return stop.current?.()
    const clip = lessonClip(slug, index)
    if (!clip) return
    stopStudySound()
    setPlaying(true)
    stop.current = playSound(clip, {
      onEnd: () => setPlaying(false),
      onError: () => {
        setPlaying(false)
        toast("Audio unavailable. Try again.", { error: true })
      },
    })
  }

  return (
    <IconButton
      icon={playing ? Square : Volume2}
      size={playing ? size - 6 : size}
      color={color}
      label={(playing ? "Stop " : "Hear ") + term}
      onPress={toggle}
    />
  )
}
