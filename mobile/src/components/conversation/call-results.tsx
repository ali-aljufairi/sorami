import { View } from "react-native"
import { useRouter } from "expo-router"
import { Mochi } from "@/components/mochi"
import { Button, Heading, Screen, Text } from "@/components/ui"
import type { CallState } from "@/lib/conversation/call-session"
import { newStudySessionPath } from "@/lib/study-session-path"
import { gutter, useTheme } from "@/lib/theme"
import { callClock } from "./call-panel"
import { Transcript } from "./transcript"

export function CallResults({
  name,
  state,
  onRetry,
}: {
  name: string
  state: CallState
  onRetry: () => void
}) {
  const theme = useTheme()
  const router = useRouter()
  const saved = state.save === "saved"
  const status =
    state.save === "saving"
      ? "Saving your conversation…"
      : state.save === "refused"
        ? "This conversation couldn’t be saved. Your plan or monthly allowance doesn’t cover it."
        : "We couldn’t confirm your conversation was saved. The transcript is still here."
  return (
    <Screen
      title="Conversation"
      scroll={false}
      padded={false}
      footer={
        <View style={{ gap: 8 }}>
          {state.save === "failed" || state.save === "saving" ? (
            <Button title="Retry save" loading={state.save === "saving"} onPress={onRetry} />
          ) : (
            <Button
              title="New conversation"
              onPress={() => router.replace(newStudySessionPath("companion-study"))}
            />
          )}
          <Button title="Go to Study" variant="ghost" onPress={() => router.navigate("/study")} />
        </View>
      }
    >
      <Transcript
        messages={state.messages.filter((message) => !message.partial)}
        header={
          <View>
            <View
              style={{
                marginHorizontal: -gutter,
                paddingHorizontal: gutter,
                paddingVertical: 18,
                backgroundColor: theme.secondary,
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
              }}
            >
              <View style={{ flex: 1, gap: 6 }}>
                <Heading>{callClock(state.seconds)}</Heading>
                <Text weight="semibold">{name}</Text>
                {state.notice && <Text>{state.notice}</Text>}
                {!saved && <Text accessibilityLiveRegion="polite">{status}</Text>}
              </View>
              <Mochi pose={saved ? "cheer" : "think"} width={100} />
            </View>
            <Heading size="lg" style={{ marginTop: 16 }}>
              Transcript
            </Heading>
          </View>
        }
      />
    </Screen>
  )
}
