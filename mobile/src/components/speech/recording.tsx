import { useEffect, useState } from "react"
import { View } from "react-native"
import { Play, Square } from "lucide-react-native"
import { levelCount } from "@/hooks/use-speech"
import { playSound, stopAudio } from "@/lib/audio"
import { useTheme } from "@/lib/theme"
import { Button, Text, toast } from "@/components/ui"

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`

type MeterProps = { seconds: number; levels: number[]; recording: boolean }

export function RecordingMeter({ seconds, levels, recording }: MeterProps) {
  const theme = useTheme()
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 18 }}>
      <Text
        accessibilityRole="timer"
        accessibilityLabel={"Recording duration " + clock(seconds)}
        size={36}
        weight="medium"
        maxFontSizeMultiplier={1.3}
        style={{ fontVariant: ["tabular-nums"] }}
      >
        {clock(seconds)}
      </Text>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ flex: 1, height: 48, flexDirection: "row", alignItems: "center", gap: 3 }}
      >
        {Array.from({ length: levelCount }, (_, index) => (
          <View
            key={index}
            style={{
              flex: 1,
              height: Math.max(4, (levels[levels.length - levelCount + index] ?? 0) * 48),
              backgroundColor: recording ? theme.primary : theme.input,
            }}
          />
        ))}
      </View>
    </View>
  )
}

export function RecordingPlayer({ uri, seconds }: { uri: string; seconds: number }) {
  const [playing, setPlaying] = useState(false)
  useEffect(() => () => stopAudio(), [uri])
  function toggle() {
    if (playing) return stopAudio()
    setPlaying(true)
    playSound(
      { uri },
      {
        onEnd: () => setPlaying(false),
        onError: () => {
          setPlaying(false)
          toast("Couldn’t play your recording.", { error: true })
        },
      },
    )
  }
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
      <Button
        title={playing ? "Stop" : "Play your recording"}
        icon={playing ? Square : Play}
        variant="outline"
        onPress={toggle}
      />
      <Text tone="mutedForeground">{clock(seconds)}</Text>
    </View>
  )
}
