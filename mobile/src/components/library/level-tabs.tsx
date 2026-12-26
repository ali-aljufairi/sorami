import { Pressable, View } from "react-native"
import { Text } from "@/components/ui"
import { levels } from "@/lib/library/filters"
import { useTheme } from "@/lib/theme"

export function LevelTabs({
  selected,
  onChange,
}: {
  selected: string[]
  onChange: (levels: string[]) => void
}) {
  const theme = useTheme()
  const all = !selected.length || selected.length === levels.length
  function toggle(level: string) {
    if (all) return onChange([level])
    onChange(selected.includes(level) ? selected.filter((item) => item !== level) : [...selected, level])
  }
  return (
    <View
      accessibilityLabel="JLPT levels, select one or more"
      style={{ flexDirection: "row", borderBottomWidth: 1, borderColor: theme.border }}
    >
      {["All", ...levels].map((level) => {
        const active = level === "All" ? all : !all && selected.includes(level)
        return (
          <Pressable
            key={level}
            accessibilityRole="button"
            accessibilityLabel={level === "All" ? "All levels" : "JLPT " + level}
            accessibilityState={{ selected: active }}
            onPress={() => (level === "All" ? onChange([]) : toggle(level))}
            style={{
              flex: 1,
              maxWidth: 88,
              minHeight: 48,
              alignItems: "center",
              justifyContent: "center",
              borderBottomWidth: 2,
              borderColor: active ? theme.primary : "transparent",
            }}
          >
            <Text weight="semibold" tone={active ? "primary" : "mutedForeground"} numberOfLines={1}>
              {level}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}
