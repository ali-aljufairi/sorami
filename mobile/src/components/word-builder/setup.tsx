import { ArrowRight } from "lucide-react-native"
import { View } from "react-native"
import { useWordBuilderPreferences } from "@/hooks/use-word-builder"
import { useTheme } from "@/lib/theme"
import type { WordBuilderConfig } from "@/types/api"
import { LearnerMochi } from "@/components/mochi"
import { Button, Screen, Select, SwitchRow, Text } from "@/components/ui"

const switches = [
  ["show_hints", "Show meanings and readings"],
  ["auto_validate", "Check words as I build"],
  ["auto_clear_on_success", "Clear the slots after a correct word"],
] as const
const levels = [5, 4, 3, 2, 1].map((value) => ({ value, label: "N" + value }))
const times = [3, 5, 10].map((minutes) => ({ value: minutes * 60, label: minutes + " minutes" }))

type Props = { onStart: (config: WordBuilderConfig) => void; loading: boolean; failed: boolean }

export function WordBuilderSetup({ onStart, loading, failed }: Props) {
  const theme = useTheme()
  const { preferences, setPreferences, isLoading } = useWordBuilderPreferences()
  function start() {
    setPreferences(preferences)
    onStart({ jlpt_level: preferences.jlpt_level, time_limit: preferences.time_limit })
  }
  return (
    <Screen
      title="Word Builder"
      footer={
        <View style={{ gap: 10 }}>
          {failed && (
            <Text tone="destructive" accessibilityLiveRegion="assertive">
              Couldn’t load a playable set. Try again or pick a different level.
            </Text>
          )}
          <Button
            title={loading ? "Preparing…" : "Start game"}
            loading={loading}
            disabled={isLoading}
            trailing={<ArrowRight size={19} color={theme.primaryForeground} />}
            onPress={start}
          />
        </View>
      }
    >
      <View style={{ gap: 20 }}>
        <View
          style={{
            backgroundColor: theme.blue,
            paddingHorizontal: 20,
            paddingVertical: 14,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Text ja weight="bold" size={48} style={{ color: "#ffffff" }}>
            熟語
          </Text>
          <LearnerMochi pose="think" width={110} />
        </View>
        <View style={{ flexDirection: "row", gap: 14 }}>
          <View style={{ flex: 1 }}>
            <Select
              label="JLPT level"
              value={preferences.jlpt_level}
              options={levels}
              disabled={loading}
              onChange={(jlpt_level) => setPreferences({ ...preferences, jlpt_level })}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Select
              label="Time limit"
              value={preferences.time_limit}
              options={times}
              disabled={loading}
              onChange={(time_limit) => setPreferences({ ...preferences, time_limit })}
            />
          </View>
        </View>
        <View>
          {switches.map(([key, title]) => (
            <SwitchRow
              key={key}
              title={title}
              value={preferences[key]}
              disabled={loading}
              onChange={(value) => setPreferences({ ...preferences, [key]: value })}
            />
          ))}
        </View>
      </View>
    </Screen>
  )
}
