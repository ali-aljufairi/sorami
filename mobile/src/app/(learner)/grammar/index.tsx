import { useLocalSearchParams } from "expo-router"
import { GrammarBrowser } from "@/components/grammar/grammar-browser"
import { PlanGate } from "@/components/plan-gate"
import { Screen } from "@/components/ui"
import { useSubscription } from "@/hooks/use-plan"
import { levels } from "@/lib/library/filters"

export default function Grammar() {
  const params = useLocalSearchParams<{ q?: string; levels?: string; status?: string }>()
  const { hasActiveSubscription } = useSubscription()
  if (!hasActiveSubscription)
    return (
      <Screen title="Grammar">
        <PlanGate feature="Grammar Browser">{null}</PlanGate>
      </Screen>
    )
  return (
    <GrammarBrowser
      key={JSON.stringify(params)}
      initial={{
        search: params.q ?? "",
        levels: levels.filter((level) => params.levels?.split(",").includes(level)),
        status: params.status === "learned" || params.status === "new" ? params.status : "all",
      }}
    />
  )
}
