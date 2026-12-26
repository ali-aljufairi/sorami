import { useState } from "react"
import { View } from "react-native"
import { useRouter } from "expo-router"
import { SlidersHorizontal } from "lucide-react-native"
import { PlanGate } from "@/components/plan-gate"
import {
  Button,
  Facts,
  Failed,
  Heading,
  IconButton,
  Loading,
  Message,
  Row,
  Screen,
  Select,
  UnderlineTabs,
} from "@/components/ui"
import { useGroups } from "@/hooks/use-groups"
import { entryPath, useVocabulary } from "@/hooks/use-library"
import { useSubscription } from "@/hooks/use-plan"
import { groupCounts } from "@/lib/library/entries"
import {
  clearFilters,
  countFilters,
  levels,
  parseVocabulary,
  withType,
  type VocabularyFilters,
} from "@/lib/library/filters"
import { AddToGroupButton, FavoriteButton } from "./entry-actions"
import { EntryList } from "./entry-list"
import { EntryRow } from "./entry-row"
import { FilterSheet } from "./filter-sheet"
import { SearchField } from "./search-field"
import { TextButton } from "./translation"

const types = [
  { value: "words", label: "Words" },
  { value: "kanji", label: "Kanji" },
  { value: "both", label: "Both" },
] as const
const levelOptions = [
  { value: 0, label: "All" },
  ...levels.map((label) => ({ value: Number(label.slice(1)), label })),
]

export function VocabularyBrowser({ link }: { link: ReturnType<typeof parseVocabulary> }) {
  const plan = useSubscription()
  const groups = useGroups()
  const [filters, setFilters] = useState(link.filters)
  const [invalid, setInvalid] = useState(link.invalidGroup)
  const own = (id: number) => !!groups.data?.some((group) => group.id === id)
  const needsGroups = filters.groups.length > 0 || invalid
  const groupAccess = filters.groups.length === 1 && own(filters.groups[0])

  if (needsGroups && !groups.data)
    return (
      <Screen title="Vocabulary">
        {groups.isError ? (
          <Failed message="Couldn’t load your groups." onRetry={() => void groups.refetch()} />
        ) : (
          <Loading label="Loading groups…" />
        )}
      </Screen>
    )
  if (!plan.hasActiveSubscription && !groupAccess)
    return (
      <Screen title="Vocabulary">
        <PlanGate feature="Vocabulary">{null}</PlanGate>
        {plan.isLoaded && <SavedGroups />}
      </Screen>
    )
  if (invalid || !filters.groups.every(own)) return <GroupUnavailable />
  return (
    <Browser
      filters={filters}
      target={link.target}
      onChange={(next) => {
        setInvalid(false)
        setFilters(next)
      }}
    />
  )
}

function GroupUnavailable() {
  const router = useRouter()
  return (
    <Screen title="Vocabulary">
      <Message title="Group unavailable">
        <Button title="View my groups" variant="outline" onPress={() => router.replace("/groups")} />
      </Message>
    </Screen>
  )
}

function SavedGroups() {
  const router = useRouter()
  const groups = useGroups()
  if (!groups.data?.length) return null
  return (
    <View style={{ marginTop: 12 }}>
      <Heading size="lg">Your saved groups</Heading>
      {groups.data.map((group) => (
        <Row
          key={group.id}
          title={group.name}
          detail={groupCounts(group)}
          onPress={() => router.push({ pathname: "/groups", params: { group: String(group.id) } })}
        />
      ))}
    </View>
  )
}

function Browser({
  filters,
  target: targetId,
  onChange,
}: {
  filters: VocabularyFilters
  target?: number
  onChange: (filters: VocabularyFilters) => void
}) {
  const router = useRouter()
  const groups = useGroups()
  const query = useVocabulary(filters)
  const [open, setOpen] = useState(false)
  const target = groups.data?.find((group) => group.id === targetId)
  const only =
    filters.groups.length === 1 ? groups.data?.find((group) => group.id === filters.groups[0]) : undefined
  const active = countFilters(filters)
  const count = query.data
    ? query.total.toLocaleString() + (query.total === 1 ? " entry" : " entries")
    : undefined

  return (
    <Screen
      title={target ? "Add to " + target.name : (only?.name ?? "Vocabulary")}
      scroll={false}
      footer={
        target && (
          <Button
            title="Done"
            onPress={() =>
              router.canGoBack()
                ? router.back()
                : router.replace({ pathname: "/groups", params: { group: String(target.id) } })
            }
          />
        )
      }
    >
      <View style={{ flexDirection: "row", paddingTop: 14 }}>
        <SearchField
          label="Search Japanese or English"
          value={filters.search}
          onChange={(search) => onChange({ ...filters, search })}
        />
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 4 }}>
        <View style={{ flex: 1 }}>
          <UnderlineTabs
            label="Vocabulary type"
            options={types}
            value={filters.type}
            onChange={(type) => onChange(withType(filters, type))}
          />
        </View>
        <Select
          compact
          label="JLPT level"
          value={filters.jlpt ?? 0}
          options={levelOptions}
          onChange={(level) => onChange({ ...filters, jlpt: level || undefined })}
        />
        <IconButton
          icon={SlidersHorizontal}
          label={active ? "Filters, " + active + " selected" : "Filters"}
          onPress={() => setOpen(true)}
        />
      </View>
      <EntryList
        query={query}
        failed="Couldn’t load vocabulary. Check your connection and try again."
        insetBottom={!target}
        renderEntry={(entry) => (
          <EntryRow entry={entry} onPress={() => router.push(entryPath(entry, only?.id))}>
            {target ? <AddToGroupButton entry={entry} group={target} /> : <FavoriteButton entry={entry} />}
          </EntryRow>
        )}
        header={
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              minHeight: 48,
            }}
          >
            <Facts
              tone="mutedForeground"
              accessibilityLiveRegion="polite"
              items={[count, active > 0 && active + (active === 1 ? " filter" : " filters")]}
            />
            {(active > 0 || !!filters.jlpt) && (
              <TextButton title="Clear filters" onPress={() => onChange(clearFilters(filters))} />
            )}
          </View>
        }
        empty={
          <Message
            title={
              only && !only.word_count && !only.kanji_count ? "This group is empty" : "No matching entries"
            }
          >
            <Button
              title="Browse all words"
              variant="outline"
              onPress={() => onChange(clearFilters({ ...filters, type: "words", search: "" }))}
            />
          </Message>
        }
      />
      <FilterSheet
        open={open}
        onClose={() => setOpen(false)}
        filters={filters}
        onChange={onChange}
        groups={groups.data ?? []}
        result={count}
      />
    </Screen>
  )
}
