import { useEffect, useState } from "react"
import { View } from "react-native"
import { Eye, EyeOff, Pause, Play, RotateCcw, SkipForward } from "lucide-react-native"
import { useReducedMotion } from "react-native-reanimated"
import Svg, { Path } from "react-native-svg"
import { useTheme } from "@/lib/theme"
import { IconButton, Text } from "@/components/ui"

export function StrokeGuide({ paths, paused }: { paths: string[]; paused: boolean }) {
  const theme = useTheme()
  const reduced = useReducedMotion()
  const [index, setIndex] = useState(0)
  const [visible, setVisible] = useState(true)
  const [playing, setPlaying] = useState(!reduced)

  useEffect(() => {
    if (!playing || paused || !visible || paths.length < 2) return
    const timer = setInterval(() => setIndex((value) => (value + 1) % paths.length), 1100)
    return () => clearInterval(timer)
  }, [playing, paused, visible, paths.length])

  if (!paths.length)
    return (
      <Text size="sm" center style={{ color: "#ffffff" }}>
        No stroke guide available for this kanji.
      </Text>
    )
  const position = `Stroke ${index + 1} of ${paths.length}`
  return (
    <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: theme.card }}>
      {visible && (
        <Svg
          width={92}
          height={92}
          viewBox="0 0 109 109"
          accessible
          accessibilityRole="image"
          accessibilityLabel={position}
        >
          {paths.map((path, i) => (
            <Path
              key={i}
              d={path}
              fill="none"
              strokeWidth={3.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              stroke={i === index ? theme.primary : theme.foreground}
              opacity={i < index ? 0.7 : i === index ? 1 : 0.09}
            />
          ))}
        </Svg>
      )}
      <View style={{ flex: 1, paddingLeft: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Text size="sm" weight="medium" style={{ flex: 1 }}>
            {visible ? position : "Stroke order"}
          </Text>
          <IconButton
            icon={visible ? EyeOff : Eye}
            label={visible ? "Hide guide" : "Show guide"}
            size={20}
            onPress={() => setVisible(!visible)}
          />
        </View>
        {visible && (
          <View style={{ flexDirection: "row", marginLeft: -12 }}>
            <IconButton
              icon={RotateCcw}
              label="Reset guide"
              size={20}
              onPress={() => {
                setPlaying(false)
                setIndex(0)
              }}
            />
            <IconButton
              icon={playing ? Pause : Play}
              label={playing ? "Pause guide" : "Play guide"}
              size={20}
              disabled={paths.length < 2}
              onPress={() => setPlaying(!playing)}
            />
            <IconButton
              icon={SkipForward}
              label="Next stroke"
              size={20}
              disabled={index === paths.length - 1}
              onPress={() => {
                setPlaying(false)
                setIndex(index + 1)
              }}
            />
          </View>
        )}
      </View>
    </View>
  )
}
