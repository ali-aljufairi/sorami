import { useState } from "react"
import { LearningHistory } from "@/components/dashboard/learning-history"
import { Screen } from "@/components/ui"
import { useLearningHistory } from "@/hooks/use-dashboard"

export default function Learning() {
  const history = useLearningHistory()
  const [refreshing, setRefreshing] = useState(false)
  async function refresh() {
    setRefreshing(true)
    await history.refetch()
    setRefreshing(false)
  }
  return (
    <Screen title="Learning history" refreshing={refreshing} onRefresh={() => void refresh()}>
      <LearningHistory history={history} />
    </Screen>
  )
}
