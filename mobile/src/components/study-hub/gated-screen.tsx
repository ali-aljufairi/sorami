import type { ReactNode } from "react"
import { useSubscription } from "@/hooks/use-plan"
import { PlanGate } from "@/components/plan-gate"
import { Screen } from "@/components/ui"

export function GatedScreen({ title, children }: { title: string; children: ReactNode }) {
  const { hasActiveSubscription } = useSubscription()
  if (hasActiveSubscription) return children
  return (
    <Screen title={title}>
      <PlanGate feature={title}>{null}</PlanGate>
    </Screen>
  )
}
