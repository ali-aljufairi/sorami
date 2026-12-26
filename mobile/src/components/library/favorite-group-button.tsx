import { Star } from "lucide-react-native"
import { IconButton } from "@/components/ui"
import { useFavoriteGroup, useSetFavoriteGroup } from "@/hooks/use-groups"
import type { LibraryGroup } from "@/types/api"

export function FavoriteGroupButton({ group }: { group: LibraryGroup }) {
  const profile = useFavoriteGroup()
  const favorite = useSetFavoriteGroup()
  const active = profile.favoriteId === group.id
  return (
    <IconButton
      icon={Star}
      selected={active}
      label={(active ? "Clear favorite group, " : "Set as favorite group, ") + group.name}
      disabled={!profile.data || favorite.isPending}
      onPress={() => favorite.mutate(active ? null : group.id)}
    />
  )
}
