import { useRouter } from "expo-router"
import { ArrowRight } from "lucide-react-native"
import { View } from "react-native"
import { useQuickStats } from "@/hooks/use-dashboard"
import { useSubscription } from "@/hooks/use-plan"
import { useTheme } from "@/lib/theme"
import { LearnerMochi } from "@/components/mochi"
import { Button, Heading } from "@/components/ui"

export function StudyHero() {
  const theme = useTheme()
  const router = useRouter()
  const { hasActiveSubscription, isLoaded } = useSubscription()
  const due = useQuickStats().data?.items_in_review
  const review = hasActiveSubscription && !!due
  const action = review
    ? { title: "Review now", href: "/srs-review" }
    : hasActiveSubscription
      ? { title: "Practice words", href: "/study/words" }
      : { title: "Try a free lesson", href: "/learn" }
  const heading = !hasActiveSubscription
    ? "Learn your first Japanese words"
    : due === undefined
      ? ""
      : due === 0
        ? "No reviews due"
        : `${due.toLocaleString("en")} ${due === 1 ? "review" : "reviews"} due`
  if (!isLoaded) return null
  return (
    <View style={{ backgroundColor: theme.blue, padding: 18, gap: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Heading size="xl" style={{ flex: 1, color: "#ffffff" }}>
          {heading}
        </Heading>
        <LearnerMochi width={84} />
      </View>
      <Button
        title={action.title}
        variant="sun"
        trailing={<ArrowRight size={19} color={theme.ink} />}
        onPress={() => router.navigate(action.href)}
      />
    </View>
  )
}
