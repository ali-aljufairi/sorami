import { View } from "react-native"
import { CheckCircle2 } from "lucide-react-native"
import { Text } from "@/components/ui"
import { localCompletionLabel, useLastIntroduction } from "@/lib/library/completion"
import { useTheme } from "@/lib/theme"

export function CompletionMarker({ slug }: { slug: string }) {
  const theme = useTheme()
  if (useLastIntroduction()?.slug !== slug) return null
  return (
    <View accessible style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <CheckCircle2 size={18} color={theme.success} />
      <Text size="sm" weight="medium" tone="success">
        {localCompletionLabel}
      </Text>
    </View>
  )
}
