import { useLocalSearchParams } from "expo-router"
import { GrammarDetail } from "@/components/grammar/grammar-detail"
import { PlanGate } from "@/components/plan-gate"
import { Failed, Loading, Message, Screen } from "@/components/ui"
import { useGrammarDetail } from "@/hooks/use-grammar"
import { useSubscription } from "@/hooks/use-plan"
import { ApiError } from "@/lib/api-client"
import { positiveInteger } from "@/lib/library/filters"

export default function GrammarPoint() {
  const id = positiveInteger(useLocalSearchParams<{ id: string }>().id)
  const { hasActiveSubscription } = useSubscription()
  if (!hasActiveSubscription)
    return (
      <Screen title="Grammar">
        <PlanGate feature="Grammar Browser">{null}</PlanGate>
      </Screen>
    )
  return <Point key={id} id={id} />
}

function Point({ id }: { id?: number }) {
  const query = useGrammarDetail(id)
  if (query.data) return <GrammarDetail point={query.data} retry={() => void query.refetch()} />
  const missing = !id || (query.error instanceof ApiError && [400, 404].includes(query.error.status ?? 0))
  return (
    <Screen title="Grammar">
      {missing ? (
        <Message title="Grammar point not found" />
      ) : query.isError ? (
        <Failed message="Couldn’t load this grammar point." onRetry={() => void query.refetch()} />
      ) : (
        <Loading label="Loading grammar point…" />
      )}
    </Screen>
  )
}
