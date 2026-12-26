import { Tabs } from "expo-router"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { CalendarDays, Compass, Library, Repeat2, Settings } from "lucide-react-native"
import { fonts, useTheme } from "@/lib/theme"

const tabs = [
  { name: "dashboard", title: "Today", icon: CalendarDays },
  { name: "study", title: "Study", icon: Compass },
  { name: "srs-review", title: "Review", icon: Repeat2 },
  { name: "library", title: "Library", icon: Library },
  { name: "settings", title: "Settings", icon: Settings },
]

export default function TabLayout() {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: theme.background },
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.mutedForeground,
        tabBarHideOnKeyboard: true,
        tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 12 },
        tabBarStyle: {
          height: 60 + insets.bottom,
          paddingTop: 4,
          backgroundColor: theme.background,
          borderTopColor: theme.border,
          borderTopWidth: 1,
        },
      }}
    >
      {tabs.map(({ name, title, icon: Icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{ title, tabBarIcon: ({ color }) => <Icon color={color} size={22} strokeWidth={1.8} /> }}
        />
      ))}
    </Tabs>
  )
}
