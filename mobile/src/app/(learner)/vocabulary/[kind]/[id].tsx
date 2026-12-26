import { useLocalSearchParams } from "expo-router"
import { EntryDetail } from "@/components/library/entry-detail"
import { PlanGate } from "@/components/plan-gate"
import { Message, Screen } from "@/components/ui"
import { positiveInteger } from "@/lib/library/filters"

export default function VocabularyEntry() {
  const params = useLocalSearchParams<{ kind: string; id: string; q?: string; group?: string }>()
  const id = positiveInteger(params.id)
  const group = positiveInteger(params.group)
  const kind = params.kind === "word" || params.kind === "kanji" ? params.kind : undefined
  const title = kind === "kanji" ? "Kanji" : "Word"
  if (!id || !kind || !params.q)
    return (
      <Screen title={title}>
        <Message title="Entry not found" />
      </Screen>
    )
  const detail = <EntryDetail key={kind + id} kind={kind} id={id} term={params.q} groupId={group} />
  return (
    <Screen title={title}>
      {group ? detail : <PlanGate feature="Vocabulary Browser">{detail}</PlanGate>}
    </Screen>
  )
}
