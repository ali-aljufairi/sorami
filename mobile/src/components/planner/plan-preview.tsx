import { View } from "react-native"
import { MixedText } from "@/components/markdown"
import { Heading, Text } from "@/components/ui"

export type PlanResult = {
  email_sent?: boolean
  email_recipient?: string | null
  learning_plan?: {
    current_level_assessment?: string
    weak_areas_summary?: string
    short_term_goals?: string[]
    medium_term_goals?: string[]
    long_term_goals?: string[]
    study_tips?: string[]
  }
  next_steps?: string[]
}

export function PlanPreview({ result }: { result: PlanResult }) {
  const plan = result.learning_plan
  const intro = [plan?.current_level_assessment, plan?.weak_areas_summary].filter(
    (text): text is string => typeof text === "string" && !!text.trim(),
  )
  const sections = (
    [
      ["This week", plan?.short_term_goals],
      ["This month", plan?.medium_term_goals],
      ["In three months", plan?.long_term_goals],
      ["Study tips", plan?.study_tips],
      ["Next steps", result.next_steps],
    ] as const
  ).map(([title, items]) => ({
    title,
    lines: Array.isArray(items) ? items.filter((item) => typeof item === "string" && item.trim()) : [],
  }))
  return (
    <View style={{ gap: 20 }}>
      {intro.map((text) => (
        <MixedText key={text} text={text} />
      ))}
      {sections
        .filter(({ lines }) => lines.length)
        .map(({ title, lines }) => (
          <View key={title} style={{ gap: 6 }}>
            <Heading size="lg">{title}</Heading>
            {lines.map((line, index) => (
              <View key={index} style={{ flexDirection: "row", gap: 10 }}>
                <Text tone="primary">•</Text>
                <MixedText text={line} style={{ flex: 1 }} />
              </View>
            ))}
          </View>
        ))}
    </View>
  )
}
