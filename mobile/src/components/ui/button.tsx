import type { ReactNode } from "react"
import {
  ActivityIndicator,
  Pressable,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native"
import type { LucideIcon } from "lucide-react-native"
import { radius, useTheme } from "@/lib/theme"
import { Text } from "./text"

type Variant = "primary" | "sun" | "outline" | "ghost" | "destructive"
type Props = Omit<PressableProps, "children" | "style"> & {
  title: string
  variant?: Variant
  icon?: LucideIcon
  trailing?: ReactNode
  loading?: boolean
  color?: string
  style?: StyleProp<ViewStyle>
}

export function Button({
  title,
  variant = "primary",
  icon: Icon,
  trailing,
  loading,
  disabled,
  color: tint,
  style,
  ...props
}: Props) {
  const theme = useTheme()
  const background = {
    primary: theme.primary,
    sun: theme.sun,
    outline: "transparent",
    ghost: "transparent",
    destructive: theme.destructive,
  }[variant]
  const color =
    tint ??
    {
      primary: theme.primaryForeground,
      sun: theme.ink,
      outline: theme.foreground,
      ghost: theme.primary,
      destructive: theme.destructiveForeground,
    }[variant]
  const inactive = disabled || loading
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      android_ripple={{ color: theme.sky + "55" }}
      style={({ pressed }) => [
        {
          minHeight: 50,
          minWidth: 48,
          paddingHorizontal: variant === "ghost" ? 0 : 20,
          paddingVertical: 10,
          borderRadius: radius,
          borderWidth: variant === "outline" ? 1 : 0,
          borderColor: theme.input,
          backgroundColor: background,
          opacity: disabled ? 0.5 : pressed ? 0.82 : 1,
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "row",
          gap: 10,
        },
        style,
      ]}
      {...props}
    >
      {loading ? <ActivityIndicator color={color} /> : Icon ? <Icon size={19} color={color} /> : null}
      <Text weight="semibold" style={{ color, flexShrink: 1 }} center>
        {title}
      </Text>
      {trailing}
    </Pressable>
  )
}

export function IconButton({
  icon: Icon,
  label,
  size = 22,
  color,
  selected,
  style,
  ...props
}: Omit<PressableProps, "children" | "style"> & {
  icon: LucideIcon
  label: string
  size?: number
  color?: string
  selected?: boolean
  style?: StyleProp<ViewStyle>
}) {
  const theme = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled: !!props.disabled }}
      android_ripple={{ color: theme.sky + "55", borderless: true, radius: 24 }}
      style={({ pressed }) => [
        {
          width: 48,
          height: 48,
          alignItems: "center",
          justifyContent: "center",
          opacity: props.disabled ? 0.4 : pressed ? 0.6 : 1,
        },
        style,
      ]}
      {...props}
    >
      <View pointerEvents="none">
        <Icon
          size={size}
          color={color ?? theme.primary}
          fill={selected ? (color ?? theme.primary) : "none"}
        />
      </View>
    </Pressable>
  )
}
