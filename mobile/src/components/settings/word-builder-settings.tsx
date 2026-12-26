import { useState } from "react"
import { View } from "react-native"
import { Button, Select, SwitchRow, Text, toast, UnderlineTabs } from "@/components/ui"
import { useWordBuilderPreferences } from "@/hooks/use-word-builder"

const levels = [5, 4, 3, 2, 1].map((value) => ({ value, label: `N${value}` }))
const limits = [
  { value: 180, label: "3 minutes" },
  { value: 300, label: "5 minutes" },
  { value: 600, label: "10 minutes" },
] as const
const options = [
  { key: "show_hints", name: "Show meanings and readings" },
  { key: "auto_validate", name: "Check words as I build" },
  { key: "auto_clear_on_success", name: "Clear the slots after a correct word" },
] as const

export function WordBuilderSettings() {
  const { preferences, setPreferences } = useWordBuilderPreferences()
  const [draft, setDraft] = useState(preferences)
  return (
    <View style={{ gap: 20 }}>
      <View>
        <Text size="sm" weight="semibold">
          JLPT level
        </Text>
        <UnderlineTabs
          label="JLPT level"
          options={levels}
          value={draft.jlpt_level}
          onChange={(jlpt_level) => setDraft({ ...draft, jlpt_level })}
        />
      </View>
      <Select
        label="Time limit"
        value={draft.time_limit}
        options={limits}
        onChange={(time_limit) => setDraft({ ...draft, time_limit })}
      />
      <View>
        {options.map(({ key, name }) => (
          <SwitchRow
            key={key}
            title={name}
            value={draft[key]}
            onChange={(value) => setDraft({ ...draft, [key]: value })}
          />
        ))}
      </View>
      <Button
        title="Save practice settings"
        onPress={() => {
          setPreferences(draft)
          toast("Word builder settings saved.")
        }}
      />
    </View>
  )
}
