import { useState } from "react"
import { View } from "react-native"
import { useRouter } from "expo-router"
import { useNaturalVoice } from "@/components/audio-button"
import { furiganaOptions, useFuriganaMode } from "@/components/reading-text"
import { Button, Field, Heading, Screen, Select, SwitchRow, Text, toast } from "@/components/ui"
import { useUpdateSettings, type SettingsPatch, type UserSettings } from "@/hooks/use-settings"
import { timeZoneOptions } from "./time-zones"

export const levels = [
  { value: 5, label: "JLPT N5", detail: "Beginner" },
  { value: 4, label: "JLPT N4", detail: "Elementary" },
  { value: 3, label: "JLPT N3", detail: "Intermediate" },
  { value: 2, label: "JLPT N2", detail: "Upper intermediate" },
  { value: 1, label: "JLPT N1", detail: "Advanced" },
]
const languages = [
  { value: "en", label: "English" },
  { value: "ja", label: "日本語" },
]

type Draft = Omit<SettingsPatch, "daily_review_target"> & { daily_review_target?: string }

export function LearningForm({ saved }: { saved: UserSettings }) {
  const router = useRouter()
  const save = useUpdateSettings()
  const voice = useNaturalVoice()
  const [furigana, setFurigana] = useFuriganaMode()
  const [draft, setDraft] = useState<Draft>({})
  const current = { ...saved, ...draft }
  const target = Number(current.daily_review_target)
  const valid = Number.isInteger(target) && target >= 1 && target <= 100
  const changes: SettingsPatch = {}
  if (target !== saved.daily_review_target) changes.daily_review_target = target
  if (current.hide_english !== saved.hide_english) changes.hide_english = current.hide_english
  if (current.current_jlpt_level !== saved.current_jlpt_level)
    changes.current_jlpt_level = current.current_jlpt_level
  if (current.ui_language !== saved.ui_language) changes.ui_language = current.ui_language
  if (current.timezone !== saved.timezone) changes.timezone = current.timezone
  const changed = Object.keys(changes).length > 0
  const busy = save.isPending

  function edit(fields: Draft) {
    save.reset()
    setDraft((previous) => ({ ...previous, ...fields }))
  }
  function submit() {
    if (!valid || !changed || busy) return
    save.mutate(changes, {
      onSuccess: () => {
        setDraft({})
        toast("Changes saved.")
      },
    })
  }

  return (
    <Screen
      title="Learning"
      footer={
        changed ? (
          <View style={{ gap: 10 }}>
            {save.isError && (
              <Text size="sm" tone="destructive" accessibilityRole="alert">
                Couldn’t save your changes. Please try again.
              </Text>
            )}
            <View style={{ flexDirection: "row", gap: 12 }}>
              <Button
                title="Discard"
                variant="outline"
                disabled={busy}
                style={{ flex: 1 }}
                onPress={() => {
                  save.reset()
                  setDraft({})
                }}
              />
              <Button
                title="Save changes"
                disabled={!valid}
                loading={busy}
                style={{ flex: 1 }}
                onPress={submit}
              />
            </View>
          </View>
        ) : undefined
      }
    >
      <View style={{ gap: 20 }}>
        <Heading size="lg">Study goals</Heading>
        <View>
          <Select
            label="Level"
            value={current.current_jlpt_level}
            options={levels}
            disabled={busy}
            onChange={(current_jlpt_level) => edit({ current_jlpt_level })}
          />
          <Button
            title="Find my level"
            variant="ghost"
            style={{ alignSelf: "flex-start" }}
            onPress={() => router.push("/study/level-test")}
          />
        </View>
        <Field
          label="Cards to review each day (1 to 100)"
          value={String(current.daily_review_target)}
          keyboardType="number-pad"
          maxLength={3}
          editable={!busy}
          error={valid ? undefined : "Enter a whole number from 1 to 100."}
          onChangeText={(daily_review_target) => edit({ daily_review_target })}
        />
        <Select label="Furigana" value={furigana} options={furiganaOptions} onChange={setFurigana} />
        <View>
          <SwitchRow
            title="Hide English translations"
            value={current.hide_english}
            disabled={busy}
            onChange={(hide_english) => edit({ hide_english })}
          />
          {voice.available && (
            <SwitchRow
              title="Natural pronunciation"
              detail="The Japanese you play is sent to OpenAI."
              value={voice.enabled}
              onChange={voice.set}
            />
          )}
        </View>
        <Heading size="lg">Language and region</Heading>
        <Select
          label="Mochi’s language"
          value={current.ui_language}
          options={
            languages.some(({ value }) => value === saved.ui_language)
              ? languages
              : [...languages, { value: saved.ui_language, label: saved.ui_language }]
          }
          disabled={busy}
          onChange={(ui_language) => edit({ ui_language })}
        />
        <Select
          label="Time zone"
          value={current.timezone}
          options={timeZoneOptions(saved.timezone)}
          disabled={busy}
          onChange={(timezone) => edit({ timezone })}
        />
      </View>
    </Screen>
  )
}
