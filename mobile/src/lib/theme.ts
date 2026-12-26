import { createContext, useContext } from "react"

const brand = {
  ink: "#10213c",
  blue: "#0966e7",
  deepBlue: "#074bb2",
  sky: "#70caff",
  ice: "#dff6ff",
  sun: "#ffe262",
  gold: "#ffb21a",
  coral: "#fa5949",
}

export const light = {
  ...brand,
  dark: false,
  background: "#ffffff",
  foreground: "#10213c",
  card: "#ffffff",
  primary: "#075bcf",
  primaryForeground: "#ffffff",
  secondary: "#e8f3ff",
  secondaryForeground: "#074bb2",
  muted: "#f3f7fc",
  mutedForeground: "#50617b",
  destructive: "#b72a20",
  destructiveForeground: "#ffffff",
  success: "#00734d",
  border: "#bdd6fb",
  input: "#acbed4",
}

export type Theme = typeof light

export const dark: Theme = {
  ...brand,
  dark: true,
  background: "#161819",
  foreground: "#f6f8ff",
  card: "#1d2023",
  primary: "#8ec4ff",
  primaryForeground: "#10213c",
  secondary: "#233247",
  secondaryForeground: "#bfdcff",
  muted: "#24282b",
  mutedForeground: "#b6c3d2",
  destructive: "#ff988e",
  destructiveForeground: "#10213c",
  success: "#65dcad",
  border: "#385783",
  input: "#586578",
}

export const radius = 2
export const gutter = 20
export const fonts = {
  regular: "Outfit_400Regular",
  medium: "Outfit_500Medium",
  semibold: "Outfit_600SemiBold",
  bold: "Outfit_700Bold",
  ja: "NotoSansJP_500Medium",
  jaBold: "NotoSansJP_700Bold",
}

export const ThemeContext = createContext<Theme>(light)
export const useTheme = () => useContext(ThemeContext)
