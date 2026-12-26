import { useState } from "react"
import { View } from "react-native"
import { useRouter } from "expo-router"
import { Button, Row, Text, UnderlineTabs } from "@/components/ui"
import type { activityResult } from "@/lib/dashboard-data"
import { newStudySessionPath } from "@/lib/study-session-path"
import type { ActivityDatesResponse } from "@/types/api"
import { StreakCalendar } from "./streak-calendar"

const views = [
  { value: "activity", label: "Recent activity" },
  { value: "calendar", label: "Calendar" },
] as const
const preview = 4
const dateLabel = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
})

type Props = {
  items?: ReturnType<typeof activityResult>[]
  loading: boolean
  calendar?: ActivityDatesResponse
  calendarLoading: boolean
  subscribed: boolean
}

export function ActivityFeed(props: Props) {
  const [view, setView] = useState<(typeof views)[number]["value"]>("activity")
  const { calendar, calendarLoading } = props
  return (
    <View style={{ paddingTop: 24 }}>
      <UnderlineTabs options={views} value={view} onChange={setView} label="History view" />
      {view === "activity" ? (
        <Activities {...props} />
      ) : calendar?.today ? (
        <StreakCalendar dates={calendar.dates} today={calendar.today} />
      ) : (
        <Text tone="mutedForeground" style={{ paddingVertical: 16 }}>
          {calendarLoading ? "Loading your calendar…" : "Calendar unavailable."}
        </Text>
      )}
    </View>
  )
}

function Activities({ items, loading, subscribed }: Props) {
  const router = useRouter()
  const [expanded, setExpanded] = useState(false)
  if (!items) {
    return (
      <Text tone="mutedForeground" style={{ paddingVertical: 16 }}>
        {loading ? "Loading your activity…" : "Activity unavailable."}
      </Text>
    )
  }
  if (!items.length) {
    return (
      <Text tone="mutedForeground" style={{ paddingVertical: 16 }}>
        No recent activity
      </Text>
    )
  }
  return (
    <>
      {items.slice(0, expanded ? undefined : preview).map((item) => (
        <Row
          key={`${item.type}-${item.id}`}
          title={item.title}
          detail={[dateLabel.format(new Date(item.created_at)), item.result]}
          onPress={
            subscribed
              ? () => router.push(item.sessionType ? newStudySessionPath(item.sessionType) : item.href)
              : undefined
          }
        />
      ))}
      {items.length > preview && (
        <Button
          title={expanded ? "Show fewer" : "Show more"}
          variant="ghost"
          accessibilityState={{ expanded }}
          onPress={() => setExpanded(!expanded)}
        />
      )}
    </>
  )
}
