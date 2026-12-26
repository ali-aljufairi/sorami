import { useLocalSearchParams } from "expo-router"
import { GroupForm } from "@/components/library/group-form"
import { Failed, Loading, Message, Screen } from "@/components/ui"
import { useGroups } from "@/hooks/use-groups"
import { positiveInteger } from "@/lib/library/filters"

export default function EditGroup() {
  const params = useLocalSearchParams<{ id?: string; kind?: string; item?: string }>()
  const groups = useGroups()
  const title = params.id ? "Edit group" : "New group"
  const item = positiveInteger(params.item)
  const kind = params.kind === "word" || params.kind === "kanji" ? params.kind : undefined
  const group = groups.data?.find((candidate) => candidate.id === positiveInteger(params.id))
  if (groups.data && (group || !params.id))
    return (
      <GroupForm
        title={title}
        group={group}
        groups={groups.data}
        entry={item && kind ? { kind, id: item } : undefined}
      />
    )
  return (
    <Screen title={title}>
      {groups.data ? (
        <Message title="Group unavailable" />
      ) : groups.isError ? (
        <Failed message="Couldn’t load your groups." onRetry={() => void groups.refetch()} />
      ) : (
        <Loading label="Loading groups…" />
      )}
    </Screen>
  )
}
