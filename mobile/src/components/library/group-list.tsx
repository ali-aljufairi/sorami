import { useState } from "react"
import { FlatList, Pressable, RefreshControl, View } from "react-native"
import { useRouter } from "expo-router"
import { ChevronRight, Folder, Plus } from "lucide-react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Button, Facts, Failed, IconButton, Loading, Message, Screen, Text } from "@/components/ui"
import { useFavoriteGroup, useGroups } from "@/hooks/use-groups"
import { groupCounts } from "@/lib/library/entries"
import { useTheme } from "@/lib/theme"
import type { LibraryGroup } from "@/types/api"
import { FavoriteGroupButton } from "./favorite-group-button"
import { SearchField } from "./search-field"

export function GroupList({ initialSearch }: { initialSearch: string }) {
  const theme = useTheme()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const query = useGroups()
  const profile = useFavoriteGroup()
  const [search, setSearch] = useState(initialSearch)
  const groups = query.data
  const create = () => router.push("/groups/edit")
  const term = search.trim().toLowerCase()
  const matching = groups?.filter(
    (group) => group.name.toLowerCase().includes(term) || group.description?.toLowerCase().includes(term),
  )
  return (
    <Screen
      title="Groups"
      scroll={false}
      right={!!groups?.length && <IconButton icon={Plus} label="New group" onPress={create} />}
    >
      {!groups ? (
        query.isError ? (
          <Failed message="Couldn’t load your groups." onRetry={() => void query.refetch()} />
        ) : (
          <Loading label="Loading groups…" />
        )
      ) : !groups.length ? (
        <Message pose="hello" title="No groups yet">
          <Button title="New group" icon={Plus} onPress={create} />
        </Message>
      ) : (
        <>
          <View style={{ flexDirection: "row", paddingVertical: 14 }}>
            <SearchField label="Search groups" value={search} onChange={setSearch} />
          </View>
          <FlatList
            data={matching}
            keyExtractor={(group) => String(group.id)}
            renderItem={({ item }) => <GroupRow group={item} />}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            refreshControl={
              <RefreshControl
                refreshing={query.isRefetching}
                onRefresh={() => void query.refetch()}
                tintColor={theme.primary}
                colors={[theme.blue]}
              />
            }
            ListHeaderComponent={
              profile.isError && !profile.data ? (
                <Button
                  title="Couldn’t load your favorite group. Try again"
                  variant="ghost"
                  onPress={() => void profile.refetch()}
                />
              ) : undefined
            }
            ListEmptyComponent={
              <Message title="No matching groups">
                <Button title="Clear search" variant="outline" onPress={() => setSearch("")} />
              </Message>
            }
            contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 24 }}
          />
        </>
      )}
    </Screen>
  )
}

function GroupRow({ group }: { group: LibraryGroup }) {
  const theme = useTheme()
  const router = useRouter()
  return (
    <View
      style={{ flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderColor: theme.border }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[group.name, group.description, ...groupCounts(group)].filter(Boolean).join(", ")}
        onPress={() => router.push({ pathname: "/groups", params: { group: String(group.id) } })}
        android_ripple={{ color: theme.sky + "33" }}
        style={({ pressed }) => ({
          flex: 1,
          minHeight: 72,
          paddingVertical: 14,
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          opacity: pressed ? 0.75 : 1,
        })}
      >
        <Folder size={22} color={theme.primary} strokeWidth={1.8} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text weight="semibold" size="lg">
            {group.name}
          </Text>
          {!!group.description && (
            <Text tone="mutedForeground" numberOfLines={2}>
              {group.description}
            </Text>
          )}
          <Facts size="sm" tone="mutedForeground" items={groupCounts(group)} />
        </View>
        <ChevronRight size={20} color={theme.mutedForeground} />
      </Pressable>
      <FavoriteGroupButton group={group} />
    </View>
  )
}
