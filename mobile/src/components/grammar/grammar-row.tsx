import { memo } from "react"
import { Pressable, View } from "react-native"
import { useRouter } from "expo-router"
import { CheckCircle2, ChevronRight } from "lucide-react-native"
import { Text } from "@/components/ui"
import type { GrammarPoint } from "@/hooks/use-grammar"
import { splitStructure } from "@/lib/library/grammar"
import { useTheme } from "@/lib/theme"

export const GrammarRow = memo(function GrammarRow({ point }: { point: GrammarPoint }) {
  const theme = useTheme()
  const router = useRouter()
  const patterns = point.structure ? splitStructure(point.structure).patterns : []
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[point.key, point.level, point.is_learned ? "Learned" : "", ...patterns.slice(0, 2)]
        .filter(Boolean)
        .join(", ")}
      onPress={() => router.push({ pathname: "/grammar/[id]", params: { id: String(point.id) } })}
      android_ripple={{ color: theme.sky + "33" }}
      style={({ pressed }) => ({
        minHeight: 72,
        paddingVertical: 14,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        borderBottomWidth: 1,
        borderColor: theme.border,
        opacity: pressed ? 0.75 : 1,
      })}
    >
      <Text weight="semibold" size="sm" tone="primary" style={{ width: 28 }}>
        {point.level}
      </Text>
      <View style={{ flex: 1, gap: 2 }}>
        <Text ja weight="bold" size="lg">
          {point.key}
        </Text>
        {!!point.base_form && point.base_form !== point.key && (
          <Text ja size="sm" tone="mutedForeground">
            {point.base_form}
          </Text>
        )}
        {patterns.length > 0 && (
          <Text ja size="sm" tone="mutedForeground" numberOfLines={2}>
            {patterns.slice(0, 2).join("\n")}
          </Text>
        )}
        {point.is_learned && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <CheckCircle2 size={16} color={theme.success} />
            <Text size="sm" weight="medium" tone="success">
              Learned
            </Text>
          </View>
        )}
      </View>
      <ChevronRight size={20} color={theme.mutedForeground} />
    </Pressable>
  )
})
