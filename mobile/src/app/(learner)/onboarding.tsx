import { useState } from "react"
import { View } from "react-native"
import { useAuth } from "@clerk/expo"
import { useLocalSearchParams, useRouter } from "expo-router"
import { Mochi } from "@/components/mochi"
import { levels } from "@/components/settings/learning-form"
import { Button, Failed, Field, Heading, Loading, Row, Screen, Text } from "@/components/ui"
import { useUpdateSettings, useUserSettings, type SettingsPatch } from "@/hooks/use-settings"
import { getLesson, lessons } from "@/lib/intro-lessons"
import { finishSignup } from "@/lib/library/completion"

export default function Onboarding() {
  const router = useRouter()
  const { userId } = useAuth()
  const { course, completed } = useLocalSearchParams<{ course?: string; completed?: string }>()
  const query = useUserSettings()
  const save = useUpdateSettings()
  const source = getLesson(course ?? "")
  const [selection, setSelection] = useState(source)
  const [target, setTarget] = useState<string>()
  const [leaving, setLeaving] = useState(false)
  const settings = query.data
  const busy = save.isPending || leaving
  const count = target ?? String(settings?.daily_review_target ?? 20)
  const daily = Number(count)
  const valid = Number.isInteger(daily) && daily >= 1 && daily <= 100
  const chosen =
    selection ?? lessons.find((lesson) => lesson.level === settings?.current_jlpt_level) ?? lessons[0]
  const finished = completed === "1" && source?.slug === chosen.slug

  async function submit() {
    if (!settings || busy || !valid) return
    const level = chosen.level || 5
    const updates: SettingsPatch = {}
    if (settings.current_jlpt_level !== level) updates.current_jlpt_level = level
    if (settings.daily_review_target !== daily) updates.daily_review_target = daily
    setLeaving(true)
    if (Object.keys(updates).length) {
      try {
        await save.mutateAsync(updates)
      } catch {
        setLeaving(false)
        return
      }
    }
    if (userId && finished) finishSignup(chosen.slug, userId)
    router.replace(finished ? "/dashboard" : `/learn/${chosen.slug}`)
  }

  return (
    <Screen
      title="Learning goals"
      footer={
        <View style={{ gap: 4 }}>
          {save.isError && (
            <Text size="sm" tone="destructive" accessibilityRole="alert">
              Your goal wasn’t saved. Check your connection and try again.
            </Text>
          )}
          {settings && (
            <Button
              title={busy ? "Saving…" : finished ? "Save and go to Today" : "Save and start lesson"}
              variant="sun"
              loading={busy}
              disabled={!valid}
              onPress={() => void submit()}
            />
          )}
          <Button
            title="Skip for now"
            variant="ghost"
            disabled={busy}
            onPress={() => router.replace("/dashboard")}
          />
        </View>
      }
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingBottom: 16 }}>
        <Heading size="xl" style={{ flex: 1 }}>
          Choose your level
        </Heading>
        <Mochi pose="think" width={104} />
      </View>
      {settings ? (
        <>
          <View accessibilityRole="radiogroup" accessibilityLabel="Choose your level">
            {lessons.map((lesson) => (
              <Row
                key={lesson.slug}
                title={lesson.name}
                detail={levels.find(({ value }) => value === lesson.level)?.detail}
                selected={chosen.slug === lesson.slug}
                onPress={() => {
                  if (!busy) setSelection(lesson)
                }}
              />
            ))}
          </View>
          <Button
            title="Find my level"
            variant="ghost"
            disabled={busy}
            style={{ alignSelf: "flex-start" }}
            onPress={() => router.push("/study/level-test")}
          />
          <View style={{ paddingTop: 20 }}>
            <Field
              label="Cards to review each day (1 to 100)"
              error={valid ? undefined : "Enter a whole number from 1 to 100."}
              value={count}
              keyboardType="number-pad"
              maxLength={3}
              editable={!busy}
              onChangeText={setTarget}
            />
          </View>
        </>
      ) : query.isError ? (
        <Failed message="We couldn’t load your current goal." onRetry={() => void query.refetch()} />
      ) : (
        <Loading label="Loading your preferences…" />
      )}
    </Screen>
  )
}
