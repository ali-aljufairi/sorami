import { View } from "react-native"
import { ArrowRight } from "lucide-react-native"
import { Mochi, type MochiPose } from "@/components/mochi"
import { Button, Heading, Text } from "@/components/ui"
import { gutter, useTheme } from "@/lib/theme"

type Props = {
  name?: string | null
  firstVisit: boolean
  message?: string
  mood: MochiPose
  action: string
  loading: boolean
  onStart: () => void
}

export function Hero({ name, firstVisit, message, mood, action, loading, onStart }: Props) {
  const theme = useTheme()
  const white = "#ffffff"
  return (
    <View style={{ backgroundColor: theme.blue, paddingHorizontal: gutter, paddingVertical: 20, gap: 16 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ flex: 1, gap: 8 }}>
          <Heading style={{ color: white }}>
            {firstVisit ? "Welcome" : "Hello"}
            {name ? `, ${name}` : ""}
          </Heading>
          {message && (
            <Text style={{ color: white }} accessibilityLiveRegion="polite">
              {message}
            </Text>
          )}
        </View>
        <Mochi pose={mood} width={116} />
      </View>
      <Button
        title={action}
        variant="sun"
        loading={loading}
        onPress={onStart}
        trailing={<ArrowRight size={20} color={theme.ink} />}
      />
    </View>
  )
}
