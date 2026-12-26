import { useMemo, useState } from "react"
import { FlatList, RefreshControl, View } from "react-native"
import { useRouter } from "expo-router"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { LevelTabs } from "@/components/library/level-tabs"
import { SearchField } from "@/components/library/search-field"
import { TextButton } from "@/components/library/translation"
import { Button, Failed, Loading, Message, Screen, Select, Text } from "@/components/ui"
import { useGrammarList } from "@/hooks/use-grammar"
import { levels } from "@/lib/library/filters"
import { matchesGrammar } from "@/lib/library/grammar"
import { useTheme } from "@/lib/theme"
import { GrammarRow } from "./grammar-row"

type Status = "all" | "new" | "learned"
type Filters = { search: string; levels: string[]; status: Status }
const statuses = [
  { value: "all", label: "All" },
  { value: "new", label: "Not learned" },
  { value: "learned", label: "Learned" },
] as const
const cleared: Filters = { search: "", levels: [], status: "all" }

export function GrammarBrowser({ initial }: { initial: Filters }) {
  const theme = useTheme()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const query = useGrammarList()
  const [filters, setFilters] = useState(initial)
  const points = query.data
  const matching = useMemo(
    () =>
      points?.filter(
        (point) =>
          (!filters.levels.length || filters.levels.includes(point.level)) &&
          (filters.status === "all" || !!point.is_learned === (filters.status === "learned")) &&
          matchesGrammar(point, filters.search),
      ),
    [points, filters],
  )
  const learned = points?.filter((point) => point.is_learned).length ?? 0
  const available = levels.filter((level) => points?.some((point) => point.level === level))
  const filtered = !!filters.search.trim() || !!filters.levels.length || filters.status !== "all"
  const count = matching?.length ?? 0

  return (
    <Screen title="Grammar" scroll={false}>
      <View style={{ flexDirection: "row", gap: 8, paddingTop: 14 }}>
        <SearchField
          label="Search grammar"
          value={filters.search}
          onChange={(search) => setFilters((previous) => ({ ...previous, search }))}
        />
        <Select
          compact
          label="Learning status"
          value={filters.status}
          options={statuses}
          onChange={(status) => setFilters((previous) => ({ ...previous, status }))}
        />
      </View>
      <LevelTabs
        selected={filters.levels}
        onChange={(selected) => setFilters((previous) => ({ ...previous, levels: selected }))}
      />
      {!points ? (
        query.isError ? (
          <Failed message="Couldn’t load grammar points." onRetry={() => void query.refetch()} />
        ) : (
          <Loading label="Loading grammar…" />
        )
      ) : (
        <FlatList
          data={matching}
          keyExtractor={(point) => String(point.id)}
          renderItem={({ item }) => <GrammarRow point={item} />}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          initialNumToRender={12}
          maxToRenderPerBatch={12}
          windowSize={9}
          refreshControl={
            <RefreshControl
              refreshing={query.isRefetching}
              onRefresh={() => void query.refetch()}
              tintColor={theme.primary}
              colors={[theme.blue]}
            />
          }
          ListHeaderComponent={
            points.length ? (
              <View
                style={{
                  minHeight: 48,
                  flexDirection: "row",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <Text tone="mutedForeground" accessibilityLiveRegion="polite">
                  {filtered
                    ? count.toLocaleString() + (count === 1 ? " grammar point" : " grammar points")
                    : learned.toLocaleString() + " of " + points.length.toLocaleString() + " learned"}
                </Text>
                {filtered ? (
                  <TextButton title="Clear filters" onPress={() => setFilters(cleared)} />
                ) : (
                  available.length < levels.length && (
                    <TextButton title="Change my level" onPress={() => router.push("/settings/learning")} />
                  )
                )}
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            filtered && points.length ? (
              <Message title="No matching grammar points">
                <Button title="Clear filters" variant="outline" onPress={() => setFilters(cleared)} />
              </Message>
            ) : (
              <Message
                title="No grammar points available"
                body="Grammar covers your JLPT level and the levels leading up to it."
              >
                <Button
                  title="Check my JLPT level"
                  variant="outline"
                  onPress={() => router.push("/settings/learning")}
                />
              </Message>
            )
          }
          contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 24 }}
        />
      )}
    </Screen>
  )
}
