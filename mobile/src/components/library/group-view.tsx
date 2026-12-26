import { useState } from "react"
import { ActivityIndicator, View } from "react-native"
import { useRouter } from "expo-router"
import { MinusCircle, Pencil, Plus } from "lucide-react-native"
import {
  Button,
  Facts,
  Failed,
  IconButton,
  Loading,
  Message,
  Row,
  Screen,
  Sheet,
  Text,
} from "@/components/ui"
import { useDeleteGroup, useGroups } from "@/hooks/use-groups"
import { entryPath, useMembership, useVocabulary } from "@/hooks/use-library"
import { entryTerm, groupCounts, type Entry } from "@/lib/library/entries"
import { clearFilters, parseVocabulary } from "@/lib/library/filters"
import { useTheme } from "@/lib/theme"
import type { LibraryGroup } from "@/types/api"
import { EntryList } from "./entry-list"
import { EntryRow } from "./entry-row"
import { FavoriteGroupButton } from "./favorite-group-button"
import { SearchField } from "./search-field"
import { TextButton } from "./translation"

const defaults = clearFilters(parseVocabulary({ type: "both" }, []).filters)

export function GroupView({ id, initialSearch }: { id?: number; initialSearch: string }) {
  const router = useRouter()
  const groups = useGroups()
  const deletion = useDeleteGroup()
  const [confirming, setConfirming] = useState(false)
  const group = groups.data?.find((item) => item.id === id)

  if (!group)
    return (
      <Screen title="Group">
        {deletion.isSuccess || (!groups.data && !groups.isError) ? (
          <Loading label="Loading groups…" />
        ) : !groups.data ? (
          <Failed message="Couldn’t load your groups." onRetry={() => void groups.refetch()} />
        ) : deletion.isPending ? (
          <Loading label="Deleting…" />
        ) : (
          <Message title="Group unavailable">
            <Button title="View my groups" variant="outline" onPress={() => router.replace("/groups")} />
          </Message>
        )}
      </Screen>
    )

  function remove(target: LibraryGroup) {
    deletion.mutate(target.id, {
      onSuccess: () => (router.canGoBack() ? router.back() : router.replace("/groups")),
    })
  }

  return (
    <Screen
      title={group.name}
      scroll={false}
      right={
        <View style={{ flexDirection: "row" }}>
          <FavoriteGroupButton group={group} />
          <IconButton
            icon={Pencil}
            size={20}
            label={"Edit " + group.name}
            onPress={() => router.push({ pathname: "/groups/edit", params: { id: String(group.id) } })}
          />
        </View>
      }
      footer={<GroupActions group={group} />}
    >
      <Members group={group} initialSearch={initialSearch} onDelete={() => setConfirming(true)} />
      <Sheet
        open={confirming}
        title={"Delete " + group.name + "?"}
        onClose={() => {
          if (deletion.isPending) return
          deletion.reset()
          setConfirming(false)
        }}
        footer={
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button
              title="Cancel"
              variant="outline"
              style={{ flex: 1 }}
              disabled={deletion.isPending}
              onPress={() => setConfirming(false)}
            />
            <Button
              title="Delete group"
              variant="destructive"
              style={{ flex: 1 }}
              loading={deletion.isPending}
              onPress={() => remove(group)}
            />
          </View>
        }
      >
        <Text>Your words, kanji and study progress will be kept.</Text>
        {deletion.isError && (
          <Text tone="destructive" accessibilityRole="alert" style={{ marginTop: 10 }}>
            Couldn’t delete this group. Try again.
          </Text>
        )}
      </Sheet>
    </Screen>
  )
}

function GroupActions({ group }: { group: LibraryGroup }) {
  const router = useRouter()
  const [choosing, setChoosing] = useState(false)
  function practice(subject: "words" | "kanji") {
    setChoosing(false)
    router.push({ pathname: `/study/${subject}`, params: { group: String(group.id) } })
  }
  const empty = !group.word_count && !group.kanji_count
  const add = (
    <Button
      title="Add items"
      icon={Plus}
      variant={empty ? "primary" : "outline"}
      style={{ flex: 1 }}
      onPress={() =>
        router.push({ pathname: "/vocabulary", params: { addTo: String(group.id), type: "both" } })
      }
    />
  )
  return (
    <View style={{ flexDirection: "row", gap: 10 }}>
      {add}
      {!empty && (
        <Button
          title="Practice"
          style={{ flex: 1 }}
          onPress={() =>
            group.word_count && group.kanji_count
              ? setChoosing(true)
              : practice(group.word_count ? "words" : "kanji")
          }
        />
      )}
      <Sheet open={choosing} onClose={() => setChoosing(false)} title={"Practice " + group.name}>
        <Row
          title={group.word_count + (group.word_count === 1 ? " word" : " words")}
          onPress={() => practice("words")}
        />
        <Row title={group.kanji_count + " kanji"} onPress={() => practice("kanji")} />
      </Sheet>
    </View>
  )
}

function Members({
  group,
  initialSearch,
  onDelete,
}: {
  group: LibraryGroup
  initialSearch: string
  onDelete: () => void
}) {
  const router = useRouter()
  const [search, setSearch] = useState(initialSearch)
  const query = useVocabulary({ ...defaults, groups: [group.id], search })
  return (
    <>
      <View style={{ flexDirection: "row", paddingVertical: 14 }}>
        <SearchField label="Search this group" value={search} onChange={setSearch} />
      </View>
      <EntryList
        query={query}
        failed="Couldn’t load group items. Check your connection and try again."
        insetBottom={false}
        renderEntry={(entry) => (
          <EntryRow entry={entry} onPress={() => router.push(entryPath(entry, group.id))}>
            <RemoveButton entry={entry} group={group} />
          </EntryRow>
        )}
        header={
          <View>
            {!!group.description && <Text>{group.description}</Text>}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
              }}
            >
              <Facts tone="mutedForeground" items={groupCounts(group)} />
              <TextButton
                title="Browse in vocabulary"
                onPress={() => router.push({ pathname: "/vocabulary", params: { group: String(group.id) } })}
              />
            </View>
          </View>
        }
        footer={
          <View style={{ marginTop: 12 }}>
            <TextButton title="Delete group" destructive onPress={onDelete} />
          </View>
        }
        empty={
          search.trim() ? (
            <Message title="No matching items">
              <Button title="Clear search" variant="outline" onPress={() => setSearch("")} />
            </Message>
          ) : (
            <Message title="This group is empty" />
          )
        }
      />
    </>
  )
}

function RemoveButton({ entry, group }: { entry: Entry; group: LibraryGroup }) {
  const theme = useTheme()
  const { change } = useMembership()
  if (change.isPending)
    return (
      <View style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={theme.primary} accessibilityLabel="Removing" />
      </View>
    )
  return (
    <IconButton
      icon={MinusCircle}
      size={20}
      color={theme.mutedForeground}
      label={"Remove " + entryTerm(entry) + " from " + group.name}
      onPress={() => change.mutate({ entry, groupId: group.id, remove: true })}
    />
  )
}
