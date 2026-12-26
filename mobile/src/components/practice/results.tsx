import { useState } from "react"
import { FlatList, View } from "react-native"
import { useRouter } from "expo-router"
import { useAuth } from "@clerk/expo"
import { useQuery } from "@tanstack/react-query"
import { RotateCcw } from "lucide-react-native"
import { Mochi } from "@/components/mochi"
import { Button, Heading, Screen, Text, UnderlineTabs } from "@/components/ui"
import { useApiClient } from "@/hooks/use-api"
import { useUserSettings } from "@/hooks/use-settings"
import { reviewDay } from "@/lib/practice/review"
import type { Score, Session } from "@/lib/practice/session"
import { gutter, useTheme } from "@/lib/theme"
import type { QuickStats } from "@/types/api"
import { ResultItem } from "./result-item"

function useNextReview(sessionId: number) {
  const { userId } = useAuth()
  const client = useApiClient()
  const settings = useUserSettings()
  const schedule = useQuery({
    queryKey: ["dashboard", userId, "review-session-" + sessionId],
    queryFn: ({ signal }) =>
      client.get<Pick<QuickStats, "next_due_at">>(
        "/api/langportal/dashboard/quick-stats?review_session_id=" + sessionId,
        { signal },
      ),
    enabled: !!userId,
    retry: false,
  })
  return reviewDay(schedule.data?.next_due_at, settings.data?.timezone)
}

function Summary({ result }: { result: Score }) {
  const theme = useTheme()
  const day = useNextReview(result.session_id)
  const ink = { color: theme.ink }
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 18,
        backgroundColor: theme.ice,
      }}
    >
      <View style={{ flex: 1, gap: 6 }}>
        <Heading style={ink}>
          {result.correct_count} of {result.total} correct
        </Heading>
        <Text weight="semibold" style={ink}>
          +{result.correct_count + result.total} Mochi points
        </Text>
        {day && <Text style={ink}>Next review {day}</Text>}
      </View>
      <Mochi pose="cheer" width={104} />
    </View>
  )
}

export function Results({
  title,
  session,
  result,
  review,
  onRestart,
  onSettings,
}: {
  title: string
  session: Session
  result: Score
  review: boolean
  onRestart: () => void
  onSettings: () => void
}) {
  const router = useRouter()
  const details = new Map(
    result.results.map((row) => ["card_id" in row ? row.card_id : row.question_id, row]),
  )
  const answers = session.prompts.flatMap((prompt) => {
    const answer = details.get(prompt.id)
    return answer ? [{ prompt, answer }] : []
  })
  const missed = answers.filter(({ answer }) => !answer.is_correct)
  const [view, setView] = useState<"missed" | "all">(missed.length ? "missed" : "all")
  return (
    <Screen
      title={title}
      scroll={false}
      padded={false}
      footer={
        <View style={{ gap: 4 }}>
          <Button
            title={review ? "Next review set" : "Practice again"}
            icon={RotateCcw}
            onPress={onRestart}
          />
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Button variant="ghost" title="Change settings" onPress={onSettings} />
            <Button
              variant="ghost"
              title={review ? "All reviews" : "Go to Today"}
              onPress={() => router.dismissTo(review ? "/srs-review" : "/dashboard")}
            />
          </View>
        </View>
      }
    >
      <FlatList
        data={view === "missed" ? missed : answers}
        keyExtractor={({ prompt }) => String(prompt.id)}
        renderItem={({ item }) => <ResultItem {...item} />}
        contentContainerStyle={{ paddingHorizontal: gutter, paddingVertical: 20 }}
        ListHeaderComponent={
          <View style={{ gap: 20 }}>
            <Summary result={result} />
            {missed.length > 0 ? (
              <UnderlineTabs
                label="Your answers"
                options={[
                  { value: "missed", label: "Missed (" + missed.length + ")" },
                  { value: "all", label: "All answers" },
                ]}
                value={view}
                onChange={setView}
              />
            ) : (
              <Heading size="xl">Your answers</Heading>
            )}
          </View>
        }
      />
    </Screen>
  )
}
