import { useEffect } from "react"
import { Stack } from "expo-router"
import { useRecordStudyVisit } from "@/hooks/use-shortcuts"
import { clearDestination } from "@/lib/destination"
import { useStudyReminder } from "@/lib/reminders"
import { useTheme } from "@/lib/theme"

export const unstable_settings = { anchor: "(tabs)" }

export default function LearnerLayout() {
  const theme = useTheme()
  useStudyReminder()
  useEffect(clearDestination, [])
  useRecordStudyVisit()
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.background } }} />
}
