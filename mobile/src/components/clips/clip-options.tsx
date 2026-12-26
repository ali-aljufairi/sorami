import { useState } from "react"
import { Pressable, Switch, View } from "react-native"
import { ChevronDown } from "lucide-react-native"
import * as z from "zod"
import { furiganaOptions, useFuriganaMode } from "@/components/reading-text"
import { Row, Sheet, Text } from "@/components/ui"
import { usePreference } from "@/lib/preferences"
import { useTheme } from "@/lib/theme"

const toggle = z.boolean()
const short = { advanced: "Auto", all: "All", off: "Off" }
export const useClipAutoplay = () => usePreference("clip-autoplay", toggle, true)

export function ClipOptions() {
  const theme = useTheme()
  const [autoplay, setAutoplay] = useClipAutoplay()
  const [mode, setMode] = useFuriganaMode()
  const [open, setOpen] = useState(false)
  const selected = furiganaOptions.find((option) => option.value === mode)
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel="Autoplay clips"
        accessibilityState={{ checked: autoplay }}
        onPress={() => setAutoplay(!autoplay)}
        style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8 }}
      >
        <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
          <Switch
            value={autoplay}
            trackColor={{ true: theme.blue, false: theme.input }}
            thumbColor="#ffffff"
          />
        </View>
        <Text size="sm" weight="medium" numberOfLines={1} maxFontSizeMultiplier={1.25}>
          Autoplay
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={"Furigana, " + selected?.label}
        onPress={() => setOpen(true)}
        style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 6 }}
      >
        <Text size="sm" weight="medium" numberOfLines={1} maxFontSizeMultiplier={1.25}>
          Furigana
        </Text>
        <Text size="sm" weight="semibold" tone="primary" numberOfLines={1} maxFontSizeMultiplier={1.25}>
          {short[mode]}
        </Text>
        <ChevronDown size={16} color={theme.primary} />
      </Pressable>
      <Sheet open={open} onClose={() => setOpen(false)} title="Furigana">
        {furiganaOptions.map((option) => (
          <Row
            key={option.value}
            title={option.label}
            selected={option.value === mode}
            onPress={() => {
              setMode(option.value)
              setOpen(false)
            }}
          />
        ))}
      </Sheet>
    </View>
  )
}
