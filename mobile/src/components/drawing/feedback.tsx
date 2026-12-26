import { View } from "react-native"
import type { WritingFeedback } from "@/hooks/use-drawing"
import { useTheme } from "@/lib/theme"
import { Heading, Text } from "@/components/ui"

export function DrawingFeedback({ result }: { result: WritingFeedback }) {
  const theme = useTheme()
  const recognized = result.recognized_text ?? result.transcription
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ borderTopWidth: 1, borderColor: theme.border, paddingTop: 14, gap: 8 }}
    >
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 16 }}>
        <Heading size="lg">Feedback</Heading>
        {!!result.grade && (
          <Text weight="semibold" tone="primary">
            Grade {result.grade}
          </Text>
        )}
        {result.accuracy != null && <Text weight="semibold">{result.accuracy.toFixed(1)}% accuracy</Text>}
      </View>
      {!!recognized && (
        <Text>
          Recognized　
          <Text ja>{recognized}</Text>
        </Text>
      )}
      <Text selectable>{result.feedback}</Text>
    </View>
  )
}
