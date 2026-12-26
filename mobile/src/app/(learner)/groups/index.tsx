import { useLocalSearchParams } from "expo-router"
import { GroupList } from "@/components/library/group-list"
import { GroupView } from "@/components/library/group-view"
import { positiveInteger } from "@/lib/library/filters"

export default function Groups() {
  const { group, q } = useLocalSearchParams<{ group?: string; q?: string }>()
  if (group === undefined) return <GroupList key={q} initialSearch={q ?? ""} />
  return <GroupView key={group} id={positiveInteger(group)} initialSearch={q ?? ""} />
}
