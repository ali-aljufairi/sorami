import { View } from "react-native"
import { Heading, Select, SwitchRow, Text } from "@/components/ui"
import { questionTypes, type Preferences } from "@/lib/practice/preferences"
import { useTheme } from "@/lib/theme"
import { PracticeOptions, TimeTarget } from "./setup-options"
import { SourceFields } from "./setup-source"
import type { SetupContext, SetupState } from "./use-setup"

export function SetupFields({
  setup,
  update,
  progress,
  ...context
}: SetupContext & {
  setup: SetupState
  update: (changes: Partial<Preferences>) => void
  progress?: { answered: number; total: number }
}) {
  const theme = useTheme()
  const { subject, review, draft: p } = context
  const types = subject === "grammar" || subject === "reading" ? questionTypes[subject] : undefined
  const lengths = setup.fields ? [5, 10, 15, 20, 25, 30, 50] : [3, 5, 10, 15, 20, 25, 30]
  return (
    <View style={{ gap: 18 }}>
      {progress && (
        <>
          <Heading size="lg">Applies now</Heading>
          <TimeTarget value={p.timerDuration} update={update} />
          <View style={{ gap: 4, borderTopWidth: 1, borderColor: theme.border, paddingTop: 18 }}>
            <Heading size="lg">Starts a new set</Heading>
            {progress.answered > 0 && (
              <Text size="sm" tone="mutedForeground">
                You’ve answered {progress.answered} of {progress.total}. Starting a new set discards those
                answers.
              </Text>
            )}
          </View>
        </>
      )}
      <SourceFields {...context} setup={setup} update={update} />
      {types && (
        <Select
          label="Question type"
          value={p.questionType}
          options={Object.entries(types).map(([value, label]) => ({
            value: value as Preferences["questionType"],
            label,
          }))}
          onChange={(questionType) => update({ questionType })}
        />
      )}
      <Select
        label="Session length"
        value={p.count}
        options={lengths.map((value) => ({
          value,
          label: value + (setup.fields ? " cards" : " questions"),
        }))}
        onChange={(count) => update({ count })}
      />
      {!review && types && (
        <SwitchRow
          title="Only items due for review"
          value={p.useSRS}
          onChange={(useSRS) => update({ useSRS })}
        />
      )}
      <PracticeOptions {...context} setup={setup} update={update} inSession={!!progress} />
      {setup.invalidFields && (
        <Text tone="destructive" accessibilityRole="alert">
          Choose at least one field for the card and one for the answers.
        </Text>
      )}
    </View>
  )
}
