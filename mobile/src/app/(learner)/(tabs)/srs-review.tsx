import { useCallback, useState } from "react"
import { View } from "react-native"
import { useFocusEffect, useRouter } from "expo-router"
import { useAuth } from "@clerk/expo"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Mochi } from "@/components/mochi"
import { SubjectRow } from "@/components/practice/subject-row"
import { Button, Failed, Heading, Loading, Screen, Text } from "@/components/ui"
import { useApi } from "@/hooks/use-api"
import { useUserSettings } from "@/hooks/use-settings"
import { reviewQueue, reviewTime } from "@/lib/practice/review"
import { useTheme } from "@/lib/theme"

function useReviewQueue() {
  const { userId } = useAuth()
  const api = useApi()
  return useQuery({
    queryKey: ["dashboard", userId, "review-queue"],
    queryFn: async () => reviewQueue(await api.dashboard.getQuickStats()),
    enabled: !!userId,
    staleTime: 30_000,
  })
}

export default function Review() {
  const router = useRouter()
  const { userId } = useAuth()
  const theme = useTheme()
  const queue = useReviewQueue()
  const zone = useUserSettings().data?.timezone
  const [refreshing, setRefreshing] = useState(false)
  const { refetch, data } = queue
  const cache = useQueryClient()

  useFocusEffect(
    useCallback(() => {
      void cache.refetchQueries({ queryKey: ["dashboard", userId, "review-queue"], stale: true })
    }, [cache, userId]),
  )

  function refresh() {
    setRefreshing(true)
    void refetch().finally(() => setRefreshing(false))
  }

  if (queue.isPending)
    return (
      <Screen title="Review" back={false}>
        <Loading label="Checking your queue…" />
      </Screen>
    )
  if (!data)
    return (
      <Screen title="Review" back={false}>
        <Failed message="Your queue count is unavailable." onRetry={() => void refetch()} />
      </Screen>
    )
  const next = reviewTime(data.next, zone)
  return (
    <Screen title="Review" back={false} onRefresh={refresh} refreshing={refreshing}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingBottom: 18,
          borderBottomWidth: 1,
          borderColor: theme.border,
        }}
      >
        <View style={{ flex: 1, gap: 6 }}>
          <Heading size="xl">
            {data.due === 0
              ? "No reviews due"
              : data.due.toLocaleString("en") + (data.due === 1 ? " item" : " items") + " due"}
          </Heading>
          {next && <Text tone="mutedForeground">Next review {next}</Text>}
        </View>
        <Mochi pose={data.due === 0 ? "cheer" : "think"} width={110} />
      </View>
      {data.rows.map(({ slug, label, japanese, count, href }) => (
        <SubjectRow
          key={slug}
          japanese={japanese}
          title={label}
          count={count}
          onPress={() => router.push(href as never)}
        />
      ))}
      {data.due === 0 && (
        <Button
          title="Study something new"
          onPress={() => router.navigate("/study")}
          style={{ marginTop: 20 }}
        />
      )}
      {queue.isError && (
        <View style={{ alignItems: "flex-start", marginTop: 12 }}>
          <Text tone="mutedForeground">Couldn’t refresh your queue.</Text>
          <Button variant="ghost" title="Try again" onPress={() => void refetch()} />
        </View>
      )}
    </Screen>
  )
}
