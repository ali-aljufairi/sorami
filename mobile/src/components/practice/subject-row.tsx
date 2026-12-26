import { Pressable } from "react-native"
import { ChevronRight } from "lucide-react-native"
import { Text } from "@/components/ui"
import { useTheme } from "@/lib/theme"

export function SubjectRow({
  japanese,
  title,
  count,
  onPress,
}: {
  japanese: string
  title: string
  count?: number
  onPress: () => void
}) {
  const theme = useTheme()
  const due = count === undefined ? undefined : count.toLocaleString("en") + " due"
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, due].filter(Boolean).join(", ")}
      onPress={onPress}
      android_ripple={{ color: theme.sky + "33" }}
      style={({ pressed }) => ({
        minHeight: 76,
        paddingVertical: 14,
        flexDirection: "row",
        alignItems: "center",
        gap: 16,
        borderBottomWidth: 1,
        borderColor: theme.border,
        opacity: pressed ? 0.75 : 1,
      })}
    >
      <Text ja weight="bold" size={26} tone="primary" maxFontSizeMultiplier={1.3}>
        {japanese}
      </Text>
      <Text size="lg" weight="semibold" style={{ flex: 1 }}>
        {title}
      </Text>
      {due && (
        <Text size="sm" weight="medium" tone="primary" style={{ fontVariant: ["tabular-nums"] }}>
          {due}
        </Text>
      )}
      <ChevronRight size={20} color={theme.mutedForeground} />
    </Pressable>
  )
}
