import { memo } from "react"
import { View } from "react-native"
import { RotateCcw } from "lucide-react-native"
import { Waiting } from "@/components/chat/waiting"
import { Markdown, MixedText } from "@/components/markdown"
import { LearnerMochi } from "@/components/mochi"
import { Button, Row, Text } from "@/components/ui"
import type { CoachTurn } from "@/lib/coach"
import { useTheme } from "@/lib/theme"

export const TurnView = memo(function TurnView({
  turn,
  onRetry,
  onOpen,
}: {
  turn: CoachTurn
  onRetry?: (turn: CoachTurn) => void
  onOpen: (href: string) => void
}) {
  const theme = useTheme()
  return (
    <View style={{ paddingBottom: 24, gap: 20 }}>
      {!!turn.question && (
        <View
          accessibilityLabel={"You: " + turn.question}
          style={{
            alignSelf: "flex-end",
            maxWidth: "88%",
            backgroundColor: theme.secondary,
            paddingHorizontal: 14,
            paddingVertical: 10,
          }}
        >
          <MixedText text={turn.question} />
        </View>
      )}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <LearnerMochi pose={turn.status ? "think" : "hello"} width={34} />
        <View style={{ flex: 1, gap: 8 }}>
          {!!turn.answer && <Markdown>{turn.answer}</Markdown>}
          {turn.status && !turn.answer && <Waiting label={turn.status} />}
          {turn.links.map((link) => (
            <Row key={link.href} title={link.label} onPress={() => onOpen(link.href)} />
          ))}
          {turn.error && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Text tone="mutedForeground" accessibilityRole="alert" style={{ flex: 1 }}>
                {turn.error}
              </Text>
              {turn.needsPlan ? (
                <Button title="See plans" variant="ghost" onPress={() => onOpen("/pricing")} />
              ) : (
                onRetry && (
                  <Button title="Retry" variant="ghost" icon={RotateCcw} onPress={() => onRetry(turn)} />
                )
              )}
            </View>
          )}
        </View>
      </View>
    </View>
  )
})
