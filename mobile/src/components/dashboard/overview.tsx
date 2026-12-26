import { useCallback, useState } from "react"
import { View } from "react-native"
import { useAuth, useUser } from "@clerk/expo"
import { useQueryClient } from "@tanstack/react-query"
import { useFocusEffect, useRouter } from "expo-router"
import { BookOpen, ChartNoAxesColumn, MessageCircle } from "lucide-react-native"
import { Button, IconButton, Row, Screen, Text } from "@/components/ui"
import { useActivityDates, useQuickStats, useRecentActivities, useStudyProgress } from "@/hooks/use-dashboard"
import { useSubscription } from "@/hooks/use-plan"
import { useProfile, useUserSettings } from "@/hooks/use-settings"
import { ApiError } from "@/lib/api-client"
import { activityResult, listNames, nextStudy } from "@/lib/dashboard-data"
import { lessons } from "@/lib/intro-lessons"
import { useLastIntroduction } from "@/lib/library/completion"
import { newStudySessionPath } from "@/lib/study-session-path"
import { gutter, useTheme } from "@/lib/theme"
import { ActivityFeed } from "./activity-feed"
import { DailyGoal } from "./daily-goal"
import { DueReviews } from "./due-reviews"
import { Hero } from "./hero"

export function Overview() {
  const router = useRouter()
  const theme = useTheme()
  const cache = useQueryClient()
  const { userId } = useAuth()
  const { user } = useUser()
  const [refreshing, setRefreshing] = useState(false)
  const plan = useSubscription()
  const profile = useProfile()
  const settings = useUserSettings()
  const stats = useQuickStats()
  const progress = useStudyProgress()
  const activity = useRecentActivities()
  const calendar = useActivityDates(stats)
  const introduction = useLastIntroduction()

  useFocusEffect(
    useCallback(() => {
      void cache.refetchQueries({ queryKey: ["dashboard", userId], type: "active", stale: true })
    }, [cache, userId]),
  )

  const queries = [
    { label: "plan", query: plan },
    { label: "profile", query: profile },
    { label: "study goals", query: settings },
    { label: "review count and streak", query: stats },
    { label: "word count", query: progress },
    { label: "recent activity", query: activity },
    { label: "calendar", query: calendar },
  ]
  const unavailable = queries.filter(({ query }) => query.isError)
  const offline = [profile, settings, stats, progress, activity].some(
    ({ isError, error }) => isError && error instanceof ApiError && !error.status,
  )

  async function refresh(all: boolean) {
    setRefreshing(true)
    const targets = all ? queries.filter(({ query }) => query !== calendar || calendar.isError) : unavailable
    await Promise.allSettled(targets.map(({ query }) => query.refetch()))
    setRefreshing(false)
  }

  const subscribed = plan.hasActiveSubscription
  const current = stats.isError ? undefined : stats.data
  const due = current?.items_in_review
  const items = activity.data?.items.map(activityResult)
  const level = settings.data?.current_jlpt_level
  const words = progress.data?.total_words_studied
  const available = progress.data?.total_available_words
  const firstVisit =
    words === 0 &&
    due === 0 &&
    (current?.total_sessions_completed ??
      items?.filter(({ description }) => description === "Completed").length) === 0 &&
    calendar.data?.dates.length === 0
  const action = plan.isError
    ? {
        href: "/study",
        label: "Start studying",
        message: undefined,
        mood: "hello" as const,
        sessionType: undefined,
      }
    : nextStudy({
        completedIntroduction: introduction,
        subscribed,
        due,
        counts: current?.review_counts,
        last: items?.[0],
        level,
        lesson: level && level < 5 ? lessons.find((lesson) => lesson.level === level) : undefined,
        firstVisit,
      })
  const checking = !plan.isLoaded || stats.isLoading || activity.isLoading || settings.isLoading

  const saved = profile.data?.user.display_name?.trim()
  const name = saved && saved !== "User" ? saved : user?.firstName || user?.username

  return (
    <Screen
      title="Today"
      back={false}
      padded={false}
      refreshing={refreshing}
      onRefresh={() => void refresh(true)}
      right={<IconButton icon={MessageCircle} label="Ask Mochi" onPress={() => router.push("/mochi")} />}
    >
      <View style={{ marginTop: -20 }}>
        <Hero
          name={name}
          firstVisit={!checking && firstVisit}
          message={checking ? "Checking your reviews…" : action.message}
          mood={action.mood}
          action={action.label}
          loading={checking}
          onStart={() =>
            router.push(action.sessionType ? newStudySessionPath(action.sessionType) : action.href)
          }
        />
        <View style={{ paddingHorizontal: gutter }}>
          {unavailable.length > 0 && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                borderBottomWidth: 1,
                borderColor: theme.border,
              }}
            >
              <Text size="sm" accessibilityRole="alert" style={{ flex: 1, paddingVertical: 12 }}>
                {offline
                  ? "Couldn’t reach Sorami. Check your connection."
                  : `Couldn’t refresh your ${listNames(unavailable.map(({ label }) => label))}.`}
              </Text>
              <Button
                title="Retry"
                variant="ghost"
                disabled={refreshing}
                onPress={() => void refresh(false)}
              />
            </View>
          )}
          <DailyGoal
            target={settings.data?.daily_review_target}
            day={current?.calendar?.today}
            recorded={current?.reviews_completed_today}
            count={current?.daily_review_progress}
            streak={current?.study_streak_days}
          />
          <DueReviews
            stats={current}
            loading={stats.isLoading}
            subscribed={subscribed || !plan.isLoaded || plan.isError}
            timezone={settings.data?.timezone}
          />
          <ActivityFeed
            items={items}
            loading={activity.isLoading}
            calendar={calendar.data}
            calendarLoading={calendar.isLoading}
            subscribed={subscribed}
          />
          <Row
            icon={ChartNoAxesColumn}
            title="Learning history"
            onPress={() => router.push("/dashboard/learning")}
          />
          <Row
            icon={BookOpen}
            title={subscribed ? "Vocabulary" : "Course vocabulary"}
            detail={
              available && words !== undefined
                ? `${words.toLocaleString("en")} of ${available.toLocaleString("en")} words studied`
                : undefined
            }
            onPress={() => router.push(subscribed ? "/study/words" : "/study/courses")}
          />
        </View>
      </View>
    </Screen>
  )
}
