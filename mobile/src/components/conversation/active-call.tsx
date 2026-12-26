import { View } from "react-native"
import { useKeepAwake } from "expo-keep-awake"
import { Captions, Mic, MicOff, PhoneOff } from "lucide-react-native"
import { ReadingText } from "@/components/reading-text"
import { Button, Heading, Screen, Text } from "@/components/ui"
import { useTranscriptShown } from "@/hooks/use-conversation"
import type { Assistant } from "@/lib/conversation/assistants"
import type { CallSession, CallState } from "@/lib/conversation/call-session"
import { gutter } from "@/lib/theme"
import { CallPanel } from "./call-panel"
import { Meaning } from "./meaning"
import { Transcript } from "./transcript"

export function ActiveCall({
  assistant,
  session,
  state,
}: {
  assistant: Assistant
  session: CallSession
  state: CallState
}) {
  useKeepAwake("conversation", { suppressDeactivateWarnings: true })
  const [shown, setShown] = useTranscriptShown()
  const finishing = state.status === "finishing"
  const started = state.startedAt !== null
  return (
    <Screen
      title="Conversation"
      back={!finishing}
      onBack={() => void session.end()}
      scroll={false}
      padded={false}
      footer={
        <View style={{ flexDirection: "row", gap: 12 }}>
          {started && (
            <Button
              title={state.muted ? "Unmute" : "Mute"}
              icon={state.muted ? MicOff : Mic}
              variant="outline"
              style={{ flex: 1 }}
              disabled={finishing || state.status === "connecting"}
              onPress={() => session.setMuted(!state.muted)}
            />
          )}
          <Button
            title={finishing ? "Finishing…" : started ? "End call" : "Cancel call"}
            icon={PhoneOff}
            variant="destructive"
            style={{ flex: 1 }}
            loading={finishing}
            onPress={() => void session.end()}
          />
        </View>
      }
    >
      <CallPanel name={assistant.name} session={session} state={state} />
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingLeft: gutter,
          paddingRight: 12,
          paddingTop: 6,
        }}
      >
        <Heading size="lg">Live transcript</Heading>
        <Button
          title={shown ? "Hide" : "Show"}
          accessibilityLabel={shown ? "Hide transcript" : "Show transcript"}
          icon={Captions}
          variant="ghost"
          onPress={() => setShown(!shown)}
        />
      </View>
      {shown ? (
        <Transcript messages={state.messages} live />
      ) : (
        <View style={{ paddingHorizontal: gutter, paddingTop: 10, gap: 12 }}>
          <Text size="sm" tone="mutedForeground">
            The transcript is still saved when the call ends.
          </Text>
          <ReadingText text={assistant.example} size="xl" weight="semibold" />
          <Meaning>{assistant.meaning}</Meaning>
        </View>
      )}
    </Screen>
  )
}
