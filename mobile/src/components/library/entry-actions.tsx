import { ActivityIndicator, View } from "react-native"
import { Check, FolderPlus, Star } from "lucide-react-native"
import { IconButton } from "@/components/ui"
import { useFavoriteGroup, useGroups } from "@/hooks/use-groups"
import { useMembership } from "@/hooks/use-library"
import { entryTerm, type Entry } from "@/lib/library/entries"
import { useTheme } from "@/lib/theme"
import type { LibraryGroup } from "@/types/api"

function Saving() {
  const theme = useTheme()
  return (
    <View style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center" }}>
      <ActivityIndicator color={theme.primary} accessibilityLabel="Saving" />
    </View>
  )
}

export function FavoriteButton({ entry }: { entry: Entry }) {
  const groups = useGroups()
  const profile = useFavoriteGroup()
  const { favorite } = useMembership()
  const group = groups.data?.find((item) => item.id === profile.favoriteId)
  const saved = !!group && entry.item.group_ids?.includes(group.id)
  if (favorite.isPending) return <Saving />
  return (
    <IconButton
      icon={Star}
      label={(saved ? "Saved to " : "Save to ") + (group?.name ?? "Favorites") + ", " + entryTerm(entry)}
      selected={saved}
      disabled={!saved && (!groups.data || !profile.data)}
      onPress={() => {
        if (!saved) favorite.mutate(entry)
      }}
    />
  )
}

export function AddToGroupButton({ entry, group }: { entry: Entry; group: LibraryGroup }) {
  const { change } = useMembership()
  const saved = !!entry.item.group_ids?.includes(group.id)
  if (change.isPending) return <Saving />
  return (
    <IconButton
      icon={saved ? Check : FolderPlus}
      label={(saved ? "Saved to " : "Add to ") + group.name + ", " + entryTerm(entry)}
      disabled={saved}
      onPress={() => change.mutate({ entry, groupId: group.id })}
    />
  )
}
