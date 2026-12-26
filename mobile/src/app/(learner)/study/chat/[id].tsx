import { useAuth } from "@clerk/expo"
import { useLocalSearchParams } from "expo-router"
import { MochiChat } from "@/components/mochi/mochi-chat"
import { PlanGate } from "@/components/plan-gate"
import { Screen } from "@/components/ui"
import { useSubscription } from "@/hooks/use-plan"

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { userId } = useAuth()
  const { hasActiveSubscription } = useSubscription()
  if (!userId) return null
  if (!hasActiveSubscription)
    return (
      <Screen title="Mochi">
        <PlanGate feature="Mochi">{null}</PlanGate>
      </Screen>
    )
  return <MochiChat key={userId + ":" + id} owner={userId} chatId={id} />
}
