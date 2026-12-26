import { ActivityIndicator, View } from "react-native"
import { Text } from "@/components/ui"
import { useTheme } from "@/lib/theme"

export function Waiting({ label }: { label: string }) {
  const theme = useTheme()
  return (
    <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <ActivityIndicator size="small" color={theme.primary} />
      <Text size="sm" tone="mutedForeground">
        {label}
      </Text>
    </View>
  )
}
