import type { ReactElement } from "react"
import { ActivityIndicator, FlatList, RefreshControl, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Button, Failed, Loading } from "@/components/ui"
import type { useVocabulary } from "@/hooks/use-library"
import { entryKey, type Entry } from "@/lib/library/entries"
import { useTheme } from "@/lib/theme"

export function EntryList({
  query,
  renderEntry,
  header,
  footer,
  empty,
  failed,
  insetBottom = true,
}: {
  query: ReturnType<typeof useVocabulary>
  renderEntry: (entry: Entry) => ReactElement
  header?: ReactElement
  footer?: ReactElement
  empty: ReactElement
  failed: string
  insetBottom?: boolean
}) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const more = query.hasNextPage && !query.isFetchingNextPage
  const moreFailed = query.isFetchNextPageError && !query.isFetchingNextPage
  return (
    <FlatList
      data={query.items}
      keyExtractor={entryKey}
      renderItem={({ item }) => renderEntry(item)}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      initialNumToRender={10}
      windowSize={9}
      onEndReachedThreshold={0.6}
      onEndReached={() => {
        if (more && !moreFailed) void query.fetchNextPage()
      }}
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching && !query.isFetchingNextPage}
          onRefresh={() => void query.refetch()}
          tintColor={theme.primary}
          colors={[theme.blue]}
        />
      }
      ListHeaderComponent={header}
      ListEmptyComponent={
        query.isPending ? (
          <Loading />
        ) : query.isError ? (
          <Failed message={failed} onRetry={() => void query.refetch()} />
        ) : (
          empty
        )
      }
      ListFooterComponent={
        <View>
          {query.isFetchingNextPage && (
            <ActivityIndicator
              color={theme.primary}
              style={{ padding: 20 }}
              accessibilityLabel="Loading more"
            />
          )}
          {moreFailed && (
            <Button
              title="Couldn’t load more. Try again"
              variant="ghost"
              onPress={() => void query.fetchNextPage()}
            />
          )}
          {footer}
        </View>
      }
      contentContainerStyle={{ flexGrow: 1, paddingBottom: 24 + (insetBottom ? insets.bottom : 0) }}
    />
  )
}
