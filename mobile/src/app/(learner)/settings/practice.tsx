import { useState } from "react"
import { View } from "react-native"
import { useAuth } from "@clerk/expo"
import { useLocalSearchParams } from "expo-router"
import { PracticeDefaults } from "@/components/settings/practice-defaults"
import { WordBuilderSettings } from "@/components/settings/word-builder-settings"
import { Loading, Screen, Select, SwitchRow } from "@/components/ui"
import { useAutoAdvanceSetting } from "@/hooks/use-auto-advance"
import { useUserSettings } from "@/hooks/use-settings"
import { playStudySound, stopStudySound, useSoundSetting } from "@/lib/study-sounds"

const activities = [
  { value: "words", label: "Word flashcards" },
  { value: "kanji", label: "Kanji flashcards" },
  { value: "grammar", label: "Grammar quiz" },
  { value: "reading", label: "Reading quiz" },
  { value: "word-builder", label: "Word builder" },
] as const

export default function Practice() {
  const { userId } = useAuth()
  const { activity: initial } = useLocalSearchParams<{ activity?: string }>()
  const settings = useUserSettings()
  const [sounds, setSounds] = useSoundSetting()
  const [autoAdvance, setAutoAdvance] = useAutoAdvanceSetting()
  const [selected, setSelected] = useState(
    () => activities.find(({ value }) => value === initial)?.value ?? "words",
  )
  const level = settings.data?.current_jlpt_level ?? 5
  const label = activities.find(({ value }) => value === selected)?.label ?? ""
  return (
    <Screen title="Practice">
      {!userId || settings.isLoading ? (
        <Loading label="Loading practice settings…" />
      ) : (
        <View style={{ gap: 20 }}>
          <SwitchRow
            title="Study sounds"
            value={sounds}
            onChange={(enabled) => {
              setSounds(enabled)
              if (enabled) void playStudySound("correct")
              else stopStudySound()
            }}
          />
          <SwitchRow title="Move on after a correct answer" value={autoAdvance} onChange={setAutoAdvance} />
          <Select label="Practice activity" value={selected} options={activities} onChange={setSelected} />
          {selected === "word-builder" ? (
            <WordBuilderSettings />
          ) : (
            <PracticeDefaults key={selected} subject={selected} label={label} level={level} userId={userId} />
          )}
        </View>
      )}
    </Screen>
  )
}
