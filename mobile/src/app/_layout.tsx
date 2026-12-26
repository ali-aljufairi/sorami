import { useEffect, useState } from "react"
import { Platform, View } from "react-native"
import { ClerkProvider, useAuth } from "@clerk/expo"
import { tokenCache } from "@clerk/expo/token-cache"
import { useFonts } from "expo-font"
import { Stack, usePathname } from "expo-router"
import * as SplashScreen from "expo-splash-screen"
import { NavigationBar } from "expo-navigation-bar"
import { StatusBar } from "expo-status-bar"
import * as SystemUI from "expo-system-ui"
import { GestureHandlerRootView } from "react-native-gesture-handler"
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context"
import { AccountProviders, AppTheme } from "@/components/providers"
import { Failed, Loading } from "@/components/ui"
import { ToastHost } from "@/components/ui/toast"
import { clerkKey } from "@/lib/config"
import { useTestLearner } from "@/hooks/use-test-learner"
import { loadPreferences } from "@/lib/preferences"
import { useTheme } from "@/lib/theme"

void SplashScreen.preventAutoHideAsync()

function Navigation() {
  const theme = useTheme()
  const { isLoaded, isSignedIn } = useAuth()
  const testing = useTestLearner()
  const [late, setLate] = useState(false)
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(theme.background)
    if (Platform.OS === "web")
      document.documentElement.style.scrollbarColor = `${theme.input} ${theme.background}`
  }, [theme.background, theme.input])
  useEffect(() => {
    if (isLoaded) return
    const timer = setTimeout(() => setLate(true), 12_000)
    return () => clearTimeout(timer)
  }, [isLoaded])
  useEffect(() => {
    if (isLoaded || late) void SplashScreen.hideAsync()
  }, [isLoaded, late])
  if (!isLoaded)
    return late ? (
      <Failed message="Sorami couldn’t connect. Check your connection, then reopen the app." />
    ) : null
  if (testing) return <Loading label="Opening the test learner…" />
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.background },
        statusBarStyle: theme.dark ? "light" : "dark",
      }}
    >
      <Stack.Protected guard={!isSignedIn}>
        <Stack.Screen name="welcome" options={{ statusBarStyle: "light" }} />
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
      <Stack.Protected guard={!!isSignedIn}>
        <Stack.Screen name="(learner)" />
      </Stack.Protected>
      <Stack.Screen name="index" />
      <Stack.Screen name="learn" />
      <Stack.Screen name="pricing" />
    </Stack>
  )
}

export default function RootLayout() {
  const [ready, setReady] = useState(false)
  const [fonts, fontError] = useFonts({
    Outfit_400Regular: require("@expo-google-fonts/outfit/400Regular/Outfit_400Regular.ttf"),
    Outfit_500Medium: require("@expo-google-fonts/outfit/500Medium/Outfit_500Medium.ttf"),
    Outfit_600SemiBold: require("@expo-google-fonts/outfit/600SemiBold/Outfit_600SemiBold.ttf"),
    Outfit_700Bold: require("@expo-google-fonts/outfit/700Bold/Outfit_700Bold.ttf"),
    NotoSansJP_500Medium: require("@expo-google-fonts/noto-sans-jp/500Medium/NotoSansJP_500Medium.ttf"),
    NotoSansJP_700Bold: require("@expo-google-fonts/noto-sans-jp/700Bold/NotoSansJP_700Bold.ttf"),
  })
  useEffect(() => {
    loadPreferences()
      .catch(() => {})
      .finally(() => setReady(true))
  }, [])
  if (!ready || (!fonts && !fontError)) return null
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ClerkProvider publishableKey={clerkKey} tokenCache={tokenCache}>
          <AppTheme>
            <AccountProviders>
              <Navigation />
              <Bars />
              <ToastHost />
            </AccountProviders>
          </AppTheme>
        </ClerkProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}

function Bars() {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const welcome = usePathname() === "/welcome"
  const style = theme.dark || welcome ? "light" : "dark"
  return (
    <>
      <StatusBar style={style} />
      <NavigationBar style={style} />
      {Platform.OS === "android" && !welcome && (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: insets.bottom,
            backgroundColor: theme.background,
          }}
        />
      )}
    </>
  )
}
