import { useAuth } from "@clerk/expo"
import { useLocalSearchParams } from "expo-router"
import { PlanGate } from "@/components/plan-gate"
import { Planner } from "@/components/planner/planner"
import { Screen } from "@/components/ui"
import { useSubscription } from "@/hooks/use-plan"

export default function PlannerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { userId } = useAuth()
  const { hasActiveSubscription } = useSubscription()
  if (hasActiveSubscription) return <Planner key={userId + ":" + id} />
  return (
    <Screen title="Study planner">
      <PlanGate feature="Study planner">{null}</PlanGate>
    </Screen>
  )
}
