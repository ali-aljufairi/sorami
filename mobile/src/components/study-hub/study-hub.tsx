import { useState } from "react"
import { AccessibilityInfo, View } from "react-native"
import { useRouter } from "expo-router"
import { useSubscription } from "@/hooks/use-plan"
import { useActivityOrder, useStudyShortcuts } from "@/hooks/use-shortcuts"
import { activityGroups, type StudyActivity } from "@/lib/shortcuts/activities"
import { moveItem, shortcutLimit } from "@/lib/shortcuts/order"
import { Button, Heading, Text, UnderlineTabs } from "@/components/ui"
import { ActivityRow } from "./activity-row"
import { StudyHero } from "./hero"
import { Shortcuts } from "./shortcuts"

const filters = activityGroups.map(({ name }, value) => ({ value, label: name }))
const categories = [
  { name: "Read & review", types: [...activityGroups[1].types, "word-builder", "clips"] },
  ...activityGroups.slice(2),
]

export function StudyHub() {
  const router = useRouter()
  const { hasActiveSubscription, isLoaded } = useSubscription()
  const { options, customized, setOrder, reset } = useActivityOrder()
  const { pinned, recent, full, toggle } = useStudyShortcuts()
  const [filter, setFilter] = useState(0)
  const [editing, setEditing] = useState(false)
  const open = (type: string) => router.navigate(`/study/${type}`)

  function move(from: number, step: -1 | 1) {
    setOrder(moveItem(options, from, from + step).map((option) => option.type))
    AccessibilityInfo.announceForAccessibility(`${options[from].title} moved to position ${from + step + 1}.`)
  }

  function row(activity: StudyActivity) {
    const { type, title } = activity
    const index = options.indexOf(activity)
    const saved = pinned.includes(type)
    return (
      <ActivityRow
        key={type}
        activity={activity}
        pinned={saved}
        full={full}
        editing={editing}
        first={index === 0}
        last={index === options.length - 1}
        onOpen={() => open(type)}
        onMove={(step) => move(index, step)}
        onPin={() => {
          toggle(type)
          AccessibilityInfo.announceForAccessibility(`${title} ${saved ? "unpinned" : "pinned"}.`)
        }}
      />
    )
  }

  const matching = (types: string[]) => options.filter((option) => types.includes(option.type))
  return (
    <View>
      <StudyHero />
      {!editing && <Shortcuts pinned={pinned} recent={recent} onOpen={open} />}
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          columnGap: 16,
          marginTop: 14,
        }}
      >
        <Heading size="xl" style={{ flexGrow: 1 }}>
          Activities
        </Heading>
        <View style={{ flexDirection: "row", gap: 16 }}>
          {editing && <Button title="Reset" variant="ghost" onPress={reset} />}
          <Button
            title={editing ? "Done" : "Reorder"}
            variant="ghost"
            onPress={() => {
              setFilter(0)
              setEditing(!editing)
            }}
          />
          {!editing && (
            <>
              <Button title="Courses" variant="ghost" onPress={() => router.navigate("/study/courses")} />
              <Button
                title="Level test"
                variant="ghost"
                onPress={() => router.navigate("/study/level-test")}
              />
            </>
          )}
        </View>
      </View>
      {isLoaded && !hasActiveSubscription && (
        <Button
          title="See plans"
          variant="ghost"
          style={{ justifyContent: "flex-start" }}
          onPress={() => router.navigate("/pricing")}
        />
      )}
      {!editing && (
        <UnderlineTabs options={filters} value={filter} onChange={setFilter} label="Filter activities" />
      )}
      {full && !editing && (
        <Text size="sm" tone="mutedForeground" style={{ marginTop: 10 }}>
          {shortcutLimit} pinned. Unpin one to add another.
        </Text>
      )}
      {editing || customized || filter
        ? (filter ? matching(activityGroups[filter].types) : options).map(row)
        : categories.map(({ name, types }) => (
            <View key={name} style={{ marginTop: 20 }}>
              <Heading size={19}>{name}</Heading>
              {matching(types).map(row)}
            </View>
          ))}
    </View>
  )
}
