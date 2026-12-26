import { useState } from "react"
import { Pressable, View } from "react-native"
import { useRouter } from "expo-router"
import { Mochi } from "@/components/mochi"
import { Button, Heading, Screen, Select, Text, toast } from "@/components/ui"
import type { LevelTestOverview, LevelTestResult } from "@/hooks/use-level-test"
import { useUpdateSettings, useUserSettings } from "@/hooks/use-settings"
import { useTheme } from "@/lib/theme"
import { PastResults } from "./past-results"
import { QuestionText } from "./question-text"

const skillNames = { vocabulary: "Vocabulary", kanji: "Kanji", grammar: "Grammar", reading: "Reading" }
const standings = { strong: "Strong", steady: "", weak: "Needs work" }
const levels = [5, 4, 3, 2, 1].map((value) => ({ value, label: `N${value}` }))
const firstMissed = 5

function Missed({ question }: { question: LevelTestResult["missed"][number] }) {
  const theme = useTheme()
  const [open, setOpen] = useState(false)
  const { prompt, target, passage, choices, correct, choice } = question
  return (
    <View style={{ gap: 8, paddingVertical: 16, borderBottomWidth: 1, borderColor: theme.border }}>
      <QuestionText prompt={prompt} target={target} size={18} />
      {passage && (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            onPress={() => setOpen(!open)}
            style={{ minHeight: 48, justifyContent: "center" }}
          >
            <Text weight="semibold" tone="primary">
              {open ? "Hide passage" : "Show passage"}
            </Text>
          </Pressable>
          {open && <Text ja>{passage}</Text>}
        </>
      )}
      {[
        { label: "Answer", text: choices[correct], ja: true },
        { label: "You chose", text: choice === null ? "I don’t know" : choices[choice], ja: choice !== null },
      ].map(({ label, text, ja }) => (
        <View key={label} style={{ flexDirection: "row", gap: 12 }}>
          <Text tone="mutedForeground" style={{ width: 82 }}>
            {label}
          </Text>
          <Text ja={ja} weight={label === "Answer" ? "semibold" : "regular"} style={{ flex: 1 }}>
            {text}
          </Text>
        </View>
      ))}
    </View>
  )
}

export function LevelTestResultView({
  result,
  past,
  starting,
  startFailed,
  onRetake,
}: {
  result: LevelTestResult
  past: LevelTestOverview["results"]
  starting: boolean
  startFailed: boolean
  onRetake: () => void
}) {
  const router = useRouter()
  const theme = useTheme()
  const settings = useUserSettings()
  const save = useUpdateSettings()
  const [all, setAll] = useState(false)
  const [level, setLevel] = useState(result.level || 5)
  const current = settings.data?.current_jlpt_level
  const missed = all ? result.missed : result.missed.slice(0, firstMissed)

  return (
    <Screen
      title="Level test"
      footer={
        <View style={{ gap: 6 }}>
          {save.isError && (
            <Text size="sm" tone="destructive" accessibilityRole="alert">
              Your level wasn’t saved. Please try again.
            </Text>
          )}
          {level === current ? (
            <Button
              title={result.level ? "Choose an activity" : "Start the first lesson"}
              onPress={() => router.navigate(result.level ? "/study" : "/learn/hiragana")}
            />
          ) : (
            !!current && (
              <>
                <Button
                  title={`Set my level to N${level}`}
                  loading={save.isPending}
                  onPress={() =>
                    save.mutate(
                      { current_jlpt_level: level },
                      { onSuccess: () => toast(`Your level is set to N${level}.`) },
                    )
                  }
                />
                <Button
                  title={`Keep N${current}`}
                  variant="ghost"
                  disabled={save.isPending}
                  onPress={() => router.navigate("/study")}
                />
              </>
            )
          )}
        </View>
      }
    >
      <View style={{ gap: 28 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flex: 1, gap: 8 }}>
            <Heading>
              {result.level ? `Your level is around N${result.level}` : "Start with the basics"}
            </Heading>
            <Text>This is an estimate, not an official JLPT score.</Text>
          </View>
          <Mochi pose="cheer" width={112} />
        </View>
        {!!current && (
          <Select
            label="Your JLPT level"
            value={level}
            options={levels}
            disabled={save.isPending}
            onChange={(value) => {
              save.reset()
              setLevel(value)
            }}
          />
        )}
        <View>
          <Heading size="lg">Skills</Heading>
          {result.skills
            .filter(({ total }) => total > 0)
            .map(({ skill, correct, total, standing }) => (
              <View
                key={skill}
                accessible
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  minHeight: 48,
                  borderBottomWidth: 1,
                  borderColor: theme.border,
                }}
              >
                <Text weight="semibold" style={{ flex: 1 }}>
                  {skillNames[skill]}
                </Text>
                <Text style={{ width: 64, fontVariant: ["tabular-nums"] }}>
                  {correct} of {total}
                </Text>
                <Text
                  weight="medium"
                  tone={standing === "weak" ? "destructive" : "success"}
                  style={{ width: 92, textAlign: "right" }}
                >
                  {standings[standing]}
                </Text>
              </View>
            ))}
        </View>
        {missed.length > 0 && (
          <View>
            <Heading size="lg">Missed questions</Heading>
            {missed.map((question, i) => (
              <Missed key={i} question={question} />
            ))}
            {!all && result.missed.length > firstMissed && (
              <Button
                title={`Show all ${result.missed.length}`}
                variant="ghost"
                style={{ alignSelf: "flex-start" }}
                onPress={() => setAll(true)}
              />
            )}
          </View>
        )}
        <PastResults results={past} />
        <View>
          <Button
            title="Take the test again"
            variant="ghost"
            loading={starting}
            style={{ alignSelf: "flex-start", paddingHorizontal: 0 }}
            onPress={onRetake}
          />
          {startFailed && (
            <Text size="sm" tone="destructive" accessibilityRole="alert">
              We couldn’t start the test. Please try again.
            </Text>
          )}
        </View>
      </View>
    </Screen>
  )
}
