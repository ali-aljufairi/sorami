import type { ReactNode } from "react"
import { View } from "react-native"
import { PhoneCall } from "lucide-react-native"
import { Mochi } from "@/components/mochi"
import { ReadingText } from "@/components/reading-text"
import { Button, Heading, Row, Screen, Text } from "@/components/ui"
import { assistants, type Assistant } from "@/lib/conversation/assistants"
import { gutter, useTheme } from "@/lib/theme"
import { Meaning } from "./meaning"

export function ScenarioPicker({
  assistant,
  onChange,
  onStart,
  onReload,
  page,
  error,
  usage,
}: {
  assistant: Assistant
  onChange: (id: string) => void
  onStart: () => void
  onReload: () => void
  page: "loading" | "ready" | "unavailable"
  error: string | null
  usage?: ReactNode
}) {
  const theme = useTheme()
  const problem =
    page === "unavailable" ? "Couldn’t load voice calls. Check your connection and try again." : error
  return (
    <Screen
      title="Conversation"
      footer={
        <View style={{ gap: 10 }}>
          {problem && (
            <Text tone="destructive" weight="medium" accessibilityRole="alert">
              {problem}
            </Text>
          )}
          {page === "unavailable" ? (
            <Button title="Try again" onPress={onReload} />
          ) : (
            <Button
              title={page === "loading" ? "Preparing call…" : "Start call"}
              icon={PhoneCall}
              variant="sun"
              loading={page === "loading"}
              onPress={onStart}
            />
          )}
          <Text size="sm" tone="mutedForeground">
            Talk to an AI partner using your microphone. Your transcript is saved when the call ends.
          </Text>
        </View>
      }
    >
      <View
        style={{
          marginHorizontal: -gutter,
          marginTop: -20,
          paddingHorizontal: gutter,
          paddingVertical: 20,
          backgroundColor: theme.secondary,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
        }}
      >
        <View style={{ flex: 1, gap: 6 }} accessibilityLiveRegion="polite">
          <ReadingText text={assistant.example} size="xl" weight="semibold" />
          <Meaning key={assistant.id}>{assistant.meaning}</Meaning>
        </View>
        <Mochi pose="hello" width={104} />
      </View>
      {usage}
      <Heading size="xl" style={{ marginTop: 22, marginBottom: 4 }}>
        Choose a scenario
      </Heading>
      {assistants.map((option) => (
        <Row
          key={option.id}
          title={option.name}
          selected={option.id === assistant.id}
          onPress={() => onChange(option.id)}
        />
      ))}
    </Screen>
  )
}
