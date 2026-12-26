import { useState } from "react"
import { FlatList, View } from "react-native"
import { Failed, Field, Loading, Screen, SwitchRow, Text } from "@/components/ui"
import { useClipShows, useShowChoice } from "@/hooks/use-clips"
import { gutter } from "@/lib/theme"
import type { MediaShow } from "@/types/api"

const searchFrom = 10

function progress(show: MediaShow) {
  if (!show.selected) return show.episodes + (show.episodes === 1 ? " episode" : " episodes")
  if (!show.clips) return "Making clips"
  return show.clips + (show.clips === 1 ? " clip" : " clips")
}

export function ShowPicker() {
  const shows = useClipShows()
  const choose = useShowChoice()
  const [search, setSearch] = useState("")
  const list = shows.data?.shows ?? []
  const wanted = search.trim().toLocaleLowerCase()
  return (
    <Screen title="Shows to study" scroll={false} padded={false}>
      <FlatList
        data={list.filter((show) => show.title.toLocaleLowerCase().includes(wanted))}
        keyExtractor={(show) => show.link_id + "-" + show.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 16, paddingBottom: 40 }}
        renderItem={({ item }) => (
          <SwitchRow
            title={item.title}
            detail={progress(item)}
            value={item.selected}
            onChange={(selected) => choose.mutate({ show: item, selected })}
          />
        )}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            {list.length > searchFrom && (
              <Field label="Find a show" value={search} autoCorrect={false} onChangeText={setSearch} />
            )}
            {choose.isError && (
              <Text tone="destructive" accessibilityRole="alert">
                Couldn’t change that show. Try again.
              </Text>
            )}
          </View>
        }
        ListEmptyComponent={
          shows.isPending ? (
            <Loading label="Loading your shows…" />
          ) : shows.isError ? (
            <Failed
              message="Couldn’t load your shows. Check your connection and try again."
              onRetry={() => void shows.refetch()}
            />
          ) : (
            <Text tone="mutedForeground">No show matches that name.</Text>
          )
        }
      />
    </Screen>
  )
}
