import { Text as Base, View, type TextProps, type TextStyle } from "react-native"
import { fonts, useTheme, type Theme } from "@/lib/theme"

const sizes = { xs: 12, sm: 14, base: 16, lg: 18, xl: 22, title: 28, display: 36, hero: 52 }
type Weight = "regular" | "medium" | "semibold" | "bold"
export type Tone =
  | "foreground"
  | "mutedForeground"
  | "primary"
  | "destructive"
  | "success"
  | "primaryForeground"

export type AppTextProps = TextProps & {
  size?: keyof typeof sizes | number
  weight?: Weight
  tone?: Tone
  ja?: boolean
  center?: boolean
}

export function textStyle(
  theme: Theme,
  { size = "base", weight = "regular", tone = "foreground", ja, center }: AppTextProps,
): TextStyle {
  const fontSize = typeof size === "number" ? size : sizes[size]
  const strong = weight === "bold" || weight === "semibold"
  return {
    color: theme[tone],
    fontSize,
    lineHeight: Math.round(fontSize * (ja ? 1.55 : fontSize > 24 ? 1.2 : 1.45)),
    fontFamily: ja ? (strong ? fonts.jaBold : fonts.ja) : fonts[weight],
    textAlign: center ? "center" : undefined,
    includeFontPadding: false,
  }
}

export function Text({ size, weight, tone, ja, center, style, ...props }: AppTextProps) {
  const theme = useTheme()
  return (
    <Base
      maxFontSizeMultiplier={1.6}
      accessibilityLanguage={ja ? "ja-JP" : undefined}
      style={[textStyle(theme, { size, weight, tone, ja, center }), style]}
      {...props}
    />
  )
}

export function Facts({
  items,
  ...props
}: Omit<AppTextProps, "children"> & { items: readonly (string | false | null | undefined)[] }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 14 }}>
      {items.map((item, index) => item && <Text key={index} {...props} children={item} />)}
    </View>
  )
}

export function Heading({ size = "title", ...props }: AppTextProps) {
  return <Text accessibilityRole="header" weight="bold" size={size} {...props} />
}
