import { View } from "react-native"
import { ArrowRight } from "lucide-react-native"
import { Mochi } from "@/components/mochi"
import { Button, Screen, Text } from "@/components/ui"
import type { Practice } from "@/hooks/use-practice"
import { subjects } from "@/lib/practice/session"
import { useTheme } from "@/lib/theme"
import { SetupFields } from "./setup-fields"
import { useSetup, type SetupContext } from "./use-setup"

function Banner({ subject }: Pick<SetupContext, "subject">) {
  const theme = useTheme()
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 24,
        paddingVertical: 10,
        marginBottom: 20,
        backgroundColor: theme.blue,
      }}
    >
      <Text ja weight="bold" size={46} maxFontSizeMultiplier={1.2} style={{ color: "#ffffff" }}>
        {subjects[subject].jp}
      </Text>
      <Mochi pose="hello" width={96} />
    </View>
  )
}

export function Setup({
  title,
  practice,
  onStart,
  ...options
}: Omit<SetupContext, "draft"> & { title: string; practice: Practice; onStart: () => void }) {
  const theme = useTheme()
  const context = { ...options, draft: practice.draft }
  const setup = useSetup(context)
  const { session, starting, startError } = practice
  return (
    <Screen
      title={session ? "Practice settings" : title}
      onBack={session ? practice.resume : undefined}
      footer={
        <View style={{ gap: 10 }}>
          {startError && (
            <Text size="sm" tone="destructive" accessibilityRole="alert" accessibilityLiveRegion="polite">
              {startError}
            </Text>
          )}
          <View style={{ flexDirection: "row", gap: 10 }}>
            {session && (
              <Button title="Resume" disabled={starting} onPress={practice.resume} style={{ flex: 1 }} />
            )}
            <Button
              title={
                starting
                  ? "Preparing…"
                  : session
                    ? "Start new set"
                    : options.review
                      ? "Start review"
                      : "Start practice"
              }
              variant={session ? "outline" : "sun"}
              loading={starting}
              disabled={setup.blocked}
              onPress={onStart}
              trailing={!session && !starting ? <ArrowRight size={20} color={theme.ink} /> : undefined}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      }
    >
      {!session && <Banner subject={options.subject} />}
      <View pointerEvents={starting ? "none" : "auto"} style={{ opacity: starting ? 0.6 : 1 }}>
        <SetupFields
          {...context}
          setup={setup}
          update={practice.update}
          progress={session ? { answered: practice.picks.length, total: session.prompts.length } : undefined}
        />
      </View>
    </Screen>
  )
}
