import { View } from "react-native"
import { useRouter } from "expo-router"
import { Button, Facts, Heading, Row, Text } from "@/components/ui"
import { relativeReviewDay, reviewQueues } from "@/lib/dashboard-data"
import type { QuickStats } from "@/types/api"

type Props = { stats?: QuickStats; loading: boolean; subscribed: boolean; timezone?: string }

export function DueReviews({ stats, loading, subscribed, timezone }: Props) {
  const router = useRouter()
  const due = stats?.items_in_review
  const queues = reviewQueues(due, stats?.review_counts)
  const next = due === 0 ? relativeReviewDay(stats?.next_due_at, timezone) : undefined
  let status = "Review count unavailable."
  if (loading) status = "Checking your reviews…"
  else if (due === 0) status = "No reviews due"
  return (
    <View style={{ paddingTop: 24 }}>
      <Heading size="lg" style={{ paddingBottom: 6 }}>
        Spaced review
      </Heading>
      {queues.length ? (
        queues.map((queue) => (
          <Row
            key={queue.slug}
            title={queue.label}
            onPress={subscribed ? () => router.push(queue.href) : undefined}
            right={
              queue.count === undefined ? undefined : (
                <Text weight="semibold" tone={subscribed ? "primary" : "mutedForeground"}>
                  {queue.count.toLocaleString("en")} due
                </Text>
              )
            }
          />
        ))
      ) : (
        <Facts tone="mutedForeground" items={[status, next && `Next review ${next}`]} />
      )}
      {!subscribed && (
        <View style={{ paddingTop: 10, alignItems: "flex-start" }}>
          <Text size="sm" tone="mutedForeground">
            Reviewing saved items requires a paid plan.
          </Text>
          <Button title="Compare plans" variant="ghost" onPress={() => router.push("/pricing")} />
        </View>
      )}
    </View>
  )
}
