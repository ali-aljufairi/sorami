import { View } from "react-native"
import { RefreshCw } from "lucide-react-native"
import { useTheme } from "@/lib/theme"
import { LearnerMochi } from "@/components/mochi"
import { Translation } from "@/components/study-hub/translation"
import { Button, Text } from "@/components/ui"

export const ideas = [
  { japanese: "窓辺の猫", english: "A cat by the window", prompt: "What can the cat see outside?" },
  { japanese: "雨の日の駅", english: "A station in the rain", prompt: "Who’s waiting on the platform?" },
  {
    japanese: "夏祭りの夜",
    english: "A summer festival at night",
    prompt: "What can you see, hear and smell?",
  },
  { japanese: "桜の下で", english: "Under the cherry blossoms", prompt: "Who’s having a picnic?" },
]

type Props = { idea: (typeof ideas)[number]; recording: boolean; ready: boolean; onNext: () => void }

export function SceneIdea({ idea, recording, ready, onNext }: Props) {
  const theme = useTheme()
  const white = { color: "#ffffff" }
  return (
    <View style={{ backgroundColor: theme.blue, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 8 }}>
      <View accessibilityLiveRegion="polite" style={{ gap: 2 }}>
        <Text ja size={30} weight="bold" accessibilityRole="header" style={white}>
          {idea.japanese}
        </Text>
        <Translation text={idea.english} size={20} weight="medium" style={white} />
        <Text style={white}>{idea.prompt}</Text>
      </View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          justifyContent: "space-between",
          minHeight: 96,
        }}
      >
        {ready ? (
          <Button title="Another idea" icon={RefreshCw} variant="ghost" color="#ffffff" onPress={onNext} />
        ) : (
          <View />
        )}
        <LearnerMochi pose={recording ? "hello" : "think"} width={104} />
      </View>
    </View>
  )
}
