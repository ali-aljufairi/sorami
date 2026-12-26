import { Pressable, View } from "react-native"
import { Check } from "lucide-react-native"
import { Text } from "@/components/ui"
import { radius, useTheme } from "@/lib/theme"

export function CheckRow({
  title,
  checked,
  onPress,
  disabled,
  half,
}: {
  title: string
  checked: boolean
  onPress: () => void
  disabled?: boolean
  half?: boolean
}) {
  const theme = useTheme()
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={title}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={{ color: theme.sky + "33" }}
      style={({ pressed }) => ({
        width: half ? "50%" : "100%",
        minHeight: 48,
        paddingVertical: 8,
        paddingRight: 8,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        opacity: disabled ? 0.5 : pressed ? 0.75 : 1,
      })}
    >
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: radius,
          borderWidth: 2,
          borderColor: checked ? theme.primary : theme.input,
          backgroundColor: checked ? theme.primary : "transparent",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {checked && <Check size={16} strokeWidth={3} color={theme.primaryForeground} />}
      </View>
      <Text style={{ flex: 1 }}>{title}</Text>
    </Pressable>
  )
}
