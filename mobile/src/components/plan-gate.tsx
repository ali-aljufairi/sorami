import type { ReactNode } from "react"
import { useRouter } from "expo-router"
import { useSubscription } from "@/hooks/use-plan"
import { Button, Failed, Loading, Message } from "./ui"

export function PlanGate({ feature, children }: { feature: string; children: ReactNode }) {
  const plan = useSubscription()
  const router = useRouter()
  if (!plan.isLoaded) return <Loading label="Checking your plan…" />
  if (plan.hasActiveSubscription) return children
  if (plan.isError) return <Failed onRetry={() => void plan.refetch()} />
  return (
    <Message title={feature + " needs a paid plan"}>
      <Button title="Compare plans" variant="sun" onPress={() => router.push("/pricing")} />
      <Button title="Try a free lesson" variant="outline" onPress={() => router.push("/learn")} />
    </Message>
  )
}
