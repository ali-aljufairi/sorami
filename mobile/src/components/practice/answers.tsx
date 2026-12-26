import { Pressable, View } from "react-native"
import { Check, X } from "lucide-react-native"
import { ReadingText } from "@/components/reading-text"
import { Text } from "@/components/ui"
import type { Prompt } from "@/lib/practice/session"
import { radius, useTheme } from "@/lib/theme"
import { isJapanese } from "./prompt"

export function Answers({
  prompt,
  answer,
  plain,
  onPick,
}: {
  prompt: Prompt
  answer?: number
  plain: boolean
  onPick: (choice: number) => void
}) {
  const theme = useTheme()
  const answered = answer !== undefined
  return (
    <View accessibilityRole="list" accessibilityLabel="Answer choices" style={{ gap: 10 }}>
      {prompt.options.map((option, i) => {
        const match = answered && prompt.correct === i
        const missed = answered && answer === i && !match
        const Icon = match ? Check : missed ? X : undefined
        const tone = match ? "success" : missed ? "destructive" : "foreground"
        return (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityLabel={
              i + 1 + ". " + option + (match ? ", correct answer" : missed ? ", your answer" : "")
            }
            accessibilityState={{ disabled: answered, selected: answer === i }}
            disabled={answered}
            onPress={() => onPick(i)}
            android_ripple={{ color: theme.sky + "44" }}
            style={({ pressed }) => ({
              minHeight: 58,
              paddingHorizontal: 14,
              paddingVertical: 10,
              flexDirection: "row",
              alignItems: "center",
              gap: 14,
              borderWidth: 1,
              borderRadius: radius,
              borderColor: match
                ? theme.success
                : missed
                  ? theme.destructive
                  : pressed
                    ? theme.primary
                    : theme.input,
              backgroundColor: pressed ? theme.secondary : theme.card,
            })}
          >
            <Text size="sm" weight="medium" tone="mutedForeground" style={{ minWidth: 12 }}>
              {i + 1}
            </Text>
            <View style={{ flex: 1 }}>
              {isJapanese(option) ? (
                <ReadingText text={option} hidden={plain} size={19} tone={tone} />
              ) : (
                <Text size="lg" weight="medium" tone={tone}>
                  {option}
                </Text>
              )}
            </View>
            {Icon && <Icon size={22} color={match ? theme.success : theme.destructive} />}
          </Pressable>
        )
      })}
    </View>
  )
}
